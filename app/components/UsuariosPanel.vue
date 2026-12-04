<script setup lang="ts">
import { errorVisible } from '~/stores/sesion'
import { roles } from '~/types/operaciones'
import type { Rol, Usuario } from '~/types/operaciones'

const sesion = useSesion()
const usuarios = ref<Usuario[]>([])
const busqueda = ref('')
const filtroRol = ref<'' | Rol>('')
const form = reactive({ nombre: '', correo: '', password: '', rol: 'FISICO' as Rol })
const editando = ref<number | null>(null)
const editForm = reactive({ nombre: '', correo: '', rol: 'FISICO' as Rol, password: '' })
const error = ref('')
const aviso = ref('')
const busy = ref(false)

const activos = computed(() => usuarios.value.filter(u => Boolean(u.activo)).length)
const inactivos = computed(() => usuarios.value.filter(u => !u.activo).length)

const filtrados = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return usuarios.value.filter(u => {
    if (filtroRol.value && u.rol !== filtroRol.value) return false
    if (!q) return true
    return u.nombre.toLowerCase().includes(q) || (u.correo ?? '').toLowerCase().includes(q)
  })
})

function claseRol(r: Rol) {
  switch (r) {
    case 'SUPERADMIN': return 'tag--urgent'
    case 'FISICO': return 'tag--orange'
    case 'PLANTA': return 'bg-[#dff7f7] text-[#0c6668]'
    case 'RUTAS': return 'tag--amber'
    case 'CALIDAD': return 'bg-[#064852] text-white'
    default: return ''
  }
}

async function cargar() {
  usuarios.value = await sesion.api<Usuario[]>('/usuarios')
}

async function crear() {
  busy.value = true
  error.value = ''
  aviso.value = ''
  try {
    await sesion.api('/usuarios', { method: 'POST', body: { ...form } })
    form.nombre = ''
    form.correo = ''
    form.password = ''
    aviso.value = 'Usuario creado correctamente.'
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

function iniciarEdicion(u: Usuario) {
  editando.value = u.id
  editForm.nombre = u.nombre
  editForm.correo = u.correo ?? ''
  editForm.rol = u.rol
  editForm.password = ''
  error.value = ''
  aviso.value = ''
}

async function guardarEdicion() {
  if (editando.value === null) return
  busy.value = true
  error.value = ''
  aviso.value = ''
  try {
    const body: Record<string, unknown> = {
      nombre: editForm.nombre,
      rol: editForm.rol,
    }
    if (editForm.correo.trim()) body.correo = editForm.correo.trim()
    if (editForm.password) body.password = editForm.password
    await sesion.api(`/usuarios/${editando.value}`, { method: 'PUT', body })
    editando.value = null
    aviso.value = 'Usuario actualizado correctamente.'
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function alternarEstado(u: Usuario) {
  busy.value = true
  error.value = ''
  aviso.value = ''
  try {
    await sesion.api(`/usuarios/${u.id}`, { method: 'PUT', body: { activo: !Boolean(u.activo) } })
    aviso.value = u.activo ? 'Usuario desactivado.' : 'Usuario activado.'
    await cargar()
  } catch (e) { error.value = errorVisible(e) }
  finally { busy.value = false }
}

async function eliminar(u: Usuario) {
  if (typeof window !== 'undefined' && !window.confirm(`¿Eliminar definitivamente el acceso de "${u.nombre}"?`)) return
  busy.value = true
  error.value = ''
  aviso.value = ''
  try {
    await sesion.api(`/usuarios/${u.id}`, { method: 'DELETE' })
    if (editando.value === u.id) editando.value = null
    aviso.value = 'Usuario eliminado correctamente.'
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
  <section class="space-y-5 text-left">
    <!-- 3 KPIs de usuarios -->
    <div class="grid gap-3 sm:grid-cols-3">
      <div class="panel p-4">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#064852]">Total usuarios</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#064852]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#064852]">{{ usuarios.length }}</p>
      </div>
      <div class="panel p-4">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#107d7f]">Activos</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#1eb9bc]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#0b5c5e]">{{ activos }}</p>
      </div>
      <div class="panel p-4">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#d94111]">Inactivos</span>
          <span class="h-2.5 w-2.5 rounded-full bg-[#fa5924]" />
        </div>
        <p class="mt-2 text-3xl font-bold tabular-nums text-[#c43408]">{{ inactivos }}</p>
      </div>
    </div>

    <!-- Formulario de creación -->
    <div class="panel overflow-hidden">
      <div class="border-b border-[#d6e4e3] bg-gradient-to-r from-[#064852] via-[#0c5f65] to-[#107d7f] px-5 py-4 text-white">
        <p class="text-[11px] font-bold uppercase tracking-wider text-[#f9bb58]">Administración de accesos</p>
        <h2 class="text-lg font-bold text-white">Crear usuario y asignar rol</h2>
      </div>
      <form class="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4" @submit.prevent="crear">
        <label>Nombre completo *<input v-model.trim="form.nombre" required maxlength="160" placeholder="Ej. Laura Gómez"></label>
        <label>Correo electrónico *<input v-model.trim="form.correo" type="email" required maxlength="160" placeholder="usuario@sterinova.com"></label>
        <label>Contraseña *<input v-model="form.password" type="password" required minlength="6" maxlength="128" autocomplete="new-password"></label>
        <label>Rol *
          <select v-model="form.rol">
            <option v-for="(label, key) in roles" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
        <div class="sm:col-span-2 lg:col-span-4">
          <button class="btn text-xs" :disabled="busy">{{ busy ? 'Guardando…' : '+ Crear usuario' }}</button>
        </div>
      </form>
    </div>

    <!-- Formulario de edición -->
    <div v-if="editando !== null" class="panel space-y-3 border-[#1eb9bc] bg-[#f2fbfb] p-5">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-sm font-bold text-[#064852]">Editar usuario #{{ editando }}</h3>
        <button type="button" class="text-xs font-semibold text-[#516b6e] underline" @click="editando = null">Cancelar</button>
      </div>
      <form class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" @submit.prevent="guardarEdicion">
        <label>Nombre completo *<input v-model.trim="editForm.nombre" required maxlength="160"></label>
        <label>Correo electrónico<input v-model.trim="editForm.correo" type="email" maxlength="160"></label>
        <label>Rol
          <select v-model="editForm.rol">
            <option v-for="(label, key) in roles" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
        <label>Nueva contraseña (opcional)<input v-model="editForm.password" type="password" minlength="6" maxlength="128" placeholder="Dejar vacío para no cambiar" autocomplete="new-password"></label>
        <div class="flex gap-2 sm:col-span-2 lg:col-span-4">
          <button class="btn-teal text-xs" :disabled="busy">Guardar cambios</button>
          <button type="button" class="btn-outline text-xs" :disabled="busy" @click="editando = null">Cancelar</button>
        </div>
      </form>
    </div>

    <p v-if="aviso" role="status" class="rounded-lg border border-[#9edbdb] bg-[#eefafa] px-4 py-2.5 text-xs font-semibold text-[#064852]">{{ aviso }}</p>
    <p v-if="error" role="alert" class="error">{{ error }}</p>

    <!-- Filtros y listado -->
    <div class="panel space-y-4 p-5">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <label class="min-w-48 grow">
          Buscar usuario
          <input v-model="busqueda" type="search" placeholder="Nombre o correo electrónico…">
        </label>
        <label class="w-48">
          Filtrar por rol
          <select v-model="filtroRol">
            <option value="">Todos los roles</option>
            <option v-for="(label, key) in roles" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
        <span class="rounded-full bg-[#edf6f6] px-3 py-1.5 text-xs font-semibold tabular-nums text-[#064852]">
          {{ filtrados.length }} de {{ usuarios.length }}
        </span>
      </div>

      <!-- Tabla escritorio -->
      <div v-if="filtrados.length" class="table-wrap hidden rounded-xl border border-[#d6e4e3] md:block" tabindex="0">
        <table aria-label="Usuarios del sistema">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Estado</th>
              <th class="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in filtrados" :key="u.id">
              <td class="font-bold text-[#064852]">{{ u.nombre }}</td>
              <td class="text-[#516b6e]">{{ u.correo ?? '—' }}</td>
              <td><span class="tag" :class="claseRol(u.rol)">{{ roles[u.rol] ?? u.rol }}</span></td>
              <td><span class="tag" :class="u.activo ? 'bg-[#dff7f7] text-[#0c6668]' : 'tag--urgent'">{{ u.activo ? 'Activo' : 'Inactivo' }}</span></td>
              <td class="text-right">
                <div class="flex justify-end gap-1.5">
                  <button type="button" class="btn-outline !px-2.5 !py-1 text-xs" :disabled="busy" @click="iniciarEdicion(u)">Editar</button>
                  <button type="button" class="btn-outline !px-2.5 !py-1 text-xs" :disabled="busy" @click="alternarEstado(u)">{{ u.activo ? 'Desactivar' : 'Activar' }}</button>
                  <button type="button" class="rounded-lg border border-[#f5c2b3] bg-[#fff3ef] px-2.5 py-1 text-xs font-semibold text-[#c22710] hover:bg-[#fde4dc]" :disabled="busy" @click="eliminar(u)">Eliminar</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Tarjetas móvil -->
      <div v-if="filtrados.length" class="grid gap-3 md:hidden">
        <article v-for="u in filtrados" :key="u.id" class="space-y-2.5 rounded-xl border border-[#d6e4e3] bg-[#fafdfd] p-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="font-bold text-[#064852]">{{ u.nombre }}</p>
              <p class="text-xs text-[#516b6e]">{{ u.correo ?? '—' }}</p>
            </div>
            <span class="tag" :class="u.activo ? 'bg-[#dff7f7] text-[#0c6668]' : 'tag--urgent'">{{ u.activo ? 'Activo' : 'Inactivo' }}</span>
          </div>
          <span class="tag" :class="claseRol(u.rol)">{{ roles[u.rol] ?? u.rol }}</span>
          <div class="flex flex-wrap gap-1.5 pt-1">
            <button type="button" class="btn-outline flex-1 !py-1.5 text-xs" :disabled="busy" @click="iniciarEdicion(u)">Editar</button>
            <button type="button" class="btn-outline flex-1 !py-1.5 text-xs" :disabled="busy" @click="alternarEstado(u)">{{ u.activo ? 'Desactivar' : 'Activar' }}</button>
            <button type="button" class="rounded-lg border border-[#f5c2b3] bg-[#fff3ef] px-3 py-1.5 text-xs font-semibold text-[#c22710]" :disabled="busy" @click="eliminar(u)">Eliminar</button>
          </div>
        </article>
      </div>

      <p v-else-if="!busy" class="text-sm text-[#516b6e]">Sin usuarios para el filtro aplicado.</p>
    </div>
  </section>
</template>
