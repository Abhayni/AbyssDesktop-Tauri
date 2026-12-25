// Real-time Zustand store for Abyss Launcher Desktop (synced 1:1 with Android via abyss-backend)

import { create } from 'zustand'
import {
  abyssApi,
  openAbyssSocket,
  type AbyssCosmeticItem,
  type AbyssFriendRequest,
  type AbyssLoadout,
  type AbyssMessage,
  type AbyssNotification,
  type AbyssPrivacy,
  type AbyssUser,
} from '../lib/abyssClient'

const TOKEN_KEY = 'abyss.token'

interface AbyssState {
  open: boolean
  token: string | null
  user: AbyssUser | null
  wsConnected: boolean
  catalog: AbyssCosmeticItem[]
  friends: AbyssUser[]
  incoming: AbyssFriendRequest[]
  outgoing: AbyssFriendRequest[]
  blocked: { blockedId: string; user: AbyssUser | null }[]
  messagesByPeer: Record<string, AbyssMessage[]>
  activePeerId: string | null
  notifications: AbyssNotification[]
  unreadNotifications: number
  error: string | null
  toast: string | null

  setOpen: (v: boolean) => void
  clearError: () => void
  flash: (msg: string) => void
  bootstrap: () => Promise<void>
  register: (username: string, password: string, displayName?: string) => Promise<void>
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshAll: () => Promise<void>
  updatePrivacy: (patch: Partial<AbyssPrivacy>) => Promise<void>
  setPresence: (status: 'online' | 'in_game' | 'offline', serverIp?: string, mcVersion?: string) => Promise<void>

  // Cosmetics
  buyCosmetic: (id: string) => Promise<void>
  equipCosmetic: (slot: string, id: string | null) => Promise<void>
  toggleFavorite: (id: string) => Promise<void>
  saveLoadout: (name: string) => Promise<void>
  applyLoadout: (loadoutId: string) => Promise<void>
  deleteLoadout: (loadoutId: string) => Promise<void>
  giftCosmetic: (recipientUserId: string, cosmeticId: string, message?: string) => Promise<void>

  // Friends & Chat
  sendFriendRequest: (ref: string) => Promise<void>
  acceptRequest: (requestId: string) => Promise<void>
  rejectRequest: (requestId: string) => Promise<void>
  cancelRequest: (requestId: string) => Promise<void>
  removeFriend: (userId: string) => Promise<void>
  blockUser: (userId: string) => Promise<void>
  unblockUser: (userId: string) => Promise<void>
  openChat: (peerId: string) => Promise<void>
  sendMessage: (peerId: string, body: string, emoji?: string) => Promise<void>
  markAllNotificationsRead: () => Promise<void>
}

let closeWs: (() => void) | null = null

export const useAbyssStore = create<AbyssState>((set, get) => {
  const attachSocket = (token: string) => {
    closeWs?.()
    closeWs = openAbyssSocket(token, (env) => {
      const st = get()
      if (env.event === 'ready') {
        set({ wsConnected: true, user: env.data?.user || st.user })
        return
      }
      if (env.event === 'friend:request') {
        set({ incoming: [env.data, ...st.incoming.filter((r) => r.id !== env.data.id)] })
        st.flash(`Friend request from ${env.data?.from?.username || 'a player'}!`)
      } else if (env.event === 'friend:accepted' || env.event === 'friend:removed') {
        void st.refreshAll()
      } else if (env.event === 'presence:update') {
        const u = env.data as AbyssUser
        set({
          friends: st.friends.map((f) => (f.id === u.id ? { ...f, ...u } : f)),
        })
      } else if (env.event === 'message:new') {
        const msg = env.data.message as AbyssMessage
        const peerId = msg.fromId === st.user?.id ? msg.toId : msg.fromId
        const existing = st.messagesByPeer[peerId] || []
        if (existing.some((m) => m.id === msg.id)) return
        const isActive = st.activePeerId === peerId && st.open
        set({
          messagesByPeer: { ...st.messagesByPeer, [peerId]: [...existing, msg] },
          friends: st.friends.map((f) =>
            f.id === peerId
              ? { ...f, lastMessage: msg, unreadCount: isActive ? 0 : (f.unreadCount || 0) + (msg.fromId === peerId ? 1 : 0) }
              : f
          ),
        })
        if (isActive && st.token && msg.fromId === peerId) {
          void abyssApi.markRead(st.token, peerId).catch(() => {})
        }
      } else if (env.event === 'message:read') {
        const byId = env.data.byUserId as string
        const readAt = env.data.readAt as number
        const list = st.messagesByPeer[byId] || []
        set({
          messagesByPeer: {
            ...st.messagesByPeer,
            [byId]: list.map((m) => (m.toId === byId && !m.readAt ? { ...m, readAt } : m)),
          },
        })
      } else if (env.event === 'cosmetics:equipped' && st.user) {
        set({ user: { ...st.user, equipped: env.data.equipped || {} } })
      } else if (env.event === 'cosmetics:inventory' && st.user) {
        set({ user: { ...st.user, coins: env.data.coins, ownedCosmetics: env.data.ownedCosmetics } })
      } else if (env.event === 'cosmetics:favorites' && st.user) {
        set({ user: { ...st.user, favorites: env.data.favorites } })
      } else if (env.event === 'cosmetics:gifted' && st.user) {
        set({ user: { ...st.user, ownedCosmetics: env.data.ownedCosmetics || st.user.ownedCosmetics } })
        st.flash(`Gift received: ${env.data?.item?.name || 'Cosmetic'} from ${env.data?.from?.username || 'friend'}!`)
      } else if (env.event === 'notification:new') {
        set({
          notifications: [env.data as AbyssNotification, ...st.notifications].slice(0, 50),
          unreadNotifications: st.unreadNotifications + 1,
        })
      }
    })
  }

  return {
    open: false,
    token: null,
    user: null,
    wsConnected: false,
    catalog: [],
    friends: [],
    incoming: [],
    outgoing: [],
    blocked: [],
    messagesByPeer: {},
    activePeerId: null,
    notifications: [],
    unreadNotifications: 0,
    error: null,
    toast: null,

    setOpen: (v) => set({ open: v }),
    clearError: () => set({ error: null }),
    flash: (msg) => {
      set({ toast: msg })
      window.setTimeout(() => {
        if (get().toast === msg) set({ toast: null })
      }, 3200)
    },

    bootstrap: async () => {
      try {
        const cat = await abyssApi.catalog()
        set({ catalog: cat.items || [] })
      } catch {}
      let saved: string | null = null
      try { saved = localStorage.getItem(TOKEN_KEY) } catch {}
      if (!saved) return
      try {
        const { user } = await abyssApi.me(saved)
        set({ token: saved, user })
        attachSocket(saved)
        await get().refreshAll()
      } catch {
        try { localStorage.removeItem(TOKEN_KEY) } catch {}
      }
    },

    register: async (username, password, displayName) => {
      set({ error: null })
      try {
        const { token, user } = await abyssApi.register(username, password, displayName)
        localStorage.setItem(TOKEN_KEY, token)
        set({ token, user })
        attachSocket(token)
        await get().refreshAll()
        get().flash(`Welcome ${user.username}! ID: ${user.abyssId}`)
      } catch (e: any) {
        set({ error: e.message || 'Register failed' })
      }
    },

    login: async (username, password) => {
      set({ error: null })
      try {
        const { token, user } = await abyssApi.login(username, password)
        localStorage.setItem(TOKEN_KEY, token)
        set({ token, user })
        attachSocket(token)
        await get().refreshAll()
        get().flash(`Signed in as ${user.username}`)
      } catch (e: any) {
        set({ error: e.message || 'Login failed' })
      }
    },

    logout: async () => {
      const tok = get().token
      if (tok) {
        try { await abyssApi.logout(tok) } catch {}
      }
      closeWs?.()
      closeWs = null
      try { localStorage.removeItem(TOKEN_KEY) } catch {}
      set({
        token: null,
        user: null,
        wsConnected: false,
        friends: [],
        incoming: [],
        outgoing: [],
        blocked: [],
        messagesByPeer: {},
        activePeerId: null,
        notifications: [],
        unreadNotifications: 0,
      })
    },

    refreshAll: async () => {
      const tok = get().token
      if (!tok) return
      try {
        const [inv, fr, rq, bl, nt] = await Promise.all([
          abyssApi.inventory(tok),
          abyssApi.friends(tok),
          abyssApi.requests(tok),
          abyssApi.blocked(tok),
          abyssApi.notifications(tok),
        ])
        const cur = get().user
        set({
          catalog: inv.catalog || get().catalog,
          user: cur
            ? {
                ...cur,
                coins: inv.coins,
                ownedCosmetics: inv.ownedCosmetics,
                equipped: inv.equipped,
                favorites: inv.favorites,
                loadouts: inv.loadouts as AbyssLoadout[],
              }
            : cur,
          friends: fr.friends || [],
          incoming: rq.incoming || [],
          outgoing: rq.outgoing || [],
          blocked: bl.items || [],
          notifications: nt.notifications || [],
          unreadNotifications: nt.unread || 0,
        })
      } catch {}
    },

    updatePrivacy: async (patch) => {
      const { token, user } = get()
      if (!token || !user) return
      const res = await abyssApi.updatePrivacy(token, patch)
      set({ user: { ...user, privacy: res.privacy } })
      get().flash('Privacy settings updated')
    },

    setPresence: async (status, serverIp, mcVersion) => {
      const { token } = get()
      if (!token) return
      await abyssApi.setPresence(token, status, serverIp, mcVersion)
    },

    buyCosmetic: async (id) => {
      const { token, user } = get()
      if (!token || !user) return
      try {
        const res = await abyssApi.buyCosmetic(token, id)
        set({ user: { ...user, coins: res.coins, ownedCosmetics: res.ownedCosmetics } })
        get().flash('Cosmetic purchased!')
      } catch (e: any) {
        set({ error: e.message })
      }
    },

    equipCosmetic: async (slot, id) => {
      const { token, user } = get()
      if (!token || !user) return
      try {
        const res = await abyssApi.equipCosmetic(token, slot, id)
        set({ user: { ...user, equipped: res.equipped } })
        get().flash(id ? 'Equipped! Synced to all devices.' : 'Unequipped')
      } catch (e: any) {
        set({ error: e.message })
      }
    },

    toggleFavorite: async (id) => {
      const { token, user } = get()
      if (!token || !user) return
      const res = await abyssApi.toggleFavorite(token, id)
      set({ user: { ...user, favorites: res.favorites } })
    },

    saveLoadout: async (name) => {
      const { token, user } = get()
      if (!token || !user) return
      const res = await abyssApi.manageLoadout(token, { action: 'save', name })
      set({ user: { ...user, loadouts: res.loadouts || user.loadouts } })
      get().flash(`Saved loadout "${name}"`)
    },

    applyLoadout: async (loadoutId) => {
      const { token, user } = get()
      if (!token || !user) return
      const res = await abyssApi.manageLoadout(token, { action: 'apply', loadoutId })
      set({ user: { ...user, equipped: res.equipped || user.equipped } })
      get().flash('Loadout applied!')
    },

    deleteLoadout: async (loadoutId) => {
      const { token, user } = get()
      if (!token || !user) return
      const res = await abyssApi.manageLoadout(token, { action: 'delete', loadoutId })
      set({ user: { ...user, loadouts: res.loadouts || [] } })
    },

    giftCosmetic: async (recipientUserId, cosmeticId, message) => {
      const { token, user } = get()
      if (!token || !user) return
      try {
        const res = await abyssApi.giftCosmetic(token, recipientUserId, cosmeticId, message)
        set({ user: { ...user, coins: res.coins } })
        get().flash(`Gifted to ${res.giftedTo}!`)
      } catch (e: any) {
        set({ error: e.message })
      }
    },

    sendFriendRequest: async (ref) => {
      const { token } = get()
      if (!token) return
      try {
        await abyssApi.sendFriendRequest(token, ref)
        await get().refreshAll()
        get().flash('Friend request sent!')
      } catch (e: any) {
        set({ error: e.message })
      }
    },

    acceptRequest: async (requestId) => {
      const { token } = get()
      if (!token) return
      await abyssApi.acceptRequest(token, requestId)
      await get().refreshAll()
    },

    rejectRequest: async (requestId) => {
      const { token } = get()
      if (!token) return
      await abyssApi.rejectRequest(token, requestId)
      await get().refreshAll()
    },

    cancelRequest: async (requestId) => {
      const { token } = get()
      if (!token) return
      await abyssApi.cancelRequest(token, requestId)
      await get().refreshAll()
    },

    removeFriend: async (userId) => {
      const { token } = get()
      if (!token) return
      await abyssApi.removeFriend(token, userId)
      await get().refreshAll()
    },

    blockUser: async (userId) => {
      const { token } = get()
      if (!token) return
      await abyssApi.blockUser(token, userId)
      await get().refreshAll()
      get().flash('User blocked')
    },

    unblockUser: async (userId) => {
      const { token } = get()
      if (!token) return
      await abyssApi.unblockUser(token, userId)
      await get().refreshAll()
    },

    openChat: async (peerId) => {
      const { token } = get()
      set({ activePeerId: peerId })
      if (!token) return
      const res = await abyssApi.messages(token, peerId)
      await abyssApi.markRead(token, peerId).catch(() => {})
      set((s) => ({
        messagesByPeer: { ...s.messagesByPeer, [peerId]: res.messages || [] },
        friends: s.friends.map((f) => (f.id === peerId ? { ...f, unreadCount: 0 } : f)),
      }))
    },

    sendMessage: async (peerId, body, emoji) => {
      const { token } = get()
      if (!token || !body.trim()) return
      await abyssApi.sendMessage(token, peerId, body, emoji)
    },

    markAllNotificationsRead: async () => {
      const { token } = get()
      if (!token) return
      await abyssApi.markNotificationsRead(token)
      set((s) => ({
        notifications: s.notifications.map((n) => ({ ...n, read: true })),
        unreadNotifications: 0,
      }))
    },
  }
})
