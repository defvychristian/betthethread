"use client";

import Link from "next/link";
import type { AppMarket } from "@/lib/types";
import { CategoryBadge, Countdown, DemoBadge, LiveBadge, OddsBar } from "./ui-bits";

export default function MarketCard({ market }: { market: AppMarket }) {
  return (
    <Link
      href={`/market/${market.slug}`}
      className="group flex flex-col rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-neon/60"
    >
      <div className="flex items-start justify-between gap-2">
        <CategoryBadge category={market.category} />
        {market.isDemo ? <DemoBadge /> : <LiveBadge />}
      </div>

      <h3 className="mt-3 text-lg font-bold leading-snug group-hover:text-neon">
        {market.question}
      </h3>

      {market.sourcePost && (
        <p className="mt-1 truncate text-xs text-zinc-500">
          from {market.sourcePost.handle} on X ·{" "}
          <span className="underline">view post ↗</span>
        </p>
      )}
      {market.resolution.kind === "pyth" && (
        <p className="mt-1 text-xs text-zinc-500">
          Resolves on Pyth {market.resolution.symbol}/USD — no human judge.
        </p>
      )}

      <div className="mt-4">
        <OddsBar yesPrice={market.yesPrice} />
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-zinc-400">
        <span>
          <span className="font-bold text-white">
            ${market.volumeUsdc.toLocaleString("en-US")}
          </span>{" "}
          volume · {market.trades} trades
        </span>
        <Countdown endsAt={market.endsAt} className="font-semibold text-gold" />
      </div>

      {market.resolved && (
        <div className="mt-3 rounded-lg bg-neon/10 px-3 py-2 text-sm font-bold text-neon">
          Resolved: {market.winner?.toUpperCase()} won
        </div>
      )}
    </Link>
  );
}
