// Production Supabase Client for Abyss Desktop (Tauri 2 + React 19 + TypeScript)
// Uses ONLY client-safe SUPABASE_URL & SUPABASE_PUBLISHABLE_KEY (NEVER SUPABASE_SECRET_KEY!).
// Preserves existing Microsoft login & falls back to legacy backend when unconfigured.

import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'

const URL_STORAGE_KEY = 'abyss.supabase.url'
const KEY_STORAGE_KEY = 'abyss.supabase.publishableKey'

export function getSupabaseConfig(): { url: string; publishableKey: string } {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || ''
  const envKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || ''
  let storedUrl = ''
  let storedKey = ''
  try {
    storedUrl = localStorage.getItem(URL_STORAGE_KEY) || ''
    storedKey = localStorage.getItem(KEY_STORAGE_KEY) || ''
  } catch {}
  return {
    url: (storedUrl || envUrl).trim().replace(/\/+$/, ''),
    publishableKey: (storedKey || envKey).trim(),
  }
}

export function saveSupabaseConfig(url: string, publishableKey: string): void {
  localStorage.setItem(URL_STORAGE_KEY, url.trim().replace(/\/+$/, ''))
  localStorage.setItem(KEY_STORAGE_KEY, publishableKey.trim())
  cachedClient = null
}

export function isSupabaseConfigured(): boolean {
  const { url, publishableKey } = getSupabaseConfig()
  return Boolean(url && publishableKey && /^https?:\/\//i.test(url))
}

let cachedClient: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (!cachedClient) {
    const { url, publishableKey } = getSupabaseConfig()
    cachedClient = createClient(url, publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    })
  }
  return cachedClient
}

/**
 * High-level typed Abyss operations backed by Supabase Auth, PostgreSQL (RLS),
 * Edge Functions (server-side validation), Storage, and Realtime.
 */
export const abyssSupabase = {
  async signUp(email: string, password: string, username: string) {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { username, display_name: username } },
    })
    if (error) throw error
    return data
  },

  async signIn(email: string, password: string) {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  },

  async signOut() {
    const sb = getSupabaseClient()
    if (!sb) return
    await sb.auth.signOut()
  },

  async getMyProfile() {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data: userData } = await sb.auth.getUser()
    if (!userData.user) return null
    const { data, error } = await sb.from('profiles').select('*').eq('id', userData.user.id).single()
    if (error) throw error
    return data
  },

  async getCatalog() {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.from('cosmetics_catalog').select('*').order('rarity')
    if (error) throw error
    return data
  },

  async getInventory() {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.from('user_cosmetics').select('*')
    if (error) throw error
    return data
  },

  // Server-side validated Edge Function invocations
  async buyCosmetic(cosmeticId: string, idempotencyKey?: string) {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.functions.invoke('abyss-cosmetics', {
      body: { action: 'buy', cosmeticId, idempotencyKey },
    })
    if (error) throw error
    return data
  },

  async equipCosmetic(slot: string, cosmeticId: string | null) {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.functions.invoke('abyss-cosmetics', {
      body: { action: 'equip', slot, cosmeticId },
    })
    if (error) throw error
    return data
  },

  async giftCosmetic(recipientId: string, cosmeticId: string, message = '') {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.functions.invoke('abyss-cosmetics', {
      body: { action: 'gift', recipientId, cosmeticId, message },
    })
    if (error) throw error
    return data
  },

  async friendAction(action: 'search' | 'request' | 'accept' | 'reject' | 'cancel' | 'remove' | 'block', payload: Record<string, unknown>) {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.functions.invoke('abyss-friends', {
      body: { action, ...payload },
    })
    if (error) throw error
    return data
  },

  async sendMessage(toId: string, body: string, emoji?: string) {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.functions.invoke('abyss-messages', {
      body: { action: 'send', toId, body, emoji },
    })
    if (error) throw error
    return data
  },

  async markMessagesRead(peerId: string) {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const { data, error } = await sb.functions.invoke('abyss-messages', {
      body: { action: 'read', peerId },
    })
    if (error) throw error
    return data
  },

  async uploadTexture(bucket: 'abyss-skins' | 'abyss-capes', userId: string, fileName: string, file: Blob | File) {
    const sb = getSupabaseClient()
    if (!sb) throw new Error('Supabase is not configured')
    const objectPath = `${userId}/${fileName}`
    const { error } = await sb.storage.from(bucket).upload(objectPath, file, { upsert: true })
    if (error) throw error
    return sb.storage.from(bucket).getPublicUrl(objectPath).data.publicUrl
  },

  subscribeRealtime(userId: string, onChange: (table: string, payload: unknown) => void): () => void {
    const sb = getSupabaseClient()
    if (!sb) return () => {}
    const channel: RealtimeChannel = sb
      .channel(`abyss-sync-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_requests' }, (p) => onChange('friend_requests', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, (p) => onChange('friendships', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (p) => onChange('messages', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, (p) => onChange('notifications', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'presence_state' }, (p) => onChange('presence_state', p))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_cosmetics' }, (p) => onChange('user_cosmetics', p))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` }, (p) => onChange('profiles', p))
      .subscribe()
    return () => {
      void sb.removeChannel(channel)
    }
  },
}
