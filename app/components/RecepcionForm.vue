<script setup lang="ts">
import { LINEAS_NEGOCIO, etiqueta, requiereOrden } from '~/types/operaciones'
import type { Cliente, ClienteDetalle, LineaNegocio } from '~/types/operaciones'
import { errorVisible } from '~/stores/sesion'

const emit = defineEmits<{ creada: [id: number] }>()
const sesion = useSesion()

const busqueda = ref('')
const clientes = ref<Cliente[]>([])
const mostrarListaClientes = ref(false)
const cliente = ref<ClienteDetalle | null>(null)
const clienteId = ref<number>()
const usarSubcliente = ref(false)
const subclienteId = ref<number>()
const segmentoCodigo = ref<LineaNegocio>('ESTERILIZACION INSTITUCIONAL')
const numeroActa = ref('')
const numeroOrden = ref('')
const metodoOrden = ref<'GAS' | 'VAPOR'>('GAS')
const esLogistica = computed(() => sesion.actor?.rol === 'RUTAS')
const tipoServicio = ref<'EtO' | 'Vapor'>('EtO')
const entregadoPor = ref('')
const observaciones = ref('')
const empaque = ref(false)
const transporte = ref(false)

interface LineaForm {
  producto: string
  lote: string
  unidad: string
  declarada: string
  recibida: string
  cajas_recibidas: number
  referencia: string
  empaque: string
  extraAbierto: boolean
}

const plantilla = (): LineaForm => ({
  producto: '',
  lote: '',
  unidad: 'UN',
  declarada: '',
  recibida: '',
  cajas_recibidas: 0,
  referencia: '',
  empaque: '',
  extraAbierto: false,
})

const lineas = ref<LineaForm[]>([plantilla()])
const error = ref('')
const busy = ref(false)

const nuevoAbierto = ref(false)
const nuevoNombre = ref('')
const nuevoNit = ref('')
const nuevoSubcliente = ref('')
const creandoCliente = ref(false)
let debounceTimer: ReturnType<typeof setTimeout> | undefined

const fechaActual = computed(() =>
  new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date()),
)

const totalCajas = computed(() =>
  lineas.value.reduce((acc, l) => acc + (Number(l.cajas_recibidas) || 0), 0),
)

const totalUnidades = computed(() =>
  lineas.value.reduce((acc, l) => acc + (Number(l.recibida) || 0), 0),
)

const fmtNum = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })

watch(busqueda, () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { void buscar() }, 220)
})

async function buscar() {
  error.value = ''
  try {
    clientes.value = await sesion.api<Cliente[]>('/clientes?q=' + encodeURIComponent(busqueda.value.trim()))
  } catch (e) { error.value = errorVisible(e) }
}

async function elegirCliente(c: Cliente) {
  clienteId.value = c.id
  busqueda.value = c.nombre
  mostrarListaClientes.value = false
  await seleccionar()
}

async function cargarSiguiente() {
  try {
    const res = await sesion.api<{ siguiente: string }>('/actas/siguiente')
    if (!numeroActa.value.trim()) numeroActa.value = res.siguiente
  } catch { /* opcional */ }
}

watch(usarSubcliente, (activo) => {
  if (!activo) subclienteId.value = undefined
})

const materialesDisponibles = computed(() => {
  const todos = cliente.value?.materiales ?? []
  if (!subclienteId.value) return todos
  return todos.filter(m => m.subcliente_id === null || m.subcliente_id === subclienteId.value)
})

function aplicarMaterial(linea: LineaForm, event: Event) {
  const raw = (event.target as HTMLSelectElement).value
  if (!raw) return
  const mat = materialesDisponibles.value.find(m => m.id === Number(raw))
  if (!mat) return
  linea.producto = mat.descripcion
  linea.referencia = mat.referencia ?? ''
  linea.empaque = mat.empaque ?? ''
  if (mat.referencia || mat.empaque) linea.extraAbierto = true
}

async function seleccionar() {
  cliente.value = null
  usarSubcliente.value = false
  subclienteId.value = undefined
  if (clienteId.value) {
    try {
      cliente.value = await sesion.api<ClienteDetalle>('/clientes/' + clienteId.value)
      const segs = (cliente.value.segmentos ?? [])
        .map(s => s.codigo)
        .filter((c): c is LineaNegocio => (LINEAS_NEGOCIO as readonly string[]).includes(c))
      if (segs.length >= 1) segmentoCodigo.value = segs[0]!
    } catch (e) { error.value = errorVisible(e) }
  }
}

async function crearClienteNuevo() {
  if (!nuevoNombre.value.trim()) return
  creandoCliente.value = true
  error.value = ''
  try {
    const creado = await sesion.api<{ id: number; nombre: string; nit: string | null; subcliente: { id: number; nombre: string } | null }>('/clientes', {
      method: 'POST',
      body: {
        nombre: nuevoNombre.value.trim(),
        nit: nuevoNit.value.trim() || undefined,
        subcliente: nuevoSubcliente.value.trim() || undefined,
      },
    })
    busqueda.value = creado.nombre
    await buscar()
    clienteId.value = creado.id
    await seleccionar()
    if (creado.subcliente) subclienteId.value = creado.subcliente.id
    nuevoNombre.value = ''
    nuevoNit.value = ''
    nuevoSubcliente.value = ''
    nuevoAbierto.value = false
  } catch (e) { error.value = errorVisible(e) }
  finally { creandoCliente.value = false }
}

function duplicarLinea(index: number) {
  const base = lineas.value[index]
  if (!base) return
  lineas.value.splice(index + 1, 0, {
    ...base,
    lote: '',
    recibida: '',
    cajas_recibidas: 0,
    declarada: '',
  })
}

async function crear() {
  error.value = ''
  if (!clienteId.value) {
    error.value = 'Selecciona un cliente antes de registrar el acta.'
    return
  }
  const invalida = lineas.value.find(l => !(Number(l.recibida) > 0))
  if (invalida) {
    error.value = 'Todas las líneas deben tener una cantidad recibida mayor a cero.'
    return
  }
  busy.value = true
  try {
    const resultado = await sesion.api<{ id: number }>('/actas', {
      method: 'POST',
      body: {
        numero: numeroActa.value.trim() || undefined,
        cliente_id: clienteId.value,
        subcliente_id: subclienteId.value || undefined,
        segmento_codigo: segmentoCodigo.value,
        recibido_en: new Date().toISOString(),
        tipo_servicio: tipoServicio.value.trim(),
        entregado_cliente_por: entregadoPor.value.trim() || undefined,
        observaciones: observaciones.value.trim() || undefined,
        empaque: empaque.value,
        transporte: transporte.value,
        orden: esLogistica.value
          ? { numero: numeroOrden.value.trim(), metodo: metodoOrden.value }
          : undefined,
        lineas: lineas.value.map(l => ({
          producto: l.producto.trim(),
          lote: l.lote.trim(),
          unidad: l.unidad.trim(),
          recibida: l.recibida.trim(),
          cajas_recibidas: Number(l.cajas_recibidas) || 0,
          declarada: l.declarada.trim() || undefined,
          referencia: l.referencia.trim() || undefined,
          empaque: l.empaque.trim() || undefined,
        })),
      },
    })
    emit('creada', resultado.id)
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

onMounted(() => {
  void buscar()
  void cargarSiguiente()
})
</script>

<template>
  <section class="panel overflow-hidden text-left">
    <!-- Encabezado con acento de marca -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#d6e4e3] bg-gradient-to-r from-[#064852] via-[#0b646c] to-[#107d7f] px-5 py-4 text-white sm:px-7">
      <div>
        <div class="flex items-center gap-2">
          <span class="rounded-full bg-[#fa5924] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">R-LG-04</span>
          <span class="text-xs font-medium text-[#b5ecee]">Acta de Servicio</span>
        </div>
        <h2 class="mt-1 text-xl font-bold tracking-tight text-white">Registrar nueva recepción</h2>
        <p class="mt-0.5 text-xs text-[#d6f4f5]">Los datos ingresados se replican automáticamente en encabezado, transporte y firmas del formato.</p>
      </div>
      <button
        type="button"
        class="rounded-lg border border-white/30 bg-white/12 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/22"
        @click="nuevoAbierto = !nuevoAbierto"
      >
        {{ nuevoAbierto ? 'Cerrar nuevo cliente' : '+ Nuevo cliente' }}
      </button>
    </div>

    <div class="space-y-6 p-5 sm:p-7">
      <!-- Panel colapsable para crear cliente nuevo -->
      <div v-if="nuevoAbierto" class="space-y-3 rounded-xl border border-[#1eb9bc]/50 bg-[#f0fbfb] p-4">
        <div class="flex items-center justify-between gap-2">
          <p class="text-sm font-bold text-[#064852]">Crear cliente nuevo en el maestro</p>
          <span class="text-[11px] font-semibold text-[#107d7f]">Disponible de inmediato en todas las áreas</span>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          <label>Razón social / Cliente *<input v-model="nuevoNombre" maxlength="200" placeholder="Ej. CLÍNICA SAN RAFAEL S.A.S."></label>
          <label>NIT (opcional)<input v-model="nuevoNit" maxlength="24" placeholder="Ej. 900123456-1"></label>
          <label>Subcliente / Sede (opcional)<input v-model="nuevoSubcliente" maxlength="200" placeholder="Solo si aplica"></label>
        </div>
        <button type="button" class="btn-teal !text-xs" :disabled="creandoCliente || !nuevoNombre.trim()" @click="crearClienteNuevo">
          {{ creandoCliente ? 'Guardando cliente…' : 'Guardar y seleccionar cliente' }}
        </button>
      </div>

      <form class="space-y-6" @submit.prevent="crear">
        <!-- BLOQUE 1: Encabezado del Acta (Cliente + Consecutivo + Tipo de servicio) -->
        <div class="space-y-4 rounded-xl border border-[#d6e4e3] bg-[#fafdfd] p-4 sm:p-5">
          <div class="flex items-center gap-2.5">
            <span class="flex h-6 w-6 items-center justify-center rounded-full bg-[#064852] text-xs font-bold text-white">1</span>
            <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Encabezado del Acta</h3>
          </div>

          <div class="relative">
            <label>
              Cliente *
              <input
                v-model="busqueda"
                type="search"
                autocomplete="off"
                placeholder="Escribe para buscar cliente por nombre o NIT…"
                @focus="mostrarListaClientes = true"
                @input="mostrarListaClientes = true; clienteId = undefined; cliente = null"
              >
            </label>
            <ul
              v-if="mostrarListaClientes && clientes.length"
              class="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-[#bfe4e5] bg-white p-1 shadow-lg"
            >
              <li v-for="c in clientes" :key="c.id">
                <button
                  type="button"
                  class="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-[#122a2e] transition hover:bg-[#eefafa] hover:text-[#064852]"
                  :class="clienteId === c.id ? 'bg-[#e5f6f6] font-bold text-[#064852]' : ''"
                  @click="elegirCliente(c)"
                >
                  <span>{{ c.nombre }}</span>
                </button>
              </li>
            </ul>
            <p v-else-if="mostrarListaClientes && busqueda.trim() && !clientes.length" class="mt-1 text-xs text-[#516b6e]">
              Sin resultados para "{{ busqueda }}". Puedes usar "+ Nuevo cliente".
            </p>
          </div>

          <div v-if="cliente?.subclientes.length" class="flex flex-wrap items-center gap-3">
            <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#107d7f]">
              <input v-model="usarSubcliente" type="checkbox" class="h-4 w-4 accent-[#107d7f]">
              Asociar a un subcliente / sede ({{ cliente.subclientes.length }} disponibles)
            </label>
          </div>

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label v-if="usarSubcliente && cliente?.subclientes.length">
              Subcliente / Sede
              <select v-model="subclienteId">
                <option :value="undefined">Selecciona un subcliente…</option>
                <option v-for="s in cliente.subclientes" :key="s.id" :value="s.id">{{ s.nombre }}</option>
              </select>
            </label>

            <label>
              Línea de negocio (Segmento) *
              <select v-model="segmentoCodigo" required :disabled="esLogistica">
                <option v-for="seg in LINEAS_NEGOCIO" :key="seg" :value="seg">{{ etiqueta(seg) }}</option>
              </select>
            </label>

            <label>
              Consecutivo del acta (R-LG-04) *
              <input v-model="numeroActa" maxlength="40" placeholder="Sugerido automático (editable)" required>
            </label>

            <label v-if="esLogistica">
              Consecutivo físico Orden (R-ES-02) *
              <input v-model="numeroOrden" maxlength="40" placeholder="Número de talonario físico" required>
            </label>

            <label v-if="esLogistica">
              Método de esterilización *
              <select v-model="metodoOrden" required>
                <option value="GAS">Gas (EtO)</option>
                <option value="VAPOR">Vapor</option>
              </select>
            </label>

            <label>
              Tipo de servicio *
              <select v-model="tipoServicio" required>
                <option value="EtO">EtO</option>
                <option value="Vapor">Vapor</option>
              </select>
            </label>
          </div>

          <!-- Contexto del cliente seleccionado -->
          <div v-if="cliente" class="flex flex-wrap items-center gap-2 rounded-lg border border-[#cde6e6] bg-white px-3.5 py-2.5 text-xs">
            <span class="font-bold text-[#064852]">{{ cliente.nombre }}</span>
            <span v-if="cliente.subclientes.length" class="rounded-full bg-[#e5f6f6] px-2.5 py-0.5 font-semibold text-[#107d7f]">
              {{ cliente.subclientes.length }} {{ cliente.subclientes.length === 1 ? 'subcliente' : 'subclientes' }}
            </span>
            <span
              class="rounded-full px-2.5 py-0.5 font-semibold"
              :class="requiereOrden(segmentoCodigo) ? 'bg-[#fff0ea] text-[#d94111]' : 'bg-[#eefafa] text-[#0c6668]'"
            >
              {{ requiereOrden(segmentoCodigo)
                ? 'Lleva Acta (R-LG-04) + Orden de Esterilización (R-ES-02)'
                : 'Solo Acta de Servicio (R-LG-04) · Pasa directo a Planta' }}
            </span>
          </div>
        </div>

        <!-- BLOQUE 2: Descripción del Servicio y Recepción de Producto -->
        <div class="space-y-4 rounded-xl border border-[#cde6e6] bg-[#f7fcfc] p-4 sm:p-5">
          <div class="flex items-center gap-2.5">
            <span class="flex h-6 w-6 items-center justify-center rounded-full bg-[#1eb9bc] text-xs font-bold text-white">2</span>
            <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Descripción del servicio y Recepción</h3>
          </div>

          <div class="grid gap-3 sm:grid-cols-3">
            <div class="flex items-center justify-between rounded-lg border border-[#bfe4e5] bg-white px-3.5 py-2.5">
              <div>
                <p class="text-xs font-bold uppercase text-[#064852]">Esterilización</p>
                <p class="text-[11px] text-[#516b6e]">Servicio principal</p>
              </div>
              <span class="rounded-full bg-[#064852] px-2.5 py-0.5 text-[11px] font-bold text-white">APLICA</span>
            </div>

            <label class="flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 transition" :class="empaque ? 'border-[#1eb9bc] bg-[#e9fafa]' : 'border-[#d6e4e3] bg-white'">
              <div>
                <p class="text-xs font-bold uppercase text-[#064852]">Empaque</p>
                <p class="text-[11px] font-medium" :class="empaque ? 'text-[#107d7f]' : 'text-[#516b6e]'">{{ empaque ? 'APLICA' : 'NO APLICA' }}</p>
              </div>
              <input v-model="empaque" type="checkbox" class="h-4 w-4 accent-[#107d7f]">
            </label>

            <label class="flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 transition" :class="transporte ? 'border-[#fa5924] bg-[#fff3ee]' : 'border-[#d6e4e3] bg-white'">
              <div>
                <p class="text-xs font-bold uppercase text-[#064852]">Transporte</p>
                <p class="text-[11px] font-medium" :class="transporte ? 'text-[#d94111]' : 'text-[#516b6e]'">{{ transporte ? 'APLICA' : 'NO APLICA' }}</p>
              </div>
              <input v-model="transporte" type="checkbox" class="h-4 w-4 accent-[#fa5924]">
            </label>
          </div>

          <div class="grid gap-3 sm:grid-cols-3">
            <div class="rounded-lg border border-[#d6e4e3] bg-white px-3.5 py-2.5">
              <p class="text-[11px] font-bold uppercase tracking-wide text-[#516b6e]">Fecha y hora (Bogotá)</p>
              <p class="mt-0.5 text-sm font-semibold tabular-nums text-[#064852]">{{ fechaActual }}</p>
            </div>
            <div class="rounded-lg border border-[#d6e4e3] bg-white px-3.5 py-2.5">
              <p class="text-[11px] font-bold uppercase tracking-wide text-[#516b6e]">Recibido por (Sterinova)</p>
              <p class="mt-0.5 text-sm font-semibold text-[#064852]">{{ sesion.actor?.nombre }}</p>
            </div>
            <label>
              Entregado por (Cliente / Transporte)
              <input v-model="entregadoPor" maxlength="160" placeholder="Nombre de quien entrega">
            </label>
          </div>
        </div>

        <!-- BLOQUE 3: Productos y lotes recibidos -->
        <div class="space-y-3 rounded-xl border border-[#f5d0c4] bg-[#fffaf8] p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="flex h-6 w-6 items-center justify-center rounded-full bg-[#fa5924] text-xs font-bold text-white">3</span>
              <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Productos y lotes recibidos</h3>
            </div>
            <span class="rounded-full bg-[#fff0ea] px-3 py-1 text-xs font-bold tabular-nums text-[#d94111]">
              {{ lineas.length }} {{ lineas.length === 1 ? 'producto' : 'productos' }}
            </span>
          </div>

          <fieldset
            v-for="(l, i) in lineas"
            :key="i"
            class="space-y-3 rounded-xl border border-[#e3d4cf] bg-white p-4 shadow-2xs"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef3f3] pb-2">
              <legend class="text-sm font-bold text-[#064852]">Producto {{ i + 1 }}</legend>
              <div class="flex items-center gap-2">
                <button type="button" class="rounded-md border border-[#cfe0e0] bg-[#f4fafa] px-2.5 py-1 text-xs font-semibold text-[#107d7f] hover:bg-[#e5f6f6]" @click="duplicarLinea(i)">
                  Duplicar
                </button>
                <button v-if="lineas.length > 1" type="button" class="rounded-md border border-[#f5c2b3] bg-[#fff3ef] px-2.5 py-1 text-xs font-semibold text-[#c22710] hover:bg-[#fde4dc]" @click="lineas.splice(i, 1)">
                  Quitar
                </button>
              </div>
            </div>

            <div v-if="materialesDisponibles.length" class="rounded-lg border border-[#cde6e6] bg-[#f4fbfb] p-2.5">
              <label class="text-xs font-semibold text-[#064852]">
                Cargar material del catálogo del cliente (opcional — editable)
                <select class="mt-1" @change="aplicarMaterial(l, $event)">
                  <option value="">Selecciona para prellenar descripción, referencia y empaque…</option>
                  <option v-for="m in materialesDisponibles" :key="m.id" :value="m.id">
                    {{ m.descripcion }}{{ m.referencia ? ` · Ref: ${m.referencia}` : '' }}{{ m.empaque ? ` · ${m.empaque}` : '' }}
                  </option>
                </select>
              </label>
            </div>

            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <label class="sm:col-span-2 lg:col-span-3">
                Descripción del producto *
                <input v-model="l.producto" maxlength="240" placeholder="Ej. CAMPO DE BOCA ALFASAFE SMS 35GR" required>
              </label>
              <label class="lg:col-span-1">
                Lote *
                <input v-model="l.lote" maxlength="100" placeholder="Ej. 26ROCAS014-1" required>
              </label>
              <label class="lg:col-span-1">
                Cantidad recibida *
                <input v-model="l.recibida" inputmode="decimal" pattern="[0-9]{1,10}([.][0-9]{1,3})?" placeholder="Ej. 11550" required>
              </label>
              <label class="lg:col-span-1">
                Cajas recibidas *
                <input v-model.number="l.cajas_recibidas" type="number" min="0" step="1" required>
              </label>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label class="w-28">
                Unidad *
                <input v-model="l.unidad" maxlength="24" required>
              </label>
              <button
                type="button"
                class="text-xs font-semibold text-[#107d7f] underline decoration-[#1eb9bc]/50 underline-offset-2 hover:text-[#064852]"
                @click="l.extraAbierto = !l.extraAbierto"
              >
                {{ l.extraAbierto ? 'Ocultar datos opcionales' : '+ Datos opcionales (declarada, referencia, empaque)' }}
              </button>
            </div>

            <div v-if="l.extraAbierto" class="grid gap-3 rounded-lg bg-[#f6fafa] p-3 sm:grid-cols-3">
              <label>Cantidad declarada<input v-model="l.declarada" inputmode="decimal" pattern="[0-9]{1,10}([.][0-9]{1,3})?"></label>
              <label>Referencia<input v-model="l.referencia" maxlength="160"></label>
              <label>Empaque<input v-model="l.empaque" maxlength="160"></label>
            </div>
          </fieldset>

          <button class="btn-outline !text-xs" type="button" @click="lineas.push(plantilla())">
            + Agregar otro producto
          </button>
        </div>

        <!-- Cierre: Totales en vivo + Observaciones + Guardar -->
        <div class="space-y-4">
          <div class="grid gap-3 rounded-xl border border-[#cde0e0] bg-gradient-to-r from-[#f2f9f9] to-[#fff6f2] p-4 sm:grid-cols-3">
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wide text-[#516b6e]">Líneas registradas</p>
              <p class="mt-0.5 text-xl font-bold tabular-nums text-[#064852]">{{ lineas.length }}</p>
            </div>
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wide text-[#516b6e]">Total unidades recibidas</p>
              <p class="mt-0.5 text-xl font-bold tabular-nums text-[#107d7f]">{{ fmtNum.format(totalUnidades) }}</p>
            </div>
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wide text-[#516b6e]">Total cajas recibidas</p>
              <p class="mt-0.5 text-xl font-bold tabular-nums text-[#fa5924]">{{ totalCajas }}</p>
            </div>
          </div>

          <label>
            Observaciones (Recepción)
            <textarea v-model="observaciones" rows="2" maxlength="4000" placeholder="Ej. O.C. 9874 u observaciones de ingreso…"></textarea>
          </label>

          <p v-if="error" class="error" role="alert">{{ error }}</p>

          <div class="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button class="btn px-6 py-3 text-sm" :disabled="busy">
              {{ busy ? 'Registrando acta…' : 'Registrar Acta de Servicio' }}
            </button>
          </div>
        </div>
      </form>
    </div>
  </section>
</template>
