<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import type { EstadoDocumento } from '~/types/operaciones'
const props = defineProps<{ acta: number; conOrden: boolean; puedeEmitir: boolean }>()
const emit = defineEmits<{ emitido: [] }>()
const sesion = useSesion()
const codigo = ref('R-LG-04')
const papel = ref('carta')
const numero = ref('')
const estado = ref<EstadoDocumento | null>(null)
const error = ref('')
const aviso = ref('')
const busy = ref(false)
const preview = ref('')
const ruta = computed(() => '/actas/' + props.acta + '/documentos/' + codigo.value)
const pedirNumero = computed(() => codigo.value === 'R-ES-02' && estado.value && !estado.value.emitido && !estado.value.numero)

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
      method: 'POST', body: { formato_id: estado.value.formato.id, numero: pedirNumero.value ? numero.value : undefined },
    })
  } catch (e) { error.value = errorVisible(e); return }
  finally { busy.value = false }
  await cargar()
  aviso.value = 'Documento emitido.'
  emit('emitido')
}
onMounted(cargar)
watch(codigo, cargar)
watch([papel, numero], cerrarVista)
</script>

<template>
  <section class="space-y-4 border-t border-[#d9e6e2] pt-4" aria-label="Documentos del expediente">
    <h3 class="font-semibold">Documentos del expediente</h3>
    <div class="grid gap-3 sm:grid-cols-2">
      <label>Formato<select v-model="codigo" :disabled="busy">
        <option value="R-LG-04">R-LG-04 · Acta de servicio</option>
        <option v-if="conOrden" value="R-ES-02">R-ES-02 · Orden de esterilización</option>
      </select></label>
      <label>Papel PDF<select v-model="papel" :disabled="busy"><option value="carta">Carta</option><option value="media-carta">Media carta</option></select></label>
    </div>
    <p v-if="estado" class="text-sm">Versión {{ estado.formato.version }} · {{ estado.emitido ? 'Emitido' : 'Pendiente de emisión' }}</p>
    <p v-if="aviso" class="text-sm" role="status">{{ aviso }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <form v-if="puedeEmitir && estado && !estado.emitido" class="space-y-3" @submit.prevent="emitir">
      <label v-if="pedirNumero">Confirmar consecutivo de la orden
        <input v-model.trim="numero" inputmode="numeric" pattern="[1-9][0-9]{0,11}" maxlength="12" required :disabled="busy">
        <span class="mt-1 block text-xs font-normal">{{ estado.siguiente ? 'Confirma el siguiente número o indica uno superior.' : 'Indica el consecutivo vigente para iniciar la serie.' }}</span>
      </label>
      <button class="btn" :disabled="busy">Emitir documento definitivo</button>
    </form>
    <div class="flex flex-wrap gap-2">
      <button class="btn-outline" :disabled="busy" @click="archivo('pdf', true)">Ver PDF</button>
      <button class="btn-outline" :disabled="busy" @click="archivo('pdf')">Descargar PDF</button>
      <button class="btn-outline" :disabled="busy" @click="archivo('xlsx')">Descargar Excel</button>
      <button class="btn-outline" :disabled="busy" @click="cargar">Actualizar versión</button>
    </div>
    <iframe v-if="preview" :src="preview" title="Vista previa del PDF del expediente" class="h-[65vh] w-full rounded border border-[#a5b9b5] bg-white"></iframe>
  </section>
</template>
