'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShoppingCart,
} from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { AREAS_TALLER } from '@/data/mockData';
import { AreaTaller, NivelAlertaInsumo } from '@/types';

export default function SupplyAlertsView() {
  const {
    usuarioActual,
    insumos,
    alertasInsumos,
    areaOperarioDemo,
    reportarAlertaInsumo,
    marcarAlertaComprada,
    calcularReposicionInsumo,
  } = useKotoduo();

  const [insumoId, setInsumoId] = useState(insumos[0]?.id ?? 'INS-01');
  const [nivel, setNivel] = useState<NivelAlertaInsumo>('CRITICO');
  const [areaReporta] = useState<AreaTaller>(
    usuarioActual?.id_area ?? areaOperarioDemo
  );

  const isAdmin = usuarioActual?.rol === 'ADMIN';

  const handleReportar = (e: React.FormEvent) => {
    e.preventDefault();
    reportarAlertaInsumo({
      insumoId,
      nivel,
      areaReporta: AREAS_TALLER.some((a) => a.id === areaReporta)
        ? areaReporta
        : 'SUBLIMACION',
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Alertas de Insumos</h1>
        <p className="text-sm text-slate-500">
          Reporta bajo stock y calcula automáticamente la reposición según órdenes activas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Short 3-step form */}
        <form
          onSubmit={handleReportar}
          className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit"
        >
          <h2 className="font-bold text-base text-[#0F172A]">Reportar Bajo Stock</h2>

          <div>
            <label
              htmlFor="insumo-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              1. Insumo
            </label>
            <select
              id="insumo-select"
              value={insumoId}
              onChange={(e) => setInsumoId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none"
            >
              {insumos.map((ins) => (
                <option key={ins.id} value={ins.id}>
                  {ins.nombre} ({ins.stockActual} {ins.unidad})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              2. Nivel
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNivel('BAJO')}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  nivel === 'BAJO'
                    ? 'bg-[#C2410C] text-white border-[#C2410C]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                Bajo
              </button>
              <button
                type="button"
                onClick={() => setNivel('CRITICO')}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  nivel === 'CRITICO'
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                Crítico
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-white font-semibold text-sm transition-colors"
          >
            3. Reportar Alerta
          </button>
        </form>

        {/* Right: Clean Alert Cards */}
        <section className="lg:col-span-8 space-y-3">
          {alertasInsumos.map((alerta) => {
            const insumo = insumos.find((i) => i.id === alerta.insumoId);
            const calculo = insumo ? calcularReposicionInsumo(insumo) : null;
            const yaComprada = alerta.estado === 'COMPRADA';

            return (
              <article
                key={alerta.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-[#0F172A]">
                        {alerta.insumoNombre}
                      </h3>
                      {yaComprada ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#059669] text-xs font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Comprada
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                            alerta.nivel === 'CRITICO'
                              ? 'bg-red-50 text-[#DC2626]'
                              : 'bg-orange-50 text-[#C2410C]'
                          }`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {alerta.nivel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Reportado en {alerta.areaReporta} por {alerta.reportadaPor}
                    </p>
                  </div>

                  {!yaComprada && isAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        marcarAlertaComprada(
                          alerta.id,
                          calculo?.reposicionMinimaSugerida &&
                            calculo.reposicionMinimaSugerida > 0
                            ? calculo.reposicionMinimaSugerida
                            : insumo?.loteMinimo ?? 100
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Marcar como Comprada
                    </button>
                  )}
                </div>

                {/* One-line calculation summary */}
                {calculo && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      Stock actual:{' '}
                      <strong className="font-mono text-[#0F172A]">
                        {calculo.stockActual} {alerta.unidad}
                      </strong>
                    </span>
                    <span className="text-slate-300">·</span>
                    <span>
                      Demanda órdenes activas:{' '}
                      <strong className="font-mono text-[#0F172A]">
                        {calculo.demandaColaActiva} {alerta.unidad}
                      </strong>
                    </span>
                    <span className="text-slate-300">→</span>
                    <span>
                      Reposición sugerida:{' '}
                      <strong className="font-mono text-[#1E3A8A]">
                        {calculo.reposicionMinimaSugerida} {alerta.unidad}
                      </strong>
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </div>
  );
}
