/**
 * Patched resolve for the BetTheThread quickstart market on devnet.
 *
 *   node scripts/resolve-market-patched.cjs yes
 *
 * Fallback for scripts/resolve-market.cjs, which is otherwise correct for
 * this market (numeric marketId -> client.marketPda(Number(id))) but lacks
 * the HTTP-poll confirmation patch: the egress proxy blocks wss, so the
 * SDK's confirmTransaction via websocket times out even when the tx is
 * finalized on-chain (proven in spike/quickstart/run-patched.cjs).
 *
 * Scoped to market 260187757004367 / PDA FYq1gauPHz8pxdtk3xfLgiSG2gAppzBMVogpTidc1QRn.
 * Signs with the builder wallet (./builder-wallet.json, or BUILDER_KEYPAIR_PATH).
 * Refuses to run before endTs 1796488643 (23:37 WIB Sat 5 Dec 2026).
 */
const fs = require("fs");
const path = require("path");
const { Keypair, Connection, PublicKey } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";
const MARKET_ID = 260187757004367;
const MARKET_PDA = new PublicKey("FYq1gauPHz8pxdtk3xfLgiSG2gAppzBMVogpTidc1QRn");
const END_TS = 1796488643;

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
  const side = process.argv[2];
  if (side !== "yes" && side !== "no") {
    console.error("Usage: node scripts/resolve-market-patched.cjs <yes|no>");
    process.exit(1);
  }
  const now = Math.floor(Date.now() / 1000);
  if (now <= END_TS) {
    console.error(`Too early: now=${now} endTs=${END_TS} (${END_TS - now}s left). Refusing to resolve.`);
    process.exit(1);
  }

  const keypairPath =
    process.env.BUILDER_KEYPAIR_PATH || path.join(__dirname, "..", "builder-wallet.json");
  if (!fs.existsSync(keypairPath)) {
    console.error(`Builder wallet not found at ${keypairPath}`);
    process.exit(1);
  }
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keypairPath, "utf8"))));
  console.log(`wallet ${kp.publicKey.toBase58()}`);

  const connection = new Connection(RPC, "confirmed");
  connection.confirmTransaction = async (strategy) => {
    const sig = typeof strategy === "string" ? strategy : strategy.signature;
    const v = await verifyFinalized(connection, sig);
    return { context: { slot: v.slot }, value: { err: v.err } };
  };
  const provider = new AnchorProvider(connection, new Wallet(kp), { commitment: "confirmed" });
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  const marketPda = client.marketPda(MARKET_ID);
  if (!marketPda.equals(MARKET_PDA)) throw new Error(`PDA mismatch: ${marketPda.toBase58()}`);

  const m = await client.fetchMarket(marketPda);
  if (!m) throw new Error("market not found on-chain");
  console.log(`before: resolved=${m.resolved} winningSide=${m.winningSide} endTs=${m.endTs.toString()}`);
  if (m.resolved) {
    console.log("Market already resolved. Nothing to do.");
    return;
  }

  const sig = await client.send.resolveMarket(marketPda, side);
  console.log(`Resolved. Signature: ${sig}`);
  console.log(`https://solscan.io/tx/${sig}?cluster=devnet`);

  const v = await verifyFinalized(connection, sig);
  console.log(`finalized slot=${v.slot} err=${JSON.stringify(v.err)}`);
  const tx = await connection.getTransaction(sig, { commitment: "finalized", maxSupportedTransactionVersion: 0 });
  if (!tx || tx.meta.err) throw new Error(`getTransaction err: ${tx ? JSON.stringify(tx.meta.err) : "not found"}`);
  console.log(`getTransaction verified: slot=${tx.slot} err=null`);

  const m2 = await client.fetchMarket(marketPda);
  console.log(`after: resolved=${m2.resolved} winningSide=${m2.winningSide}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
