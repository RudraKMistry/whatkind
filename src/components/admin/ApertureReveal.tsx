"use client";

import React, { useRef, useCallback, useEffect, useState } from "react";

interface ApertureRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  magnetic?: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function ApertureReveal({
  children,
  className = "",
  delayMs = 0,
  magnetic = false,
}: ApertureRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!magnetic || reducedMotion || !ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const dx = clamp((e.clientX - (rect.left + rect.width / 2)) * 0.18, -12, 12);
      const dy = clamp((e.clientY - (rect.top + rect.height / 2)) * 0.18, -8, 8);
      ref.current.style.transition = "transform 70ms linear";
      ref.current.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
    },
    [magnetic, reducedMotion]
  );

  const handleMouseLeave = useCallback(() => {
    if (!magnetic || !ref.current) return;
    ref.current.style.transition = "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)";
    ref.current.style.transform = "translate3d(0, 0, 0)";
  }, [magnetic]);

  return (
    <div
      ref={ref}
      onMouseMove={magnetic ? handleMouseMove : undefined}
      onMouseLeave={magnetic ? handleMouseLeave : undefined}
      style={delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
      className={`aperture-reveal ${magnetic ? "aperture-magnetic" : ""} ${className}`.trim()}
    >
      {children}
    </div>
  );
}

interface ApertureIrisMarkProps {
  size?: number;
  className?: string;
  label?: string;
}

export function ApertureIrisMark({
  size = 32,
  className = "",
  label = "6-Blade Aperture Mark",
}: ApertureIrisMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 500 500"
      aria-label={label}
      role="img"
      className={className}
    >
      <circle
        cx="250"
        cy="250"
        r="232"
        fill="none"
        stroke="var(--atelier-rule, #D8D0C1)"
        strokeWidth="12"
      />
      <circle
        cx="250"
        cy="250"
        r="192"
        fill="none"
        stroke="var(--atelier-muted, #595247)"
        strokeOpacity="0.35"
        strokeWidth="6"
        strokeDasharray="12 16"
      />
      <g className="aperture-iris-blades">
        <path
          d="M250,36 L414,166 L250,250 Z"
          fill="var(--atelier-accent, #8C4A32)"
          fillOpacity="0.92"
          stroke="var(--atelier-bg, #F5F1E8)"
          strokeWidth="6"
        />
        <path
          d="M434,142 L404,358 L250,250 Z"
          fill="var(--atelier-ink, #201E1B)"
          fillOpacity="0.82"
          stroke="var(--atelier-bg, #F5F1E8)"
          strokeWidth="6"
        />
        <path
          d="M434,358 L250,464 L250,250 Z"
          fill="var(--atelier-accent, #8C4A32)"
          fillOpacity="0.92"
          stroke="var(--atelier-bg, #F5F1E8)"
          strokeWidth="6"
        />
        <path
          d="M250,464 L66,358 L250,250 Z"
          fill="var(--atelier-ink, #201E1B)"
          fillOpacity="0.82"
          stroke="var(--atelier-bg, #F5F1E8)"
          strokeWidth="6"
        />
        <path
          d="M66,358 L96,142 L250,250 Z"
          fill="var(--atelier-accent, #8C4A32)"
          fillOpacity="0.92"
          stroke="var(--atelier-bg, #F5F1E8)"
          strokeWidth="6"
        />
        <path
          d="M66,142 L250,36 L250,250 Z"
          fill="var(--atelier-ink, #201E1B)"
          fillOpacity="0.82"
          stroke="var(--atelier-bg, #F5F1E8)"
          strokeWidth="6"
        />
      </g>
      <circle
        cx="250"
        cy="250"
        r="52"
        fill="var(--atelier-bg, #F5F1E8)"
        stroke="var(--atelier-accent, #8C4A32)"
        strokeWidth="8"
      />
    </svg>
  );
}
