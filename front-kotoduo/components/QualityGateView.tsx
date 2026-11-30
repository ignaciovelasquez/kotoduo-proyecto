'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Lock,
  XCircle,
} from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { OrdenTrabajo } from '@/types';

export default function QualityGateView() {
  const { usuarioActual, ordenes, aprobarArte, rechazarArte } = useKotoduo();

  const [filtroTab, setFiltroTab] = useState<'PENDIENTE' | 'RECHAZADO' | 'APROBADO'>(
    'PENDIENTE'
  );
  const [selectedOrdenId, setSelectedOrdenId] = useState<string | null>(null);
  const [modalRechazoOpen, setModalRechazoOpen] = useState(false);
  const [observacionRechazo, setObservacionRechazo] = useState('');
  const [errorRechazo, setErrorRechazo] = useState<string | null>(null);

  const ordenesFiltradas = useMemo(
    () => ordenes.filter((o) => o.estadoAprobacion === filtroTab),
    [ordenes, filtroTab]
  );

  useEffect(() => {
    if (
      ordenesFiltradas.length > 0 &&
      !ordenesFiltradas.some((o) => o.id === selectedOrdenId)
    ) {
      setSelectedOrdenId(ordenesFiltradas[0].id);
    } else if (ordenesFiltradas.length === 0) {
      setSelectedOrdenId(null);
    }
  }, [ordenesFiltradas, selectedOrdenId]);

  const ordenActiva: OrdenTrabajo | null = useMemo(
    () => ordenesFiltradas.find((o) => o.id === selectedOrdenId) ?? null,
    [ordenesFiltradas, selectedOrdenId]
  );

  if (usuarioActual?.rol !== 'ADMIN') {
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl p-6 border border-slate-200 text-center space-y-2">
        <Lock className="w-8 h-8 text-[#DC2626] mx-auto" />
        <h1 className="text-lg font-bold text-[#0F172A]">
          Acceso exclusivo Administrador
        </h1>
        <p className="text-sm text-slate-500">
          Solo René o Bianca pueden aprobar o rechazar artes.
        </p>
      </div>
    );
  }

  const handleConfirmRechazo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ordenActiva) return;
    setErrorRechazo(null);

    if (observacionRechazo.trim().length < 10) {
      setErrorRechazo(
        `Mínimo 10 caracteres (actual: ${observacionRechazo.trim().length}).`
      );
      return;
    }

    const res = rechazarArte(ordenActiva.id, observacionRechazo);
    if (!res.ok) {
      setErrorRechazo(res.error ?? 'Error al rechazar arte.');
      return;
    }

    setModalRechazoOpen(false);
    setObservacionRechazo('');
  };

  const countPend = ordenes.filter((o) => o.estadoAprobacion === 'PENDIENTE').length;
  const countRech = ordenes.filter((o) => o.estadoAprobacion === 'RECHAZADO').length;
  const countAprob = ordenes.filter((o) => o.estadoAprobacion === 'APROBADO').length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">
          Quality Gate · Revisión de Arte
        </h1>
        <p className="text-sm text-slate-500">
          Aprueba el arte para desbloquear la orden en taller o recházalo con una
          observación.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-2.5 bg-slate-50 border-b border-slate-200 grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setFiltroTab('PENDIENTE')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold ${
                filtroTab === 'PENDIENTE'
                  ? 'bg-[#C2410C] text-white'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              Pendientes ({countPend})
            </button>
            <button
              type="button"
              onClick={() => setFiltroTab('RECHAZADO')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold ${
                filtroTab === 'RECHAZADO'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              Rechazados ({countRech})
            </button>
            <button
              type="button"
              onClick={() => setFiltroTab('APROBADO')}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold ${
                filtroTab === 'APROBADO'
                  ? 'bg-[#059669] text-white'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              Aprobados ({countAprob})
            </button>
          </div>

          <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
            {ordenesFiltradas.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                No hay órdenes en esta lista.
              </p>
            ) : (
              ordenesFiltradas.map((orden) => {
                const isSelected = orden.id === ordenActiva?.id;
                return (
                  <button
                    key={orden.id}
                    type="button"
                    onClick={() => setSelectedOrdenId(orden.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-blue-50/70 border-l-4 border-l-[#1E3A8A]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-[#1E3A8A]">
                        {orden.codigo}
                      </span>
                      <span className="text-slate-500">{orden.cantidad} uds</span>
                    </div>
                    <p className="font-semibold text-sm text-[#0F172A] mt-0.5">
                      {orden.cliente}
                    </p>
                    <p className="text-xs text-slate-500">{orden.lineaProducto}</p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Clean Preview */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6">
          {!ordenActiva ? (
            <div className="h-full min-h-[300px] flex items-center justify-center text-sm text-slate-400">
              Selecciona una orden para revisar su archivo.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-slate-100">
                <div>
                  <span className="font-mono font-bold text-sm text-[#1E3A8A]">
                    {ordenActiva.codigo}
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A]">
                    {ordenActiva.cliente}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {ordenActiva.lineaProducto} · {ordenActiva.cantidad} uds · Inicia en{' '}
                    <span className="font-mono font-semibold text-[#0F172A]">
                      {ordenActiva.etapas[ordenActiva.etapaActualIndex]?.area}
                    </span>
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                  {ordenActiva.estadoAprobacion}
                </span>
              </div>

              {/* Clean File Preview Card */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center mx-auto">
                  <FileText className="w-6 h-6 text-[#1E3A8A]" />
                </div>
                <div>
                  <p className="font-mono font-bold text-sm text-[#0F172A]">
                    {ordenActiva.archivoArte.nombre}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Formato {ordenActiva.archivoArte.extension.toUpperCase()} ·{' '}
                    {ordenActiva.archivoArte.tamanoKb} KB ·{' '}
                    {ordenActiva.archivoArte.especificaciones}
                  </p>
                </div>
                <p className="text-xs text-slate-500">
                  Subido por {ordenActiva.archivoArte.subidoPor} ({ordenActiva.archivoArte.subidoEn})
                </p>
              </div>

              {ordenActiva.estadoAprobacion === 'RECHAZADO' &&
                ordenActiva.observacionRechazo && (
                  <p className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                    <strong>Observación registrada:</strong> {ordenActiva.observacionRechazo}
                  </p>
                )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => aprobarArte(ordenActiva.id)}
                  className="py-3.5 px-5 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Aprobar Arte
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setObservacionRechazo('');
                    setErrorRechazo(null);
                    setModalRechazoOpen(true);
                  }}
                  className="py-3.5 px-5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                  Rechazar Arte
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Mandatory Rejection Modal */}
      {modalRechazoOpen && ordenActiva && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-[#0F172A]">
              Rechazar Arte · {ordenActiva.codigo}
            </h3>

            <form onSubmit={handleConfirmRechazo} className="space-y-3">
              <div>
                <label
                  htmlFor="obs-rechazo"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Motivo del rechazo (mínimo 10 caracteres) *
                </label>
                <textarea
                  id="obs-rechazo"
                  rows={3}
                  value={observacionRechazo}
                  onChange={(e) => setObservacionRechazo(e.target.value)}
                  placeholder="Ej: Resolución baja (72 DPI), falta margen de sangrado."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-[#DC2626] focus:outline-none"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {observacionRechazo.trim().length} / 10 caracteres mínimos
                </p>
              </div>

              {errorRechazo && (
                <p className="text-xs font-semibold text-[#DC2626]">{errorRechazo}</p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalRechazoOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold"
                >
                  Confirmar Rechazo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
