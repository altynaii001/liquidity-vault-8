# Week 12 — Raydium CLMM Swap Integration

## Overview

This week focuses on integrating Raydium Concentrated Liquidity Market Maker (CLMM) into the Liquidity Vault program using Cross-Program Invocation (CPI).

The vault can swap tokens between TOKEN_A and TOKEN_B through a Raydium CLMM pool.

## Implemented Instructions

### 1. add_pair_token

- Allows the admin to add TOKEN_B to the vault.
- Creates a PDA token account for TOKEN_B.
- Stores the TOKEN_B mint and token account in the vault state.
- Can be executed only once.

### 2. swap

The admin can swap tokens through the Raydium CLMM pool.

Parameters:

- `amount_in` — amount of input tokens.
- `minimum_amount_out` — minimum acceptable output amount.
- `a_to_b` — swap direction.

Swap directions:

- `true` — TOKEN_A to TOKEN_B.
- `false` — TOKEN_B to TOKEN_A.

The instruction uses the vault PDA as the signer and applies slippage protection through `minimum_amount_out`.

The value `u64::MAX` can be used to swap the entire available input token balance.

## Vault State

During a swap, the vault enters market mode:

- `in_market = true`
- Deposits and withdrawals are temporarily blocked.

After returning TOKEN_B to TOKEN_A, the admin can call `sync_vault` when the TOKEN_B balance is zero and no position is open. The vault then updates its total token balance and returns to normal mode.

## Raydium Integration

The implementation uses:

- Raydium CLMM CPI
- `swap_v2`
- Vault PDA signer seeds
- Tick arrays as remaining accounts
- Slippage protection

## Project Structure

- `programs/liquidity_vault/src/raydium.rs` — Raydium CPI integration.
- `programs/liquidity_vault/src/lib.rs` — vault instructions and program logic.
- `tests/raydium.ts` — Raydium integration tests.
- `scripts/create-clmm-pool.ts` — CLMM pool setup script.

## Build

To check the Anchor program:

```bash
cargo check -p liquidity_vault
