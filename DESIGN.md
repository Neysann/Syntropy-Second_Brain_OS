---
name: Syntropy Professional
source: https://github.com/bergside/awesome-design-skills/tree/main/skills/professional
defaultMode: dark
colors:
  accent-default: "#726EFF"
  accent-blue: "#2563EB"
  accent-emerald: "#10B981"
  accent-rose: "#E11D48"
  accent-amber: "#D97706"
  accent-mono-dark: "#F4F5F8"
  accent-mono-light: "#111827"
  success: "#16A34A"
  warning: "#D97706"
  danger: "#DC2626"
  dark-canvas: "#0B0C10"
  dark-surface: "#12141A"
  dark-elevated: "#1A1D26"
  dark-border: "#262A36"
  dark-text: "#F4F5F8"
  light-canvas: "#F7F8FA"
  light-surface: "#FFFFFF"
  light-elevated: "#F1F3F7"
  light-border: "#E2E5EC"
  light-text: "#111827"
typography:
  sans: "Poppins"
  mono: "IBM Plex Mono"
  h1:
    fontFamily: "Poppins"
    fontSize: "2rem"
    fontWeight: 700
  body-md:
    fontFamily: "Poppins"
    fontSize: "0.875rem"
    fontWeight: 400
  label-caps:
    fontFamily: "IBM Plex Mono"
    fontSize: "0.75rem"
    fontWeight: 500
    textTransform: "uppercase"
    letterSpacing: "0.06em"
rounded:
  sm: "4px"
  md: "8px"
spacing:
  scale: "4 / 8 / 12 / 16 / 24 / 32"
accessibility: "WCAG 2.2 AA, keyboard-first interactions, visible focus states"
---

# Syntropy OS — Design System `Professional`

Système visuel unique de **Syntropy OS**, dérivé du skill **`professional`** de `bergside/awesome-design-skills` et adapté :

1. **Mode Sombre par défaut**, **mode Clair** complet et équilibré.
2. **Aucun jaune primaire imposé** : système d'accents sémantique sélectionnable par l'utilisateur avec **Indigo `#726EFF`** par défaut.
3. **Polices auto-hébergées** via `next/font/google` (`Poppins` + `IBM Plex Mono`) — 100 % fonctionnel hors-ligne dans l'application Windows Electron.
4. **Géométrie nette** : coins `4px` (`--radius-sm`) et `8px` (`--radius-md`), bordures fines (hairline), zéro halo néon, zéro orbe flou, zéro Liquid Glass.

## Règles : Do
- Utiliser les tokens sémantiques (`--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--border-default`, `--text-primary`, `--accent`, `--accent-fg`).
- Garantir un contraste WCAG 2.2 AA (toujours associer `--accent-fg` sur un fond `--accent`).
- Garder des états explicites : default, hover, focus-visible, active, disabled, loading, error.
- Utiliser `IBM Plex Mono` (`.label-caps`) pour les sur-titres, compteurs, badges, raccourcis clavier et métadonnées techniques.
- Respecter l'échelle d'espacement `4 / 8 / 12 / 16 / 24 / 32px`.

## Règles : Don't
- Ne jamais utiliser de couleurs `purple-*` / `indigo-*` remappées par CSS global.
- Ne jamais réintroduire de `backdrop-blur` lourd, d'orbes colorées, de `window.prompt()` ou de boutons factices.
- Ne jamais mélanger des `rounded-3xl` ou des styles hétérogènes avec la géométrie `4px / 8px`.
- Préserver les classes `.syntropy-docs-prose`, `.syntropy-paper-*` et `@media print` pour l'éditeur de notes A4.
