import type { Metadata, Viewport } from 'next';
import './globals.css';
import { KotoduoProvider } from '@/context/KotoduoContext';

export const metadata: Metadata = {
  title: 'KOTODUO · Sistema PWA Gestión Operativa Taller',
  description:
    'Prototipo funcional PWA de gestión operativa para taller textil y gráfico KOTODUO (kotoduo.cl).',
  manifest: '/manifest.json',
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
