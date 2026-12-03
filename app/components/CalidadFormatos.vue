<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import { dia } from '~/types/operaciones'
import type { FormatoVersion } from '~/types/operaciones'

const sesion = useSesion()
const versiones = ref<FormatoVersion[]>([])
const datos = reactive({ codigo_formato: 'R-LG-04', version: '', fecha_vigencia: '', activo: true, observaciones_cambio: '' })
const motivo = ref('')
const versionCambio = ref<number>()
const error = ref('')
const busy = ref(false)
const ruta = '/calidad/formatos'

async function cargar() {
  versiones.value = await sesion.api<FormatoVersion[]>(ruta)
}

async function publicar() {
  busy.value = true
  error.value = ''
  try {
    await sesion.api(ruta, { method: 'POST', body: datos })
    datos.version = ''
    datos.observaciones_cambio = ''
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function cambiar(item: FormatoVersion) {
  busy.value = true
  error.value = ''
  try {
    await sesion.api(ruta + '/activar', { method: 'POST', body: { formato_id: item.id, activo: !item.activo, motivo: motivo.value } })
    versionCambio.value = undefined
    motivo.value = ''
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

onMounted(async () => {
  busy.value = true
  try { await cargar() } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
})
</script>

<template>
  <section class="panel space-y-5 p-5 sm:p-7">
    <h2 class="text-xl font-semibold">Registrar versión de formato</h2>
    <form class="space-y-4" @submit.prevent="publicar">
      <div class="grid gap-3 sm:grid-cols-3">
        <label>Formato<select v-model="datos.codigo_formato"><option>R-LG-04</option><option>R-ES-02</option></select></label>
        <label>Versión<input v-model.trim="datos.version" required maxlength="20" pattern="[A-Za-z0-9._\-]+"></label>
        <label>Fecha de vigencia<input v-model="datos.fecha_vigencia" type="date" required></label>
      </div>
      <label>Observaciones del cambio<textarea v-model.trim="datos.observaciones_cambio" maxlength="1000" required /></label>
      <label><input v-model="datos.activo" type="checkbox"> Habilitar para emisión desde la fecha de vigencia</label>
      <button class="btn" :disabled="busy">Registrar versión</button>
    </form>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="busy" role="status">Procesando…</p>
    <h2 class="text-lg font-semibold">Versiones registradas</h2>
    <p v-if="!versiones.length && !busy && !error">Aún no hay versiones registradas.</p>
    <ul class="space-y-3">
      <li v-for="item in versiones" :key="item.id" class="rounded border border-[#d9e6e2] p-3">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div><p class="font-semibold">{{ item.codigo_formato }} · Versión {{ item.version }}</p>
            <p class="text-sm">{{ dia(item.fecha_vigencia) }} · {{ item.activo ? 'Habilitada' : 'Deshabilitada' }}</p>
            <p class="mt-1 text-sm">{{ item.observaciones_cambio }}</p>
          </div>
          <button class="btn-outline" type="button" :disabled="busy" @click="versionCambio = item.id; motivo = ''">{{ item.activo ? 'Deshabilitar' : 'Habilitar' }}</button>
        </div>
        <form v-if="versionCambio === item.id" class="mt-3 space-y-2" @submit.prevent="cambiar(item)">
          <label>Motivo<input v-model.trim="motivo" required maxlength="1000"></label>
          <button class="btn" :disabled="busy">Confirmar cambio</button>
        </form>
      </li>
    </ul>
  </section>
</template>
