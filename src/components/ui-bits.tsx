"use client";

import { useEffect, useState } from "react";

/** Live ticking countdown to an epoch-seconds deadline. */
export function Countdown({ endsAt, className = "" }: { endsAt: number; className?: string }) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  const left = Math.max(endsAt - now, 0);
  if (left === 0) return <span className={className}>Closed</span>;
  const d = Math.floor(left / 86400);
  const h = Math.floor((left % 86400) / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  const text =
    d > 0 ? `${d}d ${h}h left` : h > 0 ? `${h}h ${m}m left` : m > 0 ? `${m}m ${s}s left` : `${s}s left`;
  return (
    <span className={className} title={new Date(endsAt * 1000).toUTCString()}>
      {text}
    </span>
  );
}

/** YES/NO probability bar. */
export function OddsBar({ yesPrice, size = "md" }: { yesPrice: number; size?: "sm" | "md" }) {
  const yesPct = Math.round(yesPrice * 100);
  const h = size === "sm" ? "h-2" : "h-3";
  return (
    <div>
      <div className={`flex w-full overflow-hidden rounded-full bg-panel-2 ${h}`}>
        <div className="bg-neon transition-all" style={{ width: `${yesPct}%` }} />
        <div className="bg-no transition-all" style={{ width: `${100 - yesPct}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-xs font-bold">
        <span className="text-neon">YES {yesPct}%</span>
        <span className="text-no">NO {100 - yesPct}%</span>
      </div>
    </div>
  );
}

/** Shown on every number that is demo data, never on-chain. */
export function DemoBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-gold"
      title="Simulated demo data. The market is not live on-chain yet — see README for the seed step."
    >
      DEMO DATA — DEVNET
    </span>
  );
}

export function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-neon/40 bg-neon/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-neon">
      ● LIVE ON DEVNET
    </span>
  );
}

export function CategoryBadge({ category }: { category: string }) {
  const labels: Record<string, string> = {
    price: "Price · Pyth",
    "crypto-twitter": "Crypto Twitter",
    sports: "Sports",
    culture: "Culture",
    community: "Community",
  };
  return (
    <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
      {labels[category] ?? category}
    </span>
  );
}
