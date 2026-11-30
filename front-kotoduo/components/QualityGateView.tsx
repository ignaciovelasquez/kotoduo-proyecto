'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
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
  const [imgError, setImgError] = useState(false);
  const [procesando, setProcesando] = useState(false);

  const ordenesFiltradas = useMemo(
    () => ordenes.filter((o) => o.arte?.estado_aprobacion === filtroTab),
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

  useEffect(() => {
    setImgError(false);
  }, [selectedOrdenId]);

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
          Solo el rol ADMIN puede aprobar o rechazar artes en el Quality Gate.
        </p>
      </div>
    );
  }

  const handleAprobar = async () => {
    if (!ordenActiva || procesando) return;
    setProcesando(true);
    await aprobarArte(ordenActiva.id);
    setProcesando(false);
  };

  const handleConfirmRechazo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ordenActiva) return;
    setErrorRechazo(null);

    if (observacionRechazo.trim().length < 10) {
      setErrorRechazo(
        `Mínimo 10 caracteres (actual: ${observacionRechazo.trim().length}).`
      );
      return;
    }

    setProcesando(true);
    const res = await rechazarArte(ordenActiva.id, observacionRechazo);
    setProcesando(false);

    if (!res.ok) {
      setErrorRechazo(res.error ?? 'Error al rechazar arte.');
      return;
    }

    setModalRechazoOpen(false);
    setObservacionRechazo('');
  };

  const countPend = ordenes.filter((o) => o.arte?.estado_aprobacion === 'PENDIENTE').length;
  const countRech = ordenes.filter((o) => o.arte?.estado_aprobacion === 'RECHAZADO').length;
  const countAprob = ordenes.filter((o) => o.arte?.estado_aprobacion === 'APROBADO').length;

  const arte = ordenActiva?.arte ?? null;
  const esImagen =
    arte && ['image/png', 'image/jpeg', 'image/svg+xml'].includes(arte.mime_type);
  const esPdf = arte && arte.mime_type === 'application/pdf';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">
          Quality Gate · Revisión de Arte
        </h1>
        <p className="text-sm text-slate-500">
          Aprueba el arte desde Sanity CDN / servidor para desbloquear la producción en
          taller.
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

          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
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
                      isSelected
                        ? 'bg-blue-50/70 border-l-4 border-l-[#1E3A8A]'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-[#1E3A8A]">
                        {orden.codigo_ot}
                      </span>
                      <span className="text-slate-500">{orden.cantidad} uds</span>
                    </div>
                    <p className="font-semibold text-sm text-[#0F172A] mt-0.5">
                      {orden.cliente}
                    </p>
                    <p className="text-xs text-slate-500">{orden.plantilla.nombre}</p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Preview */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6">
          {!ordenActiva || !arte ? (
            <div className="h-full min-h-[300px] flex items-center justify-center text-sm text-slate-400">
              Selecciona una orden para revisar su archivo de arte.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-slate-100">
                <div>
                  <span className="font-mono font-bold text-sm text-[#1E3A8A]">
                    {ordenActiva.codigo_ot}
                  </span>
                  <h2 className="text-xl font-bold text-[#0F172A]">
                    {ordenActiva.cliente}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {ordenActiva.plantilla.nombre} · {ordenActiva.cantidad} uds · Inicia en{' '}
                    <span className="font-mono font-semibold text-[#0F172A]">
                      {ordenActiva.etapas[0]?.area ?? 'CORTE'}
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                    {arte.estado_aprobacion}
                  </span>
                  <p className="text-[11px] font-mono text-slate-400 mt-1">
                    {arte.almacenamiento}
                  </p>
                </div>
              </div>

              {/* Real Artwork Preview (Sanity CDN or Local Proxy) */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs text-slate-600">
                    <span className="font-mono font-bold text-[#0F172A]">
                      {arte.nombre_archivo}
                    </span>{' '}
                    · {arte.mime_type} · {Math.max(1, Math.round(arte.tamano_bytes / 1024))} KB
                  </div>
                  <a
                    href={arte.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                  >
                    Abrir original
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {esImagen && !imgError ? (
                  <div className="rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center max-h-[300px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={arte.url}
                      alt={`Arte ${ordenActiva.codigo_ot}`}
                      onError={() => setImgError(true)}
                      className="max-h-[290px] w-auto object-contain"
                    />
                  </div>
                ) : esPdf ? (
                  <iframe
                    src={arte.url}
                    title={`PDF ${ordenActiva.codigo_ot}`}
                    className="w-full h-[280px] rounded-xl border border-slate-200 bg-white"
                  />
                ) : (
                  <div className="py-10 text-center space-y-2">
                    <FileText className="w-10 h-10 text-[#1E3A8A] mx-auto" />
                    <p className="text-xs text-slate-500">
                      Vista previa directa no disponible para este formato. Usa{' '}
                      <strong>Abrir original</strong>.
                    </p>
                  </div>
                )}
              </div>

              {arte.estado_aprobacion === 'RECHAZADO' && arte.observacion_rechazo && (
                <p className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                  <strong>Observación registrada:</strong> {arte.observacion_rechazo}
                </p>
              )}

              {arte.estado_aprobacion === 'PENDIENTE' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={procesando}
                    onClick={handleAprobar}
                    className="min-h-[52px] py-3.5 px-5 rounded-xl bg-[#059669] hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    APROBAR ARTE
                  </button>

                  <button
                    type="button"
                    disabled={procesando}
                    onClick={() => {
                      setObservacionRechazo('');
                      setErrorRechazo(null);
                      setModalRechazoOpen(true);
                    }}
                    className="min-h-[52px] py-3.5 px-5 rounded-xl bg-[#DC2626] hover:bg-red-700 disabled:bg-slate-300 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <XCircle className="w-5 h-5" />
                    RECHAZAR ARTE
                  </button>
                </div>
              )}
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
              Rechazar Arte · {ordenActiva.codigo_ot}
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
                  placeholder="Ej: Resolución insuficiente (72 DPI), falta margen de sangrado."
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
                  disabled={procesando}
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
