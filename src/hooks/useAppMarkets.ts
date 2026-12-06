"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadAppMarkets } from "@/lib/pm-amm";
import { demoDeltas } from "@/lib/demo-store";
import { POLL_INTERVAL_MS } from "@/lib/constants";
import type { AppMarket } from "@/lib/types";

/**
 * Loads the market list (live on-chain state where available, demo data
 * otherwise) and refreshes it every >= 15s — the public devnet RPC
 * rate-limits hard, and polling pauses while the tab is hidden.
 */
export function useAppMarkets() {
  const [markets, setMarkets] = useState<AppMarket[]>([]);
  const [liveCount, setLiveCount] = useState(0);
  const [rpcOk, setRpcOk] = useState(true);
  const [loading, setLoading] = useState(true);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await loadAppMarkets({ demoTrades: demoDeltas() });
      setMarkets(res.markets);
      setLiveCount(res.liveCount);
      setRpcOk(res.rpcOk);
    } catch {
      setRpcOk(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const tick = () => {
      if (document.visibilityState === "visible") refresh();
    };
    timer.current = setInterval(tick, POLL_INTERVAL_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [refresh]);

  return { markets, liveCount, rpcOk, loading, refresh };
}
