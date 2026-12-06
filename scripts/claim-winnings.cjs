/**
 * Claim winnings for a resolved BetTheThread market on devnet.
 *
 *   node scripts/claim-winnings.cjs <marketId>
 *
 * Signs with the builder wallet (./builder-wallet.json, or
 * BUILDER_KEYPAIR_PATH). Only the holder of winning-side tokens can claim;
 * claimWinnings burns winning + losing tokens and pays 1 mUSDC per winning
 * token. Only callable post-resolution.
 *
 * Follows scripts/resolve-market.cjs pattern (CJS require, AnchorProvider,
 * PmAmmClient.fromProvider) + the HTTP-poll confirmation patch from
 * spike/quickstart/run-patched.cjs (egress proxy blocks wss, so web3.js
 * confirmTransaction via websocket always times out even when the tx is
 * finalized on-chain).
 */
const fs = require("fs");
const path = require("path");
const { Keypair, Connection, PublicKey } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";
const MARKET_ID = "260187757004367";
const MARKET_PDA = new PublicKey("FYq1gauPHz8pxdtk3xfLgiSG2gAppzBMVogpTidc1QRn");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tokenBalance(conn, owner, mint) {
  const atas = await conn.getTokenAccountsByOwner(owner, { mint });
  let total = 0;
  for (const a of atas.value) {
    const b = await conn.getTokenAccountBalance(a.pubkey);
    total += Number(b.value.uiAmount);
  }
  return total;
}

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
  const argId = process.argv[2] || MARKET_ID;
  if (argId !== MARKET_ID) {
    console.error(`This script is scoped to market ${MARKET_ID}. Got: ${argId}`);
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
  // HTTP-poll patch (see header): wss is blocked by the egress proxy.
  connection.confirmTransaction = async (strategy) => {
    const sig = typeof strategy === "string" ? strategy : strategy.signature;
    const v = await verifyFinalized(connection, sig);
    return { context: { slot: v.slot }, value: { err: v.err } };
  };
  const provider = new AnchorProvider(connection, new Wallet(kp), { commitment: "confirmed" });
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  const marketPda = client.marketPda(Number(argId));
  if (!marketPda.equals(MARKET_PDA)) throw new Error(`PDA mismatch: ${marketPda.toBase58()}`);

  const m = await client.fetchMarket(marketPda);
  if (!m) throw new Error("market not found on-chain");
  console.log(`market resolved=${m.resolved} winningSide=${m.winningSide}`);
  if (!m.resolved || m.winningSide === 0) {
    console.error("Market is not resolved yet. Resolve first.");
    process.exit(1);
  }

  const yesMint = new PublicKey(m.yesMint);
  const noMint = new PublicKey(m.noMint);
  const before = {
    sol: (await connection.getBalance(kp.publicKey)) / 1e9,
    musdc: await tokenBalance(connection, kp.publicKey, USDC_MINT),
    yes: await tokenBalance(connection, kp.publicKey, yesMint),
    no: await tokenBalance(connection, kp.publicKey, noMint),
  };
  console.log(`before: ${JSON.stringify(before)}`);

  const sig = await client.send.claimWinnings(marketPda);
  console.log(`Claim submitted. Signature: ${sig}`);
  console.log(`https://solscan.io/tx/${sig}?cluster=devnet`);

  const v = await verifyFinalized(connection, sig);
  console.log(`finalized slot=${v.slot} err=${JSON.stringify(v.err)}`);
  const tx = await connection.getTransaction(sig, { commitment: "finalized", maxSupportedTransactionVersion: 0 });
  if (!tx || tx.meta.err) throw new Error(`getTransaction err: ${tx ? JSON.stringify(tx.meta.err) : "not found"}`);
  console.log(`getTransaction verified: slot=${tx.slot} err=null`);

  const after = {
    sol: (await connection.getBalance(kp.publicKey)) / 1e9,
    musdc: await tokenBalance(connection, kp.publicKey, USDC_MINT),
    yes: await tokenBalance(connection, kp.publicKey, yesMint),
    no: await tokenBalance(connection, kp.publicKey, noMint),
  };
  console.log(`after: ${JSON.stringify(after)}`);
  console.log(`mUSDC delta: +${(after.musdc - before.musdc).toFixed(6)} (YES burned: ${before.yes} -> ${after.yes})`);

  const m2 = await client.fetchMarket(marketPda);
  console.log(`market after claim: resolved=${m2.resolved} winningSide=${m2.winningSide}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
