<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import { roles } from '~/types/operaciones'
import type { Rol } from '~/types/operaciones'

interface EventoAuditoria {
  id: number
  accion: string
  agregado: string
  agregado_id: number
  ocurrido_en: string
  correlacion: string
  datos: Record<string, unknown> | string
  actor: string
  actor_rol: Rol
}

const sesion = useSesion()
const eventos = ref<EventoAuditoria[]>([])
const busqueda = ref('')
const filtroAccion = ref('')
const busy = ref(false)
const error = ref('')

const accionesUnicas = computed(() => [...new Set(eventos.value.map(e => e.accion))].sort())

const filtrados = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return eventos.value.filter(e => {
    if (filtroAccion.value && e.accion !== filtroAccion.value) return false
    if (!q) return true
    return e.actor.toLowerCase().includes(q)
      || e.accion.toLowerCase().includes(q)
      || e.agregado.toLowerCase().includes(q)
      || String(e.agregado_id).includes(q)
  })
})

function fechaHora(raw: string) {
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return raw
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(d)
}

function resumenDatos(datos: EventoAuditoria['datos']) {
  const str = typeof datos === 'string' ? datos : JSON.stringify(datos)
  return str.length > 110 ? str.slice(0, 110) + '…' : str
}

async function cargar() {
  busy.value = true
  error.value = ''
  try { eventos.value = await sesion.api<EventoAuditoria[]>('/auditoria?limit=100') }
  catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

onMounted(cargar)
</script>

<template>
  <section class="space-y-4 text-left">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#04323a] via-[#064852] to-[#107d7f] p-5 text-white shadow-sm">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#7ce9eb]">Trazabilidad inmutable</p>
        <h2 class="mt-0.5 text-xl font-bold text-white">Bitácora de auditoría</h2>
      </div>
      <button type="button" class="rounded-lg border border-white/25 bg-white/12 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20" :disabled="busy" @click="cargar">
        {{ busy ? 'Cargando…' : 'Actualizar' }}
      </button>
    </div>

    <p v-if="error" role="alert" class="error">{{ error }}</p>

    <div v-if="eventos.length" class="panel flex flex-wrap items-end gap-3 p-4">
      <label class="min-w-48 grow">
        Buscar evento
        <input v-model="busqueda" type="search" placeholder="Actor, acción, entidad o ID…">
      </label>
      <label class="w-56">
        Acción
        <select v-model="filtroAccion">
          <option value="">Todas las acciones</option>
          <option v-for="acc in accionesUnicas" :key="acc" :value="acc">{{ acc }}</option>
        </select>
      </label>
      <span class="rounded-full bg-[#edf6f6] px-3 py-1.5 text-xs font-semibold tabular-nums text-[#064852]">
        {{ filtrados.length }} de {{ eventos.length }}
      </span>
    </div>

    <!-- Tabla escritorio -->
    <div v-if="filtrados.length" class="panel table-wrap hidden md:block" tabindex="0">
      <table aria-label="Bitácora de auditoría">
        <thead>
          <tr>
            <th>Fecha (Bogotá)</th>
            <th>Actor</th>
            <th>Acción</th>
            <th>Entidad</th>
            <th>Detalle</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in filtrados" :key="e.id">
            <td class="whitespace-nowrap text-xs tabular-nums text-[#516b6e]">{{ fechaHora(e.ocurrido_en) }}</td>
            <td>
              <p class="font-bold text-[#064852]">{{ e.actor }}</p>
              <p class="text-[11px] text-[#516b6e]">{{ roles[e.actor_rol] ?? e.actor_rol }}</p>
            </td>
            <td><span class="tag tag--orange">{{ e.accion }}</span></td>
            <td class="whitespace-nowrap text-xs font-semibold tabular-nums text-[#107d7f]">{{ e.agregado }} #{{ e.agregado_id }}</td>
            <td class="max-w-xs truncate font-mono text-[11px] text-[#516b6e]" :title="resumenDatos(e.datos)">{{ resumenDatos(e.datos) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Tarjetas móvil -->
    <div v-if="filtrados.length" class="grid gap-3 md:hidden">
      <article v-for="e in filtrados" :key="e.id" class="panel space-y-2 p-4 text-xs">
        <div class="flex items-center justify-between gap-2">
          <span class="tag tag--orange">{{ e.accion }}</span>
          <span class="tabular-nums text-[#516b6e]">{{ fechaHora(e.ocurrido_en) }}</span>
        </div>
        <p class="font-bold text-[#064852]">{{ e.actor }} <span class="font-normal text-[#516b6e]">· {{ roles[e.actor_rol] ?? e.actor_rol }}</span></p>
        <p class="font-semibold text-[#107d7f]">{{ e.agregado }} #{{ e.agregado_id }}</p>
        <p class="break-all rounded bg-[#f6fafa] p-2 font-mono text-[11px] text-[#516b6e]">{{ resumenDatos(e.datos) }}</p>
      </article>
    </div>

    <p v-else-if="!busy && !error" class="panel p-5 text-sm text-[#516b6e]">No hay eventos de auditoría para mostrar.</p>
  </section>
</template>
