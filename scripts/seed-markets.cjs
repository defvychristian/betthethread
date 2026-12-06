/**
 * Seed the 8 BetTheThread markets on Solana devnet with the builder wallet.
 *
 * Usage:
 *   node scripts/seed-markets.cjs            # uses ./builder-wallet.json
 *   BUILDER_KEYPAIR_PATH=~/.config/solana/id.json node scripts/seed-markets.cjs
 *
 * What it does:
 *   1. Loads the builder keypair — NEVER commit this file.
 *   2. Checks SOL + mUSDC balances and STOPS (no faucet claim) if short.
 *      The pm-AMM faucet is NOT claimed by this script: 1 claim/hr and its
 *      SOL reserve was empty at spike time. Top up manually if short.
 *   3. Creates each market in SEEDED via client.send.createMarket
 *      (human USDC, initialPriceBps 100..9900, duration >= 300s).
 *      Durations are computed at runtime from NOW to each absolute end
 *      time in UTC, so the on-chain endTs lands on the planned time.
 *   4. Verifies each market on-chain via fetchMarket + getTransaction.
 *   5. Writes public/live-markets.json: { slug: { marketId, pda } } so the
 *      app renders these as LIVE instead of DEMO DATA.
 *
 * Cost: ~0.05 SOL per market (devnet SOL, free from faucets).
 * Node + ESM gotcha: @anchor-lang/core is CommonJS, so this file is .cjs
 * and uses require().
 *
 * Egress gotcha (spike-proven): the egress proxy blocks wss, so web3.js
 * confirmTransaction (websocket subscription) always times out even when
 * the tx is finalized. Connection.confirmTransaction is patched here to
 * HTTP-poll getSignatureStatuses, same as spike/quickstart/run-patched.cjs.
 */
const fs = require("fs");
const path = require("path");
const { Keypair, Connection, PublicKey } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { getAssociatedTokenAddressSync } = require("@solana/spl-token");
const { PmAmmClient } = require("@pm-amm/sdk");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Source of truth mirror of src/lib/seeded-markets.ts (keep the two in sync).
// Strikes re-based 5 Dec 2026 ~15:40 UTC after the 2-4 Dec crash:
//   SOL ~$55, BTC ~$42,700, ETH ~$1,301 (CoinGecko + Finnhub agree).
//   Original .md strikes ($150/$160 SOL, $95k/$100k BTC) were already
//   decided NO — never created. Questions are kept <= 64 bytes: the
//   pm-AMM name field is 1..64 bytes, so M6/M7/M8 use the shortened
//   wording below (same meaning as seeded-markets.md).
// End times are absolute UTC; durations are computed from NOW at runtime.
const SEEDED = [
  { slug: "sol-above-55-dec6", question: "Will SOL close above $55 on 6 December 2026?", seedPrice: 0.50, endUtc: "2026-12-06T23:59:00Z", depositUsdc: 50 },
  { slug: "btc-above-45k-dec8", question: "Will BTC close above $45,000 at 12:00 UTC on 8 December 2026?", seedPrice: 0.55, endUtc: "2026-12-08T12:00:00Z", depositUsdc: 100 },
  { slug: "sol-above-60-dec12", question: "Will SOL close above $60 on 12 December 2026?", seedPrice: 0.45, endUtc: "2026-12-12T23:59:00Z", depositUsdc: 100 },
  { slug: "btc-touches-50k-dec15", question: "Will BTC touch $50,000 at any point before 15 December 2026?", seedPrice: 0.40, endUtc: "2026-12-15T00:00:00Z", depositUsdc: 50 },
  { slug: "sol-outperforms-btc-dec13", question: "Will SOL outperform BTC from 6 December to 13 December 2026?", seedPrice: 0.50, endUtc: "2026-12-13T12:00:00Z", depositUsdc: 50 },
  { slug: "post-1000-likes-dec12", question: "Will this post reach 1,000 likes by 12 December 2026?", seedPrice: 0.35, endUtc: "2026-12-12T12:00:00Z", depositUsdc: 50 },
  { slug: "100-trades-dec12", question: "Will BetTheThread reach 100 trades by 12 December 2026?", seedPrice: 0.60, endUtc: "2026-12-12T12:00:00Z", depositUsdc: 25 },
  { slug: "50-unique-traders-dec15", question: "Will 50 unique traders trade on BetTheThread by 15 Dec 2026?", seedPrice: 0.45, endUtc: "2026-12-15T12:00:00Z", depositUsdc: 25 },
];

async function main() {
  const keypairPath =
    process.env.BUILDER_KEYPAIR_PATH || path.join(__dirname, "..", "builder-wallet.json");
  if (!fs.existsSync(keypairPath)) {
    console.error(`Builder wallet not found at ${keypairPath}. Copy the spike wallet there first.`);
    process.exit(1);
  }
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keypairPath, "utf8"))));
  console.log(`Builder wallet: ${kp.publicKey.toBase58()} (from ${keypairPath})`);

  // Validate on-chain name length (pm-AMM name: 1..64 bytes) before spending.
  for (const m of SEEDED) {
    const len = Buffer.byteLength(m.question, "utf8");
    if (len < 1 || len > 64) throw new Error(`question too long (${len} bytes): ${m.question}`);
  }

  const connection = new Connection(RPC, "confirmed");
  // PATCH: egress proxy blocks wss — confirm via HTTP polling instead.
  connection.confirmTransaction = async (strategy) => {
    const sig = typeof strategy === "string" ? strategy : strategy.signature;
    const deadline = Date.now() + 90000;
    while (Date.now() < deadline) {
      const st = await connection.getSignatureStatuses([sig], { searchTransactionHistory: true });
      const v = st && st.value && st.value[0];
      if (v && (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized")) {
        return { context: { slot: st.context.slot }, value: { err: v.err } };
      }
      if (v && v.err) return { context: { slot: st.context.slot }, value: { err: v.err } };
      await sleep(2000);
    }
    throw new Error("HTTP-poll confirm timeout for " + sig);
  };

  const provider = new AnchorProvider(connection, new Wallet(kp), { commitment: "confirmed" });
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);

  const sol = (await connection.getBalance(kp.publicKey)) / 1e9;
  const ata = getAssociatedTokenAddressSync(USDC_MINT, kp.publicKey);
  let musdc = 0;
  try {
    musdc = Number((await connection.getTokenAccountBalance(ata)).value.uiAmount);
  } catch { musdc = 0; }
  const totalDeposit = SEEDED.reduce((a, m) => a + m.depositUsdc, 0);
  console.log(`Balances before: ${sol} SOL · ${musdc} mUSDC (need ~${(SEEDED.length * 0.05).toFixed(2)} SOL + ${totalDeposit} mUSDC)`);
  if (sol < SEEDED.length * 0.05) {
    console.error(
      `Not enough devnet SOL (${sol}). Need ~${(SEEDED.length * 0.05).toFixed(2)} SOL for ${SEEDED.length} markets.\n` +
        `This script does NOT claim the faucet (1 claim/hr, SOL reserve was empty).\n` +
        `Top up manually: https://faucet.solana.com  (paste ${kp.publicKey.toBase58()}) then re-run.`,
    );
    process.exit(1);
  }
  if (musdc < totalDeposit) {
    console.error(`Not enough mUSDC (${musdc}). Need ${totalDeposit} mUSDC of deposits. Top up via the pm-AMM faucet, then re-run.`);
    process.exit(1);
  }

  const outPath = path.join(__dirname, "..", "public", "live-markets.json");
  const liveMap = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, "utf8")) : {};

  const nowSecs = Math.floor(Date.now() / 1000);
  for (const m of SEEDED) {
    if (liveMap[m.slug]) {
      console.log(`SKIP ${m.slug} — already live (id ${liveMap[m.slug].marketId})`);
      continue;
    }
    const durationSecs = Math.floor(new Date(m.endUtc).getTime() / 1000) - nowSecs;
    if (durationSecs < 300) throw new Error(`${m.slug}: duration ${durationSecs}s < 300s minimum`);
    console.log(`Creating "${m.question}" (ends ${m.endUtc}, duration ${durationSecs}s, seed ${(m.seedPrice * 100).toFixed(0)}%) ...`);
    const res = await client.send.createMarket({
      name: m.question,
      durationSecs,
      initialPriceBps: Math.round(m.seedPrice * 10000),
      depositUsdc: m.depositUsdc,
    });
    // On-chain verification — do not trust stdout alone.
    const pda = new PublicKey(res.marketPda);
    const fetched = await client.fetchMarket(pda);
    const endTs = fetched.endTs.toNumber();
    if (fetched.name && String(fetched.name).length) { /* name stored on-chain */ }
    let txErr = "unknown";
    if (res.signature) {
      const tx = await connection.getTransaction(res.signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
      txErr = tx && tx.meta ? String(tx.meta.err) : "not-found";
    }
    console.log(`  -> marketId ${res.marketId} pda ${res.marketPda} sig ${res.signature}`);
    console.log(`  -> verified on-chain: endTs ${endTs} (${new Date(endTs * 1000).toISOString()}), winningSide ${fetched.winningSide}, tx err: ${txErr}`);
    console.log(`  -> https://solscan.io/tx/${res.signature}?cluster=devnet`);
    if (res.signature && txErr !== "null") throw new Error(`${m.slug}: create tx not clean (err=${txErr})`);
    if (!res.signature) console.log(`  -> (no signature returned by SDK; on-chain fetchMarket above is the verification)`);
    liveMap[m.slug] = { marketId: res.marketId, pda: res.marketPda };
    fs.writeFileSync(outPath, JSON.stringify(liveMap, null, 2));
    await sleep(2000);
  }

  const solAfter = (await connection.getBalance(kp.publicKey)) / 1e9;
  let musdcAfter = 0;
  try {
    musdcAfter = Number((await connection.getTokenAccountBalance(ata)).value.uiAmount);
  } catch { musdcAfter = 0; }
  console.log(`\nWrote ${outPath}. Redeploy (or restart dev) and the app renders these as LIVE.`);
  console.log(`Balances after: ${solAfter} SOL · ${musdcAfter} mUSDC`);
  console.log(`Builder pubkey (for NEXT_PUBLIC_BUILDER_PUBKEY): ${kp.publicKey.toBase58()}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
