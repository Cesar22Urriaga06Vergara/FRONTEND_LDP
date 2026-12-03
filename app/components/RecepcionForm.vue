<script setup lang="ts">
import type { Cliente, ClienteDetalle } from '~/types/operaciones'
import { errorVisible } from '~/stores/sesion'

const emit = defineEmits<{ creada: [id: number] }>()
const sesion = useSesion()
const busqueda = ref('')
const clientes = ref<Cliente[]>([])
const cliente = ref<ClienteDetalle | null>(null)
const clienteId = ref<number>()
const subclienteId = ref<number>()
const contratoId = ref<number>()
const numero = ref('')
const tipoServicio = ref('')
const entregadoPor = ref('')
const observaciones = ref('')
const empaque = ref(false)
const transporte = ref(false)
const plantilla = () => ({ producto: '', lote: '', unidad: 'UN', declarada: '', recibida: '', cajas_recibidas: 0, referencia: '', empaque: '' })
const lineas = ref([plantilla()])
const error = ref('')
const busy = ref(false)

async function buscar() {
  error.value = ''
  try { clientes.value = await sesion.api<Cliente[]>('/clientes?q=' + encodeURIComponent(busqueda.value)) }
  catch (e) { error.value = errorVisible(e) }
}

async function seleccionar() {
  cliente.value = null
  subclienteId.value = undefined
  contratoId.value = undefined
  if (clienteId.value) {
    try { cliente.value = await sesion.api<ClienteDetalle>('/clientes/' + clienteId.value) }
    catch (e) { error.value = errorVisible(e) }
  }
}

async function crear() {
  busy.value = true
  error.value = ''
  try {
    const resultado = await sesion.api<{ id: number }>('/actas', { method: 'POST', body: {
      numero: numero.value, cliente_id: clienteId.value, subcliente_id: subclienteId.value || undefined,
      contrato_id: contratoId.value || undefined, recibido_en: new Date().toISOString(),
      tipo_servicio: tipoServicio.value, entregado_cliente_por: entregadoPor.value || undefined,
      observaciones: observaciones.value || undefined, empaque: empaque.value, transporte: transporte.value,
      lineas: lineas.value.map(l => ({ ...l, declarada: l.declarada || undefined, referencia: l.referencia || undefined, empaque: l.empaque || undefined })),
    } })
    emit('creada', resultado.id)
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

onMounted(buscar)
</script>

<template>
  <section class="panel p-5 sm:p-7">
    <h2 class="text-xl font-semibold">Registrar recepción</h2>
    <form class="mt-5 space-y-5" @submit.prevent="crear">
      <div class="flex flex-wrap items-end gap-2">
        <label class="grow">Buscar matriz<input v-model="busqueda" @keydown.enter.prevent="buscar"></label>
        <button class="btn-outline" type="button" @click="buscar">Buscar</button>
      </div>
      <div class="grid gap-3 sm:grid-cols-3">
        <label>Cliente matriz<select v-model="clienteId" required @change="seleccionar">
          <option :value="undefined" disabled>{{ clientes.length ? 'Selecciona un cliente' : 'Sin resultados' }}</option>
          <option v-for="c in clientes" :key="c.id" :value="c.id">{{ c.nombre }}</option>
        </select></label>
        <label>Subcliente<select v-model="subclienteId" :disabled="!cliente?.subclientes.length">
          <option :value="undefined">Sin subcliente</option><option v-for="s in cliente?.subclientes" :key="s.id" :value="s.id">{{ s.nombre }}</option>
        </select></label>
        <label>Contrato<select v-model="contratoId" :disabled="!cliente?.contratos.length">
          <option :value="undefined">Sin contrato</option><option v-for="c in cliente?.contratos" :key="c.id" :value="c.id">{{ c.codigo }}</option>
        </select></label>
        <label>Consecutivo del acta<input v-model="numero" maxlength="40" required></label>
        <label>Tipo de servicio<input v-model="tipoServicio" maxlength="80" required></label>
        <label>Entregado por el cliente<input v-model="entregadoPor" maxlength="160"></label>
      </div>
      <div class="flex flex-wrap gap-5">
        <label><input v-model="empaque" type="checkbox"> Incluye empaque</label>
        <label><input v-model="transporte" type="checkbox"> Incluye transporte</label>
      </div>
      <fieldset v-for="(l,i) in lineas" :key="i" class="rounded-lg border border-[#c7d7d2] p-4">
        <legend class="px-2 font-semibold">Línea {{ i + 1 }}</legend>
        <div class="grid gap-3 sm:grid-cols-3">
          <label>Producto<input v-model="l.producto" maxlength="240" required></label>
          <label>Lote<input v-model="l.lote" maxlength="100" required></label>
          <label>Unidad<input v-model="l.unidad" maxlength="24" required></label>
          <label>Cantidad declarada<input v-model="l.declarada" inputmode="decimal" pattern="[0-9]{1,10}([.][0-9]{1,3})?"></label>
          <label>Cantidad recibida<input v-model="l.recibida" inputmode="decimal" pattern="[0-9]{1,10}([.][0-9]{1,3})?" required></label>
          <label>Cajas recibidas<input v-model.number="l.cajas_recibidas" type="number" min="0" step="1" required></label>
          <label>Referencia<input v-model="l.referencia" maxlength="160"></label>
          <label>Empaque<input v-model="l.empaque" maxlength="160"></label>
        </div>
        <button v-if="lineas.length > 1" type="button" class="btn-outline mt-3" @click="lineas.splice(i,1)">Quitar línea</button>
      </fieldset>
      <button class="btn-outline" type="button" @click="lineas.push(plantilla())">Agregar línea</button>
      <label>Observaciones<textarea v-model="observaciones" rows="2" maxlength="4000"></textarea></label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="btn" :disabled="busy">{{ busy ? 'Registrando…' : 'Registrar recepción' }}</button>
    </form>
  </section>
</template>
