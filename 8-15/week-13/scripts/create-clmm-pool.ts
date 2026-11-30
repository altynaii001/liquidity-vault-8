
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import {
  Raydium,
  DEVNET_PROGRAM_ID,
  DEV_API_URLS,
  TxVersion,
} from "@raydium-io/raydium-sdk-v2";
import Decimal from "decimal.js";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const RPC_URL = process.env.DEVNET_RPC ?? "https://api.devnet.solana.com";
const DECIMALS = 6;
const MINT_AMOUNT = 1_000_000;
const INITIAL_PRICE = 1;
const TICK_SPACING = 60;
const OUT_FILE = path.join(__dirname, "..", "devnet-pool.json");

function loadWallet(): Keypair {
  const keyPath =
    process.env.ANCHOR_WALLET ??
    path.join(os.homedir(), ".config", "solana", "id.json");

  return Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, "utf-8")))
  );
}

async function main() {
  const owner = loadWallet();
  const connection = new Connection(RPC_URL, "confirmed");

  console.log("Wallet:", owner.publicKey.toBase58());
  console.log("Balance:", (await connection.getBalance(owner.publicKey)) / 1e9, "SOL");

  // 1. Create two SPL tokens
  console.log("\n[1/3] Creating test tokens...");

  const mintA = await createMint(
    connection, owner, owner.publicKey, null, DECIMALS
  );
  const mintB = await createMint(
    connection, owner, owner.publicKey, null, DECIMALS
  );

  for (const [name, mint] of [["TOKEN_A", mintA], ["TOKEN_B", mintB]] as const) {
    const ata = await getOrCreateAssociatedTokenAccount(
      connection, owner, mint, owner.publicKey
    );

    await mintTo(
      connection,
      owner,
      mint,
      ata.address,
      owner,
      BigInt(MINT_AMOUNT) * BigInt(10 ** DECIMALS)
    );

    console.log(`${name}: ${mint.toBase58()} (minted ${MINT_AMOUNT})`);
  }

  // 2. Create Raydium CLMM pool
  console.log("\n[2/3] Creating Raydium CLMM pool...");

  const raydium = await Raydium.load({
    owner,
    connection,
    cluster: "devnet",
    disableFeatureCheck: true,
    disableLoadToken: true,
    blockhashCommitment: "finalized",
    urlConfigs: DEV_API_URLS,
  });

  const configs = await raydium.api.getClmmConfigs();
  const config = configs.find((c) => c.tickSpacing === TICK_SPACING) ?? configs[0];

  if (!config) {
    throw new Error("Raydium API returned no CLMM config");
  }

  console.log(
    `Config: ${config.id} (tickSpacing=${config.tickSpacing}, fee=${config.tradeFeeRate / 10000}%)`
  );

  const token = (mint: PublicKey) =>
    ({
      address: mint.toBase58(),
      programId: TOKEN_PROGRAM_ID.toBase58(),
      decimals: DECIMALS,
    }) as any;

  const { execute, extInfo } = await raydium.clmm.createPool({
    programId: DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID,
    mint1: token(mintA),
    mint2: token(mintB),
    ammConfig: {
      ...config,
      id: new PublicKey(config.id),
      fundOwner: "",
      description: "",
    } as any,
    initialPrice: new Decimal(INITIAL_PRICE),
    txVersion: TxVersion.V0,
  });

  const { txId } = await execute({ sendAndConfirm: true });
  const poolId = String((extInfo as any).address.id);

  console.log("Pool:", poolId);
  console.log(
    "Transaction:",
    `https://explorer.solana.com/tx/${txId}?cluster=devnet`
  );

  // 3. Save pool information
  console.log("\n[3/3] Saving devnet-pool.json");

  fs.writeFileSync(
    OUT_FILE,
    JSON.stringify(
      {
        cluster: "devnet",
        clmmProgram: DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID.toBase58(),
        tokenA: mintA.toBase58(),
        tokenB: mintB.toBase58(),
        poolId,
        ammConfig: config.id.toString(),
        tx: txId,
      },
      null,
      2
    ) + "\n"
  );

  console.log("\nDone!");
  console.log(
    "Pool Explorer:",
    `https://explorer.solana.com/address/${poolId}?cluster=devnet`
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
