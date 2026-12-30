'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  DashboardAppearance,
  DashboardCardCorners,
  DashboardCardSpacing,
  DashboardCardStyle,
} from '@/types/dashboard';

export function getCardRadiusClass(corners: DashboardCardCorners): string {
  switch (corners) {
    case 'square':
      return 'rounded-[6px]';
    case 'slight':
      return 'rounded-[12px]';
    case 'pill':
      return 'rounded-[28px]';
    case 'round':
    default:
      return 'rounded-[20px]';
  }
}

export function getCardInnerRadiusClass(corners: DashboardCardCorners): string {
  switch (corners) {
    case 'square':
      return 'rounded-[4px]';
    case 'slight':
      return 'rounded-[8px]';
    case 'pill':
      return 'rounded-[18px]';
    case 'round':
    default:
      return 'rounded-[14px]';
  }
}

export function getGridGapClass(spacing: DashboardCardSpacing): string {
  switch (spacing) {
    case 'tight':
      return 'gap-2 sm:gap-2.5';
    case 'wide':
      return 'gap-4 sm:gap-5';
    case 'normal':
    default:
      return 'gap-3 sm:gap-3.5';
  }
}

export function getCardSurfaceClass(style: DashboardCardStyle): string {
  switch (style) {
    case 'glass':
      return 'bg-[var(--bg-surface)]/72 backdrop-blur-md border border-[var(--border-default)]/80';
    case 'outline':
      return 'bg-transparent border border-[var(--border-strong)]';
    case 'plain':
      return 'bg-transparent border border-transparent hover:bg-[var(--bg-surface)]/45 hover:border-[var(--border-default)]';
    case 'solid':
    default:
      return 'bg-[var(--bg-surface)] border border-[var(--border-default)]';
  }
}

export function getEffectiveCardStyle(
  appearance: DashboardAppearance,
  widgetOverride?: DashboardCardStyle | 'inherit'
): DashboardCardStyle {
  if (widgetOverride && widgetOverride !== 'inherit') return widgetOverride;
  return appearance.cardStyle;
}

// ============================================================================
// BOUTONS & CONTRÔLES UNIFIÉS STYLE EMBERDECK (Zéro style ad-hoc)
// ============================================================================

export type DashButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type DashButtonSize = 'xs' | 'sm' | 'md';

interface DashButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: DashButtonVariant;
  size?: DashButtonSize;
  active?: boolean;
}

export const DashButton: React.FC<DashButtonProps> = ({
  variant = 'secondary',
  size = 'sm',
  active = false,
  className = '',
  type = 'button',
  children,
  ...props
}) => {
  const sizeCls =
    size === 'xs'
      ? 'h-7 px-2.5 text-[11px] gap-1 rounded-full'
      : size === 'md'
      ? 'h-10 px-4 text-xs sm:text-sm gap-2 rounded-full'
      : 'h-8 px-3 text-xs gap-1.5 rounded-full';

  const variantCls = active
    ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] border border-transparent'
    : variant === 'primary'
    ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] border border-transparent shadow-xs hover:shadow-sm'
    : variant === 'danger'
    ? 'bg-[var(--color-status-danger)]/12 hover:bg-[var(--color-status-danger)]/22 text-[var(--color-status-danger)] border border-[var(--color-status-danger)]/30'
    : variant === 'ghost'
    ? 'bg-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
    : 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-default)] hover:border-[var(--border-strong)]';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap anim-press cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${sizeCls} ${variantCls} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

interface DashIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'xs' | 'sm' | 'md';
  tone?: 'neutral' | 'accent' | 'danger';
  bordered?: boolean;
}

export const DashIconButton: React.FC<DashIconButtonProps> = ({
  size = 'sm',
  tone = 'neutral',
  bordered = false,
  className = '',
  type = 'button',
  children,
  ...props
}) => {
  const sizeCls = size === 'xs' ? 'w-7 h-7' : size === 'md' ? 'w-9 h-9' : 'w-8 h-8';

  const toneCls =
    tone === 'accent'
      ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] border border-transparent shadow-xs hover:shadow-sm'
      : tone === 'danger'
      ? 'text-[var(--text-muted)] hover:text-[var(--color-status-danger)] hover:bg-[var(--color-status-danger)]/12'
      : bordered
      ? 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-default)] hover:border-[var(--border-strong)]'
      : 'bg-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-full shrink-0 anim-press cursor-pointer disabled:opacity-35 disabled:pointer-events-none ${sizeCls} ${toneCls} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedControlProps<T extends string | number> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'xs' | 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  size = 'sm',
  fullWidth = false,
  className = '',
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );

  const measure = () => {
    const activeBtn = btnRefs.current[activeIndex];
    if (!activeBtn) return;
    setIndicator((prev) => {
      const nextLeft = activeBtn.offsetLeft;
      const nextWidth = activeBtn.offsetWidth;
      if (prev.ready && prev.left === nextLeft && prev.width === nextWidth) return prev;
      return { left: nextLeft, width: nextWidth, ready: true };
    });
  };

  useIsomorphicLayoutEffect(() => {
    measure();
  }, [activeIndex, options.length, size, fullWidth]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeIndex, options.length]);

  const itemCls =
    size === 'xs'
      ? 'h-6 px-2 text-[10px] gap-1'
      : size === 'md'
      ? 'h-9 px-3.5 text-xs gap-1.5'
      : 'h-7 px-2.5 text-[11px] gap-1';

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center p-0.5 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-default)] ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      role="tablist"
    >
      {/* Indicateur glissant GPU */}
      {indicator.ready && indicator.width > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0.5 bottom-0.5 rounded-full bg-[var(--accent)] shadow-xs"
          style={{
            width: `${indicator.width}px`,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            transition: 'transform 220ms var(--ease-out-expo), width 220ms var(--ease-out-expo)',
          }}
        />
      )}

      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer active:scale-[0.97] ${
              fullWidth ? 'flex-1' : ''
            } ${itemCls} ${
              active
                ? indicator.ready
                  ? 'text-[var(--accent-fg)]'
                  : 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-strong)] anim-press text-left cursor-pointer"
    >
      <div className="min-w-0">
        <span className="text-xs font-semibold text-[var(--text-primary)] block leading-snug">
          {label}
        </span>
        {description && (
          <span className="text-[11px] text-[var(--text-muted)] block leading-snug mt-0.5">
            {description}
          </span>
        )}
      </div>
      <span
        className={`relative w-10 h-6 rounded-full shrink-0 transition-colors duration-200 ${
          checked
            ? 'bg-[var(--accent)]'
            : 'bg-[var(--bg-subtle)] border border-[var(--border-strong)]'
        }`}
      >
        <span
          className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full shadow-sm transition-all duration-200 group-active:w-5 ${
            checked
              ? 'right-[4px] bg-[var(--accent-fg)]'
              : 'left-[4px] bg-[var(--text-secondary)]'
          }`}
          style={{
            transitionTimingFunction: 'var(--ease-spring)',
          }}
        />
      </span>
    </button>
  );
};
