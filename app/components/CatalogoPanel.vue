<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import type { ClienteDetalle, ClienteMaterial } from '~/types/operaciones'

interface ResumenCatalogo { clientes: number; subclientes: number; segmentos: number; materiales: number }
interface ResultadoImportacion {
  filas_maestro: number
  matrices: number
  subclientes: number
  segmentos: number
  materiales: number
  matrices_sin_nit: number
  matrices_sin_segmento: number
  nits_en_revision: number
}
interface ClienteItem { id: number; nombre: string; nit: string | null }

const sesion = useSesion()
const resumen = ref<ResumenCatalogo>({ clientes: 0, subclientes: 0, segmentos: 0, materiales: 0 })
const clientes = ref<ClienteItem[]>([])
const filtro = ref('')
const archivo = ref<File | null>(null)
const busy = ref(false)
const error = ref('')
const resultado = ref<ResultadoImportacion | null>(null)

// Crear cliente nuevo
const nuevoNombre = ref('')
const nuevoNit = ref('')
const usaNuevoSubcliente = ref(false)
const nuevoSubcliente = ref('')
const mensajeCliente = ref('')

// Ficha de edición de cliente seleccionado
const detalle = ref<ClienteDetalle | null>(null)
const editNombre = ref('')
const editNit = ref('')
const mostrarSubclientes = ref(false)
const subNombreNuevo = ref('')

// Gestión de materiales del cliente
const matEditId = ref<number | null>(null)
const matDesc = ref('')
const matRef = ref('')
const matEmpaque = ref('')
const matSubId = ref<number | null>(null)
const mensajeDetalle = ref('')

let debounceTimer: ReturnType<typeof setTimeout> | undefined

watch(filtro, () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { void cargar() }, 240)
})

async function cargar() {
  error.value = ''
  try {
    const [r, lista] = await Promise.all([
      sesion.api<ResumenCatalogo>('/clientes/resumen'),
      sesion.api<ClienteItem[]>('/clientes?q=' + encodeURIComponent(filtro.value.trim())),
    ])
    resumen.value = r
    clientes.value = lista
  } catch (e) { error.value = errorVisible(e) }
}

async function abrirCliente(id: number) {
  error.value = ''
  mensajeDetalle.value = ''
  matEditId.value = null
  matDesc.value = ''
  matRef.value = ''
  matEmpaque.value = ''
  matSubId.value = null
  try {
    const d = await sesion.api<ClienteDetalle>('/clientes/' + id)
    detalle.value = d
    editNombre.value = d.nombre
    editNit.value = d.nit ?? ''
    mostrarSubclientes.value = d.subclientes.length > 0
  } catch (e) { error.value = errorVisible(e) }
}

async function crearCliente() {
  if (!nuevoNombre.value.trim()) return
  busy.value = true
  error.value = ''
  mensajeCliente.value = ''
  try {
    const c = await sesion.api<{ id: number; nombre: string }>('/clientes', {
      method: 'POST',
      body: {
        nombre: nuevoNombre.value.trim(),
        nit: nuevoNit.value.trim() || undefined,
        subcliente: usaNuevoSubcliente.value && nuevoSubcliente.value.trim() ? nuevoSubcliente.value.trim() : undefined,
      },
    })
    nuevoNombre.value = ''
    nuevoNit.value = ''
    nuevoSubcliente.value = ''
    usaNuevoSubcliente.value = false
    mensajeCliente.value = `Cliente "${c.nombre}" guardado en el catálogo.`
    await cargar()
    await abrirCliente(c.id)
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function guardarCliente() {
  if (!detalle.value || !editNombre.value.trim()) return
  busy.value = true
  error.value = ''
  mensajeDetalle.value = ''
  try {
    await sesion.api('/clientes/' + detalle.value.id, {
      method: 'PUT',
      body: { nombre: editNombre.value.trim(), nit: editNit.value.trim() || null },
    })
    mensajeDetalle.value = 'Datos del cliente actualizados.'
    await Promise.all([cargar(), abrirCliente(detalle.value.id)])
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function eliminarCliente() {
  if (!detalle.value) return
  if (!confirm(`¿Eliminar el cliente "${detalle.value.nombre}" del catálogo? Solo se permite si no tiene actas registradas.`)) return
  busy.value = true
  error.value = ''
  try {
    await sesion.api('/clientes/' + detalle.value.id, { method: 'DELETE' })
    detalle.value = null
    mensajeCliente.value = 'Cliente eliminado del catálogo.'
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function agregarSubcliente() {
  if (!detalle.value || !subNombreNuevo.value.trim()) return
  busy.value = true
  error.value = ''
  try {
    await sesion.api(`/clientes/${detalle.value.id}/subclientes`, {
      method: 'POST',
      body: { nombre: subNombreNuevo.value.trim() },
    })
    subNombreNuevo.value = ''
    await Promise.all([cargar(), abrirCliente(detalle.value.id)])
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function eliminarSubcliente(subId: number) {
  if (!detalle.value) return
  busy.value = true
  error.value = ''
  try {
    await sesion.api(`/clientes/${detalle.value.id}/subclientes/${subId}`, { method: 'DELETE' })
    await Promise.all([cargar(), abrirCliente(detalle.value.id)])
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

function editarMaterial(m: ClienteMaterial) {
  matEditId.value = m.id
  matDesc.value = m.descripcion
  matRef.value = m.referencia ?? ''
  matEmpaque.value = m.empaque ?? ''
  matSubId.value = m.subcliente_id
}

function cancelarEdicionMaterial() {
  matEditId.value = null
  matDesc.value = ''
  matRef.value = ''
  matEmpaque.value = ''
  matSubId.value = null
}

async function guardarMaterial() {
  if (!detalle.value || !matDesc.value.trim()) return
  busy.value = true
  error.value = ''
  mensajeDetalle.value = ''
  const payload = {
    descripcion: matDesc.value.trim(),
    referencia: matRef.value.trim() || null,
    empaque: matEmpaque.value.trim() || null,
    subcliente_id: mostrarSubclientes.value ? matSubId.value : null,
  }
  try {
    if (matEditId.value) {
      await sesion.api(`/clientes/${detalle.value.id}/materiales/${matEditId.value}`, {
        method: 'PUT',
        body: payload,
      })
      mensajeDetalle.value = 'Material actualizado.'
    } else {
      await sesion.api(`/clientes/${detalle.value.id}/materiales`, {
        method: 'POST',
        body: payload,
      })
      mensajeDetalle.value = 'Material agregado al catálogo del cliente.'
    }
    cancelarEdicionMaterial()
    await Promise.all([cargar(), abrirCliente(detalle.value.id)])
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function eliminarMaterial(matId: number) {
  if (!detalle.value) return
  busy.value = true
  error.value = ''
  try {
    await sesion.api(`/clientes/${detalle.value.id}/materiales/${matId}`, { method: 'DELETE' })
    await Promise.all([cargar(), abrirCliente(detalle.value.id)])
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

function nombreSubcliente(subId: number | null) {
  if (!subId || !detalle.value) return 'General'
  return detalle.value.subclientes.find(s => s.id === subId)?.nombre ?? 'General'
}

function seleccionarArchivo(event: Event) {
  const input = event.target as HTMLInputElement
  archivo.value = input.files?.[0] ?? null
  error.value = ''
  resultado.value = null
}

function leerBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '')
      const comma = dataUrl.indexOf(',')
      resolve(comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl)
    }
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'))
    reader.readAsDataURL(file)
  })
}

async function importar() {
  if (!archivo.value) return
  busy.value = true
  error.value = ''
  resultado.value = null
  try {
    const contenido_base64 = await leerBase64(archivo.value)
    resultado.value = await sesion.api<ResultadoImportacion>('/clientes/importar-maestro', {
      method: 'POST',
      body: { nombre: archivo.value.name, contenido_base64 },
    })
    archivo.value = null
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

onMounted(() => { void cargar() })
</script>

<template>
  <section class="space-y-5 text-left">
    <!-- 4 KPIs del catálogo con paleta Sterinova -->
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div class="panel p-4">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#064852]">Clientes matrices</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#064852]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#064852]">{{ resumen.clientes }}</p>
      </div>
      <div class="panel p-4">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Subclientes / sedes</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#1eb9bc]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#0b5c5e]">{{ resumen.subclientes }}</p>
      </div>
      <div class="panel p-4">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#0c6668]">Materiales catálogo</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#107d7f]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#0c6668]">{{ resumen.materiales }}</p>
      </div>
      <div class="panel p-4">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#d94111]">Segmentos</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#fa5924]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#c43408]">{{ resumen.segmentos }}</p>
      </div>
    </div>

    <p v-if="error" role="alert" class="error">{{ error }}</p>

    <!-- Importación de maestro -->
    <div class="panel overflow-hidden">
      <div class="border-b border-[#d6e4e3] bg-gradient-to-r from-[#064852] via-[#0c5f65] to-[#107d7f] px-5 py-4 text-white">
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#f9bb58]">Sincronización masiva</p>
        <h2 class="text-lg font-bold text-white">Importar base de datos maestra</h2>
      </div>
      <div class="space-y-4 p-5">
        <p class="text-sm text-[#355659]">
          Sube tu archivo Excel (<code>.xlsx</code> con hoja <strong>Maestro</strong>) o <code>.csv</code> con la columna <strong>CLIENTE ACTA DE SERVICIO</strong>. El sistema importa clientes, NITs, subclientes, segmentos y los materiales (<strong>Descripción</strong>, <strong>Referencia</strong>, <strong>Empaque</strong>; nunca lote).
        </p>

        <div class="flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed border-[#1eb9bc]/60 bg-[#f2fbfb] p-4">
          <input
            type="file"
            accept=".xlsx,.csv"
            class="text-sm text-[#064852] file:mr-3 file:rounded-lg file:border-0 file:bg-[#064852] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#107d7f]"
            :disabled="busy"
            @change="seleccionarArchivo"
          >
          <button class="btn text-xs" :disabled="busy || !archivo" @click="importar">
            {{ busy ? 'Importando maestro…' : 'Importar archivo' }}
          </button>
        </div>

        <div v-if="resultado" class="rounded-xl border border-[#9edbdb] bg-[#eefafa] p-4 text-sm text-[#064852]">
          <p class="font-bold">Importación completada correctamente</p>
          <div class="mt-2 grid gap-2 text-xs sm:grid-cols-4">
            <p>Filas procesadas: <strong class="tabular-nums">{{ resultado.filas_maestro }}</strong></p>
            <p>Clientes matrices: <strong class="tabular-nums">{{ resultado.matrices }}</strong></p>
            <p>Subclientes: <strong class="tabular-nums">{{ resultado.subclientes }}</strong></p>
            <p>Materiales: <strong class="tabular-nums">{{ resultado.materiales }}</strong></p>
            <p>Segmentos: <strong class="tabular-nums">{{ resultado.segmentos }}</strong></p>
            <p>Sin NIT validado: <strong class="tabular-nums">{{ resultado.matrices_sin_nit }}</strong></p>
            <p>NITs en revisión: <strong class="tabular-nums">{{ resultado.nits_en_revision }}</strong></p>
          </div>
        </div>
      </div>
    </div>

    <!-- Crear cliente nuevo (subcliente opcional por checkbox) -->
    <div class="panel space-y-4 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-base font-bold text-[#064852]">Crear cliente nuevo</h2>
        <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#107d7f]">
          <input v-model="usaNuevoSubcliente" type="checkbox" class="h-4 w-4 accent-[#107d7f]">
          Incluir subcliente / sede
        </label>
      </div>
      <div class="grid gap-3 sm:grid-cols-3">
        <label>Razón social / Cliente *<input v-model="nuevoNombre" maxlength="200" placeholder="Nombre del cliente"></label>
        <label>NIT (opcional)<input v-model="nuevoNit" maxlength="24" placeholder="Ej. 900123456-1"></label>
        <label v-if="usaNuevoSubcliente">Subcliente / Sede<input v-model="nuevoSubcliente" maxlength="200" placeholder="Nombre del subcliente"></label>
      </div>
      <p v-if="mensajeCliente" role="status" class="rounded-lg border border-[#9edbdb] bg-[#eefafa] px-4 py-2 text-xs font-semibold text-[#064852]">{{ mensajeCliente }}</p>
      <button type="button" class="btn-teal text-xs" :disabled="busy || !nuevoNombre.trim()" @click="crearCliente">
        {{ busy ? 'Guardando…' : '+ Guardar cliente' }}
      </button>
    </div>

    <!-- Ficha de gestión del cliente seleccionado -->
    <div v-if="detalle" class="panel space-y-5 border-2 border-[#1eb9bc]/60 p-5">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[#d6e4e3] pb-3">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Gestión de cliente y materiales</p>
          <h3 class="text-lg font-bold text-[#064852]">{{ detalle.nombre }}</h3>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="rounded-lg border border-[#f5c2b3] bg-[#fff3ef] px-3 py-1.5 text-xs font-semibold text-[#c22710] hover:bg-[#fde4dc]" :disabled="busy" @click="eliminarCliente">
            Eliminar cliente
          </button>
          <button type="button" class="btn-outline !px-3 !py-1.5 !text-xs" @click="detalle = null">
            Cerrar
          </button>
        </div>
      </div>

      <p v-if="mensajeDetalle" role="status" class="rounded-lg border border-[#9edbdb] bg-[#eefafa] px-4 py-2 text-xs font-semibold text-[#064852]">{{ mensajeDetalle }}</p>

      <!-- Editar cliente -->
      <div class="grid gap-3 sm:grid-cols-3">
        <label class="sm:col-span-2">Razón social / Cliente *<input v-model="editNombre" maxlength="200"></label>
        <label>NIT<input v-model="editNit" maxlength="24" placeholder="Ej. 900123456-1"></label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#107d7f]">
          <input v-model="mostrarSubclientes" type="checkbox" class="h-4 w-4 accent-[#107d7f]">
          Gestionar subclientes / sedes ({{ detalle.subclientes.length }})
        </label>
        <button type="button" class="btn-teal !text-xs" :disabled="busy || !editNombre.trim()" @click="guardarCliente">
          Guardar cambios del cliente
        </button>
      </div>

      <!-- Subclientes opcionales -->
      <div v-if="mostrarSubclientes" class="space-y-3 rounded-xl border border-[#d6e4e3] bg-[#f7fcfc] p-4">
        <p class="text-xs font-bold uppercase tracking-wide text-[#064852]">Subclientes / Sedes</p>
        <div class="flex flex-wrap gap-2">
          <input v-model="subNombreNuevo" maxlength="200" placeholder="Nuevo subcliente…" class="min-w-52 grow">
          <button type="button" class="btn-outline !text-xs" :disabled="busy || !subNombreNuevo.trim()" @click="agregarSubcliente">
            + Agregar subcliente
          </button>
        </div>
        <div v-if="detalle.subclientes.length" class="flex flex-wrap gap-2">
          <span
            v-for="s in detalle.subclientes"
            :key="s.id"
            class="inline-flex items-center gap-2 rounded-full border border-[#bfe4e5] bg-white px-3 py-1 text-xs font-semibold text-[#064852]"
          >
            {{ s.nombre }}
            <button type="button" class="text-[#c22710] hover:underline" :disabled="busy" @click="eliminarSubcliente(s.id)">×</button>
          </span>
        </div>
        <p v-else class="text-xs text-[#516b6e]">Sin subclientes registrados.</p>
      </div>

      <!-- Materiales del cliente (Descripción, Referencia, Empaque — sin lote) -->
      <div class="space-y-3 rounded-xl border border-[#cde6e6] bg-[#fafdfd] p-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p class="text-xs font-bold uppercase tracking-wide text-[#064852]">Materiales / Productos frecuentes</p>
            <p class="text-[11px] text-[#516b6e]">Se prellenan en Recepción al elegir el cliente (siempre editables). El lote se ingresa en cada acta.</p>
          </div>
          <span class="rounded-full bg-[#e5f6f6] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#064852]">
            {{ detalle.materiales?.length ?? 0 }} materiales
          </span>
        </div>

        <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label>Descripción del material *<input v-model="matDesc" maxlength="240" placeholder="Ej. CAMPO"></label>
          <label>Referencia del material<input v-model="matRef" maxlength="160" placeholder="Ej. DE BOCA ESTERIL SMS 35GR"></label>
          <label>Empaque<input v-model="matEmpaque" maxlength="160" placeholder="Ej. BOLSA PGM X 1 UND"></label>
          <label v-if="mostrarSubclientes && detalle.subclientes.length">
            Subcliente (opcional)
            <select v-model="matSubId">
              <option :value="null">General del cliente</option>
              <option v-for="s in detalle.subclientes" :key="s.id" :value="s.id">{{ s.nombre }}</option>
            </select>
          </label>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="btn !px-3.5 !py-1.5 !text-xs" :disabled="busy || !matDesc.trim()" @click="guardarMaterial">
            {{ matEditId ? 'Actualizar material' : '+ Agregar material' }}
          </button>
          <button v-if="matEditId" type="button" class="btn-outline !px-3 !py-1.5 !text-xs" @click="cancelarEdicionMaterial">
            Cancelar edición
          </button>
        </div>

        <div v-if="detalle.materiales?.length" class="table-wrap rounded-xl border border-[#d6e4e3] bg-white" tabindex="0">
          <table aria-label="Materiales del cliente">
            <thead>
              <tr>
                <th>Descripción</th>
                <th>Referencia</th>
                <th>Empaque</th>
                <th v-if="detalle.subclientes.length">Subcliente</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in detalle.materiales" :key="m.id">
                <td class="font-semibold text-[#064852]">{{ m.descripcion }}</td>
                <td class="text-[#355659]">{{ m.referencia ?? '—' }}</td>
                <td class="text-[#516b6e]">{{ m.empaque ?? '—' }}</td>
                <td v-if="detalle.subclientes.length" class="text-xs text-[#107d7f]">{{ nombreSubcliente(m.subcliente_id) }}</td>
                <td class="whitespace-nowrap">
                  <button type="button" class="mr-2 text-xs font-semibold text-[#107d7f] hover:underline" @click="editarMaterial(m)">Editar</button>
                  <button type="button" class="text-xs font-semibold text-[#c22710] hover:underline" :disabled="busy" @click="eliminarMaterial(m.id)">Eliminar</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="text-xs text-[#516b6e]">Aún no hay materiales registrados para este cliente.</p>
      </div>
    </div>

    <!-- Consulta de catálogo -->
    <div class="panel space-y-4 p-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <label class="min-w-52 grow">
          Buscar cliente en catálogo
          <input v-model="filtro" type="search" placeholder="Escribe parte del nombre o NIT…">
        </label>
        <span class="rounded-full bg-[#edf6f6] px-3 py-1.5 text-xs font-semibold tabular-nums text-[#064852]">
          {{ clientes.length }} resultados
        </span>
      </div>

      <div v-if="clientes.length" class="table-wrap rounded-xl border border-[#d6e4e3]" tabindex="0">
        <table aria-label="Clientes del catálogo maestro">
          <thead>
            <tr>
              <th>Cliente matriz</th>
              <th>NIT</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in clientes" :key="c.id" :class="detalle?.id === c.id ? 'bg-[#eefafa]' : ''">
              <td class="font-semibold text-[#064852]">{{ c.nombre }}</td>
              <td class="tabular-nums text-[#516b6e]">{{ c.nit ?? 'Sin NIT validado' }}</td>
              <td>
                <button type="button" class="text-xs font-semibold text-[#107d7f] hover:underline" @click="abrirCliente(c.id)">
                  Editar / Materiales
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="text-sm text-[#516b6e]">No se encontraron clientes con ese criterio.</p>
    </div>
  </section>
</template>
