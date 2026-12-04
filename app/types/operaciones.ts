export type Rol = 'SUPERADMIN' | 'GERENTE' | 'FISICO' | 'RUTAS' | 'PLANTA' | 'COMERCIAL' | 'CALIDAD'
export const LINEAS_NEGOCIO = [
  'ESTERILIZACION INSTITUCIONAL',
  'ESTERILIZACION INDUSTRIAL',
  'LAVANDERIA INDUSTRIAL',
  'MANTENIMIENTO',
  'VENTA DE INSUMOS',
] as const
export type LineaNegocio = (typeof LINEAS_NEGOCIO)[number]
export const requiereOrden = (segmento?: string | null) =>
  !segmento || segmento === 'ESTERILIZACION INSTITUCIONAL'

export interface Actor { id: number; nombre: string; rol: Rol; admin?: boolean }
export interface Acta {
  id: number; numero: string; cliente: string; estado: string; version: number
  segmento_codigo?: string | null
  orden: string | null; entrega_prevista: string | null; cumplimiento?: string; ruta?: string | null
}
export interface Linea {
  id: number; producto: string; lote: string; unidad: string; recibida: string
  esterilizada: string; alistada: string; version_avance: number
}
export interface Expediente extends Acta {
  orden_id: number | null
  recibido_en?: string
  salida_prevista: string | null; version_compromiso: number | null; ruta_id: number | null
  salida_prevista_planta?: string | null
  salida_real_planta?: string | null
  diff_planta_vs_logistica?: number | null
  diff_real_vs_planta?: number | null
  diff_real_vs_logistica?: number | null
  lineas: Linea[]
  movimientos: { id: number; linea_id: number; tipo: string; cantidad: string; cajas: number; actor: string; ocurrido_en: string }[]
}
export interface Cliente { id: number; nombre: string; nit?: string | null }
export interface ClienteMaterial {
  id: number; subcliente_id: number | null; descripcion: string
  referencia: string | null; empaque: string | null
}
export interface ClienteDetalle extends Cliente {
  subclientes: Cliente[]
  contratos: { id: number; codigo: string }[]
  segmentos?: { codigo: string }[]
  materiales?: ClienteMaterial[]
}
export interface Ruta { id: number; nombre: string; tipo?: 'RECOGIDA' | 'ENTREGA'; fecha: string; hora_estimada?: string | null }
export interface Alerta {
  acta_id: number; acta: string; estado?: string; segmento_codigo?: string | null
  cliente: string; orden?: string | null; linea_id: number; producto: string; lote: string
  alistada: string; recibida: string; unidad: string; entrega_prevista: string
  dias_vencida?: number; plazo: string; completitud: string
}
export interface ColaProduccion {
  acta_id: number; acta: string; estado: string; version_acta?: number; segmento_codigo?: string | null
  cliente: string; orden: string | null; metodo: 'GAS' | 'VAPOR' | null
  linea_id: number; producto: string; lote: string; recibida: string; unidad: string
  esterilizada: string; alistada: string; version_avance: number
  salida_limite_logistica?: string | null
  salida_prevista_planta?: string | null
  diff_planta_vs_logistica?: number | null
  entrega_prevista: string | null; plazo: string; completitud: string
}
export interface FormatoVersion {
  id: number; codigo_formato: string; version: string; fecha_vigencia: string
  activo: boolean | number; observaciones_cambio: string
}
export interface CampoEsquema {
  key: string; label: string
  tipo: 'text' | 'number' | 'currency' | 'date' | 'time' | 'select' | 'checkbox' | 'textarea'
  requerido: boolean; soloLectura: boolean; colSpan: number
  opciones: string[] | null; valorPorDefecto: string | number | boolean | null; formula: string | null
}
export interface ColumnaTablaEsquema {
  key: string; label: string
  tipo: 'text' | 'number' | 'currency' | 'checkbox'
  requerido: boolean; ancho: string; formula: string | null
}
export interface SeccionEsquema {
  id: string; titulo: string
  tipo: 'formulario' | 'tabla_dinamica' | 'bloque_firmas' | 'resumen_totales'
  columnasGrid: number
  campos?: CampoEsquema[]
  columnasTabla?: ColumnaTablaEsquema[]
}
export interface EsquemaFormato {
  metadatos: { codigo: string; titulo: string; version: string; fechaVigencia: string }
  secciones: SeccionEsquema[]
}
export interface FormatoMaestro {
  id: string; codigo: string; nombre: string; modulo: string; activo: boolean | number
  version_vigente_id: string | null; version_vigente: string | null; fecha_vigencia: string | null; borradores: number
}
export interface FormatoVersionDinamica {
  id: string; formato_id: string; numero_version: string; fecha_vigencia: string
  estado: 'BORRADOR' | 'VIGENTE' | 'OBSOLETO'
  esquema_json: EsquemaFormato; plantilla_html: string; nota_cambio: string | null
  creado_por?: string | null; created_at?: string
}
export interface EstadoDocumento {
  emitido: boolean; formato: { id: number; version: string }; siguiente: string | null; numero: string | null
}
export interface Usuario {
  id: number; nombre: string; correo: string | null; rol: Rol; activo: boolean | number
}

export const roles: Record<Rol, string> = {
  SUPERADMIN: 'Superadministrador',
  GERENTE: 'Gerente',
  FISICO: 'Despacho',
  RUTAS: 'Logística',
  PLANTA: 'Producción',
  COMERCIAL: 'Comercial',
  CALIDAD: 'Control de Calidad',
}
export const etiqueta = (value: string) => ({
  RECIBIDA: 'Recibida', EN_PLANTA: 'En planta', EN_DESPACHO: 'En despacho', ENTREGADA: 'Entregada',
  VENCIDA: 'Vencida', HOY: 'Entrega hoy', MANANA: 'Entrega mañana',
  A_TIEMPO: 'A tiempo', TARDE: 'Entregada tarde', SIN_COMPROMISO: 'Sin compromiso',
  COMPLETO: 'Completo', PARCIAL: 'Parcial', PENDIENTE: 'Pendiente',
  INGRESO_DESPACHO: 'Ingreso a despacho', SALIDA_DESPACHO: 'Salida de despacho', ENTREGA: 'Entrega',
  'ESTERILIZACION INSTITUCIONAL': 'Esterilización institucional',
  'ESTERILIZACION INDUSTRIAL': 'Esterilización industrial',
  'LAVANDERIA INDUSTRIAL': 'Lavandería industrial',
  'MANTENIMIENTO': 'Mantenimiento',
  'VENTA DE INSUMOS': 'Venta de insumos',
})[value] ?? value
export const dia = (value?: string | null) => value ? value.slice(0, 10).split('-').reverse().join('/') : 'Sin programar'
export const fechaHoraBogota = (value?: string | null) => value
  ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bogota' }).format(new Date(value))
  : 'Pendiente'
export const deltaDias = (d?: number | null) => {
  if (d === null || d === undefined) return ''
  if (d === 0) return '0 días (a tiempo)'
  return d > 0 ? `+${d} ${d === 1 ? 'día' : 'días'} tarde` : `${d} ${d === -1 ? 'día' : 'días'} antes`
}
const formatoCantidad = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })
export const mostrarCantidad = (valor: string | number) => formatoCantidad.format(Number(valor))
