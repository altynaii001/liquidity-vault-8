

import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { LiquidityVault } from "../target/types/liquidity_vault";
import { expect } from "chai";
import {
  createMint,
  getAccount,
} from "@solana/spl-token";

describe("liquidity_vault", () => {
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.liquidityVault as Program<LiquidityVault>;
  const provider = anchor.getProvider() as anchor.AnchorProvider;

  it("Initializes Vault with token accounts and share mint", async () => {
    const authority = provider.wallet.publicKey;

    const assetMint = await createMint(
      provider.connection,
      (provider.wallet as anchor.Wallet).payer,
      authority,
      null,
      6
    );

    const [vaultPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), authority.toBuffer()],
      program.programId
    );

    const [shareMintPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("share_mint"), vaultPda.toBuffer()],
      program.programId
    );

    const tx = await program.methods
      .initialize()
      .accounts({
        authority,
        vault: vaultPda,
        assetMint,
        vaultTokenAccount: anchor.utils.token.associatedAddress({
          mint: assetMint,
          owner: vaultPda,
        }),
        shareMint: shareMintPda,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const vault = await program.account.vaultState.fetch(vaultPda);
    const tokenAccount = await getAccount(
      provider.connection,
      anchor.utils.token.associatedAddress({
        mint: assetMint,
        owner: vaultPda,
      })
    );

    expect(vault.authority.toBase58()).to.equal(authority.toBase58());
    expect(vault.assetMint.toBase58()).to.equal(assetMint.toBase58());
    expect(vault.shareMint.toBase58()).to.equal(shareMintPda.toBase58());
    expect(vault.totalDeposited.toNumber()).to.equal(0);
    expect(vault.totalShares.toNumber()).to.equal(0);
    expect(tokenAccount.amount).to.equal(0n);

    console.log("Transaction:", tx);
    console.log("Vault PDA:", vaultPda.toBase58());
    console.log("Asset Mint:", assetMint.toBase58());
    console.log("Vault Token Account:", tokenAccount.address.toBase58());
    console.log("Share Mint:", shareMintPda.toBase58());
    console.log("Vault initialized and verified!");
  });
});
