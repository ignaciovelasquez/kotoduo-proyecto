'use client';

import React, { useState } from 'react';
import {
  Briefcase,
  Factory,
  Lock,
  ShieldCheck,
  Unlock,
  Wrench,
} from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { USUARIOS_DEMO } from '@/data/mockData';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginView() {
  const {
    loginRapido,
    loginConCredenciales,
    intentosFallidosLogin,
    loginBloqueado,
    desbloquearLoginDemo,
  } = useKotoduo();

  const [email, setEmail] = useState('rene@kotoduo.cl');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const adminUser = USUARIOS_DEMO[0]; // René Morales
  const vendedorUser = USUARIOS_DEMO[2]; // Camila Rojas
  const operarioSublimacion = USUARIOS_DEMO[3]; // Matías Silva (Sublimación)
  const operarioCorte = USUARIOS_DEMO[4]; // Diego Fuentes (Corte)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (loginBloqueado) {
      setErrorMsg('Acceso bloqueado por 5 intentos fallidos.');
      return;
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg('Ingrese un correo electrónico válido.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    const res = loginConCredenciales(email, password);
    if (!res.ok) {
      setErrorMsg(res.mensaje);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="w-11 h-11 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center mx-auto mb-3">
            <Factory className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A]">KOTODUO Taller</h1>
          <p className="text-sm text-slate-500">kotoduo.cl · Gestión Operativa PWA</p>
        </div>

        {/* 1-Click Quick Demo Selector */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Acceso Rápido Demo (1 clic)
          </p>

          <button
            type="button"
            onClick={() => loginRapido(adminUser)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 hover:border-[#1E3A8A] hover:bg-slate-50 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#1E3A8A]" />
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Administrador (René Morales)
                </p>
                <p className="text-xs text-slate-500">Tablero, Quality Gate y Compras</p>
              </div>
            </div>
            <span className="text-xs font-semibold text-[#1E3A8A]">Entrar →</span>
          </button>

          <button
            type="button"
            onClick={() => loginRapido(vendedorUser)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 hover:border-[#C2410C] hover:bg-slate-50 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <Briefcase className="w-5 h-5 text-[#C2410C]" />
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Vendedor (Camila Rojas)
                </p>
                <p className="text-xs text-slate-500">Crear órdenes y subir artes</p>
              </div>
            </div>
            <span className="text-xs font-semibold text-[#C2410C]">Entrar →</span>
          </button>

          <div className="rounded-xl border border-slate-200 p-3 space-y-2">
            <div className="flex items-center gap-3">
              <Wrench className="w-5 h-5 text-[#059669] shrink-0" />
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Operario Taller (PWA Móvil)
                </p>
                <p className="text-xs text-slate-500">Elegir estación de entrada:</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => loginRapido(operarioSublimacion)}
                className="py-2 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#059669] text-xs font-semibold transition-colors"
              >
                Sublimación →
              </button>
              <button
                type="button"
                onClick={() => loginRapido(operarioCorte)}
                className="py-2 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#059669] text-xs font-semibold transition-colors"
              >
                Corte →
              </button>
            </div>
          </div>
        </div>

        {/* Simple Divider */}
        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-slate-200" />
          <span className="shrink mx-3 text-xs text-slate-400">o ingresar con clave</span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        {/* Security Lockout Banner */}
        {loginBloqueado && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-[#DC2626] text-xs text-red-900 space-y-2"
          >
            <p className="font-bold text-[#DC2626] flex items-center gap-1.5">
              <Lock className="w-4 h-4" />
              Acceso bloqueado (5 intentos fallidos)
            </p>
            <button
              type="button"
              onClick={() => {
                desbloquearLoginDemo();
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-semibold"
            >
              <Unlock className="w-3.5 h-3.5" />
              Desbloquear
            </button>
          </div>
        )}

        {errorMsg && !loginBloqueado && (
          <p
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#DC2626]"
          >
            {errorMsg}
          </p>
        )}

        {/* Email + Password Form */}
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Correo electrónico
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              disabled={loginBloqueado}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="rene@kotoduo.cl"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="login-password" className="font-medium text-slate-700">
                Contraseña (mín. 8 caracteres)
              </label>
              {intentosFallidosLogin > 0 && (
                <span className="text-[#DC2626] font-medium">
                  Intentos: {intentosFallidosLogin}/5
                </span>
              )}
            </div>
            <input
              id="login-password"
              type="password"
              value={password}
              disabled={loginBloqueado}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={loginBloqueado}
            className="w-full py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] disabled:bg-slate-300 text-white font-semibold text-sm transition-colors"
          >
            Ingresar
          </button>

          <p className="text-[11px] text-center text-slate-400">
            Prueba manual: <span className="font-mono">rene@kotoduo.cl</span> /{' '}
            <span className="font-mono">kotoduo2026</span>
          </p>
        </form>
      </div>
    </div>
  );
}
