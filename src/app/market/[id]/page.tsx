"use client";

export const dynamic = "force-dynamic";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useAppMarkets } from "@/hooks/useAppMarkets";
import TradeBox from "@/components/TradeBox";
import ShareCard from "@/components/ShareCard";
import { CategoryBadge, Countdown, DemoBadge, LiveBadge, OddsBar } from "@/components/ui-bits";
import { fetchPythPrice, formatAssetPrice, type PythPrice } from "@/lib/pyth";
import { SOLSCAN_ACCOUNT } from "@/lib/constants";
import { getDemoPositions } from "@/lib/demo-store";
import type { AppMarket } from "@/lib/types";

export default function MarketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { markets, loading, refresh } = useAppMarkets();
  const [pyth, setPyth] = useState<PythPrice | null>(null);
  const [myPosition, setMyPosition] = useState<string>("");

  const market: AppMarket | undefined = markets.find((m) => m.slug === id);

  useEffect(() => {
    if (market?.resolution.kind === "pyth") {
      fetchPythPrice(market.resolution.symbol).then(setPyth);
    }
  }, [market?.resolution.kind, market?.resolution]);

  useEffect(() => {
    if (!market) return;
    const pos = getDemoPositions().filter((p) => p.slug === market.slug);
    if (pos.length > 0) {
      setMyPosition(
        pos.map((p) => `${(p.amountRaw / 1e6).toFixed(2)} ${p.side.toUpperCase()}`).join(" · "),
      );
    } else {
      setMyPosition("");
    }
  }, [market]);

  if (loading) return <p className="pt-10 text-zinc-500">Loading market…</p>;
  if (!market) {
    return (
      <div className="pt-10">
        <h1 className="text-3xl font-black">Market not found</h1>
        <p className="mt-2 text-zinc-400">
          This market doesn&apos;t exist (yet). Check the list or create it from an X post.
        </p>
        <Link href="/markets" className="mt-4 inline-block font-bold text-neon hover:underline">
          ← Back to markets
        </Link>
      </div>
    );
  }

  const res = market.resolution;

  return (
    <div className="pt-10">
      <Link href="/markets" className="text-sm font-bold text-zinc-400 hover:text-neon">
        ← All markets
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={market.category} />
            {market.isDemo ? <DemoBadge /> : <LiveBadge />}
            {market.live && (
              <a
                href={SOLSCAN_ACCOUNT(market.live.pda)}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-mono text-zinc-500 underline"
              >
                {market.live.pda.slice(0, 8)}…{market.live.pda.slice(-4)} ↗
              </a>
            )}
          </div>

          <h1 className="mt-4 text-3xl font-black leading-tight sm:text-4xl">{market.question}</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-zinc-400">{market.blurb}</p>

          {market.sourcePost && (
            <a
              href={market.sourcePost.url}
              target="_blank"
              rel="noreferrer"
              className="mt-4 block rounded-2xl border border-line bg-panel p-4 hover:border-neon/50"
            >
              <div className="flex items-center gap-2 text-sm">
                <span className="font-bold">{market.sourcePost.handle}</span>
                <span className="text-zinc-500">· original post on X ↗</span>
              </div>
              <p className="mt-1 text-sm text-zinc-400">{market.sourcePost.text}</p>
            </a>
          )}

          <div className="mt-6 rounded-2xl border border-line bg-panel p-5">
            <OddsBar yesPrice={market.yesPrice} />
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-xl font-black">${market.volumeUsdc.toLocaleString("en-US")}</div>
                <div className="text-xs text-zinc-500">Volume</div>
              </div>
              <div>
                <div className="text-xl font-black">{market.trades}</div>
                <div className="text-xs text-zinc-500">Trades</div>
              </div>
              <div>
                <div className="text-xl font-black">
                  <Countdown endsAt={market.endsAt} />
                </div>
                <div className="text-xs text-zinc-500">Remaining</div>
              </div>
            </div>
            {myPosition && (
              <p className="mt-4 rounded-lg bg-neon/10 px-3 py-2 text-sm font-bold text-neon">
                Your demo position: {myPosition}
              </p>
            )}
            {market.resolved && (
              <p className="mt-4 rounded-lg bg-neon/10 px-3 py-2 text-sm font-bold text-neon">
                Resolved: {market.winner?.toUpperCase()} won. Winners claim 1 mUSDC per token
                on the Positions page.
              </p>
            )}
          </div>

          {/* Resolution evidence */}
          <div className="mt-6 rounded-2xl border border-line bg-panel p-5">
            <h2 className="text-base font-bold">How this resolves</h2>
            {res.kind === "pyth" ? (
              <div className="mt-3 text-sm leading-relaxed text-zinc-400">
                <p>
                  Price market — resolved by the Pyth {res.symbol}/USD feed at expiry
                  (target ${res.target.toLocaleString("en-US")},{" "}
                  {res.direction === "above" ? "above = YES" : "below = YES"}). No human
                  judge; the off-chain resolver reads Hermes and calls{" "}
                  <code className="font-mono text-zinc-300">resolveMarket</code> as
                  creator authority.
                </p>
                <div className="mt-3 rounded-xl bg-ink px-3 py-2.5">
                  {pyth ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {res.symbol}/USD now:{" "}
                        <span className="font-mono font-bold text-white">
                          {formatAssetPrice(res.symbol, pyth.price)}
                        </span>{" "}
                        <span className="text-zinc-500">
                          ±{pyth.confidence.toFixed(2)} ·{" "}
                          {new Date(pyth.publishTime * 1000).toLocaleTimeString("en-GB")} UTC
                        </span>
                      </span>
                      <a
                        href={pyth.evidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-neon underline"
                      >
                        Pyth evidence ↗
                      </a>
                    </div>
                  ) : (
                    <span>Loading Pyth price…</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-3 text-sm leading-relaxed text-zinc-400">
                <p>
                  Opinion market — the creator resolves it after expiry with a public
                  evidence link. A <strong className="text-white">15-minute dispute window</strong>{" "}
                  opens at resolution: anyone can flag it, and a disputed market is not
                  paid out until the evidence is re-checked.
                </p>
                {res.evidenceUrl && (
                  <a
                    href={res.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-neon underline"
                  >
                    Evidence source ↗
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <TradeBox market={market} onTraded={refresh} />
          <ShareCard market={market} />
        </div>
      </div>
    </div>
  );
}
