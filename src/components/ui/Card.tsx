import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

const paddingClasses = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

export const Card: React.FC<CardProps> = ({
  className = '',
  padding = 'md',
  interactive = false,
  children,
  ...props
}) => {
  return (
    <div
      className={`surface-card ${paddingClasses[padding]} ${
        interactive ? 'transition-colors hover:border-[var(--border-strong)] cursor-pointer' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;
