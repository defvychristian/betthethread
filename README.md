# BetTheThread — Every argument on X becomes a market

**One-liner:** Paste an X post URL, open a YES/NO prediction market on Solana
devnet, trade it in one tap with a free burner wallet. The loser pays, the
winner gets paid, and the result card goes back to the thread.

Built for the **Solana Perps & Prediction Markets Hackathon** (Dec 2026) —
main track + **PREDICT Spark $1,000 bounty** (best use of pm-AMM).
Solo build, $0 spend, devnet only.

- **Live demo:** https://betthethread.vercel.app *(deploy it — see below)*
- **Engine:** [pm-AMM](https://predict-pm-amm.dev) — the Paradigm pm-AMM
  implementation, already deployed on Solana. No new Rust program.
- **Program ID (devnet + mainnet):**
  `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`
- **Collateral (devnet):** mock USDC `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ` (6 dp)

## Try it in 60 seconds (no wallet install)

1. Open the live demo.
2. A burner wallet is created in your browser and auto-funded with **1,000
   mUSDC + 0.02 SOL** via the pm-AMM faucet (1 claim/wallet/hour).
3. Open any market, pick YES or NO, tap Buy. That's a real devnet swap.
4. Share the market from its page — the result card links back to the X thread.

Phantom / Solflare on **devnet** work too (secondary option, top-right).

## What it does

| Page | What |
|---|---|
| `/` Landing | Hero, how-it-works in 3 steps, live markets, traction strip, why pm-AMM |
| `/markets` | Market list — live / closing soon / resolved, by category |
| `/market/[id]` | Odds, YES/NO trade box (exact pm-AMM quotes), positions, resolution evidence, share card |
| `/create` | Paste X URL → question → seed 1–99% → duration ≥ 300s → create on devnet |
| `/positions` | Your YES/NO tokens + claim winnings (1 winning token = 1 mUSDC) |
| `/resolve` | Resolution panel: Pyth price + timestamp + source for price markets; manual creator resolve + 15-min dispute window for opinion markets |
| `/dashboard` | Public traction: users / trades / volume / fees — real local activity kept separate from the seeded demo baseline |

**Seeded markets (8):** 3 Pyth price (SOL 15-min, BTC daily close, ETH weekly),
3 fun/culture/Crypto-Twitter, 2 community. Defined in
`src/lib/seeded-markets.ts`.

**Resolution, honestly:** pm-AMM resolution is manual — the market creator is
the authority. Price markets are resolved by an off-chain script that reads
Pyth Hermes at expiry and calls `resolveMarket` as creator authority
(`scripts/resolve-market.cjs`). Opinion markets resolve manually with a public
evidence link + a **15-minute dispute window**; a disputed market does not pay
out until the evidence is re-checked.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (must pass before deploy)
npm start
```

Optional env (copy `.env.example` to `.env.local`):

```bash
NEXT_PUBLIC_SOLANA_RPC=https://api.devnet.solana.com   # default; Helius/OrbitFlare devnet RPC optional
NEXT_PUBLIC_BUILDER_PUBKEY=                              # display only, never a secret key
```

No secrets exist in this repo. The builder keypair (`builder-wallet.json`,
devnet only) is git-ignored and never committed.

## Go live on devnet (seed the markets)

Until this step runs, the app renders the 8 seeded markets as clearly-labelled
**DEMO DATA** — realistic simulated prices, never presented as real trades.

```bash
node scripts/seed-markets.cjs
# 1. generates ./builder-wallet.json (devnet only — never commit, never fund with real SOL)
# 2. funds it via the pm-AMM faucet (1,000 mUSDC + SOL drip, 1 claim/hr)
# 3. creates the 8 seeded markets on devnet (~0.05 SOL each)
# 4. writes public/live-markets.json — the app then renders them as LIVE
```

If the wallet is short on SOL, top up first:

```bash
solana airdrop 1 <builder-pubkey> --url devnet   # or https://faucet.solana.com
```

Resolve a market after expiry:

```bash
node scripts/resolve-market.cjs sol-above-200-in-15m --pyth SOL   # price decides from Pyth
node scripts/resolve-market.cjs el-clasico-sunday yes              # opinion market, manual
```

## Deploy to Vercel (the user does this — exact steps)

1. Push this repo to GitHub (public).
2. Go to https://vercel.com/new → **Import** the repo.
3. Framework preset: **Next.js** (auto-detected). No build-command changes:
   `npm run build`. No env vars required (public devnet RPC is the default).
4. Optional: set `NEXT_PUBLIC_SOLANA_RPC` to a Helius/OrbitFlare devnet RPC
   URL to avoid public-RPC 429s.
5. Deploy. The URL is `https://<project>.vercel.app`.
6. Smoke-test from a clean browser profile (no wallet installed): open the
   site → burner wallet funds → buy YES on a market → check the Solscan link.
7. Run `node scripts/seed-markets.cjs` (or re-run after redeploy — the mapping
   lives in `public/live-markets.json`, committed to the repo).

`vercel.json` is included (framework pin only). No server functions, no
database, no secrets — the app is a static-friendly Next.js frontend talking
directly to devnet RPC + the pm-AMM faucet + Pyth Hermes.

## Architecture

```
src/
  app/            Next.js App Router pages (all English)
  components/     Nav + WalletBar, MarketCard, TradeBox, ShareCard, ui-bits
  hooks/          useBurnerWallet (official kit), useAppMarkets (15s polling)
  lib/
    constants.ts       program ID, mUSDC mint, RPC, faucet, fee + limits
    pm-amm.ts          integration module: read-only client, live-market merge
    pm-amm-helpers.ts  official kit: marketState / quoteSwap / minOutput (1% slippage)
    burner.ts          official kit: burner wallet + faucet funding
    seeded-markets.ts  the 8 seeded markets + X-URL parser
    pyth.ts            Pyth Hermes price evidence for resolution
    demo-store.ts      demo trades / positions / traction (localStorage, labelled)
    wallet.tsx         Burner-first provider, Phantom/Solflare secondary
scripts/
  seed-markets.cjs     builder wallet: create the 8 markets on devnet
  resolve-market.cjs   resolve a market (Pyth-assisted or manual)
```

**Key integration rules (from the pm-AMM hackathon kit):**

- `@anchor-lang/core` is CommonJS — the browser `Buffer` polyfill loads FIRST
  (`src/polyfills.ts` via `PolyfillLoader`, plus webpack/Turbopack aliases).
- One copy of `@solana/web3.js` (all Solana libs are peer deps).
- `send.*` takes **human** USDC — except `send.swap` / `send.redeemPair`,
  which take **raw 6-dp** units.
- **Never hand-roll quotes** — `quoteSwap` + `minOutput` (1% slippage) or swaps
  fail `SlippageExceeded (6007)` on idle markets.
- Reads are batched (`fetchAllMarkets(443)`, `fetchMultiple`); polling is
  ≥ 15s and pauses when the tab is hidden (public devnet RPC 429s).

## Honest limitations

- **Devnet only, mock USDC.** Nothing here has real value. No mainnet, no real
  USDC, no fiat payouts.
- **pm-AMM is unaudited** and has a single-key upgrade authority
  (`2TBg1fasPKnBczbtJpvD6LmEUxNnCoigTDQHB3VnUpv7`). Do not put user funds on it.
- **Resolution is creator-authority today.** Price markets are Pyth-assisted
  (off-chain resolver, evidence linked in the UI); opinion markets are manual
  + 15-min dispute window. A decentralised resolver (multisig / AI / oracle
  adapter) is roadmap, not this build.
- **Seeded markets are demo data until seeded on-chain.** The UI labels this
  everywhere; demo trades are simulated locally and never counted as real
  traction.
- **Burner keys live in localStorage** (devnet only by design). Never use this
  pattern with real funds.
- **Public devnet RPC rate-limits (429).** The app degrades to demo data and
  says so; a Helius/OrbitFlare RPC via `NEXT_PUBLIC_SOLANA_RPC` fixes it.
- Market creation costs ~0.05 SOL — the burner's 0.02 SOL faucet drip may not
  cover it, so curated markets are created by the builder wallet.
- No X login / OAuth: the app parses pasted X URLs and links out; it does not
  read X. No Telegram bot in this build (roadmap).

## Traction (update with dated numbers at submit time)

| Metric | Value | As of | Evidence |
|---|---|---|---|
| Burner wallets created | — | — | in-app dashboard |
| Trades | — | — | in-app dashboard + Solscan |
| Volume (mUSDC) | — | — | in-app dashboard |
| Fees (mUSDC) | — | — | 2% of volume, 50% to creators |

Fill this table with real numbers + screenshots + Solscan links before
submitting. The in-app dashboard (`/dashboard`) is the live source of truth;
this table is the frozen record.

## Credits

- [pm-AMM](https://predict-pm-amm.dev) + [Paradigm pm-AMM paper](https://www.paradigm.xyz/writing/pm-amm) — the engine; SDK, burner kit and quote helpers copied from the official hackathon kit (MIT).
- [Pyth Network](https://pyth.network) (Hermes) — price evidence for resolution.
- Solana Foundation hackathon — Perps & Prediction Markets (Dec 2026).
- Built with Next.js, Tailwind, `@solana/web3.js`, `@anchor-lang/core`,
  `@solana/spl-token`, wallet-adapter.

## License

MIT — see `LICENSE` (repo root) if present. pm-AMM components retain their
upstream MIT licence and attribution.
