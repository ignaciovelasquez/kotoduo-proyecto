'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import Navbar from '@/components/Navbar';
import LoginView from '@/components/LoginView';
import DashboardView from '@/components/DashboardView';
import CreateOrderView from '@/components/CreateOrderView';
import QualityGateView from '@/components/QualityGateView';
import OperatorPwaView from '@/components/OperatorPwaView';
import SupplyAlertsView from '@/components/SupplyAlertsView';

export default function HomePage() {
  const { hydrated, usuarioActual, vistaActiva, toasts, dismissToast } = useKotoduo();

  // Prevent SSR/client hydration mismatch while reading localStorage
  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-[#1E3A8A] border-t-[#C2410C] rounded-full animate-spin mx-auto" />
          <p className="font-mono text-xs tracking-wider text-slate-300">
            CARGANDO KOTODUO PWA...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {!usuarioActual ? (
        <LoginView />
      ) : (
        <div className="min-h-screen flex flex-col bg-[#F1F5F9]">
          <Navbar />
          <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-6">
            {vistaActiva === 'DASHBOARD' && <DashboardView />}
            {vistaActiva === 'CREAR_ORDEN' && <CreateOrderView />}
            {vistaActiva === 'QUALITY_GATE' && <QualityGateView />}
            {vistaActiva === 'OPERARIO_PWA' && <OperatorPwaView />}
            {vistaActiva === 'INSUMOS' && <SupplyAlertsView />}
          </main>
        </div>
      )}

      {/* Global Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)]"
        >
          {toasts.map((t) => {
            const style =
              t.tipo === 'success'
                ? 'bg-[#059669] border-emerald-300 text-white'
                : t.tipo === 'error'
                ? 'bg-[#DC2626] border-red-300 text-white'
                : t.tipo === 'warning'
                ? 'bg-[#C2410C] border-orange-300 text-white'
                : 'bg-[#0F172A] border-slate-600 text-white';

            const Icon =
              t.tipo === 'success'
                ? CheckCircle2
                : t.tipo === 'error'
                ? XCircle
                : t.tipo === 'warning'
                ? AlertCircle
                : Info;

            return (
              <div
                key={t.id}
                className={`rounded-xl border-2 px-4 py-3 shadow-xl flex items-start gap-2.5 ${style}`}
              >
                <Icon className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-extrabold">{t.titulo}</p>
                  <p className="text-xs opacity-95 leading-snug mt-0.5">{t.mensaje}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="opacity-80 hover:opacity-100"
                  aria-label="Cerrar notificación"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
