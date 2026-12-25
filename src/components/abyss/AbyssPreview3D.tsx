// Interactive Minecraft Character Preview with ALL Abyss Cosmetics layers
// Supports mouse drag rotation, wheel zoom, keyboard arrows + 'R' reset, and
// safe lightweight 2D Canvas rendering fallback that works even without WebGL!

import { useEffect, useRef, useState } from 'react'
import type { AbyssCosmeticItem } from '../../lib/abyssClient'

interface Props {
  username: string
  equipped: Record<string, string>
  catalog: AbyssCosmeticItem[]
}

export function AbyssPreview3D({ username, equipped, catalog }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [yaw, setYaw] = useState(0.35)
  const [zoom, setZoom] = useState(1)
  const dragging = useRef(false)
  const lastX = useRef(0)

  const bySlot = (slot: string) => catalog.find((c) => c.id === equipped[slot])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    const start = performance.now()

    const draw = (now: number) => {
      const t = (now - start) / 1000
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      // Cosmic pedestal background
      const bg = ctx.createRadialGradient(w / 2, h * 0.45, 20, w / 2, h * 0.5, h * 0.7)
      bg.addColorStop(0, 'rgba(168, 85, 247, 0.24)')
      bg.addColorStop(0.55, 'rgba(0, 229, 255, 0.08)')
      bg.addColorStop(1, 'rgba(5, 5, 10, 0.96)')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)

      const cx = w / 2
      const cy = h * 0.56
      const s = zoom * 1.05
      const cosY = Math.cos(yaw)
      const sinY = Math.sin(yaw)

      const aura = bySlot('aura')
      const particles = bySlot('particles')
      const trail = bySlot('trail')
      const cape = bySlot('cape')
      const wings = bySlot('wings')
      const hat = bySlot('head')
      const mask = bySlot('face')
      const shoulderPet = bySlot('shoulder_pet')
      const floatingPet = bySlot('floating_pet')
      const emote = bySlot('emote')
      const nameTag = bySlot('name_tag')

      const bob = Math.sin(t * 2.4) * 4 * s
      const backflipAngle = emote?.id === 'emote_void_backflip' ? Math.sin(t * 1.8) * 0.35 : 0

      // Holographic pedestal ring + Footstep trail
      ctx.save()
      ctx.translate(cx, cy + 96 * s)
      ctx.scale(1, 0.32)
      ctx.strokeStyle = trail ? trail.colors[0] : '#00E5FF'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(0, 0, 74 * s, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = '#A855F7'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(0, 0, 56 * s + Math.sin(t * 3) * 3, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      // Aura rotating rings
      if (aura) {
        ctx.save()
        ctx.translate(cx, cy + bob)
        ctx.strokeStyle = aura.colors[0]
        ctx.lineWidth = 2.5
        ctx.globalAlpha = 0.72
        for (let i = 0; i < 2; i++) {
          ctx.beginPath()
          ctx.ellipse(0, i * 24 * s, (64 + i * 10) * s, 18 * s, t * (i ? -0.9 : 0.7), 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.restore()
      }

      // Particles
      if (particles) {
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + t * 0.9
          const py = ((t * 42 + i * 19) % 190) - 95
          const px = Math.cos(ang) * (54 + (i % 3) * 14) * s
          ctx.fillStyle = particles.colors[i % particles.colors.length]
          ctx.globalAlpha = 0.85 - Math.abs(py) / 140
          ctx.fillRect(cx + px, cy - py * s + bob, 4 * s, 4 * s)
        }
        ctx.globalAlpha = 1
      }

      ctx.save()
      ctx.translate(cx, cy + bob)
      ctx.rotate(backflipAngle)

      // Wings behind torso
      if (wings) {
        const flap = Math.sin(t * 4.2) * 0.25
        for (const side of [-1, 1]) {
          ctx.save()
          ctx.translate(side * 22 * s * Math.abs(cosY || 0.25), -26 * s)
          ctx.rotate(side * (0.28 + flap))
          const wg = ctx.createLinearGradient(0, 0, side * 78 * s, -48 * s)
          wg.addColorStop(0, wings.colors[0])
          wg.addColorStop(0.55, wings.colors[1])
          wg.addColorStop(1, wings.colors[2])
          ctx.fillStyle = wg
          ctx.strokeStyle = wings.colors[2]
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(side * 74 * s, -46 * s)
          ctx.lineTo(side * 88 * s, -6 * s)
          ctx.lineTo(side * 58 * s, 26 * s)
          ctx.lineTo(0, 22 * s)
          ctx.closePath()
          ctx.fill()
          ctx.stroke()
          ctx.restore()
        }
      }

      // Animated Cape
      if (cape) {
        const sway = Math.sin(t * 3.1) * 8 * s
        const cg = ctx.createLinearGradient(0, -34 * s, 0, 56 * s)
        cg.addColorStop(0, cape.colors[0])
        cg.addColorStop(0.55, cape.colors[1])
        cg.addColorStop(1, cape.colors[2])
        ctx.fillStyle = cg
        ctx.strokeStyle = cape.colors[2]
        ctx.lineWidth = 1.5
        const capeOffsetX = -sinY * 18 * s
        ctx.beginPath()
        ctx.moveTo(-22 * s + capeOffsetX, -32 * s)
        ctx.lineTo(22 * s + capeOffsetX, -32 * s)
        ctx.lineTo(28 * s + capeOffsetX + sway, 58 * s)
        ctx.lineTo(-28 * s + capeOffsetX + sway, 58 * s)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }

      const bodyW = Math.max(24, Math.abs(cosY) * 44) * s
      // Legs
      ctx.fillStyle = '#1f2937'
      ctx.fillRect(-bodyW / 2, 26 * s, bodyW / 2 - 1, 56 * s)
      ctx.fillRect(1, 26 * s, bodyW / 2 - 1, 56 * s)
      // Torso
      const tg = ctx.createLinearGradient(-bodyW / 2, -30 * s, bodyW / 2, 26 * s)
      tg.addColorStop(0, '#312e81')
      tg.addColorStop(1, '#0f172a')
      ctx.fillStyle = tg
      ctx.fillRect(-bodyW / 2, -30 * s, bodyW, 56 * s)
      ctx.strokeStyle = '#00E5FF'
      ctx.lineWidth = 1.5
      ctx.strokeRect(-bodyW / 2, -30 * s, bodyW, 56 * s)

      // Arms (Wave emote animation!)
      const wave = emote?.id === 'emote_cosmic_wave' ? Math.sin(t * 7) * 0.4 - 2.3 : 0
      ctx.fillStyle = '#d6a485'
      ctx.fillRect(-bodyW / 2 - 14 * s, -28 * s, 13 * s, 50 * s)
      ctx.save()
      ctx.translate(bodyW / 2 + 7 * s, -24 * s)
      ctx.rotate(wave)
      ctx.fillRect(-6 * s, -4 * s, 13 * s, 50 * s)
      ctx.restore()

      // Head
      const headS = 44 * s
      ctx.fillStyle = '#e0b090'
      ctx.fillRect(-headS / 2, -76 * s, headS, headS)
      ctx.fillStyle = '#1e1b4b'
      ctx.fillRect(-headS / 2, -76 * s, headS, 14 * s)
      // Eyes
      if (cosY > -0.25) {
        const eyeShift = sinY * 8 * s
        ctx.fillStyle = '#00E5FF'
        ctx.fillRect(-11 * s + eyeShift, -54 * s, 7 * s, 6 * s)
        ctx.fillRect(4 * s + eyeShift, -54 * s, 7 * s, 6 * s)
      }

      // Mask
      if (mask) {
        ctx.fillStyle = mask.colors[0]
        ctx.globalAlpha = 0.9
        ctx.fillRect(-headS / 2 - 2, -62 * s, headS + 4, 24 * s)
        ctx.fillStyle = mask.colors[1]
        ctx.fillRect(-12 * s, -54 * s, 8 * s, 5 * s)
        ctx.fillRect(4 * s, -54 * s, 8 * s, 5 * s)
        ctx.globalAlpha = 1
      }

      // Hat / Crown
      if (hat) {
        ctx.fillStyle = hat.colors[2] || hat.colors[0]
        ctx.strokeStyle = hat.colors[0]
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(-22 * s, -78 * s)
        ctx.lineTo(-16 * s, -96 * s)
        ctx.lineTo(-6 * s, -84 * s)
        ctx.lineTo(0, -100 * s)
        ctx.lineTo(6 * s, -84 * s)
        ctx.lineTo(16 * s, -96 * s)
        ctx.lineTo(22 * s, -78 * s)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }

      // Shoulder Pet
      if (shoulderPet) {
        ctx.fillStyle = shoulderPet.colors[1]
        ctx.fillRect(-bodyW / 2 - 18 * s, -48 * s + Math.sin(t * 5) * 3, 18 * s, 16 * s)
        ctx.fillStyle = '#00E5FF'
        ctx.fillRect(-bodyW / 2 - 14 * s, -44 * s + Math.sin(t * 5) * 3, 4 * s, 4 * s)
      }

      // Floating Pet
      if (floatingPet) {
        const fx = 68 * s + Math.cos(t * 2) * 8 * s
        const fy = -58 * s + Math.sin(t * 3) * 10 * s
        ctx.fillStyle = floatingPet.colors[0]
        ctx.beginPath()
        ctx.arc(fx, fy, 11 * s, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = floatingPet.colors[1]
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(fx, fy, 16 * s, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Name Tag
      const label = username || 'AbyssPlayer'
      ctx.font = `700 ${Math.round(13 * s)}px system-ui, sans-serif`
      const tw = ctx.measureText(label).width + 18
      ctx.fillStyle = 'rgba(5, 5, 14, 0.78)'
      ctx.fillRect(-tw / 2, -124 * s, tw, 22 * s)
      if (nameTag) {
        const ng = ctx.createLinearGradient(-tw / 2, 0, tw / 2, 0)
        ng.addColorStop(0, nameTag.colors[0])
        ng.addColorStop(1, nameTag.colors[1])
        ctx.fillStyle = ng
      } else {
        ctx.fillStyle = '#ecfeff'
      }
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, 0, -113 * s)

      ctx.restore()
      raf = requestAnimationFrame(draw)
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [yaw, zoom, username, equipped, catalog])

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') setYaw((y) => y - 0.18)
        else if (e.key === 'ArrowRight') setYaw((y) => y + 0.18)
        else if (e.key.toLowerCase() === 'r') { setYaw(0.35); setZoom(1) }
      }}
      onWheel={(e) => setZoom((z) => Math.max(0.7, Math.min(1.45, z - e.deltaY * 0.001)))}
      onPointerDown={(e) => { dragging.current = true; lastX.current = e.clientX }}
      onPointerMove={(e) => {
        if (!dragging.current) return
        setYaw((y) => y + (e.clientX - lastX.current) * 0.012)
        lastX.current = e.clientX
      }}
      onPointerUp={() => { dragging.current = false }}
      onPointerLeave={() => { dragging.current = false }}
      className="abyss-glass"
      style={{ position: 'relative', overflow: 'hidden', cursor: 'grab', outline: 'none' }}
    >
      <canvas ref={canvasRef} width={340} height={360} style={{ width: '100%', height: 340, display: 'block' }} />
      <div style={{ position: 'absolute', bottom: 8, left: 10, right: 10, display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#98a2b8' }}>
        <span>Drag / ← → to rotate • Scroll zoom • R reset</span>
        <span>Safe Canvas Fallback</span>
      </div>
    </div>
  )
}
