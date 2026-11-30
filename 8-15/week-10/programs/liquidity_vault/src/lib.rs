
use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{
    self, Burn, Mint, MintTo, Token, TokenAccount, Transfer,
};

declare_id!("55GVTeTNPgReGFAitXc21LQ7c5iGnZTKoPYWXxyScgWD");

#[program]
pub mod liquidity_vault {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let vault = &mut ctx.accounts.vault;

        vault.authority = ctx.accounts.authority.key();
        vault.asset_mint = ctx.accounts.asset_mint.key();
        vault.share_mint = ctx.accounts.share_mint.key();
        vault.total_deposited = 0;
        vault.total_shares = 0;
        vault.bump = ctx.bumps.vault;

        msg!("Liquidity Vault initialized!");
        Ok(())
    }

    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        require!(amount > 0, VaultError::ZeroAmount);

        let shares_to_mint = {
            let vault = &ctx.accounts.vault;

            if vault.total_deposited == 0 || vault.total_shares == 0 {
                amount
            } else {
                amount
                    .checked_mul(vault.total_shares)
                    .ok_or(VaultError::MathOverflow)?
                    .checked_div(vault.total_deposited)
                    .ok_or(VaultError::MathOverflow)?
            }
        };

        require!(shares_to_mint > 0, VaultError::ZeroShares);

        let transfer_accounts = Transfer {
            from: ctx.accounts.user_asset_account.to_account_info(),
            to: ctx.accounts.vault_token_account.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };

        let transfer_ctx = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            transfer_accounts,
        );

        token::transfer(transfer_ctx, amount)?;

        let authority_key = ctx.accounts.vault.authority;
        let bump = ctx.accounts.vault.bump;

        let vault_seeds: &[&[u8]] = &[
            b"vault",
            authority_key.as_ref(),
            &[bump],
        ];

        let signer_seeds = &[vault_seeds];

        let mint_accounts = MintTo {
            mint: ctx.accounts.share_mint.to_account_info(),
            to: ctx.accounts.user_share_account.to_account_info(),
            authority: ctx.accounts.vault.to_account_info(),
        };

        let mint_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            mint_accounts,
            signer_seeds,
        );

        token::mint_to(mint_ctx, shares_to_mint)?;

        let vault = &mut ctx.accounts.vault;

        vault.total_deposited = vault.total_deposited
            .checked_add(amount)
            .ok_or(VaultError::MathOverflow)?;

        vault.total_shares = vault.total_shares
            .checked_add(shares_to_mint)
            .ok_or(VaultError::MathOverflow)?;

        msg!("Deposit successful!");
        msg!("Deposited: {}", amount);
        msg!("Shares minted: {}", shares_to_mint);

        Ok(())
    }

    pub fn withdraw(ctx: Context<Withdraw>, shares: u64) -> Result<()> {
        require!(shares > 0, VaultError::ZeroAmount);

        let amount = {
            let vault = &ctx.accounts.vault;

            require!(
                vault.total_shares > 0,
                VaultError::InsufficientFunds
            );

            shares
                .checked_mul(vault.total_deposited)
                .ok_or(VaultError::MathOverflow)?
                .checked_div(vault.total_shares)
                .ok_or(VaultError::MathOverflow)?
        };

        require!(amount > 0, VaultError::ZeroShares);

        require!(
            ctx.accounts.user_share_account.amount >= shares,
            VaultError::InsufficientFunds
        );

        require!(
            ctx.accounts.vault_token_account.amount >= amount,
            VaultError::InsufficientFunds
        );

        // Burn the user's vault shares.
        let burn_accounts = Burn {
            mint: ctx.accounts.share_mint.to_account_info(),
            from: ctx.accounts.user_share_account.to_account_info(),
            authority: ctx.accounts.user.to_account_info(),
        };

        let burn_ctx = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            burn_accounts,
        );

        token::burn(burn_ctx, shares)?;

        // Transfer underlying tokens from the vault to the user.
        let authority_key = ctx.accounts.vault.authority;
        let bump = ctx.accounts.vault.bump;

        let vault_seeds: &[&[u8]] = &[
            b"vault",
            authority_key.as_ref(),
            &[bump],
        ];

        let signer_seeds = &[vault_seeds];

        let transfer_accounts = Transfer {
            from: ctx.accounts.vault_token_account.to_account_info(),
            to: ctx.accounts.user_asset_account.to_account_info(),
            authority: ctx.accounts.vault.to_account_info(),
        };

        let transfer_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            transfer_accounts,
            signer_seeds,
        );

        token::transfer(transfer_ctx, amount)?;

        // Update vault accounting.
        let vault = &mut ctx.accounts.vault;

        vault.total_deposited = vault.total_deposited
            .checked_sub(amount)
            .ok_or(VaultError::MathOverflow)?;

        vault.total_shares = vault.total_shares
            .checked_sub(shares)
            .ok_or(VaultError::MathOverflow)?;

        msg!("Withdrawal successful!");
        msg!("Shares burned: {}", shares);
        msg!("Tokens withdrawn: {}", amount);

        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = 8 + VaultState::INIT_SPACE,
        seeds = [b"vault", authority.key().as_ref()],
        bump
    )]
    pub vault: Account<'info, VaultState>,

    pub asset_mint: Account<'info, Mint>,

    #[account(
        init,
        payer = authority,
        associated_token::mint = asset_mint,
        associated_token::authority = vault
    )]
    pub vault_token_account: Account<'info, TokenAccount>,

    #[account(
        init,
        payer = authority,
        seeds = [b"share_mint", vault.key().as_ref()],
        bump,
        mint::decimals = 6,
        mint::authority = vault
    )]
    pub share_mint: Account<'info, Mint>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(
        mut,
        seeds = [b"vault", vault.authority.as_ref()],
        bump = vault.bump,
        has_one = asset_mint,
        has_one = share_mint
    )]
    pub vault: Account<'info, VaultState>,

    pub asset_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = asset_mint,
        associated_token::authority = user
    )]
    pub user_asset_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = asset_mint,
        associated_token::authority = vault
    )]
    pub vault_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub share_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = share_mint,
        associated_token::authority = user
    )]
    pub user_share_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(
        mut,
        seeds = [b"vault", vault.authority.as_ref()],
        bump = vault.bump,
        has_one = asset_mint,
        has_one = share_mint
    )]
    pub vault: Account<'info, VaultState>,

    pub asset_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = asset_mint,
        associated_token::authority = user
    )]
    pub user_asset_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = asset_mint,
        associated_token::authority = vault
    )]
    pub vault_token_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub share_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = share_mint,
        associated_token::authority = user
    )]
    pub user_share_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[account]
#[derive(InitSpace)]
pub struct VaultState {
    pub authority: Pubkey,
    pub asset_mint: Pubkey,
    pub share_mint: Pubkey,
    pub total_deposited: u64,
    pub total_shares: u64,
    pub bump: u8,
}

#[error_code]
pub enum VaultError {
    #[msg("Deposit amount must be greater than zero.")]
    ZeroAmount,

    #[msg("Mathematical overflow or division error.")]
    MathOverflow,

    #[msg("Deposit amount is too small to mint shares.")]
    ZeroShares,

    #[msg("Insufficient balance or vault funds.")]
    InsufficientFunds,
}
