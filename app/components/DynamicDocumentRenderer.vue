<script setup lang="ts">
import logoSterinova from '~/assets/logo-sterinova.png'
import type { ColumnaTablaEsquema, EsquemaFormato, SeccionEsquema } from '~/types/operaciones'

const props = withDefaults(defineProps<{
  esquema: EsquemaFormato
  modelValue: Record<string, unknown>
  modo?: 'edicion' | 'lectura' | 'impresion'
  consecutivo?: string
}>(), {
  modo: 'edicion',
  consecutivo: 'VISTA PREVIA',
})

const emit = defineEmits<{
  'update:modelValue': [val: Record<string, unknown>]
}>()

const soloLecturaGlobal = computed(() => props.modo !== 'edicion')

function spanClass(colSpan?: number) {
  const n = Math.min(12, Math.max(1, colSpan ?? 6))
  if (n <= 3) return 'sm:col-span-3'
  if (n <= 4) return 'sm:col-span-4'
  if (n <= 6) return 'sm:col-span-6'
  if (n <= 8) return 'sm:col-span-8'
  return 'sm:col-span-12'
}

function evaluarFormulaFila(formula: string | null, fila: Record<string, unknown>): number {
  if (!formula) return 0
  const expr = formula.replace(/[a-zA-Z_][a-zA-Z0-9_]*/g, (token) => {
    const num = Number(fila[token] ?? 0)
    return Number.isFinite(num) ? String(num) : '0'
  })
  if (!/^[0-9+\-*/().\s]+$/.test(expr)) return 0
  try {
    const res = Function(`"use strict"; return (${expr})`)() as number
    return Number.isFinite(res) ? Math.round(res * 1000) / 1000 : 0
  } catch { return 0 }
}

function valorCampo(key: string, defecto: unknown = '') {
  return props.modelValue[key] ?? defecto ?? ''
}

function setCampo(key: string, val: unknown) {
  emit('update:modelValue', { ...props.modelValue, [key]: val })
}

function filasTabla(sec: SeccionEsquema): Record<string, unknown>[] {
  const raw = props.modelValue[sec.id]
  return Array.isArray(raw) ? (raw as Record<string, unknown>[]) : []
}

function agregarFila(sec: SeccionEsquema) {
  const nueva: Record<string, unknown> = {}
  for (const col of sec.columnasTabla ?? []) {
    nueva[col.key] = col.tipo === 'checkbox' ? false : col.tipo === 'number' || col.tipo === 'currency' ? 0 : ''
  }
  setCampo(sec.id, [...filasTabla(sec), nueva])
}

function quitarFila(sec: SeccionEsquema, index: number) {
  const copia = filasTabla(sec).filter((_, i) => i !== index)
  setCampo(sec.id, copia)
}

function actualizarCelda(sec: SeccionEsquema, index: number, col: ColumnaTablaEsquema, val: unknown) {
  const copia = filasTabla(sec).map((fila, i) => {
    if (i !== index) return fila
    const next = { ...fila, [col.key]: val }
    for (const c of sec.columnasTabla ?? []) {
      if (c.formula) next[c.key] = evaluarFormulaFila(c.formula, next)
    }
    return next
  })
  setCampo(sec.id, copia)
}

const fmtMoneda = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
</script>

<template>
  <article class="space-y-5 rounded-2xl border border-[#cde0e0] bg-white p-5 text-left shadow-xs sm:p-6">
    <!-- Encabezado estándar ISO / Calidad -->
    <header class="grid gap-3 rounded-xl border border-[#064852]/20 bg-[#f6fbfb] p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
      <div class="flex h-12 items-center rounded-lg bg-white px-3 py-1.5 shadow-2xs">
        <img :src="logoSterinova" alt="Sterinova S.A.S." class="h-8 w-auto object-contain">
      </div>
      <div class="text-left sm:text-center">
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Sistema de Gestión de Calidad</p>
        <h2 class="text-lg font-bold tracking-tight text-[#064852]">{{ esquema.metadatos.titulo }}</h2>
      </div>
      <div class="grid grid-cols-2 gap-x-4 gap-y-0.5 rounded-lg border border-[#cde0e0] bg-white px-3 py-2 text-xs tabular-nums">
        <span class="text-[#516b6e]">Código:</span>
        <strong class="text-[#064852]">{{ esquema.metadatos.codigo }}</strong>
        <span class="text-[#516b6e]">Versión:</span>
        <strong class="text-[#064852]">{{ esquema.metadatos.version }}</strong>
        <span class="text-[#516b6e]">Vigencia:</span>
        <strong class="text-[#064852]">{{ esquema.metadatos.fechaVigencia }}</strong>
        <span class="text-[#516b6e]">Consecutivo:</span>
        <strong class="text-[#d94111]">{{ consecutivo }}</strong>
      </div>
    </header>

    <!-- Renderizado dinámico de secciones -->
    <section
      v-for="sec in esquema.secciones"
      :key="sec.id"
      class="space-y-3 rounded-xl border border-[#d6e4e3] bg-[#fafdfd] p-4"
    >
      <div class="flex items-center justify-between gap-2 border-b border-[#e3efef] pb-2">
        <h3 class="text-xs font-bold uppercase tracking-wider text-[#064852]">{{ sec.titulo }}</h3>
        <button
          v-if="sec.tipo === 'tabla_dinamica' && !soloLecturaGlobal"
          type="button"
          class="btn-outline !px-2.5 !py-1 text-xs"
          @click="agregarFila(sec)"
        >
          + Agregar fila
        </button>
      </div>

      <!-- Sección: tabla_dinamica -->
      <div v-if="sec.tipo === 'tabla_dinamica'" class="table-wrap rounded-lg border border-[#d6e4e3] bg-white">
        <table :aria-label="sec.titulo">
          <thead>
            <tr>
              <th v-for="col in sec.columnasTabla ?? []" :key="col.key" :style="{ width: col.ancho }">
                {{ col.label }}{{ col.requerido ? ' *' : '' }}
              </th>
              <th v-if="!soloLecturaGlobal" class="w-16 text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(fila, idx) in filasTabla(sec)" :key="idx">
              <td v-for="col in sec.columnasTabla ?? []" :key="col.key">
                <template v-if="soloLecturaGlobal || col.formula">
                  <span class="text-xs font-semibold tabular-nums text-[#064852]">
                    {{ col.tipo === 'currency' ? fmtMoneda.format(Number(fila[col.key] ?? 0)) : col.tipo === 'checkbox' ? (fila[col.key] ? 'Sí' : 'No') : (fila[col.key] ?? '—') }}
                  </span>
                </template>
                <input
                  v-else-if="col.tipo === 'checkbox'"
                  type="checkbox"
                  class="h-4 w-4 accent-[#107d7f]"
                  :checked="Boolean(fila[col.key])"
                  @change="actualizarCelda(sec, idx, col, ($event.target as HTMLInputElement).checked)"
                >
                <input
                  v-else
                  :type="col.tipo === 'number' || col.tipo === 'currency' ? 'number' : 'text'"
                  step="any"
                  class="!min-h-8 !py-1 text-xs"
                  :value="String(fila[col.key] ?? '')"
                  :required="col.requerido"
                  @input="actualizarCelda(sec, idx, col, col.tipo === 'number' || col.tipo === 'currency' ? Number(($event.target as HTMLInputElement).value) : ($event.target as HTMLInputElement).value)"
                >
              </td>
              <td v-if="!soloLecturaGlobal" class="text-right">
                <button type="button" class="text-xs font-semibold text-[#c22710] hover:underline" @click="quitarFila(sec, idx)">
                  Quitar
                </button>
              </td>
            </tr>
            <tr v-if="!filasTabla(sec).length">
              <td :colspan="(sec.columnasTabla?.length ?? 0) + (soloLecturaGlobal ? 0 : 1)" class="py-3 text-center text-xs text-[#516b6e]">
                Sin filas registradas.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Secciones: formulario | resumen_totales | bloque_firmas -->
      <div v-else class="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div
          v-for="campo in sec.campos ?? []"
          :key="campo.key"
          :class="spanClass(campo.colSpan)"
        >
          <label v-if="campo.tipo === 'checkbox'" class="flex cursor-pointer items-center gap-2 rounded-lg border border-[#d6e4e3] bg-white px-3 py-2 text-xs font-semibold text-[#064852]">
            <input
              type="checkbox"
              class="h-4 w-4 accent-[#107d7f]"
              :disabled="soloLecturaGlobal || campo.soloLectura"
              :checked="Boolean(valorCampo(campo.key, campo.valorPorDefecto))"
              @change="setCampo(campo.key, ($event.target as HTMLInputElement).checked)"
            >
            <span>{{ campo.label }}</span>
          </label>

          <label v-else class="block text-xs font-semibold text-[#064852]">
            {{ campo.label }}{{ campo.requerido ? ' *' : '' }}
            <select
              v-if="campo.tipo === 'select'"
              :disabled="soloLecturaGlobal || campo.soloLectura"
              :required="campo.requerido"
              :value="String(valorCampo(campo.key, campo.valorPorDefecto))"
              @change="setCampo(campo.key, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">Seleccionar…</option>
              <option v-for="op in campo.opciones ?? []" :key="op" :value="op">{{ op }}</option>
            </select>
            <textarea
              v-else-if="campo.tipo === 'textarea'"
              rows="2"
              :disabled="soloLecturaGlobal || campo.soloLectura"
              :required="campo.requerido"
              :value="String(valorCampo(campo.key, campo.valorPorDefecto))"
              @input="setCampo(campo.key, ($event.target as HTMLTextAreaElement).value)"
            />
            <input
              v-else
              :type="campo.tipo === 'currency' ? 'number' : campo.tipo"
              :disabled="soloLecturaGlobal || campo.soloLectura"
              :required="campo.requerido"
              :value="String(valorCampo(campo.key, campo.valorPorDefecto))"
              @input="setCampo(campo.key, ($event.target as HTMLInputElement).value)"
            >
            <span v-if="sec.tipo === 'bloque_firmas'" class="mt-4 block border-t border-dashed border-[#9bb6b8] pt-1 text-[10px] font-normal text-[#516b6e]">
              Firma y sello
            </span>
          </label>
        </div>
      </div>
    </section>
  </article>
</template>
