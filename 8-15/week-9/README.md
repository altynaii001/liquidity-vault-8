# Week 9: Liquidity Vault Deposit and Withdrawal

## Overview

Development of deposit and withdrawal functionality for a Solana-based Liquidity Vault using the Anchor Framework.

## Implemented Features

- Vault initialization
- Vault PDA creation
- VaultState account
- Asset Mint configuration
- Vault Token Account creation
- Share Mint creation
- Deposit tokens into the Vault
- Mint shares to users
- Withdraw tokens from the Vault
- Burn shares during withdrawal
- Calculate withdrawal amounts proportionally
- Validate user balances
- Reject withdrawals exceeding available shares

## Technologies

- Solana
- Anchor Framework 0.31.1
- Rust
- TypeScript
- SPL Token

## Testing

- Anchor build: successful
- Local validator deployment: successful
- Vault initialization: passed
- Deposit: passed
- Share minting: passed
- Withdrawal: passed
- Share burning: passed
- Excessive withdrawal protection: passed

## Test Results

1 passing

### Test Scenario

| Operation | Result |
|---|---:|
| Initial deposit | 100 tokens |
| Shares minted | 100 |
| Withdrawal | 40 tokens |
| Remaining Vault balance | 60 tokens |
| Remaining user shares | 60 |
| Excessive withdrawal | Rejected |

## Program ID

`96ASXMCGSBzwTM9ijRsEMjtfTMFDoPiW6PJYs4d2Jkp`

## Conclusion

Week 9 implements and tests the core deposit and withdrawal operations of the Liquidity Vault.
