"use client";

import { useState } from "react";
import type { AppMarket } from "@/lib/types";

/**
 * Shareable result card — the viral loop.
 * Every market is content: the card goes back to the X thread it came from
 * with the live odds, so the argument itself distributes the market.
 */
export default function ShareCard({ market }: { market: AppMarket }) {
  const [copied, setCopied] = useState(false);
  const yesPct = Math.round(market.yesPrice * 100);
  const url =
    typeof window !== "undefined"
      ? `${window.location.origin}/market/${market.slug}`
      : `https://betthethread.vercel.app/market/${market.slug}`;

  const shareText = `I put money where my mouth is 🧵\n\n"${market.question}"\n\nYES ${yesPct}% · NO ${100 - yesPct}% · $${market.volumeUsdc.toLocaleString("en-US")} staked\n\nBet on it — no wallet needed, free test money 👇`;
  const xIntent = `https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — user can copy from the input below */
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <h2 className="text-base font-bold">Share the argument</h2>

      {/* The card itself */}
      <div className="mt-4 overflow-hidden rounded-xl border border-line bg-ink">
        <div className="flex items-center justify-between bg-panel-2 px-4 py-2">
          <span className="text-xs font-black tracking-tight">
            Bet<span className="text-neon">The</span>Thread
          </span>
          <span className="text-[10px] font-bold tracking-widest text-zinc-500">
            SOLANA DEVNET
          </span>
        </div>
        <div className="px-4 py-4">
          <p className="text-base font-bold leading-snug">{market.question}</p>
          <div className="mt-3 flex items-end justify-between">
            <div>
              <div className="text-3xl font-black text-neon">{yesPct}%</div>
              <div className="text-xs font-bold text-zinc-400">say YES</div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-black text-no">{100 - yesPct}%</div>
              <div className="text-xs font-bold text-zinc-400">say NO</div>
            </div>
          </div>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full">
            <div className="bg-neon" style={{ width: `${yesPct}%` }} />
            <div className="bg-no" style={{ width: `${100 - yesPct}%` }} />
          </div>
          <p className="mt-3 text-xs text-zinc-400">
            ${market.volumeUsdc.toLocaleString("en-US")} staked · {market.trades} trades ·{" "}
            {market.isDemo ? "demo data" : "live on devnet"}
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <a
          href={xIntent}
          target="_blank"
          rel="noreferrer"
          className="flex-1 rounded-xl bg-white py-2.5 text-center text-sm font-black text-black hover:brightness-90"
        >
          Post to X
        </a>
        <button
          onClick={copyLink}
          className="flex-1 rounded-xl border border-line bg-panel-2 py-2.5 text-sm font-bold hover:border-neon"
        >
          {copied ? "Copied ✓" : "Copy market link"}
        </button>
      </div>

      {market.sourcePost && (
        <a
          href={market.sourcePost.url}
          target="_blank"
          rel="noreferrer"
          className="mt-3 block text-center text-xs text-zinc-500 underline"
        >
          Back to the original thread on X ↗
        </a>
      )}
    </div>
  );
}
