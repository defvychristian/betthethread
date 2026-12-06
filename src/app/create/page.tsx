"use client";

export const dynamic = "force-dynamic";

import { useState } from "react";
import Link from "next/link";
import { useWallet } from "@/lib/wallet";
import { draftQuestionFromX, parseXUrl } from "@/lib/seeded-markets";
import { MIN_MARKET_DURATION_SECS, SOLSCAN_TX } from "@/lib/constants";
import { mapAnchorError } from "@pm-amm/sdk";

const DURATIONS = [
  { label: "15 minutes", secs: 900 },
  { label: "1 hour", secs: 3600 },
  { label: "24 hours", secs: 86400 },
  { label: "7 days", secs: 7 * 86400 },
];

export default function CreatePage() {
  const wallet = useWallet();
  const [xUrl, setXUrl] = useState("");
  const [question, setQuestion] = useState("");
  const [seed, setSeed] = useState(50);
  const [durationSecs, setDurationSecs] = useState(3600);
  const [deposit, setDeposit] = useState("50");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err" | "info"; text: string; sig?: string } | null>(null);

  const parsed = parseXUrl(xUrl);
  const depositNum = Number(deposit) || 0;
  const valid =
    question.trim().length >= 4 &&
    question.trim().length <= 64 &&
    seed >= 1 &&
    seed <= 99 &&
    durationSecs >= MIN_MARKET_DURATION_SECS &&
    depositNum >= 1;

  function onXUrlChange(v: string) {
    setXUrl(v);
    if (!question.trim()) setQuestion(draftQuestionFromX(v));
  }

  async function createOnChain() {
    if (!wallet.client || !valid) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await wallet.client.send.createMarket({
        name: question.trim(),
        durationSecs,
        initialPriceBps: seed * 100,
        depositUsdc: depositNum,
      });
      setMsg({
        kind: "ok",
        text: `Market created on devnet (id ${res.marketId}). It appears in the list once the indexer picks it up — refresh Markets.`,
        sig: res.signature,
      });
    } catch (e) {
      const mapped = mapAnchorError(e);
      setMsg({
        kind: "err",
        text: mapped
          ? `Create failed: ${mapped.name} (${mapped.code})${mapped.msg ? ` — ${mapped.msg}` : ""}. Market creation costs ~0.05 SOL — the burner drip (0.02 SOL) may not cover it; top up via the pm-AMM faucet or use the builder wallet (scripts/seed-markets.cjs).`
          : `Create failed: ${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setBusy(false);
    }
  }

  const spec = JSON.stringify(
    {
      question: question.trim(),
      sourcePost: parsed ? { handle: `@${parsed.handle}`, url: xUrl.trim() } : undefined,
      seedPrice: seed / 100,
      durationSecs,
      depositUsdc: depositNum,
    },
    null,
    2,
  );

  return (
    <div className="mx-auto max-w-2xl pt-10">
      <h1 className="text-3xl font-black">Turn a post into a market</h1>
      <p className="mt-2 text-zinc-400">
        Paste the X post, write the YES/NO question, set the opening odds. The
        market opens on pm-AMM (devnet) and anyone can trade it in one tap.
      </p>

      <div className="mt-8 space-y-5 rounded-2xl border border-line bg-panel p-6">
        <div>
          <label className="text-sm font-bold">X post URL</label>
          <input
            value={xUrl}
            onChange={(e) => onXUrlChange(e.target.value)}
            placeholder="https://x.com/someone/status/1234567890"
            className="mt-1 w-full rounded-xl border border-line bg-ink px-3 py-2.5 font-mono text-sm outline-none focus:border-neon"
          />
          {xUrl && !parsed && (
            <p className="mt-1 text-xs text-gold">
              That doesn&apos;t look like an X post URL — paste a link like
              x.com/handle/status/123…
            </p>
          )}
          {parsed && (
            <p className="mt-1 text-xs text-neon">
              Found post by @{parsed.handle} — the market will link back to it.
            </p>
          )}
        </div>

        <div>
          <label className="text-sm font-bold">Question (YES / NO)</label>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Will SOL close above $200 today?"
            maxLength={64}
            className="mt-1 w-full rounded-xl border border-line bg-ink px-3 py-2.5 outline-none focus:border-neon"
          />
          <p className="mt-1 text-xs text-zinc-500">
            {question.trim().length}/64 characters. One clear outcome, one deadline.
          </p>
        </div>

        <div>
          <label className="text-sm font-bold">
            Opening odds — YES {seed}%
          </label>
          <input
            type="range"
            min={1}
            max={99}
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value))}
            className="mt-2 w-full accent-[#a6ff00]"
          />
          <div className="flex justify-between text-xs text-zinc-500">
            <span>YES 1%</span>
            <span>YES 50%</span>
            <span>YES 99%</span>
          </div>
        </div>

        <div>
          <label className="text-sm font-bold">Duration</label>
          <div className="mt-2 flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button
                key={d.secs}
                onClick={() => setDurationSecs(d.secs)}
                className={`rounded-full border px-4 py-1.5 text-sm font-bold ${
                  durationSecs === d.secs
                    ? "border-neon bg-neon/15 text-neon"
                    : "border-line text-zinc-300"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-zinc-500">On-chain minimum: 5 minutes.</p>
        </div>

        <div>
          <label className="text-sm font-bold">Seed liquidity (mUSDC)</label>
          <input
            value={deposit}
            onChange={(e) => setDeposit(e.target.value.replace(/[^0-9.]/g, ""))}
            inputMode="decimal"
            className="mt-1 w-full rounded-xl border border-line bg-ink px-3 py-2.5 font-mono outline-none focus:border-neon"
          />
          <p className="mt-1 text-xs text-zinc-500">
            Your deposit seeds the pool. 2% of every swap is the fee — half of it
            goes to you as the creator.
          </p>
        </div>

        <button
          onClick={createOnChain}
          disabled={!valid || busy || !wallet.client}
          className="w-full rounded-xl bg-neon py-3 text-base font-black text-ink hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy
            ? "Creating on devnet…"
            : wallet.kind === "none"
              ? "Creating your burner wallet…"
              : `Create market — ${depositNum || 0} mUSDC`}
        </button>

        {msg && (
          <div
            className={`rounded-xl px-3 py-2.5 text-sm ${
              msg.kind === "ok"
                ? "bg-neon/10 text-neon"
                : msg.kind === "err"
                  ? "bg-no/10 text-no"
                  : "bg-gold/10 text-gold"
            }`}
          >
            {msg.text}{" "}
            {msg.sig && (
              <a href={SOLSCAN_TX(msg.sig)} target="_blank" rel="noreferrer" className="underline">
                View on Solscan ↗
              </a>
            )}
          </div>
        )}

        <div className="rounded-xl bg-ink p-4">
          <p className="text-xs font-bold text-zinc-400">
            Market spec (copy this to propose a seeded market):
          </p>
          <pre className="mt-2 overflow-x-auto font-mono text-xs text-zinc-300">{spec}</pre>
        </div>

        <p className="text-[11px] leading-relaxed text-zinc-500">
          Markets are created from your burner wallet in this demo. In production
          the builder wallet creates curated markets (see scripts/seed-markets.cjs)
          — creation costs ~0.05 SOL and the burner&apos;s 0.02 SOL faucet drip may
          not cover it. Devnet only, mock USDC, no real value.
        </p>

        <Link href="/markets" className="block text-center text-sm font-bold text-neon hover:underline">
          ← Back to markets
        </Link>
      </div>
    </div>
  );
}
