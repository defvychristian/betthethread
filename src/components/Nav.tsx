"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@/lib/wallet";

const NAV = [
  { href: "/markets", label: "Markets" },
  { href: "/create", label: "Create" },
  { href: "/positions", label: "Positions" },
  { href: "/resolve", label: "Resolve" },
  { href: "/dashboard", label: "Traction" },
];

function shortKey(pk: string): string {
  return `${pk.slice(0, 4)}…${pk.slice(-4)}`;
}

export default function Nav() {
  const pathname = usePathname();
  const wallet = useWallet();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neon text-base font-black text-ink">
            B
          </span>
          <span className="text-lg font-extrabold tracking-tight">
            Bet<span className="text-neon">The</span>Thread
          </span>
          <span className="hidden rounded-full border border-line bg-panel px-2 py-0.5 text-[10px] font-bold tracking-widest text-zinc-400 sm:inline">
            DEVNET
          </span>
        </Link>

        <nav className="ml-2 hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                pathname === item.href || pathname.startsWith(item.href + "/")
                  ? "bg-panel-2 text-neon"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Burner wallet — the default, no install needed */}
          <div
            className="hidden items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-xs sm:flex"
            title="Burner wallet (devnet only): auto-funded test wallet in your browser"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                wallet.burnerStatus === "ready"
                  ? "bg-neon"
                  : wallet.burnerStatus === "error"
                    ? "bg-no"
                    : "animate-pulse bg-gold"
              }`}
            />
            <span className="font-mono">
              {wallet.publicKey ? shortKey(wallet.publicKey.toBase58()) : "…"}
            </span>
            <span className="text-zinc-400">
              {wallet.burnerBalances
                ? `${wallet.burnerBalances.usdc.toLocaleString("en-US", { maximumFractionDigits: 0 })} mUSDC`
                : wallet.burnerStatus === "funding"
                  ? "funding…"
                  : "—"}
            </span>
            <span className="rounded-full bg-neon/15 px-1.5 py-0.5 text-[10px] font-bold text-neon">
              {wallet.kind === "adapter" ? "PHANTOM" : "BURNER"}
            </span>
          </div>
          <WalletMultiButton className="!h-9 !text-xs">
            {wallet.kind === "adapter" ? "Wallet" : "Connect wallet"}
          </WalletMultiButton>
        </div>
      </div>

      {/* Mobile nav */}
      <nav className="flex gap-1 overflow-x-auto border-t border-line px-4 py-2 md:hidden">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`whitespace-nowrap rounded-full px-3 py-1 text-sm ${
              pathname === item.href ? "bg-panel-2 text-neon" : "text-zinc-300"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
