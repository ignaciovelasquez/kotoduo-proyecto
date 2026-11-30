export type RolUsuario = 'ADMIN' | 'VENDEDOR' | 'OPERARIO';

export type AreaTaller =
  | 'CORTE'
  | 'SUBLIMACION'
  | 'BORDADO'
  | 'CONFECCION'
  | 'LETREROS'
  | 'EMPAQUE';

export type EstadoGeneralOrden =
  | 'PENDIENTE_DISENO'
  | 'DISENO_RECHAZADO'
  | 'EN_PRODUCCION'
  | 'FINALIZADA';

export type EstadoAprobacion = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';

export type EstadoEtapa = 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADA';

export type SemaforoAtraso =
  | 'A_TIEMPO'
  | 'EN_RIESGO'
  | 'ATRASADO'
  | 'COMPLETADA';

export type NivelAlertaInsumo = 'BAJO' | 'CRITICO';

export type EstadoAlertaInsumo = 'ACTIVA' | 'COMPRADA';

export type VistaActiva =
  | 'DASHBOARD'
  | 'CREAR_ORDEN'
  | 'QUALITY_GATE'
  | 'OPERARIO_PWA'
  | 'INSUMOS';

export interface Usuario {
  id: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
  area: AreaTaller | null;
}

export interface PlantillaEtapa {
  secuencia: number;
  area: AreaTaller;
  tiempo_estandar_min: number;
}

export interface PlantillaProducto {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  etapas: PlantillaEtapa[];
}

export interface DisenoArte {
  nombre_archivo: string;
  mime_type: string;
  tamano_bytes: number;
  url: string;
  sanity_asset_id: string;
  almacenamiento: 'SANITY' | 'LOCAL';
  estado_aprobacion: EstadoAprobacion;
  observacion_rechazo: string;
  revisado_por: string | null;
  revisado_en: string | null;
  subido_por: string | null;
}

export interface EtapaOrden {
  id: string;
  secuencia: number;
  area: AreaTaller;
  estado_etapa: EstadoEtapa;
  tiempo_estandar_min: number;
  inicio_ts: string | null;
  fin_ts: string | null;
  duracion_min: number | null;
}

export interface OrdenTrabajo {
  id: string;
  codigo_ot: string;
  cliente: string;
  cantidad: number;
  estado_general: EstadoGeneralOrden;
  plantilla: {
    id: string;
    codigo: string;
    nombre: string;
  };
  fecha_entrega: string | null;
  notas_tecnicas: string;
  creador: string;
  created_at: string;
  arte: DisenoArte | null;
  etapas: EtapaOrden[];
  etapa_actual: AreaTaller | null;
  semaforo: SemaforoAtraso;
}

export interface Insumo {
  id: string;
  nombre: string;
  unidad: string;
  stock_actual: number;
  demanda_cola: number;
  reposicion_sugerida: number;
}

export interface DesgloseConsumoOrden {
  orden: string;
  cliente: string;
  unidades: number;
  consumo_por_unidad: number;
  consumo_estimado: number;
}

export interface AlertaInsumo {
  id: string;
  insumo: string;
  insumo_nombre: string;
  unidad: string;
  stock_actual: number;
  area: AreaTaller;
  nivel: NivelAlertaInsumo;
  estado: EstadoAlertaInsumo;
  cantidad_sugerida: number;
  desglose: DesgloseConsumoOrden[];
  nota: string;
  reportada_por: string;
  created_at: string;
  comprada_por: string | null;
  comprada_en: string | null;
  cantidad_comprada: number | null;
}

export interface LogAuditoria {
  id: string;
  timestamp_utc: string;
  usuario_email: string | null;
  usuario_rol: RolUsuario | null;
  accion: string;
  orden_codigo: string | null;
  detalle: string;
  ip_origen: string | null;
}

export interface DashboardKpis {
  ordenes_activas: number;
  artes_pendientes: number;
  alertas_criticas_stock: number;
  tiempo_promedio_etapa_min: number;
  tiempo_promedio_por_area_min: Record<string, number>;
}
