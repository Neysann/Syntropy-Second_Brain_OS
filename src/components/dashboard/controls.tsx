'use client';

import React from 'react';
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
    ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] border border-transparent'
    : variant === 'danger'
    ? 'bg-[var(--color-status-danger)]/12 hover:bg-[var(--color-status-danger)]/22 text-[var(--color-status-danger)] border border-[var(--color-status-danger)]/30'
    : variant === 'ghost'
    ? 'bg-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
    : 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-default)] hover:border-[var(--border-strong)]';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:opacity-40 disabled:pointer-events-none active:scale-[0.98] ${sizeCls} ${variantCls} ${className}`}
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
  const sizeCls =
    size === 'xs'
      ? 'w-7 h-7'
      : size === 'md'
      ? 'w-9 h-9'
      : 'w-8 h-8';

  const toneCls =
    tone === 'accent'
      ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] border border-transparent'
      : tone === 'danger'
      ? 'text-[var(--text-muted)] hover:text-[var(--color-status-danger)] hover:bg-[var(--color-status-danger)]/12'
      : bordered
      ? 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-default)] hover:border-[var(--border-strong)]'
      : 'bg-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-full shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] ${sizeCls} ${toneCls} ${className}`}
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

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  size = 'sm',
  fullWidth = false,
  className = '',
}: SegmentedControlProps<T>) {
  const itemCls =
    size === 'xs'
      ? 'h-6 px-2 text-[10px] gap-1'
      : size === 'md'
      ? 'h-9 px-3.5 text-xs gap-1.5'
      : 'h-7 px-2.5 text-[11px] gap-1';

  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-default)] ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      role="tablist"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
              fullWidth ? 'flex-1' : ''
            } ${itemCls} ${
              active
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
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
      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[14px] bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-strong)] transition-colors text-left cursor-pointer"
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
        className={`relative w-10 h-6 rounded-full shrink-0 transition-colors duration-150 ${
          checked ? 'bg-[var(--accent)]' : 'bg-[var(--bg-subtle)] border border-[var(--border-strong)]'
        }`}
      >
        <span
          className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full shadow-sm transition-transform duration-150 ${
            checked
              ? 'translate-x-[20px] bg-[var(--accent-fg)]'
              : 'translate-x-[4px] bg-[var(--text-secondary)]'
          }`}
        />
      </span>
    </button>
  );
};
