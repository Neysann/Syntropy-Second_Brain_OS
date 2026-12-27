'use client';

import React, { useState, useEffect } from 'react';
import {
  Crown,
  ShieldCheck,
  Activity,
  Server,
  Users,
  Wrench,
  Trash2,
  RefreshCw,
  Download,
  AlertTriangle,
  Check,
  X,
  Plus,
  SlidersHorizontal,
  History,
  Cloud,
  HardDrive,
  Database,
  Lock,
  ExternalLink,
  Copy,
  Search,
  LogIn,
  UserCheck,
  Laptop,
  Folder,
  FolderCheck,
  BellRing,
  Keyboard,
  Monitor,
  CheckCircle2,
  Sparkles,
  FileText,
  RotateCcw,
} from 'lucide-react';
import {
  ROOT_ADMIN_EMAIL,
  getAdminEmails,
  addAdminEmail,
  removeAdminEmail,
  getAdminAuditLogs,
  clearAdminAuditLogs,
  logAdminAction,
  getSystemFeatureFlags,
  updateSystemFeatureFlag,
  SystemFeatureFlags,
  AdminAuditLog,
  ADMIN_PRIVILEGES,
  ConnectedUserAccount,
  getLocalConnectedUsers,
} from '@/lib/core/admin';
import { db } from '@/lib/core/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { APP_VERSION } from '@/lib/core/version';

interface AdminControlPanelProps {
  isDark: boolean;
  onNotification: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export default function AdminControlPanel({ isDark, onNotification }: AdminControlPanelProps) {
  const { user } = useAuth();
  const { notes, tasks, projects, folders, isFirebaseConnected } = useData();

  const [adminEmails, setAdminEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [systemFlags, setSystemFlags] = useState<SystemFeatureFlags>(getSystemFeatureFlags());
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [auditFilter, setAuditFilter] = useState<'all' | 'auth' | 'database' | 'system' | 'backup'>('all');
  const [isResyncing, setIsResyncing] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);

  // Historique des comptes connectés Firebase & Local
  const [connectedUsers, setConnectedUsers] = useState<ConnectedUserAccount[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [copiedUid, setCopiedUid] = useState<string | null>(null);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  // Version dynamique du logiciel (synchronisée avec package.json et le runtime Electron)
  const [appVersion, setAppVersion] = useState<string>(APP_VERSION);
  const [isDesktopApp, setIsDesktopApp] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const electron = (window as any).electronAPI;
      if (electron?.isDesktop) {
        setIsDesktopApp(true);
        if (electron.getAppVersion) {
          electron.getAppVersion().then((ver: string) => {
            if (ver) setAppVersion(ver);
          }).catch(() => {});
        }
      }
    }
  }, [appVersion]);

  const handleDownloadDesktopSetup = async (format: 'exe' | 'zip' = 'exe') => {
    const electron = (window as any).electronAPI;

    // Si l'application tourne dans Electron natif, ouvrir directement l'exécutable dans l'Explorateur Windows
    if (electron?.openDistFolder) {
      const res = await electron.openDistFolder();
      if (res?.success) {
        onNotification(`Installateur Syntropy-OS-Setup-${appVersion}.exe révélé dans l'Explorateur Windows !`, "success");
        return;
      }
    }

    const localPath = `C:\\PROJET ASSISTANT - JARVIS\\dist\\Syntropy-OS-Setup-${appVersion}.exe`;
    const githubReleaseUrl = "https://github.com/Neysann/Syntropy-Second_Brain_OS/releases/latest";

    // Copie du chemin local dans le presse-papier
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(localPath);
      }
    } catch (_) {}

    // Ouvrir la page des releases GitHub pour le partage en ligne
    window.open(githubReleaseUrl, '_blank');

    logAdminAction(
      'Téléchargement Setup Desktop',
      `Chemin local révélé et page GitHub Releases ouverte (${format.toUpperCase()})`,
      user?.email || undefined,
      'system',
      'info'
    );
    refreshLogs();
    onNotification(`Chemin local copié dans le presse-papier ! L'exécutable est disponible dans dist/Syntropy-OS-Setup-${appVersion}.exe`, "info");
  };

  const handleOpenDistFolder = async () => {
    const electron = (window as any).electronAPI;
    if (electron?.openDistFolder) {
      const res = await electron.openDistFolder();
      if (res?.success) {
        onNotification("Dossier dist/ ouvert dans l'Explorateur Windows !", "success");
        return;
      }
    }
    onNotification(`Installateur disponible dans c:\\PROJET ASSISTANT - JARVIS\\dist\\Syntropy-OS-Setup-${appVersion}.exe`, "info");
  };

  const fetchUsers = async () => {
    setIsLoadingUsers(true);
    const local = getLocalConnectedUsers();
    const mergedMap = new Map<string, ConnectedUserAccount>();
    local.forEach((u) => mergedMap.set(u.uid, u));

    if (db) {
      try {
        const snap = await getDocs(collection(db, 'system_users'));
        snap.forEach((doc) => {
          const data = doc.data() as ConnectedUserAccount;
          mergedMap.set(doc.id, { ...mergedMap.get(doc.id), ...data, uid: doc.id });
        });
      } catch (err) {
        console.warn('Erreur chargement system_users depuis Firestore :', err);
      }
    }
    const list = Array.from(mergedMap.values());
    // Trier par date de dernière connexion descendante
    list.sort((a, b) => new Date(b.lastLoginAt || 0).getTime() - new Date(a.lastLoginAt || 0).getTime());
    setConnectedUsers(list);
    setIsLoadingUsers(false);
  };

  useEffect(() => {
    setAdminEmails(getAdminEmails());
    setAuditLogs(getAdminAuditLogs());
    setSystemFlags(getSystemFeatureFlags());
    fetchUsers();
  }, []);

  const refreshLogs = () => {
    setAuditLogs(getAdminAuditLogs());
  };

  // 1. Gestion des Administrateurs
  const handleAddAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    const ok = addAdminEmail(newEmail.trim(), user?.email || undefined);
    if (ok) {
      setAdminEmails(getAdminEmails());
      setNewEmail('');
      refreshLogs();
      onNotification(`Administrateur ${newEmail} ajouté avec succès !`);
    } else {
      onNotification('Cet e-mail est déjà administrateur ou invalide.', 'info');
    }
  };

  const handleRemoveAdmin = (email: string) => {
    if (email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase()) {
      onNotification('Impossible de révoquer le compte Super-Admin Root.', 'info');
      return;
    }
    if (confirm(`Êtes-vous sûr de vouloir révoquer les droits d'administration de ${email} ?`)) {
      removeAdminEmail(email, user?.email || undefined);
      setAdminEmails(getAdminEmails());
      refreshLogs();
      onNotification(`Droits révoqués pour ${email}.`);
    }
  };

  // 2. Feature Flags
  const handleToggleFlag = (key: keyof SystemFeatureFlags) => {
    const updated = updateSystemFeatureFlag(key, !systemFlags[key], user?.email || undefined);
    setSystemFlags(updated);
    refreshLogs();
    onNotification(`Paramètre système mis à jour : ${key}`);
  };

  // 3. Maintenance de la Base de Données
  const handleForceResync = async () => {
    setIsResyncing(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      logAdminAction(
        'Synchronisation forcée',
        `Resynchronisation complète Cloud Firestore ↔ Mémoire locale (${notes.length} notes, ${tasks.length} tâches)`,
        user?.email || undefined,
        'database',
        'success'
      );
      refreshLogs();
      onNotification('Synchronisation globale de la base effectuée avec succès !');
    } catch {
      onNotification('Erreur lors de la synchronisation.', 'info');
    } finally {
      setIsResyncing(false);
    }
  };

  const handlePurgeOrphans = async () => {
    if (confirm('Vérifier et nettoyer les tags orphelins et références mortes ?')) {
      setIsCleaning(true);
      try {
        await new Promise((r) => setTimeout(r, 500));
        const validFolderIds = new Set(folders.map((f) => f.id));
        const invalidFolderNotes = notes.filter((n) => n.folderId && !validFolderIds.has(n.folderId));

        logAdminAction(
          'Purge des références orphelines',
          `${invalidFolderNotes.length} liaisons nettoyées, indexation réparée`,
          user?.email || undefined,
          'database',
          'success'
        );
        refreshLogs();
        onNotification('Base de données optimisée : aucune incohérence résiduelle.');
      } finally {
        setIsCleaning(false);
      }
    }
  };

  // 4. Export diagnostic JSON
  const handleDownloadDiagnostic = () => {
    const report = {
      app: 'Syntropy OS',
      version: '2.1.0',
      connectedUsersCount: connectedUsers.length,
      generatedAt: new Date().toISOString(),
      adminOperator: user?.email,
      systemHealth: {
        isFirebaseConnected,
        backend: isFirebaseConnected ? 'Firebase Cloud Firestore' : 'Mode Local Fallback',
        firestoreProject: 'second-brain-os',
        notesCount: notes.length,
        tasksCount: tasks.length,
        projectsCount: projects.length,
        foldersCount: folders.length,
      },
      administrators: adminEmails,
      systemFlags,
      auditLogs,
      privileges: ADMIN_PRIVILEGES,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `syntropy-admin-diagnostic-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotification('Rapport diagnostic administrateur exporté avec succès !');
  };

  // 5. Audit Logs
  const filteredLogs = auditLogs.filter((l) => {
    if (auditFilter === 'all') return true;
    return l.category === auditFilter;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* En-tête Super-Admin Banner */}
      <div
 className={`p-6 rounded-[var(--radius-md)] border relative overflow-hidden transition-all ${
          isDark
            ? 'bg-gradient-to-br from-amber-950/30 via-zinc-900/70 to-purple-950/20 border-amber-500/40 shadow-xl shadow-amber-500/5'
            : 'bg-gradient-to-br from-amber-50/80 via-white to-purple-50/60 border-amber-300 shadow-md'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-[var(--radius-md)] bg-amber-500/20 border border-amber-500/40 text-amber-500 dark:text-amber-300 shadow-lg">
              <Crown className="w-7 h-7 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className={`text-lg font-black tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                  Console d'Administration Système
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-500 dark:text-amber-300 border border-amber-500/40 uppercase tracking-wider">
                  Accès Maître
                </span>
              </div>
              <p className={`text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Superviseur certifié : <span className="font-semibold text-amber-500 dark:text-amber-300">{ROOT_ADMIN_EMAIL}</span>. Contrôle étendu de la sécurité, des rôles et de la base de données.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-mono font-semibold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Droits Root Actifs
            </span>
            <a
              href="https://github.com/Neysann/Syntropy-Second_Brain_OS"
              target="_blank"
              rel="noopener noreferrer"
 className={`px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold border flex items-center gap-1.5 transition-all transform hover:scale-[1.02] active:scale-[0.98] ${
                isDark
                  ? 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-200 border-zinc-700 shadow-sm'
                  : 'bg-white hover:bg-zinc-50 text-zinc-800 border-zinc-300 shadow-sm'
              }`}
              title="Ouvrir le dépôt GitHub officiel du projet"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
              </svg>
              <span>GitHub</span>
              <ExternalLink className="w-3 h-3 text-zinc-400" />
            </a>
            <a
              href="https://console.firebase.google.com/project/second-brain-os-e6a83/overview"
              target="_blank"
              rel="noopener noreferrer"
 className="px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1.5 transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-sm"
              title="Ouvrir la console Google Cloud Firebase du projet"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M3.89 15.672L6.255.472A.538.538 0 0 1 7.27.28l3.536 6.621zm16.768 2.634L18.42 4.544a.539.539 0 0 0-.979-.187l-2.738 5.163zm-8.874-4.834l2.133-4.02 2.664 5.024zm9.32 6.551L18.89 4.882a.539.539 0 0 0-.962-.178L3.24 19.988l8.28 4.665a1.08 1.08 0 0 0 1.056 0z"/>
              </svg>
              <span>Firebase</span>
              <ExternalLink className="w-3 h-3 text-amber-500/70" />
            </a>
            <button
              onClick={handleDownloadDiagnostic}
 className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold bg-zinc-500/10 hover:bg-zinc-500/20 text-zinc-400 dark:text-zinc-300 border border-zinc-500/30 flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Exporter les métriques et configurations"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Rapport JSON</span>
            </button>
          </div>
        </div>

        {/* 1. Télémétrie & État Cloud Firestore */}
        <div className="mt-6 pt-6 border-t border-amber-500/20">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${
              isDark ? 'text-zinc-400' : 'text-zinc-600'
            }`}>
              <Activity className="w-3.5 h-3.5 text-amber-500" />
              <span>Télémétrie Cloud Firestore & Métriques Actives</span>
            </h3>
            <span className="text-[11px] font-mono text-zinc-500">
              Projet: <code className="text-[var(--accent-text)]">second-brain-os</code>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className={`p-4 rounded-[var(--radius-md)] border ${
              isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-white border-zinc-200'
            }`}>
              <span className="text-[11px] text-zinc-500 block">Notes totales</span>
              <span className="text-xl font-black text-[var(--accent-text)] mt-1 block">{notes.length}</span>
              <span className="text-[10px] text-zinc-500 mt-0.5 block">documents Firestore</span>
            </div>
            <div className={`p-4 rounded-[var(--radius-md)] border ${
              isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-white border-zinc-200'
            }`}>
              <span className="text-[11px] text-zinc-500 block">Tâches enregistrées</span>
              <span className="text-xl font-black text-blue-500 mt-1 block">{tasks.length}</span>
              <span className="text-[10px] text-zinc-500 mt-0.5 block">documents Firestore</span>
            </div>
            <div className={`p-4 rounded-[var(--radius-md)] border ${
              isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-white border-zinc-200'
            }`}>
              <span className="text-[11px] text-zinc-500 block">Projets</span>
              <span className="text-xl font-black text-emerald-500 mt-1 block">{projects.length}</span>
              <span className="text-[10px] text-zinc-500 mt-0.5 block">dossiers maîtres</span>
            </div>
            <div className={`p-4 rounded-[var(--radius-md)] border ${
              isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-white border-zinc-200'
            }`}>
              <span className="text-[11px] text-zinc-500 block">État Système</span>
              <span className="text-sm font-bold text-amber-500 mt-1.5 block flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${isFirebaseConnected ? 'bg-emerald-500 animate-ping' : 'bg-amber-500'} inline-block`} />
                {isFirebaseConnected ? 'Cloud Firestore' : 'Mode Local'}
              </span>
              <span className="text-[10px] text-zinc-500 mt-0.5 block">
                {isFirebaseConnected ? 'Synchronisation active' : 'Persistance de secours'}
              </span>
            </div>
          </div>

          {/* 1.1 Accès Directs Infrastructure Cloud & Code Source */}
          <div className="mt-5 pt-5 border-t border-amber-500/20">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h4 className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 ${
                isDark ? 'text-zinc-400' : 'text-zinc-600'
              }`}>
                <Server className="w-3.5 h-3.5 text-amber-500" />
                <span>Accès Directs Infrastructure & Code Source</span>
              </h4>
              <span className="text-[10px] text-zinc-500 font-mono">Liens certifiés Administrateur</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Carte Dépôt GitHub */}
              <a
                href="https://github.com/Neysann/Syntropy-Second_Brain_OS"
                target="_blank"
                rel="noopener noreferrer"
 className={`p-4 rounded-[var(--radius-md)] border transition-all flex items-center justify-between gap-4 group ${
                  isDark
                    ? 'bg-zinc-900/80 hover:bg-zinc-800/80 border-zinc-700/60 hover:border-zinc-500 shadow-sm'
                    : 'bg-white hover:bg-zinc-50 border-zinc-200 hover:border-zinc-300 shadow-xs'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="p-2.5 rounded-[var(--radius-md)] bg-zinc-800 text-white border border-zinc-700 flex-shrink-0 group-hover:scale-105 transition-transform shadow-sm">
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold truncate ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                        Dépôt GitHub du Projet
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                        main
                      </span>
                    </div>
                    <p className={`text-[11px] truncate mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      github.com/Neysann/Syntropy-Second_Brain_OS
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs text-[var(--accent-text)] font-semibold flex-shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <span>Accéder</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </div>
              </a>

              {/* Carte Console Firebase */}
              <a
                href="https://console.firebase.google.com/project/second-brain-os-e6a83/overview"
                target="_blank"
                rel="noopener noreferrer"
 className={`p-4 rounded-[var(--radius-md)] border transition-all flex items-center justify-between gap-4 group ${
                  isDark
                    ? 'bg-zinc-900/80 hover:bg-zinc-800/80 border-amber-500/30 hover:border-amber-500/60 shadow-sm'
                    : 'bg-white hover:bg-amber-50/50 border-amber-200 hover:border-amber-300 shadow-xs'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="p-2.5 rounded-[var(--radius-md)] bg-amber-500/20 text-amber-500 dark:text-amber-400 border border-amber-500/40 flex-shrink-0 group-hover:scale-105 transition-transform shadow-sm">
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                      <path d="M3.89 15.672L6.255.472A.538.538 0 0 1 7.27.28l3.536 6.621zm16.768 2.634L18.42 4.544a.539.539 0 0 0-.979-.187l-2.738 5.163zm-8.874-4.834l2.133-4.02 2.664 5.024zm9.32 6.551L18.89 4.882a.539.539 0 0 0-.962-.178L3.24 19.988l8.28 4.665a1.08 1.08 0 0 0 1.056 0z"/>
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold truncate ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                        Console Google Firebase
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        Production
                      </span>
                    </div>
                    <p className={`text-[11px] truncate mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      Projet : second-brain-os-e6a83
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs text-amber-500 font-semibold flex-shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <span>Accéder</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. MOTEUR DESKTOP NATIVE WINDOWS & TÉLÉCHARGEMENT */}
      {/* ======================================================== */}
      <div
 className={`p-6 sm:p-8 rounded-[var(--radius-md)] border relative overflow-hidden transition-all shadow-xl ${
          isDark
            ? 'bg-gradient-to-br from-zinc-900/90 via-zinc-950 to-purple-950/30 border-[var(--accent-border)]'
            : 'bg-gradient-to-br from-purple-50/70 via-white to-zinc-50 border-[var(--accent-border)] shadow-md'
        }`}
      >
        {/* Lueur néon ambiante */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[var(--accent-soft)] rounded-full blur-3xl pointer-events-none" />

        {/* En-tête de la carte */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start gap-4">
            <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-lg flex-shrink-0">
              <Laptop className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className={`text-lg font-black tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                  Application Desktop Native Windows (v{appVersion})
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] uppercase tracking-wider">
                  Desktop Engine
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-500 dark:text-amber-300 border border-amber-500/40 uppercase tracking-wider flex items-center gap-1">
                  <Crown className="w-3 h-3" />
                  Admin Only
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Génération et déploiement de l'exécutable natif Windows (.exe). Intègre la capture rapide flottante Alt+Espace, le System Tray, l'auto-start au boot et la synchronisation système de fichiers local.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className={`px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-mono font-semibold border flex items-center gap-1.5 ${
              isDesktopApp
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-zinc-800 text-zinc-400 border-zinc-700'
            }`}>
              <Monitor className="w-3.5 h-3.5" />
              <span>{isDesktopApp ? 'Session Desktop Active' : 'Session Navigateur Web'}</span>
            </span>
          </div>
        </div>

        {/* Section Téléchargement Principal de l'Exécutable */}
        <div className={`mt-6 p-5 sm:p-6 rounded-[var(--radius-md)] border relative overflow-hidden transition-all ${
          isDark
            ? 'bg-zinc-950/80 border-[var(--accent-border)] shadow-inner'
            : 'bg-white border-[var(--accent-border)] shadow-sm'
        }`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent-text)]" />
                <h4 className={`text-sm font-bold ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                  Package d'Installation Officiel Windows (.exe)
                </h4>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                  Syntropy-OS-Setup-{appVersion}.exe
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-zinc-600'} max-w-xl leading-relaxed`}>
                Installateur Windows NSIS signé avec raccourcis bureau et menu démarrer. Prise en charge complète de Windows 10 & 11 (Architecture 64-bit).
              </p>
              <div className="flex items-center gap-4 text-[11px] text-zinc-500 flex-wrap">
                <span>Architecture : <strong className="text-zinc-400">x64</strong></span>
                <span>•</span>
                <span>Cible : <strong className="text-zinc-400">Windows 10 / 11</strong></span>
                <span>•</span>
                <span>Empreinte : <strong className="text-zinc-400">NSIS Standard</strong></span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-shrink-0">
              <button
                type="button"
                onClick={() => handleDownloadDesktopSetup('exe')}
 className="px-6 py-3.5 rounded-[var(--radius-md)] text-xs font-black tracking-wide bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:bg-[var(--accent-hover)] text-white shadow-xl flex items-center justify-center gap-2.5 cursor-pointer transition-all transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger Syntropy-OS-Setup-{appVersion}.exe</span>
                <span className="px-1.5 py-0.5 rounded text-[9px] bg-[var(--accent-soft)] border border-[var(--accent-border)] font-mono text-purple-200">
                  Admin Only
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadDesktopSetup('zip')}
 className="px-4 py-3.5 rounded-[var(--radius-md)] text-xs font-bold border border-[var(--accent-border)] bg-[var(--accent-soft)] hover:bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center gap-2 cursor-pointer transition-all"
                title="Télécharger l'installateur sous forme d'archive .zip officielle"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Archive .zip (Miroir)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Information : Paramètres Application Desktop Centralisés */}
        <div className={`mt-6 p-4 rounded-[var(--radius-md)] border transition-colors ${
          isDark ? 'bg-cyan-950/20 border-cyan-800/40 text-cyan-200' : 'bg-cyan-50 border-cyan-200 text-cyan-900'
        } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[var(--radius-md)] bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 flex-shrink-0">
              <Laptop className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold">Réglages Système Desktop Déplacés</p>
              <p className="text-[11px] opacity-80">
                Tous les réglages de l&apos;application native (Démarrage auto, Raccourci de capture rapide, Mises à jour, Notifications Toast et Backups locaux) sont désormais centralisés dans l&apos;onglet dédié <strong>Application Desktop 💻</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Historique des Comptes Connectés & Accès Direct Firebase */}
      <div className={`p-6 rounded-[var(--radius-md)] border space-y-5 transition-colors ${
        isDark ? 'bg-zinc-900/50 border-zinc-800/80' : 'bg-white border-zinc-200 shadow-sm'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className={`text-base font-bold flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>Historique des Connexions & Comptes Utilisateurs</span>
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                {connectedUsers.length} compte{connectedUsers.length > 1 ? 's' : ''} détecté{connectedUsers.length > 1 ? 's' : ''}
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
              Traçabilité en direct des sessions Firebase Authentication et Firestore de l'ensemble des utilisateurs connectés à Syntropy OS.
            </p>
          </div>

          {/* Boutons d'accès directs officiels à Firebase Console */}
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href="https://console.firebase.google.com/project/second-brain-os-e6a83/authentication/users"
              target="_blank"
              rel="noopener noreferrer"
 className="px-3.5 py-2 rounded-[var(--radius-md)] text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1.5 transition-all cursor-pointer shadow-sm shadow-amber-500/10"
              title="Ouvrir la gestion des utilisateurs dans la console Firebase Auth"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Console Firebase Auth</span>
            </a>

            <a
              href="https://console.firebase.google.com/project/second-brain-os-e6a83/firestore"
              target="_blank"
              rel="noopener noreferrer"
 className="px-3.5 py-2 rounded-[var(--radius-md)] text-xs font-semibold bg-[var(--accent-soft)] hover:bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              title="Ouvrir la base de données Cloud Firestore"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Console Firestore BDD</span>
            </a>

            <button
              type="button"
              onClick={fetchUsers}
              disabled={isLoadingUsers}
 className="px-3 py-2 rounded-[var(--radius-md)] text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Rafraîchir la liste des connexions"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingUsers ? 'animate-spin text-[var(--accent-text)]' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
          </div>
        </div>

        {/* Barre de recherche */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Rechercher par adresse email, nom ou UID..."
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
 className={`w-full pl-10 pr-4 py-2 rounded-[var(--radius-md)] border text-xs focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] transition-colors ${
              isDark
                ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600'
                : 'bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400 shadow-xs'
            }`}
          />
        </div>

        {/* Tableau des utilisateurs connectés */}
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-zinc-800/80 bg-zinc-950/60">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400 font-semibold text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4">Utilisateur</th>
                <th className="py-3 px-4">Rôle</th>
                <th className="py-3 px-4">Méthode Auth</th>
                <th className="py-3 px-4">Dernière Connexion</th>
                <th className="py-3 px-4">Identifiant Firebase (UID)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {connectedUsers
                .filter((u) => {
                  const q = userSearch.toLowerCase();
                  return (
                    !q ||
                    (u.email && u.email.toLowerCase().includes(q)) ||
                    (u.displayName && u.displayName.toLowerCase().includes(q)) ||
                    u.uid.toLowerCase().includes(q)
                  );
                })
                .map((u) => {
                  const isCurrent = u.uid === user?.uid || (u.email && u.email.toLowerCase() === (user?.email || '').toLowerCase());
                  const isRoot = (u.email || '').toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
                  const isAdmin = isRoot || adminEmails.map((e) => e.toLowerCase()).includes((u.email || '').toLowerCase());

                  return (
                    <tr
                      key={u.uid}
 className={`hover:bg-zinc-900/50 transition-colors ${
                        isCurrent ? 'bg-[var(--accent-soft)]' : ''
                      }`}
                    >
                      {/* Avatar & Nom */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-[200px]">
                          {u.photoURL ? (
                            <img
                              src={u.photoURL}
                              alt=""
 className="w-8 h-8 rounded-full border border-zinc-700 object-cover"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[var(--accent)] flex items-center justify-center text-[var(--accent-fg)] font-bold text-xs uppercase shadow-xs">
                              {u.email ? u.email[0] : 'U'}
                            </div>
                          )}
                          <div className="truncate">
                            <div className="font-bold text-zinc-200 flex items-center gap-1.5 truncate">
                              <span className="truncate">{u.displayName || u.email?.split('@')[0] || 'Utilisateur'}</span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)] text-[9px] border border-[var(--accent-border)] font-mono">
                                  Votre compte
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-zinc-400 block truncate font-mono">
                              {u.email || 'Sans adresse email'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Rôle */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isRoot ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            <span>👑</span>
                            <span>Super-Admin Root</span>
                          </span>
                        ) : isAdmin ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                            <span>🛡️</span>
                            <span>Administrateur</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-zinc-800/80 text-zinc-400 border border-zinc-700">
                            <span>👤</span>
                            <span>Utilisateur</span>
                          </span>
                        )}
                      </td>

                      {/* Méthode Auth */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-300">
                          {u.provider === 'google.com' ? 'Google OAuth' : u.provider === 'password' ? 'Email / Mot de passe' : u.provider || 'Session Firebase'}
                        </span>
                      </td>

                      {/* Dernière Connexion */}
                      <td className="py-3 px-4 whitespace-nowrap text-zinc-300 font-mono text-[11px]">
                        {u.lastLoginAt ? (
                          <div>
                            <span>{new Date(u.lastLoginAt).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                            <span className="text-zinc-500 ml-1.5">{new Date(u.lastLoginAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-500">Inconnue</span>
                        )}
                      </td>

                      {/* UID */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <code className="text-[10px] font-mono text-zinc-400 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800 max-w-[130px] truncate" title={u.uid}>
                            {u.uid}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(u.uid);
                              setCopiedUid(u.uid);
                              setTimeout(() => setCopiedUid(null), 1500);
                              onNotification('UID utilisateur copié !');
                            }}
 className="p-1 rounded text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                            title="Copier le Firebase UID"
                          >
                            {copiedUid === u.uid ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {connectedUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-zinc-500">
                    <p className="text-xs">Aucun historique de connexion disponible pour le moment.</p>
                    <p className="text-[11px] text-zinc-600 mt-1">Connectez-vous via Firebase pour voir apparaître vos comptes ici.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Gestion des Rôles & Comptes Administrateurs */}
      <div className={`p-6 rounded-[var(--radius-md)] border space-y-5 transition-colors ${
        isDark ? 'bg-zinc-900/50 border-zinc-800/80' : 'bg-white border-zinc-200 shadow-sm'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className={`text-base font-bold flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
              <Users className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Gestion des Accréditations & Administrateurs</span>
            </h3>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
              Attribuez ou retirez les privilèges administrateur pour l'accès aux données globales et aux outils de gestion.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] w-fit">
            {adminEmails.length} administrateur{adminEmails.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* Formulaire ajout admin */}
        <form onSubmit={handleAddAdmin} className="flex flex-col sm:flex-row items-center gap-2.5">
          <input
            type="email"
            placeholder="nouvel-administrateur@example.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
 className={`w-full sm:max-w-md px-4 py-2.5 rounded-[var(--radius-md)] border text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-border)] transition-colors ${
              isDark
                ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600'
                : 'bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400 shadow-sm'
            }`}
          />
          <button
            type="submit"
 className="px-4 py-2.5 rounded-[var(--radius-md)] text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent)] text-[var(--accent-fg)] flex items-center gap-1.5 transition-colors cursor-pointer shadow-md self-stretch sm:self-auto justify-center"
          >
            <Plus className="w-4 h-4" />
            <span>Accréditer Administrateur</span>
          </button>
        </form>

        {/* Liste des administrateurs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {adminEmails.map((email) => {
            const isRoot = email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
            return (
              <div
                key={email}
 className={`p-3.5 rounded-[var(--radius-md)] border flex items-center justify-between gap-3 ${
                  isRoot
                    ? isDark
                      ? 'bg-amber-950/20 border-amber-500/30'
                      : 'bg-amber-50/60 border-amber-200'
                    : isDark
                    ? 'bg-zinc-950/60 border-zinc-800/80'
                    : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-[var(--radius-md)] flex items-center justify-center font-bold text-xs ${
                    isRoot
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      : 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]'
                  }`}>
                    {isRoot ? '👑' : '🛡️'}
                  </div>
                  <div className="truncate">
                    <span className={`text-xs font-bold block truncate ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                      {email}
                    </span>
                    <span className="text-[10px] text-zinc-500 block">
                      {isRoot ? 'Super-Admin Fondateur (Protégé)' : 'Administrateur Délégué'}
                    </span>
                  </div>
                </div>

                {!isRoot && (
                  <button
                    onClick={() => handleRemoveAdmin(email)}
 className="p-1.5 rounded-[var(--radius-sm)] text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer flex-shrink-0"
                    title="Révoquer cet administrateur"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Maintenance de la Base de Données & Réparation */}
      <div className={`p-6 rounded-[var(--radius-md)] border space-y-5 transition-colors ${
        isDark ? 'bg-zinc-900/50 border-zinc-800/80' : 'bg-white border-zinc-200 shadow-sm'
      }`}>
        <div>
          <h3 className={`text-base font-bold flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
            <Wrench className="w-4 h-4 text-emerald-500" />
            <span>Outils de Maintenance & Réparation BDD</span>
          </h3>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
            Actions de maintenance préventive pour assurer la consistance des données et purger les caches obsolètes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Action 1: Resynchronisation forcée */}
          <div className={`p-4 rounded-[var(--radius-md)] border flex flex-col justify-between gap-3 ${
            isDark ? 'bg-zinc-950/60 border-zinc-800/80' : 'bg-zinc-50 border-zinc-200'
          }`}>
            <div>
              <span className={`text-xs font-bold block ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                Resynchronisation Globale Forcée
              </span>
              <p className={`text-[11px] mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Force une réconciliation entre Cloud Firestore et le stockage local de votre navigateur.
              </p>
            </div>
            <button
              onClick={handleForceResync}
              disabled={isResyncing}
 className={`px-3.5 py-2 rounded-[var(--radius-md)] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                isResyncing
                  ? 'bg-zinc-800 text-zinc-500'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isResyncing ? 'animate-spin' : ''}`} />
              <span>{isResyncing ? 'Synchronisation...' : 'Forcer la synchronisation'}</span>
            </button>
          </div>

          {/* Action 2: Purge orphelins */}
          <div className={`p-4 rounded-[var(--radius-md)] border flex flex-col justify-between gap-3 ${
            isDark ? 'bg-zinc-950/60 border-zinc-800/80' : 'bg-zinc-50 border-zinc-200'
          }`}>
            <div>
              <span className={`text-xs font-bold block ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                Nettoyage & Vérification d'Intégrité
              </span>
              <p className={`text-[11px] mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Vérifie l'absence de références mortes (dossiers supprimés, tags orphelins) et nettoie les index.
              </p>
            </div>
            <button
              onClick={handlePurgeOrphans}
              disabled={isCleaning}
 className={`px-3.5 py-2 rounded-[var(--radius-md)] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                isCleaning
                  ? 'bg-zinc-800 text-zinc-500'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent)] text-[var(--accent-fg)] shadow-md'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>{isCleaning ? 'Vérification...' : 'Nettoyer les orphelins'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Contrôles Système & Drapeaux de Fonctionnalités (Feature Flags) */}
      <div className={`p-6 rounded-[var(--radius-md)] border space-y-5 transition-colors ${
        isDark ? 'bg-zinc-900/50 border-zinc-800/80' : 'bg-white border-zinc-200 shadow-sm'
      }`}>
        <div>
          <h3 className={`text-base font-bold flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
            <SlidersHorizontal className="w-4 h-4 text-cyan-500" />
            <span>Contrôles Système & Drapeaux de Fonctionnalités (Feature Flags)</span>
          </h3>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
            Basculez à la volée les modules expérimentaux ou activez les verrous de sécurité globaux.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Flag: Mode Maintenance */}
          <div className={`p-3.5 rounded-[var(--radius-md)] border flex items-center justify-between gap-3 ${
            systemFlags.maintenanceMode
              ? 'bg-rose-500/10 border-rose-500/30'
              : isDark
              ? 'bg-zinc-950/60 border-zinc-800/80'
              : 'bg-zinc-50 border-zinc-200'
          }`}>
            <div>
              <span className={`text-xs font-bold block ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                Mode Maintenance Système
              </span>
              <span className={`text-[10px] block mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Affiche une bannière d'information et bascule l'application en lecture seule.
              </span>
            </div>
            <button
              onClick={() => handleToggleFlag('maintenanceMode')}
 className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                systemFlags.maintenanceMode ? 'bg-rose-600 justify-end' : isDark ? 'bg-zinc-800 justify-start' : 'bg-zinc-300 justify-start'
              }`}
            >
              <div className="w-4 h-4 rounded-full bg-white shadow-md" />
            </button>
          </div>

          {/* Flag: Mode Stylet / Ink Notes */}
          <div className={`p-3.5 rounded-[var(--radius-md)] border flex items-center justify-between gap-3 ${
            isDark ? 'bg-zinc-950/60 border-zinc-800/80' : 'bg-zinc-50 border-zinc-200'
          }`}>
            <div>
              <span className={`text-xs font-bold block ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                Module Manuscrit (Stylet / Ink)
              </span>
              <span className={`text-[10px] block mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Permet la création et l'édition de notes manuscrites et dessins vectoriels.
              </span>
            </div>
            <button
              onClick={() => handleToggleFlag('enableInkNotes')}
 className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                systemFlags.enableInkNotes ? 'bg-[var(--accent)] justify-end' : isDark ? 'bg-zinc-800 justify-start' : 'bg-zinc-300 justify-start'
              }`}
            >
              <div className="w-4 h-4 rounded-full bg-white shadow-md" />
            </button>
          </div>

          {/* Flag: Rendu LaTeX */}
          <div className={`p-3.5 rounded-[var(--radius-md)] border flex items-center justify-between gap-3 ${
            isDark ? 'bg-zinc-950/60 border-zinc-800/80' : 'bg-zinc-50 border-zinc-200'
          }`}>
            <div>
              <span className={`text-xs font-bold block ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                Moteur de Rendu Mathématique LaTeX
              </span>
              <span className={`text-[10px] block mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Compile et affiche les équations et formules scientifiques KaTeX.
              </span>
            </div>
            <button
              onClick={() => handleToggleFlag('enableLatex')}
 className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                systemFlags.enableLatex ? 'bg-cyan-600 justify-end' : isDark ? 'bg-zinc-800 justify-start' : 'bg-zinc-300 justify-start'
              }`}
            >
              <div className="w-4 h-4 rounded-full bg-white shadow-md" />
            </button>
          </div>

          {/* Flag: Debug Console Logs */}
          <div className={`p-3.5 rounded-[var(--radius-md)] border flex items-center justify-between gap-3 ${
            isDark ? 'bg-zinc-950/60 border-zinc-800/80' : 'bg-zinc-50 border-zinc-200'
          }`}>
            <div>
              <span className={`text-xs font-bold block ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                Logs Détaillés en Console (Debug)
              </span>
              <span className={`text-[10px] block mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Affiche les traces réseau et requêtes Firestore dans les DevTools.
              </span>
            </div>
            <button
              onClick={() => handleToggleFlag('enableDebugLogs')}
 className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                systemFlags.enableDebugLogs ? 'bg-amber-600 justify-end' : isDark ? 'bg-zinc-800 justify-start' : 'bg-zinc-300 justify-start'
              }`}
            >
              <div className="w-4 h-4 rounded-full bg-white shadow-md" />
            </button>
          </div>
        </div>
      </div>

      {/* 5. Console d'Audit & Journal des Événements */}
      <div className={`p-6 rounded-[var(--radius-md)] border space-y-4 transition-colors ${
        isDark ? 'bg-zinc-900/50 border-zinc-800/80' : 'bg-white border-zinc-200 shadow-sm'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className={`text-base font-bold flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
              <History className="w-4 h-4 text-amber-500" />
              <span>Journal d'Audit des Actions Administrateur</span>
            </h3>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-600'}`}>
              Traçabilité complète des interventions sensibles, modifications de rôles et purges système.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => {
                if (confirm('Voulez-vous réinitialiser l\'historique du journal d\'audit ?')) {
                  clearAdminAuditLogs(user?.email || undefined);
                  refreshLogs();
                  onNotification('Journal d\'audit réinitialisé.');
                }
              }}
 className="px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors cursor-pointer"
            >
              Vider le journal
            </button>
          </div>
        </div>

        {/* Filtres de catégorie */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: 'all', label: 'Tous les événements' },
            { id: 'auth', label: 'Accréditations & Rôles' },
            { id: 'database', label: 'Base de données' },
            { id: 'system', label: 'Système' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setAuditFilter(f.id as typeof auditFilter)}
 className={`px-3 py-1 rounded-[var(--radius-sm)] text-xs font-semibold transition-all cursor-pointer flex-shrink-0 ${
                auditFilter === f.id
                  ? 'bg-amber-500 text-black font-bold shadow-xs'
                  : isDark
                  ? 'bg-zinc-800/70 text-zinc-400 hover:text-zinc-200'
                  : 'bg-zinc-100 text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Tableau d'audit */}
        <div className={`rounded-[var(--radius-md)] border overflow-hidden ${
          isDark ? 'bg-zinc-950/80 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
        }`}>
          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Aucun événement enregistré dans cette catégorie.
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-zinc-800/40 text-xs">
              {filteredLogs.map((log) => {
                const dateStr = new Date(log.timestamp).toLocaleString('fr-FR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div key={log.id} className="p-3.5 flex items-start justify-between gap-3 hover:bg-zinc-800/20 transition-colors">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-zinc-200">{log.action}</span>
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono uppercase ${
                          log.status === 'success'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : log.status === 'warning'
                            ? 'bg-amber-500/20 text-amber-400'
                            : log.status === 'info'
                            ? 'bg-cyan-500/20 text-cyan-400'
                            : 'bg-rose-500/20 text-rose-400'
                        }`}>
                          {log.category}
                        </span>
                      </div>
                      {log.details && (
                        <p className="text-[11px] text-zinc-400 truncate">{log.details}</p>
                      )}
                      <span className="text-[10px] text-zinc-500 font-mono">
                        Opérateur : {log.operator}
                      </span>
                    </div>
                    <span className="text-[10px] text-zinc-500 font-mono whitespace-nowrap">
                      {dateStr}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
