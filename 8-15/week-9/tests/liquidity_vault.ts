
import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { LiquidityVault } from "../target/types/liquidity_vault";
import { expect } from "chai";
import {
  createMint,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";

describe("liquidity_vault", () => {
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.liquidityVault as Program<LiquidityVault>;
  const provider = anchor.getProvider() as anchor.AnchorProvider;

  it("Initializes Vault, deposits, withdraws and rejects excessive withdrawal", async () => {
    const user = anchor.web3.Keypair.generate();
    const payer = (provider.wallet as anchor.Wallet).payer;

    // 1. Fund user with SOL
    const airdropSignature = await provider.connection.requestAirdrop(
      user.publicKey,
      2 * anchor.web3.LAMPORTS_PER_SOL
    );

    const latestBlockhash = await provider.connection.getLatestBlockhash();

    await provider.connection.confirmTransaction({
      signature: airdropSignature,
      ...latestBlockhash,
    });

    // 2. Create asset mint
    const assetMint = await createMint(
      provider.connection,
      payer,
      user.publicKey,
      null,
      6
    );

    // 3. Derive Vault PDA
    const [vaultPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), user.publicKey.toBuffer()],
      program.programId
    );

    // 4. Derive Share Mint PDA
    const [shareMintPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("share_mint"), vaultPda.toBuffer()],
      program.programId
    );

    // 5. Derive Vault token account
    const vaultTokenAddress = anchor.utils.token.associatedAddress({
      mint: assetMint,
      owner: vaultPda,
    });

    // 6. Initialize Vault
    await program.methods
      .initialize()
      .accounts({
        authority: user.publicKey,
        vault: vaultPda,
        assetMint,
        vaultTokenAccount: vaultTokenAddress,
        shareMint: shareMintPda,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([user])
      .rpc();

    // 7. Create user token accounts
    const userAssetAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      assetMint,
      user.publicKey
    );

    const userShareAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      payer,
      shareMintPda,
      user.publicKey
    );

    // 8. Mint 100 tokens to user
    await mintTo(
      provider.connection,
      payer,
      assetMint,
      userAssetAccount.address,
      user,
      100_000_000
    );

    // 9. Deposit 100 tokens
    await program.methods
      .deposit(new anchor.BN(100_000_000))
      .accounts({
        user: user.publicKey,
        vault: vaultPda,
        assetMint,
        userAssetAccount: userAssetAccount.address,
        vaultTokenAccount: vaultTokenAddress,
        shareMint: shareMintPda,
        userShareAccount: userShareAccount.address,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        associatedTokenProgram: anchor.utils.token.ASSOCIATED_PROGRAM_ID,
      })
      .signers([user])
      .rpc();

    let userTokens = await getAccount(
      provider.connection,
      userAssetAccount.address
    );

    let vaultTokens = await getAccount(
      provider.connection,
      vaultTokenAddress
    );

    let userShares = await getAccount(
      provider.connection,
      userShareAccount.address
    );

    let vault = await program.account.vaultState.fetch(vaultPda);

    expect(userTokens.amount).to.equal(0n);
    expect(vaultTokens.amount).to.equal(100_000_000n);
    expect(userShares.amount).to.equal(100_000_000n);
    expect(vault.totalDeposited.toNumber()).to.equal(100_000_000);
    expect(vault.totalShares.toNumber()).to.equal(100_000_000);

    console.log("Initialize: successful");
    console.log("Deposit: 100 tokens");
    console.log("Shares minted: 100");

    // 10. Withdraw 40 shares
    await program.methods
      .withdraw(new anchor.BN(40_000_000))
      .accounts({
        user: user.publicKey,
        vault: vaultPda,
        assetMint,
        userAssetAccount: userAssetAccount.address,
        vaultTokenAccount: vaultTokenAddress,
        shareMint: shareMintPda,
        userShareAccount: userShareAccount.address,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
      })
      .signers([user])
      .rpc();

    // 11. Verify balances after withdrawal
    userTokens = await getAccount(
      provider.connection,
      userAssetAccount.address
    );

    vaultTokens = await getAccount(
      provider.connection,
      vaultTokenAddress
    );

    userShares = await getAccount(
      provider.connection,
      userShareAccount.address
    );

    vault = await program.account.vaultState.fetch(vaultPda);

    expect(userTokens.amount).to.equal(40_000_000n);
    expect(vaultTokens.amount).to.equal(60_000_000n);
    expect(userShares.amount).to.equal(60_000_000n);
    expect(vault.totalDeposited.toNumber()).to.equal(60_000_000);
    expect(vault.totalShares.toNumber()).to.equal(60_000_000);

    console.log("Withdraw: 40 tokens");
    console.log("User balance after withdrawal: 40");
    console.log("Vault balance after withdrawal: 60");
    console.log("Remaining shares: 60");

    // 12. Try to withdraw more shares than the user owns
    let withdrawalRejected = false;

    try {
      await program.methods
        .withdraw(new anchor.BN(70_000_000))
        .accounts({
          user: user.publicKey,
          vault: vaultPda,
          assetMint,
          userAssetAccount: userAssetAccount.address,
          vaultTokenAccount: vaultTokenAddress,
          shareMint: shareMintPda,
          userShareAccount: userShareAccount.address,
          tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        })
        .signers([user])
        .rpc();
    } catch (_error) {
      withdrawalRejected = true;
    }

    expect(withdrawalRejected).to.equal(true);

    console.log("Excessive withdrawal: correctly rejected");
    console.log("All Vault tests passed!");
  });
});
