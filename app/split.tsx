'use client';

import { type ReactNode, useEffect, useRef } from 'react';

/** Colours the bar at the top of a phone like the scene right under it. */
export function useTint<T extends HTMLElement>(color: string) {
  const scene = useRef<T>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: "color" is a class, read through --bg
  useEffect(() => {
    if (!matchMedia('(max-width: 760px)').matches) return;
    const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const before = bars.map((bar) => bar.content);
    const tint = getComputedStyle(scene.current!).getPropertyValue('--bg').trim();
    for (const bar of bars) bar.content = tint;
    return () => {
      for (const [i, bar] of bars.entries()) bar.content = before[i];
    };
  }, [color]);
  return scene;
}

/**
 * The layout of every screen with someone on it: the person on their colour, and a sheet with what there is to read
 * and do. One above the other on a phone, side by side on a computer.
 */
export default function Split({
  color,
  stage,
  children,
  className = '',
}: {
  color: string;
  stage: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const scene = useTint<HTMLDivElement>(color);
  return (
    <section className={`split ${className}`}>
      <div className={`stage ${color}`} ref={scene}>
        {stage}
      </div>
      <div className="sheet">{children}</div>
    </section>
  );
}
