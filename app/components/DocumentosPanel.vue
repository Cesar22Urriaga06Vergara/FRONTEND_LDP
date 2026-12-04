<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import type { EstadoDocumento, Rol } from '~/types/operaciones'

const props = defineProps<{ acta: number; conOrden: boolean; rol: Rol }>()
const emit = defineEmits<{ emitido: [] }>()
const sesion = useSesion()

const codigo = ref<'R-LG-04' | 'R-ES-02'>('R-LG-04')
const papel = ref<'carta' | 'media-carta'>('carta')
const numero = ref('')
const estado = ref<EstadoDocumento | null>(null)
const error = ref('')
const aviso = ref('')
const busy = ref(false)
const preview = ref('')

const ruta = computed(() => '/actas/' + props.acta + '/documentos/' + codigo.value)
const pedirNumero = computed(() => codigo.value === 'R-ES-02' && estado.value && !estado.value.emitido && !estado.value.numero)

const puedeEmitirActual = computed(() => {
  if (props.rol === 'SUPERADMIN') return true
  if (codigo.value === 'R-LG-04') return props.rol === 'FISICO'
  if (codigo.value === 'R-ES-02') return props.rol === 'RUTAS'
  return false
})

function cerrarVista() {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
}
onBeforeUnmount(cerrarVista)

async function cargar() {
  if (busy.value) return
  busy.value = true
  cerrarVista()
  error.value = ''
  aviso.value = ''
  estado.value = null
  numero.value = ''
  try {
    estado.value = await sesion.api(ruta.value + '/estado')
    numero.value = estado.value?.siguiente ?? ''
  } catch (e) { aviso.value = errorVisible(e) }
  finally { busy.value = false }
}

async function archivo(formato: 'pdf' | 'xlsx', ver = false) {
  busy.value = true
  error.value = ''
  try {
    const params = new URLSearchParams({ formato, papel: papel.value })
    if (pedirNumero.value && numero.value) params.set('numero', numero.value)
    const blob = await sesion.api<Blob>(ruta.value + '?' + params, { responseType: 'blob' })
    const url = URL.createObjectURL(blob)
    if (ver) {
      cerrarVista()
      preview.value = url
    } else {
      const link = document.createElement('a')
      link.href = url
      link.download = codigo.value + '-' + props.acta + '.' + formato
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1500)
    }
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function emitir() {
  if (!estado.value) return
  busy.value = true
  error.value = ''
  try {
    await sesion.api(ruta.value + '/emitir', {
      method: 'POST',
      body: { formato_id: estado.value.formato.id, numero: pedirNumero.value ? numero.value : undefined },
    })
  } catch (e) { error.value = errorVisible(e); return }
  finally { busy.value = false }
  await cargar()
  aviso.value = 'Documento emitido y congelado con éxito.'
  emit('emitido')
}

onMounted(cargar)
watch(codigo, cargar)
watch([papel, numero], cerrarVista)
</script>

<template>
  <section class="space-y-4 rounded-xl border border-[#cde0e0] bg-[#f8fcfc] p-4 text-left sm:p-5" aria-label="Documentos del expediente">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Emisión y descarga</p>
        <h3 class="text-base font-bold text-[#064852]">Documentos del expediente</h3>
      </div>

      <!-- Selector tipo tabs -->
      <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Seleccionar formato documental">
        <button
          type="button"
          role="tab"
          :aria-selected="codigo === 'R-LG-04'"
          :disabled="busy"
          class="rounded-lg px-3.5 py-2 text-xs font-bold transition"
          :class="codigo === 'R-LG-04'
            ? 'bg-[#064852] text-white shadow-xs'
            : 'border border-[#cfe0e0] bg-white text-[#355659] hover:border-[#1eb9bc] hover:bg-[#eef9f9]'"
          @click="codigo = 'R-LG-04'"
        >
          R-LG-04 · Acta de Servicio
        </button>
        <button
          v-if="conOrden"
          type="button"
          role="tab"
          :aria-selected="codigo === 'R-ES-02'"
          :disabled="busy"
          class="rounded-lg px-3.5 py-2 text-xs font-bold transition"
          :class="codigo === 'R-ES-02'
            ? 'bg-[#064852] text-white shadow-xs'
            : 'border border-[#cfe0e0] bg-white text-[#355659] hover:border-[#1eb9bc] hover:bg-[#eef9f9]'"
          @click="codigo = 'R-ES-02'"
        >
          R-ES-02 · Orden de Esterilización
        </button>
      </div>
    </div>

    <!-- Tarjeta de estado documental + selector de papel -->
    <div class="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <div v-if="estado" class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d6e4e3] bg-white px-4 py-3">
        <div class="space-y-0.5">
          <p class="text-xs font-semibold text-[#516b6e]">
            Formato <span class="font-bold text-[#064852]">{{ codigo }}</span> · Versión <span class="font-bold text-[#064852]">{{ estado.formato.version }}</span>
          </p>
          <p v-if="estado.numero" class="text-xs font-medium text-[#107d7f]">
            Consecutivo asignado: <span class="font-bold tabular-nums">{{ estado.numero }}</span>
          </p>
        </div>
        <span
          class="tag"
          :class="estado.emitido ? 'bg-[#064852] text-white' : 'tag--amber'"
        >
          {{ estado.emitido ? 'Emitido (definitivo)' : 'Vista previa / Borrador' }}
        </span>
      </div>

      <label class="w-full sm:w-44">
        Tamaño de papel PDF
        <select v-model="papel" :disabled="busy">
          <option value="carta">Carta</option>
          <option value="media-carta">Media carta</option>
        </select>
      </label>
    </div>

    <p v-if="aviso" class="rounded-lg border border-[#bfe4e5] bg-[#eefafa] px-3.5 py-2 text-xs font-semibold text-[#0c6668]" role="status">
      {{ aviso }}
    </p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <!-- Emisión definitiva (solo si el rol corresponde al formato) -->
    <form v-if="puedeEmitirActual && estado && !estado.emitido" class="space-y-3 rounded-xl border border-[#f5c8b8] bg-[#fff6f2] p-4" @submit.prevent="emitir">
      <label v-if="pedirNumero">
        Confirmar consecutivo definitivo de la orden (R-ES-02)
        <input v-model.trim="numero" inputmode="numeric" pattern="[1-9][0-9]{0,11}" maxlength="12" required :disabled="busy">
        <span class="mt-1 block text-xs font-normal text-[#516b6e]">
          {{ estado.siguiente ? 'Confirma el siguiente número sugerido o indica uno superior.' : 'Indica el consecutivo vigente para iniciar la serie.' }}
        </span>
      </label>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-xs text-[#7c341a]">Al emitir se congela el snapshot oficial con SHA-256.</p>
        <button class="btn !text-xs" :disabled="busy">
          {{ busy ? 'Emitiendo…' : 'Emitir documento definitivo' }}
        </button>
      </div>
    </form>

    <!-- Acciones de vista previa / descarga -->
    <div class="flex flex-wrap gap-2">
      <button type="button" class="btn-teal !text-xs" :disabled="busy" @click="archivo('pdf', true)">
        Ver PDF en pantalla
      </button>
      <button type="button" class="btn-outline !text-xs" :disabled="busy" @click="archivo('pdf')">
        Descargar PDF
      </button>
      <button type="button" class="btn-outline !text-xs" :disabled="busy" @click="archivo('xlsx')">
        Descargar Excel (.xlsx)
      </button>
      <button type="button" class="btn-outline !text-xs" :disabled="busy" @click="cargar">
        Actualizar estado
      </button>
    </div>

    <!-- Visor PDF embebido -->
    <div v-if="preview" class="space-y-2 rounded-xl border border-[#b8d0d0] bg-white p-2.5 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-2 px-1">
        <span class="text-xs font-bold text-[#064852]">Vista previa · {{ codigo }} ({{ papel }})</span>
        <div class="flex items-center gap-2">
          <a :href="preview" target="_blank" rel="noopener" class="text-xs font-semibold text-[#107d7f] underline hover:text-[#064852]">
            Abrir en nueva pestaña
          </a>
          <button type="button" class="rounded-md border border-[#d6e4e3] px-2.5 py-1 text-xs font-semibold text-[#516b6e] hover:bg-[#f2f7f7]" @click="cerrarVista">
            Cerrar visor
          </button>
        </div>
      </div>
      <iframe :src="preview" title="Vista previa del PDF del expediente" class="h-[68vh] w-full rounded-lg border border-[#d6e4e3] bg-white" />
    </div>
  </section>
</template>
