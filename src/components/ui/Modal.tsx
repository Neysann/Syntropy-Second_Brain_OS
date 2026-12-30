'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useAnimatedPresence } from '@/lib/core/usePresence';

export interface ModalProps {
  isOpen: boolean;
  onClose?: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  maxWidthClass?: string;
  canDismiss?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  canDismiss = true,
  footer,
  children,
}) => {
  const { shouldRender, isClosing } = useAnimatedPresence(isOpen, 160);

  useEffect(() => {
    if (!isOpen || !canDismiss || !onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, canDismiss, onClose]);

  if (!shouldRender) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px] ${
        isClosing ? 'anim-backdrop-out pointer-events-none' : 'anim-backdrop-in'
      }`}
      onClick={canDismiss && onClose ? onClose : undefined}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[88vh] flex flex-col rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden ${
          isClosing ? 'anim-modal-out' : 'anim-modal-in'
        }`}
        style={{ boxShadow: 'var(--shadow-modal)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || (canDismiss && onClose)) && (
          <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--border-default)] flex-shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
              )}
            </div>
            {canDismiss && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] anim-press cursor-pointer flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="px-5 py-3 border-t border-[var(--border-default)] bg-[var(--bg-elevated)]/60 flex items-center justify-end gap-2 flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;
