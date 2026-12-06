/**
 * Demo-mode store (localStorage only).
 *
 * Demo markets have no on-chain state yet, so simulated trades, positions
 * and traction counters live here. Everything written here is labelled
 * "simulated" in the UI and never mixed into live on-chain numbers.
 * When a market goes live, its demo state is ignored and the chain is read.
 */
import type { DemoPosition, DemoTrade, Side, TractionCounters } from "./types";

const POSITIONS_KEY = "betthethread-demo-positions";
const TRADES_KEY = "betthethread-demo-trades";
const TRACTION_KEY = "betthethread-demo-traction";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

/** Demo price/volume deltas per market, derived from simulated trades. */
export function demoDeltas(): Record<
  string,
  { volumeDelta: number; tradesDelta: number; priceShift: number }
> {
  const trades = read<DemoTrade[]>(TRADES_KEY, []);
  const out: Record<string, { volumeDelta: number; tradesDelta: number; priceShift: number }> = {};
  for (const t of trades) {
    const d = (out[t.slug] ??= { volumeDelta: 0, tradesDelta: 0, priceShift: 0 });
    d.volumeDelta += t.amountUsdc;
    d.tradesDelta += 1;
    // A buy nudges the displayed demo price ~0.2% per $10, capped by clamp01 upstream.
    d.priceShift += (t.side === "yes" ? 1 : -1) * Math.min(t.amountUsdc / 10, 5) * 0.002;
  }
  return out;
}

export function recordDemoTrade(trade: DemoTrade) {
  const trades = read<DemoTrade[]>(TRADES_KEY, []);
  trades.unshift(trade);
  write(TRADES_KEY, trades.slice(0, 200));
}

export function getDemoPositions(): DemoPosition[] {
  return read<DemoPosition[]>(POSITIONS_KEY, []);
}

export function addDemoPosition(pos: DemoPosition) {
  const positions = read<DemoPosition[]>(POSITIONS_KEY, []);
  const existing = positions.find((p) => p.slug === pos.slug && p.side === pos.side);
  if (existing) {
    existing.amountRaw += pos.amountRaw;
    existing.paidUsdc += pos.paidUsdc;
  } else {
    positions.push(pos);
  }
  write(POSITIONS_KEY, positions);
}

export function getDemoTrades(): DemoTrade[] {
  return read<DemoTrade[]>(TRADES_KEY, []);
}

/** Traction counters for THIS browser's real usage (not the seeded baseline). */
export function getLocalTraction(): TractionCounters {
  return read<TractionCounters>(TRACTION_KEY, {
    burnerWallets: 0,
    trades: 0,
    volumeUsdc: 0,
    feesUsdc: 0,
  });
}

export function bumpTraction(patch: Partial<TractionCounters>) {
  const cur = getLocalTraction();
  write(TRACTION_KEY, {
    burnerWallets: cur.burnerWallets + (patch.burnerWallets ?? 0),
    trades: cur.trades + (patch.trades ?? 0),
    volumeUsdc: cur.volumeUsdc + (patch.volumeUsdc ?? 0),
    feesUsdc: cur.feesUsdc + (patch.feesUsdc ?? 0),
  });
}

/** Dispute flags on a resolution (opinion markets, 15-min window). */
const DISPUTES_KEY = "betthethread-disputes";
export function getDisputes(): Record<string, { at: number; reason: string }[]> {
  return read<Record<string, { at: number; reason: string }[]>>(DISPUTES_KEY, {});
}
export function addDispute(slug: string, reason: string) {
  const all = getDisputes();
  (all[slug] ??= []).push({ at: Date.now(), reason });
  write(DISPUTES_KEY, all);
}
