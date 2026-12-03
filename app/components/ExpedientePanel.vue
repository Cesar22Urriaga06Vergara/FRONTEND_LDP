<script setup lang="ts">
import { dia, etiqueta, mostrarCantidad } from '~/types/operaciones'
import type { Expediente, Rol, Ruta } from '~/types/operaciones'
import { errorVisible } from '~/stores/sesion'

const props = defineProps<{ acta: Expediente; rol: Rol; rutas: Ruta[] }>()
const emit = defineEmits<{ cambio: []; volver: [] }>()
const sesion = useSesion()
const error = ref('')
const busy = ref(false)
const metodo = ref('GAS')
const salida = ref('')
const entrega = ref('')
const ruta = ref<number>()
const lineaId = ref<number>()
const esterilizada = ref('')
const alistada = ref('')
const tipo = ref('INGRESO_DESPACHO')
const cantidad = ref('')
const cajas = ref(0)
const contraparte = ref('')
const linea = computed(() => props.acta.lineas.find(l => l.id === lineaId.value))
const base = computed(() => '/actas/' + props.acta.id)
const abierta = computed(() => ['EN_PLANTA', 'EN_DESPACHO'].includes(props.acta.estado))

watch(() => props.acta, (acta) => {
  salida.value = acta.salida_prevista?.slice(0, 10) ?? ''
  entrega.value = acta.entrega_prevista?.slice(0, 10) ?? ''
  ruta.value = acta.ruta_id ?? undefined
  if (!acta.lineas.some(l => l.id === lineaId.value)) lineaId.value = acta.lineas[0]?.id
}, { immediate: true })

watch(linea, (l) => {
  esterilizada.value = String(l?.esterilizada ?? '0')
  alistada.value = String(l?.alistada ?? '0')
}, { immediate: true })

async function mutar(path: string, method: 'POST' | 'PUT', body: object) {
  busy.value = true
  error.value = ''
  try {
    await sesion.api(base.value + path, { method, body })
    cantidad.value = ''
    cajas.value = 0
    contraparte.value = ''
    emit('cambio')
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

</script>

<template>
  <section class="panel space-y-6 p-5 sm:p-7">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <button type="button" class="mb-2 text-sm font-semibold text-[#065746] underline" @click="emit('volver')">Volver al listado</button>
        <h2 class="text-xl font-semibold">Acta {{ acta.numero }} · {{ acta.cliente }}</h2>
        <p class="mt-1 text-sm">Orden {{ acta.orden ?? (acta.orden_id ? 'en borrador' : 'pendiente') }} · Entrega {{ dia(acta.entrega_prevista) }}</p>
      </div>
      <span class="tag">{{ etiqueta(acta.estado) }}</span>
    </div>
    <div class="table-wrap rounded-lg border border-[#d9e6e2]" tabindex="0">
      <table aria-label="Líneas de recepción y avance">
        <thead><tr><th>Producto</th><th>Lote</th><th>Recibida</th><th>Esterilizada</th><th>Alistada</th></tr></thead>
        <tbody><tr v-for="l in acta.lineas" :key="l.id"><td>{{ l.producto }}</td><td>{{ l.lote }}</td>
          <td>{{ mostrarCantidad(l.recibida) }} {{ l.unidad }}</td><td>{{ mostrarCantidad(l.esterilizada) }}</td><td>{{ mostrarCantidad(l.alistada) }}</td></tr></tbody>
      </table>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <form v-if="rol === 'FISICO' && acta.estado === 'RECIBIDA'" class="space-y-3" @submit.prevent="mutar('/orden', 'POST', { metodo, version: acta.version })">
      <h3 class="font-semibold">Crear orden y transferir a planta</h3>
      <div class="grid gap-3 sm:grid-cols-2">
        <label>Método<select v-model="metodo"><option value="GAS">Gas</option><option value="VAPOR">Vapor</option></select></label>
      </div>
      <button class="btn" :disabled="busy">Crear orden</button>
    </form>
    <form v-if="rol === 'RUTAS' && acta.estado !== 'ENTREGADA'" class="space-y-3" @submit.prevent="mutar('/compromiso', 'PUT', { salida_prevista: salida, entrega_prevista: entrega, ruta_id: ruta, version: acta.version_compromiso ?? 0 })">
      <h3 class="font-semibold">Programar entrega</h3>
      <div class="grid gap-3 sm:grid-cols-3">
        <label>Salida prevista<input v-model="salida" type="date" required></label>
        <label>Entrega prevista<input v-model="entrega" type="date" :min="salida" required></label>
        <label>Ruta<select v-model="ruta"><option :value="undefined">Sin asignar</option>
          <option v-for="r in rutas" :key="r.id" :value="r.id">{{ r.nombre }} · {{ dia(r.fecha) }}</option>
        </select></label>
      </div>
      <button class="btn" :disabled="busy">Guardar compromiso</button>
    </form>
    <div v-if="abierta && (rol === 'PLANTA' || rol === 'FISICO')" class="space-y-3">
      <h3 class="font-semibold">{{ rol === 'PLANTA' ? 'Actualizar avance' : 'Registrar movimiento físico' }}</h3>
      <label>Línea<select v-model="lineaId">
        <option v-for="l in acta.lineas" :key="l.id" :value="l.id">{{ l.producto }} · {{ l.lote }}</option>
      </select></label>
      <form v-if="linea && rol === 'PLANTA'" class="space-y-3" @submit.prevent="mutar('/lineas/' + linea.id + '/avance', 'PUT', { esterilizada, alistada, version: linea.version_avance })">
        <div class="grid gap-3 sm:grid-cols-2">
          <label>Cantidad esterilizada<input v-model="esterilizada" inputmode="decimal" required></label>
          <label>Cantidad alistada<input v-model="alistada" inputmode="decimal" required></label>
        </div>
        <button class="btn" :disabled="busy">Guardar avance</button>
      </form>
      <form v-if="linea && rol === 'FISICO'" class="space-y-3" @submit.prevent="mutar('/lineas/' + linea.id + '/movimientos', 'POST', { tipo, cantidad, cajas, contraparte: contraparte || undefined, version: acta.version })">
        <div class="grid gap-3 sm:grid-cols-2">
          <label>Movimiento<select v-model="tipo">
            <option value="INGRESO_DESPACHO">Ingreso a despacho</option><option value="SALIDA_DESPACHO">Salida de despacho</option><option value="ENTREGA">Entrega al cliente</option>
          </select></label>
          <label>Cantidad<input v-model="cantidad" inputmode="decimal" required></label>
          <label>Cajas<input v-model.number="cajas" type="number" min="0" step="1" required></label>
          <label>Contraparte<input v-model="contraparte" maxlength="160" :required="tipo === 'ENTREGA'"></label>
        </div>
        <button class="btn" :disabled="busy">Registrar movimiento</button>
      </form>
    </div>
    <div v-if="acta.movimientos.length" class="table-wrap rounded-lg border border-[#d9e6e2]" tabindex="0">
      <table aria-label="Historial de movimientos físicos">
        <thead><tr><th>Movimiento</th><th>Línea</th><th>Cantidad</th><th>Cajas</th><th>Registrado por</th></tr></thead>
        <tbody><tr v-for="m in acta.movimientos" :key="m.id"><td>{{ etiqueta(m.tipo) }}</td>
          <td>{{ acta.lineas.find(l => l.id === m.linea_id)?.lote }}</td><td>{{ mostrarCantidad(m.cantidad) }}</td><td>{{ m.cajas }}</td><td>{{ m.actor }}</td>
        </tr></tbody>
      </table>
    </div>
    <DocumentosPanel :key="acta.id" :acta="acta.id" :con-orden="Boolean(acta.orden_id)" :puede-emitir="rol === 'FISICO'" @emitido="emit('cambio')" />
  </section>
</template>