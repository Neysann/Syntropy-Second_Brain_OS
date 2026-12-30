'use client';

import { useEffect, useState } from 'react';

/**
 * Permet d'animer la sortie d'une modale, d'un tiroir ou d'un overlay avant démontage.
 * Retourne `shouldRender` (à garder monté pendant la fermeture) et `isClosing` (pour jouer l'animation de sortie).
 */
export function useAnimatedPresence(isOpen: boolean, exitDurationMs = 170) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
      return;
    }

    if (!shouldRender) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.getAttribute('data-reduced-motion') === 'true');

    if (prefersReduced) {
      setShouldRender(false);
      setIsClosing(false);
      return;
    }

    setIsClosing(true);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
      setIsClosing(false);
    }, exitDurationMs);

    return () => window.clearTimeout(timer);
  }, [isOpen, exitDurationMs, shouldRender]);

  return { shouldRender, isClosing };
}
