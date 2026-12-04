<script setup lang="ts">
import { LINEAS_NEGOCIO, dia, etiqueta, mostrarCantidad } from '~/types/operaciones'
import type { Alerta } from '~/types/operaciones'

const props = defineProps<{
  alertas: Alerta[]
  busy: boolean
  error: string
}>()

const emit = defineEmits<{
  abrir: [actaId: number]
}>()

const busqueda = ref('')
const filtroPlazo = ref('')
const filtroCompletitud = ref('')
const filtroLinea = ref('')

const vencidas = computed(() => props.alertas.filter(a => a.plazo === 'VENCIDA').length)
const hoy = computed(() => props.alertas.filter(a => a.plazo === 'HOY').length)
const manana = computed(() => props.alertas.filter(a => a.plazo === 'MANANA').length)

const filtradas = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return props.alertas.filter(a => {
    if (filtroPlazo.value && a.plazo !== filtroPlazo.value) return false
    if (filtroCompletitud.value && a.completitud !== filtroCompletitud.value) return false
    if (filtroLinea.value && a.segmento_codigo !== filtroLinea.value) return false
    if (!q) return true
    return a.acta.toLowerCase().includes(q)
      || (a.orden ?? '').toLowerCase().includes(q)
      || a.cliente.toLowerCase().includes(q)
      || a.producto.toLowerCase().includes(q)
      || a.lote.toLowerCase().includes(q)
  })
})

const hayFiltros = computed(() => Boolean(busqueda.value.trim() || filtroPlazo.value || filtroCompletitud.value || filtroLinea.value))

function limpiarFiltros() {
  busqueda.value = ''
  filtroPlazo.value = ''
  filtroCompletitud.value = ''
  filtroLinea.value = ''
}

function pct(parte: string, total: string) {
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

function claseCompletitud(c: string) {
  switch (c) {
    case 'COMPLETO': return 'bg-[#064852] text-white'
    case 'PARCIAL': return 'tag--amber'
    case 'PENDIENTE': return 'tag--urgent'
    default: return ''
  }
}
</script>

<template>
  <section class="space-y-4 text-left">
    <!-- 4 tarjetas KPI de plazo -->
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <button
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:border-[#064852] hover:shadow-md"
        :class="{ 'ring-2 ring-[#064852]/35 bg-[#f2f9f9] border-[#064852]': !filtroPlazo }"
        @click="filtroPlazo = ''"
      >
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#064852]">Total alertas</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#064852]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#064852]">{{ alertas.length }}</p>
      </button>

      <button
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:border-[#f3391c] hover:shadow-md"
        :class="filtroPlazo === 'VENCIDA' ? 'ring-2 ring-[#f3391c]/35 bg-[#fff2ef] border-[#f3391c]' : vencidas > 0 ? 'border-[#f4b6a8] bg-[#fff8f6]' : ''"
        @click="filtroPlazo = filtroPlazo === 'VENCIDA' ? '' : 'VENCIDA'"
      >
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#f3391c]">Vencidas</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#f3391c]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#c22710]">{{ vencidas }}</p>
      </button>

      <button
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:border-[#fa5924] hover:shadow-md"
        :class="{ 'ring-2 ring-[#fa5924]/35 bg-[#fff5f0] border-[#fa5924]': filtroPlazo === 'HOY' }"
        @click="filtroPlazo = filtroPlazo === 'HOY' ? '' : 'HOY'"
      >
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#d94111]">Entrega hoy</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#fa5924]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#c43408]">{{ hoy }}</p>
      </button>

      <button
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:border-[#fda83a] hover:shadow-md"
        :class="{ 'ring-2 ring-[#fda83a]/40 bg-[#fffbf2] border-[#fda83a]': filtroPlazo === 'MANANA' }"
        @click="filtroPlazo = filtroPlazo === 'MANANA' ? '' : 'MANANA'"
      >
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#b45309]">Entrega mañana</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#fda83a]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#9a3412]">{{ manana }}</p>
      </button>
    </div>

    <!-- Barra de búsqueda y chips de completitud -->
    <div v-if="alertas.length" class="panel space-y-3 p-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <label class="min-w-52 grow">
          Buscar alerta (doble llave)
          <input v-model="busqueda" type="search" placeholder="Acta, Orden física, cliente, producto o lote…">
        </label>
        <label class="w-full sm:w-52">
          Línea de negocio
          <select v-model="filtroLinea">
            <option value="">Todas las líneas</option>
            <option v-for="seg in LINEAS_NEGOCIO" :key="seg" :value="seg">{{ etiqueta(seg) }}</option>
          </select>
        </label>
        <div class="flex items-center gap-2 pb-1">
          <span class="rounded-full bg-[#edf6f6] px-3 py-1 text-xs font-semibold tabular-nums text-[#064852]">
            {{ filtradas.length }} de {{ alertas.length }}
          </span>
          <button
            v-if="hayFiltros"
            type="button"
            class="rounded-lg border border-[#f5c2b3] bg-[#fff3ef] px-2.5 py-1 text-xs font-semibold text-[#d93616] hover:bg-[#fde4dc]"
            @click="limpiarFiltros"
          >
            Limpiar filtros
          </button>
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por completitud">
        <button
          v-for="c in ([{ id: '', label: 'Todas' }, { id: 'PENDIENTE', label: 'Pendiente' }, { id: 'PARCIAL', label: 'Parcial' }, { id: 'COMPLETO', label: 'Completo' }] as const)"
          :key="c.id"
          type="button"
          class="rounded-full px-3 py-1 text-xs font-semibold transition"
          :class="filtroCompletitud === c.id ? 'bg-[#064852] text-white' : 'border border-[#cfe0e0] bg-white text-[#355659] hover:border-[#1eb9bc]'"
          @click="filtroCompletitud = c.id"
        >
          {{ c.label }}
        </button>
      </div>
    </div>

    <!-- Tabla escritorio -->
    <div v-if="filtradas.length" class="panel table-wrap hidden md:block" tabindex="0">
      <table aria-label="Alertas de entrega por línea">
        <thead>
          <tr>
            <th>Plazo</th>
            <th>Cliente</th>
            <th>Producto y lote</th>
            <th>Alistamiento</th>
            <th class="text-right">Expediente</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in filtradas" :key="a.linea_id">
            <td class="tabular-nums">
              <div class="flex flex-wrap items-center gap-1">
                <span class="tag" :class="clasePlazo(a.plazo)">{{ etiqueta(a.plazo) }}</span>
                <span v-if="a.dias_vencida && a.dias_vencida > 0" class="rounded-full bg-[#f3391c] px-2 py-0.5 text-[11px] font-bold text-white">
                  +{{ a.dias_vencida }}d
                </span>
              </div>
              <p class="mt-1 text-xs text-[#516b6e]">{{ dia(a.entrega_prevista) }}</p>
            </td>
            <td>
              <p class="font-bold text-[#122a2e]">{{ a.cliente }}</p>
              <p class="mt-0.5 text-xs text-[#516b6e]">
                <span v-if="a.estado" class="font-semibold text-[#064852]">{{ etiqueta(a.estado) }}</span>
                <span v-if="a.orden"> · OS {{ a.orden }}</span>
              </p>
            </td>
            <td>
              <p class="font-medium text-[#122a2e]">{{ a.producto }}</p>
              <p class="text-xs font-semibold tabular-nums text-[#064852]">Lote {{ a.lote }}</p>
            </td>
            <td class="min-w-48 tabular-nums">
              <div class="flex items-center justify-between gap-2">
                <span class="tag" :class="claseCompletitud(a.completitud)">{{ etiqueta(a.completitud) }}</span>
                <span class="text-xs font-semibold text-[#355659]">{{ mostrarCantidad(a.alistada) }} / {{ mostrarCantidad(a.recibida) }} {{ a.unidad }}</span>
              </div>
              <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e4efef]">
                <div
                  class="h-full rounded-full"
                  :style="{
                    width: pct(a.alistada, a.recibida) + '%',
                    background: a.completitud === 'COMPLETO' ? 'var(--grad-aguamarina)' : 'var(--grad-naranja)',
                  }"
                />
              </div>
            </td>
            <td class="text-right">
              <button class="btn-outline !py-1.5 text-xs" @click="emit('abrir', a.acta_id)">
                Abrir AS {{ a.acta }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Tarjetas móvil -->
    <div v-if="filtradas.length" class="grid gap-3 md:hidden">
      <article v-for="a in filtradas" :key="a.linea_id" class="panel space-y-2.5 p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="tag" :class="clasePlazo(a.plazo)">{{ etiqueta(a.plazo) }}</span>
          <span class="text-xs font-semibold tabular-nums text-[#516b6e]">{{ dia(a.entrega_prevista) }}</span>
        </div>
        <p class="font-bold text-[#064852]">{{ a.cliente }}</p>
        <p class="text-sm text-[#122a2e]">{{ a.producto }} · <strong class="text-[#107d7f]">Lote {{ a.lote }}</strong></p>
        <div class="space-y-1.5 rounded-lg bg-[#f6fafa] p-2.5 text-xs tabular-nums">
          <div class="flex items-center justify-between">
            <span class="tag" :class="claseCompletitud(a.completitud)">{{ etiqueta(a.completitud) }}</span>
            <span class="font-semibold">{{ mostrarCantidad(a.alistada) }} / {{ mostrarCantidad(a.recibida) }} {{ a.unidad }}</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-[#e4efef]">
            <div class="h-full rounded-full bg-[#fa5924]" :style="{ width: pct(a.alistada, a.recibida) + '%' }" />
          </div>
        </div>
        <button class="btn-outline w-full !py-2 text-xs" @click="emit('abrir', a.acta_id)">
          Abrir AS {{ a.acta }}
        </button>
      </article>
    </div>

    <p v-else-if="!busy && !error" class="panel p-5 text-sm text-[#516b6e]">
      {{ alertas.length ? 'Sin coincidencias para el filtro aplicado.' : 'No hay lotes con entregas vencidas o previstas para hoy o mañana.' }}
    </p>
  </section>
</template>
