"use client";

export const dynamic = "force-dynamic";

import { useMemo, useState } from "react";
import { useAppMarkets } from "@/hooks/useAppMarkets";
import MarketCard from "@/components/MarketCard";
import { DemoBadge } from "@/components/ui-bits";

type Filter = "all" | "live" | "closing" | "resolved";

export default function MarketsPage() {
  const { markets, liveCount, loading } = useAppMarkets();
  const [filter, setFilter] = useState<Filter>("all");
  const [cat, setCat] = useState<string>("all");

  const now = Math.floor(Date.now() / 1000);
  const filtered = useMemo(() => {
    return markets.filter((m) => {
      if (cat !== "all" && m.category !== cat) return false;
      if (filter === "live") return !m.resolved && m.endsAt > now;
      if (filter === "closing") return !m.resolved && m.endsAt - now < 3600;
      if (filter === "resolved") return m.resolved;
      return true;
    });
  }, [markets, filter, cat, now]);

  const cats = ["all", "price", "crypto-twitter", "sports", "culture", "community"];

  return (
    <div className="pt-10">
      <h1 className="text-3xl font-black">Markets</h1>
      <p className="mt-2 max-w-2xl text-zinc-400">
        Every open argument, priced. {liveCount > 0 ? `${liveCount} live on devnet.` : "Seeded markets show demo data until the builder seeds them on devnet."}{" "}
        Trades settle in mock USDC — 1 winning token = 1 mUSDC.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {(["all", "live", "closing", "resolved"] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-4 py-1.5 text-sm font-bold capitalize ${
              filter === f ? "border-neon bg-neon/15 text-neon" : "border-line text-zinc-300"
            }`}
          >
            {f === "closing" ? "Closing soon" : f}
          </button>
        ))}
        <span className="mx-1 hidden border-l border-line sm:block" />
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
              cat === c ? "border-neon bg-neon/15 text-neon" : "border-line text-zinc-400"
            }`}
          >
            {c === "all" ? "All categories" : c}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="mt-8 text-zinc-500">Loading markets…</p>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-panel p-8 text-center">
          <p className="font-bold">No markets match this filter.</p>
          <p className="mt-1 text-sm text-zinc-500">
            Try another filter — or be the first to turn an argument into a market.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map((m) => (
            <MarketCard key={m.slug} market={m} />
          ))}
        </div>
      )}

      <p className="mt-6 flex items-center gap-2 text-xs text-zinc-500">
        <DemoBadge />
        Markets labelled DEMO DATA are seeded config, not on-chain state.
      </p>
    </div>
  );
}
