import { PublicKey } from "@solana/web3.js";

/**
 * Devnet-only constants for BetTheThread.
 * The pm-AMM program runs on devnet AND mainnet with the SAME program ID —
 * the cluster is decided by the RPC + collateral mint, so both are pinned
 * to devnet here. Never point this at a mainnet mint.
 */
export const PROGRAM_ID = new PublicKey(
  "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y",
);
export const MUSDC_MINT = new PublicKey(
  "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ", // mock USDC, 6 decimals, devnet only
);
export const DEFAULT_RPC =
  process.env.NEXT_PUBLIC_SOLANA_RPC ?? "https://api.devnet.solana.com";
export const FAUCET_URL = "https://pm-amm-devnet.vercel.app/api/faucet";
export const REFERENCE_APP = "https://pm-amm-devnet.vercel.app";

/** pm-AMM swap fee: 2% on the USDC leg, split 50% creator / 50% protocol. */
export const SWAP_FEE_BPS = 200;
export const CREATOR_FEE_SHARE = 0.5;

export const MIN_MARKET_DURATION_SECS = 300; // on-chain minimum
export const POLL_INTERVAL_MS = 15_000; // public devnet RPC is 429-prone: poll >= 15s
export const DISPUTE_WINDOW_SECS = 15 * 60; // 15-minute dispute window (opinion markets)

export const SOLSCAN_TX = (sig: string) =>
  `https://solscan.io/tx/${sig}?cluster=devnet`;
export const SOLSCAN_ACCOUNT = (addr: string) =>
  `https://solscan.io/account/${addr}?cluster=devnet`;
