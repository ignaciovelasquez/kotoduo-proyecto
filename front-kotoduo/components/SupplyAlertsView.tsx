'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShoppingCart } from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { AREAS_TALLER } from '@/data/mockData';
import { AreaTaller, NivelAlertaInsumo } from '@/types';

export default function SupplyAlertsView() {
  const {
    usuarioActual,
    insumos,
    alertasInsumos,
    reportarAlertaInsumo,
    marcarAlertaComprada,
  } = useKotoduo();

  const [insumoId, setInsumoId] = useState('');
  const [nivel, setNivel] = useState<NivelAlertaInsumo>('CRITICO');
  const [area, setArea] = useState<AreaTaller>('SUBLIMACION');
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);

  const isAdmin = usuarioActual?.rol === 'ADMIN';
  const isOperario = usuarioActual?.rol === 'OPERARIO';

  useEffect(() => {
    if (insumos.length > 0 && !insumoId) {
      setInsumoId(insumos[0].id);
    }
  }, [insumos, insumoId]);

  const handleReportar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!insumoId || enviando) return;
    setEnviando(true);
    const res = await reportarAlertaInsumo({
      insumo: insumoId,
      nivel,
      nota: nota.trim() || undefined,
      area: isOperario ? undefined : area,
    });
    setEnviando(false);
    if (res.ok) setNota('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Alertas de Insumos</h1>
        <p className="text-sm text-slate-500">
          Reporte temprano desde taller y reposición mínima sugerida calculada en servidor.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Report Form */}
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
                  {ins.nombre} ({ins.stock_actual} {ins.unidad})
                </option>
              ))}
            </select>
          </div>

          {!isOperario && (
            <div>
              <label
                htmlFor="insumo-area"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Área que reporta
              </label>
              <select
                id="insumo-area"
                value={area}
                onChange={(e) => setArea(e.target.value as AreaTaller)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none"
              >
                {AREAS_TALLER.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} ({a.id})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              2. Nivel
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNivel('BAJO')}
                className={`min-h-[44px] py-2 rounded-xl text-xs font-bold border ${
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
                className={`min-h-[44px] py-2 rounded-xl text-xs font-bold border ${
                  nivel === 'CRITICO'
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                Crítico
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="insumo-nota"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Nota (opcional)
            </label>
            <input
              id="insumo-nota"
              type="text"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej: Quedan 2 conos en máquina"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={enviando || !insumoId}
            className="w-full min-h-[48px] py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] disabled:bg-slate-300 text-white font-semibold text-sm transition-colors"
          >
            {enviando ? 'Enviando...' : '3. Reportar Alerta'}
          </button>
        </form>

        {/* Right: Alert Cards */}
        <section className="lg:col-span-8 space-y-3">
          {alertasInsumos.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No hay alertas de insumos registradas.
            </div>
          ) : (
            alertasInsumos.map((alerta) => {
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
                          {alerta.insumo_nombre}
                        </h3>
                        {yaComprada ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#059669] text-xs font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Comprada (+{alerta.cantidad_comprada} {alerta.unidad})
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
                        {alerta.area} · Reportado por {alerta.reportada_por}
                        {alerta.nota ? ` · "${alerta.nota}"` : ''}
                      </p>
                    </div>

                    {!yaComprada && isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          marcarAlertaComprada(
                            alerta.id,
                            alerta.cantidad_sugerida > 0 ? alerta.cantidad_sugerida : 10
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Marcar como Comprada
                      </button>
                    )}
                  </div>

                  {/* Server-calculated suggested replenishment */}
                  <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      Stock actual:{' '}
                      <strong className="font-mono text-[#0F172A]">
                        {alerta.stock_actual} {alerta.unidad}
                      </strong>
                    </span>
                    <span className="text-slate-300">·</span>
                    <span>
                      Reposición mínima sugerida:{' '}
                      <strong className="font-mono text-[#1E3A8A]">
                        {alerta.cantidad_sugerida} {alerta.unidad}
                      </strong>
                    </span>
                    {alerta.desglose.length > 0 && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500">
                          Basado en {alerta.desglose.length} órdenes activas en cola
                        </span>
                      </>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
