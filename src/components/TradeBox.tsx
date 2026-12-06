"use client";

/**
 * YES/NO trade box.
 *
 * LIVE path (market has an on-chain PDA + a funded signer):
 *   quote via lib/pm-amm-helpers.ts quoteSwap() -> minOutput() at 1% slippage
 *   -> client.send.swap(pda, direction, amountRaw, minOut).
 *   Amounts to send.swap are RAW 6-dp units; everything else is human USDC.
 *
 * DEMO path (seeded market not on-chain yet):
 *   the trade is simulated in localStorage and labelled as such — the user
 *   still gets the full flow (quote, position, claim preview) with zero
 *   chance of mistaking it for a real trade.
 */
import { useEffect, useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { mapAnchorError, type MarketAccount } from "@pm-amm/sdk";
import { useWallet } from "@/lib/wallet";
import { minOutput, quoteSwap } from "@/lib/pm-amm-helpers";
import { SOLSCAN_TX } from "@/lib/constants";
import {
  addDemoPosition,
  bumpTraction,
  recordDemoTrade,
} from "@/lib/demo-store";
import type { AppMarket, Side } from "@/lib/types";

const QUICK_AMOUNTS = [1, 5, 10, 25];

export default function TradeBox({
  market,
  onTraded,
}: {
  market: AppMarket;
  onTraded?: () => void;
}) {
  const wallet = useWallet();
  const [side, setSide] = useState<Side>("yes");
  const [amount, setAmount] = useState("5");
  const [account, setAccount] = useState<MarketAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err" | "info"; text: string; sig?: string } | null>(null);

  const pda = useMemo(
    () => (market.live ? new PublicKey(market.live.pda) : null),
    [market.live],
  );
  const isLive = !market.isDemo && pda !== null && wallet.client !== null;

  // Live markets: keep the on-chain account fresh (poll >= 15s, devnet 429s).
  useEffect(() => {
    if (!pda || !wallet.client) return;
    let cancelled = false;
    const load = async () => {
      try {
        const acc = await wallet.client!.fetchMarket(pda);
        if (!cancelled && acc) setAccount(acc);
      } catch {
        /* RPC hiccup — keep the last good account */
      }
    };
    load();
    const t = setInterval(load, 15_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [pda, wallet.client]);

  const amountNum = Number(amount) || 0;
  const amountRaw = Math.round(amountNum * 1_000_000);

  // Quote: live = exact helper quote; demo = price-based estimate (labelled).
  const quote = useMemo(() => {
    if (amountRaw <= 0) return null;
    if (account) {
      try {
        const dir = side === "yes" ? "usdcToYes" : "usdcToNo";
        const q = quoteSwap(account, dir, amountRaw);
        return { outRaw: q.out, feeRaw: q.fee, exact: true as const };
      } catch {
        return null;
      }
    }
    // Demo estimate: tokens ≈ amount / price, minus the 2% fee.
    const price = side === "yes" ? market.yesPrice : 1 - market.yesPrice;
    const net = amountNum * 0.98;
    return {
      outRaw: Math.round((net / Math.max(price, 0.01)) * 1_000_000),
      feeRaw: Math.round(amountNum * 0.02 * 1_000_000),
      exact: false as const,
    };
  }, [account, amountRaw, amountNum, side, market.yesPrice]);

  const disabled =
    market.resolved ||
    market.endsAt * 1000 < Date.now() ||
    amountNum <= 0 ||
    busy ||
    (!isLive && !market.isDemo);

  async function trade() {
    if (!quote || amountNum <= 0) return;
    setBusy(true);
    setMsg(null);
    try {
      if (isLive && pda && wallet.client) {
        const dir = side === "yes" ? "usdcToYes" : "usdcToNo";
        const minOut = minOutput({ out: quote.outRaw, fee: quote.feeRaw, avgPrice: 0 });
        const sig = await wallet.client.send.swap(pda, dir, amountRaw, minOut);
        bumpTraction({ trades: 1, volumeUsdc: amountNum, feesUsdc: amountNum * 0.02 });
        setMsg({
          kind: "ok",
          text: `Bought ${side.toUpperCase()} with ${amountNum} mUSDC — on-chain, devnet.`,
          sig,
        });
        await wallet.refreshBurner();
      } else {
        // Demo simulation — clearly labelled, local only.
        recordDemoTrade({
          slug: market.slug,
          side,
          amountUsdc: amountNum,
          outRaw: quote.outRaw,
          at: Date.now(),
          simulated: true,
        });
        addDemoPosition({
          slug: market.slug,
          side,
          amountRaw: quote.outRaw,
          paidUsdc: amountNum,
          at: Date.now(),
        });
        bumpTraction({ trades: 1, volumeUsdc: amountNum, feesUsdc: amountNum * 0.02 });
        setMsg({
          kind: "info",
          text: `Simulated buy: ${side.toUpperCase()} with ${amountNum} mUSDC (DEMO DATA — this market is not on-chain yet).`,
        });
      }
      onTraded?.();
    } catch (e) {
      const mapped = mapAnchorError(e);
      setMsg({
        kind: "err",
        text: mapped
          ? `Swap failed: ${mapped.name} (${mapped.code})${mapped.msg ? ` — ${mapped.msg}` : ""}`
          : `Swap failed: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold">Trade</h2>
        {isLive ? (
          <span className="rounded-full bg-neon/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-neon">
            LIVE SWAP — DEVNET
          </span>
        ) : (
          <span className="rounded-full bg-gold/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-gold">
            SIMULATED — DEMO DATA
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {(["yes", "no"] as Side[]).map((s) => {
          const pct = Math.round((s === "yes" ? market.yesPrice : 1 - market.yesPrice) * 100);
          const active = side === s;
          return (
            <button
              key={s}
              onClick={() => setSide(s)}
              className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                active
                  ? s === "yes"
                    ? "border-neon bg-neon/15 text-neon"
                    : "border-no bg-no/15 text-no"
                  : "border-line bg-panel-2 text-zinc-300 hover:border-zinc-500"
              }`}
            >
              <div className="text-sm font-black uppercase">{s}</div>
              <div className="text-2xl font-black">{pct}¢</div>
              <div className="text-[11px] opacity-70">
                {s === "yes" ? "Yes wins" : "No wins"} · 1 token = 1 mUSDC
              </div>
            </button>
          );
        })}
      </div>

      <label className="mt-4 block text-xs font-semibold text-zinc-400">
        Amount (mUSDC)
      </label>
      <div className="mt-1 flex gap-2">
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
          inputMode="decimal"
          className="w-full rounded-xl border border-line bg-ink px-3 py-2.5 font-mono text-lg outline-none focus:border-neon"
          placeholder="5"
        />
      </div>
      <div className="mt-2 flex gap-2">
        {QUICK_AMOUNTS.map((a) => (
          <button
            key={a}
            onClick={() => setAmount(String(a))}
            className={`rounded-full border px-3 py-1 text-xs font-bold ${
              amountNum === a ? "border-neon bg-neon/15 text-neon" : "border-line text-zinc-300"
            }`}
          >
            ${a}
          </button>
        ))}
      </div>

      {quote && (
        <div className="mt-4 space-y-1 rounded-xl bg-ink px-3 py-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-zinc-400">You receive (est.)</span>
            <span className="font-mono font-bold">
              {(quote.outRaw / 1_000_000).toFixed(2)} {side.toUpperCase()}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Fee (2% · 1% to creator)</span>
            <span className="font-mono">{(quote.feeRaw / 1_000_000).toFixed(3)} mUSDC</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-400">Quote</span>
            <span className="font-mono">{quote.exact ? "exact (pm-AMM)" : "estimate (demo)"}</span>
          </div>
        </div>
      )}

      <button
        onClick={trade}
        disabled={disabled}
        className={`mt-4 w-full rounded-xl py-3 text-base font-black transition-colors ${
          side === "yes" ? "bg-neon text-ink hover:brightness-110" : "bg-no text-white hover:brightness-110"
        } disabled:cursor-not-allowed disabled:opacity-40`}
      >
        {busy
          ? "Confirming…"
          : market.resolved
            ? "Market resolved"
            : wallet.kind === "none"
              ? "Creating your burner wallet…"
              : `Buy ${side.toUpperCase()} — ${amountNum || 0} mUSDC`}
      </button>

      {wallet.burnerStatus === "error" && wallet.burnerError && (
        <p className="mt-3 text-xs text-no">
          Burner wallet could not be funded: {wallet.burnerError}. Faucet allows 1
          claim per wallet per hour.
        </p>
      )}
      {wallet.burnerBalances && wallet.burnerBalances.usdc < amountNum && isLive && (
        <p className="mt-3 text-xs text-gold">
          Balance ({wallet.burnerBalances.usdc.toFixed(0)} mUSDC) is below this trade size.
        </p>
      )}

      {msg && (
        <div
          className={`mt-3 rounded-xl px-3 py-2.5 text-sm ${
            msg.kind === "ok"
              ? "bg-neon/10 text-neon"
              : msg.kind === "err"
                ? "bg-no/10 text-no"
                : "bg-gold/10 text-gold"
          }`}
        >
          {msg.text}{" "}
          {msg.sig && (
            <a
              href={SOLSCAN_TX(msg.sig)}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              View on Solscan ↗
            </a>
          )}
        </div>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
        Devnet only — mock USDC with no real value. 1 winning token = 1 mUSDC at
        settlement. Swaps use the pm-AMM helper quote (1% slippage); never
        hand-rolled.
      </p>
    </div>
  );
}
