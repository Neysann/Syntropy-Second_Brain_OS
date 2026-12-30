'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Wallet, ChevronRight } from 'lucide-react';
import { useDailyLife } from '@/context/DailyLifeContext';
import { WidgetSize } from '@/types/dashboard';
import { BudgetCategory } from '@/types/dailyLife';

const CATEGORY_COLORS: Record<BudgetCategory, { label: string; hex: string }> = {
  logement: { label: 'Logement', hex: '#3b82f6' },
  alimentation: { label: 'Courses', hex: '#10b981' },
  transport: { label: 'Transport', hex: '#f59e0b' },
  loisirs: { label: 'Loisirs', hex: '#f43f5e' },
  abonnements: { label: 'Abonnements', hex: '#6366f1' },
  sante: { label: 'Santé', hex: '#14b8a6' },
  epargne: { label: 'Épargne', hex: '#a855f7' },
  autre: { label: 'Divers', hex: '#71717a' },
};

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(val);

interface BudgetMiniWidgetProps {
  size?: WidgetSize;
}

export const BudgetMiniWidget: React.FC<BudgetMiniWidgetProps> = ({ size = 'small' }) => {
  const { budgetStats } = useDailyLife();

  const donutSlices = useMemo(() => {
    const total = budgetStats.totalExpenses;
    const radius = size === 'small' ? 18 : 30;
    const circumference = 2 * Math.PI * radius;
    if (total <= 0) return [];

    const categories = Object.keys(CATEGORY_COLORS) as BudgetCategory[];
    let accumulatedOffset = 0;

    return categories
      .map((cat) => {
        const amount = budgetStats.categoryBreakdown[cat] || 0;
        const percent = (amount / total) * 100;
        const strokeLength = (percent / 100) * circumference;
        const slice = {
          category: cat,
          amount,
          color: CATEGORY_COLORS[cat].hex,
          strokeDasharray: `${strokeLength} ${circumference - strokeLength}`,
          strokeDashoffset: -accumulatedOffset,
        };
        accumulatedOffset += strokeLength;
        return slice;
      })
      .filter((s) => s.amount > 0);
  }, [budgetStats.categoryBreakdown, budgetStats.totalExpenses, size]);

  const topCategories = useMemo(() => {
    const categories = Object.keys(CATEGORY_COLORS) as BudgetCategory[];
    return categories
      .map((cat) => ({
        category: cat,
        amount: budgetStats.categoryBreakdown[cat] || 0,
        ...CATEGORY_COLORS[cat],
      }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);
  }, [budgetStats.categoryBreakdown]);

  const statusTone =
    budgetStats.percentUsed > 100
      ? 'text-[var(--color-status-danger)]'
      : budgetStats.percentUsed > 80
      ? 'text-[var(--color-status-warning)]'
      : 'text-[var(--accent-text)]';

  if (size === 'medium' || size === 'large' || size === 'full') {
    return (
      <div className="flex flex-col h-full justify-between p-4 select-none gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <Wallet className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Budget</span>
          </span>
          <div className="flex items-center gap-2">
            <span className={`font-mono text-[10px] font-semibold tabular-nums ${statusTone}`}>
              {budgetStats.percentUsed}% utilisé
            </span>
            <Link
              href="/budget"
              aria-label="Ouvrir le budget"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3 items-center my-auto">
          <div className="col-span-5 flex items-center justify-center">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="30" stroke="var(--bg-subtle)" strokeWidth="8" fill="none" />
                {donutSlices.length > 0 ? (
                  donutSlices.map((slice) => (
                    <circle
                      key={slice.category}
                      cx="40"
                      cy="40"
                      r="30"
                      fill="none"
                      stroke={slice.color}
                      strokeWidth="8"
                      strokeDasharray={slice.strokeDasharray}
                      strokeDashoffset={slice.strokeDashoffset}
                      strokeLinecap="round"
                    />
                  ))
                ) : (
                  <circle cx="40" cy="40" r="30" fill="none" stroke="var(--accent)" strokeWidth="8" strokeDasharray="6 6" opacity="0.25" />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[11px] font-bold font-mono tabular-nums text-[var(--text-primary)]">
                  {formatCurrency(budgetStats.totalExpenses)}
                </span>
              </div>
            </div>
          </div>

          <div className="col-span-7 space-y-2 min-w-0">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] block">
                Solde net
              </span>
              <div
                className={`text-xl font-bold font-mono tracking-tight tabular-nums leading-tight ${
                  budgetStats.balance >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--color-status-danger)]'
                }`}
              >
                {formatCurrency(budgetStats.balance)}
              </div>
            </div>

            <div className="space-y-1">
              {topCategories.length > 0 ? (
                topCategories.map((cat) => (
                  <div key={cat.category} className="flex items-center justify-between text-[11px] gap-2">
                    <span className="flex items-center gap-1.5 min-w-0 text-[var(--text-secondary)]">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.hex }} />
                      <span className="truncate">{cat.label}</span>
                    </span>
                    <span className="font-mono text-[10px] font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                      {formatCurrency(cat.amount)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-[11px] text-[var(--text-muted)]">Aucune dépense ce mois-ci</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
          <span>Plafond {formatCurrency(budgetStats.budgetGoal)}</span>
          <Link href="/budget" className="text-[var(--accent-text)] font-medium hover:underline">
            Détails
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full justify-between p-4 select-none">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
          <Wallet className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Budget</span>
        </span>
        <span className={`font-mono text-[10px] font-semibold tabular-nums ${statusTone}`}>
          {budgetStats.percentUsed}%
        </span>
      </div>

      <div className="my-auto">
        <div
          className={`text-2xl sm:text-3xl font-bold font-mono tracking-tight tabular-nums leading-none truncate ${
            budgetStats.balance >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--color-status-danger)]'
          }`}
        >
          {formatCurrency(budgetStats.balance)}
        </div>
        <p className="text-[11px] text-[var(--text-muted)] font-mono mt-1.5 tabular-nums truncate">
          Sorties {formatCurrency(budgetStats.totalExpenses)}
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, budgetStats.percentUsed)}%`,
              backgroundColor:
                budgetStats.percentUsed > 100
                  ? 'var(--color-status-danger)'
                  : budgetStats.percentUsed > 80
                  ? 'var(--color-status-warning)'
                  : 'var(--accent)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
          <span>Obj. {formatCurrency(budgetStats.budgetGoal)}</span>
          <Link href="/budget" className="text-[var(--accent-text)] font-medium hover:underline">
            Gérer
          </Link>
        </div>
      </div>
    </div>
  );
};

export default BudgetMiniWidget;
