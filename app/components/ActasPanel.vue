<script setup lang="ts">
import { LINEAS_NEGOCIO, dia, etiqueta, requiereOrden } from '~/types/operaciones'
import type { Acta } from '~/types/operaciones'

const props = defineProps<{
  actas: Acta[]
  busqueda: string
  filtroEstado: string
  filtroRuta?: string
  mostrarRuta?: boolean
  puedeCrear?: boolean
  busy: boolean
  error: string
  pagina: number
  limite: number
}>()

const emit = defineEmits<{
  'update:busqueda': [val: string]
  'update:filtroEstado': [val: string]
  abrir: [id: number]
  nueva: []
  pagina: [nueva: number]
}>()

const estados = [
  { id: '', label: 'Todos' },
  { id: 'RECIBIDA', label: 'Recibida' },
  { id: 'EN_PLANTA', label: 'En planta' },
  { id: 'EN_DESPACHO', label: 'En despacho' },
  { id: 'ENTREGADA', label: 'Entregada' },
]

const filtroLinea = ref('')

const filtradas = computed(() => {
  const q = props.busqueda.trim().toLowerCase()
  return props.actas.filter(a => {
    if (props.filtroEstado && a.estado !== props.filtroEstado) return false
    if (filtroLinea.value && a.segmento_codigo !== filtroLinea.value) return false
    if (props.filtroRuta === '__SIN_ORDEN__' && !(requiereOrden(a.segmento_codigo) && !a.orden && a.estado === 'RECIBIDA')) return false
    if (props.filtroRuta === '__SIN_RUTA__' && a.ruta) return false
    if (props.filtroRuta && props.filtroRuta !== '__SIN_RUTA__' && props.filtroRuta !== '__SIN_ORDEN__' && a.ruta !== props.filtroRuta) return false
    if (!q) return true
    return a.numero.toLowerCase().includes(q)
      || a.cliente.toLowerCase().includes(q)
      || (a.orden ?? '').toLowerCase().includes(q)
  })
})

const hayFiltros = computed(() => Boolean(props.busqueda.trim() || props.filtroEstado || filtroLinea.value))

function limpiarFiltros() {
  filtroLinea.value = ''
  emit('update:busqueda', '')
  emit('update:filtroEstado', '')
}

function claseEstado(estado: string) {
  switch (estado) {
    case 'RECIBIDA': return 'tag--amber'
    case 'EN_PLANTA': return 'bg-[#dff7f7] text-[#0c6668]'
    case 'EN_DESPACHO': return 'tag--orange'
    case 'ENTREGADA': return 'bg-[#064852] text-white'
    default: return ''
  }
}
</script>

<template>
  <section class="space-y-4">
    <!-- Barra de búsqueda y chips de estado -->
    <div v-if="actas.length" class="panel space-y-3 p-4 text-left">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <label class="min-w-56 grow">
          Buscar expediente (doble llave)
          <input
            :value="busqueda"
            type="search"
            placeholder="Acta (R-LG-04), Orden física (R-ES-02) o cliente…"
            @input="emit('update:busqueda', ($event.target as HTMLInputElement).value)"
          >
        </label>
        <label class="w-full sm:w-56">
          Línea de negocio
          <select v-model="filtroLinea">
            <option value="">Todas las líneas</option>
            <option v-for="seg in LINEAS_NEGOCIO" :key="seg" :value="seg">{{ etiqueta(seg) }}</option>
          </select>
        </label>
        <div class="flex items-center gap-2 pb-1">
          <span class="rounded-full bg-[#edf6f6] px-3 py-1 text-xs font-semibold tabular-nums text-[#064852]">
            {{ filtradas.length }} de {{ actas.length }} actas
          </span>
          <button
            v-if="hayFiltros"
            type="button"
            class="rounded-lg border border-[#f5c2b3] bg-[#fff3ef] px-2.5 py-1 text-xs font-semibold text-[#d93616] transition hover:bg-[#fde4dc]"
            @click="limpiarFiltros"
          >
            Limpiar filtros
          </button>
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por estado">
        <button
          v-for="e in estados"
          :key="e.id"
          type="button"
          class="rounded-full px-3 py-1 text-xs font-semibold transition"
          :class="filtroEstado === e.id
            ? 'bg-[#064852] text-white shadow-xs'
            : 'border border-[#cfe0e0] bg-white text-[#355659] hover:border-[#1eb9bc] hover:bg-[#eef9f9]'"
          @click="emit('update:filtroEstado', e.id)"
        >
          {{ e.label }}
        </button>
      </div>
    </div>

    <!-- Vista escritorio: Tabla -->
    <div v-if="filtradas.length" class="panel table-wrap hidden md:block" tabindex="0">
      <table aria-label="Actas de servicio">
        <thead>
          <tr>
            <th>Acta</th>
            <th>Cliente</th>
            <th>Orden</th>
            <th>Estado</th>
            <th>Entrega prevista</th>
            <th v-if="mostrarRuta">Ruta y cumplimiento</th>
            <th class="text-right">Acción</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in filtradas" :key="a.id" class="transition-colors">
            <td class="font-bold tabular-nums text-[#064852]">{{ a.numero }}</td>
            <td class="font-medium text-[#122a2e]">{{ a.cliente }}</td>
            <td class="tabular-nums">
              <span v-if="a.orden" class="font-semibold text-[#107d7f]">{{ a.orden }}</span>
              <span v-else-if="!requiereOrden(a.segmento_codigo)" class="text-xs text-[#7a9294]">No aplica</span>
              <span v-else class="text-xs italic text-[#b45309]">Pendiente</span>
            </td>
            <td>
              <span class="tag" :class="claseEstado(a.estado)">{{ etiqueta(a.estado) }}</span>
            </td>
            <td class="tabular-nums text-[#355659]">{{ dia(a.entrega_prevista) }}</td>
            <td v-if="mostrarRuta" class="text-xs">
              <p class="font-semibold text-[#064852]">{{ a.ruta ?? 'Sin asignar' }}</p>
              <p class="text-[#516b6e]">{{ etiqueta(a.cumplimiento ?? 'SIN_COMPROMISO') }}</p>
            </td>
            <td class="text-right">
              <button class="btn-outline !py-1.5 !text-xs" @click="emit('abrir', a.id)">
                Abrir expediente
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Vista móvil: Tarjetas -->
    <div v-if="filtradas.length" class="grid gap-3 md:hidden">
      <article
        v-for="a in filtradas"
        :key="a.id"
        class="panel space-y-3 p-4 text-left"
      >
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wide text-[#516b6e]">Acta</p>
            <p class="text-base font-bold tabular-nums text-[#064852]">{{ a.numero }}</p>
          </div>
          <span class="tag" :class="claseEstado(a.estado)">{{ etiqueta(a.estado) }}</span>
        </div>

        <p class="text-sm font-semibold text-[#122a2e]">{{ a.cliente }}</p>

        <div class="grid grid-cols-2 gap-2 rounded-lg bg-[#f4f9f9] p-2.5 text-xs">
          <div>
            <span class="text-[#516b6e]">Orden:</span>
            <p class="font-semibold tabular-nums text-[#107d7f]">{{ a.orden ?? 'Pendiente' }}</p>
          </div>
          <div>
            <span class="text-[#516b6e]">Entrega prevista:</span>
            <p class="font-semibold tabular-nums text-[#064852]">{{ dia(a.entrega_prevista) }}</p>
          </div>
          <div v-if="mostrarRuta" class="col-span-2 border-t border-[#dfecec] pt-1.5">
            <span class="text-[#516b6e]">Ruta:</span>
            <span class="ml-1 font-semibold text-[#064852]">{{ a.ruta ?? 'Sin asignar' }}</span>
            <span class="ml-1 text-[#516b6e]">· {{ etiqueta(a.cumplimiento ?? 'SIN_COMPROMISO') }}</span>
          </div>
        </div>

        <button class="btn-outline w-full !py-2 text-xs" @click="emit('abrir', a.id)">
          Abrir expediente {{ a.numero }}
        </button>
      </article>
    </div>

    <!-- Estado vacío -->
    <div v-else-if="!busy && !error" class="panel flex flex-col items-start gap-3 p-6 text-left">
      <p class="text-sm font-medium text-[#355659]">
        {{ actas.length ? 'No hay actas que coincidan con el filtro aplicado.' : 'Todavía no hay actas registradas en el sistema.' }}
      </p>
      <div class="flex flex-wrap gap-2">
        <button v-if="hayFiltros" type="button" class="btn-outline !text-xs" @click="limpiarFiltros">
          Limpiar filtros
        </button>
        <button v-if="!actas.length && puedeCrear" type="button" class="btn !text-xs" @click="emit('nueva')">
          + Registrar primera recepción
        </button>
      </div>
    </div>

    <!-- Paginación -->
    <div v-if="pagina > 0 || actas.length === limite" class="flex items-center justify-between gap-3 pt-1">
      <button class="btn-outline !text-xs" :disabled="busy || pagina === 0" @click="emit('pagina', pagina - 1)">
        ← Anterior
      </button>
      <span class="text-xs font-semibold tabular-nums text-[#516b6e]">Página {{ pagina + 1 }}</span>
      <button class="btn-outline !text-xs" :disabled="busy || actas.length < limite" @click="emit('pagina', pagina + 1)">
        Siguiente →
      </button>
    </div>
  </section>
</template>
