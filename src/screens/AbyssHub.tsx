// Complete Cross-Platform Abyss Hub for Desktop (Tauri 2 + React 19 + TypeScript)
// Synced live via WebSocket & REST with Android (Kotlin + Jetpack Compose) and abyss-backend.

import { useEffect, useState } from 'react'
import { useAbyssStore } from '../state/abyssStore'
import { abyssApi, getAbyssBackendUrl, setAbyssBackendUrl, type AbyssUser } from '../lib/abyssClient'
import { AbyssPreview3D } from '../components/abyss/AbyssPreview3D'

type Tab = 'cosmetics' | 'shop' | 'friends' | 'chat' | 'notifications' | 'account'

const EMOJIS = ['🔥', '💜', '⚡', '👑', '🐉', '😂', 'GG', '✨']

export function AbyssHub() {
  const s = useAbyssStore()
  const [tab, setTab] = useState<Tab>('cosmetics')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [backendUrl, setBackendUrl] = useState(getAbyssBackendUrl())
  const [searchQ, setSearchQ] = useState('')
  const [searchResults, setSearchResults] = useState<AbyssUser[]>([])
  const [chatInput, setChatInput] = useState('')
  const [loadoutName, setLoadoutName] = useState('')
  const [giftTarget, setGiftTarget] = useState('')

  useEffect(() => {
    void s.bootstrap()
  }, [])

  const totalUnread = s.friends.reduce((sum, f) => sum + (f.unreadCount || 0), 0)

  const categories = ['all', ...Array.from(new Set(s.catalog.map((c) => c.category)))]
  const ownedSet = new Set(s.user?.ownedCosmetics || [])
  const favSet = new Set(s.user?.favorites || [])

  const runSearch = async () => {
    if (!s.token || searchQ.trim().length < 2) return
    const res = await abyssApi.searchUsers(s.token, searchQ.trim()).catch(() => ({ results: [] }))
    setSearchResults(res.results || [])
  }

  return (
    <>
      {/* Floating non-intrusive Abyss Ecosystem launcher button (preserves 100% of existing UI) */}
      <button
        type="button"
        className="abyss-fab"
        onClick={() => s.setOpen(!s.open)}
        title="Open Abyss Ecosystem (Cosmetics, Friends & Chat)"
      >
        <span style={{ width: 9, height: 9, borderRadius: 99, background: s.wsConnected ? '#00e5ff' : '#a855f7', boxShadow: '0 0 10px #00e5ff' }} />
        <span>ABYSS HUB</span>
        {(totalUnread + s.incoming.length) > 0 && (
          <span style={{ background: '#a855f7', color: '#fff', borderRadius: 99, padding: '1px 7px', fontSize: 11 }}>
            {totalUnread + s.incoming.length}
          </span>
        )}
      </button>

      {s.open && (
        <div className="abyss-hub-overlay">
          {/* Top Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 22px', borderBottom: '1px solid rgba(168,85,247,0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontWeight: 900, fontSize: 18, letterSpacing: 1.5, background: 'linear-gradient(90deg, #a855f7, #00e5ff)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                ABYSS ECOSYSTEM
              </span>
              {s.user && (
                <span style={{ fontSize: 12, color: '#00e5ff', border: '1px solid rgba(0,229,255,0.4)', borderRadius: 99, padding: '2px 10px' }}>
                  {s.user.abyssId}
                </span>
              )}
              <span style={{ fontSize: 11, color: s.wsConnected ? '#34d399' : '#94a3b8' }}>
                {s.wsConnected ? '● Live Sync Connected' : '○ Offline / Local'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {s.user && (
                <span style={{ fontWeight: 800, color: '#fbbf24', fontSize: 13 }}>
                  ✦ {s.user.coins ?? 0} ABYSS COINS
                </span>
              )}
              <button type="button" className="abyss-btn-ghost" onClick={() => s.setOpen(false)}>Close ✕</button>
            </div>
          </div>

          {s.toast && (
            <div style={{ position: 'fixed', top: 68, right: 24, zIndex: 999, padding: '10px 16px', borderRadius: 12, background: 'rgba(16,185,129,0.22)', border: '1px solid rgba(52,211,153,0.6)', color: '#ecfeff', fontSize: 13, fontWeight: 700 }}>
              {s.toast}
            </div>
          )}

          {!s.user ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
              <div className="abyss-glass" style={{ width: 420, padding: 28, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h2 style={{ margin: 0, fontSize: 22 }}>
                  {authMode === 'login' ? 'Sign in to Abyss Account' : 'Create Abyss Account'}
                </h2>
                <p style={{ margin: 0, fontSize: 12, color: '#98a2b8' }}>
                  One account across Desktop PC & Android — synced friends, chat, coins & cosmetics.
                </p>
                <label style={{ fontSize: 11, color: '#98a2b8' }}>
                  Abyss Backend URL
                  <input
                    className="abyss-input"
                    style={{ width: '100%', marginTop: 4 }}
                    value={backendUrl}
                    onChange={(e) => setBackendUrl(e.target.value)}
                    onBlur={() => setAbyssBackendUrl(backendUrl)}
                  />
                </label>
                <input
                  className="abyss-input"
                  placeholder="Username or Abyss ID (ABY-...)"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <input
                  className="abyss-input"
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {s.error && <div style={{ color: '#fb7185', fontSize: 12 }}>{s.error}</div>}
                <button
                  type="button"
                  className="abyss-btn-primary"
                  onClick={() => {
                    setAbyssBackendUrl(backendUrl)
                    void (authMode === 'login' ? s.login(username, password) : s.register(username, password))
                  }}
                >
                  {authMode === 'login' ? 'Sign In' : 'Create Account (+1000 Starter Coins)'}
                </button>
                <button
                  type="button"
                  className="abyss-btn-ghost"
                  onClick={() => { s.clearError(); setAuthMode(authMode === 'login' ? 'register' : 'login') }}
                >
                  {authMode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign In'}
                </button>
              </div>
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
              {/* Desktop Sidebar */}
              <div style={{ width: 210, padding: 14, borderRight: '1px solid rgba(168,85,247,0.22)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {([
                  ['cosmetics', '✦ Cosmetics Studio'],
                  ['shop', '◈ Cosmetic Shop'],
                  ['friends', `👥 Friends (${s.incoming.length ? `${s.incoming.length} req` : s.friends.length})`],
                  ['chat', `💬 Messages${totalUnread ? ` (${totalUnread})` : ''}`],
                  ['notifications', `🔔 Alerts${s.unreadNotifications ? ` (${s.unreadNotifications})` : ''}`],
                  ['account', '⚙ Account & Privacy'],
                ] as [Tab, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={tab === id ? 'abyss-btn-primary' : 'abyss-btn-ghost'}
                    style={{ textAlign: 'left', fontSize: 13 }}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
                <div style={{ marginTop: 'auto', fontSize: 11, color: '#98a2b8', padding: 8 }}>
                  <div><b>{s.user.username}</b></div>
                  <div style={{ color: '#00e5ff' }}>{s.user.abyssId}</div>
                </div>
              </div>

              {/* Main Workspace */}
              <div style={{ flex: 1, padding: 18, overflowY: 'auto' }}>
                {s.error && (
                  <div style={{ marginBottom: 12, padding: '8px 12px', borderRadius: 10, background: 'rgba(244,63,94,0.2)', border: '1px solid rgba(244,63,94,0.5)', fontSize: 12 }}>
                    {s.error} <button type="button" onClick={s.clearError} style={{ marginLeft: 8 }}>✕</button>
                  </div>
                )}

                {(tab === 'cosmetics' || tab === 'shop') && (
                  <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 18 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <AbyssPreview3D username={s.user.username} equipped={s.user.equipped || {}} catalog={s.catalog} />
                      <div className="abyss-glass" style={{ padding: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 8 }}>Saved Loadouts</div>
                        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                          <input className="abyss-input" style={{ flex: 1, fontSize: 12 }} placeholder="Loadout name..." value={loadoutName} onChange={(e) => setLoadoutName(e.target.value)} />
                          <button type="button" className="abyss-btn-primary" onClick={() => { if (loadoutName.trim()) { void s.saveLoadout(loadoutName.trim()); setLoadoutName('') } }}>Save</button>
                        </div>
                        {(s.user.loadouts || []).map((ld) => (
                          <div key={ld.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, marginBottom: 4 }}>
                            <span>{ld.name}</span>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <button type="button" className="abyss-btn-ghost" onClick={() => void s.applyLoadout(ld.id)}>Apply</button>
                              <button type="button" className="abyss-btn-ghost" onClick={() => void s.deleteLoadout(ld.id)}>✕</button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div style={{ fontSize: 11, color: '#98a2b8', padding: '0 4px' }}>
                        <b>IN-GAME</b> items sync with <code>AbyssWardrobeMod</code>. <b>PREVIEW</b> items render inside the launcher preview only until companion-mod 3D meshes are added.
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {categories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            className={categoryFilter === cat ? 'abyss-btn-primary' : 'abyss-btn-ghost'}
                            style={{ fontSize: 11, textTransform: 'capitalize' }}
                            onClick={() => setCategoryFilter(cat)}
                          >
                            {cat.replace('_', ' ')}
                          </button>
                        ))}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
                        {s.catalog
                          .filter((c) => categoryFilter === 'all' || c.category === categoryFilter)
                          .filter((c) => tab === 'shop' || ownedSet.has(c.id))
                          .map((item) => {
                            const owned = ownedSet.has(item.id)
                            const equipped = s.user?.equipped?.[item.slot] === item.id
                            const fav = favSet.has(item.id)
                            return (
                              <div key={item.id} className={`abyss-glass abyss-glass-glow abyss-rarity-${item.rarity}`} style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase' }}>{item.rarity}</span>
                                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                    <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 99, background: item.inGameSupported ? 'rgba(16,185,129,0.22)' : 'rgba(148,163,184,0.2)', color: item.inGameSupported ? '#6ee7b7' : '#cbd5e1' }}>
                                      {item.inGameSupported ? 'IN-GAME' : 'PREVIEW'}
                                    </span>
                                    <button type="button" onClick={() => void s.toggleFavorite(item.id)} style={{ background: 'none', border: 'none', color: fav ? '#fbbf24' : '#64748b', cursor: 'pointer', fontSize: 15 }}>
                                      {fav ? '★' : '☆'}
                                    </button>
                                  </div>
                                </div>
                                <div style={{ height: 6, borderRadius: 99, background: `linear-gradient(90deg, ${item.colors.join(', ')})` }} />
                                <div style={{ fontWeight: 800, color: '#fff', fontSize: 14 }}>{item.name}</div>
                                <div style={{ fontSize: 11, color: '#98a2b8', flex: 1 }}>{item.description}</div>
                                {owned ? (
                                  <button
                                    type="button"
                                    className={equipped ? 'abyss-btn-ghost' : 'abyss-btn-primary'}
                                    onClick={() => void s.equipCosmetic(item.slot, equipped ? null : item.id)}
                                  >
                                    {equipped ? 'Unequip' : 'Equip'}
                                  </button>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    <button type="button" className="abyss-btn-primary" onClick={() => void s.buyCosmetic(item.id)}>
                                      Buy • ✦ {item.priceCoins}
                                    </button>
                                    {s.friends.length > 0 && (
                                      <div style={{ display: 'flex', gap: 4 }}>
                                        <select className="abyss-input" style={{ flex: 1, fontSize: 11, padding: '4px 6px' }} value={giftTarget} onChange={(e) => setGiftTarget(e.target.value)}>
                                          <option value="">Gift to friend...</option>
                                          {s.friends.map((f) => <option key={f.id} value={f.id}>{f.username}</option>)}
                                        </select>
                                        <button type="button" className="abyss-btn-ghost" disabled={!giftTarget} onClick={() => giftTarget && void s.giftCosmetic(giftTarget, item.id)}>Gift</button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'friends' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
                    <div className="abyss-glass" style={{ padding: 16 }}>
                      <h3 style={{ marginTop: 0 }}>Add Friend (Username or Abyss ID)</h3>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                        <input className="abyss-input" style={{ flex: 1 }} placeholder="Search username or ABY-XXXX-XXXX..." value={searchQ} onChange={(e) => setSearchQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void runSearch()} />
                        <button type="button" className="abyss-btn-primary" onClick={() => void runSearch()}>Search</button>
                      </div>
                      {searchResults.map((u) => (
                        <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                          <div>
                            <div style={{ fontWeight: 700 }}>{u.username}</div>
                            <div style={{ fontSize: 11, color: '#00e5ff' }}>{u.abyssId}</div>
                          </div>
                          {u.isFriend ? (
                            <span style={{ fontSize: 11, color: '#34d399' }}>Friends</span>
                          ) : u.pendingOut ? (
                            <span style={{ fontSize: 11, color: '#fbbf24' }}>Pending</span>
                          ) : (
                            <button type="button" className="abyss-btn-primary" onClick={() => void s.sendFriendRequest(u.abyssId)}>Add</button>
                          )}
                        </div>
                      ))}

                      <h4 style={{ marginBottom: 6 }}>Incoming Requests ({s.incoming.length})</h4>
                      {s.incoming.map((r) => (
                        <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span>{r.from?.username} <small style={{ color: '#00e5ff' }}>{r.from?.abyssId}</small></span>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="abyss-btn-primary" onClick={() => void s.acceptRequest(r.id)}>Accept</button>
                            <button type="button" className="abyss-btn-ghost" onClick={() => void s.rejectRequest(r.id)}>Reject</button>
                          </div>
                        </div>
                      ))}

                      <h4 style={{ marginBottom: 6 }}>Outgoing Requests ({s.outgoing.length})</h4>
                      {s.outgoing.map((r) => (
                        <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span>{r.to?.username}</span>
                          <button type="button" className="abyss-btn-ghost" onClick={() => void s.cancelRequest(r.id)}>Cancel</button>
                        </div>
                      ))}
                    </div>

                    <div className="abyss-glass" style={{ padding: 16 }}>
                      <h3 style={{ marginTop: 0 }}>Friends ({s.friends.length})</h3>
                      {s.friends.map((f) => (
                        <div key={f.id} style={{ padding: 10, borderRadius: 12, background: 'rgba(255,255,255,0.04)', marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 800 }}>
                              <span style={{ color: f.inGame ? '#00e5ff' : f.online ? '#34d399' : '#64748b' }}>●</span> {f.username}
                            </div>
                            <div style={{ fontSize: 11, color: '#98a2b8' }}>
                              {f.inGame ? `In Game${f.serverIp ? ` • ${f.serverIp}` : ''}` : f.online ? 'Online' : `Offline • ${new Date(f.lastActive).toLocaleTimeString()}`}
                            </div>
                            <div style={{ fontSize: 10, color: '#c084fc' }}>
                              Equipped: {Object.keys(f.equipped || {}).join(', ') || 'Default'}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="abyss-btn-primary" onClick={() => { void s.openChat(f.id); setTab('chat') }}>
                              Chat{f.unreadCount ? ` (${f.unreadCount})` : ''}
                            </button>
                            <button type="button" className="abyss-btn-ghost" onClick={() => void s.removeFriend(f.id)}>Remove</button>
                            <button type="button" className="abyss-btn-ghost" onClick={() => void s.blockUser(f.id)}>Block</button>
                          </div>
                        </div>
                      ))}
                      {s.blocked.length > 0 && (
                        <>
                          <h4>Blocked ({s.blocked.length})</h4>
                          {s.blocked.map((b) => (
                            <div key={b.blockedId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                              <span>{b.user?.username || b.blockedId}</span>
                              <button type="button" className="abyss-btn-ghost" onClick={() => void s.unblockUser(b.blockedId)}>Unblock</button>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'chat' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 14, height: '100%' }}>
                    <div className="abyss-glass" style={{ padding: 10, overflowY: 'auto' }}>
                      {s.friends.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={s.activePeerId === f.id ? 'abyss-btn-primary' : 'abyss-btn-ghost'}
                          style={{ width: '100%', textAlign: 'left', marginBottom: 6 }}
                          onClick={() => void s.openChat(f.id)}
                        >
                          {f.username} {f.unreadCount ? `(${f.unreadCount})` : ''}
                        </button>
                      ))}
                    </div>
                    <div className="abyss-glass" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {s.activePeerId ? (s.messagesByPeer[s.activePeerId] || []).map((m) => {
                          const mine = m.fromId === s.user?.id
                          return (
                            <div key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '72%', padding: '8px 12px', borderRadius: 12, background: mine ? 'linear-gradient(135deg, rgba(168,85,247,0.45), rgba(0,229,255,0.35))' : 'rgba(255,255,255,0.08)' }}>
                              <div style={{ fontSize: 13 }}>{m.body}</div>
                              <div style={{ fontSize: 9, color: '#cbd5e1', textAlign: 'right', marginTop: 2 }}>
                                {new Date(m.createdAt).toLocaleTimeString()} {mine ? (m.readAt ? '✓✓' : '✓') : ''}
                              </div>
                            </div>
                          )
                        }) : <div style={{ color: '#98a2b8', fontSize: 13 }}>Select a friend to start chatting in real time.</div>}
                      </div>
                      {s.activePeerId && (
                        <>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {EMOJIS.map((em) => (
                              <button key={em} type="button" className="abyss-btn-ghost" style={{ padding: '4px 8px', fontSize: 12 }} onClick={() => setChatInput((v) => `${v}${em}`)}>
                                {em}
                              </button>
                            ))}
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <input
                              className="abyss-input"
                              style={{ flex: 1 }}
                              placeholder="Type a message..."
                              value={chatInput}
                              onChange={(e) => setChatInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && chatInput.trim() && s.activePeerId) {
                                  void s.sendMessage(s.activePeerId, chatInput)
                                  setChatInput('')
                                }
                              }}
                            />
                            <button type="button" className="abyss-btn-primary" onClick={() => { if (chatInput.trim() && s.activePeerId) { void s.sendMessage(s.activePeerId, chatInput); setChatInput('') } }}>
                              Send
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'notifications' && (
                  <div className="abyss-glass" style={{ padding: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <h3 style={{ margin: 0 }}>Notifications</h3>
                      <button type="button" className="abyss-btn-ghost" onClick={() => void s.markAllNotificationsRead()}>Mark all read</button>
                    </div>
                    {s.notifications.map((n) => (
                      <div key={n.id} style={{ padding: 10, borderBottom: '1px solid rgba(255,255,255,0.06)', opacity: n.read ? 0.65 : 1 }}>
                        <div style={{ fontWeight: 800, color: '#00e5ff' }}>{n.title}</div>
                        <div style={{ fontSize: 12 }}>{n.body}</div>
                      </div>
                    ))}
                  </div>
                )}

                {tab === 'account' && (
                  <div className="abyss-glass" style={{ padding: 20, maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <h3 style={{ margin: 0 }}>Account & Privacy Settings</h3>
                    <div style={{ fontSize: 13 }}>Username: <b>{s.user.username}</b></div>
                    <div style={{ fontSize: 13 }}>Abyss ID: <b style={{ color: '#00e5ff' }}>{s.user.abyssId}</b></div>
                    <div style={{ fontSize: 13 }}>Balance: <b style={{ color: '#fbbf24' }}>✦ {s.user.coins ?? 0} ABYSS COINS</b></div>
                    {([
                      ['showOnline', 'Show Online Status'],
                      ['showServer', 'Show Server IP When In-Game'],
                      ['allowFriendRequests', 'Allow Friend Requests'],
                      ['allowDms', 'Allow Direct Messages'],
                      ['allowGifts', 'Allow Cosmetic Gifts'],
                    ] as const).map(([key, label]) => (
                      <label key={key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                        <span>{label}</span>
                        <input
                          type="checkbox"
                          checked={s.user?.privacy?.[key] ?? true}
                          onChange={(e) => void s.updatePrivacy({ [key]: e.target.checked })}
                        />
                      </label>
                    ))}
                    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button type="button" className="abyss-btn-ghost" onClick={() => void s.setPresence('in_game', 'play.hypixel.net', '1.21.11')}>Test In-Game Presence</button>
                      <button type="button" className="abyss-btn-ghost" style={{ color: '#fb7185' }} onClick={() => void s.logout()}>Sign Out</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
