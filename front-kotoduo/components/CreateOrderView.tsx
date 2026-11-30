'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileWarning, UploadCloud } from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';

const EXTENSIONES_VALIDAS = ['pdf', 'ai', 'png', 'jpg', 'jpeg', 'svg'];
const MAX_BYTES = 25 * 1024 * 1024;

export default function CreateOrderView() {
  const { plantillas, crearOrden, setVistaActiva, usuarioActual } = useKotoduo();

  const [cliente, setCliente] = useState('');
  const [cantidadStr, setCantidadStr] = useState('25');
  const [fechaEntrega, setFechaEntrega] = useState('');
  const [notasTecnicas, setNotasTecnicas] = useState('');
  const [plantillaId, setPlantillaId] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [ordenCreadaCodigo, setOrdenCreadaCodigo] = useState<string | null>(null);

  useEffect(() => {
    if (plantillas.length > 0 && !plantillaId) {
      setPlantillaId(plantillas[0].id);
    }
  }, [plantillas, plantillaId]);

  const plantillaActiva = useMemo(
    () => plantillas.find((p) => p.id === plantillaId) ?? null,
    [plantillas, plantillaId]
  );

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setErrorArchivo(null);
    setArchivo(file);
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!EXTENSIONES_VALIDAS.includes(ext)) {
      setErrorArchivo(
        `Extensión no permitida (.${ext || '?'}). Usa .pdf, .ai, .png, .jpg o .svg.`
      );
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorArchivo('El archivo supera el máximo permitido de 25 MB.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);
    setOrdenCreadaCodigo(null);

    if (!cliente.trim()) {
      setErrorForm('El nombre del cliente es obligatorio.');
      return;
    }

    const cantidadNum = Number(cantidadStr);
    if (!Number.isInteger(cantidadNum) || cantidadNum <= 0) {
      setErrorForm('La cantidad debe ser un entero estrictamente mayor a 0.');
      return;
    }

    if (!plantillaId) {
      setErrorForm('Selecciona una plantilla de producto.');
      return;
    }

    if (!archivo) {
      setErrorForm('Debes adjuntar el archivo de arte gráfico (.pdf, .ai, .png, .jpg, .svg).');
      return;
    }

    const fd = new FormData();
    fd.append('cliente', cliente.trim());
    fd.append('cantidad', String(cantidadNum));
    fd.append('plantilla', plantillaId);
    if (fechaEntrega) fd.append('fecha_entrega', fechaEntrega);
    if (notasTecnicas.trim()) fd.append('notas_tecnicas', notasTecnicas.trim());
    fd.append('arte', archivo);

    setEnviando(true);
    const res = await crearOrden(fd);
    setEnviando(false);

    if (!res.ok) {
      setErrorForm(res.error ?? 'Error al registrar la orden.');
      return;
    }

    if (res.orden) {
      setOrdenCreadaCodigo(res.orden.codigo_ot);
      setCliente('');
      setNotasTecnicas('');
      setArchivo(null);
      setErrorArchivo(null);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Nueva Orden de Trabajo</h1>
          <p className="text-sm text-slate-500">
            Nace en estado <code className="font-mono">PENDIENTE_DISENO</code> hasta aprobar el arte.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVistaActiva('DASHBOARD')}
          className="text-sm font-medium text-slate-600 hover:text-[#0F172A]"
        >
          ← Volver
        </button>
      </div>

      {ordenCreadaCodigo && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-[#059669] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0" />
            <span>Orden {ordenCreadaCodigo} registrada (Arte Pendiente).</span>
          </div>
          {usuarioActual?.rol === 'ADMIN' && (
            <button
              type="button"
              onClick={() => setVistaActiva('QUALITY_GATE')}
              className="px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-semibold shrink-0"
            >
              Aprobar en Calidad →
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
      >
        {errorForm && (
          <p
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#DC2626]"
          >
            {errorForm}
          </p>
        )}

        <div>
          <label
            htmlFor="ot-cliente"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Cliente *
          </label>
          <input
            id="ot-cliente"
            type="text"
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
            placeholder="Ej: Club Deportivo Valparaíso"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ot-cantidad"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Cantidad (&gt; 0) *
            </label>
            <input
              id="ot-cantidad"
              type="number"
              min={1}
              step={1}
              value={cantidadStr}
              onChange={(e) => setCantidadStr(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-semibold focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ot-fecha"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Fecha entrega (opcional)
            </label>
            <input
              id="ot-fecha"
              type="date"
              value={fechaEntrega}
              onChange={(e) => setFechaEntrega(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="ot-plantilla"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Plantilla de Producto *
          </label>
          <select
            id="ot-plantilla"
            value={plantillaId}
            onChange={(e) => setPlantillaId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:border-[#1E3A8A] focus:outline-none"
          >
            {plantillas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
          {plantillaActiva && (
            <p className="text-xs text-slate-500 mt-1.5">
              Etapas:{' '}
              <span className="font-mono font-medium text-[#1E3A8A]">
                {plantillaActiva.etapas.map((e) => e.area).join(' → ')}
              </span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="ot-notas"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Notas técnicas (opcional)
          </label>
          <textarea
            id="ot-notas"
            rows={2}
            value={notasTecnicas}
            onChange={(e) => setNotasTecnicas(e.target.value)}
            placeholder="Especificaciones de color, tallas o terminación..."
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:border-[#1E3A8A] focus:outline-none"
          />
        </div>

        {/* Real Multipart Upload */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-700">
              Archivo de Arte (.pdf, .ai, .png, .jpg, .svg · máx. 25 MB) *
            </span>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer hover:bg-[#1E3A8A]">
              <UploadCloud className="w-4 h-4" />
              Seleccionar archivo
              <input
                type="file"
                accept=".pdf,.ai,.png,.jpg,.jpeg,.svg"
                onChange={handleFileInput}
                className="hidden"
              />
            </label>
          </div>

          {errorArchivo && (
            <p className="text-xs font-semibold text-[#DC2626] flex items-center gap-1.5">
              <FileWarning className="w-4 h-4 shrink-0" />
              {errorArchivo}
            </p>
          )}

          {archivo && !errorArchivo && (
            <p className="text-xs font-mono text-slate-700">
              Listo para subir: <strong>{archivo.name}</strong> (
              {Math.max(1, Math.round(archivo.size / 1024))} KB)
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={enviando}
          className="w-full min-h-[48px] py-3 rounded-xl bg-[#C2410C] hover:bg-orange-700 disabled:bg-slate-300 text-white font-bold text-sm transition-colors"
        >
          {enviando ? 'Subiendo y validando firma...' : 'Crear Orden (Nace Pendiente)'}
        </button>
      </form>
    </div>
  );
}
