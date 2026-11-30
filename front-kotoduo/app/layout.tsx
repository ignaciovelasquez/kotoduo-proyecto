import type { Metadata, Viewport } from 'next';
import './globals.css';
import { KotoduoProvider } from '@/context/KotoduoContext';

export const metadata: Metadata = {
  title: 'KOTODUO · Sistema PWA Gestión Operativa Taller',
  description:
    'Sistema web PWA de gestión operativa para taller textil y gráfico KOTODUO (kotoduo.cl).',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'KOTODUO PWA',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/icon-192.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0F172A',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="font-sans bg-[#F1F5F9] text-[#0F172A] min-h-screen">
        <KotoduoProvider>{children}</KotoduoProvider>
      </body>
    </html>
  );
}
