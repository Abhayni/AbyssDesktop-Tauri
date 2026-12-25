// Shared Abyss Ecosystem TypeScript API Client (REST + real-time WebSocket)
// Matches /home/antigravity/abyss-backend/server.mjs API contracts 1:1.

export type CosmeticRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic'

export interface AbyssPrivacy {
  showOnline: boolean
  showServer: boolean
  allowFriendRequests: boolean
  allowDms: boolean
  allowGifts: boolean
}

export interface AbyssCosmeticItem {
  id: string
  name: string
  category: string
  slot: string
  rarity: CosmeticRarity
  priceCoins: number
  animated: boolean
  inGameSupported: boolean
  colors: string[]
  description: string
}

export interface AbyssLoadout {
  id: string
  name: string
  equipped: Record<string, string>
  createdAt?: number
}

export interface AbyssUser {
  id: string
  abyssId: string
  username: string
  displayName: string
  mcUuid?: string | null
  status: 'online' | 'in_game' | 'offline'
  online: boolean
  inGame: boolean
  serverIp?: string | null
  mcVersion?: string | null
  lastActive: number
  equipped: Record<string, string>
  coins?: number
  ownedCosmetics?: string[]
  favorites?: string[]
  loadouts?: AbyssLoadout[]
  privacy?: AbyssPrivacy
  unreadCount?: number
  lastMessage?: AbyssMessage | null
  isFriend?: boolean
  pendingOut?: boolean
  pendingIn?: boolean
}

export interface AbyssFriendRequest {
  id: string
  from?: AbyssUser
  to?: AbyssUser
  createdAt: number
}

export interface AbyssMessage {
  id: string
  fromId: string
  toId: string
  body: string
  emoji?: string | null
  createdAt: number
  readAt?: number | null
}

export interface AbyssNotification {
  id: string
  type: string
  title: string
  body: string
  read: boolean
  createdAt: number
}

export interface AbyssWsEnvelope {
  event: string
  data: any
  ts: number
}

const DEFAULT_BACKEND_URL = 'http://127.0.0.1:8787'

export function getAbyssBackendUrl(): string {
  try {
    return localStorage.getItem('abyss.backendUrl') || DEFAULT_BACKEND_URL
  } catch {
    return DEFAULT_BACKEND_URL
  }
}

export function setAbyssBackendUrl(url: string): void {
  localStorage.setItem('abyss.backendUrl', url.replace(/\/+$/, ''))
}

async function req<T>(path: string, method = 'GET', body?: unknown, token?: string | null): Promise<T> {
  const base = getAbyssBackendUrl()
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error((data as any)?.error || `HTTP ${res.status}`)
  }
  return data as T
}

export const abyssApi = {
  register: (username: string, password: string, displayName?: string) =>
    req<{ token: string; user: AbyssUser }>('/api/v1/auth/register', 'POST', { username, password, displayName }),
  login: (username: string, password: string) =>
    req<{ token: string; user: AbyssUser }>('/api/v1/auth/login', 'POST', { username, password }),
  logout: (token: string) =>
    req<{ ok: boolean }>('/api/v1/auth/logout', 'POST', {}, token),
  me: (token: string) =>
    req<{ user: AbyssUser }>('/api/v1/me', 'GET', undefined, token),
  updatePrivacy: (token: string, privacy: Partial<AbyssPrivacy>) =>
    req<{ privacy: AbyssPrivacy }>('/api/v1/me/privacy', 'PUT', privacy, token),
  setPresence: (token: string, status: 'online' | 'in_game' | 'offline', serverIp?: string, mcVersion?: string) =>
    req<{ ok: boolean }>('/api/v1/presence', 'POST', { status, serverIp, mcVersion }, token),

  // Friends
  friends: (token: string) => req<{ friends: AbyssUser[] }>('/api/v1/friends', 'GET', undefined, token),
  requests: (token: string) => req<{ incoming: AbyssFriendRequest[]; outgoing: AbyssFriendRequest[] }>('/api/v1/friends/requests', 'GET', undefined, token),
  searchUsers: (token: string, q: string) => req<{ results: AbyssUser[] }>(`/api/v1/friends/search?q=${encodeURIComponent(q)}`, 'GET', undefined, token),
  sendFriendRequest: (token: string, ref: string) => req<{ request: AbyssFriendRequest }>('/api/v1/friends/request', 'POST', { username: ref, abyssId: ref }, token),
  acceptRequest: (token: string, requestId: string) => req<{ ok: boolean }>('/api/v1/friends/accept', 'POST', { requestId }, token),
  rejectRequest: (token: string, requestId: string) => req<{ ok: boolean }>('/api/v1/friends/reject', 'POST', { requestId }, token),
  cancelRequest: (token: string, requestId: string) => req<{ ok: boolean }>('/api/v1/friends/cancel', 'POST', { requestId }, token),
  removeFriend: (token: string, userId: string) => req<{ ok: boolean }>('/api/v1/friends/remove', 'POST', { userId }, token),
  blockUser: (token: string, userId: string) => req<{ ok: boolean }>('/api/v1/friends/block', 'POST', { userId }, token),
  unblockUser: (token: string, userId: string) => req<{ ok: boolean }>(`/api/v1/friends/block/${encodeURIComponent(userId)}`, 'DELETE', undefined, token),
  blocked: (token: string) => req<{ items: { blockedId: string; user: AbyssUser | null }[] }>('/api/v1/friends/blocked', 'GET', undefined, token),

  // Chat & Notifications
  messages: (token: string, peerId: string) => req<{ messages: AbyssMessage[] }>(`/api/v1/messages/${encodeURIComponent(peerId)}`, 'GET', undefined, token),
  sendMessage: (token: string, peerId: string, body: string, emoji?: string) =>
    req<{ message: AbyssMessage }>(`/api/v1/messages/${encodeURIComponent(peerId)}`, 'POST', { body, emoji }, token),
  markRead: (token: string, peerId: string) =>
    req<{ ok: boolean }>(`/api/v1/messages/${encodeURIComponent(peerId)}/read`, 'POST', {}, token),
  notifications: (token: string) =>
    req<{ notifications: AbyssNotification[]; unread: number }>('/api/v1/notifications', 'GET', undefined, token),
  markNotificationsRead: (token: string) =>
    req<{ ok: boolean }>('/api/v1/notifications/read', 'POST', {}, token),

  // Cosmetics
  catalog: () => req<{ items: AbyssCosmeticItem[]; categories: string[]; rarities: string[] }>('/api/v1/cosmetics/catalog'),
  inventory: (token: string) =>
    req<{ coins: number; ownedCosmetics: string[]; equipped: Record<string, string>; favorites: string[]; loadouts: AbyssLoadout[]; catalog: AbyssCosmeticItem[] }>('/api/v1/cosmetics/inventory', 'GET', undefined, token),
  buyCosmetic: (token: string, cosmeticId: string) =>
    req<{ ok: boolean; coins: number; ownedCosmetics: string[] }>('/api/v1/cosmetics/buy', 'POST', { cosmeticId }, token),
  equipCosmetic: (token: string, slot: string, cosmeticId: string | null) =>
    req<{ ok: boolean; equipped: Record<string, string> }>('/api/v1/cosmetics/equip', 'POST', { slot, cosmeticId }, token),
  toggleFavorite: (token: string, cosmeticId: string) =>
    req<{ ok: boolean; favorites: string[] }>('/api/v1/cosmetics/favorite', 'POST', { cosmeticId }, token),
  manageLoadout: (token: string, payload: { action: 'save' | 'apply' | 'delete'; name?: string; loadoutId?: string }) =>
    req<{ ok: boolean; equipped?: Record<string, string>; loadouts?: AbyssLoadout[] }>('/api/v1/cosmetics/loadouts', 'POST', payload, token),
  giftCosmetic: (token: string, recipientUserId: string, cosmeticId: string, message?: string) =>
    req<{ ok: boolean; coins: number; giftedTo: string }>('/api/v1/cosmetics/gift', 'POST', { recipientUserId, cosmeticId, message }, token),
}

export function openAbyssSocket(token: string, onEvent: (env: AbyssWsEnvelope) => void): () => void {
  const httpUrl = getAbyssBackendUrl()
  const wsUrl = httpUrl.replace(/^http/i, 'ws') + `/ws?token=${encodeURIComponent(token)}`
  let closed = false
  let ws: WebSocket | null = null
  let retryTimer: number | null = null

  const connect = () => {
    if (closed) return
    ws = new WebSocket(wsUrl)
    ws.onmessage = (ev) => {
      try {
        onEvent(JSON.parse(String(ev.data)) as AbyssWsEnvelope)
      } catch {}
    }
    ws.onclose = () => {
      if (!closed) retryTimer = window.setTimeout(connect, 2500)
    }
    ws.onerror = () => {
      try { ws?.close() } catch {}
    }
  }
  connect()
  return () => {
    closed = true
    if (retryTimer !== null) window.clearTimeout(retryTimer)
    try { ws?.close() } catch {}
  }
}
