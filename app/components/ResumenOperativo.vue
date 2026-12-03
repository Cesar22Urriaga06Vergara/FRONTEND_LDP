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
const enPlanta = computed(() => props.actas.filter(a => a.estado === 'EN_PLANTA').length)
const enDespacho = computed(() => props.actas.filter(a => a.estado === 'EN_DESPACHO').length)
const vencidas = computed(() => props.alertas.filter(a => a.plazo === 'VENCIDA').length)
const hoy = computed(() => props.alertas.filter(a => a.plazo === 'HOY').length)

const pct = (n: number) => total.value ? Math.round((n / total.value) * 100) : 0
</script>

<template>
  <section aria-label="Resumen operativo" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <button
      type="button"
      class="panel flex flex-col justify-between p-4 text-left transition hover:border-[#076452]"
      :class="{ 'ring-2 ring-[#076452]/30 bg-[#f5faf8]': estadoActivo === '' }"
      @click="emit('filtrar', '')"
    >
      <span class="text-xs font-medium uppercase tracking-wide text-[#496963]">Actas activas</span>
      <div class="mt-2 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-semibold tabular-nums">{{ activas }}</span>
        <span class="text-xs tabular-nums text-[#496963]">de {{ total }}</span>
      </div>
      <div class="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#e4efeb]">
        <div class="h-full rounded-full bg-[#076452]" :style="{ width: pct(activas) + '%' }" />
      </div>
    </button>

    <button
      type="button"
      class="panel flex flex-col justify-between p-4 text-left transition hover:border-[#076452]"
      :class="{ 'ring-2 ring-[#076452]/30 bg-[#f5faf8]': estadoActivo === 'EN_PLANTA' }"
      @click="emit('filtrar', estadoActivo === 'EN_PLANTA' ? '' : 'EN_PLANTA')"
    >
      <span class="text-xs font-medium uppercase tracking-wide text-[#496963]">En planta</span>
      <div class="mt-2 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-semibold tabular-nums">{{ enPlanta }}</span>
        <span class="text-xs tabular-nums text-[#496963]">{{ pct(enPlanta) }}%</span>
      </div>
      <div class="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#e4efeb]">
        <div class="h-full rounded-full bg-[#076452]" :style="{ width: pct(enPlanta) + '%' }" />
      </div>
    </button>

    <button
      type="button"
      class="panel flex flex-col justify-between p-4 text-left transition hover:border-[#076452]"
      :class="{ 'ring-2 ring-[#076452]/30 bg-[#f5faf8]': estadoActivo === 'EN_DESPACHO' }"
      @click="emit('filtrar', estadoActivo === 'EN_DESPACHO' ? '' : 'EN_DESPACHO')"
    >
      <span class="text-xs font-medium uppercase tracking-wide text-[#496963]">En despacho</span>
      <div class="mt-2 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-semibold tabular-nums">{{ enDespacho }}</span>
        <span class="text-xs tabular-nums text-[#496963]">{{ pct(enDespacho) }}%</span>
      </div>
      <div class="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#e4efeb]">
        <div class="h-full rounded-full bg-[#076452]" :style="{ width: pct(enDespacho) + '%' }" />
      </div>
    </button>

    <button
      type="button"
      class="panel flex flex-col justify-between p-4 text-left transition"
      :class="vencidas > 0 ? 'border-[#e8b49f] bg-[#fff8f5] hover:border-[#842f18]' : 'hover:border-[#076452]'"
      @click="emit('verAlertas')"
    >
      <span class="text-xs font-medium uppercase tracking-wide" :class="vencidas > 0 ? 'text-[#842f18]' : 'text-[#496963]'">
        Alertas de plazo
      </span>
      <div class="mt-2 flex items-baseline justify-between gap-2">
        <span class="text-3xl font-semibold tabular-nums" :class="vencidas > 0 ? 'text-[#842f18]' : ''">{{ vencidas + hoy }}</span>
        <span class="text-xs tabular-nums" :class="vencidas > 0 ? 'text-[#842f18]' : 'text-[#496963]'">
          {{ vencidas }} venc. · {{ hoy }} hoy
        </span>
      </div>
      <div class="mt-3 h-1 w-full overflow-hidden rounded-full" :class="vencidas > 0 ? 'bg-[#fce8df]' : 'bg-[#e4efeb]'">
        <div
          class="h-full rounded-full"
          :class="vencidas > 0 ? 'bg-[#c24a27]' : 'bg-[#076452]'"
          :style="{ width: (alertas.length ? Math.round(((vencidas + hoy) / alertas.length) * 100) : 0) + '%' }"
        />
      </div>
    </button>
  </section>
</template>
