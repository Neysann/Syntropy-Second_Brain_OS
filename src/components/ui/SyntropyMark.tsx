import React from 'react';

export interface SyntropyMarkProps {
  size?: 'sm' | 'md' | 'lg';
  pulse?: boolean;
  className?: string;
}

const sizeMap = {
  sm: 'w-7 h-7',
  md: 'w-9 h-9',
  lg: 'w-14 h-14',
};

/**
 * Signature visuelle discrète de Syntropy OS :
 * logo officiel encadré dans la géométrie 4px/8px avec un repère d'accent minimaliste.
 */
export const SyntropyMark: React.FC<SyntropyMarkProps> = ({
  size = 'md',
  pulse = false,
  className = '',
}) => {
  return (
    <div className={`relative inline-flex items-center justify-center flex-shrink-0 ${pulse ? 'anim-brand-pulse' : ''} ${className}`}>
      <div
        className={`${sizeMap[size]} rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center`}
      >
        <img src="/logo.png" alt="Syntropy" className="w-full h-full object-cover" />
      </div>
      <span
        aria-hidden="true"
        className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-[2px] bg-[var(--accent)] ring-2 ring-[var(--bg-surface)]"
      />
    </div>
  );
};

/**
 * Micro-ornement de séparation signé Syntropy (deux traits fins + point d'accent).
 */
export const SyntropyDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div aria-hidden="true" className={`flex items-center gap-2 ${className}`}>
    <span className="h-px flex-1 bg-[var(--border-default)]" />
    <span className="w-1.5 h-1.5 rounded-[1.5px] bg-[var(--accent)] opacity-75 rotate-45" />
    <span className="h-px flex-1 bg-[var(--border-default)]" />
  </div>
);

export default SyntropyMark;
