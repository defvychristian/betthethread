"use client";

export const dynamic = "force-dynamic";

import Link from "next/link";
import { useAppMarkets } from "@/hooks/useAppMarkets";
import MarketCard from "@/components/MarketCard";
import { DemoBadge } from "@/components/ui-bits";
import { getLocalTraction } from "@/lib/demo-store";
import { useEffect, useState } from "react";

const STEPS = [
  {
    n: "1",
    title: "Paste the argument",
    body: "Drop any X post URL — a price call, a sports take, a hot debate. The claim becomes the market question.",
  },
  {
    n: "2",
    title: "Both sides stake mUSDC",
    body: "A YES/NO market opens on pm-AMM. No wallet install: your browser gets a burner wallet with 1,000 free test mUSDC.",
  },
  {
    n: "3",
    title: "The thread settles it",
    body: "Price markets resolve on Pyth. Opinion markets resolve with evidence + a 15-minute dispute window. Winners claim 1 mUSDC per token — and the result card goes back to the thread.",
  },
];

export default function Home() {
  const { markets, liveCount, rpcOk, loading } = useAppMarkets();
  const [traction, setTraction] = useState({ trades: 0, volumeUsdc: 0, burnerWallets: 0 });

  useEffect(() => {
    setTraction(getLocalTraction());
  }, [markets]);

  const live = markets.filter((m) => !m.resolved);
  const totalVolume = markets.reduce((s, m) => s + m.volumeUsdc, 0);
  const totalTrades = markets.reduce((s, m) => s + m.trades, 0);

  return (
    <div>
      {/* Hero */}
      <section className="py-14 sm:py-20">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-neon/40 bg-neon/10 px-3 py-1 text-xs font-bold text-neon">
            SOLANA HACKATHON · PERPS &amp; PREDICTION MARKETS
          </span>
          {!rpcOk && (
            <span className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-bold text-gold">
              DEVNET RPC BUSY — SHOWING DEMO DATA
            </span>
          )}
        </div>
        <h1 className="mt-6 max-w-3xl text-5xl font-black leading-[1.05] tracking-tight sm:text-6xl">
          Every argument on X becomes a{" "}
          <span className="text-neon">market.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-zinc-400">
          Paste a post. Open a YES/NO market on Solana. Trade it in one tap with a
          free burner wallet — no install, no devnet switch, no real money. The
          loser pays, the winner gets paid, and the score goes back to the thread.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/markets"
            className="rounded-full bg-neon px-6 py-3 text-base font-black text-ink hover:brightness-110"
          >
            Trade the live markets →
          </Link>
          <Link
            href="/create"
            className="rounded-full border border-line bg-panel px-6 py-3 text-base font-bold hover:border-neon"
          >
            Turn a post into a market
          </Link>
        </div>

        {/* Traction strip */}
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Markets live", value: String(live.length) },
            { label: "Volume (mUSDC)", value: `$${totalVolume.toLocaleString("en-US")}` },
            { label: "Trades", value: String(totalTrades + traction.trades) },
            { label: "Live on-chain", value: liveCount > 0 ? `${liveCount} markets` : "seeding…" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-line bg-panel px-4 py-3">
              <div className="text-2xl font-black">{s.value}</div>
              <div className="text-xs font-semibold text-zinc-500">{s.label}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
          <DemoBadge />
          Seeded markets show demo data until the builder seeds them on devnet
          (see README). Your own trades in this browser are real local activity.
        </p>
      </section>

      {/* How it works */}
      <section className="border-t border-line py-12">
        <h2 className="text-2xl font-black">How it works</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-2xl border border-line bg-panel p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neon text-lg font-black text-ink">
                {s.n}
              </div>
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live markets */}
      <section className="border-t border-line py-12">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-black">Live markets</h2>
          <Link href="/markets" className="text-sm font-bold text-neon hover:underline">
            See all →
          </Link>
        </div>
        {loading ? (
          <p className="mt-6 text-zinc-500">Loading markets…</p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {live.slice(0, 4).map((m) => (
              <MarketCard key={m.slug} market={m} />
            ))}
          </div>
        )}
      </section>

      {/* Why pm-AMM */}
      <section className="border-t border-line py-12">
        <h2 className="text-2xl font-black">Why pm-AMM?</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="font-bold">No order book, no empty markets</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              pm-AMM prices YES/NO with a time-decaying liquidity curve (Paradigm
              pm-AMM): liquidity concentrates near 50%, so a fresh market is
              tradable from the first second — no waiting for a counterparty.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="font-bold">Creators earn from every trade</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Every swap pays a 2% fee — half to the protocol, half to the market
              creator. Turning an argument into a market pays the person who
              started it.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="font-bold">Commitment vaults solve cold start</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Both camps commit mUSDC before launch; the split sets the opening
              odds. If the target is missed, everyone is refunded 1:1.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-panel p-5">
            <h3 className="font-bold">Honest limits</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Devnet only, mock USDC, pm-AMM unaudited. Resolution is
              creator-authority today — Pyth-assisted for price markets, with a
              15-minute dispute window for opinion markets. Full disclosure in the
              README.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
