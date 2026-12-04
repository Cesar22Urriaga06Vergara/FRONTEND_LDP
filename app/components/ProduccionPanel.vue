<script setup lang="ts">
import { deltaDias, dia, etiqueta, mostrarCantidad, requiereOrden } from '~/types/operaciones'
import type { ColaProduccion } from '~/types/operaciones'
import { errorVisible } from '~/stores/sesion'

const props = defineProps<{ items: ColaProduccion[]; busy: boolean; puedeReportar?: boolean }>()
const emit = defineEmits<{ abrir: [actaId: number]; actualizado: [] }>()

const sesion = useSesion()
const busqueda = ref('')
const metodo = ref<'' | 'GAS' | 'VAPOR'>('')
const plazo = ref('')
const completitud = ref('')

const editLineaId = ref<number | null>(null)
const esterilizada = ref('')
const alistada = ref('')
const guardando = ref(false)
const error = ref('')
const ok = ref('')

const totalGas = computed(() => props.items.filter(i => i.metodo === 'GAS').length)
const totalVapor = computed(() => props.items.filter(i => i.metodo === 'VAPOR').length)
const vencidas = computed(() => props.items.filter(i => i.plazo === 'VENCIDA').length)
const hoy = computed(() => props.items.filter(i => i.plazo === 'HOY').length)

const filtrados = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return props.items.filter(item => {
    if (metodo.value && item.metodo !== metodo.value) return false
    if (completitud.value && item.completitud !== completitud.value) return false
    if (plazo.value === 'URGENTE') {
      if (item.plazo !== 'VENCIDA' && item.plazo !== 'HOY') return false
    } else if (plazo.value && item.plazo !== plazo.value) {
      return false
    }
    if (!q) return true
    return item.acta.toLowerCase().includes(q)
      || (item.orden ?? '').toLowerCase().includes(q)
      || item.cliente.toLowerCase().includes(q)
      || item.producto.toLowerCase().includes(q)
      || item.lote.toLowerCase().includes(q)
  })
})

const hayFiltros = computed(() => Boolean(busqueda.value.trim() || metodo.value || plazo.value || completitud.value))

function limpiarFiltros() {
  busqueda.value = ''
  metodo.value = ''
  plazo.value = ''
  completitud.value = ''
}

const pct = (parte: string, total: string) => {
  const t = Number(total)
  return t > 0 ? Math.min(100, Math.round((Number(parte) / t) * 100)) : 0
}

function clasePlazo(p: string) {
  switch (p) {
    case 'VENCIDA': return 'tag--urgent'
    case 'HOY': return 'tag--orange'
    case 'MANANA': return 'tag--amber'
    default: return ''
  }
}

function abrirReporte(item: ColaProduccion) {
  editLineaId.value = item.linea_id
  esterilizada.value = String(item.esterilizada ?? '0')
  alistada.value = String(item.alistada ?? '0')
  error.value = ''
  ok.value = ''
}

function soloEsterilizado(item: ColaProduccion) {
  esterilizada.value = String(item.recibida)
}

function completarTodo(item: ColaProduccion) {
  esterilizada.value = String(item.recibida)
  alistada.value = String(item.recibida)
}

function errorRegla(item: ColaProduccion): string {
  const est = Number(esterilizada.value)
  const ali = Number(alistada.value)
  const rec = Number(item.recibida)
  if (Number.isNaN(est) || Number.isNaN(ali) || est < 0 || ali < 0) return 'Ingresa cantidades numéricas válidas.'
  if (est > rec) return `Esterilizada (${est}) no puede superar lo recibido (${rec}).`
  if (ali > est) return `Alistada (${ali}) no puede superar lo esterilizado (${est}).`
  return ''
}

async function guardarAvance(item: ColaProduccion) {
  const errLocal = errorRegla(item)
  if (errLocal) {
    error.value = errLocal
    return
  }
  guardando.value = true
  error.value = ''
  ok.value = ''
  try {
    await sesion.api(`/actas/${item.acta_id}/lineas/${item.linea_id}/avance`, {
      method: 'PUT',
      body: {
        esterilizada: esterilizada.value,
        alistada: alistada.value,
        version: item.version_avance,
      },
    })
    editLineaId.value = null
    ok.value = `Avance guardado para lote ${item.lote} (AS ${item.acta}).`
    emit('actualizado')
  } catch (e) { error.value = errorVisible(e) }
  finally { guardando.value = false }
}
</script>

<template>
  <section class="space-y-4 text-left">
    <!-- KPIs rápidos de Planta -->
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <button
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:border-[#064852] hover:shadow-md"
        :class="{ 'ring-2 ring-[#064852]/35 bg-[#f2f9f9] border-[#064852]': !metodo && !plazo }"
        @click="limpiarFiltros"
      >
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#064852]">Lotes en cola</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#064852]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#064852]">{{ items.length }}</p>
      </button>

      <button
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:border-[#1eb9bc] hover:shadow-md"
        :class="{ 'ring-2 ring-[#1eb9bc]/40 bg-[#f0fbfb] border-[#1eb9bc]': metodo === 'GAS' }"
        @click="metodo = metodo === 'GAS' ? '' : 'GAS'"
      >
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Gas (EtO)</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#1eb9bc]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#0b5c5e]">{{ totalGas }}</p>
      </button>

      <button
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:border-[#fda83a] hover:shadow-md"
        :class="{ 'ring-2 ring-[#fda83a]/45 bg-[#fffbf2] border-[#fda83a]': metodo === 'VAPOR' }"
        @click="metodo = metodo === 'VAPOR' ? '' : 'VAPOR'"
      >
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#b45309]">Vapor</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#fda83a]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#9a3412]">{{ totalVapor }}</p>
      </button>

      <button
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md"
        :class="vencidas > 0 ? 'border-[#f4b6a8] bg-[#fff4f1] hover:border-[#f3391c]' : 'hover:border-[#fa5924]'"
        @click="plazo = plazo === 'URGENTE' ? '' : 'URGENTE'"
      >
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider" :class="vencidas > 0 ? 'text-[#f3391c]' : 'text-[#d94111]'">Urgentes (Venc. + Hoy)</span>
          <span class="h-2.5 w-2.5 rounded-full" :class="vencidas > 0 ? 'bg-[#f3391c]' : 'bg-[#fa5924]'" />
        </div>
        <div class="mt-2 flex items-baseline justify-between gap-2">
          <span class="text-3xl font-bold tabular-nums" :class="vencidas > 0 ? 'text-[#c22710]' : 'text-[#064852]'">{{ vencidas + hoy }}</span>
          <span class="text-xs font-semibold tabular-nums text-[#c22710]">{{ vencidas }} venc. · {{ hoy }} hoy</span>
        </div>
      </button>
    </div>

    <p v-if="ok" role="status" class="rounded-lg border border-[#9edbdb] bg-[#eefafa] px-4 py-2.5 text-xs font-semibold text-[#064852]">{{ ok }}</p>
    <p v-if="error" role="alert" class="error">{{ error }}</p>

    <!-- Filtros -->
    <div v-if="items.length" class="panel space-y-3 p-4">
      <div class="flex flex-wrap items-end gap-3">
        <label class="min-w-48 grow">
          Buscar en cola
          <input v-model="busqueda" type="search" placeholder="Acta, orden, cliente, producto o lote…">
        </label>
        <label class="w-44">
          Plazo
          <select v-model="plazo">
            <option value="">Todos</option>
            <option value="URGENTE">Urgentes (Venc. + Hoy)</option>
            <option value="VENCIDA">Vencida</option>
            <option value="HOY">Entrega hoy</option>
            <option value="MANANA">Entrega mañana</option>
            <option value="PROGRAMADA">Programada</option>
            <option value="SIN_COMPROMISO">Sin compromiso</option>
          </select>
        </label>
        <label class="w-44">
          Avance
          <select v-model="completitud">
            <option value="">Todos</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="PARCIAL">Parcial</option>
            <option value="COMPLETO">Listo para Despacho</option>
          </select>
        </label>
        <div class="flex items-center gap-2 pb-1">
          <span class="rounded-full bg-[#edf6f6] px-3 py-1 text-xs font-semibold tabular-nums text-[#064852]">
            {{ filtrados.length }} de {{ items.length }}
          </span>
          <button
            v-if="hayFiltros"
            type="button"
            class="rounded-lg border border-[#f5c2b3] bg-[#fff3ef] px-2.5 py-1 text-xs font-semibold text-[#d93616] hover:bg-[#fde4dc]"
            @click="limpiarFiltros"
          >
            Limpiar
          </button>
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por método">
        <button
          v-for="m in ([{ id: '', label: 'Todos los métodos' }, { id: 'GAS', label: 'Gas (EtO)' }, { id: 'VAPOR', label: 'Vapor' }] as const)"
          :key="m.id"
          type="button"
          class="rounded-full px-3 py-1 text-xs font-semibold transition"
          :class="metodo === m.id ? 'bg-[#064852] text-white' : 'border border-[#cfe0e0] bg-white text-[#355659] hover:border-[#1eb9bc]'"
          @click="metodo = m.id"
        >
          {{ m.label }}
        </button>
      </div>
    </div>

    <!-- Tabla escritorio -->
    <div v-if="filtrados.length" class="panel table-wrap hidden md:block" tabindex="0">
      <table aria-label="Cola de producción por lote">
        <thead>
          <tr>
            <th>Plazo</th>
            <th>Método</th>
            <th>Cliente y acta</th>
            <th>Producto y lote</th>
            <th>Avance planta</th>
            <th class="text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filtrados" :key="item.linea_id">
            <td class="tabular-nums">
              <span class="tag" :class="clasePlazo(item.plazo)">{{ etiqueta(item.plazo) }}</span>
              <p class="mt-1 text-xs text-[#516b6e]">{{ dia(item.entrega_prevista) }}</p>
            </td>
            <td>
              <span class="tag" :class="item.metodo === 'GAS' ? 'bg-[#dff7f7] text-[#0c6668]' : 'tag--amber'">
                {{ item.metodo }}
              </span>
            </td>
            <td>
              <p class="font-bold text-[#122a2e]">{{ item.cliente }}</p>
              <p class="text-xs tabular-nums text-[#516b6e]">
                AS {{ item.acta }} · {{ requiereOrden(item.segmento_codigo) ? `OS ${item.orden ?? 'Pendiente'}` : etiqueta(item.segmento_codigo ?? '') }}
              </p>
              <p v-if="item.salida_prevista_planta" class="mt-0.5 text-[11px] font-semibold tabular-nums text-[#107d7f]">
                Planta: {{ dia(item.salida_prevista_planta) }}
                <span v-if="item.diff_planta_vs_logistica !== null && item.diff_planta_vs_logistica !== undefined" :class="item.diff_planta_vs_logistica > 0 ? 'text-[#c22710]' : 'text-[#0c6668]'">
                  ({{ deltaDias(item.diff_planta_vs_logistica) }})
                </span>
              </p>
            </td>
            <td>
              <p class="font-medium text-[#122a2e]">{{ item.producto }}</p>
              <p class="text-xs font-semibold tabular-nums text-[#064852]">Lote {{ item.lote }}</p>
            </td>
            <td class="min-w-56 tabular-nums">
              <template v-if="editLineaId === item.linea_id">
                <div class="space-y-2 rounded-xl border border-[#1eb9bc] bg-[#f2fbfb] p-3">
                  <div class="grid grid-cols-2 gap-2">
                    <label class="text-[11px]">Esterilizada<input v-model="esterilizada" inputmode="decimal" class="!min-h-8 !py-1 text-xs"></label>
                    <label class="text-[11px]">Alistada<input v-model="alistada" inputmode="decimal" class="!min-h-8 !py-1 text-xs"></label>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <button type="button" class="btn !px-2.5 !py-1 text-xs" :disabled="guardando" @click="guardarAvance(item)">
                      {{ guardando ? 'Guardando…' : 'Guardar' }}
                    </button>
                    <button type="button" class="btn-outline !px-2 !py-1 text-[11px]" :disabled="guardando" @click="soloEsterilizado(item)">Est. 100%</button>
                    <button type="button" class="btn-outline !px-2 !py-1 text-[11px]" :disabled="guardando" @click="completarTodo(item)">Todo 100%</button>
                    <button type="button" class="btn-outline !px-2 !py-1 text-[11px]" :disabled="guardando" @click="editLineaId = null">Cancelar</button>
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="space-y-1.5 text-xs">
                  <div class="flex items-center justify-between text-[#107d7f]">
                    <span>Est. <strong>{{ mostrarCantidad(item.esterilizada) }}</strong> / {{ mostrarCantidad(item.recibida) }} {{ item.unidad }}</span>
                    <span class="font-bold">{{ pct(item.esterilizada, item.recibida) }}%</span>
                  </div>
                  <div class="h-1.5 w-full overflow-hidden rounded-full bg-[#def4f5]">
                    <div class="h-full rounded-full" style="background: var(--grad-aguamarina);" :style="{ width: pct(item.esterilizada, item.recibida) + '%' }" />
                  </div>
                  <div class="flex items-center justify-between text-[#d94111]">
                    <span>Alist. <strong>{{ mostrarCantidad(item.alistada) }}</strong></span>
                    <span class="font-bold">{{ pct(item.alistada, item.recibida) }}%</span>
                  </div>
                  <div class="h-1.5 w-full overflow-hidden rounded-full bg-[#fde8e0]">
                    <div class="h-full rounded-full" style="background: var(--grad-naranja);" :style="{ width: pct(item.alistada, item.recibida) + '%' }" />
                  </div>
                </div>
              </template>
            </td>
            <td class="text-right">
              <div class="flex justify-end gap-1.5">
                <button v-if="puedeReportar && editLineaId !== item.linea_id" class="btn !px-3 !py-1.5 text-xs" type="button" @click="abrirReporte(item)">Reportar</button>
                <button class="btn-outline !px-3 !py-1.5 text-xs" type="button" @click="emit('abrir', item.acta_id)">Abrir</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Tarjetas móvil -->
    <div v-if="filtrados.length" class="grid gap-3 md:hidden">
      <article v-for="item in filtrados" :key="item.linea_id" class="panel space-y-3 p-4">
        <div class="flex items-start justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="tag" :class="clasePlazo(item.plazo)">{{ etiqueta(item.plazo) }}</span>
            <span class="tag" :class="item.metodo === 'GAS' ? 'bg-[#dff7f7] text-[#0c6668]' : 'tag--amber'">{{ item.metodo }}</span>
          </div>
          <span class="text-xs font-semibold tabular-nums text-[#516b6e]">{{ dia(item.entrega_prevista) }}</span>
        </div>

        <div>
          <p class="font-bold text-[#064852]">{{ item.cliente }}</p>
          <p class="text-xs text-[#516b6e]">AS {{ item.acta }} · OS {{ item.orden ?? 'Borrador' }}</p>
          <p class="mt-1 text-sm font-semibold text-[#122a2e]">{{ item.producto }} · <span class="text-[#107d7f]">Lote {{ item.lote }}</span></p>
        </div>

        <div v-if="editLineaId === item.linea_id" class="space-y-2 rounded-xl border border-[#1eb9bc] bg-[#f2fbfb] p-3">
          <div class="grid grid-cols-2 gap-2">
            <label class="text-xs">Esterilizada<input v-model="esterilizada" inputmode="decimal"></label>
            <label class="text-xs">Alistada<input v-model="alistada" inputmode="decimal"></label>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" class="btn !px-3 !py-1.5 text-xs" :disabled="guardando" @click="guardarAvance(item)">Guardar</button>
            <button type="button" class="btn-outline !px-2.5 !py-1.5 text-xs" :disabled="guardando" @click="soloEsterilizado(item)">Est. 100%</button>
            <button type="button" class="btn-outline !px-2.5 !py-1.5 text-xs" :disabled="guardando" @click="completarTodo(item)">Todo 100%</button>
            <button type="button" class="btn-outline !px-2.5 !py-1.5 text-xs" :disabled="guardando" @click="editLineaId = null">Cancelar</button>
          </div>
        </div>
        <div v-else class="space-y-1.5 rounded-lg bg-[#f6fafa] p-2.5 text-xs tabular-nums">
          <p class="text-[#107d7f]">Est. <strong>{{ mostrarCantidad(item.esterilizada) }}</strong> / {{ mostrarCantidad(item.recibida) }} {{ item.unidad }} ({{ pct(item.esterilizada, item.recibida) }}%)</p>
          <p class="text-[#d94111]">Alist. <strong>{{ mostrarCantidad(item.alistada) }}</strong> / {{ mostrarCantidad(item.recibida) }} {{ item.unidad }} ({{ pct(item.alistada, item.recibida) }}%)</p>
        </div>

        <div class="flex gap-2">
          <button v-if="puedeReportar && editLineaId !== item.linea_id" class="btn flex-1 !py-2 text-xs" type="button" @click="abrirReporte(item)">Reportar avance</button>
          <button class="btn-outline flex-1 !py-2 text-xs" type="button" @click="emit('abrir', item.acta_id)">Abrir expediente</button>
        </div>
      </article>
    </div>

    <p v-else-if="!busy" class="panel p-5 text-sm text-[#516b6e]">
      {{ items.length ? 'Sin coincidencias para el filtro aplicado.' : 'No hay lotes activos en planta en este momento.' }}
    </p>
  </section>
</template>
