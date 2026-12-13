'use client';

import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

/**
 * Returns the reduced-motion preference only after mount.
 *
 * The server and the first client render both get `false`, so the inline
 * styles match and React does not warn about a hydration mismatch. After
 * mount, the real user preference applies.
 */
export function useSafeReducedMotion(): boolean {
  const shouldReduceMotion = useReducedMotion();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return isMounted && Boolean(shouldReduceMotion);
}

/**
 * Returns the vertical entrance offset that is safe for hydration.
 * After mount, the offset becomes 0 when the user asks for reduced motion.
 */
export function useEntranceOffset(yOffset: number): number {
  return useSafeReducedMotion() ? 0 : yOffset;
}
