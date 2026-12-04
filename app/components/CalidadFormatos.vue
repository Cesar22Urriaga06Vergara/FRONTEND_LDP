<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import { dia } from '~/types/operaciones'
import type { EsquemaFormato, FormatoMaestro, FormatoVersionDinamica } from '~/types/operaciones'

const sesion = useSesion()
const hoyBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())

const formatos = ref<FormatoMaestro[]>([])
const formatoActivoId = ref<string>('')
const versiones = ref<FormatoVersionDinamica[]>([])
const versionActivaId = ref<string>('')

const nuevoAbierto = ref(false)
const nuevoFormato = reactive({ codigo: '', nombre: '', modulo: 'CALIDAD' })

const editFechaVigencia = ref('')
const editNotaCambio = ref('')
const editEsquemaTexto = ref('')
const editPlantillaHtml = ref('')
const errorJson = ref('')
const datosPreview = ref<Record<string, unknown>>({})

const busy = ref(false)
const error = ref('')
const ok = ref('')

const formatoActivo = computed(() => formatos.value.find(f => f.id === formatoActivoId.value) ?? null)
const versionActiva = computed(() => versiones.value.find(v => v.id === versionActivaId.value) ?? null)
const esBorrador = computed(() => versionActiva.value?.estado === 'BORRADOR')

const esquemaPreview = computed<EsquemaFormato | null>(() => {
  if (!versionActiva.value) return null
  if (!esBorrador.value) return versionActiva.value.esquema_json
  try {
    const parsed = JSON.parse(editEsquemaTexto.value) as EsquemaFormato
    errorJson.value = ''
    return parsed
  } catch (e) {
    errorJson.value = e instanceof Error ? e.message : 'JSON inválido'
    return versionActiva.value.esquema_json
  }
})

function claseEstado(estado: string) {
  if (estado === 'VIGENTE') return 'bg-[#064852] text-white'
  if (estado === 'BORRADOR') return 'tag--amber'
  return 'bg-[#eef2f2] text-[#5c7274]'
}

function sincronizarEditor(v: FormatoVersionDinamica | null) {
  if (!v) return
  editFechaVigencia.value = v.fecha_vigencia.slice(0, 10)
  editNotaCambio.value = v.nota_cambio ?? ''
  editEsquemaTexto.value = JSON.stringify(v.esquema_json, null, 2)
  editPlantillaHtml.value = v.plantilla_html
  errorJson.value = ''
  datosPreview.value = {}
}

async function cargarFormatos() {
  formatos.value = await sesion.api<FormatoMaestro[]>('/formatos')
  if (!formatoActivoId.value && formatos.value.length) {
    formatoActivoId.value = formatos.value[0]!.id
  }
  if (formatoActivoId.value) await cargarVersiones(formatoActivoId.value)
}

async function cargarVersiones(formatoId: string) {
  versiones.value = await sesion.api<FormatoVersionDinamica[]>(`/formatos/${formatoId}/versiones`)
  const actual = versiones.value.find(v => v.id === versionActivaId.value)
    ?? versiones.value.find(v => v.estado === 'BORRADOR')
    ?? versiones.value.find(v => v.estado === 'VIGENTE')
    ?? versiones.value[0]
    ?? null
  versionActivaId.value = actual?.id ?? ''
  sincronizarEditor(actual)
}

async function seleccionarFormato(id: string) {
  formatoActivoId.value = id
  versionActivaId.value = ''
  error.value = ''
  ok.value = ''
  busy.value = true
  try { await cargarVersiones(id) }
  catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

function seleccionarVersion(v: FormatoVersionDinamica) {
  versionActivaId.value = v.id
  error.value = ''
  ok.value = ''
  sincronizarEditor(v)
}

async function crearFormato() {
  busy.value = true
  error.value = ''
  ok.value = ''
  try {
    const res = await sesion.api<{ id: string; codigo: string; version_borrador_id: string }>('/formatos', {
      method: 'POST',
      body: { codigo: nuevoFormato.codigo.trim(), nombre: nuevoFormato.nombre.trim(), modulo: nuevoFormato.modulo.trim() },
    })
    nuevoFormato.codigo = ''
    nuevoFormato.nombre = ''
    nuevoAbierto.value = false
    formatoActivoId.value = res.id
    versionActivaId.value = res.version_borrador_id
    await cargarFormatos()
    ok.value = `Formato ${res.codigo} creado con versión 01 en BORRADOR.`
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function clonarABorrador() {
  if (!formatoActivo.value) return
  busy.value = true
  error.value = ''
  ok.value = ''
  try {
    const res = await sesion.api<{ id: string; numero_version: string }>(`/formatos/${formatoActivo.value.id}/versiones/clonar`, {
      method: 'POST',
      body: { fecha_vigencia: hoyBogota() },
    })
    versionActivaId.value = res.id
    await cargarFormatos()
    ok.value = `Versión ${res.numero_version} clonada en estado BORRADOR.`
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function guardarBorrador() {
  if (!versionActiva.value || !esBorrador.value) return
  if (errorJson.value) {
    error.value = `Corrige el JSON antes de guardar: ${errorJson.value}`
    return
  }
  busy.value = true
  error.value = ''
  ok.value = ''
  try {
    await sesion.api(`/formatos/versiones/${versionActiva.value.id}`, {
      method: 'PUT',
      body: {
        fecha_vigencia: editFechaVigencia.value,
        nota_cambio: editNotaCambio.value,
        esquema_json: JSON.parse(editEsquemaTexto.value),
        plantilla_html: editPlantillaHtml.value,
      },
    })
    await cargarVersiones(formatoActivoId.value)
    ok.value = `Borrador v${versionActiva.value.numero_version} guardado.`
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function publicarVersion() {
  if (!versionActiva.value || !esBorrador.value) return
  busy.value = true
  error.value = ''
  ok.value = ''
  try {
    await sesion.api(`/formatos/versiones/${versionActiva.value.id}/publicar`, { method: 'PATCH' })
    await cargarFormatos()
    ok.value = `Versión ${versionActiva.value.numero_version} publicada como VIGENTE (la anterior pasó a OBSOLETO).`
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

onMounted(async () => {
  busy.value = true
  try { await cargarFormatos() }
  catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
})
</script>

<template>
  <section class="space-y-5 text-left">
    <!-- Encabezado y botón Nuevo formato -->
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#04323a] via-[#064852] to-[#107d7f] p-5 text-white shadow-sm">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#f9bb58]">Motor de Formatos Dinámicos · Calidad</p>
        <h2 class="mt-0.5 text-xl font-bold text-white">Catálogo y Constructor de Versiones</h2>
      </div>
      <button type="button" class="rounded-lg border border-white/30 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25" @click="nuevoAbierto = !nuevoAbierto">
        {{ nuevoAbierto ? 'Cerrar formulario' : '+ Nuevo formato' }}
      </button>
    </div>

    <!-- Formulario crear formato maestro -->
    <form v-if="nuevoAbierto" class="panel space-y-3 p-5" @submit.prevent="crearFormato">
      <h3 class="text-sm font-bold uppercase tracking-wide text-[#064852]">Registrar nuevo formato en el catálogo</h3>
      <div class="grid gap-3 sm:grid-cols-3">
        <label>Código *<input v-model.trim="nuevoFormato.codigo" required maxlength="40" placeholder="Ej. R-CA-01"></label>
        <label>Nombre *<input v-model.trim="nuevoFormato.nombre" required maxlength="160" placeholder="Ej. Lista de Chequeo"></label>
        <label>
          Módulo *
          <select v-model="nuevoFormato.modulo" required>
            <option value="DESPACHO">DESPACHO</option>
            <option value="LOGISTICA">LOGISTICA</option>
            <option value="PRODUCCION">PRODUCCION</option>
            <option value="CALIDAD">CALIDAD</option>
          </select>
        </label>
      </div>
      <button class="btn text-xs" :disabled="busy">{{ busy ? 'Creando…' : 'Crear formato (v01 Borrador)' }}</button>
    </form>

    <p v-if="ok" class="rounded-lg border border-[#9edbdb] bg-[#eefafa] px-4 py-2.5 text-xs font-semibold text-[#064852]" role="status">{{ ok }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <!-- Catálogo de formatos -->
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <button
        v-for="f in formatos"
        :key="f.id"
        type="button"
        class="panel flex flex-col justify-between p-4 text-left transition hover:-translate-y-0.5 hover:border-[#1eb9bc]"
        :class="formatoActivoId === f.id ? 'border-[#064852] bg-[#f2f9f9] ring-2 ring-[#064852]/25' : ''"
        @click="seleccionarFormato(f.id)"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-[#107d7f]">{{ f.codigo }}</span>
          <span class="tag" :class="f.version_vigente ? 'bg-[#064852] text-white' : 'tag--amber'">
            {{ f.version_vigente ? `v${f.version_vigente}` : 'Sin vigente' }}
          </span>
        </div>
        <p class="mt-1.5 text-sm font-bold text-[#064852]">{{ f.nombre }}</p>
        <p class="mt-1 text-[11px] text-[#516b6e]">
          {{ f.modulo }}{{ Number(f.borradores) > 0 ? ` · ${f.borradores} borrador(es)` : '' }}
        </p>
      </button>
    </div>

    <!-- Historial de versiones + Constructor + Vista Previa -->
    <div v-if="formatoActivo" class="grid gap-5 lg:grid-cols-[300px_1fr]">
      <!-- Columna izquierda: Historial de versiones -->
      <div class="panel space-y-3 p-4">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-[#064852]">Versiones · {{ formatoActivo.codigo }}</h3>
          <button type="button" class="btn-teal !px-2.5 !py-1 text-[11px]" :disabled="busy" @click="clonarABorrador">
            + Clonar borrador
          </button>
        </div>

        <ul class="space-y-2">
          <li v-for="v in versiones" :key="v.id">
            <button
              type="button"
              class="w-full rounded-xl border p-3 text-left transition"
              :class="versionActivaId === v.id ? 'border-[#064852] bg-[#eef8f8]' : 'border-[#d6e4e3] bg-white hover:border-[#1eb9bc]'"
              @click="seleccionarVersion(v)"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-bold text-[#064852]">Versión {{ v.numero_version }}</span>
                <span class="tag" :class="claseEstado(v.estado)">{{ v.estado }}</span>
              </div>
              <p class="mt-1 text-[11px] tabular-nums text-[#516b6e]">Vigencia: {{ dia(v.fecha_vigencia) }}</p>
              <p v-if="v.nota_cambio" class="mt-1 truncate text-xs text-[#355659]">{{ v.nota_cambio }}</p>
            </button>
          </li>
        </ul>
      </div>

      <!-- Columna derecha: Editor (si BORRADOR) + Vista Previa en vivo -->
      <div v-if="versionActiva" class="space-y-5">
        <div class="panel space-y-4 p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3efef] pb-3">
            <div>
              <span class="tag" :class="claseEstado(versionActiva.estado)">{{ versionActiva.estado }}</span>
              <h3 class="mt-1 text-base font-bold text-[#064852]">
                {{ formatoActivo.codigo }} · Versión {{ versionActiva.numero_version }}
              </h3>
            </div>
            <div v-if="esBorrador" class="flex flex-wrap gap-2">
              <button type="button" class="btn-outline !text-xs" :disabled="busy || Boolean(errorJson)" @click="guardarBorrador">
                Guardar borrador
              </button>
              <button type="button" class="btn !text-xs" :disabled="busy || Boolean(errorJson)" @click="publicarVersion">
                Publicar como VIGENTE
              </button>
            </div>
            <span v-else class="rounded-lg bg-[#eef6f6] px-3 py-1.5 text-xs font-semibold text-[#516b6e]">
              Bloqueada (READ-ONLY) · Clona a borrador para editar
            </span>
          </div>

          <div v-if="esBorrador" class="space-y-3">
            <div class="grid gap-3 sm:grid-cols-2">
              <label>Fecha de vigencia *<input v-model="editFechaVigencia" type="date" required></label>
              <label>Nota de cambio (auditoría)<input v-model="editNotaCambio" maxlength="1000"></label>
            </div>
            <label>
              Esquema JSON (secciones, campos y tablas)
              <textarea v-model="editEsquemaTexto" rows="10" class="font-mono text-xs" />
            </label>
            <p v-if="errorJson" class="text-xs font-semibold text-[#c22710]">Error de sintaxis JSON: {{ errorJson }}</p>
            <label>
              Plantilla HTML (Handlebars)
              <textarea v-model="editPlantillaHtml" rows="3" class="font-mono text-xs" />
            </label>
          </div>
        </div>

        <!-- Vista Previa en tiempo real con DynamicDocumentRenderer -->
        <div v-if="esquemaPreview" class="space-y-2">
          <p class="text-xs font-bold uppercase tracking-wider text-[#107d7f]">
            Vista previa en vivo ({{ esBorrador ? 'modo edición' : 'modo lectura histórica' }})
          </p>
          <DynamicDocumentRenderer
            v-model="datosPreview"
            :esquema="esquemaPreview"
            :modo="esBorrador ? 'edicion' : 'lectura'"
            :consecutivo="`${formatoActivo.codigo}-DEMO`"
          />
        </div>
      </div>
    </div>
  </section>
</template>
