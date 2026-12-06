import type { SeededMarket } from "./types";

/**
 * SEEDED MARKETS — 8 markets, live on Solana devnet (see
 * public/live-markets.json, written by scripts/seed-markets.cjs).
 *
 * Source of truth mirror of scripts/seed-markets.cjs — keep the two in
 * sync. The app matches live on-chain markets to this config by EXACT
 * question text (see lib/pm-amm.ts), so never reword a question here
 * without re-creating the market on-chain.
 *
 * Strikes re-based 5 Dec 2026 ~15:40 UTC after the 2–4 Dec crash
 * (SOL ~$55, BTC ~$42,700, ETH ~$1,301). The original plan's strikes
 * ($150/$160 SOL, $95k/$100k BTC) were already decided NO and were
 * never created. Questions are <= 64 bytes (pm-AMM name limit), so
 * M6/M7/M8 use shortened wording with the same meaning as
 * ~/workspace/solana-kompetisi/seeded-markets.md.
 *
 * durationSecs is the demo-fallback countdown (live markets use the
 * on-chain endTs). Values below were computed 5 Dec 2026 ~15:42 UTC
 * from creation time to each absolute end time in UTC.
 *
 * 3 Pyth price markets (SOL / BTC closes + BTC touch)
 * 1 relative price market (SOL vs BTC)
 * 1 Crypto-Twitter market (post likes)
 * 2 community markets (trades / unique traders)
 */
export const SEEDED_MARKETS: SeededMarket[] = [
  {
    slug: "sol-above-55-dec6",
    question: "Will SOL close above $55 on 6 December 2026?",
    category: "price",
    seedPrice: 0.5,
    durationSecs: 116213,
    depositUsdc: 50,
    resolution: { kind: "pyth", symbol: "SOL", target: 55, direction: "above" },
    demoVolumeUsdc: 1240,
    demoTrades: 86,
    blurb:
      "The first market to resolve. YES if the first Pyth SOL/USD price at or after 23:59 UTC on 6 Dec 2026 is above $55.",
  },
  {
    slug: "btc-above-45k-dec8",
    question: "Will BTC close above $45,000 at 12:00 UTC on 8 December 2026?",
    category: "price",
    seedPrice: 0.55,
    durationSecs: 245873,
    depositUsdc: 100,
    resolution: { kind: "pyth", symbol: "BTC", target: 45000, direction: "above" },
    demoVolumeUsdc: 3820,
    demoTrades: 214,
    blurb:
      "YES if the first Pyth BTC/USD price at or after 12:00 UTC on 8 Dec 2026 is above $45,000. One price, one time.",
  },
  {
    slug: "sol-above-60-dec12",
    question: "Will SOL close above $60 on 12 December 2026?",
    category: "price",
    seedPrice: 0.45,
    durationSecs: 634613,
    depositUsdc: 100,
    resolution: { kind: "pyth", symbol: "SOL", target: 60, direction: "above" },
    demoVolumeUsdc: 965,
    demoTrades: 61,
    blurb:
      "The longest price market in the set. YES if the first Pyth SOL/USD price at or after 23:59 UTC on 12 Dec 2026 is above $60.",
  },
  {
    slug: "btc-touches-50k-dec15",
    question: "Will BTC touch $50,000 at any point before 15 December 2026?",
    category: "crypto-twitter",
    seedPrice: 0.4,
    durationSecs: 807473,
    depositUsdc: 50,
    resolution: { kind: "pyth", symbol: "BTC", target: 50000, direction: "above" },
    demoVolumeUsdc: 2180,
    demoTrades: 143,
    blurb:
      "The round-number market. YES if any Pyth BTC/USD price published between creation and 00:00 UTC on 15 Dec 2026 is $50,000 or above.",
  },
  {
    slug: "sol-outperforms-btc-dec13",
    question: "Will SOL outperform BTC from 6 December to 13 December 2026?",
    category: "price",
    seedPrice: 0.5,
    durationSecs: 677873,
    depositUsdc: 50,
    resolution: {
      kind: "manual",
      evidenceUrl: "https://pyth.network/price-feeds/crypto-sol-usd",
    },
    demoVolumeUsdc: 1740,
    demoTrades: 128,
    blurb:
      "SOL vs BTC, seven days, one winner. YES if SOL gains more (or loses less) than BTC in % terms between 12:00 UTC 6 Dec and 12:00 UTC 13 Dec, measured with Pyth SOL/USD and BTC/USD.",
  },
  {
    slug: "post-1000-likes-dec12",
    question: "Will this post reach 1,000 likes by 12 December 2026?",
    category: "crypto-twitter",
    sourcePost: {
      handle: "@solana",
      url: "https://x.com/solana",
      text: "The market is about the thread itself — the linked @solana post needs 1,000 likes by 12:00 UTC on 12 Dec 2026.",
    },
    seedPrice: 0.35,
    durationSecs: 591473,
    depositUsdc: 50,
    resolution: { kind: "manual", evidenceUrl: "https://x.com/solana" },
    demoVolumeUsdc: 2910,
    demoTrades: 187,
    blurb:
      "The purest BetTheThread market. YES if the linked @solana post shows 1,000 likes or more at 12:00 UTC on 12 Dec 2026.",
  },
  {
    slug: "100-trades-dec12",
    question: "Will BetTheThread reach 100 trades by 12 December 2026?",
    category: "community",
    seedPrice: 0.6,
    durationSecs: 591473,
    depositUsdc: 25,
    resolution: { kind: "manual", evidenceUrl: "https://betthethread.vercel.app/dashboard" },
    demoVolumeUsdc: 640,
    demoTrades: 52,
    blurb:
      "The community market. YES if the BetTheThread traction dashboard shows 100 or more total devnet trades by 12:00 UTC on 12 Dec 2026.",
  },
  {
    slug: "50-unique-traders-dec15",
    question: "Will 50 unique traders trade on BetTheThread by 15 Dec 2026?",
    category: "community",
    seedPrice: 0.45,
    durationSecs: 850673,
    depositUsdc: 25,
    resolution: { kind: "manual", evidenceUrl: "https://betthethread.vercel.app/dashboard" },
    demoVolumeUsdc: 410,
    demoTrades: 39,
    blurb:
      "The closing community market. YES if 50 or more unique burner wallets have made at least one trade by 12:00 UTC on 15 Dec 2026.",
  },
];

/** X-post URL parser: extracts handle + status id from a pasted X/Twitter URL. */
export function parseXUrl(url: string): { handle: string; statusId: string } | null {
  const m = url
    .trim()
    .match(
      /(?:https?:\/\/)?(?:www\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/,
    );
  if (!m) return null;
  return { handle: m[1], statusId: m[2] };
}

/** Turn a pasted X URL into a draft market question. */
export function draftQuestionFromX(url: string): string {
  const parsed = parseXUrl(url);
  if (!parsed) return "";
  return `Will @${parsed.handle}'s claim come true?`;
}
