import { defineStore } from 'pinia'
import type { Actor, Rol } from '~/types/operaciones'

export const useSesion = defineStore('sesion', () => {
  const token = ref('')
  const rolActivo = ref<Rol>('FISICO')
  const actor = ref<Actor | null>(null)
  const config = useRuntimeConfig()

  function salir() {
    token.value = ''
    actor.value = null
  }

  async function api<T>(path: string, options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: object; responseType?: 'blob' } = {}) {
    try {
      return await $fetch<T>(path, {
        baseURL: config.public.apiBase,
        headers: {
          ...(token.value ? { Authorization: 'Bearer ' + token.value } : {}),
          'X-LDP-Rol': rolActivo.value,
        },
        ...options,
      })
    } catch (error) {
      if (error && typeof error === 'object' && 'status' in error && error.status === 401) salir()
      throw error
    }
  }

  async function entrar(correo: string, password: string) {
    const res = await $fetch<{ token: string; actor: Actor }>('/sesion/login', {
      baseURL: config.public.apiBase,
      method: 'POST',
      body: { correo: correo.trim(), password },
    })
    token.value = res.token
    rolActivo.value = res.actor.rol
    actor.value = res.actor
  }

  async function seleccionarRol(rol: Rol) {
    rolActivo.value = rol
    actor.value = await api<Actor>('/sesion')
  }

  return { actor, rolActivo, api, entrar, salir, seleccionarRol }
})

export function errorVisible(error: unknown): string {
  if (error && typeof error === 'object' && 'data' in error && error.data && typeof error.data === 'object'
    && 'message' in error.data) {
    const message = error.data.message
    if (typeof message === 'string' && message !== 'Unauthorized') return message
    if (Array.isArray(message)) return 'Revisa los valores de los campos e intenta de nuevo.'
  }
  return 'La solicitud no se completó. Verifica el acceso y la conexión.'
}
