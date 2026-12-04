<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import { etiqueta } from '~/types/operaciones'

interface KpisData {
  total: number
  activas: number
  estados: Record<string, number>
  metodos: Record<string, number>
  cumplimiento: { a_tiempo: number; tarde: number; vencidas_activas: number; porcentaje: number | null }
  tiempos?: { desviacion_proyectada: number; promedio_diff_dias: number | null }
  lineas_negocio?: { segmento: string; activas: number }[]
  top_clientes: { cliente: string; activas: number }[]
}

const emit = defineEmits<{ verAlertas: []; filtrarEstado: [estado: string] }>()
const sesion = useSesion()
const data = ref<KpisData | null>(null)
const busy = ref(false)
const error = ref('')

const etapas = computed(() => {
  const d = data.value
  if (!d) return []
  const max = Math.max(1, d.total)
  return [
    { id: 'RECIBIDA', label: 'Recibidas', val: d.estados.RECIBIDA ?? 0, pct: Math.round(((d.estados.RECIBIDA ?? 0) / max) * 100), bg: 'linear-gradient(90deg, #fda83a 0%, #f6873b 100%)', text: 'text-[#b45309]' },
    { id: 'EN_PLANTA', label: 'En planta', val: d.estados.EN_PLANTA ?? 0, pct: Math.round(((d.estados.EN_PLANTA ?? 0) / max) * 100), bg: 'var(--grad-aguamarina)', text: 'text-[#107d7f]' },
    { id: 'EN_DESPACHO', label: 'En despacho', val: d.estados.EN_DESPACHO ?? 0, pct: Math.round(((d.estados.EN_DESPACHO ?? 0) / max) * 100), bg: 'var(--grad-naranja)', text: 'text-[#d94111]' },
    { id: 'ENTREGADA', label: 'Entregadas', val: d.estados.ENTREGADA ?? 0, pct: Math.round(((d.estados.ENTREGADA ?? 0) / max) * 100), bg: 'var(--grad-verde)', text: 'text-[#064852]' },
  ]
})

const totalMetodos = computed(() => (data.value?.metodos.GAS ?? 0) + (data.value?.metodos.VAPOR ?? 0))
const pctGas = computed(() => totalMetodos.value ? Math.round(((data.value?.metodos.GAS ?? 0) / totalMetodos.value) * 100) : 0)
const pctVapor = computed(() => totalMetodos.value ? Math.round(((data.value?.metodos.VAPOR ?? 0) / totalMetodos.value) * 100) : 0)

async function cargar() {
  busy.value = true
  error.value = ''
  try { data.value = await sesion.api<KpisData>('/produccion/kpis') }
  catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

onMounted(cargar)
</script>

<template>
  <section class="space-y-5 text-left">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#04323a] via-[#064852] to-[#107d7f] p-5 text-white shadow-sm">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#f9bb58]">Tablero ejecutivo · Sterinova</p>
        <h2 class="mt-0.5 text-xl font-bold text-white">Indicadores globales de operación LDP</h2>
      </div>
      <button type="button" class="rounded-lg border border-white/25 bg-white/12 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20" :disabled="busy" @click="cargar">
        {{ busy ? 'Actualizando…' : 'Actualizar KPIs' }}
      </button>
    </div>

    <p v-if="error" role="alert" class="error">{{ error }}</p>

    <template v-if="data">
      <!-- 4 Tarjetas KPI principales -->
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="panel p-4">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold uppercase tracking-wider text-[#064852]">Total expedientes</span>
            <span class="h-2.5 w-2.5 rounded-full bg-[#064852]" />
          </div>
          <p class="mt-2 text-3xl font-bold tabular-nums text-[#064852]">{{ data.total }}</p>
          <p class="mt-1 text-xs text-[#516b6e]">{{ data.activas }} activos · {{ data.estados.ENTREGADA ?? 0 }} entregados</p>
        </div>

        <div class="panel p-4">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Cumplimiento a tiempo</span>
            <span class="h-2.5 w-2.5 rounded-full bg-[#1eb9bc]" />
          </div>
          <p class="mt-2 text-3xl font-bold tabular-nums text-[#0b5c5e]">
            {{ data.cumplimiento.porcentaje !== null ? data.cumplimiento.porcentaje + '%' : '—' }}
          </p>
          <p class="mt-1 text-xs text-[#516b6e]">
            {{ (data.cumplimiento.a_tiempo + data.cumplimiento.tarde) > 0
              ? `${data.cumplimiento.a_tiempo} a tiempo · ${data.cumplimiento.tarde} tarde`
              : 'Sin entregas evaluadas' }}
          </p>
        </div>

        <button
          type="button"
          class="panel p-4 text-left transition hover:-translate-y-0.5 hover:border-[#f3391c] hover:shadow-md"
          :class="data.cumplimiento.vencidas_activas > 0 ? 'border-[#f4b6a8] bg-[#fff5f2]' : ''"
          @click="emit('verAlertas')"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold uppercase tracking-wider text-[#f3391c]">Activas vencidas</span>
            <span class="h-2.5 w-2.5 rounded-full bg-[#f3391c]" />
          </div>
          <p class="mt-2 text-3xl font-bold tabular-nums text-[#c22710]">{{ data.cumplimiento.vencidas_activas }}</p>
          <p class="mt-1 text-xs font-semibold text-[#7c341a]">Ver alertas →</p>
        </button>

        <div class="panel p-4" :class="(data.tiempos?.desviacion_proyectada ?? 0) > 0 ? 'border-[#f4d6a8] bg-[#fffcf5]' : ''">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-bold uppercase tracking-wider text-[#d94111]">Desviación Planta vs. Logística</span>
            <span class="h-2.5 w-2.5 rounded-full bg-[#fa5924]" />
          </div>
          <p class="mt-2 text-3xl font-bold tabular-nums text-[#c43408]">{{ data.tiempos?.desviacion_proyectada ?? 0 }}</p>
          <p class="mt-1 text-xs tabular-nums text-[#516b6e]">
            Δ real prom.: {{ data.tiempos?.promedio_diff_dias !== null && data.tiempos?.promedio_diff_dias !== undefined ? `${data.tiempos.promedio_diff_dias > 0 ? '+' : ''}${data.tiempos.promedio_diff_dias} d` : '—' }}
          </p>
        </div>
      </div>

      <!-- Distribución por etapa + Carga por método, Líneas de negocio y Top clientes -->
      <div class="grid gap-4 lg:grid-cols-2">
        <div class="space-y-4">
          <div class="panel space-y-4 p-5">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Distribución por etapa</h3>
              <span class="text-[11px] text-[#516b6e]">Clic para filtrar actas</span>
            </div>
            <div class="space-y-2.5">
              <button
                v-for="e in etapas"
                :key="e.id"
                type="button"
                class="block w-full space-y-1 rounded-lg p-1.5 text-left transition hover:bg-[#f2f9f9]"
                @click="emit('filtrarEstado', e.id)"
              >
                <div class="flex items-center justify-between text-xs font-semibold">
                  <span :class="e.text">{{ e.label }}</span>
                  <span class="tabular-nums text-[#064852]">{{ e.val }} ({{ e.pct }}%)</span>
                </div>
                <div class="h-2.5 w-full overflow-hidden rounded-full bg-[#e6f0f0]">
                  <div class="h-full rounded-full transition-all" :style="{ width: e.pct + '%', background: e.bg }" />
                </div>
              </button>
            </div>
          </div>

          <div class="panel space-y-3 p-5">
            <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Activas por línea de negocio</h3>
            <ul v-if="data.lineas_negocio?.length" class="space-y-2">
              <li v-for="l in data.lineas_negocio" :key="l.segmento" class="flex items-center justify-between gap-2 rounded-lg bg-[#f6fafa] px-3 py-2 text-xs">
                <span class="truncate font-semibold text-[#064852]">{{ l.segmento === 'SIN_SEGMENTO' ? 'Sin segmento' : etiqueta(l.segmento) }}</span>
                <span class="rounded-full bg-[#dff7f7] px-2.5 py-0.5 font-bold tabular-nums text-[#0c6668]">{{ l.activas }}</span>
              </li>
            </ul>
            <p v-else class="text-xs text-[#516b6e]">Sin expedientes activos.</p>
          </div>
        </div>

        <div class="space-y-4">
          <div class="panel space-y-3 p-5">
            <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Carga activa por método</h3>
            <div class="grid grid-cols-2 gap-3">
              <div class="rounded-xl border border-[#bfe4e5] bg-[#f2fbfb] p-3.5">
                <p class="text-xs font-bold uppercase text-[#107d7f]">Gas (EtO)</p>
                <p class="mt-1 text-2xl font-bold tabular-nums text-[#064852]">{{ data.metodos.GAS ?? 0 }} <span class="text-xs font-semibold text-[#107d7f]">({{ pctGas }}%)</span></p>
              </div>
              <div class="rounded-xl border border-[#f5d6a3] bg-[#fffbf2] p-3.5">
                <p class="text-xs font-bold uppercase text-[#b45309]">Vapor</p>
                <p class="mt-1 text-2xl font-bold tabular-nums text-[#9a3412]">{{ data.metodos.VAPOR ?? 0 }} <span class="text-xs font-semibold text-[#b45309]">({{ pctVapor }}%)</span></p>
              </div>
            </div>
          </div>

          <div class="panel space-y-3 p-5">
            <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Top clientes con actas activas</h3>
            <ul v-if="data.top_clientes.length" class="space-y-2">
              <li v-for="c in data.top_clientes" :key="c.cliente" class="flex items-center justify-between gap-2 rounded-lg bg-[#f6fafa] px-3 py-2 text-xs">
                <span class="truncate font-semibold text-[#064852]">{{ c.cliente }}</span>
                <span class="rounded-full bg-[#fff0ea] px-2.5 py-0.5 font-bold tabular-nums text-[#d94111]">{{ c.activas }}</span>
              </li>
            </ul>
            <p v-else class="text-xs text-[#516b6e]">No hay actas activas registradas.</p>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
