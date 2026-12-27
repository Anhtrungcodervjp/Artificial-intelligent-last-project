import * as THREE from 'three'

const textureCache = new Map<string, THREE.CanvasTexture>()

function createDeterministicRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

export function createAsphaltTexture(nightMode: boolean): THREE.CanvasTexture {
  const key = `asphalt-${nightMode ? 'night' : 'day'}`
  const cached = textureCache.get(key)
  if (cached) return cached

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  if (ctx) {
    ctx.fillStyle = nightMode ? '#141B29' : '#2D3748'
    ctx.fillRect(0, 0, size, size)

    const rng = createDeterministicRng(nightMode ? 104729 : 514229)
    for (let i = 0; i < 6500; i++) {
      const x = Math.floor(rng() * size)
      const y = Math.floor(rng() * size)
      const tone = rng()
      if (tone > 0.65) {
        ctx.fillStyle = nightMode ? 'rgba(148, 163, 184, 0.08)' : 'rgba(203, 213, 225, 0.11)'
      } else if (tone < 0.3) {
        ctx.fillStyle = nightMode ? 'rgba(2, 6, 23, 0.28)' : 'rgba(15, 23, 42, 0.18)'
      } else {
        ctx.fillStyle = nightMode ? 'rgba(51, 65, 85, 0.14)' : 'rgba(71, 85, 105, 0.16)'
      }
      ctx.fillRect(x, y, 2, 2)
    }

    ctx.fillStyle = nightMode ? 'rgba(2, 6, 23, 0.12)' : 'rgba(15, 23, 42, 0.07)'
    ctx.fillRect(46, 0, 28, size)
    ctx.fillRect(size - 74, 0, 28, size)
  }

  const tex = finalizeTexture(canvas, 1, 1)
  textureCache.set(key, tex)
  return tex
}

export function createGrassTexture(nightMode: boolean): THREE.CanvasTexture {
  const key = `grass-${nightMode ? 'night' : 'day'}`
  const cached = textureCache.get(key)
  if (cached) return cached

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  if (ctx) {
    ctx.fillStyle = nightMode ? '#10261C' : '#65A357'
    ctx.fillRect(0, 0, size, size)

    const stripeWidth = 32
    for (let x = 0; x < size; x += stripeWidth * 2) {
      ctx.fillStyle = nightMode ? 'rgba(20, 48, 35, 0.35)' : 'rgba(122, 184, 104, 0.24)'
      ctx.fillRect(x, 0, stripeWidth, size)
    }

    const rng = createDeterministicRng(nightMode ? 22193 : 88411)
    for (let i = 0; i < 5500; i++) {
      const x = Math.floor(rng() * size)
      const y = Math.floor(rng() * size)
      const bladeH = 2 + Math.floor(rng() * 3)
      ctx.fillStyle =
        rng() > 0.5
          ? nightMode
            ? 'rgba(34, 84, 61, 0.28)'
            : 'rgba(148, 206, 126, 0.25)'
          : nightMode
            ? 'rgba(6, 20, 14, 0.3)'
            : 'rgba(72, 128, 60, 0.22)'
      ctx.fillRect(x, y, 1, bladeH)
    }
  }

  const tex = finalizeTexture(canvas, 10, 7)
  textureCache.set(key, tex)
  return tex
}

export function createSidewalkTexture(nightMode: boolean): THREE.CanvasTexture {
  const key = `sidewalk-${nightMode ? 'night' : 'day'}`
  const cached = textureCache.get(key)
  if (cached) return cached

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  if (ctx) {
    ctx.fillStyle = nightMode ? '#222D3D' : '#DCE3EC'
    ctx.fillRect(0, 0, size, size)

    const rng = createDeterministicRng(nightMode ? 33071 : 99123)
    for (let i = 0; i < 3200; i++) {
      const x = Math.floor(rng() * size)
      const y = Math.floor(rng() * size)
      ctx.fillStyle =
        rng() > 0.5
          ? nightMode
            ? 'rgba(148, 163, 184, 0.06)'
            : 'rgba(255, 255, 255, 0.18)'
          : nightMode
            ? 'rgba(15, 23, 42, 0.18)'
            : 'rgba(148, 163, 184, 0.14)'
      ctx.fillRect(x, y, 2, 2)
    }

    ctx.strokeStyle = nightMode ? 'rgba(15, 23, 42, 0.55)' : 'rgba(148, 163, 184, 0.45)'
    ctx.lineWidth = 2
    const step = 64
    for (let g = 0; g <= size; g += step) {
      ctx.beginPath()
      ctx.moveTo(g, 0)
      ctx.lineTo(g, size)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(0, g)
      ctx.lineTo(size, g)
      ctx.stroke()
    }
  }

  const tex = finalizeTexture(canvas, 1, 1)
  textureCache.set(key, tex)
  return tex
}

export function createCourtyardStoneTexture(nightMode: boolean): THREE.CanvasTexture {
  const key = `courtyard-${nightMode ? 'night' : 'day'}`
  const cached = textureCache.get(key)
  if (cached) return cached

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  if (ctx) {
    ctx.fillStyle = nightMode ? '#1F2A3A' : '#E5DFD3'
    ctx.fillRect(0, 0, size, size)

    const rng = createDeterministicRng(nightMode ? 41927 : 77319)
    const rows = 4
    const cols = 4
    const tileH = size / rows
    const tileW = size / cols

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 1 ? tileW * 0.5 : 0
      for (let c = -1; c <= cols; c++) {
        const tx = c * tileW + offset
        const ty = r * tileH
        const delta = Math.floor((rng() - 0.5) * 16)
        if (nightMode) {
          ctx.fillStyle = `rgb(${31 + delta}, ${42 + delta}, ${58 + delta})`
        } else {
          ctx.fillStyle = `rgb(${229 + delta}, ${223 + delta}, ${211 + delta})`
        }
        ctx.fillRect(tx + 2, ty + 2, tileW - 4, tileH - 4)
      }
    }

    for (let i = 0; i < 2500; i++) {
      const x = Math.floor(rng() * size)
      const y = Math.floor(rng() * size)
      ctx.fillStyle = nightMode ? 'rgba(148, 163, 184, 0.05)' : 'rgba(120, 113, 108, 0.08)'
      ctx.fillRect(x, y, 2, 2)
    }
  }

  const tex = finalizeTexture(canvas, 2, 2)
  textureCache.set(key, tex)
  return tex
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const key = 'glow-sprite'
  const cached = textureCache.get(key)
  if (cached) return cached

  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  if (ctx) {
    const half = size / 2
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.35)')
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  textureCache.set(key, tex)
  return tex
}

export function createTrailFadeTexture(): THREE.CanvasTexture {
  const key = 'trail-fade'
  const cached = textureCache.get(key)
  if (cached) return cached

  const width = 128
  const height = 16
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, width, 0)
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)')
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.38)')
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.92)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, height)

    const vGrad = ctx.createLinearGradient(0, 0, 0, height)
    vGrad.addColorStop(0, 'rgba(255, 255, 255, 0.15)')
    vGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)')
    vGrad.addColorStop(1, 'rgba(255, 255, 255, 0.15)')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = vGrad
    ctx.fillRect(0, 0, width, height)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  textureCache.set(key, tex)
  return tex
}

export function createWindowEmissiveMap(sourceTexture: THREE.Texture | null): THREE.CanvasTexture | null {
  if (!sourceTexture || !sourceTexture.image) return null
  const key = `win-emissive-${sourceTexture.uuid}`
  const cached = textureCache.get(key)
  if (cached) return cached

  const img = sourceTexture.image as { width?: number; height?: number }
  const w = img.width || 0
  const h = img.height || 0
  if (w === 0 || h === 0) return null

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.drawImage(sourceTexture.image as CanvasImageSource, 0, 0, w, h)
  const imgData = ctx.getImageData(0, 0, w, h)
  const data = imgData.data
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const a = data[i + 3]
    const isWindowGlass = a > 128 && b > r + 35 && g > r + 18 && b > g + 15
    if (isWindowGlass) {
      data[i] = 255
      data[i + 1] = 255
      data[i + 2] = 255
      data[i + 3] = 255
    } else {
      data[i] = 0
      data[i + 1] = 0
      data[i + 2] = 0
      data[i + 3] = 255
    }
  }
  ctx.putImageData(imgData, 0, 0)

  const tex = new THREE.CanvasTexture(canvas)
  tex.flipY = sourceTexture.flipY
  tex.wrapS = sourceTexture.wrapS
  tex.wrapT = sourceTexture.wrapT
  tex.repeat.copy(sourceTexture.repeat)
  tex.offset.copy(sourceTexture.offset)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  textureCache.set(key, tex)
  return tex
}

export function prewarmCampusTextures(): void {
  createAsphaltTexture(false)
  createAsphaltTexture(true)
  createGrassTexture(false)
  createGrassTexture(true)
  createSidewalkTexture(false)
  createSidewalkTexture(true)
  createCourtyardStoneTexture(false)
  createCourtyardStoneTexture(true)
  createGlowSpriteTexture()
  createTrailFadeTexture()
}
