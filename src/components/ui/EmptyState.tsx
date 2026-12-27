import React from 'react';

export interface EmptyStateProps {
  title: string;
  description?: string;
  variant?: 'tasks' | 'calendar' | 'search' | 'default';
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

const illustrations: Record<NonNullable<EmptyStateProps['variant']>, React.ReactNode> = {
  tasks: (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="6" y="7" width="28" height="26" rx="4" stroke="var(--border-strong)" strokeWidth="1.4" />
      <path d="M12 16h16M12 22h10" stroke="var(--text-muted)" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
      <circle cx="29" cy="27" r="6" fill="var(--bg-surface)" stroke="var(--accent)" strokeWidth="1.4" />
      <path d="M26.5 27l1.7 1.7 3.3-3.4" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  calendar: (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="6" y="9" width="28" height="24" rx="4" stroke="var(--border-strong)" strokeWidth="1.4" />
      <path d="M6 16h28M14 6v6M26 6v6" stroke="var(--border-strong)" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="15" cy="23" r="1.6" fill="var(--text-muted)" opacity="0.55" />
      <circle cx="20" cy="23" r="1.6" fill="var(--accent)" />
      <circle cx="25" cy="23" r="1.6" fill="var(--text-muted)" opacity="0.55" />
      <circle cx="15" cy="28" r="1.6" fill="var(--text-muted)" opacity="0.35" />
      <circle cx="20" cy="28" r="1.6" fill="var(--text-muted)" opacity="0.35" />
    </svg>
  ),
  search: (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="9" stroke="var(--border-strong)" strokeWidth="1.4" />
      <path d="M25 25l7 7" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14.5 18h7" stroke="var(--text-muted)" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
    </svg>
  ),
  default: (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="8" y="8" width="24" height="24" rx="5" stroke="var(--border-strong)" strokeWidth="1.4" strokeDasharray="3 3" />
      <circle cx="20" cy="20" r="3" fill="var(--accent)" opacity="0.85" />
    </svg>
  ),
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  variant = 'default',
  action,
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center anim-fade-up ${
        compact ? 'py-6 px-3 gap-1.5' : 'py-12 px-4 gap-2'
      } ${className}`}
    >
      <div className={compact ? 'scale-90 opacity-90' : 'opacity-95'}>{illustrations[variant]}</div>
      <p className={`${compact ? 'text-xs' : 'text-sm'} font-medium text-[var(--text-primary)]`}>{title}</p>
      {description && (
        <p className={`${compact ? 'text-[11px]' : 'text-xs'} text-[var(--text-muted)] max-w-xs leading-relaxed`}>
          {description}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
};

export default EmptyState;
