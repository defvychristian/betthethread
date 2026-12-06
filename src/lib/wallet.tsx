"use client";

/**
 * Wallet providers for the whole app.
 *
 * Priority order (the whole point of the UX):
 *  1. Burner wallet — default, no install, auto-funded 1,000 mUSDC + 0.02 SOL.
 *  2. Phantom / Solflare on devnet — secondary, via wallet-adapter.
 *
 * `useWallet()` exposes whichever signer is active so TradeBox / Create /
 * Claim never care which one it is.
 */
import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import {
  ConnectionProvider,
  WalletProvider as AdapterWalletProvider,
  useWallet as useAdapterWallet,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter, SolflareWalletAdapter } from "@solana/wallet-adapter-wallets";
import { AnchorProvider } from "@anchor-lang/core";
import { PmAmmClient } from "@pm-amm/sdk";
import { Connection, PublicKey } from "@solana/web3.js";
import { DEFAULT_RPC, MUSDC_MINT, PROGRAM_ID } from "@/lib/constants";
import { useBurnerWallet, type BurnerStatus } from "@/hooks/useBurnerWallet";

import "@solana/wallet-adapter-react-ui/styles.css";

export interface ActiveWallet {
  kind: "burner" | "adapter" | "none";
  publicKey: PublicKey | null;
  client: PmAmmClient | null;
  burnerStatus: BurnerStatus;
  burnerBalances: { sol: number; usdc: number } | null;
  burnerError: string | null;
  refreshBurner: () => Promise<void>;
  exportBurnerKey: () => string | null;
  resetBurner: () => void;
}

const WalletCtx = createContext<ActiveWallet | null>(null);

function InnerProviders({ children }: { children: ReactNode }) {
  const burner = useBurnerWallet();
  const adapter = useAdapterWallet();

  const value = useMemo<ActiveWallet>(() => {
    // Adapter wallet wins when connected (user explicitly chose it).
    if (adapter.connected && adapter.publicKey && adapter.wallet?.adapter) {
      const connection = new Connection(DEFAULT_RPC, "confirmed");
      const provider = new AnchorProvider(
        connection,
        adapter.wallet.adapter as unknown as AnchorProvider["wallet"],
        { commitment: "confirmed" },
      );
      return {
        kind: "adapter",
        publicKey: adapter.publicKey,
        client: PmAmmClient.fromProvider(provider, PROGRAM_ID, MUSDC_MINT),
        burnerStatus: burner.status,
        burnerBalances: burner.balances,
        burnerError: burner.error,
        refreshBurner: burner.refresh,
        exportBurnerKey: burner.exportKey,
        resetBurner: burner.reset,
      };
    }
    return {
      kind: burner.publicKey ? "burner" : "none",
      publicKey: burner.publicKey,
      client: burner.client,
      burnerStatus: burner.status,
      burnerBalances: burner.balances,
      burnerError: burner.error,
      refreshBurner: burner.refresh,
      exportBurnerKey: burner.exportKey,
      resetBurner: burner.reset,
    };
  }, [adapter.connected, adapter.publicKey, adapter.wallet, burner]);

  return <WalletCtx.Provider value={value}>{children}</WalletCtx.Provider>;
}

export function WalletProviders({ children }: { children: ReactNode }) {
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    [],
  );
  return (
    <ConnectionProvider endpoint={DEFAULT_RPC}>
      <AdapterWalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <InnerProviders>{children}</InnerProviders>
        </WalletModalProvider>
      </AdapterWalletProvider>
    </ConnectionProvider>
  );
}

export function useWallet(): ActiveWallet {
  const ctx = useContext(WalletCtx);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProviders>");
  return ctx;
}
