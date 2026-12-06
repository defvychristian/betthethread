import type { Metadata } from "next";
import "./globals.css";
import PolyfillLoader from "@/components/PolyfillLoader";
import Nav from "@/components/Nav";
import { WalletProviders } from "@/lib/wallet";

export const metadata: Metadata = {
  title: "BetTheThread — Every argument on X becomes a market",
  description:
    "Paste an X post, open a YES/NO market on Solana devnet via pm-AMM, trade with a free burner wallet. No wallet install, no real money.",
  openGraph: {
    title: "BetTheThread — Every argument on X becomes a market",
    description:
      "Paste an X post, open a YES/NO market on Solana devnet via pm-AMM, trade with a free burner wallet.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ink text-white antialiased">
        {/* Buffer polyfill MUST evaluate before any Solana module. */}
        <PolyfillLoader />
        <WalletProviders>
          <Nav />
          <main className="mx-auto max-w-6xl px-4 pb-24">{children}</main>
          <footer className="border-t border-line py-8">
            <div className="mx-auto max-w-6xl px-4 text-xs leading-relaxed text-zinc-500">
              <p>
                <span className="font-bold text-zinc-300">BetTheThread</span> — built
                for the Solana Perps &amp; Prediction Markets Hackathon (Dec 2026).
                Markets run on <span className="text-zinc-300">pm-AMM</span> (
                <span className="font-mono">GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y</span>)
                on Solana <span className="text-zinc-300">devnet</span> with mock USDC.
              </p>
              <p className="mt-2">
                Devnet only · mock USDC has no real value · pm-AMM is unaudited with a
                single-key upgrade authority · resolution is creator-authority today
                (Pyth-assisted for price markets, 15-min dispute window for opinion
                markets). This is a forecasting demo, not gambling — no real-money
                deposits, no fiat payouts.
              </p>
            </div>
          </footer>
        </WalletProviders>
      </body>
    </html>
  );
}
