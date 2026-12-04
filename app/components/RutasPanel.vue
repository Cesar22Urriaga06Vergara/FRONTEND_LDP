<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import { dia, requiereOrden } from '~/types/operaciones'
import type { Acta, Ruta } from '~/types/operaciones'

const props = defineProps<{
  rutas: Ruta[]
  actas: Acta[]
  puedeCrear: boolean
  rutaActiva: string
}>()

const emit = defineEmits<{
  creada: []
  filtrarRuta: [nombreRuta: string]
}>()

const sesion = useSesion()
const hoyBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())

const nombre = ref('')
const tipo = ref<'RECOGIDA' | 'ENTREGA'>('RECOGIDA')
const fecha = ref(hoyBogota())
const horaEstimada = ref('08:00')
const error = ref('')
const ok = ref('')
const busy = ref(false)

const sinRutaCount = computed(() => props.actas.filter(a => !a.ruta).length)
const sinOrdenCount = computed(() => props.actas.filter(a => requiereOrden(a.segmento_codigo) && !a.orden && a.estado === 'RECIBIDA').length)

function conteoRuta(nombreRuta: string) {
  return props.actas.filter(a => a.ruta === nombreRuta).length
}

async function crear() {
  busy.value = true
  error.value = ''
  ok.value = ''
  try {
    const creada = nombre.value.trim()
    await sesion.api('/rutas', {
      method: 'POST',
      body: { nombre: creada, tipo: tipo.value, fecha: fecha.value, hora_estimada: horaEstimada.value || undefined },
    })
    nombre.value = ''
    tipo.value = 'RECOGIDA'
    fecha.value = hoyBogota()
    horaEstimada.value = '08:00'
    ok.value = `Ruta "${creada}" creada correctamente.`
    emit('creada')
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}
</script>

<template>
  <section class="panel overflow-hidden text-left">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#d6e4e3] bg-gradient-to-r from-[#064852] via-[#0c5f65] to-[#107d7f] px-5 py-4 text-white">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#f9bb58]">Programación logística</p>
        <h2 class="text-lg font-bold text-white">Rutas de despacho y entrega</h2>
      </div>
      <span class="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tabular-nums text-[#e6f9f9]">
        {{ rutas.length }} {{ rutas.length === 1 ? 'ruta registrada' : 'rutas registradas' }}
      </span>
    </div>

    <div class="space-y-4 p-5">
      <!-- Formulario solo para RUTAS / SUPERADMIN -->
      <form v-if="puedeCrear" class="flex flex-wrap items-end gap-3 rounded-xl border border-[#cde0e0] bg-[#f7fcfc] p-4" @submit.prevent="crear">
        <label class="min-w-44 grow">
          Nombre de la ruta *
          <input v-model="nombre" maxlength="160" placeholder="Ej. Ruta Norte Mañana" required>
        </label>
        <label class="w-36">
          Tipo *
          <select v-model="tipo" required>
            <option value="RECOGIDA">Recogida</option>
            <option value="ENTREGA">Entrega</option>
          </select>
        </label>
        <label class="w-40">
          Fecha *
          <input v-model="fecha" type="date" required>
        </label>
        <label class="w-32">
          Hora estimada
          <input v-model="horaEstimada" type="time">
        </label>
        <button class="btn !py-2.5 text-xs" :disabled="busy">
          {{ busy ? 'Creando…' : '+ Crear ruta' }}
        </button>
      </form>

      <p v-if="ok" role="status" class="rounded-lg border border-[#9edbdb] bg-[#eefafa] px-4 py-2 text-xs font-semibold text-[#064852]">{{ ok }}</p>
      <p v-if="error" role="alert" class="error">{{ error }}</p>

      <!-- Tarjetas de rutas (clickeables para filtrar la tabla) -->
      <div class="space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-xs font-bold uppercase tracking-wide text-[#516b6e]">Filtrar expedientes por ruta</p>
          <button
            v-if="rutaActiva"
            type="button"
            class="text-xs font-semibold text-[#d93616] underline hover:text-[#a6220e]"
            @click="emit('filtrarRuta', '')"
          >
            Ver todas las rutas
          </button>
        </div>

        <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <!-- Tarjeta Institucionales pendientes de Orden R-ES-02 -->
          <button
            type="button"
            class="flex flex-col justify-between rounded-xl border p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#fa5924]"
            :class="rutaActiva === '__SIN_ORDEN__' ? 'border-[#fa5924] bg-[#fff5f2] ring-2 ring-[#fa5924]/35' : 'border-[#d6e4e3] bg-white'"
            @click="emit('filtrarRuta', rutaActiva === '__SIN_ORDEN__' ? '' : '__SIN_ORDEN__')"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="tag tag--orange">Institucional</span>
              <span class="text-sm font-bold tabular-nums text-[#d94111]">{{ sinOrdenCount }}</span>
            </div>
            <p class="mt-2 text-sm font-bold text-[#064852]">Pendientes de Orden (R-ES-02)</p>
          </button>

          <!-- Tarjeta Sin ruta asignada -->
          <button
            type="button"
            class="flex flex-col justify-between rounded-xl border p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#fda83a]"
            :class="rutaActiva === '__SIN_RUTA__' ? 'border-[#fda83a] bg-[#fffbf2] ring-2 ring-[#fda83a]/40' : 'border-[#d6e4e3] bg-white'"
            @click="emit('filtrarRuta', rutaActiva === '__SIN_RUTA__' ? '' : '__SIN_RUTA__')"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="tag tag--amber">Pendientes</span>
              <span class="text-sm font-bold tabular-nums text-[#b45309]">{{ sinRutaCount }}</span>
            </div>
            <p class="mt-2 text-sm font-bold text-[#064852]">Sin ruta asignada</p>
          </button>

          <!-- Tarjetas de rutas registradas -->
          <button
            v-for="r in rutas"
            :key="r.id"
            type="button"
            class="flex flex-col justify-between rounded-xl border p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#1eb9bc]"
            :class="rutaActiva === r.nombre ? 'border-[#1eb9bc] bg-[#f0fbfb] ring-2 ring-[#1eb9bc]/35' : 'border-[#d6e4e3] bg-white'"
            @click="emit('filtrarRuta', rutaActiva === r.nombre ? '' : r.nombre)"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="tag tabular-nums">{{ r.tipo === 'ENTREGA' ? 'Entrega' : 'Recogida' }} · {{ dia(r.fecha) }}{{ r.hora_estimada ? ' ' + r.hora_estimada : '' }}</span>
              <span class="rounded-full bg-[#fff0ea] px-2 py-0.5 text-xs font-bold tabular-nums text-[#d94111]">
                {{ conteoRuta(r.nombre) }}
              </span>
            </div>
            <p class="mt-2 truncate text-sm font-bold text-[#064852]" :title="r.nombre">{{ r.nombre }}</p>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
