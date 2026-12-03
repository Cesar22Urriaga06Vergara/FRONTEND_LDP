import { defineStore } from 'pinia'
import type { Actor } from '~/types/operaciones'

export const useSesion = defineStore('sesion', () => {
  const token = ref('')
  const actor = ref<Actor | null>(null)
  const config = useRuntimeConfig()

  function salir() {
    token.value = ''
    actor.value = null
  }

  async function api<T>(path: string, options: { method?: 'GET' | 'POST' | 'PUT'; body?: object; responseType?: 'blob' } = {}) {
    try {
      return await $fetch<T>(path, {
        baseURL: config.public.apiBase, headers: { Authorization: 'Bearer ' + token.value }, ...options,
      })
    } catch (error) {
      if (error && typeof error === 'object' && 'status' in error && error.status === 401) salir()
      throw error
    }
  }

  async function entrar(value: string) {
    token.value = value.trim()
    try { actor.value = await api<Actor>('/sesion') }
    catch (error) { salir(); throw error }
  }

  return { actor, api, entrar, salir }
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
