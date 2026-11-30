export type RolUsuario = 'ADMIN' | 'VENDEDOR' | 'OPERARIO';

export type AreaTaller = 'CORTE' | 'SUBLIMACION' | 'BORDADO' | 'TERMINACIONES';

export type LineaProducto =
  | 'Confección Deportiva'
  | 'Bordado Industrial'
  | 'Estampado / Sublimación'
  | 'Letreros Gran Formato';

export type EstadoAprobacion = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';

export type SemaforoAtraso = 'A_TIEMPO' | 'EN_RIESGO' | 'ATRASADO';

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
  nombre: string;
  email: string;
  rol: RolUsuario;
  cargo: string;
  id_area?: AreaTaller;
  passwordDemo: string;
}

export interface EtapaOrden {
  area: AreaTaller;
  estado: 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA';
  completadaEn?: string;
  completadaPor?: string;
  duracionMinutos?: number;
}

export interface ArchivoArte {
  nombre: string;
  extension: string;
  tamanoKb: number;
  subidoEn: string;
  subidoPor: string;
  especificaciones: string;
}

export interface OrdenTrabajo {
  id: string;
  codigo: string;
  cliente: string;
  lineaProducto: LineaProducto;
  cantidad: number;
  etapas: EtapaOrden[];
  etapaActualIndex: number;
  finalizada: boolean;
  estadoAprobacion: EstadoAprobacion;
  observacionRechazo?: string;
  archivoArte: ArchivoArte;
  semaforo: SemaforoAtraso;
  fechaEntrega: string;
  creadaEn: string;
  creadaPor: string;
  notasTecnicas?: string;
}

export interface ReglaConsumoInsumo {
  lineaProducto: LineaProducto;
  areaConsumo: AreaTaller;
  factorPorUnidad: number;
}

export interface InsumoCatalogo {
  id: string;
  nombre: string;
  unidad: string;
  stockActual: number;
  loteMinimo: number;
  areaPrincipal: AreaTaller;
  reglasConsumo: ReglaConsumoInsumo[];
}

export interface AlertaInsumo {
  id: string;
  insumoId: string;
  insumoNombre: string;
  unidad: string;
  nivel: NivelAlertaInsumo;
  estado: EstadoAlertaInsumo;
  areaReporta: AreaTaller;
  reportadaPor: string;
  reportadaEn: string;
  nota?: string;
  compradaPor?: string;
  compradaEn?: string;
  cantidadComprada?: number;
}

export interface LogAuditoria {
  id: string;
  timestamp: string;
  usuario: string;
  rol: RolUsuario;
  accion: string;
  ordenCodigo: string;
  detalle: string;
  tipo: 'INFO' | 'APROBACION' | 'RECHAZO' | 'PRODUCCION' | 'INSUMO' | 'SEGURIDAD';
}

export interface DesgloseConsumoOrden {
  codigo: string;
  cliente: string;
  cantidad: number;
  factorPorUnidad: number;
  consumoEstimado: number;
}

export interface CalculoReposicion {
  demandaColaActiva: number;
  margenSeguridad: number;
  demandaTotal: number;
  stockActual: number;
  reposicionMinimaSugerida: number;
  ordenesEnCola: DesgloseConsumoOrden[];
}
