'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  AlertaInsumo,
  AreaTaller,
  CalculoReposicion,
  DesgloseConsumoOrden,
  InsumoCatalogo,
  LineaProducto,
  LogAuditoria,
  NivelAlertaInsumo,
  OrdenTrabajo,
  Usuario,
  VistaActiva,
} from '@/types';
import {
  INSUMOS_CATALOGO,
  PLANTILLAS_PRODUCTO,
  SEED_ALERTAS_INSUMOS,
  SEED_LOGS_AUDITORIA,
  SEED_ORDENES,
  USUARIOS_DEMO,
} from '@/data/mockData';

const STORAGE_KEY = 'kotoduo_pwa_state_v1';

export interface ToastNotificacion {
  id: string;
  tipo: 'success' | 'error' | 'warning' | 'info';
  titulo: string;
  mensaje: string;
}

interface CrearOrdenInput {
  cliente: string;
  lineaProducto: LineaProducto;
  cantidad: number;
  fechaEntrega: string;
  notasTecnicas?: string;
  archivoNombre: string;
  archivoTamanoKb: number;
  archivoEspecificaciones: string;
}

interface ResubirArteInput {
  nombre: string;
  extension: string;
  tamanoKb: number;
  especificaciones: string;
}

interface ReportarAlertaInput {
  insumoId: string;
  nivel: NivelAlertaInsumo;
  areaReporta: AreaTaller;
  nota?: string;
}

interface KotoduoStatePersistido {
  usuarioActual: Usuario | null;
  vistaActiva: VistaActiva;
  areaOperarioDemo: AreaTaller;
  ordenes: OrdenTrabajo[];
  insumos: InsumoCatalogo[];
  alertasInsumos: AlertaInsumo[];
  logsAuditoria: LogAuditoria[];
  intentosFallidosLogin: number;
  loginBloqueado: boolean;
}

interface KotoduoContextValue {
  hydrated: boolean;
  usuarioActual: Usuario | null;
  vistaActiva: VistaActiva;
  setVistaActiva: (vista: VistaActiva) => void;
  areaOperarioDemo: AreaTaller;
  setAreaOperarioDemo: (area: AreaTaller) => void;
  ordenes: OrdenTrabajo[];
  insumos: InsumoCatalogo[];
  alertasInsumos: AlertaInsumo[];
  logsAuditoria: LogAuditoria[];
  intentosFallidosLogin: number;
  loginBloqueado: boolean;
  toasts: ToastNotificacion[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastNotificacion, 'id'>) => void;
  loginRapido: (usuario: Usuario) => void;
  loginConCredenciales: (email: string, password: string) => { ok: boolean; mensaje: string };
  desbloquearLoginDemo: () => void;
  logout: () => void;
  crearOrden: (input: CrearOrdenInput) => { ok: boolean; orden?: OrdenTrabajo; error?: string };
  aprobarArte: (ordenId: string) => void;
  rechazarArte: (ordenId: string, observacion: string) => { ok: boolean; error?: string };
  resubirArte: (ordenId: string, archivo: ResubirArteInput) => void;
  avanzarEtapa: (
    ordenId: string,
    simularBloqueo?: boolean
  ) => { ok: boolean; status: number; mensaje: string };
  reportarAlertaInsumo: (input: ReportarAlertaInput) => void;
  marcarAlertaComprada: (alertaId: string, cantidadComprada: number) => void;
  calcularReposicionInsumo: (insumo: InsumoCatalogo) => CalculoReposicion;
  resetDemo: () => void;
}

const KotoduoContext = createContext<KotoduoContextValue | undefined>(undefined);

function formatTimestampNow(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

function formatShortTimeNow(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function getDefaultState(): KotoduoStatePersistido {
  return {
    usuarioActual: null,
    vistaActiva: 'DASHBOARD',
    areaOperarioDemo: 'SUBLIMACION',
    ordenes: SEED_ORDENES,
    insumos: INSUMOS_CATALOGO,
    alertasInsumos: SEED_ALERTAS_INSUMOS,
    logsAuditoria: SEED_LOGS_AUDITORIA,
    intentosFallidosLogin: 0,
    loginBloqueado: false,
  };
}

export function KotoduoProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<KotoduoStatePersistido>(getDefaultState);
  const [toasts, setToasts] = useState<ToastNotificacion[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<KotoduoStatePersistido>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          ordenes: Array.isArray(parsed.ordenes) && parsed.ordenes.length > 0 ? parsed.ordenes : SEED_ORDENES,
          insumos: Array.isArray(parsed.insumos) && parsed.insumos.length > 0 ? parsed.insumos : INSUMOS_CATALOGO,
          alertasInsumos: Array.isArray(parsed.alertasInsumos) ? parsed.alertasInsumos : SEED_ALERTAS_INSUMOS,
          logsAuditoria: Array.isArray(parsed.logsAuditoria) ? parsed.logsAuditoria : SEED_LOGS_AUDITORIA,
        }));
      }
    } catch {
      // Fallback to default seed data if storage is unavailable or corrupted
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted environments
    }
  }, [state, hydrated]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastNotificacion, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const createLogEntry = (
    usuario: Usuario,
    accion: string,
    ordenCodigo: string,
    detalle: string,
    tipo: LogAuditoria['tipo']
  ): LogAuditoria => ({
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    timestamp: formatTimestampNow(),
    usuario: usuario.nombre,
    rol: usuario.rol,
    accion,
    ordenCodigo,
    detalle,
    tipo,
  });

  const setVistaActiva = useCallback((vista: VistaActiva) => {
    setState((prev) => ({ ...prev, vistaActiva: vista }));
  }, []);

  const setAreaOperarioDemo = useCallback((area: AreaTaller) => {
    setState((prev) => ({ ...prev, areaOperarioDemo: area }));
  }, []);

  const loginRapido = useCallback(
    (usuario: Usuario) => {
      const vistaInicial: VistaActiva =
        usuario.rol === 'OPERARIO' ? 'OPERARIO_PWA' : 'DASHBOARD';
      const areaInicial: AreaTaller = usuario.id_area ?? 'SUBLIMACION';

      setState((prev) => ({
        ...prev,
        usuarioActual: usuario,
        vistaActiva: vistaInicial,
        areaOperarioDemo: areaInicial,
        intentosFallidosLogin: 0,
        loginBloqueado: false,
        logsAuditoria: [
          createLogEntry(
            usuario,
            'SESION_INICIADA',
            'SISTEMA',
            `Acceso rápido como ${usuario.rol} (${usuario.cargo}).`,
            'INFO'
          ),
          ...prev.logsAuditoria,
        ],
      }));

      pushToast({
        tipo: 'info',
        titulo: `Sesión iniciada: ${usuario.nombre}`,
        mensaje: `Perfil ${usuario.rol} activo${usuario.id_area ? ` · Estación ${usuario.id_area}` : ''}.`,
      });
    },
    [pushToast]
  );

  const loginConCredenciales = useCallback(
    (email: string, password: string): { ok: boolean; mensaje: string } => {
      if (state.loginBloqueado) {
        return {
          ok: false,
          mensaje:
            'Cuenta bloqueada temporalmente tras 5 intentos fallidos. Desbloquee la simulación o resetee la demo.',
        };
      }

      const emailNorm = email.trim().toLowerCase();
      const matched = USUARIOS_DEMO.find(
        (u) => u.email.toLowerCase() === emailNorm && u.passwordDemo === password
      );

      if (!matched) {
        const nuevosIntentos = state.intentosFallidosLogin + 1;
        const bloqueadoAhora = nuevosIntentos >= 5;

        setState((prev) => ({
          ...prev,
          intentosFallidosLogin: nuevosIntentos,
          loginBloqueado: bloqueadoAhora,
          logsAuditoria: [
            {
              id: `LOG-${Date.now()}`,
              timestamp: formatTimestampNow(),
              usuario: emailNorm || 'DESCONOCIDO',
              rol: 'OPERARIO',
              accion: bloqueadoAhora ? 'BLOQUEO_SEGURIDAD_LOGIN' : 'INTENTO_LOGIN_FALLIDO',
              ordenCodigo: 'AUTH-UI01',
              detalle: bloqueadoAhora
                ? `Bloqueo activado tras ${nuevosIntentos} intentos fallidos consecutivos.`
                : `Credenciales inválidas (intento ${nuevosIntentos} de 5).`,
              tipo: 'SEGURIDAD',
            },
            ...prev.logsAuditoria,
          ],
        }));

        return {
          ok: false,
          mensaje: bloqueadoAhora
            ? 'Acceso bloqueado por seguridad tras 5 intentos fallidos.'
            : `Credenciales incorrectas. Intento ${nuevosIntentos} de 5 antes del bloqueo.`,
        };
      }

      loginRapido(matched);
      return { ok: true, mensaje: 'Autenticación exitosa.' };
    },
    [state.loginBloqueado, state.intentosFallidosLogin, loginRapido]
  );

  const desbloquearLoginDemo = useCallback(() => {
    setState((prev) => ({
      ...prev,
      intentosFallidosLogin: 0,
      loginBloqueado: false,
    }));
    pushToast({
      tipo: 'info',
      titulo: 'Acceso desbloqueado',
      mensaje: 'Contador de intentos fallidos reiniciado a 0.',
    });
  }, [pushToast]);

  const logout = useCallback(() => {
    setState((prev) => {
      const logs = prev.usuarioActual
        ? [
            createLogEntry(
              prev.usuarioActual,
              'SESION_CERRADA',
              'SISTEMA',
              'Cierre de sesión manual.',
              'INFO'
            ),
            ...prev.logsAuditoria,
          ]
        : prev.logsAuditoria;
      return {
        ...prev,
        usuarioActual: null,
        logsAuditoria: logs,
      };
    });
  }, []);

  const crearOrden = useCallback(
    (
      input: CrearOrdenInput
    ): { ok: boolean; orden?: OrdenTrabajo; error?: string } => {
      const actor = state.usuarioActual;
      if (!actor || (actor.rol !== 'ADMIN' && actor.rol !== 'VENDEDOR')) {
        return {
          ok: false,
          error: 'Solo Administrador o Vendedor pueden crear órdenes de trabajo.',
        };
      }

      const clienteLimpio = input.cliente.trim();
      if (!clienteLimpio) {
        return { ok: false, error: 'El nombre del cliente es obligatorio.' };
      }
      if (!Number.isInteger(input.cantidad) || input.cantidad <= 0) {
        return {
          ok: false,
          error: 'La cantidad debe ser un número entero estrictamente mayor a 0.',
        };
      }

      const ext = input.archivoNombre.split('.').pop()?.toLowerCase() ?? '';
      const extensionesPermitidas = ['pdf', 'ai', 'png', 'jpg', 'svg'];
      if (!extensionesPermitidas.includes(ext)) {
        return {
          ok: false,
          error: `Archivo rechazado (.${ext || 'desconocido'}). Solo se permiten .pdf, .ai, .png, .jpg o .svg.`,
        };
      }

      const plantilla = PLANTILLAS_PRODUCTO[input.lineaProducto];
      const maxNum = state.ordenes.reduce((acc, o) => {
        const n = parseInt(o.id.replace(/\D/g, ''), 10);
        return Number.isNaN(n) ? acc : Math.max(acc, n);
      }, 206);
      const nextNum = maxNum + 1;
      const newId = `OT-${nextNum}`;
      const newCodigo = `#${newId}`;

      const nuevaOrden: OrdenTrabajo = {
        id: newId,
        codigo: newCodigo,
        cliente: clienteLimpio,
        lineaProducto: input.lineaProducto,
        cantidad: input.cantidad,
        etapas: plantilla.etapas.map((area, idx) => ({
          area,
          estado: idx === 0 ? 'EN_PROGRESO' : 'PENDIENTE',
        })),
        etapaActualIndex: 0,
        finalizada: false,
        estadoAprobacion: 'PENDIENTE',
        archivoArte: {
          nombre: input.archivoNombre,
          extension: ext,
          tamanoKb: input.archivoTamanoKb,
          subidoEn: formatShortTimeNow(),
          subidoPor: actor.nombre,
          especificaciones: input.archivoEspecificaciones,
        },
        semaforo: 'A_TIEMPO',
        fechaEntrega: input.fechaEntrega,
        creadaEn: formatShortTimeNow(),
        creadaPor: actor.nombre,
        notasTecnicas: input.notasTecnicas?.trim() || undefined,
      };

      setState((prev) => ({
        ...prev,
        ordenes: [nuevaOrden, ...prev.ordenes],
        logsAuditoria: [
          createLogEntry(
            actor,
            'ORDEN_CREADA',
            newCodigo,
            `Nueva OT (${input.lineaProducto}, ${input.cantidad} uds) para ${clienteLimpio}. Arte ${input.archivoNombre} en estado PENDIENTE (bloqueada para taller).`,
            'INFO'
          ),
          ...prev.logsAuditoria,
        ],
      }));

      pushToast({
        tipo: 'success',
        titulo: `Orden ${newCodigo} registrada`,
        mensaje: 'Estado de arte: PENDIENTE. Enviada a Quality Gate (UI-04) antes de entrar a taller.',
      });

      return { ok: true, orden: nuevaOrden };
    },
    [state.usuarioActual, state.ordenes, pushToast]
  );

  const aprobarArte = useCallback(
    (ordenId: string) => {
      const actor = state.usuarioActual;
      if (!actor || actor.rol !== 'ADMIN') {
        pushToast({
          tipo: 'error',
          titulo: 'Permiso denegado',
          mensaje: 'Solo el rol Administrador puede aprobar artes en el Quality Gate.',
        });
        return;
      }

      const ordenObjetivo = state.ordenes.find((o) => o.id === ordenId);
      if (!ordenObjetivo) return;

      setState((prev) => ({
        ...prev,
        ordenes: prev.ordenes.map((o) =>
          o.id === ordenId
            ? {
                ...o,
                estadoAprobacion: 'APROBADO',
                observacionRechazo: undefined,
              }
            : o
        ),
        logsAuditoria: [
          createLogEntry(
            actor,
            'QUALITY_GATE_APROBADO',
            ordenObjetivo.codigo,
            `Arte ${ordenObjetivo.archivoArte.nombre} APROBADO. Orden desbloqueada en estación ${ordenObjetivo.etapas[ordenObjetivo.etapaActualIndex]?.area ?? 'INICIAL'}.`,
            'APROBACION'
          ),
          ...prev.logsAuditoria,
        ],
      }));

      pushToast({
        tipo: 'success',
        titulo: `${ordenObjetivo.codigo} Aprobada`,
        mensaje: `Desbloqueada de inmediato para la estación ${ordenObjetivo.etapas[ordenObjetivo.etapaActualIndex]?.area}.`,
      });
    },
    [state.usuarioActual, state.ordenes, pushToast]
  );

  const rechazarArte = useCallback(
    (ordenId: string, observacion: string): { ok: boolean; error?: string } => {
      const actor = state.usuarioActual;
      if (!actor || actor.rol !== 'ADMIN') {
        return {
          ok: false,
          error: 'Solo el rol Administrador puede rechazar artes en el Quality Gate.',
        };
      }

      const obsLimpia = observacion.trim();
      if (obsLimpia.length < 10) {
        return {
          ok: false,
          error: 'La observación de rechazo debe tener al menos 10 caracteres.',
        };
      }

      const ordenObjetivo = state.ordenes.find((o) => o.id === ordenId);
      if (!ordenObjetivo) {
        return { ok: false, error: 'Orden no encontrada.' };
      }

      setState((prev) => ({
        ...prev,
        ordenes: prev.ordenes.map((o) =>
          o.id === ordenId
            ? {
                ...o,
                estadoAprobacion: 'RECHAZADO',
                observacionRechazo: obsLimpia,
                semaforo: 'ATRASADO',
              }
            : o
        ),
        logsAuditoria: [
          createLogEntry(
            actor,
            'QUALITY_GATE_RECHAZADO',
            ordenObjetivo.codigo,
            `Arte rechazado y bloqueado en taller. Motivo: "${obsLimpia}"`,
            'RECHAZO'
          ),
          ...prev.logsAuditoria,
        ],
      }));

      pushToast({
        tipo: 'error',
        titulo: `${ordenObjetivo.codigo} Rechazada`,
        mensaje: 'La orden permanece bloqueada para el taller hasta corregir el arte.',
      });

      return { ok: true };
    },
    [state.usuarioActual, state.ordenes, pushToast]
  );

  const resubirArte = useCallback(
    (ordenId: string, archivo: ResubirArteInput) => {
      const actor = state.usuarioActual;
      if (!actor || (actor.rol !== 'ADMIN' && actor.rol !== 'VENDEDOR')) return;

      const ordenObjetivo = state.ordenes.find((o) => o.id === ordenId);
      if (!ordenObjetivo) return;

      setState((prev) => ({
        ...prev,
        ordenes: prev.ordenes.map((o) =>
          o.id === ordenId
            ? {
                ...o,
                estadoAprobacion: 'PENDIENTE',
                observacionRechazo: undefined,
                archivoArte: {
                  nombre: archivo.nombre,
                  extension: archivo.extension,
                  tamanoKb: archivo.tamanoKb,
                  especificaciones: archivo.especificaciones,
                  subidoEn: formatShortTimeNow(),
                  subidoPor: actor.nombre,
                },
              }
            : o
        ),
        logsAuditoria: [
          createLogEntry(
            actor,
            'ARTE_RESUBIDO_REVISION',
            ordenObjetivo.codigo,
            `Nuevo archivo ${archivo.nombre} cargado tras rechazo. Estado vuelto a PENDIENTE para Quality Gate.`,
            'INFO'
          ),
          ...prev.logsAuditoria,
        ],
      }));

      pushToast({
        tipo: 'info',
        titulo: `Arte actualizado en ${ordenObjetivo.codigo}`,
        mensaje: 'Enviado nuevamente a Quality Gate (PENDIENTE).',
      });
    },
    [state.usuarioActual, state.ordenes, pushToast]
  );

  const avanzarEtapa = useCallback(
    (
      ordenId: string,
      simularBloqueo = false
    ): { ok: boolean; status: number; mensaje: string } => {
      const actor = state.usuarioActual;
      if (!actor) {
        return { ok: false, status: 401, mensaje: 'Sesión no autenticada.' };
      }

      const orden = state.ordenes.find((o) => o.id === ordenId);
      if (!orden) {
        return { ok: false, status: 404, mensaje: 'Orden no encontrada.' };
      }

      if (simularBloqueo || orden.estadoAprobacion !== 'APROBADO') {
        const msg409 = `HTTP 409 Conflict — Bloqueo Quality Gate en ${orden.codigo}: El arte está en estado "${orden.estadoAprobacion}". No se permite producción sin aprobación previa de Administración.`;

        setState((prev) => ({
          ...prev,
          logsAuditoria: [
            createLogEntry(
              actor,
              'BLOQUEO_HTTP_409_QUALITY_GATE',
              orden.codigo,
              `Intento de avance de etapa rechazado (HTTP 409 Conflict). Estado arte actual: ${orden.estadoAprobacion}.`,
              'SEGURIDAD'
            ),
            ...prev.logsAuditoria,
          ],
        }));

        pushToast({
          tipo: 'error',
          titulo: 'HTTP 409 Conflict · Bloqueado',
          mensaje: `${orden.codigo} no tiene Arte Aprobado (${orden.estadoAprobacion}).`,
        });

        return { ok: false, status: 409, mensaje: msg409 };
      }

      if (orden.finalizada) {
        return { ok: false, status: 400, mensaje: 'La orden ya fue finalizada.' };
      }

      const idxActual = orden.etapaActualIndex;
      const areaActual = orden.etapas[idxActual].area;
      const esUltima = idxActual >= orden.etapas.length - 1;
      const siguienteArea = esUltima ? null : orden.etapas[idxActual + 1].area;
      const duracionSimulada = 55 + ((orden.cantidad * 7) % 45);

      const nuevasEtapas = orden.etapas.map((et, i) => {
        if (i === idxActual) {
          return {
            ...et,
            estado: 'COMPLETADA' as const,
            completadaEn: formatShortTimeNow(),
            completadaPor: actor.nombre,
            duracionMinutos: duracionSimulada,
          };
        }
        if (!esUltima && i === idxActual + 1) {
          return { ...et, estado: 'EN_PROGRESO' as const };
        }
        return et;
      });

      setState((prev) => ({
        ...prev,
        ordenes: prev.ordenes.map((o) =>
          o.id === ordenId
            ? {
                ...o,
                etapas: nuevasEtapas,
                etapaActualIndex: esUltima ? idxActual : idxActual + 1,
                finalizada: esUltima,
                semaforo: esUltima ? 'A_TIEMPO' : o.semaforo,
              }
            : o
        ),
        logsAuditoria: [
          createLogEntry(
            actor,
            esUltima ? 'ORDEN_FINALIZADA' : 'ETAPA_FINALIZADA',
            orden.codigo,
            esUltima
              ? `Etapa final ${areaActual} completada (${duracionSimulada} min). Orden lista para despacho.`
              : `Etapa ${areaActual} finalizada (${duracionSimulada} min). Avanzada a estación ${siguienteArea}.`,
            'PRODUCCION'
          ),
          ...prev.logsAuditoria,
        ],
      }));

      const msgExito = esUltima
        ? `${orden.codigo} completada al 100% y lista para despacho.`
        : `Etapa ${areaActual} finalizada. ${orden.codigo} enviada a ${siguienteArea}.`;

      pushToast({
        tipo: 'success',
        titulo: esUltima ? 'Producción Completada' : 'Etapa Finalizada',
        mensaje: msgExito,
      });

      return { ok: true, status: 200, mensaje: msgExito };
    },
    [state.usuarioActual, state.ordenes, pushToast]
  );

  const reportarAlertaInsumo = useCallback(
    (input: ReportarAlertaInput) => {
      const actor = state.usuarioActual;
      if (!actor) return;

      const insumo = state.insumos.find((i) => i.id === input.insumoId);
      if (!insumo) return;

      const nuevaAlerta: AlertaInsumo = {
        id: `ALT-${Date.now().toString().slice(-4)}`,
        insumoId: insumo.id,
        insumoNombre: insumo.nombre,
        unidad: insumo.unidad,
        nivel: input.nivel,
        estado: 'ACTIVA',
        areaReporta: input.areaReporta,
        reportadaPor: actor.nombre,
        reportadaEn: formatShortTimeNow(),
        nota: input.nota?.trim() || undefined,
      };

      setState((prev) => ({
        ...prev,
        alertasInsumos: [nuevaAlerta, ...prev.alertasInsumos],
        logsAuditoria: [
          createLogEntry(
            actor,
            'ALERTA_INSUMO_REPORTADA',
            insumo.id,
            `Reporte ${input.nivel} de ${insumo.nombre} en estación ${input.areaReporta}.${input.nota ? ` Nota: ${input.nota}` : ''}`,
            'INSUMO'
          ),
          ...prev.logsAuditoria,
        ],
      }));

      pushToast({
        tipo: input.nivel === 'CRITICO' ? 'error' : 'warning',
        titulo: `Alerta ${input.nivel} enviada`,
        mensaje: `${insumo.nombre} reportado desde ${input.areaReporta}.`,
      });
    },
    [state.usuarioActual, state.insumos, pushToast]
  );

  const marcarAlertaComprada = useCallback(
    (alertaId: string, cantidadComprada: number) => {
      const actor = state.usuarioActual;
      if (!actor || actor.rol !== 'ADMIN') return;

      const alerta = state.alertasInsumos.find((a) => a.id === alertaId);
      if (!alerta) return;

      const cantidadFinal = Math.max(1, Math.round(cantidadComprada));

      setState((prev) => ({
        ...prev,
        alertasInsumos: prev.alertasInsumos.map((a) =>
          a.id === alertaId
            ? {
                ...a,
                estado: 'COMPRADA',
                compradaPor: actor.nombre,
                compradaEn: formatShortTimeNow(),
                cantidadComprada: cantidadFinal,
              }
            : a
        ),
        insumos: prev.insumos.map((ins) =>
          ins.id === alerta.insumoId
            ? { ...ins, stockActual: ins.stockActual + cantidadFinal }
            : ins
        ),
        logsAuditoria: [
          createLogEntry(
            actor,
            'INSUMO_REPOSICION_COMPRADA',
            alerta.insumoId,
            `Alerta ${alerta.id} (${alerta.insumoNombre}) marcada como COMPRADA (+${cantidadFinal} ${alerta.unidad}).`,
            'INSUMO'
          ),
          ...prev.logsAuditoria,
        ],
      }));

      pushToast({
        tipo: 'success',
        titulo: 'Reposición marcada como Comprada',
        mensaje: `+${cantidadFinal} ${alerta.unidad} de ${alerta.insumoNombre} sumados al stock.`,
      });
    },
    [state.usuarioActual, state.alertasInsumos, pushToast]
  );

  const calcularReposicionInsumo = useCallback(
    (insumo: InsumoCatalogo): CalculoReposicion => {
      const ordenesEnCola: DesgloseConsumoOrden[] = [];
      let demandaColaActiva = 0;

      for (const orden of state.ordenes) {
        if (orden.finalizada) continue;

        const regla = insumo.reglasConsumo.find(
          (r) => r.lineaProducto === orden.lineaProducto
        );
        if (!regla) continue;

        const indexConsumo = orden.etapas.findIndex(
          (e) => e.area === regla.areaConsumo
        );
        // Include if the order hasn't completed the consuming stage yet
        if (indexConsumo !== -1 && indexConsumo >= orden.etapaActualIndex) {
          const consumoEstimado = Number(
            (orden.cantidad * regla.factorPorUnidad).toFixed(1)
          );
          demandaColaActiva += consumoEstimado;
          ordenesEnCola.push({
            codigo: orden.codigo,
            cliente: orden.cliente,
            cantidad: orden.cantidad,
            factorPorUnidad: regla.factorPorUnidad,
            consumoEstimado,
          });
        }
      }

      const demandaRedondeada = Math.ceil(demandaColaActiva);
      const margenSeguridad = Math.ceil(demandaColaActiva * 0.15);
      const demandaTotal = demandaRedondeada + margenSeguridad;
      const deficit = Math.max(0, demandaTotal - insumo.stockActual);
      const reposicionMinimaSugerida =
        deficit > 0 ? deficit : Math.max(0, insumo.loteMinimo - insumo.stockActual);

      return {
        demandaColaActiva: demandaRedondeada,
        margenSeguridad,
        demandaTotal,
        stockActual: insumo.stockActual,
        reposicionMinimaSugerida,
        ordenesEnCola,
      };
    },
    [state.ordenes]
  );

  const resetDemo = useCallback(() => {
    const fresh = getDefaultState();
    setState((prev) => ({
      ...fresh,
      usuarioActual: prev.usuarioActual,
      vistaActiva: prev.usuarioActual
        ? prev.usuarioActual.rol === 'OPERARIO'
          ? 'OPERARIO_PWA'
          : 'DASHBOARD'
        : 'DASHBOARD',
      areaOperarioDemo: prev.usuarioActual?.id_area ?? 'SUBLIMACION',
    }));
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    pushToast({
      tipo: 'info',
      titulo: 'Demo reseteada',
      mensaje: 'Órdenes (#OT-201 a #OT-206), insumos y auditoría restaurados al estado inicial.',
    });
  }, [pushToast]);

  return (
    <KotoduoContext.Provider
      value={{
        hydrated,
        usuarioActual: state.usuarioActual,
        vistaActiva: state.vistaActiva,
        setVistaActiva,
        areaOperarioDemo: state.areaOperarioDemo,
        setAreaOperarioDemo,
        ordenes: state.ordenes,
        insumos: state.insumos,
        alertasInsumos: state.alertasInsumos,
        logsAuditoria: state.logsAuditoria,
        intentosFallidosLogin: state.intentosFallidosLogin,
        loginBloqueado: state.loginBloqueado,
        toasts,
        dismissToast,
        pushToast,
        loginRapido,
        loginConCredenciales,
        desbloquearLoginDemo,
        logout,
        crearOrden,
        aprobarArte,
        rechazarArte,
        resubirArte,
        avanzarEtapa,
        reportarAlertaInsumo,
        marcarAlertaComprada,
        calcularReposicionInsumo,
        resetDemo,
      }}
    >
      {children}
    </KotoduoContext.Provider>
  );
}

export function useKotoduo() {
  const ctx = useContext(KotoduoContext);
  if (!ctx) {
    throw new Error('useKotoduo debe utilizarse dentro de KotoduoProvider');
  }
  return ctx;
}
