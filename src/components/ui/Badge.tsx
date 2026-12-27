import React from 'react';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]',
  success: 'bg-[#16A34A]/12 text-[#16A34A] dark:text-[#4ade80] border-[#16A34A]/30',
  warning: 'bg-[#D97706]/12 text-[#B45309] dark:text-[#fbbf24] border-[#D97706]/30',
  danger: 'bg-[#DC2626]/12 text-[#DC2626] dark:text-[#f87171] border-[#DC2626]/30',
};

export const Badge: React.FC<BadgeProps> = ({ className = '', tone = 'neutral', children, ...props }) => {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] border font-mono text-[11px] font-medium leading-tight tracking-wide whitespace-nowrap ${toneClasses[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
};

export default Badge;
