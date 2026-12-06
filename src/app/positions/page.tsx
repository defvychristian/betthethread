"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAppMarkets } from "@/hooks/useAppMarkets";
import { useWallet } from "@/lib/wallet";
import { getDemoPositions, getDemoTrades } from "@/lib/demo-store";
import { DemoBadge } from "@/components/ui-bits";
import type { DemoPosition } from "@/lib/types";

export default function PositionsPage() {
  const wallet = useWallet();
  const { markets, refresh } = useAppMarkets();
  const [demoPositions, setDemoPositions] = useState<DemoPosition[]>([]);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [note, setNote] = useState<string>("");

  useEffect(() => {
    setDemoPositions(getDemoPositions());
  }, [markets]);

  const bySlug = new Map(markets.map((m) => [m.slug, m]));
  const demoTrades = getDemoTrades();

  async function claimDemo(slug: string, side: "yes" | "no") {
    // Demo markets in this build never resolve on their own; this is the
    // claim UI path for a market that DID resolve (wired for live claims).
    setClaiming(`${slug}-${side}`);
    setNote(
      "Demo markets are not resolved yet, so there is nothing to claim. Once a market resolves, winners claim 1 mUSDC per winning token here.",
    );
    setClaiming(null);
  }

  async function claimLive(slug: string) {
    const market = bySlug.get(slug);
    if (!market?.live || !wallet.client) return;
    setClaiming(slug);
    setNote("");
    try {
      const { PublicKey } = await import("@solana/web3.js");
      const sig = await wallet.client.send.claimWinnings(new PublicKey(market.live.pda));
      setNote(`Claimed winnings on devnet — signature ${sig.slice(0, 12)}…`);
      await wallet.refreshBurner();
      refresh();
    } catch (e) {
      setNote(`Claim failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setClaiming(null);
    }
  }

  return (
    <div className="pt-10">
      <h1 className="text-3xl font-black">Positions &amp; claims</h1>
      <p className="mt-2 max-w-2xl text-zinc-400">
        Your YES/NO tokens across markets. 1 winning token = 1 mUSDC at
        settlement. Losing tokens are worth 0 — redeem a YES+NO pair for 1 mUSDC
        any time before resolution.
      </p>

      {note && (
        <div className="mt-4 rounded-xl bg-gold/10 px-4 py-3 text-sm text-gold">{note}</div>
      )}

      <h2 className="mt-8 text-xl font-bold">Your positions</h2>
      {demoPositions.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-panel p-8 text-center">
          <p className="font-bold">No positions yet.</p>
          <p className="mt-1 text-sm text-zinc-500">
            Buy YES or NO on any market — your first trade takes one tap with the
            burner wallet.
          </p>
          <Link
            href="/markets"
            className="mt-4 inline-block rounded-full bg-neon px-5 py-2 text-sm font-black text-ink"
          >
            Browse markets →
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {demoPositions.map((p) => {
            const m = bySlug.get(p.slug);
            const key = `${p.slug}-${p.side}`;
            const resolved = m?.resolved ?? false;
            const won = resolved && m?.winner === p.side;
            return (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel px-5 py-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{m?.question ?? p.slug}</span>
                    <DemoBadge />
                  </div>
                  <p className="mt-1 text-sm text-zinc-400">
                    {(p.amountRaw / 1e6).toFixed(2)}{" "}
                    <span className={p.side === "yes" ? "font-bold text-neon" : "font-bold text-no"}>
                      {p.side.toUpperCase()}
                    </span>{" "}
                    · paid {p.paidUsdc.toFixed(2)} mUSDC ·{" "}
                    {resolved
                      ? won
                        ? "WINNER — claimable"
                        : "lost"
                      : "open"}
                  </p>
                </div>
                <div className="flex gap-2">
                  {resolved && won && (
                    <button
                      onClick={() => claimDemo(p.slug, p.side)}
                      disabled={claiming === key}
                      className="rounded-full bg-neon px-4 py-2 text-sm font-black text-ink disabled:opacity-40"
                    >
                      Claim {(p.amountRaw / 1e6).toFixed(2)} mUSDC
                    </button>
                  )}
                  {m?.live && (
                    <button
                      onClick={() => claimLive(p.slug)}
                      disabled={claiming === p.slug}
                      className="rounded-full border border-neon px-4 py-2 text-sm font-bold text-neon disabled:opacity-40"
                    >
                      Claim on-chain
                    </button>
                  )}
                  <Link
                    href={`/market/${p.slug}`}
                    className="rounded-full border border-line px-4 py-2 text-sm font-bold"
                  >
                    View market
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <h2 className="mt-10 text-xl font-bold">Recent trades (this browser)</h2>
      {demoTrades.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">No trades yet in this browser.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-panel text-zinc-400">
                <th className="px-4 py-2">Market</th>
                <th className="px-4 py-2">Side</th>
                <th className="px-4 py-2">Paid</th>
                <th className="px-4 py-2">Received</th>
                <th className="px-4 py-2">Type</th>
              </tr>
            </thead>
            <tbody>
              {demoTrades.slice(0, 20).map((t, i) => (
                <tr key={i} className="border-b border-line/50 last:border-0">
                  <td className="px-4 py-2">{bySlug.get(t.slug)?.question ?? t.slug}</td>
                  <td className={`px-4 py-2 font-bold ${t.side === "yes" ? "text-neon" : "text-no"}`}>
                    {t.side.toUpperCase()}
                  </td>
                  <td className="px-4 py-2 font-mono">{t.amountUsdc.toFixed(2)} mUSDC</td>
                  <td className="px-4 py-2 font-mono">{(t.outRaw / 1e6).toFixed(2)} tokens</td>
                  <td className="px-4 py-2 text-xs text-gold">simulated</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-6 text-xs leading-relaxed text-zinc-500">
        Wallet:{" "}
        <span className="font-mono text-zinc-300">
          {wallet.publicKey ? wallet.publicKey.toBase58() : "—"}
        </span>{" "}
        ({wallet.kind}). Balances:{" "}
        {wallet.burnerBalances
          ? `${wallet.burnerBalances.usdc.toFixed(0)} mUSDC · ${wallet.burnerBalances.sol.toFixed(3)} SOL`
          : "—"}
        . On-chain positions for live markets are read from your YES/NO token
        accounts; demo positions are stored locally and labelled simulated.
      </p>
    </div>
  );
}
