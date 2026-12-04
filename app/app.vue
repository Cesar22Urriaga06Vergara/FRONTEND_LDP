<script setup lang="ts">
import { roles } from '~/types/operaciones'
import type { Acta, Alerta, ColaProduccion, Expediente, Rol, Ruta } from '~/types/operaciones'
import { errorVisible } from '~/stores/sesion'
import logoSterinova from '~/assets/logo-sterinova.png'

const sesion = useSesion()
const correo = ref('')
const password = ref('')
const mostrarPassword = ref(false)
const error = ref('')
const busy = ref(false)
const vista = ref<'kpis' | 'actas' | 'produccion' | 'rutas' | 'alertas' | 'calidad' | 'usuarios' | 'catalogo' | 'auditoria'>('actas')
const actas = ref<Acta[]>([])
const cola = ref<ColaProduccion[]>([])
const alertas = ref<Alerta[]>([])
const rutas = ref<Ruta[]>([])
const detalle = ref<Expediente | null>(null)
const recepcion = ref(false)
const menuAbierto = ref(false)
const busqueda = ref('')
const filtroEstado = ref('')
const filtroRuta = ref('')
const pagina = ref(0)
const limite = 50
const titulo = computed(() => ({
  kpis: 'Indicadores KPI',
  actas: 'Actas de servicio',
  produccion: 'Cola de producción',
  rutas: 'Logística y rutas',
  alertas: 'Alertas de entrega',
  calidad: 'Control de formatos',
  usuarios: 'Usuarios y roles',
  catalogo: 'Catálogo maestro',
  auditoria: 'Bitácora de auditoría',
})[vista.value])

const subtitulo = computed(() => ({
  kpis: 'Cumplimiento de entregas, carga por método y estado global de expedientes.',
  actas: 'Recepción, trazabilidad y control de expedientes R-LG-04 y R-ES-02.',
  produccion: 'Seguimiento de esterilización y alistamiento por lote en planta.',
  rutas: 'Programación de salidas, entregas y asignación de rutas.',
  alertas: 'Lotes con entregas vencidas, para hoy o para mañana (hora Bogotá).',
  calidad: 'Administración de versiones y vigencias documentales.',
  usuarios: 'Gestión de accesos, cuentas corporativas y roles operativos.',
  catalogo: 'Matrices, subclientes, contratos y segmentos de clientes.',
  auditoria: 'Registro inmutable de acciones operativas y administrativas.',
})[vista.value])

const iniciales = computed(() => {
  const nombre = sesion.actor?.nombre?.trim() ?? ''
  if (!nombre) return 'ST'
  const partes = nombre.split(/\s+/).slice(0, 2)
  return partes.map(p => p[0]?.toUpperCase() ?? '').join('')
})

const alertasVencidas = computed(() => alertas.value.filter(a => a.plazo === 'VENCIDA').length)

async function cargar() {
  error.value = ''
  busy.value = true
  try {
    if (vista.value === 'calidad' || vista.value === 'usuarios' || vista.value === 'catalogo' || vista.value === 'kpis' || vista.value === 'auditoria') return
    if (vista.value === 'alertas') {
      alertas.value = await sesion.api<Alerta[]>('/produccion/alertas')
    } else if (vista.value === 'produccion') {
      cola.value = await sesion.api<ColaProduccion[]>('/produccion/cola')
    } else {
      const [listaActas, listaAlertas] = await Promise.all([
        sesion.api<Acta[]>(`/actas?limit=${limite}&offset=${pagina.value * limite}`),
        sesion.api<Alerta[]>('/produccion/alertas'),
      ])
      actas.value = listaActas
      alertas.value = listaAlertas
    }
    if (sesion.actor?.rol === 'RUTAS' || sesion.actor?.rol === 'SUPERADMIN') rutas.value = await sesion.api<Ruta[]>('/rutas')
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

function vistaInicial(rol?: Rol): typeof vista.value {
  if (rol === 'CALIDAD') return 'calidad'
  if (rol === 'PLANTA') return 'produccion'
  if (rol === 'RUTAS') return 'rutas'
  if (rol === 'GERENTE' || rol === 'COMERCIAL' || rol === 'SUPERADMIN') return 'kpis'
  return 'actas'
}

async function entrar() {
  error.value = ''
  busy.value = true
  try {
    await sesion.entrar(correo.value, password.value)
    password.value = ''
    vista.value = vistaInicial(sesion.actor?.rol)
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

function salir() {
  sesion.salir()
  detalle.value = null
  recepcion.value = false
  actas.value = []
  cola.value = []
  alertas.value = []
  rutas.value = []
  error.value = ''
}

async function cambiarRol(rol: Rol) {
  error.value = ''
  busy.value = true
  detalle.value = null
  recepcion.value = false
  try {
    await sesion.seleccionarRol(rol)
    vista.value = vistaInicial(rol)
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

function cambiar(tab: typeof vista.value) {
  vista.value = tab
  detalle.value = null
  recepcion.value = false
  menuAbierto.value = false
  busqueda.value = ''
  filtroEstado.value = ''
  filtroRuta.value = ''
  pagina.value = 0
  void cargar()
}

function irPagina(nueva: number) {
  pagina.value = Math.max(0, nueva)
  void cargar()
}

async function abrir(id: number) {
  error.value = ''
  recepcion.value = false
  busy.value = true
  try { detalle.value = await sesion.api<Expediente>('/actas/' + id) }
  catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}
</script>

<template>
  <template v-if="!sesion.actor">
    <div class="atom-ribbon" aria-hidden="true" />
    <header class="brand-header text-white">
      <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <div class="flex items-center gap-3.5">
          <div class="flex h-10 items-center rounded-xl bg-white px-3 py-1.5 shadow-sm">
            <img :src="logoSterinova" alt="Sterinova S.A.S." class="h-7 w-auto object-contain">
          </div>
          <div class="text-left leading-tight">
            <p class="text-base font-semibold tracking-tight text-white">Sistema LDP</p>
            <p class="text-xs text-[#9be7e8]">Logística, Despacho y Producción</p>
          </div>
        </div>
        <span class="hidden rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-[#e6f9f9] sm:inline-flex">
          Sterinova S.A.S. · Operaciones
        </span>
      </div>
    </header>

    <main class="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-16">
      <div class="grid overflow-hidden rounded-2xl border border-[#cde0e0] bg-white shadow-xl md:grid-cols-[1.15fr_1fr]">
        <div class="brand-hero flex min-h-72 flex-col justify-between p-8 text-left sm:p-11">
          <div class="relative z-10 inline-flex w-fit items-center rounded-xl bg-white px-4 py-2.5 shadow-md">
            <img :src="logoSterinova" alt="Sterinova S.A.S." class="h-9 w-auto object-contain">
          </div>

          <div class="relative z-10 mt-8 space-y-4">
            <div class="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#f9bb58]">
              <span class="h-2 w-2 rounded-full bg-[#fa5924]" />
              Aseguramiento en esterilización
            </div>
            <h1 class="text-3xl font-bold tracking-tight text-white sm:text-4xl">Operaciones LDP</h1>
            <p class="max-w-md text-sm leading-relaxed text-[#d9f3f3]">
              Trazabilidad integral desde el Acta de Servicio (R-LG-04) y la Orden de Esterilización (R-ES-02) hasta Planta, Rutas y Entrega final.
            </p>
          </div>

          <div class="relative z-10 mt-8 grid grid-cols-3 gap-2.5 border-t border-white/15 pt-5 text-left">
            <div class="rounded-lg bg-white/10 p-2.5 backdrop-blur-xs">
              <p class="text-[11px] font-semibold uppercase tracking-wide text-[#f9bb58]">Recepción</p>
              <p class="mt-0.5 text-xs font-medium text-white">R-LG-04</p>
            </div>
            <div class="rounded-lg bg-white/10 p-2.5 backdrop-blur-xs">
              <p class="text-[11px] font-semibold uppercase tracking-wide text-[#7ce9eb]">Planta</p>
              <p class="mt-0.5 text-xs font-medium text-white">R-ES-02</p>
            </div>
            <div class="rounded-lg bg-white/10 p-2.5 backdrop-blur-xs">
              <p class="text-[11px] font-semibold uppercase tracking-wide text-[#fda83a]">Despacho</p>
              <p class="mt-0.5 text-xs font-medium text-white">Rutas y entregas</p>
            </div>
          </div>
        </div>

        <form class="flex flex-col justify-center space-y-5 bg-white p-8 text-left sm:p-11" @submit.prevent="entrar">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-[#fa5924]">Acceso corporativo</p>
            <h2 class="mt-1 text-2xl font-bold text-[#064852]">Iniciar sesión</h2>
            <p class="mt-1 text-sm text-[#516b6e]">Ingresa con tu correo institucional y contraseña.</p>
          </div>

          <div class="space-y-4">
            <label>
              Correo electrónico
              <input v-model="correo" type="email" required autocomplete="username" placeholder="usuario@sterinova.com">
            </label>

            <label>
              Contraseña
              <div class="relative">
                <input
                  v-model="password"
                  :type="mostrarPassword ? 'text' : 'password'"
                  required
                  autocomplete="current-password"
                  class="pr-20"
                  placeholder="••••••••"
                >
                <button
                  type="button"
                  class="absolute inset-y-0 right-2 my-auto h-7 rounded px-2 text-xs font-semibold text-[#107d7f] hover:bg-[#e5f6f6]"
                  @click="mostrarPassword = !mostrarPassword"
                >
                  {{ mostrarPassword ? 'Ocultar' : 'Mostrar' }}
                </button>
              </div>
            </label>
          </div>

          <p v-if="error" role="alert" class="error">{{ error }}</p>

          <button class="btn w-full py-3 text-sm" :disabled="busy">
            {{ busy ? 'Verificando acceso…' : 'Ingresar al sistema' }}
          </button>

          <div class="h-1 w-full rounded-full" style="background: var(--grad-atomo);" aria-hidden="true" />
        </form>
      </div>
    </main>
  </template>

  <div v-else class="flex min-h-screen bg-[#f5f8f8]">
    <div v-if="menuAbierto" class="fixed inset-0 z-30 bg-[#04323a]/50 backdrop-blur-xs lg:hidden" @click="menuAbierto = false" />

    <aside
      class="brand-sidebar fixed inset-y-0 left-0 z-40 flex h-screen w-68 shrink-0 flex-col justify-between p-4 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0"
      :class="menuAbierto ? 'translate-x-0' : '-translate-x-full'"
    >
      <div class="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="flex h-9 items-center rounded-lg bg-white px-2.5 py-1 shadow-sm">
              <img :src="logoSterinova" alt="Sterinova S.A.S." class="h-6 w-auto object-contain">
            </div>
            <div class="text-left leading-tight">
              <p class="text-sm font-bold text-white">Sistema LDP</p>
              <p class="text-[11px] font-medium text-[#7ce9eb]">Sterinova S.A.S.</p>
            </div>
          </div>
          <button type="button" class="rounded-lg p-1.5 text-white/80 hover:bg-white/10 lg:hidden" aria-label="Cerrar menú" @click="menuAbierto = false">✕</button>
        </div>

        <div class="h-0.5 w-full rounded-full opacity-85" style="background: var(--grad-atomo);" aria-hidden="true" />

        <nav aria-label="Áreas operativas" class="space-y-5">
          <div class="space-y-1">
            <p class="px-3 text-[11px] font-bold uppercase tracking-wider text-[#f9bb58]">Operación</p>
            <button v-if="sesion.actor.rol === 'GERENTE' || sesion.actor.rol === 'COMERCIAL' || sesion.actor.rol === 'SUPERADMIN'" class="nav-item" :class="{ 'nav-item--active': vista === 'kpis' }" :aria-current="vista === 'kpis' ? 'page' : undefined" @click="cambiar('kpis')">
              <span>Indicadores KPI</span>
            </button>
            <button v-if="sesion.actor.rol !== 'PLANTA'" class="nav-item" :class="{ 'nav-item--active': vista === 'actas' }" :aria-current="vista === 'actas' ? 'page' : undefined" @click="cambiar('actas')">
              <span>Actas de servicio</span>
            </button>
            <button v-if="sesion.actor.rol === 'PLANTA' || sesion.actor.rol === 'GERENTE' || sesion.actor.rol === 'SUPERADMIN'" class="nav-item" :class="{ 'nav-item--active': vista === 'produccion' }" :aria-current="vista === 'produccion' ? 'page' : undefined" @click="cambiar('produccion')">
              <span>Producción</span>
            </button>
            <button v-if="sesion.actor.rol === 'RUTAS' || sesion.actor.rol === 'GERENTE' || sesion.actor.rol === 'SUPERADMIN'" class="nav-item" :class="{ 'nav-item--active': vista === 'rutas' }" :aria-current="vista === 'rutas' ? 'page' : undefined" @click="cambiar('rutas')">
              <span>Logística y rutas</span>
            </button>
            <button v-if="sesion.actor.rol !== 'CALIDAD'" class="nav-item" :class="{ 'nav-item--active': vista === 'alertas' }" :aria-current="vista === 'alertas' ? 'page' : undefined" @click="cambiar('alertas')">
              <span>Alertas de entrega</span>
              <span
                v-if="alertas.length"
                class="rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                :class="alertasVencidas > 0 ? 'bg-[#f3391c] text-white' : 'bg-[#fda83a] text-[#04323a]'"
              >
                {{ alertas.length }}
              </span>
            </button>
          </div>

          <div v-if="sesion.actor.rol === 'CALIDAD' || sesion.actor.rol === 'COMERCIAL' || sesion.actor.rol === 'GERENTE' || sesion.actor.rol === 'SUPERADMIN'" class="space-y-1">
            <p class="px-3 text-[11px] font-bold uppercase tracking-wider text-[#7ce9eb]">Administración</p>
            <button v-if="sesion.actor.rol === 'CALIDAD' || sesion.actor.rol === 'SUPERADMIN'" class="nav-item" :class="{ 'nav-item--active': vista === 'calidad' }" :aria-current="vista === 'calidad' ? 'page' : undefined" @click="cambiar('calidad')">
              <span>Control de formatos</span>
            </button>
            <button v-if="sesion.actor.rol === 'SUPERADMIN'" class="nav-item" :class="{ 'nav-item--active': vista === 'usuarios' }" :aria-current="vista === 'usuarios' ? 'page' : undefined" @click="cambiar('usuarios')">
              <span>Usuarios y roles</span>
            </button>
            <button v-if="sesion.actor.rol === 'COMERCIAL' || sesion.actor.rol === 'SUPERADMIN'" class="nav-item" :class="{ 'nav-item--active': vista === 'catalogo' }" :aria-current="vista === 'catalogo' ? 'page' : undefined" @click="cambiar('catalogo')">
              <span>Catálogo maestro</span>
            </button>
            <button v-if="sesion.actor.rol === 'GERENTE' || sesion.actor.rol === 'SUPERADMIN'" class="nav-item" :class="{ 'nav-item--active': vista === 'auditoria' }" :aria-current="vista === 'auditoria' ? 'page' : undefined" @click="cambiar('auditoria')">
              <span>Bitácora de auditoría</span>
            </button>
          </div>
        </nav>
      </div>

      <div class="space-y-3 border-t border-white/15 pt-4 text-left text-xs">
        <div class="flex items-center gap-3 rounded-xl bg-white/8 p-2.5">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white shadow-sm" style="background: var(--grad-naranja);">
            {{ iniciales }}
          </div>
          <div class="min-w-0">
            <p class="truncate font-semibold text-white">{{ sesion.actor.nombre }}</p>
            <p class="truncate text-[11px] font-medium text-[#7ce9eb]">{{ roles[sesion.actor.rol] }}</p>
          </div>
        </div>
        <button class="w-full rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#fa5924] hover:bg-[#fa5924]/25" @click="salir">
          Cerrar sesión
        </button>
      </div>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <div class="atom-ribbon sticky top-0 z-30" aria-hidden="true" />
      <header class="sticky top-1 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#d6e4e3] bg-white/95 px-5 py-3.5 backdrop-blur sm:px-8">
        <div class="flex items-center gap-3 text-left">
          <button type="button" class="btn-outline !px-2.5 !py-1.5 lg:hidden" aria-label="Abrir menú" @click="menuAbierto = true">☰</button>
          <div>
            <h1 class="text-xl font-bold tracking-tight text-[#064852] sm:text-2xl">{{ titulo }}</h1>
            <p class="hidden text-xs text-[#516b6e] sm:block">{{ subtitulo }}</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button v-if="(vista === 'actas' || vista === 'rutas') && (sesion.actor.rol === 'FISICO' || sesion.actor.rol === 'RUTAS' || sesion.actor.rol === 'SUPERADMIN') && !detalle" class="btn" @click="recepcion = !recepcion">
            {{ recepcion ? 'Volver al listado' : (sesion.actor.rol === 'RUTAS' ? '+ Nueva orden institucional' : '+ Nueva recepción') }}
          </button>
          <button v-if="!recepcion && vista !== 'calidad' && vista !== 'usuarios' && vista !== 'catalogo'" class="btn-outline" :disabled="busy" @click="detalle ? abrir(detalle.id) : cargar()">
            Actualizar
          </button>
        </div>
      </header>

      <main class="mx-auto w-full max-w-7xl flex-1 space-y-5 px-5 py-6 sm:px-8">
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <p v-if="busy" role="status" class="text-sm text-[#31544d]">Cargando datos…</p>

    <DashboardPanel v-if="vista === 'kpis'" @ver-alertas="cambiar('alertas')" @filtrar-estado="cambiar('actas'); filtroEstado = $event" />
    <AuditoriaPanel v-else-if="vista === 'auditoria'" />
    <UsuariosPanel v-else-if="vista === 'usuarios'" />
    <CatalogoPanel v-else-if="vista === 'catalogo'" />
    <CalidadFormatos v-else-if="vista === 'calidad'" /><RecepcionForm v-else-if="recepcion" @creada="abrir" />
    <ExpedientePanel v-else-if="detalle" :acta="detalle" :rol="sesion.actor.rol" :rutas="rutas" @cambio="abrir(detalle.id)" @volver="cambiar(vista)" />
    <ProduccionPanel v-else-if="vista === 'produccion'" :items="cola" :busy="busy" :puede-reportar="sesion.actor.rol === 'PLANTA' || sesion.actor.rol === 'SUPERADMIN'" @abrir="abrir" @actualizado="cargar" />
    <AlertasPanel v-else-if="vista === 'alertas'" :alertas="alertas" :busy="busy" :error="error" @abrir="abrir" />
    <template v-else>
      <ResumenOperativo :actas="actas" :alertas="alertas" :estado-activo="filtroEstado" @filtrar="filtroEstado = $event" @ver-alertas="cambiar('alertas')" />
      <RutasPanel
        v-if="vista === 'rutas'"
        :rutas="rutas"
        :actas="actas"
        :puede-crear="sesion.actor.rol === 'RUTAS' || sesion.actor.rol === 'SUPERADMIN'"
        :ruta-activa="filtroRuta"
        @creada="cargar"
        @filtrar-ruta="filtroRuta = $event"
      />
      <ActasPanel
        v-model:busqueda="busqueda"
        v-model:filtro-estado="filtroEstado"
        :actas="actas"
        :filtro-ruta="vista === 'rutas' ? filtroRuta : ''"
        :mostrar-ruta="vista === 'rutas'"
        :puede-crear="vista === 'actas' && (sesion.actor.rol === 'FISICO' || sesion.actor.rol === 'SUPERADMIN')"
        :busy="busy"
        :error="error"
        :pagina="pagina"
        :limite="limite"
        @abrir="abrir"
        @nueva="recepcion = true"
        @pagina="irPagina"
      />
    </template>
      </main>
    </div>
  </div>
</template>
