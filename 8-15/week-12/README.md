# Week 11 — SPL Tokens and Raydium CLMM Pool

## Overview

This week focuses on creating two custom SPL tokens and initializing a Raydium Concentrated Liquidity Market Maker (CLMM) pool on Solana Devnet.

No changes to the Vault smart contract logic were required.

## Wallet

- Network: Solana Devnet
- Wallet: `GwX26FQCMp6Pc68uY3pp9XCk85b34D6cvNochDus5p7T`

## SPL Tokens

Two SPL tokens were created successfully.

| Parameter | TOKEN_A | TOKEN_B |
|---|---|---|
| Mint Address | `2pmdPz3n3VzbtJVynmm5P1CCYB6NDvPbPJVe8kwjqTmf` | `FKiB746PwvVrL2WMG6NFJf9jEWGq4eo5uAixLtETeHPk` |
| Decimals | 6 | 6 |
| Minted Supply | 1,000,000 | 1,000,000 |

## Raydium CLMM Pool

- Pool ID: `DhNC76tSwpVNZ49vyejgZPNPqSiMRFbUWt9ka2aQp6Mr`
- CLMM Program: `DRayAUgENGQBKVaX8owNhgzkEDyoHTGVEGHVJT1E9pfH`
- AMM Config: `CD4aJtX11cqTCAc83nxSPkkh5JW2yjD6uwHeovjqQ1qu`
- Tick Spacing: 60
- Fee: 0.25%
- Initial Price: 1

## Transaction

Pool creation transaction:

https://explorer.solana.com/tx/5opAxHkJqHVN6ha7tBT3rnMdDwoWv6NBsJ2jJvekh5fcWF6VrGB7yNKE2cs11biUZhSQ94RENBfMvxbxRpoWbvXj?cluster=devnet

Pool Explorer:

https://explorer.solana.com/address/DhNC76tSwpVNZ49vyejgZPNPqSiMRFbUWt9ka2aQp6Mr?cluster=devnet

## Implementation

The script `scripts/create-clmm-pool.ts` performs the following operations:

1. Creates two SPL tokens with 6 decimals.
2. Mints 1,000,000 tokens of each type.
3. Loads Raydium CLMM configuration.
4. Creates a CLMM pool with an initial price of 1.
5. Saves token and pool addresses to `devnet-pool.json`.

## Result

Successfully created two SPL tokens and initialized a Raydium CLMM pool on Solana Devnet.

The generated `devnet-pool.json` file stores the deployment information locally and should not be committed because it contains student-specific addresses.
