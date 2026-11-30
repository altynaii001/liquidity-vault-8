# Week 10 — CPI and Vault Withdrawal

## Overview

This project implements a withdrawal mechanism for a Solana Liquidity Vault using Cross-Program Invocation (CPI).

Users can withdraw underlying tokens by burning their Vault share tokens.

## Implemented Features

- Withdraw tokens from the Liquidity Vault.
- Calculate withdrawal amounts proportionally to the user's shares.
- Burn user share tokens using the user's signature.
- Transfer underlying tokens from the Vault PDA to the user.
- Validate share balances and prevent excessive withdrawals.

## Withdrawal Calculation

The withdrawal amount is calculated using the following formula:

```text
withdraw_amount = shares_to_burn * total_deposited / total_shares
```

This ensures that users receive a proportional amount of the underlying tokens.

## CPI Instructions

The withdrawal operation uses two CPI calls:

### 1. Token Program: Burn

- Burns the user's share tokens.
- Uses the user's signature as authority.
- Reduces the total share supply.

### 2. Token Program: Transfer

- Transfers underlying tokens from the Vault token account to the user's token account.
- Uses the Vault PDA as authority.
- Signs the CPI using PDA signer seeds (`invoke_signed` through Anchor's `new_with_signer`).

## Devnet Verification

The program was deployed and tested on Solana Devnet.

**Program ID:**

`55GVTeTNPgReGFAitXc21LQ7c5iGnZTKoPYWXxyScgWD`

**Withdrawal transaction:**

[View transaction in Solana Explorer](https://explorer.solana.com/tx/5ECprSHX7tp18mGHkCeHkCVbKsrLanFfWQdHY8NZxWGjGNMnGVh23WS7yEYVTimD8AqPy7MYMtJ6YcScayHiytqg?cluster=devnet)

The transaction's Inner Instructions confirm:

- Token Program: Burn — 40 share tokens.
- Token Program: Transfer — 40 underlying tokens.

## Test Results

The Devnet test successfully verified:

| Operation | Result |
|---|---|
| Initialize Vault | Passed |
| Deposit 100 tokens | Passed |
| Mint 100 shares | Passed |
| Withdraw 40 shares | Passed |
| Receive 40 underlying tokens | Passed |
| Remaining Vault balance: 60 tokens | Passed |
| Remaining shares: 60 | Passed |
| Reject excessive withdrawal | Passed |

**Test result: 1 passing**

## Technologies

- Solana
- Anchor Framework
- Rust
- TypeScript
- SPL Token Program
- Cross-Program Invocation (CPI)
- Solana Devnet
