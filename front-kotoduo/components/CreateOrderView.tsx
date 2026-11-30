'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileWarning,
  UploadCloud,
} from 'lucide-react';
import { useKotoduo } from '@/context/KotoduoContext';
import { PLANTILLAS_PRODUCTO } from '@/data/mockData';
import { LineaProducto } from '@/types';

const EXTENSIONES_VALIDAS = ['pdf', 'ai', 'png', 'jpg', 'svg'];

export default function CreateOrderView() {
  const { crearOrden, setVistaActiva, usuarioActual } = useKotoduo();

  const [cliente, setCliente] = useState('');
  const [cantidadStr, setCantidadStr] = useState('50');
  const [fechaEntrega, setFechaEntrega] = useState('2026-11-25');
  const [lineaProducto, setLineaProducto] =
    useState<LineaProducto>('Confección Deportiva');
  const [archivoNombre, setArchivoNombre] = useState('diseno_cliente_300dpi.pdf');
  const [archivoTamanoKb, setArchivoTamanoKb] = useState(4250);
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [ordenCreadaCodigo, setOrdenCreadaCodigo] = useState<string | null>(null);

  const etapasGeneradas = useMemo(
    () => PLANTILLAS_PRODUCTO[lineaProducto].etapas,
    [lineaProducto]
  );

  const validarExtension = (nombre: string) => {
    const ext = nombre.split('.').pop()?.toLowerCase() ?? '';
    if (!EXTENSIONES_VALIDAS.includes(ext)) {
      setErrorArchivo(
        `Archivo rechazado (.${ext || 'inválido'}). Solo se permiten .pdf, .ai, .png, .jpg o .svg.`
      );
      return false;
    }
    setErrorArchivo(null);
    return true;
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArchivoNombre(file.name);
    setArchivoTamanoKb(Math.max(12, Math.round(file.size / 1024)));
    validarExtension(file.name);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);
    setOrdenCreadaCodigo(null);

    if (!cliente.trim()) {
      setErrorForm('El nombre del cliente es obligatorio.');
      return;
    }

    const cantidadNum = Number(cantidadStr);
    if (!Number.isInteger(cantidadNum) || cantidadNum <= 0) {
      setErrorForm('La cantidad debe ser un número entero mayor a 0.');
      return;
    }

    if (!validarExtension(archivoNombre)) {
      setErrorForm('Debe adjuntar un archivo de arte válido.');
      return;
    }

    const res = crearOrden({
      cliente,
      lineaProducto,
      cantidad: cantidadNum,
      fechaEntrega,
      archivoNombre,
      archivoTamanoKb,
      archivoEspecificaciones: 'CMYK 300 DPI · Sangrado 5mm',
    });

    if (!res.ok) {
      setErrorForm(res.error ?? 'Error al crear orden.');
      return;
    }

    if (res.orden) {
      setOrdenCreadaCodigo(res.orden.codigo);
      setCliente('');
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Nueva Orden de Trabajo</h1>
          <p className="text-sm text-slate-500">
            Nace en estado Pendiente y bloqueada hasta aprobar el arte.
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
            <span>Orden {ordenCreadaCodigo} creada (Arte Pendiente).</span>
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

        <div className="grid grid-cols-2 gap-3">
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
              Fecha entrega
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
            value={lineaProducto}
            onChange={(e) => setLineaProducto(e.target.value as LineaProducto)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:border-[#1E3A8A] focus:outline-none"
          >
            {(Object.keys(PLANTILLAS_PRODUCTO) as LineaProducto[]).map((linea) => (
              <option key={linea} value={linea}>
                {linea}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500 mt-1.5">
            Etapas:{' '}
            <span className="font-mono font-medium text-[#1E3A8A]">
              {etapasGeneradas.join(' → ')}
            </span>
          </p>
        </div>

        {/* File Upload */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-700">
              Archivo de Arte (.pdf, .ai, .png, .jpg, .svg)
            </span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-medium cursor-pointer hover:bg-[#1E3A8A]">
              <UploadCloud className="w-3.5 h-3.5" />
              Subir archivo
              <input type="file" onChange={handleFileInput} className="hidden" />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setArchivoNombre('arte_final_300dpi.pdf');
                setArchivoTamanoKb(4120);
                validarExtension('arte_final_300dpi.pdf');
              }}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Probar válido (.pdf)
            </button>
            <button
              type="button"
              onClick={() => {
                setArchivoNombre('virus_demo.exe');
                setArchivoTamanoKb(512);
                validarExtension('virus_demo.exe');
              }}
              className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-[#DC2626] hover:bg-red-100"
            >
              Simular rechazo (.exe)
            </button>
          </div>

          {errorArchivo ? (
            <p className="text-xs font-medium text-[#DC2626] flex items-center gap-1.5">
              <FileWarning className="w-4 h-4 shrink-0" />
              {errorArchivo}
            </p>
          ) : (
            <p className="text-xs font-mono text-slate-600">
              Adjunto: <strong>{archivoNombre}</strong> ({archivoTamanoKb} KB)
            </p>
          )}
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[#C2410C] hover:bg-orange-700 text-white font-bold text-sm transition-colors"
        >
          Crear Orden (Nace Pendiente)
        </button>
      </form>
    </div>
  );
}
