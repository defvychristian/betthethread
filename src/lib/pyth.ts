/**
 * Pyth price evidence for the resolution panel.
 *
 * Price markets resolve from the Pyth Hermes REST API — the same source the
 * off-chain resolver script will read when it calls `send.resolveMarket`
 * as creator authority. Feed IDs are looked up at runtime by symbol
 * (no hardcoded hex), so a feed rename can't silently break resolution.
 *
 * Hermes docs: https://hermes.pyth.network
 */

export interface PythPrice {
  symbol: string;
  price: number;
  /** Unix seconds of the price update. */
  publishTime: number;
  /** Confidence interval (+/-), same units as price. */
  confidence: number;
  feedId: string;
  /** Direct link to the evidence (Hermes latest-price query). */
  evidenceUrl: string;
}

interface PriceFeedEntry {
  id: string;
  attributes: { symbol?: string; display_symbol?: string };
}

/** Find the Crypto.<SYMBOL>/USD feed id from Hermes. */
export async function findFeedId(symbol: "SOL" | "BTC" | "ETH"): Promise<string | null> {
  const res = await fetch(
    `https://hermes.pyth.network/v2/price_feeds?query=${symbol}/USD`,
  );
  if (!res.ok) return null;
  const feeds = (await res.json()) as PriceFeedEntry[];
  const exact = feeds.find((f) => f.attributes.symbol === `Crypto.${symbol}/USD`);
  return exact?.id ?? feeds[0]?.id ?? null;
}

export async function fetchPythPrice(symbol: "SOL" | "BTC" | "ETH"): Promise<PythPrice | null> {
  try {
    const feedId = await findFeedId(symbol);
    if (!feedId) return null;
    const res = await fetch(
      `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${feedId}`,
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      parsed: { id: string; price: { price: string; conf: string; expo: number; publish_time: number } }[];
    };
    const p = body.parsed?.[0]?.price;
    if (!p) return null;
    const scale = 10 ** p.expo;
    return {
      symbol,
      price: Number(p.price) * scale,
      publishTime: p.publish_time,
      confidence: Number(p.conf) * scale,
      feedId,
      evidenceUrl: `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${feedId}`,
    };
  } catch {
    return null;
  }
}

/** Human-readable price with the right decimals for the asset. */
export function formatAssetPrice(symbol: string, price: number): string {
  const decimals = symbol === "BTC" ? 0 : 2;
  return `$${price.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
