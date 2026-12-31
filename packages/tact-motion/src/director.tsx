/**
 * Coordinates companion dots across a screen:
 * - Caps hero companion dots per view (default: 1) so pages stay calm.
 * - Provides deterministic daily mood variety (`useDailyDotMood`) per route key.
 */
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { CompanionMood, CompanionTone } from "./moods.ts";

interface DirectorContextValue {
  tone: CompanionTone;
  maxHeroDots: number;
  claimHero: (id: string) => boolean;
  releaseHero: (id: string) => void;
}

const DirectorContext = createContext<DirectorContextValue | null>(null);

export interface DotDirectorProviderProps {
  /** Default personality tone for all nested dots ("calm" recommended). */
  tone?: CompanionTone;
  /** Maximum simultaneous hero dots allowed inside this view. */
  maxHeroDots?: number;
  children: ReactNode;
}

export function DotDirectorProvider({
  tone = "calm",
  maxHeroDots = 1,
  children,
}: DotDirectorProviderProps) {
  const claimedRef = useRef<Set<string>>(new Set());

  const value = useMemo<DirectorContextValue>(
    () => ({
      tone,
      maxHeroDots,
      claimHero: (id: string) => {
        if (claimedRef.current.has(id)) return true;
        if (claimedRef.current.size >= maxHeroDots) return false;
        claimedRef.current.add(id);
        return true;
      },
      releaseHero: (id: string) => {
        claimedRef.current.delete(id);
      },
    }),
    [tone, maxHeroDots],
  );

  return <DirectorContext.Provider value={value}>{children}</DirectorContext.Provider>;
}

export function useDirectorTone(fallback: CompanionTone = "calm"): CompanionTone {
  return useContext(DirectorContext)?.tone ?? fallback;
}

export function useHeroDotSlot(enabled: boolean): boolean {
  const ctx = useContext(DirectorContext);
  const id = useId();
  const [allowed, setAllowed] = useState(true);

  useEffect(() => {
    if (!ctx || !enabled) {
      setAllowed(true);
      return;
    }
    const ok = ctx.claimHero(id);
    setAllowed(ok);
    return () => {
      ctx.releaseHero(id);
    };
  }, [ctx, enabled, id]);

  return allowed;
}

const DEFAULT_DAILY_POOL: readonly CompanionMood[] = ["idle", "peek", "curious", "sleep", "shy"];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Picks a deterministic, daily-rotating companion mood for a page key.
 * Zero flickering across re-renders; subtly different across pages and days.
 */
export function useDailyDotMood(
  pageKey: string,
  pool: readonly CompanionMood[] = DEFAULT_DAILY_POOL,
  dateKey?: string,
): CompanionMood {
  return useMemo(() => {
    if (pool.length === 0) return "idle";
    const day = dateKey ?? new Date().toISOString().slice(0, 10);
    const idx = hashString(`${day}:${pageKey}`) % pool.length;
    return pool[idx];
  }, [pageKey, pool, dateKey]);
}
