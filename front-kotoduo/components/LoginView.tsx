'use client';

import React, { useEffect, useState } from 'react';
import { AlertOctagon, Factory, Lock, ShieldAlert } from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginView() {
  const { login } = useKotoduo();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bloqueoSegundos, setBloqueoSegundos] = useState(0);

  useEffect(() => {
    if (bloqueoSegundos <= 0) return;
    const timer = setInterval(() => {
      setBloqueoSegundos((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [bloqueoSegundos]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (bloqueoSegundos > 0) return;

    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg('Ingrese un correo electrónico válido.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setEnviando(true);
    const res = await login(email, password);
    setEnviando(false);

    if (!res.ok) {
      if (res.status === 429) {
        setBloqueoSegundos(res.retryAfter || 60);
      }
      setErrorMsg(res.mensaje);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 sm:p-8 space-y-6 border border-slate-200">
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="w-12 h-12 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center mx-auto mb-3">
            <Factory className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A]">KOTODUO Taller</h1>
          <p className="text-sm text-slate-500">
            kotoduo.cl · Sistema Operativo PWA
          </p>
        </div>

        {/* HTTP 429 Rate Limit Banner */}
        {bloqueoSegundos > 0 && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-[#DC2626] text-xs text-red-950 space-y-1"
          >
            <p className="font-bold text-[#DC2626] flex items-center gap-1.5 text-sm">
              <AlertOctagon className="w-4 h-4 shrink-0" />
              HTTP 429 · Acceso bloqueado temporalmente
            </p>
            <p>
              Se superó el límite de 5 intentos fallidos por minuto. Podrás volver a
              intentar en{' '}
              <strong className="font-mono">{bloqueoSegundos}s</strong>.
            </p>
          </div>
        )}

        {/* Validation / Auth Error */}
        {errorMsg && bloqueoSegundos === 0 && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#DC2626] flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Correo corporativo
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              disabled={enviando || bloqueoSegundos > 0}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@kotoduo.test"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Contraseña (mín. 8 caracteres)
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              disabled={enviando || bloqueoSegundos > 0}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={enviando || bloqueoSegundos > 0}
            className="w-full min-h-[48px] py-3 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] disabled:bg-slate-300 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2"
          >
            {bloqueoSegundos > 0 ? (
              <>
                <Lock className="w-4 h-4" />
                Bloqueado ({bloqueoSegundos}s)
              </>
            ) : enviando ? (
              'Verificando...'
            ) : (
              'Ingresar al Sistema'
            )}
          </button>
        </form>

        {/* Non-secret local seed accounts reference */}
        <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
          <p className="font-semibold text-slate-600">
            Cuentas semilla locales (ver README para clave de entorno):
          </p>
          <div className="grid grid-cols-1 gap-0.5 font-mono">
            <button
              type="button"
              onClick={() => setEmail('admin@kotoduo.test')}
              className="text-left hover:text-[#1E3A8A] truncate"
            >
              ADMIN · admin@kotoduo.test
            </button>
            <button
              type="button"
              onClick={() => setEmail('vendedor@kotoduo.test')}
              className="text-left hover:text-[#1E3A8A] truncate"
            >
              VENDEDOR · vendedor@kotoduo.test
            </button>
            <button
              type="button"
              onClick={() => setEmail('operario.corte@kotoduo.test')}
              className="text-left hover:text-[#1E3A8A] truncate"
            >
              OPERARIO (CORTE) · operario.corte@kotoduo.test
            </button>
            <button
              type="button"
              onClick={() => setEmail('operario.sublimacion@kotoduo.test')}
              className="text-left hover:text-[#1E3A8A] truncate"
            >
              OPERARIO (SUBLIMACIÓN) · operario.sublimacion@kotoduo.test
            </button>
            <button
              type="button"
              onClick={() => setEmail('operario.bordado@kotoduo.test')}
              className="text-left hover:text-[#1E3A8A] truncate"
            >
              OPERARIO (BORDADO) · operario.bordado@kotoduo.test
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
