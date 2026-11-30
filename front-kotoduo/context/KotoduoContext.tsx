'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { api, ApiError, refreshSession, setAccessToken } from '@/lib/api';
import {
  AlertaInsumo,
  AreaTaller,
  DashboardKpis,
  Insumo,
  LogAuditoria,
  NivelAlertaInsumo,
  OrdenTrabajo,
  PlantillaProducto,
  Usuario,
  VistaActiva,
} from '@/types';

export interface ToastNotificacion {
  id: string;
  tipo: 'success' | 'error' | 'warning' | 'info';
  titulo: string;
  mensaje: string;
}

interface KotoduoContextValue {
  hydrated: boolean;
  cargandoDatos: boolean;
  usuarioActual: Usuario | null;
  vistaActiva: VistaActiva;
  setVistaActiva: (vista: VistaActiva) => void;
  ordenes: OrdenTrabajo[];
  plantillas: PlantillaProducto[];
  insumos: Insumo[];
  alertasInsumos: AlertaInsumo[];
  logsAuditoria: LogAuditoria[];
  kpis: DashboardKpis | null;
  toasts: ToastNotificacion[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastNotificacion, 'id'>) => void;
  login: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; status?: number; retryAfter?: number; mensaje: string }>;
  logout: () => Promise<void>;
  recargarDatos: () => Promise<void>;
  crearOrden: (
    formData: FormData
  ) => Promise<{ ok: boolean; orden?: OrdenTrabajo; status?: number; error?: string }>;
  reemplazarArte: (
    ordenId: string,
    formData: FormData
  ) => Promise<{ ok: boolean; error?: string }>;
  aprobarArte: (ordenId: string) => Promise<void>;
  rechazarArte: (
    ordenId: string,
    observacion: string
  ) => Promise<{ ok: boolean; error?: string }>;
  avanzarEtapa: (
    ordenId: string
  ) => Promise<{ ok: boolean; status: number; mensaje: string }>;
  reportarAlertaInsumo: (payload: {
    insumo: string;
    nivel: NivelAlertaInsumo;
    nota?: string;
    area?: AreaTaller;
  }) => Promise<{ ok: boolean; error?: string }>;
  marcarAlertaComprada: (alertaId: string, cantidad?: number) => Promise<void>;
  descargarAuditoriaCsv: () => Promise<void>;
}

const KotoduoContext = createContext<KotoduoContextValue | undefined>(undefined);

export function KotoduoProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicLanding = pathname?.startsWith('/mi-pagina-web') ?? false;
  const sessionCheckedRef = useRef(false);

  const [hydrated, setHydrated] = useState(false);
  const [cargandoDatos, setCargandoDatos] = useState(false);
  const [usuarioActual, setUsuarioActual] = useState<Usuario | null>(null);
  const [vistaActiva, setVistaActiva] = useState<VistaActiva>('DASHBOARD');
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>([]);
  const [plantillas, setPlantillas] = useState<PlantillaProducto[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [alertasInsumos, setAlertasInsumos] = useState<AlertaInsumo[]>([]);
  const [logsAuditoria, setLogsAuditoria] = useState<LogAuditoria[]>([]);
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [toasts, setToasts] = useState<ToastNotificacion[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastNotificacion, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const cargarDatosParaUsuario = useCallback(async (user: Usuario) => {
    setCargandoDatos(true);
    try {
      const [ordenesData, plantillasData, insumosData, alertasData] =
        await Promise.all([
          api.getOrdenes(),
          api.getPlantillas(),
          api.getInsumos(),
          api.getAlertasInsumo(),
        ]);

      setOrdenes(ordenesData);
      setPlantillas(plantillasData);
      setInsumos(insumosData);
      setAlertasInsumos(alertasData);

      if (user.rol === 'ADMIN' || user.rol === 'VENDEDOR') {
        const kpisData = await api.getKpis();
        setKpis(kpisData);
      } else {
        setKpis(null);
      }

      if (user.rol === 'ADMIN') {
        const logsData = await api.getAuditoria();
        setLogsAuditoria(logsData);
      } else {
        setLogsAuditoria([]);
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.detail : 'Error cargando datos del servidor.';
      pushToast({ tipo: 'error', titulo: 'Error de sincronización', mensaje: msg });
    } finally {
      setCargandoDatos(false);
    }
  }, [pushToast]);

  // Restaurar sesión mediante cookie HttpOnly (/api/auth/refresh/) y registrar SW
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    if (isPublicLanding) {
      setHydrated(true);
      return;
    }

    if (sessionCheckedRef.current) return;
    sessionCheckedRef.current = true;

    let activo = true;
    (async () => {
      const sesion = await refreshSession();
      if (!activo) return;
      if (sesion) {
        setUsuarioActual(sesion.usuario);
        setVistaActiva(
          sesion.usuario.rol === 'OPERARIO' ? 'OPERARIO_PWA' : 'DASHBOARD'
        );
        await cargarDatosParaUsuario(sesion.usuario);
      }
      if (activo) setHydrated(true);
    })();

    return () => {
      activo = false;
    };
  }, [isPublicLanding, cargarDatosParaUsuario]);

  const recargarDatos = useCallback(async () => {
    if (!usuarioActual) return;
    await cargarDatosParaUsuario(usuarioActual);
  }, [usuarioActual, cargarDatosParaUsuario]);

  const login = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; status?: number; retryAfter?: number; mensaje: string }> => {
      try {
        const res = await api.login(email.trim().toLowerCase(), password);
        setUsuarioActual(res.usuario);
        setVistaActiva(
          res.usuario.rol === 'OPERARIO' ? 'OPERARIO_PWA' : 'DASHBOARD'
        );
        await cargarDatosParaUsuario(res.usuario);
        pushToast({
          tipo: 'info',
          titulo: `Bienvenido, ${res.usuario.nombre}`,
          mensaje: `Rol ${res.usuario.rol}${
            res.usuario.area ? ` · Estación ${res.usuario.area}` : ''
          }`,
        });
        return { ok: true, mensaje: 'Autenticación exitosa.' };
      } catch (err) {
        if (err instanceof ApiError) {
          return {
            ok: false,
            status: err.status,
            retryAfter: err.retryAfter,
            mensaje: err.detail,
          };
        }
        return {
          ok: false,
          mensaje: 'No se pudo conectar con el servidor backend.',
        };
      }
    },
    [cargarDatosParaUsuario, pushToast]
  );

  const logout = useCallback(async () => {
    await api.logout();
    setAccessToken(null);
    setUsuarioActual(null);
    setOrdenes([]);
    setInsumos([]);
    setAlertasInsumos([]);
    setLogsAuditoria([]);
    setKpis(null);
  }, []);

  const crearOrden = useCallback(
    async (
      formData: FormData
    ): Promise<{ ok: boolean; orden?: OrdenTrabajo; status?: number; error?: string }> => {
      try {
        const creada = await api.crearOrden(formData);
        await recargarDatos();
        pushToast({
          tipo: 'success',
          titulo: `Orden ${creada.codigo_ot} creada`,
          mensaje: 'Estado inicial PENDIENTE_DISENO · Esperando Quality Gate.',
        });
        return { ok: true, orden: creada };
      } catch (err) {
        const status = err instanceof ApiError ? err.status : 500;
        const msg = err instanceof ApiError ? err.detail : 'Error al crear la orden.';
        pushToast({ tipo: 'error', titulo: `Error HTTP ${status}`, mensaje: msg });
        return { ok: false, status, error: msg };
      }
    },
    [recargarDatos, pushToast]
  );

  const reemplazarArte = useCallback(
    async (
      ordenId: string,
      formData: FormData
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const actualizada = await api.reemplazarArte(ordenId, formData);
        await recargarDatos();
        pushToast({
          tipo: 'info',
          titulo: `Arte actualizado en ${actualizada.codigo_ot}`,
          mensaje: 'Enviado nuevamente a revisión en Quality Gate.',
        });
        return { ok: true };
      } catch (err) {
        const msg = err instanceof ApiError ? err.detail : 'Error al actualizar el arte.';
        pushToast({ tipo: 'error', titulo: 'Error al subir archivo', mensaje: msg });
        return { ok: false, error: msg };
      }
    },
    [recargarDatos, pushToast]
  );

  const aprobarArte = useCallback(
    async (ordenId: string) => {
      try {
        const actualizada = await api.aprobarArte(ordenId);
        await recargarDatos();
        pushToast({
          tipo: 'success',
          titulo: `${actualizada.codigo_ot} Aprobada`,
          mensaje: `Desbloqueada para estación ${actualizada.etapa_actual ?? 'INICIAL'}.`,
        });
      } catch (err) {
        const msg = err instanceof ApiError ? err.detail : 'Error al aprobar arte.';
        pushToast({ tipo: 'error', titulo: 'Error', mensaje: msg });
      }
    },
    [recargarDatos, pushToast]
  );

  const rechazarArte = useCallback(
    async (
      ordenId: string,
      observacion: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const actualizada = await api.rechazarArte(ordenId, observacion);
        await recargarDatos();
        pushToast({
          tipo: 'error',
          titulo: `${actualizada.codigo_ot} Rechazada`,
          mensaje: 'La orden permanece bloqueada para el taller.',
        });
        return { ok: true };
      } catch (err) {
        const msg = err instanceof ApiError ? err.detail : 'Error al rechazar arte.';
        return { ok: false, error: msg };
      }
    },
    [recargarDatos, pushToast]
  );

  const avanzarEtapa = useCallback(
    async (
      ordenId: string
    ): Promise<{ ok: boolean; status: number; mensaje: string }> => {
      try {
        const actualizada = await api.avanzarEtapa(ordenId);
        await recargarDatos();
        const msg =
          actualizada.estado_general === 'FINALIZADA'
            ? `${actualizada.codigo_ot} completada al 100%.`
            : `${actualizada.codigo_ot} avanzada a ${actualizada.etapa_actual}.`;
        pushToast({
          tipo: 'success',
          titulo:
            actualizada.estado_general === 'FINALIZADA'
              ? 'Orden Finalizada'
              : 'Etapa Completada',
          mensaje: msg,
        });
        return { ok: true, status: 200, mensaje: msg };
      } catch (err) {
        const status = err instanceof ApiError ? err.status : 500;
        const mensaje =
          err instanceof ApiError ? err.detail : 'Error al avanzar etapa.';
        pushToast({
          tipo: 'error',
          titulo: status === 409 ? 'HTTP 409 · Quality Gate' : `Error HTTP ${status}`,
          mensaje,
        });
        return { ok: false, status, mensaje };
      }
    },
    [recargarDatos, pushToast]
  );

  const reportarAlertaInsumo = useCallback(
    async (payload: {
      insumo: string;
      nivel: NivelAlertaInsumo;
      nota?: string;
      area?: AreaTaller;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const creada = await api.reportarAlertaInsumo(payload);
        await recargarDatos();
        pushToast({
          tipo: creada.nivel === 'CRITICO' ? 'error' : 'warning',
          titulo: `Alerta ${creada.nivel} registrada`,
          mensaje: `${creada.insumo_nombre} · Sugerido: ${creada.cantidad_sugerida} ${creada.unidad}.`,
        });
        return { ok: true };
      } catch (err) {
        const msg = err instanceof ApiError ? err.detail : 'No se pudo registrar la alerta.';
        pushToast({ tipo: 'error', titulo: 'Error', mensaje: msg });
        return { ok: false, error: msg };
      }
    },
    [recargarDatos, pushToast]
  );

  const marcarAlertaComprada = useCallback(
    async (alertaId: string, cantidad?: number) => {
      try {
        const res = await api.marcarAlertaComprada(alertaId, cantidad);
        await recargarDatos();
        pushToast({
          tipo: 'success',
          titulo: 'Compra registrada',
          mensaje: `+${res.cantidad_comprada} ${res.unidad} de ${res.insumo_nombre} sumados al stock.`,
        });
      } catch (err) {
        const msg = err instanceof ApiError ? err.detail : 'Error al registrar compra.';
        pushToast({ tipo: 'error', titulo: 'Error', mensaje: msg });
      }
    },
    [recargarDatos, pushToast]
  );

  const descargarAuditoriaCsv = useCallback(async () => {
    try {
      const blob = await api.descargarAuditoriaCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kotoduo_auditoria_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      const msg = err instanceof ApiError ? err.detail : 'Error al descargar CSV.';
      pushToast({ tipo: 'error', titulo: 'Exportación fallida', mensaje: msg });
    }
  }, [pushToast]);

  return (
    <KotoduoContext.Provider
      value={{
        hydrated,
        cargandoDatos,
        usuarioActual,
        vistaActiva,
        setVistaActiva,
        ordenes,
        plantillas,
        insumos,
        alertasInsumos,
        logsAuditoria,
        kpis,
        toasts,
        dismissToast,
        pushToast,
        login,
        logout,
        recargarDatos,
        crearOrden,
        reemplazarArte,
        aprobarArte,
        rechazarArte,
        avanzarEtapa,
        reportarAlertaInsumo,
        marcarAlertaComprada,
        descargarAuditoriaCsv,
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
