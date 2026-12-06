"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { useAppMarkets } from "@/hooks/useAppMarkets";
import { getLocalTraction } from "@/lib/demo-store";
import type { TractionCounters } from "@/lib/types";

/**
 * Public traction dashboard — the exact numbers the PREDICT bounty judges
 * ask for: users, trades, volume, fees on pm-AMM.
 *
 * Two ledgers, never mixed:
 *  - "This browser" — real local activity (burner wallets created, trades
 *    placed, volume, fees) recorded in localStorage as the user acts.
 *  - "Seeded demo baseline" — the demo numbers shipped with the seeded
 *    markets, labelled as demo. They exist so the dashboard is never empty
 *    before the first real trade; they are not claimed as real traction.
 *
 * Once markets are live on devnet, the on-chain leg (live market count +
 * pool value) is shown alongside, and the README table is updated with
 * dated screenshots + Solscan links.
 */
export default function DashboardPage() {
  const { markets, liveCount } = useAppMarkets();
  const [local, setLocal] = useState<TractionCounters>({
    burnerWallets: 0,
    trades: 0,
    volumeUsdc: 0,
    feesUsdc: 0,
  });

  useEffect(() => {
    setLocal(getLocalTraction());
  }, [markets]);

  const demoVolume = markets.reduce((s, m) => s + m.volumeUsdc, 0);
  const demoTrades = markets.reduce((s, m) => s + m.trades, 0);
  const demoFees = demoVolume * 0.02;

  const cards = [
    {
      label: "Burner wallets (this browser)",
      value: String(local.burnerWallets + 1),
      sub: "1 active burner in this browser + wallets you created",
      real: true,
    },
    {
      label: "Trades (this browser)",
      value: String(local.trades),
      sub: "Real trades placed from this browser (live + simulated)",
      real: true,
    },
    {
      label: "Volume (this browser)",
      value: `$${local.volumeUsdc.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
      sub: "mUSDC traded from this browser",
      real: true,
    },
    {
      label: "Fees earned (this browser)",
      value: `$${local.feesUsdc.toFixed(2)}`,
      sub: "2% swap fee — half to market creators",
      real: true,
    },
  ];

  return (
    <div className="pt-10">
      <h1 className="text-3xl font-black">Traction dashboard</h1>
      <p className="mt-2 max-w-2xl text-zinc-400">
        Public, honest numbers. The PREDICT bounty weighs real users, trades,
        volume and fees — so this page separates what this browser actually did
        from the seeded demo baseline, and never mixes the two.
      </p>

      <h2 className="mt-8 text-xl font-bold">This browser — real local activity</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-neon/30 bg-panel px-4 py-4">
            <div className="text-3xl font-black">{c.value}</div>
            <div className="mt-1 text-sm font-bold">{c.label}</div>
            <div className="mt-1 text-xs text-zinc-500">{c.sub}</div>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-xl font-bold">Seeded demo baseline — clearly demo</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Seeded markets", value: String(markets.length) },
          { label: "Demo volume", value: `$${demoVolume.toLocaleString("en-US")}` },
          { label: "Demo trades", value: String(demoTrades) },
          { label: "Demo fees (2%)", value: `$${demoFees.toFixed(0)}` },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl border border-gold/30 bg-panel px-4 py-4">
            <div className="text-3xl font-black text-gold">{c.value}</div>
            <div className="mt-1 text-sm font-bold">{c.label}</div>
            <div className="mt-1 text-xs text-zinc-500">Seeded config — not real trades</div>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-lg font-bold">On-chain status</h2>
        <ul className="mt-3 space-y-2 text-sm text-zinc-400">
          <li>
            ● Program:{" "}
            <span className="font-mono text-zinc-200">
              GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y
            </span>{" "}
            (devnet)
          </li>
          <li>
            ● Collateral: mock USDC{" "}
            <span className="font-mono text-zinc-200">
              3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ
            </span>
          </li>
          <li>
            ● Markets live on-chain right now:{" "}
            <span className="font-bold text-white">{liveCount}</span> of {markets.length}{" "}
            seeded
          </li>
          <li>
            ● Reference app (pm-AMM):{" "}
            <a href="https://pm-amm-devnet.vercel.app" target="_blank" rel="noreferrer" className="text-neon underline">
              pm-amm-devnet.vercel.app ↗
            </a>
          </li>
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-zinc-500">
          How traction is counted: every trade (live or simulated) increments the
          local counters; live trades also leave a Solscan trail. For the
          submission, the README carries a dated table + screenshots + Solscan
          links — the in-app numbers are the live source of truth, the README is
          the frozen record.
        </p>
      </div>
    </div>
  );
}
