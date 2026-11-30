'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Kanban,
  Search,
  Table2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { AREAS_TALLER } from '@/data/mockData';
import { EstadoAprobacion, OrdenTrabajo, SemaforoAtraso } from '@/types';

export default function DashboardView() {
  const {
    usuarioActual,
    ordenes,
    alertasInsumos,
    logsAuditoria,
    setVistaActiva,
    resubirArte,
  } = useKotoduo();

  const [tab, setTab] = useState<'ORDENES' | 'AUDITORIA'>('ORDENES');
  const [modoVista, setModoVista] = useState<'TABLA' | 'KANBAN'>('TABLA');
  const [filtroEstado, setFiltroEstado] = useState<string>('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [resubirModalOrden, setResubirModalOrden] = useState<OrdenTrabajo | null>(null);
  const [nuevoNombreArchivo, setNuevoNombreArchivo] = useState('');
  const [errorResubir, setErrorResubir] = useState<string | null>(null);

  const ordenesActivas = useMemo(
    () => ordenes.filter((o) => !o.finalizada).length,
    [ordenes]
  );
  const artesPendientes = useMemo(
    () => ordenes.filter((o) => o.estadoAprobacion === 'PENDIENTE').length,
    [ordenes]
  );
  const alertasCriticas = useMemo(
    () =>
      alertasInsumos.filter(
        (a) => a.estado === 'ACTIVA' && a.nivel === 'CRITICO'
      ).length,
    [alertasInsumos]
  );
  const tiempoPromedioEtapa = useMemo(() => {
    const duraciones: number[] = [];
    for (const o of ordenes) {
      for (const e of o.etapas) {
        if (typeof e.duracionMinutos === 'number') {
          duraciones.push(e.duracionMinutos);
        }
      }
    }
    if (duraciones.length === 0) return 85;
    return Math.round(duraciones.reduce((a, b) => a + b, 0) / duraciones.length);
  }, [ordenes]);

  const ordenesFiltradas = useMemo(() => {
    return ordenes.filter((o) => {
      const matchEstado =
        filtroEstado === 'TODOS' || o.estadoAprobacion === filtroEstado;
      const q = busqueda.trim().toLowerCase();
      const matchSearch =
        !q ||
        o.codigo.toLowerCase().includes(q) ||
        o.cliente.toLowerCase().includes(q) ||
        o.lineaProducto.toLowerCase().includes(q);
      return matchEstado && matchSearch;
    });
  }, [ordenes, filtroEstado, busqueda]);

  const exportarLogsCsv = () => {
    const headers = ['ID', 'Timestamp', 'Usuario', 'Rol', 'Accion', 'Orden', 'Detalle'];
    const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = logsAuditoria.map((l) =>
      [l.id, l.timestamp, l.usuario, l.rol, l.accion, l.ordenCodigo, l.detalle]
        .map(escapeCsv)
        .join(',')
    );
    const csvContent = `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kotoduo_auditoria_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderBadgeArte = (estado: EstadoAprobacion) => {
    if (estado === 'APROBADO') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-[#059669]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Aprobado
        </span>
      );
    }
    if (estado === 'RECHAZADO') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-[#DC2626]">
          <XCircle className="w-3.5 h-3.5" />
          Rechazado
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800">
        <Clock className="w-3.5 h-3.5" />
        Pendiente
      </span>
    );
  };

  const renderSemaforo = (semaforo: SemaforoAtraso, finalizada: boolean) => {
    if (finalizada) {
      return <span className="text-xs font-medium text-[#059669]">● Completada</span>;
    }
    if (semaforo === 'ATRASADO') {
      return <span className="text-xs font-semibold text-[#DC2626]">● Atrasado</span>;
    }
    if (semaforo === 'EN_RIESGO') {
      return <span className="text-xs font-semibold text-[#C2410C]">● En riesgo</span>;
    }
    return <span className="text-xs font-medium text-[#059669]">● A tiempo</span>;
  };

  const handleConfirmResubir = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resubirModalOrden) return;
    setErrorResubir(null);

    const nombre = nuevoNombreArchivo.trim();
    const ext = nombre.split('.').pop()?.toLowerCase() ?? '';
    if (!nombre || !['pdf', 'ai', 'png', 'jpg', 'svg'].includes(ext)) {
      setErrorResubir('Ingrese un archivo válido (.pdf, .ai, .png, .jpg, .svg).');
      return;
    }

    resubirArte(resubirModalOrden.id, {
      nombre,
      extension: ext,
      tamanoKb: 3840,
      especificaciones: 'Arte corregido 300 DPI · Sangrado 5mm',
    });
    setResubirModalOrden(null);
    setNuevoNombreArchivo('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Tablero Gerencial</h1>
          <p className="text-sm text-slate-500">
            Seguimiento de órdenes de trabajo, aprobaciones y auditoría.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVistaActiva('CREAR_ORDEN')}
            className="px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-900 text-white text-sm font-semibold transition-colors"
          >
            + Nueva Orden
          </button>
          {usuarioActual?.rol === 'ADMIN' && artesPendientes > 0 && (
            <button
              type="button"
              onClick={() => setVistaActiva('QUALITY_GATE')}
              className="px-4 py-2 rounded-xl bg-[#C2410C] hover:bg-orange-700 text-white text-sm font-semibold transition-colors"
            >
              Revisar Artes ({artesPendientes})
            </button>
          )}
        </div>
      </div>

      {/* Minimal KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Órdenes activas</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {ordenesActivas}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Artes pendientes</p>
          <p className="text-2xl font-bold text-[#C2410C] mt-1 tabular-nums">
            {artesPendientes}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVistaActiva('INSUMOS')}
          className="bg-white rounded-xl p-4 border border-slate-200 text-left hover:border-slate-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Alertas críticas stock</p>
          <p className="text-2xl font-bold text-[#DC2626] mt-1 tabular-nums">
            {alertasCriticas}
          </p>
        </button>
        <div className="bg-white rounded-xl p-4 border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Tiempo prom. / etapa</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {tiempoPromedioEtapa} <span className="text-sm font-normal text-slate-500">min</span>
          </p>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Tabs + View Switcher */}
        <div className="px-4 sm:px-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setTab('ORDENES')}
              className={`py-3.5 text-sm font-semibold border-b-2 transition-colors ${
                tab === 'ORDENES'
                  ? 'border-[#1E3A8A] text-[#0F172A]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Órdenes de Trabajo ({ordenes.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('AUDITORIA')}
              className={`py-3.5 text-sm font-semibold border-b-2 transition-colors ${
                tab === 'AUDITORIA'
                  ? 'border-[#1E3A8A] text-[#0F172A]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Auditoría ({logsAuditoria.length})
            </button>
          </div>

          {tab === 'ORDENES' ? (
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 my-2">
              <button
                type="button"
                onClick={() => setModoVista('TABLA')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium ${
                  modoVista === 'TABLA'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                Tabla
              </button>
              <button
                type="button"
                onClick={() => setModoVista('KANBAN')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium ${
                  modoVista === 'KANBAN'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                Kanban
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={exportarLogsCsv}
              className="my-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>
          )}
        </div>

        {/* ORDERS TAB */}
        {tab === 'ORDENES' && (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar código o cliente..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'TODOS', label: 'Todas' },
                    { id: 'PENDIENTE', label: 'Pendientes' },
                    { id: 'APROBADO', label: 'Aprobadas' },
                    { id: 'RECHAZADO', label: 'Rechazadas' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFiltroEstado(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      filtroEstado === f.id
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {modoVista === 'TABLA' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[740px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-3 px-3 font-semibold">Código</th>
                      <th className="py-3 px-3 font-semibold">Cliente</th>
                      <th className="py-3 px-3 font-semibold">Producto / Cant.</th>
                      <th className="py-3 px-3 font-semibold">Etapa Actual</th>
                      <th className="py-3 px-3 font-semibold">Estado Arte</th>
                      <th className="py-3 px-3 font-semibold">Semáforo</th>
                      <th className="py-3 px-3 font-semibold text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {ordenesFiltradas.map((orden) => {
                      const etapaActual = orden.finalizada
                        ? 'DESPACHO'
                        : orden.etapas[orden.etapaActualIndex]?.area ?? '';

                      return (
                        <tr key={orden.id} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-3 font-mono font-bold text-[#1E3A8A]">
                            {orden.codigo}
                          </td>
                          <td className="py-3.5 px-3 font-medium text-[#0F172A]">
                            {orden.cliente}
                          </td>
                          <td className="py-3.5 px-3 text-slate-600">
                            <span>{orden.lineaProducto}</span>
                            <span className="text-slate-400 mx-1">·</span>
                            <span className="font-semibold text-[#0F172A] tabular-nums">
                              {orden.cantidad} uds
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-mono font-medium">
                              {etapaActual}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            {renderBadgeArte(orden.estadoAprobacion)}
                            {orden.estadoAprobacion === 'RECHAZADO' &&
                              orden.observacionRechazo && (
                                <p className="text-xs text-[#DC2626] mt-1 max-w-[210px] truncate">
                                  {orden.observacionRechazo}
                                </p>
                              )}
                          </td>
                          <td className="py-3.5 px-3">
                            {renderSemaforo(orden.semaforo, orden.finalizada)}
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            {orden.estadoAprobacion === 'PENDIENTE' &&
                              usuarioActual?.rol === 'ADMIN' && (
                                <button
                                  type="button"
                                  onClick={() => setVistaActiva('QUALITY_GATE')}
                                  className="px-3 py-1 rounded-lg bg-[#C2410C] hover:bg-orange-700 text-white text-xs font-semibold"
                                >
                                  Revisar
                                </button>
                              )}
                            {orden.estadoAprobacion === 'RECHAZADO' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setResubirModalOrden(orden);
                                  setNuevoNombreArchivo(
                                    `${orden.id.toLowerCase()}_corregido.pdf`
                                  );
                                  setErrorResubir(null);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 text-white text-xs font-semibold"
                              >
                                <Upload className="w-3 h-3" />
                                Re-subir
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {AREAS_TALLER.map((area) => {
                  const cards = ordenesFiltradas.filter(
                    (o) =>
                      !o.finalizada &&
                      o.etapas[o.etapaActualIndex]?.area === area.id
                  );
                  return (
                    <div
                      key={area.id}
                      className="bg-slate-50 rounded-xl border border-slate-200 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                        <h3 className="font-semibold text-sm text-[#0F172A]">
                          {area.id}
                        </h3>
                        <span className="text-xs font-semibold text-slate-500">
                          {cards.length}
                        </span>
                      </div>

                      {cards.length === 0 ? (
                        <p className="text-xs text-slate-400 py-4 text-center">Vacío</p>
                      ) : (
                        cards.map((o) => (
                          <div
                            key={o.id}
                            className="bg-white rounded-xl p-3 border border-slate-200 space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-xs text-[#1E3A8A]">
                                {o.codigo}
                              </span>
                              {renderSemaforo(o.semaforo, o.finalizada)}
                            </div>
                            <p className="font-semibold text-sm text-[#0F172A]">
                              {o.cliente}
                            </p>
                            <p className="text-xs text-slate-500">
                              {o.lineaProducto} · {o.cantidad} uds
                            </p>
                            <div className="pt-1">{renderBadgeArte(o.estadoAprobacion)}</div>
                          </div>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* AUDIT TAB */}
        {tab === 'AUDITORIA' && (
          <div className="p-4 sm:p-6">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 px-3 font-semibold">Fecha y Hora</th>
                    <th className="py-2.5 px-3 font-semibold">Usuario</th>
                    <th className="py-2.5 px-3 font-semibold">Acción</th>
                    <th className="py-2.5 px-3 font-semibold">Orden</th>
                    <th className="py-2.5 px-3 font-semibold">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {logsAuditoria.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#0F172A] whitespace-nowrap">
                        {log.usuario} ({log.rol})
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-[#1E3A8A] whitespace-nowrap">
                        {log.accion}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">
                        {log.ordenCodigo}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{log.detalle}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal Re-subir Arte */}
      {resubirModalOrden && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F172A]">
                Re-subir Arte · {resubirModalOrden.codigo}
              </h3>
              <button
                type="button"
                onClick={() => setResubirModalOrden(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {resubirModalOrden.observacionRechazo && (
              <p className="p-3 rounded-xl bg-red-50 text-xs text-[#DC2626]">
                <strong>Motivo rechazo:</strong> {resubirModalOrden.observacionRechazo}
              </p>
            )}

            <form onSubmit={handleConfirmResubir} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Archivo corregido (.pdf, .ai, .png, .jpg, .svg)
                </label>
                <input
                  type="text"
                  value={nuevoNombreArchivo}
                  onChange={(e) => setNuevoNombreArchivo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              {errorResubir && (
                <p className="text-xs font-medium text-[#DC2626]">{errorResubir}</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResubirModalOrden(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#059669] text-white text-xs font-semibold"
                >
                  Enviar a Revisión
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
