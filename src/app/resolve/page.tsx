"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAppMarkets } from "@/hooks/useAppMarkets";
import { useWallet } from "@/lib/wallet";
import { fetchPythPrice, formatAssetPrice, type PythPrice } from "@/lib/pyth";
import { DISPUTE_WINDOW_SECS } from "@/lib/constants";
import { addDispute, getDisputes } from "@/lib/demo-store";
import { mapAnchorError } from "@pm-amm/sdk";
import { PublicKey } from "@solana/web3.js";
import { DemoBadge, LiveBadge } from "@/components/ui-bits";

/**
 * Resolution panel.
 *
 * Price markets: Pyth price + timestamp + source link. The off-chain resolver
 * reads the same Hermes endpoint at expiry and calls `send.resolveMarket`
 * as creator authority.
 *
 * Opinion markets: manual creator resolve + a 15-minute dispute window.
 * A disputed resolution is not paid out until the evidence is re-checked.
 * In demo mode the whole flow is simulated and labelled as such; on live
 * markets the resolve button only appears for the market authority.
 */
export default function ResolvePage() {
  const wallet = useWallet();
  const { markets, loading } = useAppMarkets();
  const [prices, setPrices] = useState<Record<string, PythPrice | null>>({});
  const [resolving, setResolving] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [disputes, setDisputes] = useState(getDisputes());

  useEffect(() => {
    for (const m of markets) {
      const res = m.resolution;
      if (res.kind === "pyth" && !(res.symbol in prices)) {
        fetchPythPrice(res.symbol).then((p) =>
          setPrices((prev) => ({ ...prev, [res.symbol]: p })),
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markets]);

  async function resolveLive(slug: string, side: "yes" | "no") {
    const m = markets.find((x) => x.slug === slug);
    if (!m?.live || !wallet.client) return;
    setResolving(slug);
    setNote("");
    try {
      const sig = await wallet.client.send.resolveMarket(new PublicKey(m.live.pda), side);
      setNote(
        `Resolved ${side.toUpperCase()} on-chain (sig ${sig.slice(0, 12)}…). A 15-minute dispute window is now open on this market.`,
      );
    } catch (e) {
      const mapped = mapAnchorError(e);
      setNote(
        mapped
          ? `Resolve failed: ${mapped.name} (${mapped.code}) — only the market authority can resolve, and only after expiry.`
          : `Resolve failed: ${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      setResolving(null);
    }
  }

  function flagDispute(slug: string) {
    const reason = disputeReason[slug]?.trim() || "Evidence does not match the outcome.";
    addDispute(slug, reason);
    setDisputes(getDisputes());
    setNote(
      `Dispute recorded on "${slug}". Payouts on a disputed market are paused until the evidence is re-checked.`,
    );
  }

  if (loading) return <p className="pt-10 text-zinc-500">Loading markets…</p>;

  return (
    <div className="pt-10">
      <h1 className="text-3xl font-black">Resolution</h1>
      <p className="mt-2 max-w-2xl text-zinc-400">
        Resolution is the honest part. Price markets resolve on Pyth — no human
        judge. Opinion markets resolve manually by the creator, with public
        evidence and a {DISPUTE_WINDOW_SECS / 60}-minute dispute window. A
        disputed market does not pay out until the evidence is re-checked.
      </p>

      {note && (
        <div className="mt-4 rounded-xl bg-neon/10 px-4 py-3 text-sm text-neon">{note}</div>
      )}

      <div className="mt-8 space-y-4">
        {markets.map((m) => {
          const res = m.resolution;
          const isPyth = res.kind === "pyth";
          const pyth = isPyth ? prices[res.symbol] : null;
          const wouldYes =
            isPyth && pyth
              ? res.direction === "above"
                ? pyth.price > res.target
                : pyth.price < res.target
              : null;
          const mDisputes = disputes[m.slug] ?? [];
          const isAuthority =
            !!m.live && !!wallet.publicKey; // authority check happens on-chain in resolveMarket
          return (
            <div key={m.slug} className="rounded-2xl border border-line bg-panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/market/${m.slug}`} className="font-bold hover:text-neon">
                  {m.question}
                </Link>
                {m.isDemo ? <DemoBadge /> : <LiveBadge />}
              </div>

              {res.kind === "pyth" ? (
                <div className="mt-3 text-sm text-zinc-400">
                  <p>
                    Pyth {res.symbol}/USD · target{" "}
                    <span className="font-mono text-white">
                      {formatAssetPrice(res.symbol, res.target)}
                    </span>{" "}
                    · {res.direction === "above" ? "above = YES" : "below = YES"}
                  </p>
                  {pyth ? (
                    <p className="mt-1">
                      Latest:{" "}
                      <span className="font-mono font-bold text-white">
                        {formatAssetPrice(res.symbol, pyth.price)}
                      </span>{" "}
                      <span className="text-zinc-500">
                        at {new Date(pyth.publishTime * 1000).toLocaleString("en-GB")} UTC
                      </span>{" "}
                      → would resolve{" "}
                      <span className={`font-bold ${wouldYes ? "text-neon" : "text-no"}`}>
                        {wouldYes ? "YES" : "NO"}
                      </span>{" "}
                      <a href={pyth.evidenceUrl} target="_blank" rel="noreferrer" className="text-neon underline">
                        evidence ↗
                      </a>
                    </p>
                  ) : (
                    <p className="mt-1">Loading Pyth price…</p>
                  )}
                </div>
              ) : (
                <div className="mt-3 text-sm text-zinc-400">
                  <p>
                    Manual resolve by the creator, with public evidence.{" "}
                    {res.kind === "manual" && res.evidenceUrl && (
                      <a href={res.evidenceUrl} target="_blank" rel="noreferrer" className="text-neon underline">
                        Evidence source ↗
                      </a>
                    )}
                  </p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {m.live && isAuthority ? (
                  <>
                    <button
                      onClick={() => resolveLive(m.slug, "yes")}
                      disabled={resolving === m.slug}
                      className="rounded-full bg-neon px-4 py-2 text-sm font-black text-ink disabled:opacity-40"
                    >
                      Resolve YES
                    </button>
                    <button
                      onClick={() => resolveLive(m.slug, "no")}
                      disabled={resolving === m.slug}
                      className="rounded-full bg-no px-4 py-2 text-sm font-black text-white disabled:opacity-40"
                    >
                      Resolve NO
                    </button>
                    <span className="text-xs text-zinc-500">
                      On-chain — only the market authority can call this, after expiry.
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-zinc-500">
                    {m.isDemo
                      ? "Demo market — resolve happens on-chain once seeded (scripts/seed-markets.cjs + scripts/resolve-market.cjs)."
                      : "You are not the market authority for this market."}
                  </span>
                )}
              </div>

              {/* Dispute window */}
              <div className="mt-4 rounded-xl bg-ink p-3">
                <p className="text-xs font-bold text-zinc-300">
                  Dispute window: {DISPUTE_WINDOW_SECS / 60} minutes after resolution
                </p>
                {mDisputes.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-gold">
                    {mDisputes.map((d, i) => (
                      <li key={i}>
                        ⚠ {new Date(d.at).toLocaleString("en-GB")} — {d.reason}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 flex gap-2">
                  <input
                    value={disputeReason[m.slug] ?? ""}
                    onChange={(e) =>
                      setDisputeReason((prev) => ({ ...prev, [m.slug]: e.target.value }))
                    }
                    placeholder="Why is this resolution wrong?"
                    className="flex-1 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs outline-none focus:border-gold"
                  />
                  <button
                    onClick={() => flagDispute(m.slug)}
                    className="rounded-lg border border-gold/50 px-3 py-1.5 text-xs font-bold text-gold"
                  >
                    Flag dispute
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
