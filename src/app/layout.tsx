import type { Metadata } from 'next';
import { Poppins, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import 'katex/dist/katex.min.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import { DataProvider } from '@/context/DataContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { DailyLifeProvider } from '@/context/DailyLifeContext';
import { ReadingProvider } from '@/context/ReadingContext';
import AppShell from '@/components/layout/AppShell';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Syntropy — Système de Productivité & Connaissances',
  description:
    "Syntropy : Système d'organisation personnelle et de second cerveau avec Kanban, Notes, Calendrier et Habitudes.",
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`dark ${poppins.variable} ${ibmPlexMono.variable}`}
      data-color-mode="dark"
      data-theme="dark"
      data-accent="indigo"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var s = localStorage.getItem('syntropy_app_settings');
                var map = {
                  indigo: 'indigo', blue: 'blue', emerald: 'emerald',
                  rose: 'rose', red: 'rose', amber: 'amber',
                  mono: 'mono', monochrome: 'mono',
                  purple: 'indigo', aether: 'indigo', cyan: 'blue',
                  mix: 'indigo', cyberpunk: 'indigo'
                };
                if (s) {
                  var p = JSON.parse(s);
                  var acc = map[p.accentColor] || 'indigo';
                  document.documentElement.setAttribute('data-accent', acc);
                  var isLight = p.theme === 'light' || (p.theme === 'auto' && window.matchMedia('(prefers-color-scheme: light)').matches);
                  if (isLight) {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.classList.add('light');
                    document.documentElement.setAttribute('data-color-mode', 'light');
                    document.documentElement.setAttribute('data-theme', 'light');
                  }
                  if (p.typography) {
                    document.documentElement.setAttribute('data-font', p.typography);
                  }
                  if (p.density) {
                    document.documentElement.setAttribute('data-density', p.density);
                  }
                  if (p.reducedMotion) {
                    document.documentElement.setAttribute('data-reduced-motion', 'true');
                  }
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className="min-h-screen antialiased font-sans" data-accent="indigo">
        <AuthProvider>
          <SettingsProvider>
            <ThemeProvider>
              <DataProvider>
                <DailyLifeProvider>
                  <ReadingProvider>
                    <AppShell>{children}</AppShell>
                  </ReadingProvider>
                </DailyLifeProvider>
              </DataProvider>
            </ThemeProvider>
          </SettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
