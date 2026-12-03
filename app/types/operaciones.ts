export type Rol = 'FISICO' | 'RUTAS' | 'PLANTA' | 'CALIDAD'
export interface Actor { id: number; nombre: string; rol: Rol }
export interface Acta {
  id: number; numero: string; cliente: string; estado: string; version: number
  orden: string | null; entrega_prevista: string | null; cumplimiento?: string; ruta?: string | null
}
export interface Linea {
  id: number; producto: string; lote: string; unidad: string; recibida: string
  esterilizada: string; alistada: string; version_avance: number
}
export interface Expediente extends Acta {
  orden_id: number | null
  salida_prevista: string | null; version_compromiso: number | null; ruta_id: number | null
  lineas: Linea[]
  movimientos: { id: number; linea_id: number; tipo: string; cantidad: string; cajas: number; actor: string; ocurrido_en: string }[]
}
export interface Cliente { id: number; nombre: string }
export interface ClienteDetalle extends Cliente {
  subclientes: Cliente[]
  contratos: { id: number; codigo: string }[]
}
export interface Ruta { id: number; nombre: string; fecha: string }
export interface Alerta {
  acta_id: number; acta: string; cliente: string; linea_id: number; producto: string; lote: string
  alistada: string; recibida: string; unidad: string; entrega_prevista: string; plazo: string; completitud: string
}
export interface FormatoVersion {
  id: number; codigo_formato: string; version: string; fecha_vigencia: string
  activo: boolean | number; observaciones_cambio: string
}
export interface EstadoDocumento {
  emitido: boolean; formato: { id: number; version: string }; siguiente: string | null; numero: string | null
}

export const roles: Record<Rol, string> = { FISICO: 'Operación física', RUTAS: 'Gestión de rutas', PLANTA: 'Producción', CALIDAD: 'Control de Calidad' }
export const etiqueta = (value: string) => ({
  RECIBIDA: 'Recibida', EN_PLANTA: 'En planta', EN_DESPACHO: 'En despacho', ENTREGADA: 'Entregada',
  VENCIDA: 'Vencida', HOY: 'Entrega hoy', MANANA: 'Entrega mañana',
  A_TIEMPO: 'A tiempo', TARDE: 'Entregada tarde', SIN_COMPROMISO: 'Sin compromiso',
  COMPLETO: 'Completo', PARCIAL: 'Parcial', PENDIENTE: 'Pendiente',
  INGRESO_DESPACHO: 'Ingreso a despacho', SALIDA_DESPACHO: 'Salida de despacho', ENTREGA: 'Entrega',
})[value] ?? value
export const dia = (value?: string | null) => value ? value.slice(0, 10).split('-').reverse().join('/') : 'Sin programar'
const formatoCantidad = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })
export const mostrarCantidad = (valor: string | number) => formatoCantidad.format(Number(valor))
