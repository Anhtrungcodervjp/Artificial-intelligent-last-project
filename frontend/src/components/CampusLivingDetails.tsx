import React, { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { CellType, RobotState } from '../types/campus'
import { createGlowSpriteTexture } from './ProceduralTextures'
import { NormalizedGlbModel } from './NormalizedGlbModel'

export const CelestialSunMoon: React.FC<{
  timeOfDay: number
  isRain: boolean
}> = ({ timeOfDay, isRain }) => {
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])

  if (isRain) return null

  const clamped = Math.max(6, Math.min(23, timeOfDay))
  const isDaySun = clamped < 18.6
  const isNightMoon = clamped >= 18.3

  const sunT = Math.max(0, Math.min(1, (clamped - 6) / 12.5))
  const sunAz = -0.22 - sunT * (Math.PI * 0.82)
  const sunR = 26.5
  const sunX = 11.5 + Math.cos(sunAz) * sunR
  const sunY = 3.6 + Math.sin(sunT * Math.PI) * 8.4
  const sunZ = 7.2 + Math.sin(sunAz) * sunR
  const sunCoreColor =
    clamped < 7.6 ? '#FDBA74' : clamped >= 16.4 ? '#FB923C' : '#FEF08A'
  const sunHaloColor =
    clamped < 7.6 ? '#FB923C' : clamped >= 16.4 ? '#F97316' : '#FDE047'

  const moonT = Math.max(0, Math.min(1, (clamped - 18.3) / 4.7))
  const moonAz = -0.45 - moonT * 1.45
  const moonR = 26.0
  const moonX = 11.5 + Math.cos(moonAz) * moonR
  const moonY = 4.6 + Math.sin(moonT * Math.PI * 0.75) * 6.4
  const moonZ = 7.2 + Math.sin(moonAz) * moonR

  return (
    <group>
      {isDaySun && (
        <group position={[sunX, sunY, sunZ]}>
          <mesh>
            <sphereGeometry args={[1.15, 24, 24]} />
            <meshBasicMaterial color={sunCoreColor} fog={false} />
          </mesh>
          <sprite scale={[4.8, 4.8, 1]}>
            <spriteMaterial
              map={glowTex}
              color={sunCoreColor}
              transparent
              opacity={0.78}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              fog={false}
            />
          </sprite>
          <sprite scale={[9.5, 9.5, 1]}>
            <spriteMaterial
              map={glowTex}
              color={sunHaloColor}
              transparent
              opacity={0.42}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              fog={false}
            />
          </sprite>
        </group>
      )}
      {isNightMoon && (
        <group position={[moonX, moonY, moonZ]}>
          <mesh>
            <sphereGeometry args={[0.92, 24, 24]} />
            <meshBasicMaterial color="#E0F2FE" fog={false} />
          </mesh>
          <sprite scale={[6.4, 6.4, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#93C5FD"
              transparent
              opacity={0.42}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              fog={false}
            />
          </sprite>
        </group>
      )}
    </group>
  )
}

export const UniversityMainGate: React.FC<{ lightsOn: boolean }> = ({ lightsOn }) => {
  const signTex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 96
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#0F172A'
      ctx.fillRect(0, 0, 512, 96)
      ctx.strokeStyle = '#38BDF8'
      ctx.lineWidth = 4
      ctx.strokeRect(4, 4, 504, 88)
      ctx.fillStyle = '#38BDF8'
      ctx.font = 'bold 28px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('SMART CAMPUS - HCMUTE', 256, 48)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }, [])

  useEffect(() => {
    return () => {
      signTex.dispose()
    }
  }, [signTex])

  return (
    <group position={[14, 0, 9.0]}>
      {[-0.72, 0.72].map((px, idx) => (
        <group key={`gate-pillar-${idx}`} position={[px, 0, 0]}>
          <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.26, 0.24, 0.28]} />
            <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.96, 0]} castShadow>
            <boxGeometry args={[0.18, 1.56, 0.2]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.96, 0.105]}>
            <boxGeometry args={[0.035, 1.38, 0.015]} />
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#38BDF8"
              emissiveIntensity={lightsOn ? 1.5 : 0.45}
            />
          </mesh>
        </group>
      ))}

      <mesh position={[0, 1.78, 0]} castShadow>
        <boxGeometry args={[1.88, 0.22, 0.34]} />
        <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.55} />
      </mesh>
      <mesh position={[0, 1.92, 0]} castShadow>
        <boxGeometry args={[2.02, 0.07, 0.42]} />
        <meshStandardMaterial color="#0A84FF" roughness={0.28} metalness={0.42} />
      </mesh>

      <mesh position={[0, 1.78, 0.175]}>
        <planeGeometry args={[1.56, 0.19]} />
        <meshStandardMaterial
          map={signTex}
          emissiveMap={signTex}
          emissive="#FFFFFF"
          emissiveIntensity={lightsOn ? 1.25 : 0.65}
        />
      </mesh>
      <mesh position={[0, 1.78, -0.175]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.56, 0.19]} />
        <meshStandardMaterial
          map={signTex}
          emissiveMap={signTex}
          emissive="#FFFFFF"
          emissiveIntensity={lightsOn ? 1.25 : 0.65}
        />
      </mesh>
    </group>
  )
}

export const CampusFireflies: React.FC<{ active: boolean }> = ({ active }) => {
  const geomRef = useRef<THREE.BufferGeometry>(null)
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])
  const count = 42

  const seeds = useMemo(() => {
    const centers: [number, number][] = [
      [15.5, 6.5],
      [2.6, 11.6],
      [6.5, 6.5]
    ]
    return Array.from({ length: count }, (_, i) => {
      const c = centers[i % centers.length]
      return {
        cx: c[0],
        cz: c[1],
        rx: 0.55 + (i % 5) * 0.24,
        rz: 0.55 + ((i * 3) % 5) * 0.24,
        speed: 0.45 + (i % 7) * 0.08,
        phase: i * 1.13,
        baseY: 0.26 + (i % 4) * 0.16
      }
    })
  }, [])

  const positions = useMemo(() => new Float32Array(count * 3), [])

  useFrame(({ clock }) => {
    if (!active || !geomRef.current) return
    const t = clock.getElapsedTime()
    const attr = geomRef.current.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < count; i++) {
      const s = seeds[i]
      arr[i * 3] = s.cx + Math.cos(t * s.speed + s.phase) * s.rx
      arr[i * 3 + 1] = s.baseY + Math.sin(t * s.speed * 1.7 + s.phase) * 0.14
      arr[i * 3 + 2] = s.cz + Math.sin(t * s.speed * 0.9 + s.phase) * s.rz
    }
    attr.needsUpdate = true
  })

  if (!active) return null

  return (
    <points>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={glowTex}
        color="#FDE047"
        size={0.18}
        transparent
        opacity={0.85}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  )
}

export const ParkBench: React.FC<{ pos: [number, number, number]; rotY?: number }> = ({
  pos,
  rotY = 0
}) => {
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.035, 0.16]} />
        <meshStandardMaterial color="#B45309" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.2, -0.068]} rotation={[-0.18, 0, 0]} castShadow>
        <boxGeometry args={[0.38, 0.14, 0.025]} />
        <meshStandardMaterial color="#92400E" roughness={0.75} />
      </mesh>
      {[-0.15, 0.15].map((lx, idx) => (
        <mesh key={`leg-${idx}`} position={[lx, 0.05, 0]} castShadow>
          <boxGeometry args={[0.035, 0.1, 0.15]} />
          <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.65} />
        </mesh>
      ))}
    </group>
  )
}

const KOI_SPECS: {
  bodyColor: string
  spotColor: string
  rx: number
  rz: number
  speed: number
  phase: number
  size: number
}[] = [
  { bodyColor: '#F97316', spotColor: '#FFFFFF', rx: 0.42, rz: 0.28, speed: 0.55, phase: 0.2, size: 1.1 },
  { bodyColor: '#EF4444', spotColor: '#FEF08A', rx: 0.58, rz: 0.36, speed: -0.44, phase: 1.7, size: 1.02 },
  { bodyColor: '#FACC15', spotColor: '#0F172A', rx: 0.34, rz: 0.46, speed: 0.62, phase: 3.1, size: 0.96 },
  { bodyColor: '#FB923C', spotColor: '#0F172A', rx: 0.66, rz: 0.24, speed: -0.38, phase: 4.4, size: 1.08 },
  { bodyColor: '#F8FAFC', spotColor: '#EF4444', rx: 0.48, rz: 0.42, speed: 0.48, phase: 5.3, size: 1.0 },
  { bodyColor: '#EA580C', spotColor: '#FEF3C7', rx: 0.54, rz: 0.32, speed: -0.52, phase: 2.5, size: 1.05 }
]

const DUCK_SPECS: {
  rx: number
  rz: number
  speed: number
  phase: number
}[] = [
  { rx: 0.66, rz: 0.44, speed: 0.24, phase: 0.6 },
  { rx: 0.52, rz: 0.54, speed: -0.2, phase: 3.7 }
]

const POND_RIPPLE_OFFSETS: [number, number][] = [
  [-0.36, 0.22],
  [0.42, -0.18],
  [0.08, 0.34]
]

export const ScenicCampusPond: React.FC<{ nightMode: boolean }> = ({ nightMode }) => {
  const waterRef = useRef<THREE.Mesh>(null)
  const koiRefs = useRef<(THREE.Group | null)[]>([])
  const koiTailRefs = useRef<(THREE.Mesh | null)[]>([])
  const duckRefs = useRef<(THREE.Group | null)[]>([])
  const rippleRefs = useRef<(THREE.Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (waterRef.current) {
      const mat = waterRef.current.material as THREE.MeshStandardMaterial
      mat.emissiveIntensity = (nightMode ? 0.36 : 0.12) + Math.sin(t * 1.6) * 0.04
    }
    for (let i = 0; i < KOI_SPECS.length; i++) {
      const fish = koiRefs.current[i]
      if (!fish) continue
      const k = KOI_SPECS[i]
      const ang = t * k.speed + k.phase
      const x = Math.cos(ang) * k.rx
      const z = Math.sin(ang) * k.rz
      const dx = -Math.sin(ang) * k.rx * k.speed
      const dz = Math.cos(ang) * k.rz * k.speed
      fish.position.set(x, 0.082, z)
      fish.rotation.y = Math.atan2(dx, dz)
      const tail = koiTailRefs.current[i]
      if (tail) {
        tail.rotation.y = Math.sin(t * 8.5 + i * 1.4) * 0.38
      }
    }
    for (let i = 0; i < DUCK_SPECS.length; i++) {
      const duck = duckRefs.current[i]
      if (!duck) continue
      const d = DUCK_SPECS[i]
      const ang = t * d.speed + d.phase
      const x = Math.cos(ang) * d.rx
      const z = Math.sin(ang) * d.rz
      const dx = -Math.sin(ang) * d.rx * d.speed
      const dz = Math.cos(ang) * d.rz * d.speed
      duck.position.set(x, 0.096 + Math.sin(t * 2.4 + d.phase) * 0.006, z)
      duck.rotation.y = Math.atan2(dx, dz)
      duck.rotation.z = Math.sin(t * 2.0 + d.phase) * 0.05
    }
    for (let i = 0; i < POND_RIPPLE_OFFSETS.length; i++) {
      const rip = rippleRefs.current[i]
      if (!rip) continue
      const phase = (t * 0.42 + i / POND_RIPPLE_OFFSETS.length) % 1
      const s = 0.25 + phase * 1.0
      rip.scale.set(s, s, 1)
      const mat = rip.material as THREE.MeshBasicMaterial
      mat.opacity = (1 - phase) * (nightMode ? 0.55 : 0.42)
    }
  })

  const lilyPositions: [number, number][] = [
    [-0.55, 0.25],
    [-0.38, -0.28],
    [0.52, -0.22],
    [0.45, 0.34]
  ]

  return (
    <group position={[2.6, 0.01, 11.6]}>
      <mesh position={[0, 0.04, 0]} scale={[1.25, 1, 0.92]} receiveShadow>
        <cylinderGeometry args={[1.18, 1.24, 0.08, 28]} />
        <meshStandardMaterial color={nightMode ? '#334155' : '#CBD5E1'} roughness={0.85} />
      </mesh>

      <mesh position={[0, 0.048, 0]} scale={[1.2, 1, 0.88]}>
        <cylinderGeometry args={[1.02, 1.02, 0.03, 28]} />
        <meshStandardMaterial color={nightMode ? '#042F2E' : '#0F766E'} roughness={0.9} />
      </mesh>

      <mesh ref={waterRef} position={[0, 0.072, 0]} scale={[1.22, 1, 0.89]} receiveShadow>
        <cylinderGeometry args={[1.04, 1.04, 0.036, 28]} />
        <meshStandardMaterial
          color={nightMode ? '#0C4A6E' : '#0284C7'}
          emissive={nightMode ? '#0EA5E9' : '#38BDF8'}
          emissiveIntensity={nightMode ? 0.36 : 0.12}
          roughness={0.06}
          metalness={0.42}
          transparent
          opacity={0.44}
          depthWrite={false}
        />
      </mesh>

      {KOI_SPECS.map((k, idx) => (
        <group
          key={`koi-${idx}`}
          scale={[k.size, k.size, k.size]}
          ref={(el) => {
            koiRefs.current[idx] = el
          }}
        >
          <mesh scale={[0.58, 0.46, 1.45]}>
            <sphereGeometry args={[0.056, 12, 10]} />
            <meshStandardMaterial color={k.bodyColor} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.022, 0.012]} scale={[0.55, 0.36, 1.15]}>
            <sphereGeometry args={[0.03, 8, 6]} />
            <meshStandardMaterial color={k.spotColor} roughness={0.35} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={`fin-${side}`}
              position={[side * 0.036, -0.004, 0.016]}
              rotation={[0, side * 0.45, -side * 0.2]}
            >
              <boxGeometry args={[0.036, 0.006, 0.022]} />
              <meshStandardMaterial color={k.spotColor} roughness={0.4} />
            </mesh>
          ))}
          <mesh
            position={[0, 0, -0.088]}
            rotation={[Math.PI / 2, 0, 0]}
            ref={(el) => {
              koiTailRefs.current[idx] = el
            }}
          >
            <coneGeometry args={[0.03, 0.062, 6]} />
            <meshStandardMaterial color={k.bodyColor} roughness={0.38} />
          </mesh>
        </group>
      ))}

      {DUCK_SPECS.map((_, idx) => (
        <group
          key={`duck-${idx}`}
          ref={(el) => {
            duckRefs.current[idx] = el
          }}
        >
          <mesh position={[0, 0.018, 0]} scale={[0.85, 0.72, 1.28]} castShadow>
            <sphereGeometry args={[0.062, 12, 10]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.034, -0.068]} rotation={[-0.65, 0, 0]}>
            <coneGeometry args={[0.022, 0.044, 6]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.068, 0.058]} castShadow>
            <sphereGeometry args={[0.038, 12, 10]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.062, 0.098]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.016, 0.038, 6]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.4} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={`eye-${side}`} position={[side * 0.022, 0.078, 0.082]}>
              <sphereGeometry args={[0.006, 6, 6]} />
              <meshStandardMaterial color="#0F172A" roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}

      {POND_RIPPLE_OFFSETS.map(([rx, rz], idx) => (
        <mesh
          key={`pond-rip-${idx}`}
          position={[rx, 0.094, rz]}
          rotation={[-Math.PI / 2, 0, 0]}
          ref={(el) => {
            rippleRefs.current[idx] = el
          }}
        >
          <ringGeometry args={[0.14, 0.165, 24]} />
          <meshBasicMaterial
            color="#E0F2FE"
            transparent
            opacity={0.4}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      {lilyPositions.map(([lx, lz], idx) => (
        <group key={`lily-${idx}`} position={[lx, 0.095, lz]}>
          <mesh rotation={[-Math.PI / 2, 0, idx]}>
            <circleGeometry args={[0.11, 12, 0, Math.PI * 1.75]} />
            <meshStandardMaterial color="#16A34A" roughness={0.7} />
          </mesh>
          {idx % 2 === 0 && (
            <mesh position={[0, 0.025, 0]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshStandardMaterial color="#F472B6" emissive="#EC4899" emissiveIntensity={0.25} />
            </mesh>
          )}
        </group>
      ))}

      <group position={[0, 0.09, 0]}>
        {[-0.42, -0.21, 0, 0.21, 0.42].map((bx, idx) => {
          const archY = Math.cos((bx / 0.52) * (Math.PI / 2)) * 0.11
          const tilt = -Math.sin((bx / 0.52) * (Math.PI / 2)) * 0.22
          return (
            <mesh key={`plank-${idx}`} position={[bx, archY, 0]} rotation={[0, 0, tilt]} castShadow>
              <boxGeometry args={[0.2, 0.03, 0.42]} />
              <meshStandardMaterial color="#92400E" roughness={0.8} />
            </mesh>
          )
        })}
        {[-0.19, 0.19].map((rz, idx) => (
          <mesh key={`rail-${idx}`} position={[0, 0.22, rz]} castShadow>
            <boxGeometry args={[0.92, 0.03, 0.025]} />
            <meshStandardMaterial color="#78350F" roughness={0.75} />
          </mesh>
        ))}
      </group>

      <ParkBench pos={[0, 0, -1.3]} rotY={0} />
      <ParkBench pos={[1.55, 0, 0]} rotY={-Math.PI / 2} />
    </group>
  )
}

export const CampusFlagpole: React.FC<{ windy: boolean }> = ({ windy }) => {
  const segRefs = useRef<(THREE.Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * (windy ? 7.5 : 3.6)
    for (let i = 0; i < 6; i++) {
      const seg = segRefs.current[i]
      if (!seg) continue
      seg.position.z = Math.sin(t - i * 0.65) * 0.035 * ((i + 1) / 6)
      seg.rotation.y = Math.cos(t - i * 0.65) * 0.14
    }
  })

  return (
    <group position={[6.5, 0, 6.5]}>
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.26, 0.16, 12]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.32, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.038, 2.45, 12]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.25} metalness={0.8} />
      </mesh>
      <mesh position={[0, 2.57, 0]}>
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshStandardMaterial color="#F59E0B" roughness={0.2} metalness={0.85} />
      </mesh>
      <group position={[0.04, 2.32, 0]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh
            key={`flag-seg-${i}`}
            position={[0.045 + i * 0.075, 0, 0]}
            ref={(el) => {
              segRefs.current[i] = el
            }}
          >
            <boxGeometry args={[0.08, 0.28, 0.012]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#0A84FF' : '#38BDF8'} roughness={0.55} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

export const GlassBusShelter: React.FC<{ lightsOn: boolean }> = ({ lightsOn }) => {
  return (
    <group position={[18.85, 0, 7.18]}>
      <mesh position={[0, 0.025, 0]} receiveShadow>
        <boxGeometry args={[1.1, 0.05, 0.62]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.8} />
      </mesh>
      {[-0.44, 0.44].map((px, idx) => (
        <mesh key={`bus-post-${idx}`} position={[px, 0.44, -0.22]} castShadow>
          <boxGeometry args={[0.045, 0.84, 0.045]} />
          <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 0.44, -0.24]}>
        <boxGeometry args={[0.88, 0.68, 0.02]} />
        <meshStandardMaterial color="#BAE6FD" transparent opacity={0.36} roughness={0.1} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.86, 0.02]} rotation={[-0.08, 0, 0]} castShadow>
        <boxGeometry args={[1.08, 0.04, 0.56]} />
        <meshStandardMaterial color="#38BDF8" transparent opacity={0.55} roughness={0.15} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.2, -0.1]}>
        <boxGeometry args={[0.68, 0.04, 0.16]} />
        <meshStandardMaterial color="#B45309" roughness={0.7} />
      </mesh>
      <mesh position={[0.48, 0.44, 0.1]}>
        <boxGeometry args={[0.08, 0.72, 0.14]} />
        <meshStandardMaterial
          color="#0EA5E9"
          emissive="#38BDF8"
          emissiveIntensity={lightsOn ? 1.1 : 0.35}
          roughness={0.25}
        />
      </mesh>
    </group>
  )
}

export const SunsetDriftingLeaves: React.FC<{ active: boolean }> = ({ active }) => {
  const geomRef = useRef<THREE.BufferGeometry>(null)
  const count = 34

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: 1 + ((i * 5.7) % 21),
        y: 0.4 + ((i * 1.3) % 3.2),
        z: 1 + ((i * 4.3) % 13),
        speedY: 0.22 + (i % 5) * 0.05,
        phase: i * 0.9
      })),
    []
  )

  const positions = useMemo(() => new Float32Array(count * 3), [])

  useFrame(({ clock }, delta) => {
    if (!active || !geomRef.current) return
    const t = clock.getElapsedTime()
    const attr = geomRef.current.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < count; i++) {
      const s = seeds[i]
      s.y -= s.speedY * delta
      if (s.y < 0.08) {
        s.y = 3.6
      }
      arr[i * 3] = s.x + Math.sin(t * 1.4 + s.phase) * 0.35
      arr[i * 3 + 1] = s.y
      arr[i * 3 + 2] = s.z + Math.cos(t * 1.1 + s.phase) * 0.25
    }
    attr.needsUpdate = true
  })

  if (!active) return null

  return (
    <points>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#F59E0B" size={0.11} transparent opacity={0.85} sizeAttenuation />
    </points>
  )
}

export const SwayingTree: React.FC<{
  pos: [number, number, number]
  phase: number
  windy: boolean
  children: React.ReactNode
}> = ({ pos, phase, windy, children }) => {
  const ref = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.getElapsedTime() * (windy ? 2.6 : 1.2) + phase
      const amp = windy ? 0.045 : 0.018
      ref.current.rotation.z = Math.sin(t) * amp
      ref.current.rotation.x = Math.cos(t * 0.8) * amp * 0.6
    }
  })

  return (
    <group position={pos} ref={ref}>
      {children}
    </group>
  )
}

export const RoadEdgeLedStuds: React.FC<{
  grid: CellType[][]
  lightsOn: boolean
}> = ({ grid, lightsOn }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null)

  const studCoords = useMemo(() => {
    const out: [number, number][] = []
    const height = grid.length
    const width = grid[0]?.length ?? 24
    const isRoad = (x: number, y: number) => {
      const c = grid[y]?.[x]
      return c === 'ROAD' || c === 'CROWDED' || c === 'CHARGER'
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!isRoad(x, y)) continue
        if (!isRoad(x, y - 1)) out.push([x, y - 0.45])
        if (!isRoad(x, y + 1)) out.push([x, y + 0.45])
        if (!isRoad(x - 1, y)) out.push([x - 0.45, y])
        if (!isRoad(x + 1, y)) out.push([x + 0.45, y])
      }
    }
    return out
  }, [grid])

  useEffect(() => {
    if (!meshRef.current) return
    const dummy = new THREE.Object3D()
    studCoords.forEach(([sx, sz], idx) => {
      dummy.position.set(sx, 0.033, sz)
      dummy.updateMatrix()
      meshRef.current!.setMatrixAt(idx, dummy.matrix)
    })
    meshRef.current.instanceMatrix.needsUpdate = true
  }, [studCoords])

  if (!lightsOn || studCoords.length === 0) return null

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, studCoords.length]}>
      <boxGeometry args={[0.045, 0.012, 0.045]} />
      <meshBasicMaterial color="#38BDF8" />
    </instancedMesh>
  )
}

export const SolarChargerCanopy: React.FC<{
  lightsOn: boolean
  robots: RobotState[]
}> = ({ lightsOn, robots }) => {
  const pulseRef = useRef<THREE.Mesh>(null)
  const barRefs = useRef<(THREE.Mesh | null)[]>([])

  const isChargingActive = useMemo(
    () =>
      robots.some(
        (r) =>
          Math.hypot(r.pos[0] - 15, r.pos[1] - 3) < 1.35 ||
          Math.hypot(r.pos[0] - 16, r.pos[1] - 3) < 1.35
      ),
    [robots]
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (pulseRef.current) {
      const p = (t * 1.5) % 1
      const s = 0.7 + p * 0.65
      pulseRef.current.scale.set(s, s, 1)
      const mat = pulseRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = isChargingActive ? (1 - p) * 0.85 : 0
    }
    for (let i = 0; i < barRefs.current.length; i++) {
      const bar = barRefs.current[i]
      if (bar) {
        const fill = isChargingActive ? 0.5 + 0.5 * Math.sin(t * 4 + i) : 0.65
        bar.scale.y = Math.max(0.25, fill)
      }
    }
  })

  return (
    <group position={[15.5, 0, 2.78]}>
      {[-0.65, 0.65].map((px, idx) => (
        <mesh key={`sol-post-${idx}`} position={[px, 0.72, -0.36]} castShadow>
          <boxGeometry args={[0.07, 1.44, 0.07]} />
          <meshStandardMaterial color="#1E293B" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}

      <group position={[0, 1.46, 0.08]} rotation={[0.16, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.95, 0.05, 0.96]} />
          <meshStandardMaterial color="#0F172A" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.032, 0]}>
          <boxGeometry args={[1.82, 0.015, 0.84]} />
          <meshStandardMaterial color="#1D4ED8" roughness={0.18} metalness={0.75} />
        </mesh>
        <mesh position={[0, -0.032, 0]}>
          <boxGeometry args={[1.72, 0.015, 0.06]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={lightsOn ? 1.6 : 0.6}
          />
        </mesh>
      </group>

      {[-0.5, 0.5].map((cx, idx) => (
        <group key={`ped-${idx}`} position={[cx, 0, -0.3]}>
          <mesh position={[0, 0.34, 0]} castShadow>
            <boxGeometry args={[0.16, 0.68, 0.14]} />
            <meshStandardMaterial color="#F1F5F9" roughness={0.28} metalness={0.25} />
          </mesh>
          <mesh
            position={[0, 0.42, 0.076]}
            ref={(el) => {
              barRefs.current[idx] = el
            }}
          >
            <boxGeometry args={[0.06, 0.28, 0.015]} />
            <meshStandardMaterial
              color="#22C55E"
              emissive="#22C55E"
              emissiveIntensity={isChargingActive ? 1.8 : 0.9}
            />
          </mesh>
        </group>
      ))}

      <mesh ref={pulseRef} position={[0, 0.045, 0.22]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.58, 32]} />
        <meshBasicMaterial color="#22C55E" transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

export const HubDispatchConveyor: React.FC = () => {
  const boxARef = useRef<THREE.Mesh>(null)
  const boxBRef = useRef<THREE.Mesh>(null)
  const armRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const uA = (t * 0.35) % 1
    const uB = (t * 0.35 + 0.5) % 1
    if (boxARef.current) {
      boxARef.current.position.z = -0.22 + uA * 0.44
    }
    if (boxBRef.current) {
      boxBRef.current.position.z = -0.22 + uB * 0.44
    }
    if (armRef.current) {
      armRef.current.rotation.y = Math.sin(t * 1.4) * 0.55
    }
  })

  return (
    <group position={[11, 0, 2.42]}>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.16, 0.58]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.225, 0]}>
        <boxGeometry args={[0.28, 0.02, 0.54]} />
        <meshStandardMaterial color="#0F172A" roughness={0.7} />
      </mesh>
      <mesh ref={boxARef} position={[0, 0.29, -0.1]} castShadow>
        <boxGeometry args={[0.14, 0.11, 0.14]} />
        <meshStandardMaterial color="#F59E0B" roughness={0.65} />
      </mesh>
      <mesh ref={boxBRef} position={[0, 0.29, 0.1]} castShadow>
        <boxGeometry args={[0.14, 0.11, 0.14]} />
        <meshStandardMaterial color="#D97706" roughness={0.65} />
      </mesh>

      <group position={[0.34, 0.16, -0.08]} ref={armRef}>
        <mesh position={[0, 0.12, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.055, 0.24, 12]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.35} metalness={0.35} />
        </mesh>
        <mesh position={[-0.08, 0.26, 0]} rotation={[0, 0, 0.45]} castShadow>
          <boxGeometry args={[0.045, 0.22, 0.045]} />
          <meshStandardMaterial color="#FBBF24" roughness={0.35} metalness={0.35} />
        </mesh>
      </group>
    </group>
  )
}

export const LivingStudentProp: React.FC<{
  pos: [number, number, number]
  rotY: number
  phase: number
  children: React.ReactNode
}> = ({ pos, rotY, phase, children }) => {
  const ref = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.getElapsedTime() * 2.1 + phase * 1.7
      ref.current.position.y = pos[1] + Math.abs(Math.sin(t)) * 0.025
      ref.current.rotation.y = rotY + Math.sin(t * 0.45) * 0.14
    }
  })

  return (
    <group position={pos} rotation={[0, rotY, 0]} ref={ref}>
      {children}
    </group>
  )
}

const OUTER_BUILDING_URLS = [
  '/models/commercial/building-a.glb',
  '/models/suburban/building-type-a.glb',
  '/models/commercial/building-b.glb',
  '/models/suburban/building-type-c.glb',
  '/models/commercial/building-c.glb',
  '/models/suburban/building-type-e.glb',
  '/models/commercial/building-skyscraper-b.glb',
  '/models/suburban/building-type-f.glb',
  '/models/commercial/building-d.glb',
  '/models/suburban/building-type-g.glb',
  '/models/commercial/building-f.glb',
  '/models/suburban/building-type-h.glb',
  '/models/commercial/building-g.glb',
  '/models/suburban/building-type-k.glb',
  '/models/commercial/building-h.glb',
  '/models/suburban/building-type-m.glb'
]

const OUTER_NEIGHBORHOOD_BUILDINGS: {
  url: string
  x: number
  z: number
  rotY: number
  targetHeight: number
}[] = Array.from({ length: 24 }, (_, i) => {
  const url = OUTER_BUILDING_URLS[i % OUTER_BUILDING_URLS.length]
  const angle = (i / 24) * Math.PI * 2 + (i % 2 === 0 ? 0.05 : -0.04)
  const isSkyscraper = url.includes('skyscraper')
  const isCommercial = url.includes('/commercial/')
  const radius = isSkyscraper
    ? 26.5 + (i % 3) * 1.1
    : isCommercial
      ? 23.0 + (i % 4) * 1.7
      : 20.2 + (i % 4) * 1.45
  const targetHeight = isSkyscraper
    ? 4.8 + (i % 2) * 0.7
    : isCommercial
      ? 2.5 + (i % 3) * 0.55
      : 1.65 + (i % 3) * 0.35
  return {
    url,
    x: 11.5 + Math.cos(angle) * radius,
    z: 7.2 + Math.sin(angle) * radius,
    rotY: -angle + Math.PI / 2,
    targetHeight
  }
})

const OUTER_TREE_URLS = [
  '/models/nature/tree_oak.glb',
  '/models/nature/tree_pineTallA.glb',
  '/models/nature/tree_pineRoundA.glb',
  '/models/nature/tree_detailed.glb'
]

const OUTER_PARK_TREES: {
  url: string
  x: number
  z: number
  rotY: number
  targetHeight: number
}[] = Array.from({ length: 36 }, (_, i) => {
  const angle = (i / 36) * Math.PI * 2 + 0.14
  const radius = 18.2 + (i % 5) * 2.15
  return {
    url: OUTER_TREE_URLS[i % OUTER_TREE_URLS.length],
    x: 11.5 + Math.cos(angle) * radius,
    z: 7.2 + Math.sin(angle) * radius,
    rotY: (i * 1.37) % (Math.PI * 2),
    targetHeight: 1.5 + (i % 4) * 0.35
  }
})

const MOUNTAIN_PEAKS: {
  x: number
  z: number
  radius: number
  height: number
  segments: number
  rotY: number
  hasCap: boolean
}[] = Array.from({ length: 14 }, (_, c) => {
  const baseAngle = (c / 14) * Math.PI * 2 + 0.12
  const baseDist = 46 + (c % 4) * 3.2
  const mainH = 5.4 + (c % 4) * 1.35
  const mainR = 5.2 + (c % 3) * 1.2
  const flankA1 = baseAngle - 0.11
  const flankA2 = baseAngle + 0.12
  const flankH1 = 3.6 + ((c + 1) % 3) * 1.15
  const flankH2 = 3.9 + ((c + 2) % 4) * 1.05
  return [
    {
      x: 11.5 + Math.cos(baseAngle) * baseDist,
      z: 7.2 + Math.sin(baseAngle) * baseDist,
      radius: mainR,
      height: mainH,
      segments: 4 + (c % 3),
      rotY: c * 0.7,
      hasCap: mainH >= 6.8
    },
    {
      x: 11.5 + Math.cos(flankA1) * (baseDist + 2.4),
      z: 7.2 + Math.sin(flankA1) * (baseDist + 2.4),
      radius: mainR * 0.78,
      height: flankH1,
      segments: 4 + ((c + 1) % 3),
      rotY: c * 1.1 + 0.4,
      hasCap: false
    },
    {
      x: 11.5 + Math.cos(flankA2) * (baseDist - 1.5),
      z: 7.2 + Math.sin(flankA2) * (baseDist - 1.5),
      radius: mainR * 0.72,
      height: flankH2,
      segments: 4 + ((c + 2) % 3),
      rotY: c * 0.9 + 1.2,
      hasCap: false
    }
  ]
}).flat()

export const CampusHorizonBackdrop: React.FC<{
  timeOfDay: number
  isRain: boolean
  nightMode: boolean
  lightsOn: boolean
}> = ({ timeOfDay, isRain, nightMode, lightsOn }) => {
  const isSunset = !isRain && timeOfDay >= 16.2 && timeOfDay < 18.6

  const meadowColor = isRain
    ? '#2B3D3C'
    : nightMode
      ? '#0B1B17'
      : isSunset
        ? '#6D8C54'
        : '#74AF64'
  const mountainColor = isRain
    ? '#334155'
    : nightMode
      ? '#0F1E2E'
      : isSunset
        ? '#6E5A68'
        : '#5B7C70'
  const snowCapColor = isRain
    ? '#94A3B8'
    : nightMode
      ? '#334155'
      : isSunset
        ? '#FDE68A'
        : '#F1F5F9'
  const hedgeColor = nightMode ? '#14532D' : isSunset ? '#2E7D32' : '#22C55E'
  const pierColor = nightMode ? '#334155' : '#CBD5E1'
  const railColor = nightMode ? '#1E293B' : '#475569'

  return (
    <group>
      <mesh position={[11.5, -0.64, 7.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[96, 48]} />
        <meshStandardMaterial color={meadowColor} roughness={0.96} />
      </mesh>

      <Suspense fallback={null}>
        {OUTER_NEIGHBORHOOD_BUILDINGS.map((b, idx) => (
          <NormalizedGlbModel
            key={`outer-bldg-${idx}`}
            url={b.url}
            position={[b.x, -0.64, b.z]}
            rotation={[0, b.rotY, 0]}
            targetHeight={b.targetHeight}
            windowGlowIntensity={lightsOn ? 0.65 : 0}
            castShadow={false}
            receiveShadow={false}
          />
        ))}
        {OUTER_PARK_TREES.map((t, idx) => (
          <NormalizedGlbModel
            key={`outer-tree-${idx}`}
            url={t.url}
            position={[t.x, -0.64, t.z]}
            rotation={[0, t.rotY, 0]}
            targetHeight={t.targetHeight}
            castShadow={false}
            receiveShadow={false}
          />
        ))}
      </Suspense>

      {MOUNTAIN_PEAKS.map((m, idx) => {
        const capH = m.height * 0.28
        const capR = m.radius * 0.28
        return (
          <group key={`mtn-${idx}`} position={[m.x, -0.64, m.z]} rotation={[0, m.rotY, 0]}>
            <mesh position={[0, m.height / 2, 0]}>
              <coneGeometry args={[m.radius, m.height, m.segments]} />
              <meshStandardMaterial color={mountainColor} roughness={0.92} flatShading />
            </mesh>
            {m.hasCap && (
              <mesh position={[0, m.height - capH / 2 + 0.03, 0]}>
                <coneGeometry args={[capR, capH, m.segments]} />
                <meshStandardMaterial color={snowCapColor} roughness={0.75} flatShading />
              </mesh>
            )}
          </group>
        )
      })}

      <group>
        {[
          [-1.1, -1.1],
          [24.1, -1.1],
          [-1.1, 15.1],
          [24.1, 15.1]
        ].map(([px, pz], idx) => (
          <mesh key={`corner-pier-${idx}`} position={[px, 0.14, pz]} castShadow>
            <boxGeometry args={[0.24, 0.34, 0.24]} />
            <meshStandardMaterial color={pierColor} roughness={0.75} />
          </mesh>
        ))}

        <mesh position={[11.5, 0.16, -1.1]} castShadow>
          <boxGeometry args={[24.9, 0.06, 0.05]} />
          <meshStandardMaterial color={railColor} metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh position={[11.5, 0.07, -1.02]} receiveShadow>
          <boxGeometry args={[24.6, 0.16, 0.16]} />
          <meshStandardMaterial color={hedgeColor} roughness={0.88} />
        </mesh>

        <mesh position={[-1.1, 0.16, 7.0]} castShadow>
          <boxGeometry args={[0.05, 0.06, 15.9]} />
          <meshStandardMaterial color={railColor} metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh position={[-1.02, 0.07, 7.0]} receiveShadow>
          <boxGeometry args={[0.16, 0.16, 15.6]} />
          <meshStandardMaterial color={hedgeColor} roughness={0.88} />
        </mesh>

        <mesh position={[24.1, 0.16, 7.0]} castShadow>
          <boxGeometry args={[0.05, 0.06, 15.9]} />
          <meshStandardMaterial color={railColor} metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh position={[24.02, 0.07, 7.0]} receiveShadow>
          <boxGeometry args={[0.16, 0.16, 15.6]} />
          <meshStandardMaterial color={hedgeColor} roughness={0.88} />
        </mesh>

        <mesh position={[5.6, 0.16, 15.1]} castShadow>
          <boxGeometry args={[13.1, 0.06, 0.05]} />
          <meshStandardMaterial color={railColor} metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh position={[5.6, 0.07, 15.02]} receiveShadow>
          <boxGeometry args={[12.8, 0.16, 0.16]} />
          <meshStandardMaterial color={hedgeColor} roughness={0.88} />
        </mesh>

        <mesh position={[19.8, 0.16, 15.1]} castShadow>
          <boxGeometry args={[8.4, 0.06, 0.05]} />
          <meshStandardMaterial color={railColor} metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh position={[19.8, 0.07, 15.02]} receiveShadow>
          <boxGeometry args={[8.2, 0.16, 0.16]} />
          <meshStandardMaterial color={hedgeColor} roughness={0.88} />
        </mesh>
      </group>
    </group>
  )
}

const ROAD_PUDDLES: { x: number; z: number; rx: number; rz: number; rot: number }[] = [
  { x: 11.1, z: 5.05, rx: 0.42, rz: 0.28, rot: 0.4 },
  { x: 13.9, z: 7.1, rx: 0.38, rz: 0.24, rot: -0.3 },
  { x: 8.15, z: 6.95, rx: 0.44, rz: 0.26, rot: 0.8 },
  { x: 11.0, z: 8.95, rx: 0.4, rz: 0.3, rot: -0.5 },
  { x: 16.9, z: 5.1, rx: 0.36, rz: 0.25, rot: 0.2 },
  { x: 6.1, z: 9.0, rx: 0.34, rz: 0.24, rot: 1.1 },
  { x: 12.1, z: 3.0, rx: 0.36, rz: 0.22, rot: -0.7 },
  { x: 15.05, z: 8.95, rx: 0.42, rz: 0.26, rot: 0.6 },
  { x: 9.1, z: 5.0, rx: 0.35, rz: 0.23, rot: -0.2 },
  { x: 18.85, z: 7.0, rx: 0.34, rz: 0.22, rot: 0.9 }
]

const MIST_PATCHES: { x: number; y: number; z: number; scale: number; phase: number }[] = Array.from(
  { length: 14 },
  (_, i) => ({
    x: 1.5 + ((i * 5.1) % 20.5),
    y: 0.3 + (i % 3) * 0.14,
    z: 1.5 + ((i * 3.7) % 12.5),
    scale: 2.8 + (i % 4) * 0.7,
    phase: i * 0.85
  })
)

export const CampusWeatherGroundFX: React.FC<{
  isRain: boolean
  timeOfDay: number
  lightsOn: boolean
}> = ({ isRain, timeOfDay, lightsOn }) => {
  const splashRefs = useRef<(THREE.Mesh | null)[]>([])
  const mistRefs = useRef<(THREE.Sprite | null)[]>([])
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])
  const showMist = isRain || timeOfDay < 7.6

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (isRain) {
      for (let i = 0; i < 6; i++) {
        const ring = splashRefs.current[i]
        if (!ring) continue
        const p = (t * 1.35 + i * 0.37) % 1
        const s = 0.2 + p * 1.15
        ring.scale.set(s, s, 1)
        const mat = ring.material as THREE.MeshBasicMaterial
        mat.opacity = (1 - p) * 0.65
      }
    }
    if (showMist) {
      for (let i = 0; i < MIST_PATCHES.length; i++) {
        const sp = mistRefs.current[i]
        if (!sp) continue
        const m = MIST_PATCHES[i]
        sp.position.x = m.x + Math.sin(t * 0.25 + m.phase) * 0.65
        sp.position.z = m.z + Math.cos(t * 0.2 + m.phase) * 0.45
      }
    }
  })

  return (
    <group>
      {isRain &&
        ROAD_PUDDLES.map((p, idx) => (
          <mesh
            key={`puddle-${idx}`}
            position={[p.x, 0.0305, p.z]}
            rotation={[-Math.PI / 2, 0, p.rot]}
            scale={[p.rx, p.rz, 1]}
          >
            <circleGeometry args={[1, 20]} />
            <meshStandardMaterial
              color={lightsOn ? '#1E3A5F' : '#38BDF8'}
              emissive={lightsOn ? '#0EA5E9' : '#0284C7'}
              emissiveIntensity={lightsOn ? 0.22 : 0.08}
              roughness={0.04}
              metalness={0.9}
              transparent
              opacity={0.48}
            />
          </mesh>
        ))}

      {isRain &&
        ROAD_PUDDLES.slice(0, 6).map((p, idx) => (
          <mesh
            key={`splash-${idx}`}
            position={[p.x, 0.033, p.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            ref={(el) => {
              splashRefs.current[idx] = el
            }}
          >
            <ringGeometry args={[0.09, 0.115, 18]} />
            <meshBasicMaterial color="#BAE6FD" transparent opacity={0.5} side={THREE.DoubleSide} />
          </mesh>
        ))}

      {showMist &&
        MIST_PATCHES.map((m, idx) => (
          <sprite
            key={`mist-${idx}`}
            position={[m.x, m.y, m.z]}
            scale={[m.scale, m.scale * 0.55, 1]}
            ref={(el) => {
              mistRefs.current[idx] = el
            }}
          >
            <spriteMaterial
              map={glowTex}
              color={isRain ? '#94A3B8' : '#FFF7ED'}
              transparent
              opacity={isRain ? 0.2 : 0.24}
              depthWrite={false}
            />
          </sprite>
        ))}
    </group>
  )
}

const ROOF_DECK_Y_RATIO: Record<string, number> = {
  HUB: 0.816,
  LIB: 0.806,
  LAB_AI: 0.881,
  HALL_A: 0.945,
  DORM: 0.762,
  HALL_B: 0.816
}

const SKYLIGHT_IDS = new Set(['LIB', 'HALL_A', 'HALL_B', 'DORM'])

export const BuildingArchitectureDetails: React.FC<{
  buildingId: string
  w: number
  h: number
  d: number
  gateSide: 'N' | 'S' | 'E' | 'W'
  lightsOn: boolean
  windowGlowColor: string
  zoneColor: string
}> = ({ buildingId, w, h, d, gateSide, lightsOn, windowGlowColor, zoneColor }) => {
  const fanRef = useRef<THREE.Group>(null)
  const roofDeckRatio = ROOF_DECK_Y_RATIO[buildingId]
  const hasHvac = roofDeckRatio !== undefined
  const hasSkylight = hasHvac && SKYLIGHT_IDS.has(buildingId)
  const roofDeckY = 0.08 + (roofDeckRatio ?? 0.85) * h

  useFrame((_, delta) => {
    if (fanRef.current) {
      fanRef.current.rotation.y += delta * 6.5
    }
  })

  const canopyTransform: { pos: [number, number, number]; rotY: number } =
    gateSide === 'N'
      ? { pos: [0, 0.54, -d * 0.44], rotY: Math.PI }
      : gateSide === 'E'
        ? { pos: [w * 0.44, 0.54, 0], rotY: Math.PI / 2 }
        : gateSide === 'W'
          ? { pos: [-w * 0.44, 0.54, 0], rotY: -Math.PI / 2 }
          : { pos: [0, 0.54, d * 0.44], rotY: 0 }

  return (
    <group>
      {hasHvac && (
        <group position={[w * 0.16, roofDeckY - 0.005, -d * 0.12]}>
          <mesh position={[0, 0.07, 0]} castShadow>
            <boxGeometry args={[0.28, 0.14, 0.24]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.55} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 0.024, 14]} />
            <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.65} />
          </mesh>
          <group position={[0, 0.164, 0]} ref={fanRef}>
            <mesh>
              <boxGeometry args={[0.14, 0.01, 0.022]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.5} />
            </mesh>
            <mesh rotation={[0, Math.PI / 2, 0]}>
              <boxGeometry args={[0.14, 0.01, 0.022]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.5} />
            </mesh>
          </group>
        </group>
      )}

      {hasSkylight && (
        <group position={[-w * 0.14, roofDeckY - 0.005, 0.04]}>
          <mesh position={[0, 0.018, 0]} castShadow>
            <boxGeometry args={[0.4, 0.036, 0.26]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.038, 0]}>
            <boxGeometry args={[0.34, 0.012, 0.2]} />
            <meshStandardMaterial
              color={lightsOn ? windowGlowColor : '#BAE6FD'}
              emissive={windowGlowColor}
              emissiveIntensity={lightsOn ? 1.0 : 0.12}
              roughness={0.15}
            />
          </mesh>
        </group>
      )}

      <group position={canopyTransform.pos} rotation={[0, canopyTransform.rotY, 0]}>
        <mesh position={[0, 0, 0.14]} castShadow>
          <boxGeometry args={[0.84, 0.045, 0.34]} />
          <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.65} />
        </mesh>
        <mesh position={[0, 0.01, 0.312]}>
          <boxGeometry args={[0.84, 0.025, 0.016]} />
          <meshStandardMaterial
            color={zoneColor}
            emissive={zoneColor}
            emissiveIntensity={lightsOn ? 1.15 : 0.35}
          />
        </mesh>
        <mesh position={[0, -0.026, 0.16]}>
          <boxGeometry args={[0.72, 0.012, 0.05]} />
          <meshStandardMaterial
            color="#FDE68A"
            emissive="#FDE68A"
            emissiveIntensity={lightsOn ? 1.65 : 0.1}
          />
        </mesh>
        {[-0.32, 0.32].map((sx, idx) => (
          <mesh
            key={`canopy-strut-${idx}`}
            position={[sx, -0.11, 0.1]}
            rotation={[-0.73, 0, 0]}
            castShadow
          >
            <boxGeometry args={[0.024, 0.024, 0.27]} />
            <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.75} />
          </mesh>
        ))}
        <mesh position={[0, -0.454, 0.22]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.92, 0.48]} />
          <meshBasicMaterial
            color="#FDE68A"
            transparent
            opacity={lightsOn ? 0.24 : 0}
            depthWrite={false}
            userData={{ keepTransparent: true }}
          />
        </mesh>
      </group>
    </group>
  )
}
