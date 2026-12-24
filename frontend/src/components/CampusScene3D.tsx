import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type {
  BuildingDef,
  CameraPreset,
  CellType,
  DynamicObstacle,
  RobotState
} from '../types/campus'
import { NormalizedGlbModel } from './NormalizedGlbModel'

interface CampusScene3DProps {
  grid: CellType[][]
  buildings: BuildingDef[]
  robots: RobotState[]
  obstacles: DynamicObstacle[]
  dynamicBlocks: [number, number][]
  showExplored: boolean
  showLidar: boolean
  barrierMode: boolean
  nightMode: boolean
  cameraPreset: CameraPreset
  cameraSeq: number
  stepDurationMs: number
  isRunning: boolean
  onUserCameraInteract: () => void
  onToggleBarrier: (x: number, y: number) => void
}

const FIXED_RESTRICTED_CELLS: [number, number][] = [
  [9, 7],
  [13, 7],
  [7, 3],
  [19, 6],
  [7, 12],
  [15, 12]
]

const TREE_ITEMS: { pos: [number, number]; url: string; h: number }[] = [
  { pos: [1, 2], url: '/models/nature/tree_oak.glb', h: 1.45 },
  { pos: [2, 5], url: '/models/nature/tree_detailed.glb', h: 1.35 },
  { pos: [7, 11], url: '/models/nature/tree_pineRoundA.glb', h: 1.5 },
  { pos: [8, 14], url: '/models/nature/tree_oak.glb', h: 1.4 },
  { pos: [16, 14], url: '/models/nature/tree_detailed.glb', h: 1.35 },
  { pos: [22, 5], url: '/models/nature/tree_pineRoundA.glb', h: 1.45 },
  { pos: [22, 13], url: '/models/nature/tree_oak.glb', h: 1.4 },
  { pos: [1, 13], url: '/models/nature/tree_detailed.glb', h: 1.3 },
  { pos: [8, 1], url: '/models/nature/tree_pineRoundA.glb', h: 1.35 },
  { pos: [18, 1], url: '/models/suburban/tree-large.glb', h: 1.15 }
]

const BUSH_ITEMS: { pos: [number, number]; url: string; h: number }[] = [
  { pos: [3, 3], url: '/models/nature/plant_bushLarge.glb', h: 0.35 },
  { pos: [13, 2], url: '/models/nature/plant_bushDetailed.glb', h: 0.38 },
  { pos: [14, 14], url: '/models/nature/flower_redA.glb', h: 0.28 },
  { pos: [9, 13], url: '/models/nature/flower_yellowA.glb', h: 0.28 },
  { pos: [20, 12], url: '/models/commercial/detail-parasol-a.glb', h: 0.72 },
  { pos: [6, 13], url: '/models/commercial/detail-parasol-b.glb', h: 0.72 }
]

const LAMP_POSITIONS: [number, number][] = [
  [6, 5],
  [9, 5],
  [13, 5],
  [13, 9],
  [9, 9],
  [17, 5],
  [17, 9],
  [6, 9]
]

interface BuildingAssembly {
  mainUrl: string
  extraUrl?: string
  extraOffset?: [number, number, number]
  extraWidth?: number
  extraHeight?: number
}

const BUILDING_ASSEMBLIES: Record<string, BuildingAssembly> = {
  HUB: {
    mainUrl: '/models/industrial/building-a.glb',
    extraUrl: '/models/commercial/detail-awning-wide.glb',
    extraOffset: [0, 0.9, 0.65],
    extraWidth: 1.3,
    extraHeight: 0.45
  },
  LIB: {
    mainUrl: '/models/commercial/building-n.glb'
  },
  LAB_AI: {
    mainUrl: '/models/commercial/building-l.glb',
    extraUrl: '/models/industrial/solar-panel-landscape-group.glb',
    extraOffset: [0, 1.95, 0],
    extraWidth: 1.4,
    extraHeight: 0.3
  },
  CHARGER_STATION: {
    mainUrl: '/models/industrial/building-h.glb',
    extraUrl: '/models/industrial/detail-tank.glb',
    extraOffset: [0.85, 0, 0],
    extraWidth: 0.7,
    extraHeight: 0.55
  },
  HALL_A: {
    mainUrl: '/models/commercial/building-j.glb'
  },
  MULTI: {
    mainUrl: '/models/suburban/building-type-b.glb',
    extraUrl: '/models/commercial/detail-parasol-a.glb',
    extraOffset: [0.95, 0, 0.6],
    extraWidth: 0.55,
    extraHeight: 0.65
  },
  DORM: {
    mainUrl: '/models/commercial/building-m.glb'
  },
  HALL_B: {
    mainUrl: '/models/commercial/building-k.glb'
  },
  OFFICE: {
    mainUrl: '/models/suburban/building-type-d.glb'
  }
}

function isRoadCell(grid: CellType[][], x: number, y: number): boolean {
  const c = grid[y]?.[x]
  return c === 'ROAD' || c === 'CROWDED' || c === 'CHARGER'
}

function pickRoadTile(
  grid: CellType[][],
  x: number,
  y: number,
  cellType: CellType
): { url: string; rotY: number } {
  if (cellType === 'CROWDED') {
    const ew = isRoadCell(grid, x - 1, y) || isRoadCell(grid, x + 1, y)
    return {
      url: '/models/roads/road-crossing.glb',
      rotY: ew ? Math.PI / 2 : 0
    }
  }

  const n = isRoadCell(grid, x, y - 1)
  const s = isRoadCell(grid, x, y + 1)
  const w = isRoadCell(grid, x - 1, y)
  const e = isRoadCell(grid, x + 1, y)
  const count = (n ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0) + (e ? 1 : 0)

  if (count >= 4) {
    return { url: '/models/roads/road-crossroad.glb', rotY: 0 }
  }
  if (count === 3) {
    if (!n) return { url: '/models/roads/road-intersection.glb', rotY: 0 }
    if (!s) return { url: '/models/roads/road-intersection.glb', rotY: Math.PI }
    if (!w) return { url: '/models/roads/road-intersection.glb', rotY: Math.PI / 2 }
    return { url: '/models/roads/road-intersection.glb', rotY: -Math.PI / 2 }
  }
  if (count === 2) {
    if (n && s) return { url: '/models/roads/road-straight.glb', rotY: 0 }
    if (w && e) return { url: '/models/roads/road-straight.glb', rotY: Math.PI / 2 }
    if (s && e) return { url: '/models/roads/road-bend.glb', rotY: 0 }
    if (s && w) return { url: '/models/roads/road-bend.glb', rotY: -Math.PI / 2 }
    if (n && e) return { url: '/models/roads/road-bend.glb', rotY: Math.PI / 2 }
    if (n && w) return { url: '/models/roads/road-bend.glb', rotY: Math.PI }
  }
  if (w || e) {
    return { url: '/models/roads/road-straight.glb', rotY: Math.PI / 2 }
  }
  return { url: '/models/roads/road-straight.glb', rotY: 0 }
}

function buildBuildingBox3(building: BuildingDef): THREE.Box3 {
  const fp = building.footprint as unknown
  const xMin = Array.isArray(fp) ? Number(fp[0]) : Number(building.footprint.x_min)
  const yMin = Array.isArray(fp) ? Number(fp[1]) : Number(building.footprint.y_min)
  const xMax = Array.isArray(fp) ? Number(fp[2]) : Number(building.footprint.x_max)
  const yMax = Array.isArray(fp) ? Number(fp[3]) : Number(building.footprint.y_max)
  const h = building.height ?? 1.85
  return new THREE.Box3(
    new THREE.Vector3(xMin - 0.3, 0, yMin - 0.3),
    new THREE.Vector3(xMax + 0.3, h + 0.4, yMax + 0.3)
  )
}

function segmentIntersectsBox3(a: THREE.Vector3, b: THREE.Vector3, box: THREE.Box3): boolean {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  if (len < 0.001) return false
  dir.divideScalar(len)
  const ray = new THREE.Ray(a, dir)
  const hit = new THREE.Vector3()
  if (!ray.intersectBox(box, hit)) return false
  return a.distanceTo(hit) <= len
}

const CHASE_OFFSETS: [number, number, number][] = [
  [5.0, 9.6, 5.4],
  [-5.0, 9.6, -5.4],
  [5.0, 9.6, -5.4],
  [-5.0, 9.6, 5.4]
]

function CameraRig({
  preset,
  cameraSeq,
  buildings,
  r1LivePosRef,
  onUserCameraInteract
}: {
  preset: CameraPreset
  cameraSeq: number
  buildings: BuildingDef[]
  r1LivePosRef: React.MutableRefObject<THREE.Vector3>
  onUserCameraInteract: () => void
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()
  const desiredPos = useRef(new THREE.Vector3(21.5, 20.2, 23.2))
  const desiredTarget = useRef(new THREE.Vector3(11.5, 0.2, 6.9))
  const transitioning = useRef(false)
  const buildingBoxes = useMemo(() => buildings.map(buildBuildingBox3), [buildings])

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.target.set(11.5, 0.2, 6.9)
      controlsRef.current.update()
    }
  }, [])

  const pickChaseOffset = (live: THREE.Vector3): [number, number, number] => {
    const targetPt = new THREE.Vector3(live.x, 0.45, live.z)
    for (const off of CHASE_OFFSETS) {
      const candPos = new THREE.Vector3(live.x + off[0], off[1], live.z + off[2])
      const occluded = buildingBoxes.some((box) => segmentIntersectsBox3(candPos, targetPt, box))
      if (!occluded) return off
    }
    return CHASE_OFFSETS[0]
  }

  useEffect(() => {
    if (preset === 'free') {
      transitioning.current = false
      return
    }
    transitioning.current = true
    if (preset === 'isometric') {
      desiredPos.current.set(21.5, 20.2, 23.2)
      desiredTarget.current.set(11.5, 0.2, 6.9)
    } else if (preset === 'follow_r1') {
      const live = r1LivePosRef.current
      const off = pickChaseOffset(live)
      desiredPos.current.set(live.x + off[0], off[1], live.z + off[2])
      desiredTarget.current.set(live.x, 0.3, live.z)
    } else if (preset === 'intersection') {
      desiredPos.current.set(15.5, 7.2, 12.5)
      desiredTarget.current.set(11.5, 0.2, 6.5)
    } else if (preset === 'top_down') {
      desiredPos.current.set(11.5, 25, 8.2)
      desiredTarget.current.set(11.5, 0, 7.5)
    }
  }, [preset, cameraSeq])

  useFrame((_, delta) => {
    if (!controlsRef.current) return
    if (preset === 'follow_r1') {
      const live = r1LivePosRef.current
      const off = pickChaseOffset(live)
      desiredPos.current.set(live.x + off[0], off[1], live.z + off[2])
      desiredTarget.current.set(live.x, 0.3, live.z)
      transitioning.current = true
    }
    if (transitioning.current) {
      const alpha = Math.min(1, delta * 5)
      camera.position.lerp(desiredPos.current, alpha)
      controlsRef.current.target.lerp(desiredTarget.current, alpha)
      controlsRef.current.update()
      if (camera.position.distanceTo(desiredPos.current) < 0.08 && preset !== 'follow_r1') {
        transitioning.current = false
      }
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      minDistance={7}
      maxDistance={42}
      maxPolarAngle={Math.PI / 2.2}
      minPolarAngle={0.2}
      onStart={() => {
        transitioning.current = false
        onUserCameraInteract()
      }}
    />
  )
}

function CampusGroundAndRoads({
  grid,
  buildings,
  nightMode,
  barrierMode,
  onToggleBarrier
}: {
  grid: CellType[][]
  buildings: BuildingDef[]
  nightMode: boolean
  barrierMode: boolean
  onToggleBarrier: (x: number, y: number) => void
}) {
  const [hovered, setHovered] = useState<[number, number] | null>(null)
  const height = grid.length
  const width = grid[0]?.length ?? 24

  const gateSet = useMemo(() => {
    const set = new Set<string>()
    for (const b of buildings) {
      if (b.gate) {
        set.add(`${b.gate[0]},${b.gate[1]}`)
      }
    }
    return set
  }, [buildings])

  const roadTiles = useMemo(() => {
    const list: { x: number; y: number; type: CellType; url: string; rotY: number }[] = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const type = grid[y][x]
        if (type === 'ROAD' || type === 'CROWDED' || type === 'CHARGER') {
          const picked = pickRoadTile(grid, x, y, type)
          list.push({ x, y, type, url: picked.url, rotY: picked.rotY })
        }
      }
    }
    return list
  }, [grid, height, width])

  return (
    <group>
      <mesh position={[width / 2 - 0.5, -0.18, height / 2 - 0.5]} receiveShadow>
        <boxGeometry args={[width + 1.8, 0.34, height + 1.8]} />
        <meshStandardMaterial
          color={nightMode ? '#14291E' : '#689F58'}
          roughness={0.92}
        />
      </mesh>

      <mesh position={[width / 2 - 0.5, -0.36, height / 2 - 0.5]} receiveShadow>
        <boxGeometry args={[width + 2.0, 0.08, height + 2.0]} />
        <meshStandardMaterial color={nightMode ? '#0F172A' : '#8C7A65'} roughness={0.95} />
      </mesh>

      {roadTiles.map(({ x, y, type, url, rotY }) => {
        const isHovered = hovered && hovered[0] === x && hovered[1] === y
        const isGate = gateSet.has(`${x},${y}`)
        return (
          <group key={`road-${x}-${y}`}>
            <Suspense
              fallback={
                <mesh position={[x, 0.0, y]} receiveShadow>
                  <boxGeometry args={[0.98, 0.02, 0.98]} />
                  <meshStandardMaterial color="#334155" roughness={0.9} />
                </mesh>
              }
            >
              <NormalizedGlbModel
                url={url}
                position={[x, 0, y]}
                rotation={[0, rotY, 0]}
                targetWidth={1.0}
                targetHeight={0.03}
                targetDepth={1.0}
              />
            </Suspense>

            {isGate && (
              <mesh position={[x, 0.015, y]} receiveShadow>
                <boxGeometry args={[0.96, 0.012, 0.96]} />
                <meshStandardMaterial
                  color={nightMode ? '#334155' : '#D6CFC2'}
                  roughness={0.85}
                />
              </mesh>
            )}

            {type === 'CHARGER' && (
              <mesh position={[x, 0.03, y]}>
                <boxGeometry args={[0.78, 0.02, 0.78]} />
                <meshStandardMaterial
                  color="#0284C7"
                  emissive="#38BDF8"
                  emissiveIntensity={nightMode ? 1.1 : 0.65}
                />
              </mesh>
            )}

            {isHovered && barrierMode && (
              <mesh position={[x, 0.04, y]}>
                <boxGeometry args={[0.9, 0.03, 0.9]} />
                <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={0.6} transparent opacity={0.7} />
              </mesh>
            )}

            <mesh
              position={[x, 0.02, y]}
              visible={false}
              onPointerOver={(e) => {
                if (!barrierMode) return
                e.stopPropagation()
                setHovered([x, y])
              }}
              onPointerOut={() => {
                if (isHovered) setHovered(null)
              }}
              onClick={(e) => {
                if (!barrierMode) return
                e.stopPropagation()
                if (type === 'ROAD' || type === 'CROWDED') {
                  onToggleBarrier(x, y)
                }
              }}
            >
              <boxGeometry args={[0.98, 0.08, 0.98]} />
              <meshBasicMaterial />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function BuildingAssemblyMesh({
  building,
  nightMode,
  r1LivePosRef
}: {
  building: BuildingDef
  nightMode: boolean
  r1LivePosRef: React.MutableRefObject<THREE.Vector3>
}) {
  const groupRef = useRef<THREE.Group>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const opacityRef = useRef(1.0)

  const fp = building.footprint as unknown
  const xMin = Array.isArray(fp) ? Number(fp[0]) : Number(building.footprint.x_min)
  const yMin = Array.isArray(fp) ? Number(fp[1]) : Number(building.footprint.y_min)
  const xMax = Array.isArray(fp) ? Number(fp[2]) : Number(building.footprint.x_max)
  const yMax = Array.isArray(fp) ? Number(fp[3]) : Number(building.footprint.y_max)
  const w = Math.max(1.4, xMax - xMin + 0.92)
  const d = Math.max(1.4, yMax - yMin + 0.92)
  const cx = (xMin + xMax) / 2
  const cz = (yMin + yMax) / 2
  const h = building.height ?? 1.85
  const assembly = BUILDING_ASSEMBLIES[building.id] ?? { mainUrl: '/models/commercial/building-a.glb' }

  const expandedBox = useMemo(
    () =>
      new THREE.Box3(
        new THREE.Vector3(xMin - 0.85, 0, yMin - 0.85),
        new THREE.Vector3(xMax + 0.85, h + 0.85, yMax + 0.85)
      ),
    [xMin, yMin, xMax, yMax, h]
  )

  useFrame(({ camera }, delta) => {
    if (!groupRef.current) return
    const live = r1LivePosRef.current
    const targetPt = new THREE.Vector3(live.x, 0.45, live.z)
    const distToBuilding = Math.hypot(live.x - cx, live.z - cz)
    const camToTarget = camera.position.distanceTo(targetPt)
    const camToCenter = camera.position.distanceTo(new THREE.Vector3(cx, h * 0.5, cz))
    const isOccluding =
      distToBuilding < 5.2 &&
      camToCenter < camToTarget &&
      segmentIntersectsBox3(camera.position, targetPt, expandedBox)

    const targetOpacity = isOccluding ? 0.22 : 1.0
    opacityRef.current += (targetOpacity - opacityRef.current) * Math.min(1, delta * 10)
    const op = opacityRef.current

    groupRef.current.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const m of mats) {
          if (m && 'opacity' in m) {
            m.opacity = op
            m.transparent = op < 0.99
            m.depthWrite = op >= 0.99
          }
        }
      }
    })
    if (labelRef.current) {
      labelRef.current.style.opacity = isOccluding ? '0.25' : '1'
    }
  })

  return (
    <group ref={groupRef} position={[cx, 0, cz]}>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[w + 0.2, 0.08, d + 0.2]} />
        <meshStandardMaterial color={nightMode ? '#1E293B' : '#D6CFC2'} roughness={0.85} />
      </mesh>

      <Suspense
        fallback={
          <mesh position={[0, h / 2, 0]} castShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={building.color} roughness={0.6} />
          </mesh>
        }
      >
        <NormalizedGlbModel
          url={assembly.mainUrl}
          position={[0, 0.08, 0]}
          targetWidth={w}
          targetHeight={h}
          targetDepth={d}
        />
        {assembly.extraUrl && assembly.extraOffset && (
          <NormalizedGlbModel
            url={assembly.extraUrl}
            position={assembly.extraOffset}
            targetWidth={assembly.extraWidth}
            targetHeight={assembly.extraHeight}
          />
        )}
      </Suspense>

      <Html position={[0, h + 0.58, 0]} center distanceFactor={18} zIndexRange={[10, 0]}>
        <div
          ref={labelRef}
          className="label-3d"
          style={{
            padding: '3px 9px',
            borderRadius: '5px',
            fontSize: '11.5px',
            fontWeight: 700,
            background: nightMode ? 'rgba(15, 23, 42, 0.9)' : 'rgba(250, 247, 240, 0.94)',
            border: `1px solid ${nightMode ? 'rgba(148, 163, 184, 0.3)' : 'rgba(20, 24, 32, 0.22)'}`,
            color: nightMode ? '#F8FAFC' : '#151922',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
            transition: 'opacity 0.2s ease'
          }}
        >
          {building.name}
        </div>
      </Html>
    </group>
  )
}

function StreetLampGlb({ pos, nightMode }: { pos: [number, number]; nightMode: boolean }) {
  return (
    <group position={[pos[0], 0, pos[1]]}>
      <Suspense fallback={null}>
        <NormalizedGlbModel url="/models/roads/light-curved.glb" targetHeight={1.25} />
      </Suspense>
      {nightMode && (
        <>
          <pointLight position={[0, 1.15, 0]} color="#F59E0B" intensity={2.8} distance={5.5} decay={2} />
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.4, 24]} />
            <meshBasicMaterial color="#F59E0B" transparent opacity={0.14} />
          </mesh>
        </>
      )}
    </group>
  )
}

function ExploredWave({ cells }: { cells: [number, number][] }) {
  const uniqueCells = useMemo(() => {
    const seen = new Set<string>()
    const out: [number, number][] = []
    for (const c of cells) {
      const k = `${c[0]},${c[1]}`
      if (!seen.has(k)) {
        seen.add(k)
        out.push(c)
      }
    }
    return out
  }, [cells])

  return (
    <group>
      {uniqueCells.map(([x, y], idx) => (
        <mesh key={`exp-${x}-${y}-${idx}`} position={[x, 0.032, y]}>
          <boxGeometry args={[0.74, 0.018, 0.74]} />
          <meshStandardMaterial
            color="#0284C7"
            emissive="#38BDF8"
            emissiveIntensity={0.45}
            transparent
            opacity={0.38}
          />
        </mesh>
      ))}
    </group>
  )
}

function LidarRing({ radius }: { radius: number }) {
  const ringRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (ringRef.current) {
      const pulse = 0.96 + Math.sin(clock.getElapsedTime() * 3.2) * 0.04
      ringRef.current.scale.set(pulse, pulse, 1)
    }
  })

  return (
    <group position={[0, 0.055, 0]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.06, radius, 48]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 48]} />
        <meshBasicMaterial color="#0EA5E9" transparent opacity={0.07} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

const ROBOT_KART_URL: Record<string, string> = {
  R1: '/models/cars/kart-oobi.glb',
  R2: '/models/cars/kart-ooli.glb',
  R3: '/models/cars/kart-oopi.glb'
}

function RobotVehicleMesh({
  robot,
  showLidar,
  nightMode,
  stepDurationMs,
  isRunning,
  r1LivePosRef,
  liveRegistryRef
}: {
  robot: RobotState
  showLidar: boolean
  nightMode: boolean
  stepDurationMs: number
  isRunning: boolean
  r1LivePosRef: React.MutableRefObject<THREE.Vector3>
  liveRegistryRef: React.MutableRefObject<Record<string, [number, number]>>
}) {
  const posGroupRef = useRef<THREE.Group>(null)
  const rotGroupRef = useRef<THREE.Group>(null)
  const mountedRef = useRef(false)
  const segFrom = useRef(new THREE.Vector3(robot.pos[0], 0, robot.pos[1]))
  const segTo = useRef(new THREE.Vector3(robot.pos[0], 0, robot.pos[1]))
  const segStartMs = useRef(performance.now())
  const targetHeading = useRef(0)

  useEffect(() => {
    if (!posGroupRef.current) return
    if (!mountedRef.current) {
      posGroupRef.current.position.set(robot.pos[0], 0, robot.pos[1])
      segFrom.current.set(robot.pos[0], 0, robot.pos[1])
      segTo.current.set(robot.pos[0], 0, robot.pos[1])
      mountedRef.current = true
      if (robot.id === 'R1') {
        r1LivePosRef.current.copy(posGroupRef.current.position)
      }
      return
    }

    const nextTarget = new THREE.Vector3(robot.pos[0], 0, robot.pos[1])
    const dist = posGroupRef.current.position.distanceTo(nextTarget)
    if (dist > 3.2) {
      posGroupRef.current.position.copy(nextTarget)
      segFrom.current.copy(nextTarget)
      segTo.current.copy(nextTarget)
      segStartMs.current = performance.now()
    } else if (dist > 0.01) {
      segFrom.current.copy(posGroupRef.current.position)
      segTo.current.copy(nextTarget)
      segStartMs.current = performance.now()
      const dx = segTo.current.x - segFrom.current.x
      const dz = segTo.current.z - segFrom.current.z
      if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
        targetHeading.current = Math.atan2(dx, dz)
      }
    }
  }, [robot.pos[0], robot.pos[1], robot.id, r1LivePosRef])

  useFrame((_, delta) => {
    if (posGroupRef.current) {
      const t = isRunning
        ? Math.min(1, (performance.now() - segStartMs.current) / Math.max(120, stepDurationMs))
        : 1
      posGroupRef.current.position.lerpVectors(segFrom.current, segTo.current, t)
      liveRegistryRef.current[robot.id] = [posGroupRef.current.position.x, posGroupRef.current.position.z]
      if (robot.id === 'R1') {
        r1LivePosRef.current.copy(posGroupRef.current.position)
      }
    }
    if (rotGroupRef.current) {
      const diff = targetHeading.current - rotGroupRef.current.rotation.y
      const wrapped = Math.atan2(Math.sin(diff), Math.cos(diff))
      rotGroupRef.current.rotation.y += wrapped * Math.min(1, delta * 12)
    }
  })

  const kartUrl = ROBOT_KART_URL[robot.id] ?? '/models/cars/kart-oobi.glb'

  return (
    <group ref={posGroupRef}>
      <group ref={rotGroupRef}>
        <Suspense
          fallback={
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[0.6, 0.35, 0.7]} />
              <meshStandardMaterial color={robot.color} />
            </mesh>
          }
        >
          <NormalizedGlbModel url={kartUrl} targetHeight={0.62} />
          <NormalizedGlbModel url="/models/cars/box.glb" position={[0, 0.44, -0.14]} targetHeight={0.26} />
        </Suspense>
      </group>

      {showLidar && <LidarRing radius={robot.sensor_radius || 3} />}

      <Html position={[0, 0.96, 0]} center distanceFactor={16} zIndexRange={[20, 0]}>
        <div
          className="label-3d"
          style={{
            padding: '2px 8px',
            borderRadius: '999px',
            fontSize: '11px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: nightMode ? 'rgba(15, 23, 42, 0.92)' : 'rgba(250, 247, 240, 0.95)',
            border: `1.5px solid ${robot.color}`,
            color: nightMode ? '#F8FAFC' : '#151922',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)'
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '999px',
              backgroundColor: robot.color,
              display: 'inline-block'
            }}
          />
          <span>{`${robot.id} - ${Math.round(robot.battery)}%`}</span>
        </div>
      </Html>
    </group>
  )
}

function ObstacleGlbMesh({
  obstacle,
  nightMode,
  stepDurationMs,
  isRunning,
  liveRegistryRef
}: {
  obstacle: DynamicObstacle
  nightMode: boolean
  stepDurationMs: number
  isRunning: boolean
  liveRegistryRef: React.MutableRefObject<Record<string, [number, number]>>
}) {
  const posGroupRef = useRef<THREE.Group>(null)
  const rotGroupRef = useRef<THREE.Group>(null)
  const mountedRef = useRef(false)
  const segFrom = useRef(new THREE.Vector3(obstacle.pos[0], 0, obstacle.pos[1]))
  const segTo = useRef(new THREE.Vector3(obstacle.pos[0], 0, obstacle.pos[1]))
  const segStartMs = useRef(performance.now())
  const isPedestrian = obstacle.kind === 'pedestrian'
  const targetHeading = useRef(Math.atan2(obstacle.direction[0], obstacle.direction[1]))

  useEffect(() => {
    targetHeading.current = Math.atan2(obstacle.direction[0], obstacle.direction[1])
  }, [obstacle.direction[0], obstacle.direction[1]])

  useEffect(() => {
    if (!posGroupRef.current) return
    if (!mountedRef.current) {
      posGroupRef.current.position.set(obstacle.pos[0], 0, obstacle.pos[1])
      segFrom.current.set(obstacle.pos[0], 0, obstacle.pos[1])
      segTo.current.set(obstacle.pos[0], 0, obstacle.pos[1])
      mountedRef.current = true
      return
    }
    const nextTarget = new THREE.Vector3(obstacle.pos[0], 0, obstacle.pos[1])
    const dist = posGroupRef.current.position.distanceTo(nextTarget)
    if (dist > 3.2) {
      posGroupRef.current.position.copy(nextTarget)
      segFrom.current.copy(nextTarget)
      segTo.current.copy(nextTarget)
      segStartMs.current = performance.now()
    } else if (dist > 0.01) {
      segFrom.current.copy(posGroupRef.current.position)
      segTo.current.copy(nextTarget)
      segStartMs.current = performance.now()
    }
  }, [obstacle.pos[0], obstacle.pos[1]])

  useFrame(({ clock }, delta) => {
    if (posGroupRef.current) {
      const t = isRunning
        ? Math.min(1, (performance.now() - segStartMs.current) / Math.max(120, stepDurationMs))
        : 1
      posGroupRef.current.position.lerpVectors(segFrom.current, segTo.current, t)
      liveRegistryRef.current[obstacle.id] = [posGroupRef.current.position.x, posGroupRef.current.position.z]
      if (isPedestrian && isRunning) {
        posGroupRef.current.position.y = Math.abs(Math.sin(clock.getElapsedTime() * 6)) * 0.06
      } else {
        posGroupRef.current.position.y = 0
      }
    }
    if (rotGroupRef.current) {
      const diff = targetHeading.current - rotGroupRef.current.rotation.y
      const wrapped = Math.atan2(Math.sin(diff), Math.cos(diff))
      rotGroupRef.current.rotation.y += wrapped * Math.min(1, delta * 10)
    }
  })

  const isStudentGroup =
    obstacle.name.includes('Nhóm') ||
    obstacle.id === 'obs-4' ||
    obstacle.id.toLowerCase().includes('group')
  const singleCharUrl =
    obstacle.name.includes('2') || obstacle.id.includes('2') || obstacle.id.includes('P4')
      ? '/models/characters/character-c.glb'
      : '/models/characters/character-a.glb'

  return (
    <group ref={posGroupRef}>
      <group ref={rotGroupRef}>
        <Suspense fallback={null}>
          {isStudentGroup ? (
            <>
              <NormalizedGlbModel url="/models/characters/character-b.glb" position={[-0.2, 0, -0.12]} targetHeight={0.68} />
              <NormalizedGlbModel url="/models/characters/character-d.glb" position={[0.18, 0, 0.1]} targetHeight={0.66} />
              <NormalizedGlbModel url="/models/characters/character-e.glb" position={[0, 0, 0.2]} targetHeight={0.67} />
            </>
          ) : isPedestrian ? (
            <NormalizedGlbModel url={singleCharUrl} targetHeight={0.72} />
          ) : (
            <NormalizedGlbModel url="/models/cars/van.glb" targetHeight={0.62} />
          )}
        </Suspense>
      </group>
      <Html position={[0, 1.0, 0]} center distanceFactor={16} zIndexRange={[15, 0]}>
        <div
          className="label-3d"
          style={{
            padding: '2px 7px',
            borderRadius: '4px',
            fontSize: '10px',
            fontWeight: 700,
            background: nightMode ? 'rgba(15, 23, 42, 0.9)' : 'rgba(250, 247, 240, 0.94)',
            border: `1px solid ${isPedestrian ? '#EF4444' : '#D97706'}`,
            color: nightMode ? '#F8FAFC' : '#151922'
          }}
        >
          {obstacle.name}
        </div>
      </Html>
    </group>
  )
}

function BarrierGlbMesh({ pos, showLabel }: { pos: [number, number]; showLabel: boolean }) {
  return (
    <group position={[pos[0], 0, pos[1]]}>
      <Suspense fallback={null}>
        <NormalizedGlbModel url="/models/roads/construction-barrier.glb" position={[0, 0, 0]} targetHeight={0.44} />
        <NormalizedGlbModel url="/models/cars/cone.glb" position={[0.32, 0, 0.22]} targetHeight={0.32} />
      </Suspense>
      {showLabel && (
        <Html position={[0, 0.78, 0]} center distanceFactor={16} zIndexRange={[18, 0]}>
          <div
            className="label-3d"
            style={{
              padding: '2px 7px',
              borderRadius: '4px',
              fontSize: '10px',
              fontWeight: 700,
              background: 'rgba(153, 27, 27, 0.92)',
              border: '1px solid #EF4444',
              color: '#FEE2E2'
            }}
          >
            {`Rào chắn (${pos[0]}, ${pos[1]})`}
          </div>
        </Html>
      )}
    </group>
  )
}

function PathLine({
  points,
  color,
  dashed = false,
  yOffset = 0.08
}: {
  points: [number, number][]
  color: string
  dashed?: boolean
  yOffset?: number
}) {
  const vecs = useMemo(
    () => points.map(([x, y]) => [x, yOffset, y] as [number, number, number]),
    [points, yOffset]
  )
  if (vecs.length < 2) return null
  return (
    <Line
      points={vecs}
      color={color}
      lineWidth={dashed ? 2.6 : 3.5}
      dashed={dashed}
      dashSize={0.35}
      gapSize={0.22}
    />
  )
}

export const CampusScene3D: React.FC<CampusScene3DProps> = ({
  grid,
  buildings,
  robots,
  obstacles,
  dynamicBlocks,
  showExplored,
  showLidar,
  barrierMode,
  nightMode,
  cameraPreset,
  cameraSeq,
  stepDurationMs,
  isRunning,
  onUserCameraInteract,
  onToggleBarrier
}) => {
  const r1LivePosRef = useRef(new THREE.Vector3(robots[0]?.pos[0] ?? 11, 0, robots[0]?.pos[1] ?? 3))
  const liveRegistryRef = useRef<Record<string, [number, number]>>({})

  useEffect(() => {
    const win = window as unknown as { __getAgentPositions?: () => Record<string, [number, number]> }
    win.__getAgentPositions = () => ({ ...liveRegistryRef.current })
    return () => {
      delete win.__getAgentPositions
    }
  }, [])

  const allExplored = useMemo(() => {
    if (!showExplored) return []
    const cells: [number, number][] = []
    for (const r of robots) {
      if (r.explored_cells) {
        cells.push(...r.explored_cells)
      }
    }
    return cells
  }, [robots, showExplored])

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        cursor: barrierMode ? 'crosshair' : 'grab'
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        style={{ width: '100%', height: '100%', display: 'block' }}
        camera={{ position: [21.5, 20.2, 23.2], fov: 35, near: 0.1, far: 140 }}
      >
        <color attach="background" args={[nightMode ? '#0B0F17' : '#E7E2D8']} />
        <fog attach="fog" args={[nightMode ? '#0B0F17' : '#E7E2D8', 36, 75]} />

        <ambientLight intensity={nightMode ? 0.36 : 0.88} />
        <hemisphereLight
          args={[nightMode ? '#334155' : '#FFF7ED', nightMode ? '#0F172A' : '#A89F91', nightMode ? 0.35 : 0.72]}
        />
        <directionalLight
          position={[18, 26, 16]}
          intensity={nightMode ? 0.55 : 1.45}
          color={nightMode ? '#93C5FD' : '#FFFBEB'}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />

        <CameraRig
          preset={cameraPreset}
          cameraSeq={cameraSeq}
          buildings={buildings}
          r1LivePosRef={r1LivePosRef}
          onUserCameraInteract={onUserCameraInteract}
        />

        <CampusGroundAndRoads
          grid={grid}
          buildings={buildings}
          nightMode={nightMode}
          barrierMode={barrierMode}
          onToggleBarrier={onToggleBarrier}
        />

        {buildings.map((b) => (
          <BuildingAssemblyMesh
            key={b.id}
            building={b}
            nightMode={nightMode}
            r1LivePosRef={r1LivePosRef}
          />
        ))}

        <Suspense fallback={null}>
          {TREE_ITEMS.map((t, idx) => (
            <NormalizedGlbModel key={`tree-${idx}`} url={t.url} position={[t.pos[0], 0, t.pos[1]]} targetHeight={t.h} />
          ))}
          {BUSH_ITEMS.map((b, idx) => (
            <NormalizedGlbModel key={`bush-${idx}`} url={b.url} position={[b.pos[0], 0, b.pos[1]]} targetHeight={b.h} />
          ))}
        </Suspense>

        {LAMP_POSITIONS.map((pos, idx) => (
          <StreetLampGlb key={`lamp-${idx}`} pos={pos} nightMode={nightMode} />
        ))}

        {showExplored && allExplored.length > 0 && <ExploredWave cells={allExplored} />}

        {robots.map((r) => (
          <React.Fragment key={`paths-${r.id}`}>
            {r.path && r.path.length > 1 && (
              <PathLine points={r.path} color={r.color} yOffset={0.08} />
            )}
            {r.blocked_segment && r.blocked_segment.length > 1 && (
              <PathLine points={r.blocked_segment} color="#EF4444" dashed yOffset={0.11} />
            )}
            {r.replan_path && r.replan_path.length > 1 && (
              <PathLine points={r.replan_path} color="#22C55E" yOffset={0.12} />
            )}
          </React.Fragment>
        ))}

        {FIXED_RESTRICTED_CELLS.map((pos) => (
          <BarrierGlbMesh key={`fixed-${pos[0]}-${pos[1]}`} pos={pos} showLabel={false} />
        ))}

        {dynamicBlocks.map((pos) => (
          <BarrierGlbMesh key={`blk-${pos[0]}-${pos[1]}`} pos={pos} showLabel />
        ))}

        {obstacles.map((obs) => (
          <ObstacleGlbMesh
            key={obs.id}
            obstacle={obs}
            nightMode={nightMode}
            stepDurationMs={stepDurationMs}
            isRunning={isRunning}
            liveRegistryRef={liveRegistryRef}
          />
        ))}

        {robots.map((r) => (
          <RobotVehicleMesh
            key={r.id}
            robot={r}
            showLidar={showLidar}
            nightMode={nightMode}
            stepDurationMs={stepDurationMs}
            isRunning={isRunning}
            r1LivePosRef={r1LivePosRef}
            liveRegistryRef={liveRegistryRef}
          />
        ))}
      </Canvas>
    </div>
  )
}
