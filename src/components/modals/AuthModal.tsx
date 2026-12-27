'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Shield,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
  canDismiss?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, canDismiss = false }) => {
  const { user, logout, loginWithEmail, signupWithEmail, loginWithGoogle, sendPasswordReset, error, clearError } = useAuth();

  const [mode, setMode] = useState<'login' | 'signup' | 'forgot-password'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  if (!isOpen) return null;

  // Vue compte si déjà connecté
  if (user) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
        onClick={canDismiss ? onClose : undefined}
      >
        <div
          role="dialog"
          aria-modal="true"
          className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden flex flex-col relative"
          style={{ boxShadow: 'var(--shadow-modal)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {canDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="absolute top-3 right-3 p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="pt-8 pb-5 px-6 text-center flex flex-col items-center border-b border-[var(--border-default)]">
            <div className="relative mb-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Avatar'}
                  className="w-16 h-16 rounded-[var(--radius-md)] object-cover border border-[var(--border-default)]"
                />
              ) : (
                <div className="w-16 h-16 rounded-[var(--radius-md)] bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center text-2xl font-bold">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#16A34A] border-2 border-[var(--bg-surface)] flex items-center justify-center">
                <Shield className="w-2.5 h-2.5 text-white" />
              </span>
            </div>

            <h2 className="text-lg font-bold tracking-tight">{user.displayName || 'Mon compte'}</h2>
            <p className="font-mono text-xs text-[var(--text-muted)] mt-0.5">{user.email || 'Session active'}</p>
            {user.isAdmin && (
              <span className="mt-2 font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] bg-[#D97706]/12 text-[#D97706] dark:text-[#fbbf24] border border-[#D97706]/30">
                SUPER-ADMINISTRATEUR
              </span>
            )}
          </div>

          <div className="p-6 space-y-4">
            <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] text-xs space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[var(--text-muted)]">Statut</span>
                <span className="font-medium text-[#16A34A] dark:text-[#4ade80] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connecté
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[var(--text-muted)]">Rôle</span>
                <span className="font-mono font-medium">{user.role || (user.isAdmin ? 'admin' : 'user')}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[var(--text-muted)]">Stockage</span>
                <span className="font-mono font-medium text-[var(--accent-text)]">Cloud Firestore</span>
              </div>
            </div>

            <div className="space-y-2">
              <Link
                href="/settings?tab=profile"
                onClick={() => onClose?.()}
                className="w-full h-9 px-4 rounded-[var(--radius-md)] text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center justify-center gap-2 transition-colors"
              >
                <User className="w-4 h-4" />
                <span>Gérer mon profil et mes réglages</span>
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onClose?.();
                }}
                className="w-full h-9 px-4 rounded-[var(--radius-md)] text-xs font-medium border border-[#DC2626]/30 bg-[#DC2626]/10 hover:bg-[#DC2626] text-[#DC2626] dark:text-[#f87171] hover:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Se déconnecter</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleModeChange = (newMode: 'login' | 'signup' | 'forgot-password') => {
    setMode(newMode);
    setLocalError(null);
    setResetSent(false);
    clearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (mode === 'forgot-password') {
      if (!email.trim()) {
        setLocalError('Veuillez renseigner votre adresse email.');
        return;
      }
      setIsSubmitting(true);
      try {
        await sendPasswordReset(email.trim());
        setResetSent(true);
      } catch (err: any) {
        setLocalError(err.message || "Échec de l'envoi du lien de réinitialisation.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!email || !password) {
      setLocalError('Veuillez renseigner votre email et mot de passe.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setLocalError('Le mot de passe doit comporter au moins 6 caractères.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') await loginWithEmail(email, password);
      else await signupWithEmail(email, password, displayName.trim() || undefined);
      onClose?.();
    } catch (err: any) {
      setLocalError(err.message || 'Une erreur est survenue.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLocalError(null);
    clearError();
    setIsSubmitting(true);
    try {
      await loginWithGoogle();
      onClose?.();
    } catch (err: any) {
      setLocalError(err.message || 'Échec de la connexion Google.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeError = localError || error;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
      onClick={canDismiss ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden flex flex-col relative"
        style={{ boxShadow: 'var(--shadow-modal)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {canDismiss && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute top-3 right-3 p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* En-tête */}
        <div className="pt-8 pb-5 px-6 text-center flex flex-col items-center">
          <div className="w-12 h-12 rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-default)] bg-[var(--bg-canvas)] mb-3">
            <img src="/logo.png" alt="Syntropy Logo" className="w-full h-full object-cover" />
          </div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <span>Syntropy</span>
            <span className="font-mono text-xs font-medium px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
              OS
            </span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {mode === 'login'
              ? 'Connectez-vous pour accéder à votre espace de travail.'
              : mode === 'signup'
              ? 'Créez votre compte personnel sécurisé.'
              : "Récupérez l'accès à votre compte par email."}
          </p>
        </div>

        {/* Sélecteur Connexion / Inscription */}
        {mode !== 'forgot-password' ? (
          <div className="px-6 mb-4">
            <div className="grid grid-cols-2 p-1 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)]">
              <button
                type="button"
                onClick={() => handleModeChange('login')}
                className={`h-8 text-xs font-semibold rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Se connecter
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('signup')}
                className={`h-8 text-xs font-semibold rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Créer un compte
              </button>
            </div>
          </div>
        ) : (
          <div className="px-6 mb-3">
            <button
              type="button"
              onClick={() => handleModeChange('login')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour à la connexion</span>
            </button>
          </div>
        )}

        {/* Erreur */}
        {activeError && (
          <div className="mx-6 mb-4 p-3 rounded-[var(--radius-md)] bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#DC2626] dark:text-[#f87171] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span className="font-medium">{activeError}</span>
          </div>
        )}

        {/* Confirmation mot de passe oublié */}
        {mode === 'forgot-password' && resetSent ? (
          <div className="px-6 pb-6 space-y-4">
            <div className="p-4 rounded-[var(--radius-md)] bg-[#16A34A]/10 border border-[#16A34A]/30 text-center space-y-1.5">
              <CheckCircle2 className="w-6 h-6 text-[#16A34A] mx-auto" />
              <h4 className="text-sm font-semibold text-[var(--text-primary)]">Email envoyé</h4>
              <p className="text-xs text-[var(--text-secondary)]">
                Un lien sécurisé a été envoyé à <strong className="text-[var(--text-primary)]">{email}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleModeChange('login')}
              className="w-full h-9 rounded-[var(--radius-md)] text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Retour à la connexion</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-3.5">
            {mode === 'signup' && (
              <div className="space-y-1">
                <label className="label-caps block">Prénom ou pseudo</label>
                <div className="flex items-center gap-2 h-9 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] focus-within:border-[var(--accent)]">
                  <User className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex : Alex"
                    className="w-full bg-transparent border-none outline-none focus-visible:outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="label-caps block">Adresse email</label>
              <div className="flex items-center gap-2 h-9 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] focus-within:border-[var(--accent)]">
                <Mail className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nom@exemple.com"
                  className="w-full bg-transparent border-none outline-none focus-visible:outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>

            {mode !== 'forgot-password' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="label-caps block">Mot de passe</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => handleModeChange('forgot-password')}
                      className="text-[11px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      Oublié ?
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 h-9 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] focus-within:border-[var(--accent)]">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-transparent border-none outline-none focus-visible:outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-10 px-4 rounded-[var(--radius-md)] text-sm font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === 'login'
                      ? 'Se connecter'
                      : mode === 'signup'
                      ? 'Créer mon compte'
                      : 'Envoyer le lien'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {mode !== 'forgot-password' && (
              <>
                <div className="relative py-2 flex items-center justify-center">
                  <div className="w-full border-t border-[var(--border-default)]" />
                  <span className="absolute px-3 font-mono text-[10px] uppercase tracking-wider bg-[var(--bg-surface)] text-[var(--text-muted)]">
                    ou
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isSubmitting}
                  className="w-full h-9 px-4 rounded-[var(--radius-md)] text-xs font-semibold border border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-primary)] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Continuer avec Google</span>
                </button>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
};

export default AuthModal;
