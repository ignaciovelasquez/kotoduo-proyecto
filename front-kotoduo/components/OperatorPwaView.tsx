'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
} from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { AREAS_TALLER } from '@/data/mockData';
import { AreaTaller } from '@/types';

export default function OperatorPwaView() {
  const { usuarioActual, ordenes, avanzarEtapa, setVistaActiva } = useKotoduo();

  const isOperario = usuarioActual?.rol === 'OPERARIO';
  const [adminFiltroArea, setAdminFiltroArea] = useState<AreaTaller>('CORTE');
  const [alertaError, setAlertaError] = useState<string | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  const areaActiva: AreaTaller =
    isOperario && usuarioActual?.area ? usuarioActual.area : adminFiltroArea;

  // Para OPERARIO, el backend ya retorna solo las OTs activas en SU área y con arte APROBADO.
  // Para ADMIN, filtramos por el área seleccionada manteniendo la regla Quality Gate.
  const colaAutorizada = useMemo(() => {
    return ordenes.filter((o) => {
      if (o.estado_general === 'FINALIZADA') return false;
      const arteOk = o.arte?.estado_aprobacion === 'APROBADO';
      if (isOperario) return arteOk;
      return o.etapa_actual === areaActiva && arteOk;
    });
  }, [ordenes, isOperario, areaActiva]);

  const handleFinalizarEtapa = async (ordenId: string) => {
    setAlertaError(null);
    setProcesandoId(ordenId);
    const res = await avanzarEtapa(ordenId);
    setProcesandoId(null);
    if (!res.ok) {
      setAlertaError(`HTTP ${res.status}: ${res.mensaje}`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Admin-only preview filter (Operario uses their JWT-assigned area) */}
      {!isOperario && (
        <div className="max-w-md mx-auto bg-white rounded-2xl p-3.5 border border-slate-200 flex items-center justify-between gap-2">
          <label
            htmlFor="admin-pwa-area"
            className="text-xs font-semibold text-slate-600"
          >
            Inspeccionar estación:
          </label>
          <select
            id="admin-pwa-area"
            value={adminFiltroArea}
            onChange={(e) => {
              setAdminFiltroArea(e.target.value as AreaTaller);
              setAlertaError(null);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-[#0F172A] bg-white"
          >
            {AREAS_TALLER.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} ({a.id})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Mobile-First PWA Container (>= 360px ergonomic layout) */}
      <div className="max-w-md mx-auto rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden shadow-sm">
        {/* Station Header */}
        <div className="bg-[#0F172A] text-white px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-slate-300 uppercase">
              Estación Asignada
            </p>
            <p className="font-bold text-lg tracking-wide">{areaActiva}</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#1E3A8A] text-xs font-bold tabular-nums">
            {colaAutorizada.length} en cola
          </span>
        </div>

        {/* Queue Cards */}
        <div className="p-3.5 space-y-3.5">
          {alertaError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-[#DC2626] text-xs text-red-950 flex items-start gap-2"
            >
              <AlertOctagon className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <span>{alertaError}</span>
            </div>
          )}

          {colaAutorizada.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center space-y-2">
              <ClipboardCheck className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-[#0F172A]">
                Sin órdenes activas en {areaActiva}
              </p>
              <p className="text-xs text-slate-500">
                Por regla del Quality Gate, aquí solo aparecen órdenes con Arte
                Aprobado.
              </p>
            </div>
          ) : (
            colaAutorizada.map((orden) => {
              const idxActual = orden.etapas.findIndex(
                (e) => e.estado_etapa === 'EN_PROCESO'
              );
              const siguiente =
                idxActual >= 0 && idxActual + 1 < orden.etapas.length
                  ? orden.etapas[idxActual + 1].area
                  : 'DESPACHO FINAL';

              return (
                <article
                  key={orden.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-base text-[#0F172A]">
                        {orden.codigo_ot}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#059669] text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Arte Aprobado
                      </span>
                    </div>

                    <h2 className="font-bold text-sm text-[#0F172A]">
                      {orden.cliente}
                    </h2>

                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>{orden.plantilla.nombre}</span>
                      <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                        {orden.cantidad} uds
                      </span>
                    </div>

                    <p className="text-[11px] font-mono text-slate-500">
                      Siguiente estación: <strong>{siguiente}</strong>
                    </p>
                  </div>

                  {/* Tactile button >= 52px */}
                  <button
                    type="button"
                    disabled={procesandoId === orden.id}
                    onClick={() => handleFinalizarEtapa(orden.id)}
                    className="w-full min-h-[52px] bg-[#1E3A8A] hover:bg-blue-900 active:bg-[#059669] disabled:bg-slate-400 text-white font-bold text-sm tracking-wide transition-colors"
                  >
                    {procesandoId === orden.id
                      ? 'PROCESANDO...'
                      : 'FINALIZAR ETAPA'}
                  </button>
                </article>
              );
            })
          )}

          {/* Quick Supply Alert Shortcut */}
          <button
            type="button"
            onClick={() => setVistaActiva('INSUMOS')}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#C2410C] hover:bg-orange-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <AlertTriangle className="w-4 h-4" />
            Reportar falta de insumo
          </button>
        </div>
      </div>
    </div>
  );
}
