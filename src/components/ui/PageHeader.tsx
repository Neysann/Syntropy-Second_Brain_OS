import React from 'react';

export interface PageHeaderProps {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  actions,
  className = '',
}) => {
  return (
    <header
      className={`flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[var(--border-default)] ${className}`}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow && <div className="label-caps flex items-center gap-2">{eyebrow}</div>}
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[var(--text-secondary)] leading-snug">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap flex-shrink-0">{actions}</div>}
    </header>
  );
};

export default PageHeader;
