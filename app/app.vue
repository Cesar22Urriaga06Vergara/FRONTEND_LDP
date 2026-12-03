<script setup lang="ts">
import { dia, etiqueta, mostrarCantidad, roles } from '~/types/operaciones'
import type { Acta, Alerta, Expediente, Ruta } from '~/types/operaciones'
import { errorVisible } from '~/stores/sesion'

const sesion = useSesion()
const clave = ref('')
const error = ref('')
const busy = ref(false)
const vista = ref<'actas' | 'rutas' | 'alertas' | 'calidad'>('actas')
const actas = ref<Acta[]>([])
const alertas = ref<Alerta[]>([])
const rutas = ref<Ruta[]>([])
const detalle = ref<Expediente | null>(null)
const recepcion = ref(false)
const busqueda = ref('')
const filtroEstado = ref('')
const filtroPlazo = ref('')
const titulo = computed(() => ({ actas: 'Actas de servicio', rutas: 'Rutas y compromisos', alertas: 'Alertas de entrega', calidad: 'Control de formatos' })[vista.value])

const actasFiltradas = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return actas.value.filter(a => {
    if (filtroEstado.value && a.estado !== filtroEstado.value) return false
    if (!q) return true
    return a.numero.toLowerCase().includes(q)
      || a.cliente.toLowerCase().includes(q)
      || (a.orden ?? '').toLowerCase().includes(q)
  })
})

const alertasFiltradas = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return alertas.value.filter(a => {
    if (filtroPlazo.value && a.plazo !== filtroPlazo.value) return false
    if (!q) return true
    return a.acta.toLowerCase().includes(q)
      || a.cliente.toLowerCase().includes(q)
      || a.producto.toLowerCase().includes(q)
      || a.lote.toLowerCase().includes(q)
  })
})

async function cargar() {
  error.value = ''
  busy.value = true
  try {
    if (vista.value === 'calidad') return
    if (vista.value === 'alertas') {
      alertas.value = await sesion.api<Alerta[]>('/produccion/alertas')
    } else {
      const [listaActas, listaAlertas] = await Promise.all([
        sesion.api<Acta[]>('/actas'),
        sesion.api<Alerta[]>('/produccion/alertas'),
      ])
      actas.value = listaActas
      alertas.value = listaAlertas
    }
    if (sesion.actor?.rol === 'RUTAS') rutas.value = await sesion.api<Ruta[]>('/rutas')
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function entrar() {
  error.value = ''
  busy.value = true
  try {
    await sesion.entrar(clave.value)
    clave.value = ''
    vista.value = sesion.actor?.rol === 'CALIDAD' ? 'calidad' : sesion.actor?.rol === 'PLANTA' ? 'alertas' : sesion.actor?.rol === 'RUTAS' ? 'rutas' : 'actas'
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

function salir() {
  sesion.salir()
  detalle.value = null
  recepcion.value = false
  actas.value = []
  alertas.value = []
  rutas.value = []
  error.value = ''
}

function cambiar(tab: typeof vista.value) {
  vista.value = tab
  detalle.value = null
  recepcion.value = false
  busqueda.value = ''
  filtroEstado.value = ''
  filtroPlazo.value = ''
  void cargar()
}

async function abrir(id: number) {
  error.value = ''
  recepcion.value = false
  busy.value = true
  try { detalle.value = await sesion.api<Expediente>('/actas/' + id) }
  catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}
</script>

<template>
  <header class="border-b border-[#2b5048] bg-[#112e2b] text-white">
    <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
      <div class="flex items-center gap-3">
        <span aria-hidden="true" class="grid size-9 place-items-center rounded-lg bg-[#bde9cd] text-xl font-black text-[#143d33]">S</span>
        <div class="leading-tight"><p class="text-lg font-semibold">Sterinova</p><p class="text-xs text-[#c0dad3]">Logística, Despacho y Producción</p></div>
      </div>
      <div v-if="sesion.actor" class="flex flex-wrap items-center gap-3 text-sm">
        <span>{{ sesion.actor.nombre }} · {{ roles[sesion.actor.rol] }}</span>
        <button class="rounded border border-[#7fa398] px-3 py-2 font-semibold hover:bg-[#244841]" @click="salir">Cerrar sesión</button>
      </div>
    </div>
  </header>

  <main v-if="!sesion.actor" class="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-20">
    <div class="grid overflow-hidden rounded-2xl border border-[#c1d2ce] bg-white md:grid-cols-[1.12fr_1fr]">
      <div class="flex min-h-62 flex-col justify-center bg-[#d8ede3] p-7 sm:p-12">
        <h1 class="max-w-md text-4xl font-semibold tracking-tight sm:text-5xl">Operaciones LDP</h1>
        <p class="mt-4 max-w-sm text-base text-[#31544d]">Consulta el recorrido de cada lote desde la recepción hasta la entrega.</p>
      </div>
      <form class="space-y-5 p-7 sm:p-12" @submit.prevent="entrar">
        <h2 class="text-2xl font-semibold">Ingresar</h2>
        <label>Código de acceso<input v-model="clave" type="password" required autocomplete="off" spellcheck="false"></label>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <button class="btn w-full" :disabled="busy">{{ busy ? 'Comprobando acceso…' : 'Entrar' }}</button>
      </form>
    </div>
  </main>

  <main v-else class="mx-auto max-w-7xl space-y-5 px-5 pb-12 pt-7 sm:px-8">
    <nav aria-label="Áreas operativas" class="flex flex-wrap gap-2">
      <button :class="vista === 'actas' ? 'btn' : 'btn-outline'" :aria-current="vista === 'actas' ? 'page' : undefined" @click="cambiar('actas')">Actas</button>
      <button v-if="sesion.actor.rol === 'RUTAS'" :class="vista === 'rutas' ? 'btn' : 'btn-outline'" :aria-current="vista === 'rutas' ? 'page' : undefined" @click="cambiar('rutas')">Rutas</button>
      <button :class="vista === 'alertas' ? 'btn' : 'btn-outline'" :aria-current="vista === 'alertas' ? 'page' : undefined" @click="cambiar('alertas')">Alertas</button>
      <button v-if="sesion.actor.rol === 'CALIDAD'" :class="vista === 'calidad' ? 'btn' : 'btn-outline'" :aria-current="vista === 'calidad' ? 'page' : undefined" @click="cambiar('calidad')">Formatos</button>
    </nav>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-3xl font-semibold tracking-tight">{{ titulo }}</h1>
      <div class="flex flex-wrap gap-2">
        <button v-if="vista === 'actas' && sesion.actor.rol === 'FISICO' && !detalle" class="btn" @click="recepcion = !recepcion">{{ recepcion ? 'Volver al listado' : 'Nueva recepción' }}</button>
        <button v-if="!recepcion && vista !== 'calidad'" class="btn-outline" :disabled="busy" @click="detalle ? abrir(detalle.id) : cargar()">Actualizar</button>
      </div>
    </div>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="busy" role="status" class="text-sm text-[#31544d]">Cargando datos…</p>

    <CalidadFormatos v-if="vista === 'calidad'" /><RecepcionForm v-else-if="recepcion" @creada="abrir" />
    <ExpedientePanel v-else-if="detalle" :acta="detalle" :rol="sesion.actor.rol" :rutas="rutas" @cambio="abrir(detalle.id)" @volver="cambiar(vista)" />
    <template v-else-if="vista === 'alertas'">
      <div v-if="alertas.length" class="panel flex flex-wrap items-end gap-3 p-4">
        <label class="min-w-48 grow">Buscar<input v-model="busqueda" placeholder="Acta, cliente, producto o lote"></label>
        <label class="w-44">Plazo
          <select v-model="filtroPlazo">
            <option value="">Todos</option>
            <option value="VENCIDA">Vencida</option>
            <option value="HOY">Entrega hoy</option>
            <option value="MANANA">Entrega mañana</option>
          </select>
        </label>
        <span class="pb-2 text-xs font-medium tabular-nums text-[#496963]">{{ alertasFiltradas.length }} de {{ alertas.length }}</span>
      </div>
      <div v-if="alertasFiltradas.length" class="panel table-wrap" tabindex="0">
        <table aria-label="Alertas de entrega por línea">
          <thead><tr><th>Plazo</th><th>Cliente</th><th>Producto y lote</th><th>Alistamiento</th><th>Acta</th></tr></thead>
          <tbody><tr v-for="a in alertasFiltradas" :key="a.linea_id">
            <td><span class="tag" :class="{ 'tag--urgent': a.plazo === 'VENCIDA' }">{{ etiqueta(a.plazo) }}</span><br>{{ dia(a.entrega_prevista) }}</td>
            <td>{{ a.cliente }}</td><td>{{ a.producto }}<br>{{ a.lote }}</td>
            <td class="tabular-nums">{{ etiqueta(a.completitud) }}<br>{{ mostrarCantidad(a.alistada) }} / {{ mostrarCantidad(a.recibida) }} {{ a.unidad }}</td>
            <td><button class="btn-outline" @click="abrir(a.acta_id)">{{ a.acta }}</button></td>
          </tr></tbody>
        </table>
      </div>
      <p v-else-if="!busy && !error" class="panel p-5">{{ alertas.length ? 'Sin coincidencias para el filtro aplicado.' : 'No hay lotes con entregas vencidas o previstas para hoy o mañana.' }}</p>
    </template>
    <template v-else>
      <ResumenOperativo :actas="actas" :alertas="alertas" :estado-activo="filtroEstado" @filtrar="filtroEstado = $event" @ver-alertas="cambiar('alertas')" />
      <RutasPanel v-if="vista === 'rutas'" :rutas="rutas" @creada="cargar" />
      <div v-if="actas.length" class="panel flex flex-wrap items-end gap-3 p-4">
        <label class="min-w-48 grow">Buscar<input v-model="busqueda" placeholder="Acta, cliente u orden"></label>
        <label class="w-44">Estado
          <select v-model="filtroEstado">
            <option value="">Todos</option>
            <option value="RECIBIDA">Recibida</option>
            <option value="EN_PLANTA">En planta</option>
            <option value="EN_DESPACHO">En despacho</option>
            <option value="ENTREGADA">Entregada</option>
          </select>
        </label>
        <span class="pb-2 text-xs font-medium tabular-nums text-[#496963]">{{ actasFiltradas.length }} de {{ actas.length }}</span>
      </div>
      <div v-if="actasFiltradas.length" class="panel table-wrap" tabindex="0">
        <table aria-label="Actas de servicio">
          <thead><tr><th>Acta</th><th>Cliente</th><th>Orden</th><th>Estado</th><th>Entrega prevista</th><th v-if="vista === 'rutas'">Ruta y cumplimiento</th><th>Acción</th></tr></thead>
          <tbody><tr v-for="a in actasFiltradas" :key="a.id">
            <td class="tabular-nums">{{ a.numero }}</td><td>{{ a.cliente }}</td><td class="tabular-nums">{{ a.orden ?? 'Pendiente' }}</td>
            <td><span class="tag">{{ etiqueta(a.estado) }}</span></td><td class="tabular-nums">{{ dia(a.entrega_prevista) }}</td>
            <td v-if="vista === 'rutas'">{{ a.ruta ?? 'Sin asignar' }}<br>{{ etiqueta(a.cumplimiento ?? 'SIN_COMPROMISO') }}</td><td><button class="btn-outline" @click="abrir(a.id)">Abrir acta {{ a.numero }}</button></td>
          </tr></tbody>
        </table>
      </div>
      <p v-else-if="!busy && !error" class="panel p-5">{{ actas.length ? 'Sin coincidencias para el filtro aplicado.' : 'Todavía no hay actas registradas.' }}</p>
    </template>
  </main>
</template>
