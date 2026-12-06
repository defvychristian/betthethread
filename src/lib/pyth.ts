/**
 * Price evidence for the resolution panel.
 *
 * Primary source is the Pyth Hermes REST API — the same source the
 * off-chain resolver script reads when it calls `send.resolveMarket`
 * as creator authority. Feed IDs are looked up at runtime by symbol
 * (no hardcoded hex), so a feed rename can't silently break resolution.
 *
 * STATUS 6 Dec 2026 (verified): Hermes `/v2/updates/price/latest`
 * returns HTTP 401 "unauthorized" from this network, while the
 * `/v2/price_feeds` listing still returns 200. Hermes appears to have
 * gated the latest-price endpoint behind auth. Fallbacks below are free
 * public spot-price APIs (no key) verified working 6 Dec 2026:
 * Coinbase, CoinGecko, Kraken. They are EVIDENCE for a human/creator
 * resolution decision — not an on-chain oracle. Before resolving a
 * price market, cross-check at least two sources and record the
 * evidence URL shown in the UI. Never invent a price.
 *
 * Hermes docs: https://hermes.pyth.network
 */

export interface PythPrice {
  symbol: string;
  price: number;
  /** Unix seconds of the price update. */
  publishTime: number;
  /** Confidence interval (+/-), same units as price. 0 for fallback sources. */
  confidence: number;
  feedId: string;
  /** Which source actually served this price. */
  source: "pyth-hermes" | "coinbase" | "coingecko" | "kraken";
  /** Direct link to the evidence (source query). */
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

const COINGECKO_IDS: Record<string, string> = {
  SOL: "solana",
  BTC: "bitcoin",
  ETH: "ethereum",
};

const KRAKEN_PAIRS: Record<string, string> = {
  SOL: "SOLUSD",
  BTC: "XBTUSD",
  ETH: "ETHUSD",
};

/** Coinbase spot price (free, no key). Returns price + fetch time. */
async function fetchCoinbase(symbol: "SOL" | "BTC" | "ETH"): Promise<PythPrice | null> {
  try {
    const url = `https://api.coinbase.com/v2/prices/${symbol}-USD/spot`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: { amount?: string } };
    const price = Number(body.data?.amount);
    if (!Number.isFinite(price) || price <= 0) return null;
    return {
      symbol,
      price,
      publishTime: Math.floor(Date.now() / 1000),
      confidence: 0,
      feedId: `coinbase:${symbol}-USD`,
      source: "coinbase",
      evidenceUrl: url,
    };
  } catch {
    return null;
  }
}

/** CoinGecko simple price (free, no key). */
async function fetchCoinGecko(symbol: "SOL" | "BTC" | "ETH"): Promise<PythPrice | null> {
  try {
    const id = COINGECKO_IDS[symbol];
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = (await res.json()) as Record<string, { usd?: number }>;
    const price = body[id]?.usd;
    if (!Number.isFinite(price) || (price as number) <= 0) return null;
    return {
      symbol,
      price: price as number,
      publishTime: Math.floor(Date.now() / 1000),
      confidence: 0,
      feedId: `coingecko:${id}`,
      source: "coingecko",
      evidenceUrl: url,
    };
  } catch {
    return null;
  }
}

/** Kraken public ticker, last trade close (free, no key). */
async function fetchKraken(symbol: "SOL" | "BTC" | "ETH"): Promise<PythPrice | null> {
  try {
    const pair = KRAKEN_PAIRS[symbol];
    const url = `https://api.kraken.com/0/public/Ticker?pair=${pair}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = (await res.json()) as {
      error?: string[];
      result?: Record<string, { c?: [string, string] }>;
    };
    if (body.error?.length) return null;
    const entry = body.result ? Object.values(body.result)[0] : undefined;
    const price = Number(entry?.c?.[0]);
    if (!Number.isFinite(price) || price <= 0) return null;
    return {
      symbol,
      price,
      publishTime: Math.floor(Date.now() / 1000),
      confidence: 0,
      feedId: `kraken:${pair}`,
      source: "kraken",
      evidenceUrl: url,
    };
  } catch {
    return null;
  }
}

export async function fetchPythPrice(symbol: "SOL" | "BTC" | "ETH"): Promise<PythPrice | null> {
  // 1) Pyth Hermes (primary). Currently 401s from this network — keep first
  // so it works again automatically if Hermes restores free access.
  try {
    const feedId = await findFeedId(symbol);
    if (feedId) {
      const res = await fetch(
        `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${feedId}`,
      );
      if (res.ok) {
        const body = (await res.json()) as {
          parsed: { id: string; price: { price: string; conf: string; expo: number; publish_time: number } }[];
        };
        const p = body.parsed?.[0]?.price;
        if (p) {
          const scale = 10 ** p.expo;
          return {
            symbol,
            price: Number(p.price) * scale,
            publishTime: p.publish_time,
            confidence: Number(p.conf) * scale,
            feedId,
            source: "pyth-hermes",
            evidenceUrl: `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${feedId}`,
          };
        }
      }
    }
  } catch {
    // Fall through to public fallbacks.
  }
  // 2) Free public fallbacks, in order. Verified working 6 Dec 2026.
  return (await fetchCoinbase(symbol)) ?? (await fetchCoinGecko(symbol)) ?? (await fetchKraken(symbol));
}

/** Human-readable price with the right decimals for the asset. */
export function formatAssetPrice(symbol: string, price: number): string {
  const decimals = symbol === "BTC" ? 0 : 2;
  return `$${price.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
