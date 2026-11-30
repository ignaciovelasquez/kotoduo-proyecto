'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { AREAS_TALLER } from '@/data/mockData';
import { AreaTaller } from '@/types';

export default function OperatorPwaView() {
  const {
    areaOperarioDemo,
    setAreaOperarioDemo,
    ordenes,
    avanzarEtapa,
    setVistaActiva,
  } = useKotoduo();

  const [marcoMovil360, setMarcoMovil360] = useState(true);
  const [alerta409, setAlerta409] = useState<string | null>(null);
  const [feedbackExito, setFeedbackExito] = useState<string | null>(null);

  // Critical Quality Gate rule: active stage == area AND estadoAprobacion === 'APROBADO'
  const colaAutorizada = useMemo(() => {
    return ordenes.filter((o) => {
      if (o.finalizada) return false;
      const etapaActiva = o.etapas[o.etapaActualIndex];
      return (
        etapaActiva?.area === areaOperarioDemo &&
        o.estadoAprobacion === 'APROBADO'
      );
    });
  }, [ordenes, areaOperarioDemo]);

  const ordenesBloqueadas = useMemo(() => {
    const enArea = ordenes.filter(
      (o) =>
        !o.finalizada &&
        o.etapas[o.etapaActualIndex]?.area === areaOperarioDemo &&
        o.estadoAprobacion !== 'APROBADO'
    );
    if (enArea.length > 0) return enArea;
    return ordenes.filter((o) => !o.finalizada && o.estadoAprobacion !== 'APROBADO');
  }, [ordenes, areaOperarioDemo]);

  const handleFinalizarEtapa = (ordenId: string) => {
    setAlerta409(null);
    const res = avanzarEtapa(ordenId, false);
    if (res.ok) {
      setFeedbackExito(res.mensaje);
      setTimeout(() => setFeedbackExito(null), 3500);
    } else if (res.status === 409) {
      setAlerta409(res.mensaje);
    }
  };

  const handleSimularBloqueo409 = () => {
    setFeedbackExito(null);
    const target = ordenesBloqueadas[0] ?? ordenes[0];
    if (!target) return;
    const res = avanzarEtapa(target.id, true);
    setAlerta409(res.mensaje);
  };

  return (
    <div className="space-y-5">
      {/* Compact Demo Controls Header */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="pwa-area-select" className="text-xs font-semibold text-slate-600">
            Estación:
          </label>
          <select
            id="pwa-area-select"
            value={areaOperarioDemo}
            onChange={(e) => {
              setAreaOperarioDemo(e.target.value as AreaTaller);
              setAlerta409(null);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-semibold text-[#0F172A] bg-white focus:outline-none"
          >
            {AREAS_TALLER.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} ({a.id})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setMarcoMovil360((v) => !v)}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0F172A]"
        >
          {marcoMovil360 ? (
            <>
              <Smartphone className="w-4 h-4 text-[#C2410C]" />
              Marco móvil 360px
            </>
          ) : (
            <>
              <Monitor className="w-4 h-4 text-[#1E3A8A]" />
              Ancho completo
            </>
          )}
        </button>
      </div>

      {/* 360px PWA Frame */}
      <div className="flex justify-center">
        <div
          className={`w-full transition-all ${
            marcoMovil360
              ? 'max-w-[360px] rounded-[28px] border-[6px] border-[#0F172A] shadow-xl bg-slate-100 overflow-hidden'
              : 'max-w-xl rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden'
          }`}
        >
          {/* PWA Header */}
          <div className="bg-[#0F172A] text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono text-slate-300">KOTODUO TALLER</p>
              <p className="font-bold text-base">{areaOperarioDemo}</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#1E3A8A] text-xs font-semibold">
              {colaAutorizada.length} listas
            </span>
          </div>

          {/* PWA Cards */}
          <div className="p-3.5 space-y-3 min-h-[440px]">
            {feedbackExito && (
              <div
                role="status"
                className="p-3 rounded-xl bg-emerald-50 border border-[#059669] text-emerald-900 text-xs font-semibold flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                <span>{feedbackExito}</span>
              </div>
            )}

            {alerta409 && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-[#DC2626] text-red-900 text-xs space-y-1"
              >
                <p className="font-bold text-[#DC2626] flex items-center gap-1.5">
                  <AlertOctagon className="w-4 h-4 shrink-0" />
                  HTTP 409 Conflict
                </p>
                <p>{alerta409}</p>
              </div>
            )}

            {colaAutorizada.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center space-y-1">
                <p className="text-sm font-bold text-[#0F172A]">
                  Sin órdenes en {areaOperarioDemo}
                </p>
                <p className="text-xs text-slate-500">
                  Solo aparecen órdenes con Arte Aprobado.
                </p>
              </div>
            ) : (
              colaAutorizada.map((orden) => (
                <article
                  key={orden.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-base text-[#0F172A]">
                        {orden.codigo}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#059669] text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Arte Aprobado
                      </span>
                    </div>

                    <h2 className="font-bold text-sm text-[#0F172A]">{orden.cliente}</h2>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>{orden.lineaProducto}</span>
                      <span className="font-bold text-[#0F172A] tabular-nums">
                        {orden.cantidad} uds
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleFinalizarEtapa(orden.id)}
                    className="w-full min-h-[52px] bg-[#1E3A8A] hover:bg-blue-900 active:bg-[#059669] text-white font-bold text-sm tracking-wide transition-colors"
                  >
                    FINALIZAR ETAPA
                  </button>
                </article>
              ))
            )}

            {/* Simple Bottom Helpers */}
            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={handleSimularBloqueo409}
                className="w-full py-2.5 px-3 rounded-xl bg-white border border-red-300 text-[#DC2626] text-xs font-semibold hover:bg-red-50 transition-colors"
              >
                Simular bloqueo sin arte (HTTP 409)
              </button>

              <button
                type="button"
                onClick={() => setVistaActiva('INSUMOS')}
                className="w-full py-2.5 px-3 rounded-xl bg-[#C2410C] hover:bg-orange-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <AlertTriangle className="w-4 h-4" />
                Reportar falta de insumo
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
