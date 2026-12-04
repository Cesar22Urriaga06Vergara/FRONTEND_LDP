<script setup lang="ts">
import { deltaDias, dia, etiqueta, fechaHoraBogota, mostrarCantidad, requiereOrden } from '~/types/operaciones'
import type { Expediente, Rol, Ruta } from '~/types/operaciones'
import { errorVisible } from '~/stores/sesion'

const props = defineProps<{ acta: Expediente; rol: Rol; rutas: Ruta[] }>()
const emit = defineEmits<{ cambio: []; volver: [] }>()
const sesion = useSesion()

const error = ref('')
const ok = ref('')
const busy = ref(false)
const metodo = ref('GAS')
const numeroOrden = ref('')
const salida = ref('')
const salidaPlanta = ref('')
const entrega = ref('')
const ruta = ref<number>()
const lineaId = ref<number>()
const esterilizada = ref('')
const alistada = ref('')
const tipo = ref('INGRESO_DESPACHO')
const cantidad = ref('')
const cajas = ref(0)
const contraparte = ref('')

const linea = computed(() => props.acta.lineas.find(l => l.id === lineaId.value))
const base = computed(() => '/actas/' + props.acta.id)
const abierta = computed(() => ['EN_PLANTA', 'EN_DESPACHO'].includes(props.acta.estado))

const necesitaOrden = computed(() => requiereOrden(props.acta.segmento_codigo))

const pasoActual = computed(() => {
  if (props.acta.estado === 'ENTREGADA') return necesitaOrden.value ? 5 : 4
  if (props.acta.estado === 'EN_DESPACHO') return necesitaOrden.value ? 4 : 3
  if (props.acta.estado === 'EN_PLANTA') return necesitaOrden.value ? 3 : 2
  if (props.acta.orden_id) return 2
  return 1
})

const pasos = computed(() => necesitaOrden.value
  ? [
      { n: 1, titulo: 'Recepción (AS)', detalle: 'Despacho' },
      { n: 2, titulo: 'Orden (OS)', detalle: 'Logística' },
      { n: 3, titulo: 'Producción', detalle: 'Planta' },
      { n: 4, titulo: 'Salida', detalle: 'Despacho' },
      { n: 5, titulo: 'Entrega', detalle: 'Cierre' },
    ]
  : [
      { n: 1, titulo: 'Recepción (AS)', detalle: 'Despacho' },
      { n: 2, titulo: 'Producción', detalle: 'Planta' },
      { n: 3, titulo: 'Salida', detalle: 'Despacho' },
      { n: 4, titulo: 'Entrega', detalle: 'Cierre' },
    ])

function pctLinea(valor: string | number, total: string | number) {
  const t = Number(total)
  if (!t) return 0
  return Math.min(100, Math.round((Number(valor) / t) * 100))
}

function claseEstado(estado: string) {
  switch (estado) {
    case 'RECIBIDA': return 'bg-[#fda83a] text-[#04323a]'
    case 'EN_PLANTA': return 'bg-[#1eb9bc] text-[#04323a]'
    case 'EN_DESPACHO': return 'bg-[#fa5924] text-white'
    case 'ENTREGADA': return 'bg-white text-[#064852]'
    default: return 'bg-white/20 text-white'
  }
}

function claseMovimiento(t: string) {
  switch (t) {
    case 'INGRESO_DESPACHO': return 'bg-[#dff7f7] text-[#0c6668]'
    case 'SALIDA_DESPACHO': return 'tag--amber'
    case 'ENTREGA': return 'bg-[#064852] text-white'
    default: return ''
  }
}

watch(() => props.acta, (acta) => {
  salida.value = acta.salida_prevista?.slice(0, 10) ?? ''
  salidaPlanta.value = acta.salida_prevista_planta?.slice(0, 10) ?? ''
  entrega.value = acta.entrega_prevista?.slice(0, 10) ?? ''
  ruta.value = acta.ruta_id ?? undefined
  if (!acta.lineas.some(l => l.id === lineaId.value)) lineaId.value = acta.lineas[0]?.id
}, { immediate: true })

watch(linea, (l) => {
  esterilizada.value = String(l?.esterilizada ?? '0')
  alistada.value = String(l?.alistada ?? '0')
}, { immediate: true })

async function mutar(path: string, method: 'POST' | 'PUT', body: object, mensajeOk: string) {
  busy.value = true
  error.value = ''
  ok.value = ''
  try {
    await sesion.api(base.value + path, { method, body })
    cantidad.value = ''
    cajas.value = 0
    contraparte.value = ''
    ok.value = mensajeOk
    emit('cambio')
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}
</script>

<template>
  <section class="panel overflow-hidden text-left">
    <!-- Encabezado corporativo del expediente -->
    <div class="bg-gradient-to-r from-[#04323a] via-[#064852] to-[#107d7f] px-5 py-5 text-white sm:px-7">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-1.5">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/20"
            @click="emit('volver')"
          >
            ← Volver al listado
          </button>
          <h2 class="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Acta {{ acta.numero }} · {{ acta.cliente }}
          </h2>
          <div class="flex flex-wrap items-center gap-3 text-xs text-[#cdeeee]">
            <span v-if="acta.segmento_codigo">
              Línea: <strong class="text-white">{{ etiqueta(acta.segmento_codigo) }}</strong>
            </span>
            <span v-if="acta.segmento_codigo">·</span>
            <span>
              Orden: <strong class="text-white">{{ necesitaOrden ? (acta.orden ?? (acta.orden_id ? 'En borrador' : 'Pendiente')) : 'No aplica (solo Acta)' }}</strong>
            </span>
            <span>·</span>
            <span>
              Entrega prevista: <strong class="tabular-nums text-[#f9bb58]">{{ dia(acta.entrega_prevista) }}</strong>
            </span>
          </div>
        </div>

        <span class="rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide shadow-sm" :class="claseEstado(acta.estado)">
          {{ etiqueta(acta.estado) }}
        </span>
      </div>
    </div>

    <div class="space-y-6 p-5 sm:p-7">
      <!-- Línea de progreso operativa -->
      <ol aria-label="Secuencia operativa del expediente" class="grid gap-2" :class="necesitaOrden ? 'sm:grid-cols-5' : 'sm:grid-cols-4'">
        <li
          v-for="p in pasos"
          :key="p.n"
          class="rounded-xl border px-3.5 py-2.5 transition"
          :class="p.n < pasoActual
            ? 'border-[#9edbdb] bg-[#eefafa] text-[#064852]'
            : p.n === pasoActual
              ? 'border-[#fa5924] text-white shadow-sm'
              : 'border-[#dce7e7] bg-[#f8fbfb] text-[#6d8789]'"
          :style="p.n === pasoActual ? 'background: var(--grad-naranja);' : undefined"
        >
          <p class="text-[11px] font-bold uppercase tracking-wide opacity-85">Paso {{ p.n }} · {{ p.detalle }}</p>
          <p class="mt-0.5 text-sm font-bold">{{ p.titulo }}</p>
        </li>
      </ol>

      <!-- Líneas de recepción y avance (Desktop) -->
      <div class="space-y-2">
        <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Productos y avance por lote</h3>
        <div class="table-wrap hidden rounded-xl border border-[#d6e4e3] md:block" tabindex="0">
          <table aria-label="Líneas de recepción y avance">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Lote</th>
                <th>Recibida</th>
                <th>Esterilizada</th>
                <th>Alistada</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in acta.lineas" :key="l.id">
                <td class="font-semibold text-[#122a2e]">{{ l.producto }}</td>
                <td class="font-medium tabular-nums text-[#064852]">{{ l.lote }}</td>
                <td class="font-bold tabular-nums text-[#064852]">{{ mostrarCantidad(l.recibida) }} {{ l.unidad }}</td>
                <td class="w-40 tabular-nums">
                  <div class="flex items-center justify-between text-xs font-semibold text-[#107d7f]">
                    <span>{{ mostrarCantidad(l.esterilizada) }}</span>
                    <span>{{ pctLinea(l.esterilizada, l.recibida) }}%</span>
                  </div>
                  <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#def4f5]">
                    <div class="h-full rounded-full" style="background: var(--grad-aguamarina);" :style="{ width: pctLinea(l.esterilizada, l.recibida) + '%' }" />
                  </div>
                </td>
                <td class="w-40 tabular-nums">
                  <div class="flex items-center justify-between text-xs font-semibold text-[#d94111]">
                    <span>{{ mostrarCantidad(l.alistada) }}</span>
                    <span>{{ pctLinea(l.alistada, l.recibida) }}%</span>
                  </div>
                  <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#fde8e0]">
                    <div class="h-full rounded-full" style="background: var(--grad-naranja);" :style="{ width: pctLinea(l.alistada, l.recibida) + '%' }" />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Líneas en móvil -->
        <div class="grid gap-3 md:hidden">
          <div v-for="l in acta.lineas" :key="l.id" class="space-y-2 rounded-xl border border-[#d6e4e3] bg-[#fafdfd] p-3.5 text-xs">
            <p class="font-bold text-[#064852]">{{ l.producto }}</p>
            <p class="text-[#516b6e]">Lote: <strong class="text-[#122a2e]">{{ l.lote }}</strong> · Recibida: <strong class="tabular-nums text-[#064852]">{{ mostrarCantidad(l.recibida) }} {{ l.unidad }}</strong></p>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <div>
                <p class="font-semibold text-[#107d7f]">Esterilizada: {{ mostrarCantidad(l.esterilizada) }}</p>
                <div class="mt-1 h-1.5 rounded-full bg-[#def4f5]"><div class="h-full rounded-full bg-[#1eb9bc]" :style="{ width: pctLinea(l.esterilizada, l.recibida) + '%' }" /></div>
              </div>
              <div>
                <p class="font-semibold text-[#d94111]">Alistada: {{ mostrarCantidad(l.alistada) }}</p>
                <div class="mt-1 h-1.5 rounded-full bg-[#fde8e0]"><div class="h-full rounded-full bg-[#fa5924]" :style="{ width: pctLinea(l.alistada, l.recibida) + '%' }" /></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p v-if="ok" class="rounded-lg border border-[#9edbdb] bg-[#eefafa] px-4 py-2.5 text-xs font-semibold text-[#064852]" role="status">
        {{ ok }}
      </p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <!-- Control de tiempos entre áreas (Logística vs Producción vs Real Despacho) -->
      <div class="grid gap-3 rounded-xl border border-[#d6e4e3] bg-[#f8fcfc] p-4 sm:grid-cols-3">
        <div class="rounded-lg border border-[#f4d6a8] bg-white p-3">
          <p class="text-[11px] font-bold uppercase tracking-wide text-[#b45309]">Límite Logística</p>
          <p class="mt-1 text-sm font-bold tabular-nums text-[#064852]">Salida: {{ dia(acta.salida_prevista) }}</p>
          <p class="text-xs tabular-nums text-[#516b6e]">Entrega: {{ dia(acta.entrega_prevista) }}</p>
        </div>
        <div class="rounded-lg border border-[#bfe4e5] bg-white p-3">
          <p class="text-[11px] font-bold uppercase tracking-wide text-[#107d7f]">Prevista Producción</p>
          <p class="mt-1 text-sm font-bold tabular-nums text-[#064852]">{{ dia(acta.salida_prevista_planta) }}</p>
          <p v-if="acta.diff_planta_vs_logistica !== null && acta.diff_planta_vs_logistica !== undefined" class="text-xs font-semibold" :class="acta.diff_planta_vs_logistica > 0 ? 'text-[#c22710]' : 'text-[#0c6668]'">
            vs Logística: {{ deltaDias(acta.diff_planta_vs_logistica) }}
          </p>
        </div>
        <div class="rounded-lg border border-[#d6e4e3] bg-white p-3">
          <p class="text-[11px] font-bold uppercase tracking-wide text-[#064852]">Salida Real (Despacho)</p>
          <p class="mt-1 text-sm font-bold tabular-nums text-[#064852]">{{ fechaHoraBogota(acta.salida_real_planta) }}</p>
          <p v-if="acta.diff_real_vs_logistica !== null && acta.diff_real_vs_logistica !== undefined" class="text-xs font-semibold" :class="acta.diff_real_vs_logistica > 0 ? 'text-[#c22710]' : 'text-[#0c6668]'">
            vs Logística: {{ deltaDias(acta.diff_real_vs_logistica) }}
          </p>
        </div>
      </div>

      <!-- Acción: Control de llegada física (Despacho) y envío a Planta (Despacho / Logística / SUPERADMIN) -->
      <div
        v-if="(rol === 'FISICO' || rol === 'RUTAS' || rol === 'SUPERADMIN') && acta.estado === 'RECIBIDA' && (!necesitaOrden || acta.orden_id)"
        class="space-y-3 rounded-xl border border-[#bfe4e5] bg-[#f2fbfb] p-4 sm:p-5"
      >
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Control de entrada · {{ rol === 'RUTAS' ? 'Logística' : 'Despacho' }}</p>
          <h3 class="text-base font-bold text-[#064852]">Decisión de paso a Planta</h3>
          <p class="mt-1 text-xs text-[#516b6e]">
            El expediente permanece en Recibida hasta que Despacho o Logística decidan enviarlo a Producción.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            v-if="rol === 'FISICO' || rol === 'SUPERADMIN'"
            type="button"
            class="btn-outline !text-xs"
            :disabled="busy"
            @click="mutar('/recibir', 'POST', { version: acta.version }, 'Hora real de llegada sellada en el acta (permanece en Recibida).')"
          >
            {{ busy ? 'Sellando…' : 'Sellar hora de llegada física' }}
          </button>
          <button
            type="button"
            class="btn !text-xs"
            :disabled="busy"
            @click="mutar('/planta', 'POST', { version: acta.version }, 'Expediente enviado a Planta.')"
          >
            {{ busy ? 'Enviando a Planta…' : 'Enviar a Planta' }}
          </button>
        </div>
      </div>

      <!-- Aviso para FISICO cuando el expediente es Institucional y aún no tiene Orden de Logística -->
      <div
        v-if="necesitaOrden && !acta.orden_id && rol === 'FISICO' && acta.estado === 'RECIBIDA'"
        class="rounded-xl border border-[#f4d6a8] bg-[#fffcf5] px-4 py-3 text-xs text-[#7c341a]"
      >
        <strong>Pendiente de Orden (R-ES-02):</strong> Este expediente es de Esterilización Institucional. Logística debe registrar la Orden de Esterilización física para poder ingresarlo a Planta.
      </div>

      <!-- Acción: Crear orden de esterilización (RUTAS / SUPERADMIN) cuando no existe aún -->
      <form
        v-if="necesitaOrden && !acta.orden_id && (rol === 'RUTAS' || rol === 'SUPERADMIN') && acta.estado === 'RECIBIDA'"
        class="space-y-3 rounded-xl border border-[#bfe4e5] bg-[#f2fbfb] p-4 sm:p-5"
        @submit.prevent="mutar('/orden', 'POST', { numero: numeroOrden.trim(), metodo, version: acta.version }, 'Orden de esterilización creada (permanece en Recibida hasta enviarla a Planta).')"
      >
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Paso 2 · Logística</p>
          <h3 class="text-base font-bold text-[#064852]">Crear orden de esterilización (R-ES-02)</h3>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <label>
            Consecutivo físico de la Orden (talonario) *
            <input v-model="numeroOrden" maxlength="40" placeholder="Ej. 4582" required>
          </label>
          <label>
            Método de esterilización
            <select v-model="metodo">
              <option value="GAS">Gas (EtO)</option>
              <option value="VAPOR">Vapor</option>
            </select>
          </label>
        </div>
        <button class="btn !text-xs" :disabled="busy">{{ busy ? 'Creando orden…' : 'Crear orden (R-ES-02)' }}</button>
      </form>

      <!-- Acción: Fecha prevista de salida de Planta (solo PLANTA / SUPERADMIN) -->
      <form
        v-if="abierta && (rol === 'PLANTA' || rol === 'SUPERADMIN')"
        class="space-y-3 rounded-xl border border-[#bfe4e5] bg-[#f2fbfb] p-4 sm:p-5"
        @submit.prevent="mutar('/plan-planta', 'PUT', { salida_prevista_planta: salidaPlanta, version: acta.version }, 'Fecha prevista de salida de Planta guardada.')"
      >
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Programación · Producción</p>
          <h3 class="text-base font-bold text-[#064852]">Fecha prevista de salida de Planta</h3>
        </div>
        <div class="flex flex-wrap items-end gap-3">
          <label class="w-52">
            Salida prevista de Planta *
            <input v-model="salidaPlanta" type="date" required>
          </label>
          <button class="btn-teal !text-xs" :disabled="busy">{{ busy ? 'Guardando…' : 'Guardar fecha de Planta' }}</button>
        </div>
      </form>

      <!-- Acción: Programar compromiso y ruta (RUTAS / SUPERADMIN) -->
      <form
        v-if="(rol === 'RUTAS' || rol === 'SUPERADMIN') && acta.estado !== 'ENTREGADA'"
        class="space-y-3 rounded-xl border border-[#f4d6a8] bg-[#fffcf5] p-4 sm:p-5"
        @submit.prevent="mutar('/compromiso', 'PUT', { salida_prevista: salida, entrega_prevista: entrega, ruta_id: ruta, version: acta.version_compromiso ?? 0 }, 'Compromiso de entrega y ruta guardados.')"
      >
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-[#b45309]">Programación · Logística</p>
          <h3 class="text-base font-bold text-[#064852]">Programar salida y entrega</h3>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          <label>Salida prevista<input v-model="salida" type="date" required></label>
          <label>Entrega prevista<input v-model="entrega" type="date" :min="salida" required></label>
          <label>
            Ruta asignada
            <select v-model="ruta">
              <option :value="undefined">Sin asignar</option>
              <option v-for="r in rutas" :key="r.id" :value="r.id">{{ r.nombre }} · {{ dia(r.fecha) }}</option>
            </select>
          </label>
        </div>
        <button class="btn-teal !text-xs" :disabled="busy">{{ busy ? 'Guardando…' : 'Guardar compromiso' }}</button>
      </form>

      <!-- Acciones operativas por línea (PLANTA / FISICO / RUTAS / SUPERADMIN) -->
      <div v-if="abierta && (rol === 'PLANTA' || rol === 'FISICO' || rol === 'RUTAS' || rol === 'SUPERADMIN')" class="space-y-4 rounded-xl border border-[#f5d0c4] bg-[#fffaf8] p-4 sm:p-5">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-[#fa5924]">Operación por lote</p>
          <h3 class="text-base font-bold text-[#064852]">
            {{ rol === 'PLANTA' ? 'Reportar avance de producción' : rol === 'RUTAS' ? 'Registrar entrega final al cliente' : 'Registrar movimiento físico de despacho' }}
          </h3>
        </div>

        <label>
          Seleccionar línea / lote
          <select v-model="lineaId">
            <option v-for="l in acta.lineas" :key="l.id" :value="l.id">{{ l.producto }} · Lote {{ l.lote }}</option>
          </select>
        </label>

        <form
          v-if="linea && (rol === 'PLANTA' || rol === 'SUPERADMIN')"
          class="space-y-3 rounded-lg border border-[#cde6e6] bg-white p-4"
          @submit.prevent="mutar('/lineas/' + linea.id + '/avance', 'PUT', { esterilizada, alistada, version: linea.version_avance }, 'Avance de planta actualizado.')"
        >
          <p class="text-xs font-bold uppercase tracking-wide text-[#107d7f]">Avance acumulado en Planta</p>
          <div class="grid gap-3 sm:grid-cols-2">
            <label>Cantidad esterilizada<input v-model="esterilizada" inputmode="decimal" required></label>
            <label>Cantidad alistada<input v-model="alistada" inputmode="decimal" required></label>
          </div>
          <button class="btn-teal !text-xs" :disabled="busy">{{ busy ? 'Guardando…' : 'Guardar avance' }}</button>
        </form>

        <form
          v-if="linea && (rol === 'FISICO' || rol === 'RUTAS' || rol === 'SUPERADMIN')"
          class="space-y-3 rounded-lg border border-[#f5d0c4] bg-white p-4"
          @submit.prevent="mutar('/lineas/' + linea.id + '/movimientos', 'POST', { tipo: rol === 'RUTAS' ? 'ENTREGA' : tipo, cantidad, cajas, contraparte: contraparte || undefined, version: acta.version }, 'Movimiento físico registrado.')"
        >
          <p class="text-xs font-bold uppercase tracking-wide text-[#d94111]">
            {{ rol === 'RUTAS' ? 'Entrega final en institución (Logística)' : 'Movimiento físico de Despacho / Entrega' }}
          </p>
          <div class="grid gap-3 sm:grid-cols-2">
            <label v-if="rol !== 'RUTAS'">
              Tipo de movimiento
              <select v-model="tipo">
                <option value="INGRESO_DESPACHO">Ingreso a despacho</option>
                <option value="SALIDA_DESPACHO">Salida de planta</option>
                <option value="ENTREGA">Entrega al cliente (ventanilla)</option>
              </select>
            </label>
            <label>Cantidad<input v-model="cantidad" inputmode="decimal" required></label>
            <label>Cajas<input v-model.number="cajas" type="number" min="0" step="1" required></label>
            <label>
              Contraparte {{ (rol === 'RUTAS' || tipo === 'ENTREGA') ? '*' : '(opcional)' }}
              <input v-model="contraparte" maxlength="160" :required="rol === 'RUTAS' || tipo === 'ENTREGA'" placeholder="Nombre de quien recibe">
            </label>
          </div>
          <button class="btn !text-xs" :disabled="busy">{{ busy ? 'Registrando…' : (rol === 'RUTAS' ? 'Confirmar entrega final' : 'Registrar movimiento') }}</button>
        </form>
      </div>

      <!-- Historial de movimientos físicos -->
      <div v-if="acta.movimientos.length" class="space-y-2">
        <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Historial de movimientos físicos</h3>
        <div class="table-wrap rounded-xl border border-[#d6e4e3]" tabindex="0">
          <table aria-label="Historial de movimientos físicos">
            <thead>
              <tr>
                <th>Movimiento</th>
                <th>Lote</th>
                <th>Cantidad</th>
                <th>Cajas</th>
                <th>Registrado por</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in acta.movimientos" :key="m.id">
                <td><span class="tag" :class="claseMovimiento(m.tipo)">{{ etiqueta(m.tipo) }}</span></td>
                <td class="font-medium tabular-nums text-[#064852]">{{ acta.lineas.find(l => l.id === m.linea_id)?.lote }}</td>
                <td class="font-bold tabular-nums">{{ mostrarCantidad(m.cantidad) }}</td>
                <td class="tabular-nums">{{ m.cajas }}</td>
                <td class="text-[#516b6e]">{{ m.actor }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Panel Documental -->
      <DocumentosPanel :key="acta.id" :acta="acta.id" :con-orden="necesitaOrden && Boolean(acta.orden_id)" :rol="rol" @emitido="emit('cambio')" />
    </div>
  </section>
</template>
