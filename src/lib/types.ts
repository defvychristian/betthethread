/**
 * Shared types for BetTheThread.
 *
 * A market is either LIVE on devnet (has an on-chain PDA + marketId) or a
 * SEEDED DEMO market (realistic mock data, always labelled "DEMO DATA").
 * Demo markets never pretend to be real trades.
 */

export type MarketCategory =
  | "price"
  | "crypto-twitter"
  | "sports"
  | "culture"
  | "community";

export type ResolutionKind =
  | { kind: "pyth"; symbol: "SOL" | "BTC" | "ETH"; target: number; direction: "above" | "below" }
  | { kind: "manual"; evidenceUrl?: string };

export interface SeededMarket {
  slug: string;
  question: string;
  category: MarketCategory;
  /** X post this market is about (the argument that started it). */
  sourcePost?: { handle: string; url: string; text: string };
  /** Seed probability at creation (0..1). */
  seedPrice: number;
  /** Duration in seconds from the demo epoch. */
  durationSecs: number;
  /** Seed liquidity in mUSDC (what the builder deposits at creation). */
  depositUsdc: number;
  resolution: ResolutionKind;
  /** Demo-only starting volume / trade counts (labelled as demo). */
  demoVolumeUsdc: number;
  demoTrades: number;
  blurb: string;
}

export interface LiveMarketRef {
  marketId: number;
  pda: string;
}

/** One market as the UI sees it — demo fields + optional live on-chain state. */
export interface AppMarket extends SeededMarket {
  /** Live on-chain reference once the builder seeds this market (see scripts/seed-markets.cjs). */
  live?: LiveMarketRef;
  /** Epoch seconds when the market closes. Demo: demoEpoch + durationSecs. Live: on-chain endTs. */
  endsAt: number;
  /** Current YES probability 0..1 (live: from pm-AMM reserves; demo: simulated). */
  yesPrice: number;
  volumeUsdc: number;
  trades: number;
  resolved: boolean;
  winner: "yes" | "no" | null;
  /** True when every number on this market is demo data, not on-chain. */
  isDemo: boolean;
}

export type Side = "yes" | "no";

export interface DemoPosition {
  slug: string;
  side: Side;
  /** Tokens held (raw, 6-dp units). */
  amountRaw: number;
  /** mUSDC paid in (human). */
  paidUsdc: number;
  at: number; // epoch ms
}

export interface DemoTrade {
  slug: string;
  side: Side;
  amountUsdc: number;
  outRaw: number;
  at: number;
  simulated: true;
}

export interface TractionCounters {
  burnerWallets: number;
  trades: number;
  volumeUsdc: number;
  feesUsdc: number;
}
