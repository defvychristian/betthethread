/**
 * Resolve a BetTheThread market on devnet.
 *
 *   node scripts/resolve-market.cjs <slug|marketId> <yes|no> [--pyth SYMBOL]
 *
 *  - For price markets, pass --pyth SOL|BTC|ETH: the script reads the Pyth
 *    Hermes price, compares it with the target from src/lib/seeded-markets.ts
 *    and resolves accordingly (refuses to resolve if the price is missing).
 *  - For opinion markets, pass the side explicitly with a public evidence URL
 *    in the commit message / submission notes.
 *  - Only the market AUTHORITY (the builder wallet that created it) can
 *    resolve. The script signs with ./builder-wallet.json.
 *
 * After resolving, a 15-minute dispute window opens in the UI; payouts are
 * paused while a dispute is open.
 */
const fs = require("fs");
const path = require("path");
const { Keypair, Connection, PublicKey } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";

const TARGETS = {
  "sol-above-55-dec6": { symbol: "SOL", target: 55, direction: "above" },
  "btc-above-45k-dec8": { symbol: "BTC", target: 45000, direction: "above" },
  "sol-above-60-dec12": { symbol: "SOL", target: 60, direction: "above" },
  // btc-touches-50k-dec15 is a touch market (any price >= $50k in the
  // window), NOT a close — resolve it manually with Pyth history evidence.
};

/**
 * Price for resolution. Primary: Pyth Hermes latest price.
 * STATUS 6 Dec 2026 (verified): Hermes /v2/updates/price/latest returns
 * HTTP 401 "unauthorized" from this network (price_feeds listing still 200).
 * Fallbacks are free public spot-price APIs (no key) verified working
 * 6 Dec 2026: Coinbase, CoinGecko, Kraken. They are EVIDENCE for the
 * creator's resolution decision — not an on-chain oracle. Cross-check at
 * least two sources before resolving a price market. Never invent a price.
 */
const COINGECKO_IDS = { SOL: "solana", BTC: "bitcoin", ETH: "ethereum" };
const KRAKEN_PAIRS = { SOL: "SOLUSD", BTC: "XBTUSD", ETH: "ETHUSD" };

async function fetchFallbackPrice(symbol) {
  // Coinbase spot
  try {
    const res = await fetch(`https://api.coinbase.com/v2/prices/${symbol}-USD/spot`);
    if (res.ok) {
      const body = await res.json();
      const price = Number(body.data?.amount);
      if (Number.isFinite(price) && price > 0)
        return { price, publishTime: Math.floor(Date.now() / 1000), source: "coinbase" };
    }
  } catch {}
  // CoinGecko simple price
  try {
    const id = COINGECKO_IDS[symbol];
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`,
    );
    if (res.ok) {
      const body = await res.json();
      const price = body[id]?.usd;
      if (Number.isFinite(price) && price > 0)
        return { price, publishTime: Math.floor(Date.now() / 1000), source: "coingecko" };
    }
  } catch {}
  // Kraken public ticker (last trade close)
  try {
    const res = await fetch(`https://api.kraken.com/0/public/Ticker?pair=${KRAKEN_PAIRS[symbol]}`);
    if (res.ok) {
      const body = await res.json();
      if (!body.error?.length) {
        const entry = Object.values(body.result || {})[0];
        const price = Number(entry?.c?.[0]);
        if (Number.isFinite(price) && price > 0)
          return { price, publishTime: Math.floor(Date.now() / 1000), source: "kraken" };
      }
    }
  } catch {}
  return null;
}

async function pythPrice(symbol) {
  try {
    const feeds = await (
      await fetch(`https://hermes.pyth.network/v2/price_feeds?query=${symbol}/USD`)
    ).json();
    const feed = feeds.find((f) => f.attributes.symbol === `Crypto.${symbol}/USD`) || feeds[0];
    if (feed) {
      const res = await fetch(
        `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${feed.id}`,
      );
      if (res.ok) {
        const body = await res.json();
        const p = body.parsed?.[0]?.price;
        if (p)
          return {
            price: Number(p.price) * 10 ** p.expo,
            publishTime: p.publish_time,
            feedId: feed.id,
            source: "pyth-hermes",
          };
      }
    }
  } catch {}
  const fb = await fetchFallbackPrice(symbol);
  if (fb) return { ...fb, feedId: `${fb.source}:${symbol}-USD` };
  throw new Error(`no price for ${symbol} (Hermes 401 + all fallbacks failed)`);
}

// The egress proxy blocks wss, so the SDK's confirmTransaction via
// websocket times out even when the tx is finalized on-chain (proven in
// spike/quickstart/run-patched.cjs). Confirm via HTTP polling instead.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function verifyFinalized(conn, sig) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    const st = await conn.getSignatureStatuses([sig], { searchTransactionHistory: true });
    const v = st && st.value && st.value[0];
    if (v && v.confirmationStatus === "finalized") return v;
    if (v && v.err) throw new Error(`tx err: ${JSON.stringify(v.err)}`);
    await sleep(2000);
  }
  throw new Error(`not finalized within 90s: ${sig}`);
}

async function main() {
  const [slugOrId, sideArg, ...rest] = process.argv.slice(2);
  if (!slugOrId) {
    console.error("Usage: node scripts/resolve-market.cjs <slug|marketId> <yes|no> [--pyth SOL|BTC|ETH]");
    process.exit(1);
  }
  const pythFlag = rest.indexOf("--pyth");
  const pythSymbol = pythFlag >= 0 ? rest[pythFlag + 1] : null;

  const liveMapPath = path.join(__dirname, "..", "public", "live-markets.json");
  const liveMap = fs.existsSync(liveMapPath) ? JSON.parse(fs.readFileSync(liveMapPath, "utf8")) : {};
  const entry = liveMap[slugOrId];
  const pda = entry ? new PublicKey(entry.pda) : null;
  if (!pda && !/^\d+$/.test(slugOrId)) {
    console.error(`Unknown slug "${slugOrId}" and no live-markets.json entry. Seed first.`);
    process.exit(1);
  }

  let side = sideArg;
  if (pythSymbol) {
    const t = TARGETS[slugOrId];
    if (!t) {
      console.error(`No Pyth target configured for "${slugOrId}". Resolve manually with yes|no.`);
      process.exit(1);
    }
    const { price, publishTime, source } = await pythPrice(pythSymbol);
    side = (t.direction === "above" ? price > t.target : price < t.target) ? "yes" : "no";
    console.log(
      `${source} ${pythSymbol}/USD = $${price} at ${new Date(publishTime * 1000).toISOString()} ` +
        `(target $${t.target} ${t.direction}) -> resolve ${side.toUpperCase()}`,
    );
  }
  if (side !== "yes" && side !== "no") {
    console.error("Side must be yes or no (or use --pyth to decide from price).");
    process.exit(1);
  }

  const keypairPath =
    process.env.BUILDER_KEYPAIR_PATH || path.join(__dirname, "..", "builder-wallet.json");
  if (!fs.existsSync(keypairPath)) {
    console.error("Builder wallet not found. Run scripts/seed-markets.cjs first.");
    process.exit(1);
  }
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keypairPath, "utf8"))));
  const connection = new Connection(RPC, "confirmed");
  // HTTP-poll confirmation (wss blocked by egress proxy — see verifyFinalized).
  connection.confirmTransaction = async (strategy) => {
    const sig = typeof strategy === "string" ? strategy : strategy.signature;
    const v = await verifyFinalized(connection, sig);
    return { context: { slot: v.slot }, value: { err: v.err } };
  };
  const provider = new AnchorProvider(connection, new Wallet(kp), { commitment: "confirmed" });
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);

  const marketPda = pda || client.marketPda(Number(slugOrId));
  console.log(`Resolving ${marketPda.toBase58()} -> ${side.toUpperCase()} as ${kp.publicKey.toBase58()}`);
  const sig = await client.send.resolveMarket(marketPda, side);
  console.log(`Resolved. Signature: ${sig}`);
  console.log(`https://solscan.io/tx/${sig}?cluster=devnet`);
  console.log("Dispute window (15 min) is now open in the UI.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
