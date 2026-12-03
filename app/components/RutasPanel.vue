<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import { dia } from '~/types/operaciones'
import type { Ruta } from '~/types/operaciones'

defineProps<{ rutas: Ruta[] }>()
const emit = defineEmits<{ creada: [] }>()

const sesion = useSesion()
const nombre = ref('')
const fecha = ref('')
const error = ref('')
const busy = ref(false)

async function crear() {
  busy.value = true
  error.value = ''
  try {
    await sesion.api('/rutas', { method: 'POST', body: { nombre: nombre.value, fecha: fecha.value } })
    nombre.value = ''
    fecha.value = ''
    emit('creada')
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}
</script>

<template>
  <section class="panel p-5">
    <h2 class="text-lg font-semibold">Registrar ruta</h2>
    <form class="mt-3 flex flex-wrap items-end gap-3" @submit.prevent="crear">
      <label class="min-w-44 grow">Nombre<input v-model="nombre" maxlength="160" required></label>
      <label>Fecha<input v-model="fecha" type="date" required></label>
      <button class="btn" :disabled="busy">Crear ruta</button>
    </form>
    <p v-if="error" role="alert" class="error mt-3">{{ error }}</p>
    <ul v-if="rutas.length" class="mt-4 space-y-1 text-sm">
      <li v-for="r in rutas" :key="r.id">{{ dia(r.fecha) }} · {{ r.nombre }}</li>
    </ul>
  </section>
</template>
