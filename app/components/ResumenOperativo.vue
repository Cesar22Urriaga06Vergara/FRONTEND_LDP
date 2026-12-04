<script setup lang="ts">
import type { Acta, Alerta } from '~/types/operaciones'

const props = defineProps<{
  actas: Acta[]
  alertas: Alerta[]
  estadoActivo: string
}>()

const emit = defineEmits<{
  filtrar: [estado: string]
  verAlertas: []
}>()

const total = computed(() => props.actas.length)
const activas = computed(() => props.actas.filter(a => a.estado !== 'ENTREGADA').length)
const recibidas = computed(() => props.actas.filter(a => a.estado === 'RECIBIDA').length)
const enPlanta = computed(() => props.actas.filter(a => a.estado === 'EN_PLANTA').length)
const enDespacho = computed(() => props.actas.filter(a => a.estado === 'EN_DESPACHO').length)
const vencidas = computed(() => props.alertas.filter(a => a.plazo === 'VENCIDA').length)
const hoy = computed(() => props.alertas.filter(a => a.plazo === 'HOY').length)

const pct = (n: number) => total.value ? Math.round((n / total.value) * 100) : 0
</script>

<template>
  <section aria-label="Resumen operativo" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
    <!-- Actas activas (Verde Oscuro -> Verde Medio) -->
    <button
      type="button"
      class="panel group relative flex flex-col justify-between overflow-hidden p-4 text-left transition hover:-translate-y-0.5 hover:border-[#064852] hover:shadow-md"
      :class="{ 'ring-2 ring-[#064852]/35 bg-[#f2f9f9] border-[#064852]': estadoActivo === '' }"
      @click="emit('filtrar', '')"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wider text-[#064852]">Actas activas</span>
        <span class="h-2.5 w-2.5 rounded-full bg-[#064852]" />
      </div>
      <div class="mt-2.5 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-bold tabular-nums text-[#064852]">{{ activas }}</span>
        <span class="text-xs font-medium tabular-nums text-[#516b6e]">de {{ total }}</span>
      </div>
      <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#e3efef]">
        <div class="h-full rounded-full transition-all" style="background: var(--grad-verde);" :style="{ width: pct(activas) + '%' }" />
      </div>
    </button>

    <!-- Recibidas (Ámbar -> Naranja complementario) -->
    <button
      type="button"
      class="panel group relative flex flex-col justify-between overflow-hidden p-4 text-left transition hover:-translate-y-0.5 hover:border-[#fda83a] hover:shadow-md"
      :class="{ 'ring-2 ring-[#fda83a]/45 bg-[#fffbf2] border-[#fda83a]': estadoActivo === 'RECIBIDA' }"
      @click="emit('filtrar', estadoActivo === 'RECIBIDA' ? '' : 'RECIBIDA')"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wider text-[#b45309]">Recibidas</span>
        <span class="h-2.5 w-2.5 rounded-full bg-[#fda83a]" />
      </div>
      <div class="mt-2.5 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-bold tabular-nums text-[#9a3412]">{{ recibidas }}</span>
        <span class="text-xs font-medium tabular-nums text-[#8a5a18]">{{ pct(recibidas) }}%</span>
      </div>
      <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#fef3dc]">
        <div class="h-full rounded-full transition-all" style="background: linear-gradient(90deg, #fda83a 0%, #f6873b 100%);" :style="{ width: pct(recibidas) + '%' }" />
      </div>
    </button>

    <!-- En planta (Aguamarina -> Verde Medio) -->
    <button
      type="button"
      class="panel group relative flex flex-col justify-between overflow-hidden p-4 text-left transition hover:-translate-y-0.5 hover:border-[#1eb9bc] hover:shadow-md"
      :class="{ 'ring-2 ring-[#1eb9bc]/40 bg-[#f0fbfb] border-[#1eb9bc]': estadoActivo === 'EN_PLANTA' }"
      @click="emit('filtrar', estadoActivo === 'EN_PLANTA' ? '' : 'EN_PLANTA')"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">En planta</span>
        <span class="h-2.5 w-2.5 rounded-full bg-[#1eb9bc]" />
      </div>
      <div class="mt-2.5 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-bold tabular-nums text-[#0b5c5e]">{{ enPlanta }}</span>
        <span class="text-xs font-medium tabular-nums text-[#107d7f]">{{ pct(enPlanta) }}%</span>
      </div>
      <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#def4f5]">
        <div class="h-full rounded-full transition-all" style="background: var(--grad-aguamarina);" :style="{ width: pct(enPlanta) + '%' }" />
      </div>
    </button>

    <!-- En despacho (Naranja Sterinova -> Ámbar) -->
    <button
      type="button"
      class="panel group relative flex flex-col justify-between overflow-hidden p-4 text-left transition hover:-translate-y-0.5 hover:border-[#fa5924] hover:shadow-md"
      :class="{ 'ring-2 ring-[#fa5924]/35 bg-[#fff5f0] border-[#fa5924]': estadoActivo === 'EN_DESPACHO' }"
      @click="emit('filtrar', estadoActivo === 'EN_DESPACHO' ? '' : 'EN_DESPACHO')"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wider text-[#d94111]">En despacho</span>
        <span class="h-2.5 w-2.5 rounded-full bg-[#fa5924]" />
      </div>
      <div class="mt-2.5 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-bold tabular-nums text-[#c43408]">{{ enDespacho }}</span>
        <span class="text-xs font-medium tabular-nums text-[#b8441e]">{{ pct(enDespacho) }}%</span>
      </div>
      <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#fde8e0]">
        <div class="h-full rounded-full transition-all" style="background: var(--grad-naranja);" :style="{ width: pct(enDespacho) + '%' }" />
      </div>
    </button>

    <!-- Alertas de plazo (Naranja Oscuro si hay vencidas, Aguamarina si al día) -->
    <button
      type="button"
      class="panel group relative flex flex-col justify-between overflow-hidden p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md"
      :class="vencidas > 0 ? 'border-[#f4b6a8] bg-[#fff4f1] hover:border-[#f3391c]' : 'hover:border-[#1eb9bc]'"
      @click="emit('verAlertas')"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wider" :class="vencidas > 0 ? 'text-[#f3391c]' : 'text-[#107d7f]'">
          Alertas de plazo
        </span>
        <span class="h-2.5 w-2.5 rounded-full" :class="vencidas > 0 ? 'bg-[#f3391c]' : 'bg-[#1eb9bc]'" />
      </div>
      <div class="mt-2.5 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-bold tabular-nums" :class="vencidas > 0 ? 'text-[#c22710]' : 'text-[#064852]'">{{ vencidas + hoy }}</span>
        <span class="text-xs font-semibold tabular-nums" :class="vencidas > 0 ? 'text-[#c22710]' : 'text-[#516b6e]'">
          {{ vencidas }} venc. · {{ hoy }} hoy
        </span>
      </div>
      <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full" :class="vencidas > 0 ? 'bg-[#fbdad2]' : 'bg-[#def4f5]'">
        <div
          class="h-full rounded-full transition-all"
          :style="{
            width: (alertas.length ? Math.round(((vencidas + hoy) / alertas.length) * 100) : 0) + '%',
            background: vencidas > 0 ? 'linear-gradient(90deg, #f3391c 0%, #fa5924 100%)' : 'var(--grad-aguamarina)',
          }"
        />
      </div>
    </button>
  </section>
</template>
