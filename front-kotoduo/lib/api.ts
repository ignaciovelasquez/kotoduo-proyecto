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
} from '@/types';

let accessToken: string | null = null;
let refreshPromise: Promise<LoginResponse | null> | null = null;

export interface LoginResponse {
  access: string;
  expires_in: number;
  usuario: Usuario;
}

export class ApiError extends Error {
  status: number;
  detail: string;
  retryAfter?: number;
  data?: Record<string, unknown>;

  constructor(
    status: number,
    detail: string,
    retryAfter?: number,
    data?: Record<string, unknown>
  ) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.retryAfter = retryAfter;
    this.data = data;
  }
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

function extractErrorMessage(
  payload: unknown,
  fallbackStatus: number
): { detail: string; data?: Record<string, unknown> } {
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.detail === 'string') {
      return { detail: obj.detail, data: obj };
    }
    const firstEntry = Object.entries(obj)[0];
    if (firstEntry) {
      const [campo, valor] = firstEntry;
      if (Array.isArray(valor) && typeof valor[0] === 'string') {
        return { detail: `${campo}: ${valor[0]}`, data: obj };
      }
      if (typeof valor === 'string') {
        return { detail: `${campo}: ${valor}`, data: obj };
      }
    }
    return { detail: `Error HTTP ${fallbackStatus}`, data: obj };
  }
  return { detail: `Error HTTP ${fallbackStatus}` };
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

export async function refreshSession(): Promise<LoginResponse | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/auth/refresh/', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        accessToken = null;
        return null;
      }
      const data = (await res.json()) as LoginResponse;
      accessToken = data.access;
      return data;
    } catch {
      accessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  isMultipart?: boolean;
  skipAuth?: boolean;
  retryOn401?: boolean;
}

async function apiFetch<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    isMultipart = false,
    skipAuth = false,
    retryOn401 = true,
  } = opts;

  const headers = new Headers();
  if (!isMultipart && body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (!skipAuth && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(path, {
    method,
    headers,
    credentials: 'include',
    body:
      body === undefined
        ? undefined
        : isMultipart
        ? (body as FormData)
        : JSON.stringify(body),
  });

  if (res.status === 401 && !skipAuth && retryOn401) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return apiFetch<T>(path, { ...opts, retryOn401: false });
    }
  }

  if (!res.ok) {
    const payload = await parseJsonSafe(res);
    const retryHeader = res.headers.get('Retry-After');
    const retryAfter = retryHeader ? parseInt(retryHeader, 10) : undefined;
    const { detail, data } = extractErrorMessage(payload, res.status);
    throw new ApiError(
      res.status,
      detail,
      Number.isNaN(retryAfter) ? undefined : retryAfter,
      data
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  // Auth
  login: async (email: string, password: string): Promise<LoginResponse> => {
    const data = await apiFetch<LoginResponse>('/api/auth/login/', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
      retryOn401: false,
    });
    accessToken = data.access;
    return data;
  },

  logout: async (): Promise<void> => {
    try {
      await apiFetch<void>('/api/auth/logout/', {
        method: 'POST',
        skipAuth: true,
        retryOn401: false,
      });
    } finally {
      accessToken = null;
    }
  },

  me: () => apiFetch<Usuario>('/api/auth/me/'),

  // Dashboard & Plantillas
  getKpis: () => apiFetch<DashboardKpis>('/api/dashboard/kpis/'),
  getPlantillas: () => apiFetch<PlantillaProducto[]>('/api/plantillas/'),

  // Órdenes
  getOrdenes: (params?: Record<string, string>) => {
    const qs = params ? new URLSearchParams(params).toString() : '';
    return apiFetch<OrdenTrabajo[]>(`/api/ordenes/${qs ? `?${qs}` : ''}`);
  },

  crearOrden: (formData: FormData) =>
    apiFetch<OrdenTrabajo>('/api/ordenes/', {
      method: 'POST',
      body: formData,
      isMultipart: true,
    }),

  reemplazarArte: (ordenId: string, formData: FormData) =>
    apiFetch<OrdenTrabajo>(`/api/ordenes/${ordenId}/arte/`, {
      method: 'POST',
      body: formData,
      isMultipart: true,
    }),

  aprobarArte: (ordenId: string) =>
    apiFetch<OrdenTrabajo>(`/api/ordenes/${ordenId}/aprobar/`, {
      method: 'POST',
    }),

  rechazarArte: (ordenId: string, observacion_rechazo: string) =>
    apiFetch<OrdenTrabajo>(`/api/ordenes/${ordenId}/rechazar/`, {
      method: 'POST',
      body: { observacion_rechazo },
    }),

  avanzarEtapa: (ordenId: string) =>
    apiFetch<OrdenTrabajo>(`/api/ordenes/${ordenId}/avanzar/`, {
      method: 'PATCH',
    }),

  // Insumos & Alertas
  getInsumos: () => apiFetch<Insumo[]>('/api/insumos/'),
  getAlertasInsumo: () => apiFetch<AlertaInsumo[]>('/api/alertas-insumo/'),

  reportarAlertaInsumo: (payload: {
    insumo: string;
    nivel: NivelAlertaInsumo;
    nota?: string;
    area?: AreaTaller;
  }) =>
    apiFetch<AlertaInsumo>('/api/alertas-insumo/', {
      method: 'POST',
      body: payload,
    }),

  marcarAlertaComprada: (alertaId: string, cantidad?: number) =>
    apiFetch<AlertaInsumo>(`/api/alertas-insumo/${alertaId}/comprar/`, {
      method: 'POST',
      body: cantidad !== undefined ? { cantidad } : {},
    }),

  // Auditoría
  getAuditoria: () => apiFetch<LogAuditoria[]>('/api/auditoria/'),

  descargarAuditoriaCsv: async (): Promise<Blob> => {
    const doFetch = () =>
      fetch('/api/auditoria/exportar/', {
        method: 'GET',
        credentials: 'include',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });

    let res = await doFetch();
    if (res.status === 401) {
      const refreshed = await refreshSession();
      if (refreshed) res = await doFetch();
    }
    if (!res.ok) {
      throw new ApiError(res.status, 'No se pudo exportar el registro CSV.');
    }
    return res.blob();
  },
};
