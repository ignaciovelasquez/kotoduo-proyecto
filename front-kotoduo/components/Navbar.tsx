'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ClipboardPlus,
  Factory,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageOpen,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { USUARIOS_DEMO } from '@/data/mockData';
import { VistaActiva } from '@/types';

interface NavItem {
  vista: VistaActiva;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export default function Navbar() {
  const {
    usuarioActual,
    vistaActiva,
    setVistaActiva,
    ordenes,
    alertasInsumos,
    loginRapido,
    logout,
    resetDemo,
  } = useKotoduo();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!usuarioActual) return null;

  const pendientesCalidad = ordenes.filter(
    (o) => o.estadoAprobacion === 'PENDIENTE'
  ).length;
  const alertasActivas = alertasInsumos.filter(
    (a) => a.estado === 'ACTIVA'
  ).length;

  const navItems: NavItem[] = [];

  if (usuarioActual.rol === 'ADMIN') {
    navItems.push(
      { vista: 'DASHBOARD', label: 'Tablero', icon: LayoutDashboard },
      { vista: 'CREAR_ORDEN', label: 'Nueva Orden', icon: ClipboardPlus },
      {
        vista: 'QUALITY_GATE',
        label: 'Calidad',
        icon: ShieldCheck,
        badge: pendientesCalidad,
      },
      { vista: 'OPERARIO_PWA', label: 'Taller PWA', icon: Smartphone },
      {
        vista: 'INSUMOS',
        label: 'Insumos',
        icon: PackageOpen,
        badge: alertasActivas,
      }
    );
  } else if (usuarioActual.rol === 'VENDEDOR') {
    navItems.push(
      { vista: 'DASHBOARD', label: 'Tablero', icon: LayoutDashboard },
      { vista: 'CREAR_ORDEN', label: 'Nueva Orden', icon: ClipboardPlus },
      {
        vista: 'INSUMOS',
        label: 'Insumos',
        icon: PackageOpen,
        badge: alertasActivas,
      }
    );
  } else {
    navItems.push(
      { vista: 'OPERARIO_PWA', label: 'Taller PWA', icon: Smartphone },
      {
        vista: 'INSUMOS',
        label: 'Insumos',
        icon: AlertTriangle,
        badge: alertasActivas,
      }
    );
  }

  const handleNavClick = (vista: VistaActiva) => {
    setVistaActiva(vista);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0F172A] text-white border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-14 gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#1E3A8A] flex items-center justify-center">
              <Factory className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold tracking-wide text-base text-white">
              KOTODUO
            </span>
          </div>

          {/* Center Tabs (Desktop) */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Navegación principal">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = vistaActiva === item.vista;
              return (
                <button
                  key={item.vista}
                  type="button"
                  onClick={() => handleNavClick(item.vista)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-[#C2410C] text-white tabular-nums leading-none">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Cambiar rol demo"
              value={usuarioActual.id}
              onChange={(e) => {
                const found = USUARIOS_DEMO.find((u) => u.id === e.target.value);
                if (found) loginRapido(found);
              }}
              className="hidden md:block bg-slate-800 text-xs font-medium text-slate-100 rounded-lg px-2.5 py-1.5 border border-slate-700 focus:outline-none cursor-pointer max-w-[175px]"
            >
              {USUARIOS_DEMO.map((u) => (
                <option key={u.id} value={u.id} className="bg-[#0F172A] text-white">
                  {u.rol}: {u.nombre.split(' ')[0]}
                  {u.id_area ? ` (${u.id_area})` : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#C2410C] hover:bg-orange-700 text-white text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Resetear Demo</span>
              <span className="sm:hidden">Reset</span>
            </button>

            <button
              type="button"
              onClick={logout}
              title="Salir"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:text-white"
              aria-label="Menú"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-3 border-t border-slate-800 space-y-2">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = vistaActiva === item.vista;
                return (
                  <button
                    key={item.vista}
                    type="button"
                    onClick={() => handleNavClick(item.vista)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium ${
                      active ? 'bg-[#1E3A8A] text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[#C2410C] text-white">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
              <select
                aria-label="Cambiar perfil demo"
                value={usuarioActual.id}
                onChange={(e) => {
                  const found = USUARIOS_DEMO.find((u) => u.id === e.target.value);
                  if (found) {
                    loginRapido(found);
                    setMobileMenuOpen(false);
                  }
                }}
                className="flex-1 bg-slate-800 text-xs text-white px-2.5 py-2 rounded-lg border border-slate-700"
              >
                {USUARIOS_DEMO.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.rol}: {u.nombre}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={logout}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-red-700 text-white text-xs font-medium"
              >
                Salir
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
