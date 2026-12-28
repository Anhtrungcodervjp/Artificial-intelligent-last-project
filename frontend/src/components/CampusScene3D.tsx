import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Html, Lightformer, Line, OrbitControls, Sky } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type {
  AtmosphereMode,
  BuildingDef,
  CameraPreset,
  CellType,
  ComplexOverlayState,
  ComplexPlanTreeNode,
  DynamicObstacle,
  RoadToolMode,
  RobotState,
  SelectedEntity
} from '../types/campus'
import { NormalizedGlbModel } from './NormalizedGlbModel'
import {
  createAsphaltTexture,
  createCourtyardStoneTexture,
  createGlowSpriteTexture,
  createGrassTexture,
  createSidewalkTexture,
  createTrailFadeTexture,
  prewarmCampusTextures
} from './ProceduralTextures'
import { AutonomousRover3D } from './AutonomousRover3D'
import {
  BuildingArchitectureDetails,
  CampusFireflies,
  CampusFlagpole,
  CampusHorizonBackdrop,
  CampusWeatherGroundFX,
  CelestialSunMoon,
  GlassBusShelter,
  HubDispatchConveyor,
  LivingStudentProp,
  ParkBench,
  RoadEdgeLedStuds,
  ScenicCampusPond,
  SolarChargerCanopy,
  SunsetDriftingLeaves,
  SwayingTree,
  UniversityMainGate
} from './CampusLivingDetails'

interface CampusScene3DProps {
  grid: CellType[][]
  buildings: BuildingDef[]
  robots: RobotState[]
  obstacles: DynamicObstacle[]
  dynamicBlocks: [number, number][]
  showExplored: boolean
  showLidar: boolean
  showHeatmap: boolean
  atmosphere: AtmosphereMode
  timeOfDay: number
  ledStatusLine: string
  bloomEnabled: boolean
  roadTool: RoadToolMode
  autoOrbit: boolean
  selectedRobotId: string
  selectedEntity: SelectedEntity
  complexOverlay: ComplexOverlayState | null
  focusTargetPos: [number, number] | null
  deliveringRobots: Record<string, boolean>
  cameraPreset: CameraPreset
  cameraSeq: number
  stepDurationMs: number
  isRunning: boolean
  onUserCameraInteract: () => void
  onUserCameraInteractEnd: () => void
  onRoadCellClick: (x: number, y: number) => void
  onSelectBuilding: (building: BuildingDef) => void
  onSelectRobot: (robotId: string) => void
}

const FIXED_RESTRICTED_CELLS: [number, number][] = [
  [9, 7],
  [13, 7],
  [7, 3],
  [19, 6],
  [7, 12],
  [15, 12]
]

const ZONE_COLOR: Record<string, string> = {
  NORTH: '#10B981',
  WEST: '#6366F1',
  CENTER: '#0A84FF',
  EAST: '#F59E0B',
  SOUTH: '#EC4899'
}

const TREE_ITEMS: { pos: [number, number]; url: string; h: number }[] = [
  { pos: [1, 2], url: '/models/nature/tree_oak.glb', h: 1.48 },
  { pos: [2, 5], url: '/models/nature/tree_detailed.glb', h: 1.38 },
  { pos: [1, 13], url: '/models/nature/tree_detailed.glb', h: 1.34 },
  { pos: [8, 1], url: '/models/nature/tree_pineRoundA.glb', h: 1.38 },
  { pos: [18, 1], url: '/models/suburban/tree-large.glb', h: 1.2 },
  { pos: [22, 5], url: '/models/nature/tree_pineRoundA.glb', h: 1.48 },
  { pos: [22, 13], url: '/models/nature/tree_oak.glb', h: 1.42 },
  { pos: [8, 14], url: '/models/nature/tree_oak.glb', h: 1.4 },
  { pos: [16, 14], url: '/models/nature/tree_detailed.glb', h: 1.36 },
  { pos: [6, 6], url: '/models/nature/tree_pineTallA.glb', h: 1.42 },
  { pos: [16, 7], url: '/models/nature/tree_default.glb', h: 1.38 },
  { pos: [7, 11], url: '/models/nature/tree_pineRoundA.glb', h: 1.36 },
  { pos: [16, 11], url: '/models/nature/tree_oak.glb', h: 1.36 },
  { pos: [18, 7], url: '/models/nature/tree_small.glb', h: 1.12 },
  { pos: [9, 12], url: '/models/nature/tree_small.glb', h: 1.08 }
]

const BUSH_ITEMS: { pos: [number, number]; url: string; h: number }[] = [
  { pos: [3, 3], url: '/models/nature/plant_bushLarge.glb', h: 0.36 },
  { pos: [13, 2], url: '/models/nature/plant_bushDetailed.glb', h: 0.38 },
  { pos: [14, 14], url: '/models/nature/flower_redA.glb', h: 0.28 },
  { pos: [9, 13], url: '/models/nature/flower_yellowA.glb', h: 0.28 },
  { pos: [7, 6], url: '/models/nature/flower_purpleA.glb', h: 0.28 },
  { pos: [6, 7], url: '/models/suburban/planter.glb', h: 0.32 },
  { pos: [7, 7], url: '/models/commercial/detail-parasol-a.glb', h: 0.68 },
  { pos: [15, 6], url: '/models/nature/flower_yellowA.glb', h: 0.28 },
  { pos: [16, 6], url: '/models/nature/plant_bushLarge.glb', h: 0.34 },
  { pos: [6, 11], url: '/models/nature/flower_redA.glb', h: 0.28 },
  { pos: [6, 12], url: '/models/suburban/fence-low.glb', h: 0.28 },
  { pos: [15, 11], url: '/models/nature/rock_largeA.glb', h: 0.3 },
  { pos: [16, 12], url: '/models/nature/plant_bushDetailed.glb', h: 0.36 },
  { pos: [18, 9], url: '/models/nature/flower_purpleA.glb', h: 0.28 },
  { pos: [19, 9], url: '/models/suburban/planter.glb', h: 0.32 },
  { pos: [9, 11], url: '/models/nature/rock_smallA.glb', h: 0.22 },
  { pos: [13, 11], url: '/models/nature/plant_bushLarge.glb', h: 0.32 }
]

const CAMPUS_LANDMARK_PROPS: { pos: [number, number, number]; rotY: number; url: string; h: number; isStudent?: boolean }[] = [
  { pos: [13, 0, 12], rotY: 0, url: '/models/industrial/water-tower.glb', h: 1.55 },
  { pos: [9, 0, 1.8], rotY: Math.PI / 2, url: '/models/cars/delivery.glb', h: 0.66 },
  { pos: [22.8, 0, 7], rotY: -Math.PI / 2, url: '/models/cars/suv.glb', h: 0.56 },
  { pos: [2.1, 0, 6.2], rotY: Math.PI / 2, url: '/models/cars/hatchback-sports.glb', h: 0.5 },
  { pos: [6.4, 0, 6.6], rotY: 0.8, url: '/models/characters/character-f.glb', h: 0.66, isStudent: true },
  { pos: [6.8, 0, 6.4], rotY: -2.2, url: '/models/characters/character-g.glb', h: 0.65, isStudent: true },
  { pos: [14.75, 0, 6.85], rotY: 1.1, url: '/models/characters/character-h.glb', h: 0.66, isStudent: true },
  { pos: [16.25, 0, 6.25], rotY: -1.8, url: '/models/characters/character-i.glb', h: 0.65, isStudent: true },
  { pos: [3.2, 0, 4.2], rotY: 1.3, url: '/models/characters/character-j.glb', h: 0.66, isStudent: true }
]

const TRAFFIC_LIGHT_POSITIONS: { pos: [number, number]; rotY: number; phase: number }[] = [
  { pos: [8.48, 5.48], rotY: -Math.PI / 4, phase: 0 },
  { pos: [14.48, 5.48], rotY: (3 * Math.PI) / 4, phase: 1.6 },
  { pos: [14.48, 8.48], rotY: Math.PI / 4, phase: 3.1 },
  { pos: [8.48, 8.48], rotY: (-3 * Math.PI) / 4, phase: 4.7 }
]

const STOP_SIGN_POSITIONS: { pos: [number, number]; rotY: number }[] = [
  { pos: [10.48, 3.48], rotY: 0 },
  { pos: [5.48, 7.52], rotY: Math.PI / 2 }
]

const COURTYARD_PADS: { pos: [number, number]; size: [number, number] }[] = [
  { pos: [6.5, 6.5], size: [1.65, 1.65] },
  { pos: [15.5, 6.5], size: [1.85, 1.85] },
  { pos: [6.5, 11.4], size: [1.55, 1.45] },
  { pos: [15.5, 11.4], size: [1.55, 1.45] }
]

const LAMP_POSITIONS: { pos: [number, number]; isDouble: boolean }[] = [
  { pos: [6, 5], isDouble: false },
  { pos: [9, 5], isDouble: true },
  { pos: [13, 5], isDouble: true },
  { pos: [13, 9], isDouble: true },
  { pos: [9, 9], isDouble: true },
  { pos: [17, 5], isDouble: false },
  { pos: [17, 9], isDouble: false },
  { pos: [6, 9], isDouble: false }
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
    mainUrl: '/models/industrial/building-a.glb'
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
    mainUrl: '/models/suburban/building-type-d.glb',
    extraUrl: '/models/suburban/planter.glb',
    extraOffset: [-0.85, 0, 0.65],
    extraWidth: 0.5,
    extraHeight: 0.25
  }
}

function getFootprintBounds(building: BuildingDef): {
  xMin: number
  yMin: number
  xMax: number
  yMax: number
} {
  const fp = building.footprint as unknown
  return {
    xMin: Array.isArray(fp) ? Number(fp[0]) : Number(building.footprint.x_min),
    yMin: Array.isArray(fp) ? Number(fp[1]) : Number(building.footprint.y_min),
    xMax: Array.isArray(fp) ? Number(fp[2]) : Number(building.footprint.x_max),
    yMax: Array.isArray(fp) ? Number(fp[3]) : Number(building.footprint.y_max)
  }
}

function isSafeGrass(
  grid: CellType[][],
  buildings: BuildingDef[],
  x: number,
  y: number
): boolean {
  const gx = Math.round(x)
  const gy = Math.round(y)
  if (grid[gy]?.[gx] !== 'RESTRICTED') return false
  for (const [fx, fy] of FIXED_RESTRICTED_CELLS) {
    if (gx === fx && gy === fy) return false
  }
  for (const b of buildings) {
    const { xMin, yMin, xMax, yMax } = getFootprintBounds(b)
    if (x >= xMin - 0.55 && x <= xMax + 0.55 && y >= yMin - 0.55 && y <= yMax + 0.55) {
      return false
    }
  }
  return true
}

function isRoadCell(grid: CellType[][], x: number, y: number): boolean {
  const c = grid[y]?.[x]
  return c === 'ROAD' || c === 'CROWDED' || c === 'CHARGER'
}

function buildBuildingBox3(building: BuildingDef): THREE.Box3 {
  const { xMin, yMin, xMax, yMax } = getFootprintBounds(building)
  const h = building.height ?? 1.85
  return new THREE.Box3(
    new THREE.Vector3(xMin - 0.3, 0, yMin - 0.3),
    new THREE.Vector3(xMax + 0.3, h + 0.4, yMax + 0.3)
  )
}

const _segDir = new THREE.Vector3()
const _segRay = new THREE.Ray()
const _segHit = new THREE.Vector3()
const _bldgTarget = new THREE.Vector3()
const _bldgCenter = new THREE.Vector3()

function segmentIntersectsBox3(a: THREE.Vector3, b: THREE.Vector3, box: THREE.Box3): boolean {
  _segDir.subVectors(b, a)
  const len = _segDir.length()
  if (len < 0.001) return false
  _segDir.divideScalar(len)
  _segRay.set(a, _segDir)
  if (!_segRay.intersectBox(box, _segHit)) return false
  return a.distanceTo(_segHit) <= len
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
  activeRobotLivePosRef,
  focusTargetPos,
  autoOrbit,
  onUserCameraInteract,
  onUserCameraInteractEnd
}: {
  preset: CameraPreset
  cameraSeq: number
  buildings: BuildingDef[]
  activeRobotLivePosRef: React.MutableRefObject<THREE.Vector3>
  focusTargetPos: [number, number] | null
  autoOrbit: boolean
  onUserCameraInteract: () => void
  onUserCameraInteractEnd: () => void
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()
  const desiredPos = useRef(new THREE.Vector3(21.5, 20.2, 23.2))
  const desiredTarget = useRef(new THREE.Vector3(11.5, 0.2, 6.9))
  const transitioning = useRef(false)
  const tourTimeRef = useRef(0)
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
      const live = activeRobotLivePosRef.current
      const off = pickChaseOffset(live)
      desiredPos.current.set(live.x + off[0], off[1], live.z + off[2])
      desiredTarget.current.set(live.x, 0.3, live.z)
    } else if (preset === 'cinema_tour') {
      tourTimeRef.current = 0
      desiredPos.current.set(24.0, 10.2, 7.2)
      desiredTarget.current.set(14.0, 0.5, 6.8)
    } else if (preset === 'focus_building' && focusTargetPos) {
      desiredPos.current.set(focusTargetPos[0] + 6.5, 8.8, focusTargetPos[1] + 6.5)
      desiredTarget.current.set(focusTargetPos[0], 0.6, focusTargetPos[1])
    } else if (preset === 'intersection') {
      desiredPos.current.set(15.5, 7.2, 12.5)
      desiredTarget.current.set(11.5, 0.2, 6.5)
    } else if (preset === 'top_down') {
      desiredPos.current.set(11.5, 25, 8.2)
      desiredTarget.current.set(11.5, 0, 7.5)
    }
  }, [preset, cameraSeq, focusTargetPos])

  useFrame((_, delta) => {
    if (!controlsRef.current) return
    if (preset === 'follow_r1') {
      const live = activeRobotLivePosRef.current
      const off = pickChaseOffset(live)
      desiredPos.current.set(live.x + off[0], off[1], live.z + off[2])
      desiredTarget.current.set(live.x, 0.3, live.z)
      transitioning.current = true
    } else if (preset === 'cinema_tour') {
      tourTimeRef.current += delta * 0.24
      const t = tourTimeRef.current
      desiredPos.current.set(
        11.5 + Math.cos(t) * 12.5,
        10.2 + Math.sin(t * 1.4) * 2.2,
        7.2 + Math.sin(t) * 10.5
      )
      desiredTarget.current.set(
        11.5 + Math.cos(t + 0.5) * 2.8,
        0.5,
        6.8 + Math.sin(t + 0.5) * 2.0
      )
      transitioning.current = true
    }

    if (transitioning.current) {
      const rate = preset === 'cinema_tour' ? 2.8 : 5
      const alpha = Math.min(1, delta * rate)
      camera.position.lerp(desiredPos.current, alpha)
      controlsRef.current.target.lerp(desiredTarget.current, alpha)
      controlsRef.current.update()
      if (
        camera.position.distanceTo(desiredPos.current) < 0.08 &&
        preset !== 'follow_r1' &&
        preset !== 'cinema_tour'
      ) {
        transitioning.current = false
      }
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      autoRotate={autoOrbit && preset !== 'cinema_tour' && preset !== 'follow_r1'}
      autoRotateSpeed={0.85}
      minDistance={7}
      maxDistance={42}
      maxPolarAngle={Math.PI / 2.05}
      minPolarAngle={0.2}
      onStart={() => {
        transitioning.current = false
        onUserCameraInteract()
      }}
      onEnd={onUserCameraInteractEnd}
    />
  )
}

function ChargerInductionPad({
  pos,
  nightMode,
  bloomEnabled
}: {
  pos: [number, number]
  nightMode: boolean
  bloomEnabled: boolean
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])

  useFrame(({ clock }) => {
    if (ringRef.current) {
      const t = (clock.getElapsedTime() * 1.4) % 1
      const s = 0.65 + t * 0.55
      ringRef.current.scale.set(s, s, 1)
      const mat = ringRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = (1 - t) * (nightMode ? 0.85 : 0.6)
    }
  })

  return (
    <group position={[pos[0], 0.032, pos[1]]}>
      <mesh>
        <boxGeometry args={[0.78, 0.014, 0.78]} />
        <meshStandardMaterial
          color="#0284C7"
          emissive="#38BDF8"
          emissiveIntensity={(nightMode ? 1.35 : 0.75) * (bloomEnabled ? 1.25 : 0.85)}
          roughness={0.25}
        />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.26, 0.36, 32]} />
        <meshBasicMaterial color="#7DD3FC" transparent opacity={0.6} side={THREE.DoubleSide} />
      </mesh>
      {bloomEnabled && (
        <sprite position={[0, 0.14, 0]} scale={[1.2, 1.2, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#38BDF8"
            transparent
            opacity={nightMode ? 0.45 : 0.25}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      )}
    </group>
  )
}

function CentralReflectingFountain({
  pos,
  nightMode
}: {
  pos: [number, number]
  nightMode: boolean
}) {
  const stoneTex = useMemo(() => createCourtyardStoneTexture(nightMode), [nightMode])
  const dropletsRef = useRef<(THREE.Mesh | null)[]>([])

  useFrame(({ clock }) => {
    const baseT = clock.getElapsedTime() * 1.25
    const count = 8
    for (let i = 0; i < count; i++) {
      const drop = dropletsRef.current[i]
      if (!drop) continue
      const phase = (baseT + i / count) % 1
      const angle = (i / count) * Math.PI * 2
      const r = 0.08 + phase * 0.36
      const y = 0.42 + Math.sin(phase * Math.PI) * 0.24 - phase * 0.26
      drop.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r)
      const s = 0.7 + (1 - phase) * 0.5
      drop.scale.set(s, s, s)
    }
  })

  return (
    <group position={[pos[0], 0.01, pos[1]]}>
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.72, 0.76, 0.18, 8]} />
        <meshStandardMaterial map={stoneTex} roughness={0.75} metalness={0.05} />
      </mesh>

      <mesh position={[0, 0.13, 0]} receiveShadow>
        <cylinderGeometry args={[0.6, 0.6, 0.11, 8]} />
        <meshStandardMaterial
          color={nightMode ? '#0369A1' : '#38BDF8'}
          emissive={nightMode ? '#0EA5E9' : '#0284C7'}
          emissiveIntensity={nightMode ? 0.55 : 0.12}
          roughness={0.08}
          metalness={0.35}
          transparent
          opacity={0.78}
        />
      </mesh>

      <mesh position={[0, 0.24, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.18, 0.28, 8]} />
        <meshStandardMaterial map={stoneTex} roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.37, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.14, 0.08, 8]} />
        <meshStandardMaterial map={stoneTex} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.43, 0]}>
        <cylinderGeometry args={[0.05, 0.07, 0.08, 12]} />
        <meshStandardMaterial color="#BAE6FD" emissive="#38BDF8" emissiveIntensity={nightMode ? 0.9 : 0.3} roughness={0.15} />
      </mesh>

      {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
        <mesh
          key={`drop-${idx}`}
          ref={(el) => {
            dropletsRef.current[idx] = el
          }}
        >
          <sphereGeometry args={[0.026, 8, 8]} />
          <meshStandardMaterial
            color="#E0F2FE"
            emissive="#7DD3FC"
            emissiveIntensity={nightMode ? 0.85 : 0.35}
            transparent
            opacity={0.85}
          />
        </mesh>
      ))}

      <pointLight position={[0, 0.48, 0]} color="#38BDF8" intensity={nightMode ? 1.8 : 0} distance={4.2} decay={2} />
    </group>
  )
}

function NightAtmosphereStars() {
  const positions = useMemo(() => {
    const arr = new Float32Array(140 * 3)
    for (let i = 0; i < 140; i++) {
      const angle = (i * 137.5 * Math.PI) / 180
      const radius = 25 + (i % 7) * 2.2
      arr[i * 3] = 11.5 + Math.cos(angle) * radius
      arr[i * 3 + 1] = 3.2 + (i % 9) * 1.4
      arr[i * 3 + 2] = 7.2 + Math.sin(angle) * radius
    }
    return arr
  }, [])

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#BAE6FD" size={0.18} transparent opacity={0.75} sizeAttenuation fog={false} />
    </points>
  )
}

function RainEffect() {
  const geomRef = useRef<THREE.BufferGeometry>(null)
  const dropCount = 420

  const positions = useMemo(() => {
    const arr = new Float32Array(dropCount * 6)
    for (let i = 0; i < dropCount; i++) {
      const x = -1 + ((i * 73.13) % 26)
      const y = (i * 41.7) % 14
      const z = -1 + ((i * 97.31) % 18)
      arr[i * 6] = x
      arr[i * 6 + 1] = y
      arr[i * 6 + 2] = z
      arr[i * 6 + 3] = x - 0.08
      arr[i * 6 + 4] = y + 0.42
      arr[i * 6 + 5] = z + 0.03
    }
    return arr
  }, [])

  useFrame((_, delta) => {
    if (!geomRef.current) return
    const attr = geomRef.current.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    const dy = delta * 13.5
    const dx = -delta * 1.4
    for (let i = 0; i < dropCount; i++) {
      const base = i * 6
      arr[base] += dx
      arr[base + 1] -= dy
      arr[base + 3] += dx
      arr[base + 4] -= dy
      if (arr[base + 1] < 0) {
        const ny = 13.8 + (i % 3) * 0.4
        const nx = arr[base] < -1 ? 24.5 : arr[base]
        arr[base] = nx
        arr[base + 1] = ny
        arr[base + 3] = nx - 0.08
        arr[base + 4] = ny + 0.42
      }
    }
    attr.needsUpdate = true
  })

  return (
    <lineSegments>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#BAE6FD" transparent opacity={0.45} />
    </lineSegments>
  )
}

const HORIZON_CLOUDS: { angle: number; radius: number; y: number; s: number; speed: number }[] = [
  { angle: 0.15, radius: 19.8, y: 5.8, s: 1.05, speed: 0.018 },
  { angle: 0.68, radius: 22.4, y: 7.4, s: 1.18, speed: 0.014 },
  { angle: 1.22, radius: 20.5, y: 5.4, s: 0.92, speed: 0.022 },
  { angle: 1.78, radius: 23.8, y: 8.2, s: 1.22, speed: 0.016 },
  { angle: 2.34, radius: 19.2, y: 6.1, s: 0.96, speed: 0.021 },
  { angle: 2.86, radius: 21.8, y: 7.1, s: 1.12, speed: 0.015 },
  { angle: 3.42, radius: 24.4, y: 8.5, s: 1.25, speed: 0.019 },
  { angle: 3.96, radius: 19.6, y: 5.2, s: 0.88, speed: 0.024 },
  { angle: 4.52, radius: 22.2, y: 6.8, s: 1.08, speed: 0.017 },
  { angle: 5.05, radius: 20.8, y: 7.9, s: 1.15, speed: 0.02 },
  { angle: 5.58, radius: 23.2, y: 5.9, s: 0.98, speed: 0.016 },
  { angle: 6.02, radius: 18.8, y: 6.5, s: 0.94, speed: 0.025 }
]

function CampusClouds({
  atmosphere,
  nightMode
}: {
  atmosphere: AtmosphereMode
  nightMode: boolean
}) {
  const cloudRefs = useRef<(THREE.Group | null)[]>([])
  const angleRefs = useRef<number[]>(HORIZON_CLOUDS.map((c) => c.angle))

  const cloudColor = nightMode
    ? '#1E3A5F'
    : atmosphere === 'sunset'
      ? '#FDE68A'
      : atmosphere === 'rain'
        ? '#64748B'
        : '#FFFFFF'
  const cloudOpacity = nightMode ? 0.24 : atmosphere === 'rain' ? 0.72 : 0.86

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    for (let i = 0; i < HORIZON_CLOUDS.length; i++) {
      const grp = cloudRefs.current[i]
      if (!grp) continue
      const spec = HORIZON_CLOUDS[i]
      angleRefs.current[i] += spec.speed * delta
      const ang = angleRefs.current[i]
      grp.position.set(
        11.5 + Math.cos(ang) * spec.radius,
        spec.y + Math.sin(t * 0.6 + i) * 0.16,
        7.2 + Math.sin(ang) * spec.radius
      )
      grp.rotation.y = -ang + Math.PI / 2
    }
  })

  return (
    <group>
      {HORIZON_CLOUDS.map((c, idx) => (
        <group
          key={`cloud-${idx}`}
          position={[
            11.5 + Math.cos(c.angle) * c.radius,
            c.y,
            7.2 + Math.sin(c.angle) * c.radius
          ]}
          rotation={[0, -c.angle + Math.PI / 2, 0]}
          scale={[c.s, c.s, c.s]}
          ref={(el) => {
            cloudRefs.current[idx] = el
          }}
        >
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.85, 12, 10]} />
            <meshStandardMaterial color={cloudColor} roughness={0.95} transparent opacity={cloudOpacity} fog={false} />
          </mesh>
          <mesh position={[-0.74, -0.1, 0.1]}>
            <sphereGeometry args={[0.62, 10, 8]} />
            <meshStandardMaterial color={cloudColor} roughness={0.95} transparent opacity={cloudOpacity} fog={false} />
          </mesh>
          <mesh position={[0.76, -0.08, -0.08]}>
            <sphereGeometry args={[0.66, 10, 8]} />
            <meshStandardMaterial color={cloudColor} roughness={0.95} transparent opacity={cloudOpacity} fog={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function CampusPatrolDrone({
  lightsOn,
  bloomEnabled
}: {
  lightsOn: boolean
  bloomEnabled: boolean
}) {
  const droneRef = useRef<THREE.Group>(null)
  const rotorRefs = useRef<(THREE.Mesh | null)[]>([])
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime() * 0.34
    const nx = 11.5 + Math.cos(t) * 6.5
    const nz = 7.2 + Math.sin(t) * 4.0
    const ny = 5.4 + Math.sin(t * 2) * 0.35

    const dx = -Math.sin(t) * 6.5
    const dz = Math.cos(t) * 4.0
    const heading = Math.atan2(dx, dz)

    if (droneRef.current) {
      droneRef.current.position.set(nx, ny, nz)
      droneRef.current.rotation.y = heading
      droneRef.current.rotation.z = -0.14
    }

    for (let i = 0; i < rotorRefs.current.length; i++) {
      const r = rotorRefs.current[i]
      if (r) {
        r.rotation.y += delta * 26
      }
    }
  })

  const armOffsets: [number, number][] = [
    [-0.24, -0.24],
    [0.24, -0.24],
    [-0.24, 0.24],
    [0.24, 0.24]
  ]

  return (
    <group ref={droneRef} position={[18, 5.4, 7.2]}>
      <mesh castShadow>
        <boxGeometry args={[0.24, 0.08, 0.32]} />
        <meshStandardMaterial color="#0F172A" roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.16, 0.03, 0.2]} />
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#38BDF8"
          emissiveIntensity={lightsOn ? 1.5 : 0.8}
        />
      </mesh>
      {armOffsets.map(([ax, az], idx) => (
        <group key={`rotor-${idx}`} position={[ax, 0.03, az]}>
          <mesh position={[-ax * 0.45, -0.02, -az * 0.45]}>
            <boxGeometry args={[0.04, 0.025, 0.28]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh
            ref={(el) => {
              rotorRefs.current[idx] = el
            }}
          >
            <cylinderGeometry args={[0.15, 0.15, 0.01, 14]} />
            <meshBasicMaterial color="#94A3B8" transparent opacity={0.45} />
          </mesh>
          <mesh position={[0, -0.025, 0]}>
            <sphereGeometry args={[0.022, 8, 8]} />
            <meshBasicMaterial color={idx < 2 ? '#22C55E' : '#38BDF8'} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.78, 0]}>
        <coneGeometry args={[0.42, 1.45, 16, 1, true]} />
        <meshBasicMaterial
          color="#38BDF8"
          transparent
          opacity={lightsOn ? 0.14 : 0.07}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {bloomEnabled && (
        <sprite position={[0, 0.08, 0]} scale={[0.7, 0.7, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#38BDF8"
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      )}
    </group>
  )
}

interface RoadCellDescriptor {
  x: number
  y: number
  type: CellType
  n: boolean
  s: boolean
  w: boolean
  e: boolean
  neighborCount: number
  isGate: boolean
}

function CampusGroundAndRoads({
  grid,
  buildings,
  nightMode,
  isRain,
  bloomEnabled,
  roadTool,
  onRoadCellClick
}: {
  grid: CellType[][]
  buildings: BuildingDef[]
  nightMode: boolean
  isRain: boolean
  bloomEnabled: boolean
  roadTool: RoadToolMode
  onRoadCellClick: (x: number, y: number) => void
}) {
  const [hovered, setHovered] = useState<[number, number] | null>(null)
  const height = grid.length
  const width = grid[0]?.length ?? 24

  const grassTex = useMemo(() => createGrassTexture(nightMode), [nightMode])
  const asphaltTex = useMemo(() => createAsphaltTexture(nightMode), [nightMode])
  const sidewalkTex = useMemo(() => createSidewalkTexture(nightMode), [nightMode])
  const courtyardTex = useMemo(() => createCourtyardStoneTexture(nightMode), [nightMode])

  const gateSet = useMemo(() => {
    const set = new Set<string>()
    for (const b of buildings) {
      if (b.gate) {
        set.add(`${b.gate[0]},${b.gate[1]}`)
      }
    }
    return set
  }, [buildings])

  const roadCells = useMemo(() => {
    const list: RoadCellDescriptor[] = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const type = grid[y][x]
        if (type === 'ROAD' || type === 'CROWDED' || type === 'CHARGER') {
          const n = isRoadCell(grid, x, y - 1)
          const s = isRoadCell(grid, x, y + 1)
          const w = isRoadCell(grid, x - 1, y)
          const e = isRoadCell(grid, x + 1, y)
          const neighborCount = (n ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0) + (e ? 1 : 0)
          list.push({
            x,
            y,
            type,
            n,
            s,
            w,
            e,
            neighborCount,
            isGate: gateSet.has(`${x},${y}`)
          })
        }
      }
    }
    return list
  }, [grid, height, width, gateSet])

  const laneColor = nightMode ? '#CBD5E1' : '#F8FAFC'
  const brushColor =
    roadTool === 'crowded' ? '#EC4899' : roadTool === 'pedestrian' ? '#38BDF8' : '#F59E0B'
  const sidewalkRoughness = isRain ? 0.38 : 0.82
  const sidewalkMetalness = isRain ? 0.14 : 0.02

  const sidewalkRef = useRef<THREE.InstancedMesh>(null)
  const cornerRef = useRef<THREE.InstancedMesh>(null)
  const asphaltRef = useRef<THREE.InstancedMesh>(null)
  const laneVRef = useRef<THREE.InstancedMesh>(null)
  const laneHRef = useRef<THREE.InstancedMesh>(null)
  const zebraEWRef = useRef<THREE.InstancedMesh>(null)
  const zebraNSRef = useRef<THREE.InstancedMesh>(null)
  const gateRef = useRef<THREE.InstancedMesh>(null)

  const batched = useMemo(() => {
    const corners: [number, number][] = []
    const laneV: [number, number][] = []
    const laneH: [number, number][] = []
    const zebraEW: [number, number][] = []
    const zebraNS: [number, number][] = []
    const gates: [number, number][] = []

    for (const { x, y, type, n, s, w, e, neighborCount, isGate } of roadCells) {
      if (!n && !w) corners.push([x - 0.5, y - 0.5])
      if (!n && !e) corners.push([x + 0.5, y - 0.5])
      if (!s && !w) corners.push([x - 0.5, y + 0.5])
      if (!s && !e) corners.push([x + 0.5, y + 0.5])

      const isStraightVertical = neighborCount <= 2 && (n || s) && !(w || e)
      const isStraightHorizontal = neighborCount <= 2 && (w || e) && !(n || s)
      if (type !== 'CROWDED' && isStraightVertical) {
        laneV.push([x, y - 0.24], [x, y + 0.24])
      }
      if (type !== 'CROWDED' && isStraightHorizontal) {
        laneH.push([x - 0.24, y], [x + 0.24, y])
      }
      if (type === 'CROWDED') {
        const crosswalkEW = w || e
        for (const offset of [-0.32, -0.16, 0, 0.16, 0.32]) {
          if (crosswalkEW) zebraEW.push([x, y + offset])
          else zebraNS.push([x + offset, y])
        }
      }
      if (isGate) {
        gates.push([x, y])
      }
    }

    return { corners, laneV, laneH, zebraEW, zebraNS, gates }
  }, [roadCells])

  useEffect(() => {
    const dummy = new THREE.Object3D()
    const applyCoords = (
      mesh: THREE.InstancedMesh | null,
      coords: [number, number][],
      yPos: number
    ) => {
      if (!mesh) return
      coords.forEach(([px, pz], idx) => {
        dummy.position.set(px, yPos, pz)
        dummy.updateMatrix()
        mesh.setMatrixAt(idx, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }

    if (sidewalkRef.current) {
      roadCells.forEach((cell, idx) => {
        dummy.position.set(cell.x, 0.011, cell.y)
        dummy.updateMatrix()
        sidewalkRef.current!.setMatrixAt(idx, dummy.matrix)
      })
      sidewalkRef.current.instanceMatrix.needsUpdate = true
    }
    if (asphaltRef.current) {
      roadCells.forEach((cell, idx) => {
        dummy.position.set(cell.x, 0.014, cell.y)
        dummy.updateMatrix()
        asphaltRef.current!.setMatrixAt(idx, dummy.matrix)
      })
      asphaltRef.current.instanceMatrix.needsUpdate = true
    }

    applyCoords(cornerRef.current, batched.corners, 0.011)
    applyCoords(laneVRef.current, batched.laneV, 0.029)
    applyCoords(laneHRef.current, batched.laneH, 0.029)
    applyCoords(zebraEWRef.current, batched.zebraEW, 0.0295)
    applyCoords(zebraNSRef.current, batched.zebraNS, 0.0295)
    applyCoords(gateRef.current, batched.gates, 0.029)
  }, [roadCells, batched])

  return (
    <group>
      <mesh position={[width / 2 - 0.5, -0.18, height / 2 - 0.5]} receiveShadow>
        <boxGeometry args={[width + 1.8, 0.34, height + 1.8]} />
        <meshStandardMaterial map={grassTex} roughness={isRain ? 0.65 : 0.92} />
      </mesh>

      <mesh position={[width / 2 - 0.5, -0.37, height / 2 - 0.5]} receiveShadow>
        <boxGeometry args={[width + 2.05, 0.08, height + 2.05]} />
        <meshStandardMaterial color={nightMode ? '#1E293B' : '#E2E8F0'} roughness={0.75} />
      </mesh>

      <mesh position={[width / 2 - 0.5, -0.52, height / 2 - 0.5]}>
        <boxGeometry args={[width + 2.2, 0.22, height + 2.2]} />
        <meshStandardMaterial color={nightMode ? '#090F1B' : '#94A3B8'} roughness={0.88} />
      </mesh>

      {COURTYARD_PADS.map((pad, idx) => (
        <mesh key={`pad-${idx}`} position={[pad.pos[0], -0.004, pad.pos[1]]} receiveShadow>
          <boxGeometry args={[pad.size[0], 0.02, pad.size[1]]} />
          <meshStandardMaterial map={courtyardTex} roughness={isRain ? 0.42 : 0.82} />
        </mesh>
      ))}

      {roadCells.length > 0 && (
        <instancedMesh
          key={`sw-${roadCells.length}`}
          ref={sidewalkRef}
          args={[undefined, undefined, roadCells.length]}
          receiveShadow
        >
          <boxGeometry args={[1.18, 0.022, 1.18]} />
          <meshStandardMaterial map={sidewalkTex} roughness={sidewalkRoughness} metalness={sidewalkMetalness} />
        </instancedMesh>
      )}

      {batched.corners.length > 0 && (
        <instancedMesh
          key={`crn-${batched.corners.length}`}
          ref={cornerRef}
          args={[undefined, undefined, batched.corners.length]}
          receiveShadow
        >
          <cylinderGeometry args={[0.09, 0.09, 0.022, 12]} />
          <meshStandardMaterial map={sidewalkTex} roughness={sidewalkRoughness} metalness={sidewalkMetalness} />
        </instancedMesh>
      )}

      {roadCells.length > 0 && (
        <instancedMesh
          key={`asp-${roadCells.length}`}
          ref={asphaltRef}
          args={[undefined, undefined, roadCells.length]}
          receiveShadow
        >
          <boxGeometry args={[1.005, 0.028, 1.005]} />
          <meshStandardMaterial
            map={asphaltTex}
            roughness={isRain ? 0.18 : 0.86}
            metalness={isRain ? 0.34 : 0.04}
          />
        </instancedMesh>
      )}

      {batched.laneV.length > 0 && (
        <instancedMesh
          key={`lv-${batched.laneV.length}`}
          ref={laneVRef}
          args={[undefined, undefined, batched.laneV.length]}
        >
          <boxGeometry args={[0.042, 0.002, 0.28]} />
          <meshStandardMaterial color={laneColor} roughness={0.55} />
        </instancedMesh>
      )}

      {batched.laneH.length > 0 && (
        <instancedMesh
          key={`lh-${batched.laneH.length}`}
          ref={laneHRef}
          args={[undefined, undefined, batched.laneH.length]}
        >
          <boxGeometry args={[0.28, 0.002, 0.042]} />
          <meshStandardMaterial color={laneColor} roughness={0.55} />
        </instancedMesh>
      )}

      {batched.zebraEW.length > 0 && (
        <instancedMesh
          key={`zew-${batched.zebraEW.length}`}
          ref={zebraEWRef}
          args={[undefined, undefined, batched.zebraEW.length]}
        >
          <boxGeometry args={[0.68, 0.003, 0.075]} />
          <meshStandardMaterial color={laneColor} roughness={0.5} />
        </instancedMesh>
      )}

      {batched.zebraNS.length > 0 && (
        <instancedMesh
          key={`zns-${batched.zebraNS.length}`}
          ref={zebraNSRef}
          args={[undefined, undefined, batched.zebraNS.length]}
        >
          <boxGeometry args={[0.075, 0.003, 0.68]} />
          <meshStandardMaterial color={laneColor} roughness={0.5} />
        </instancedMesh>
      )}

      {batched.gates.length > 0 && (
        <instancedMesh
          key={`gate-${batched.gates.length}`}
          ref={gateRef}
          args={[undefined, undefined, batched.gates.length]}
          receiveShadow
        >
          <boxGeometry args={[0.92, 0.006, 0.92]} />
          <meshStandardMaterial map={courtyardTex} roughness={isRain ? 0.42 : 0.8} />
        </instancedMesh>
      )}

      {roadCells.map(({ x, y, type }) => {
        const isHovered = hovered && hovered[0] === x && hovered[1] === y
        if (type !== 'CHARGER' && roadTool === 'none') return null

        return (
          <group key={`road-fx-${x}-${y}`}>
            {type === 'CHARGER' && (
              <ChargerInductionPad pos={[x, y]} nightMode={nightMode} bloomEnabled={bloomEnabled} />
            )}

            {isHovered && roadTool !== 'none' && (
              <mesh position={[x, 0.045, y]}>
                <boxGeometry args={[0.9, 0.03, 0.9]} />
                <meshStandardMaterial
                  color={brushColor}
                  emissive={brushColor}
                  emissiveIntensity={0.65}
                  transparent
                  opacity={0.72}
                />
              </mesh>
            )}

            {roadTool !== 'none' && (
              <mesh
                position={[x, 0.02, y]}
                visible={false}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setHovered([x, y])
                }}
                onPointerOut={() => {
                  if (isHovered) setHovered(null)
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (type === 'ROAD' || type === 'CROWDED') {
                    onRoadCellClick(x, y)
                  }
                }}
              >
                <boxGeometry args={[0.98, 0.08, 0.98]} />
                <meshBasicMaterial />
              </mesh>
            )}
          </group>
        )
      })}
    </group>
  )
}

function LabHoloRing({ y }: { y: number }) {
  const ringRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = clock.getElapsedTime() * 0.65
    }
  })

  return (
    <mesh ref={ringRef} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.58, 0.68, 32]} />
      <meshBasicMaterial color="#38BDF8" transparent opacity={0.55} side={THREE.DoubleSide} />
    </mesh>
  )
}

function BuildingSelectionFrame({ w, d, nightMode }: { w: number; d: number; nightMode: boolean }) {
  const frameRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (frameRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 4) * 0.03
      frameRef.current.scale.set(s, s, 1)
    }
  })

  return (
    <mesh ref={frameRef} position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[Math.max(w, d) * 0.56, Math.max(w, d) * 0.63, 36]} />
      <meshBasicMaterial
        color={nightMode ? '#38BDF8' : '#0A84FF'}
        transparent
        opacity={0.85}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

function LabRooftopLedBillboard({
  y,
  zOffset,
  ledStatusLine,
  lightsOn
}: {
  y: number
  zOffset: number
  ledStatusLine: string
  lightsOn: boolean
}) {
  const screenTex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#07111E'
      ctx.fillRect(0, 0, 512, 128)
      ctx.strokeStyle = '#38BDF8'
      ctx.lineWidth = 4
      ctx.strokeRect(6, 6, 500, 116)

      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)'
      for (let sy = 14; sy < 118; sy += 8) {
        ctx.fillRect(10, sy, 492, 2)
      }

      ctx.fillStyle = '#38BDF8'
      ctx.font = 'bold 20px monospace'
      ctx.fillText('SMART CAMPUS 3D - LAB AI', 24, 42)

      ctx.fillStyle = '#4ADE80'
      ctx.beginPath()
      ctx.arc(476, 35, 8, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#F8FAFC'
      ctx.font = 'bold 29px monospace'
      ctx.fillText(ledStatusLine, 24, 92)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }, [ledStatusLine])

  useEffect(() => {
    return () => {
      screenTex.dispose()
    }
  }, [screenTex])

  return (
    <group position={[0, y + 0.34, zOffset]} rotation={[-0.1, 0, 0]}>
      <mesh position={[-0.56, -0.22, 0]}>
        <boxGeometry args={[0.05, 0.32, 0.05]} />
        <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[0.56, -0.22, 0]}>
        <boxGeometry args={[0.05, 0.32, 0.05]} />
        <meshStandardMaterial color="#1E293B" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh castShadow>
        <boxGeometry args={[1.56, 0.44, 0.06]} />
        <meshStandardMaterial color="#0F172A" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.034]}>
        <planeGeometry args={[1.48, 0.37]} />
        <meshStandardMaterial
          map={screenTex}
          emissiveMap={screenTex}
          emissive="#FFFFFF"
          emissiveIntensity={lightsOn ? 1.2 : 0.72}
          roughness={0.22}
        />
      </mesh>
    </group>
  )
}

const BUILDING_WINDOW_PALETTE: Record<string, string> = {
  DORM: '#FDE68A',
  LAB_AI: '#BAE6FD',
  LIB: '#FEF3C7',
  HALL_A: '#FEF3C7',
  HALL_B: '#FEF3C7',
  HUB: '#FDBA74',
  CHARGER_STATION: '#FDBA74',
  OFFICE: '#FDE68A',
  MULTI: '#FDE68A'
}

function computeBuildingWindowGlow(
  buildingId: string,
  timeOfDay: number,
  lightsOn: boolean
): { color: string; intensity: number } {
  const color = BUILDING_WINDOW_PALETTE[buildingId] ?? '#FDE68A'
  if (!lightsOn) return { color, intensity: 0 }

  let ramp = 1
  if (timeOfDay >= 17.0 && timeOfDay < 18.8) {
    ramp = 0.55 + ((timeOfDay - 17.0) / 1.8) * 0.75
  } else if (timeOfDay < 6.9) {
    ramp = 1.05
  } else {
    ramp = 1.3
  }

  if (timeOfDay >= 21.5 && (buildingId === 'OFFICE' || buildingId === 'HALL_A' || buildingId === 'HALL_B')) {
    ramp *= 0.55
  } else if (buildingId === 'DORM' || buildingId === 'LAB_AI' || buildingId === 'LIB') {
    ramp *= 1.12
  }

  return { color, intensity: ramp }
}

function BuildingAssemblyMesh({
  building,
  nightMode,
  lightsOn,
  timeOfDay,
  ledStatusLine,
  isSelected,
  roadTool,
  activeRobotLivePosRef,
  onSelect
}: {
  building: BuildingDef
  nightMode: boolean
  lightsOn: boolean
  timeOfDay: number
  ledStatusLine: string
  isSelected: boolean
  roadTool: RoadToolMode
  activeRobotLivePosRef: React.MutableRefObject<THREE.Vector3>
  onSelect: () => void
}) {
  const groupRef = useRef<THREE.Group>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const opacityRef = useRef(1.0)
  const appliedOpacityRef = useRef(1.0)
  const appliedLabelDimRef = useRef(false)

  const { xMin, yMin, xMax, yMax } = getFootprintBounds(building)
  const w = Math.max(1.4, xMax - xMin + 0.92)
  const d = Math.max(1.4, yMax - yMin + 0.92)
  const cx = (xMin + xMax) / 2
  const cz = (yMin + yMax) / 2
  const h = building.height ?? 1.85
  const labRoofY = 0.08 + 0.881 * h
  const assembly = BUILDING_ASSEMBLIES[building.id] ?? { mainUrl: '/models/commercial/building-a.glb' }
  const zoneDot = ZONE_COLOR[building.zone] ?? '#0A84FF'
  const windowGlow = computeBuildingWindowGlow(building.id, timeOfDay, lightsOn)
  const gateDx = building.gate ? building.gate[0] - cx : 0
  const gateDz = building.gate ? building.gate[1] - cz : 1
  const gateSide: 'N' | 'S' | 'E' | 'W' =
    Math.abs(gateDx) > Math.abs(gateDz)
      ? gateDx > 0
        ? 'E'
        : 'W'
      : gateDz < 0
        ? 'N'
        : 'S'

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
    const live = activeRobotLivePosRef.current
    _bldgTarget.set(live.x, 0.45, live.z)
    const distToBuilding = Math.hypot(live.x - cx, live.z - cz)
    const camToTarget = camera.position.distanceTo(_bldgTarget)
    _bldgCenter.set(cx, h * 0.5, cz)
    const camToCenter = camera.position.distanceTo(_bldgCenter)
    const isOccluding =
      distToBuilding < 5.2 &&
      camToCenter < camToTarget &&
      segmentIntersectsBox3(camera.position, _bldgTarget, expandedBox)

    const targetOpacity = isOccluding ? 0.22 : 1.0
    opacityRef.current += (targetOpacity - opacityRef.current) * Math.min(1, delta * 10)
    const rawOp = opacityRef.current
    const op = Math.abs(rawOp - targetOpacity) < 0.004 ? targetOpacity : rawOp

    if (Math.abs(op - appliedOpacityRef.current) > 0.003) {
      appliedOpacityRef.current = op
      groupRef.current.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const m of mats) {
            if (m && 'opacity' in m && !m.userData?.keepTransparent) {
              m.opacity = op
              m.transparent = op < 0.99
              m.depthWrite = op >= 0.99
            }
          }
        }
      })
    }
    if (labelRef.current && appliedLabelDimRef.current !== isOccluding) {
      appliedLabelDimRef.current = isOccluding
      labelRef.current.style.opacity = isOccluding ? '0.25' : '1'
    }
  })

  return (
    <group
      ref={groupRef}
      position={[cx, 0, cz]}
      onClick={(e) => {
        if (roadTool !== 'none') return
        e.stopPropagation()
        onSelect()
      }}
      onPointerOver={(e) => {
        if (roadTool !== 'none') return
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[w + 0.22, 0.08, d + 0.22]} />
        <meshStandardMaterial color={nightMode ? '#1E293B' : '#E2E8F0'} roughness={0.82} />
      </mesh>

      {isSelected && <BuildingSelectionFrame w={w} d={d} nightMode={nightMode} />}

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
          windowGlowIntensity={windowGlow.intensity}
          windowGlowColor={windowGlow.color}
        />
        {assembly.extraUrl && assembly.extraOffset && (
          <NormalizedGlbModel
            url={assembly.extraUrl}
            position={
              building.id === 'LAB_AI'
                ? [0, labRoofY - 0.01, 0]
                : assembly.extraOffset
            }
            targetWidth={assembly.extraWidth}
            targetHeight={assembly.extraHeight}
          />
        )}
      </Suspense>

      {building.id === 'LAB_AI' && <LabHoloRing y={labRoofY + 0.24} />}
      <BuildingArchitectureDetails
        buildingId={building.id}
        w={w}
        h={h}
        d={d}
        gateSide={gateSide}
        lightsOn={lightsOn}
        windowGlowColor={windowGlow.color}
        zoneColor={zoneDot}
      />
      {building.id === 'LAB_AI' && (
        <LabRooftopLedBillboard
          y={labRoofY}
          zOffset={d * 0.42}
          ledStatusLine={ledStatusLine}
          lightsOn={lightsOn}
        />
      )}

      <Html position={[0, h + 0.62, 0]} center distanceFactor={18} zIndexRange={[10, 0]}>
        <div
          ref={labelRef}
          className="label-3d"
          style={{
            padding: '4px 10px',
            borderRadius: '999px',
            fontSize: '11px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: nightMode ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.76)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: isSelected
              ? `2px solid ${nightMode ? '#38BDF8' : '#0A84FF'}`
              : `1px solid ${nightMode ? 'rgba(148, 163, 184, 0.32)' : 'rgba(255, 255, 255, 0.88)'}`,
            color: nightMode ? '#F8FAFC' : '#111827',
            boxShadow: nightMode ? '0 8px 20px rgba(0, 0, 0, 0.4)' : '0 8px 20px rgba(15, 23, 42, 0.12)',
            transition: 'opacity 0.2s ease'
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '999px',
              backgroundColor: zoneDot,
              display: 'inline-block'
            }}
          />
          <span>{building.name}</span>
        </div>
      </Html>
    </group>
  )
}

function StreetLampGlb({
  pos,
  isDouble,
  lightsOn,
  bloomEnabled
}: {
  pos: [number, number]
  isDouble: boolean
  lightsOn: boolean
  bloomEnabled: boolean
}) {
  const lampUrl = isDouble ? '/models/roads/light-curved-double.glb' : '/models/roads/light-curved.glb'
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])

  return (
    <group position={[pos[0], 0, pos[1]]}>
      <Suspense fallback={null}>
        <NormalizedGlbModel url={lampUrl} targetHeight={1.28} />
      </Suspense>
      {isDouble && (
        <pointLight position={[0, 1.15, 0]} color="#FBBF24" intensity={lightsOn ? 2.6 : 0} distance={5.6} decay={2} />
      )}
      {lightsOn && (
        <>
          <mesh position={[0, 1.2, 0]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshBasicMaterial color="#FDE68A" />
          </mesh>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.45, 24]} />
            <meshBasicMaterial color="#F59E0B" transparent opacity={0.14} />
          </mesh>
          {bloomEnabled && (
            <sprite position={[0, 1.2, 0]} scale={[1.15, 1.15, 1]}>
              <spriteMaterial
                map={glowTex}
                color="#FBBF24"
                transparent
                opacity={0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          )}
        </>
      )}
    </group>
  )
}

function TrafficLightProp({
  pos,
  rotY,
  phase,
  lightsOn
}: {
  pos: [number, number]
  rotY: number
  phase: number
  lightsOn: boolean
}) {
  const redRef = useRef<THREE.Mesh>(null)
  const amberRef = useRef<THREE.Mesh>(null)
  const greenRef = useRef<THREE.Mesh>(null)
  const groundRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    const cycle = (clock.getElapsedTime() * 0.4 + phase) % 3
    const activeHex = cycle < 1.3 ? '#22C55E' : cycle < 1.8 ? '#F59E0B' : '#EF4444'
    if (greenRef.current) {
      (greenRef.current.material as THREE.MeshBasicMaterial).color.set(cycle < 1.3 ? '#22C55E' : '#14532D')
    }
    if (amberRef.current) {
      (amberRef.current.material as THREE.MeshBasicMaterial).color.set(cycle >= 1.3 && cycle < 1.8 ? '#F59E0B' : '#78350F')
    }
    if (redRef.current) {
      (redRef.current.material as THREE.MeshBasicMaterial).color.set(cycle >= 1.8 ? '#EF4444' : '#7F1D1D')
    }
    if (groundRef.current) {
      (groundRef.current.material as THREE.MeshBasicMaterial).color.set(activeHex)
    }
  })

  return (
    <group position={[pos[0], 0, pos[1]]} rotation={[0, rotY, 0]}>
      <Suspense fallback={null}>
        <NormalizedGlbModel url="/models/roads/traffic-light.glb" targetHeight={0.92} />
      </Suspense>
      <mesh ref={redRef} position={[0, 0.84, 0.06]}>
        <sphereGeometry args={[0.026, 8, 8]} />
        <meshBasicMaterial color="#7F1D1D" />
      </mesh>
      <mesh ref={amberRef} position={[0, 0.78, 0.06]}>
        <sphereGeometry args={[0.026, 8, 8]} />
        <meshBasicMaterial color="#78350F" />
      </mesh>
      <mesh ref={greenRef} position={[0, 0.72, 0.06]}>
        <sphereGeometry args={[0.028, 8, 8]} />
        <meshBasicMaterial color="#22C55E" />
      </mesh>
      {lightsOn && (
        <mesh ref={groundRef} position={[0, 0.032, 0.14]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.26, 16]} />
          <meshBasicMaterial color="#22C55E" transparent opacity={0.22} />
        </mesh>
      )}
    </group>
  )
}

function ExploredWave({ cells, nightMode }: { cells: [number, number][]; nightMode: boolean }) {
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
        <mesh key={`exp-${x}-${y}-${idx}`} position={[x, 0.033, y]}>
          <boxGeometry args={[0.74, 0.014, 0.74]} />
          <meshStandardMaterial
            color={nightMode ? '#0284C7' : '#38BDF8'}
            emissive="#38BDF8"
            emissiveIntensity={nightMode ? 0.52 : 0.25}
            transparent
            opacity={nightMode ? 0.42 : 0.3}
          />
        </mesh>
      ))}
    </group>
  )
}

function LidarRing({ radius }: { radius: number }) {
  const ringRef = useRef<THREE.Mesh>(null)
  const sweepRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ringRef.current) {
      const pulse = 0.96 + Math.sin(t * 3.2) * 0.04
      ringRef.current.scale.set(pulse, pulse, 1)
    }
    if (sweepRef.current) {
      sweepRef.current.rotation.z = -t * 1.9
    }
  })

  return (
    <group position={[0, 0.055, 0]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.06, radius, 48]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * 0.55 - 0.02, radius * 0.55, 40]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.32} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={sweepRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.15, radius - 0.06, 28, 1, 0, Math.PI / 3.5]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.16} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function RobotVehicleMesh({
  robot,
  showLidar,
  nightMode,
  lightsOn,
  bloomEnabled,
  isSelected,
  isDelivering,
  roadTool,
  stepDurationMs,
  isRunning,
  activeRobotLivePosRef,
  liveRegistryRef,
  onSelect
}: {
  robot: RobotState
  showLidar: boolean
  nightMode: boolean
  lightsOn: boolean
  bloomEnabled: boolean
  isSelected: boolean
  isDelivering: boolean
  roadTool: RoadToolMode
  stepDurationMs: number
  isRunning: boolean
  activeRobotLivePosRef: React.MutableRefObject<THREE.Vector3>
  liveRegistryRef: React.MutableRefObject<Record<string, [number, number]>>
  onSelect: () => void
}) {
  const posGroupRef = useRef<THREE.Group>(null)
  const rotGroupRef = useRef<THREE.Group>(null)
  const mountedRef = useRef(false)
  const segFrom = useRef(new THREE.Vector3(robot.pos[0], 0, robot.pos[1]))
  const segTo = useRef(new THREE.Vector3(robot.pos[0], 0, robot.pos[1]))
  const segStartMs = useRef(performance.now())
  const targetHeading = useRef(0)
  const prevPos = useRef(new THREE.Vector3(robot.pos[0], 0, robot.pos[1]))
  const speedRef = useRef(0)
  const turnRateRef = useRef(0)

  useEffect(() => {
    if (robot.path && robot.path.length >= 2) {
      const nextPt = robot.path.find((pt) => pt[0] !== robot.pos[0] || pt[1] !== robot.pos[1])
      if (nextPt) {
        const dx = nextPt[0] - robot.pos[0]
        const dz = nextPt[1] - robot.pos[1]
        if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
          targetHeading.current = Math.atan2(dx, dz)
          if (rotGroupRef.current && speedRef.current < 0.02) {
            rotGroupRef.current.rotation.y = targetHeading.current
          }
        }
      }
    }
  }, [robot.path, robot.pos])

  useEffect(() => {
    if (!posGroupRef.current) return
    if (!mountedRef.current) {
      posGroupRef.current.position.set(robot.pos[0], 0, robot.pos[1])
      segFrom.current.set(robot.pos[0], 0, robot.pos[1])
      segTo.current.set(robot.pos[0], 0, robot.pos[1])
      prevPos.current.set(robot.pos[0], 0, robot.pos[1])
      mountedRef.current = true
      if (isSelected) {
        activeRobotLivePosRef.current.copy(posGroupRef.current.position)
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
  }, [robot.pos[0], robot.pos[1], robot.id, isSelected, activeRobotLivePosRef])

  useFrame((_, delta) => {
    const safeDelta = Math.max(0.001, delta)
    if (posGroupRef.current) {
      const t = isRunning
        ? Math.min(1, (performance.now() - segStartMs.current) / Math.max(120, stepDurationMs))
        : 1
      posGroupRef.current.position.lerpVectors(segFrom.current, segTo.current, t)
      const moved = posGroupRef.current.position.distanceTo(prevPos.current)
      speedRef.current = moved / safeDelta
      prevPos.current.copy(posGroupRef.current.position)
      liveRegistryRef.current[robot.id] = [posGroupRef.current.position.x, posGroupRef.current.position.z]
      if (isSelected) {
        activeRobotLivePosRef.current.copy(posGroupRef.current.position)
      }
    }
    if (rotGroupRef.current) {
      const diff = targetHeading.current - rotGroupRef.current.rotation.y
      const wrapped = Math.atan2(Math.sin(diff), Math.cos(diff))
      turnRateRef.current = wrapped
      rotGroupRef.current.rotation.y += wrapped * Math.min(1, delta * 12)
    }
  })

  const batPct = Math.max(0, Math.min(100, Math.round(robot.battery)))

  return (
    <group
      ref={posGroupRef}
      onClick={(e) => {
        if (roadTool !== 'none') return
        e.stopPropagation()
        onSelect()
      }}
      onPointerOver={(e) => {
        if (roadTool !== 'none') return
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      <group ref={rotGroupRef}>
        <AutonomousRover3D
          color={robot.color}
          nightMode={nightMode}
          isDelivering={isDelivering}
          bloomEnabled={bloomEnabled}
          headlightsOn={lightsOn}
          speedRef={speedRef}
          turnRateRef={turnRateRef}
        />
      </group>

      <mesh position={[0, 0.042, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[isSelected ? 0.42 : 0.38, isSelected ? 0.56 : 0.46, 32]} />
        <meshBasicMaterial
          color={robot.color}
          transparent
          opacity={isSelected ? 0.92 : nightMode ? 0.65 : 0.45}
          side={THREE.DoubleSide}
        />
      </mesh>

      {showLidar && <LidarRing radius={robot.sensor_radius || 3} />}

      {isDelivering && (
        <Html position={[0, 1.38, 0]} center distanceFactor={15} zIndexRange={[25, 0]}>
          <div
            className="label-3d"
            style={{
              padding: '3px 9px',
              borderRadius: '999px',
              fontSize: '10px',
              fontWeight: 700,
              background: 'rgba(22, 163, 74, 0.92)',
              border: '1px solid rgba(134, 239, 172, 0.85)',
              color: '#FFFFFF',
              boxShadow: '0 6px 16px rgba(22, 163, 74, 0.38)'
            }}
          >
            Hoàn tất giao hàng
          </div>
        </Html>
      )}

      <Html position={[0, 0.96, 0]} center distanceFactor={16} zIndexRange={[20, 0]}>
        <div
          className="label-3d"
          style={{
            padding: '3px 9px',
            borderRadius: '999px',
            fontSize: '10.5px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: nightMode ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.8)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: `${isSelected ? '2px' : '1.5px'} solid ${robot.color}`,
            color: nightMode ? '#F8FAFC' : '#111827',
            boxShadow: isSelected
              ? `0 0 14px ${robot.color}`
              : '0 6px 16px rgba(0, 0, 0, 0.2)'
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
          <span>{`${robot.id} ${batPct}%`}</span>
          <span
            style={{
              width: 24,
              height: 4,
              borderRadius: '999px',
              background: nightMode ? 'rgba(51, 65, 85, 0.8)' : 'rgba(15, 23, 42, 0.14)',
              overflow: 'hidden',
              display: 'inline-block'
            }}
          >
            <span
              style={{
                width: `${batPct}%`,
                height: '100%',
                background: robot.color,
                display: 'block'
              }}
            />
          </span>
        </div>
      </Html>
    </group>
  )
}

function ObstacleGlbMesh({
  obstacle,
  nightMode,
  lightsOn,
  stepDurationMs,
  isRunning,
  liveRegistryRef
}: {
  obstacle: DynamicObstacle
  nightMode: boolean
  lightsOn: boolean
  stepDurationMs: number
  isRunning: boolean
  liveRegistryRef: React.MutableRefObject<Record<string, [number, number]>>
}) {
  const posGroupRef = useRef<THREE.Group>(null)
  const rotGroupRef = useRef<THREE.Group>(null)
  const leftBlinkerRef = useRef<THREE.Mesh>(null)
  const rightBlinkerRef = useRef<THREE.Mesh>(null)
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
      if (!isPedestrian && leftBlinkerRef.current && rightBlinkerRef.current) {
        const blinkOn = Math.sin(clock.getElapsedTime() * 14) > 0
        leftBlinkerRef.current.visible = wrapped > 0.14 && blinkOn
        rightBlinkerRef.current.visible = wrapped < -0.14 && blinkOn
      }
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
  const tagColor = isPedestrian ? '#EF4444' : '#F59E0B'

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
            <>
              <NormalizedGlbModel url="/models/cars/van.glb" targetHeight={0.62} />
              {lightsOn && (
                <>
                  <mesh position={[-0.14, 0.18, 0.34]}>
                    <boxGeometry args={[0.06, 0.04, 0.02]} />
                    <meshBasicMaterial color="#FEF08A" />
                  </mesh>
                  <mesh position={[0.14, 0.18, 0.34]}>
                    <boxGeometry args={[0.06, 0.04, 0.02]} />
                    <meshBasicMaterial color="#FEF08A" />
                  </mesh>
                  <mesh position={[-0.14, 0.18, -0.34]}>
                    <boxGeometry args={[0.06, 0.04, 0.02]} />
                    <meshBasicMaterial color="#EF4444" />
                  </mesh>
                  <mesh position={[0.14, 0.18, -0.34]}>
                    <boxGeometry args={[0.06, 0.04, 0.02]} />
                    <meshBasicMaterial color="#EF4444" />
                  </mesh>
                </>
              )}
              <mesh ref={leftBlinkerRef} position={[0.18, 0.22, 0.33]} visible={false}>
                <sphereGeometry args={[0.032, 8, 8]} />
                <meshBasicMaterial color="#F59E0B" />
              </mesh>
              <mesh ref={rightBlinkerRef} position={[-0.18, 0.22, 0.33]} visible={false}>
                <sphereGeometry args={[0.032, 8, 8]} />
                <meshBasicMaterial color="#F59E0B" />
              </mesh>
            </>
          )}
        </Suspense>
      </group>
      <Html position={[0, 1.0, 0]} center distanceFactor={16} zIndexRange={[15, 0]}>
        <div
          className="label-3d"
          style={{
            padding: '3px 8px',
            borderRadius: '999px',
            fontSize: '10px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            background: nightMode ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.82)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: `1px solid ${tagColor}`,
            color: nightMode ? '#F8FAFC' : '#111827'
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '999px',
              backgroundColor: tagColor,
              display: 'inline-block'
            }}
          />
          <span>{obstacle.name}</span>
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
              padding: '3px 9px',
              borderRadius: '999px',
              fontSize: '10px',
              fontWeight: 700,
              background: 'rgba(153, 27, 27, 0.85)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              border: '1px solid rgba(252, 165, 165, 0.6)',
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
      lineWidth={dashed ? 2.6 : 3.6}
      dashed={dashed}
      dashSize={0.35}
      gapSize={0.22}
    />
  )
}

function PathFlowParticles({
  points,
  color,
  bloomEnabled
}: {
  points: [number, number][]
  color: string
  bloomEnabled: boolean
}) {
  const orbsRef = useRef<(THREE.Mesh | null)[]>([])
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])

  useFrame(({ clock }) => {
    if (points.length < 2) return
    const segCount = points.length - 1
    const base = clock.getElapsedTime() * 0.42
    for (let i = 0; i < 3; i++) {
      const orb = orbsRef.current[i]
      if (!orb) continue
      const u = (base + i / 3) % 1
      const scaled = u * segCount
      const idx = Math.min(segCount - 1, Math.floor(scaled))
      const frac = scaled - idx
      const p0 = points[idx]
      const p1 = points[idx + 1]
      orb.position.set(
        p0[0] + (p1[0] - p0[0]) * frac,
        0.13,
        p0[1] + (p1[1] - p0[1]) * frac
      )
    }
  })

  if (points.length < 2) return null
  return (
    <group>
      {[0, 1, 2].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            orbsRef.current[idx] = el
          }}
        >
          <sphereGeometry args={[0.065, 10, 10]} />
          <meshBasicMaterial color={color} />
          {bloomEnabled && (
            <sprite scale={[0.38, 0.38, 1]}>
              <spriteMaterial
                map={glowTex}
                color={color}
                transparent
                opacity={0.58}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          )}
        </mesh>
      ))}
    </group>
  )
}

function DestinationBeacon({
  pos,
  color,
  bloomEnabled
}: {
  pos: [number, number]
  color: string
  bloomEnabled: boolean
}) {
  const ringRef = useRef<THREE.Mesh>(null)
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])

  useFrame(({ clock }) => {
    if (ringRef.current) {
      const t = (clock.getElapsedTime() * 1.3) % 1
      const s = 0.6 + t * 0.7
      ringRef.current.scale.set(s, s, 1)
      const mat = ringRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = (1 - t) * 0.7
    }
  })

  return (
    <group position={[pos[0], 0.05, pos[1]]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.24, 0.34, 28]} />
        <meshBasicMaterial color={color} transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.7, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.35} />
      </mesh>
      {bloomEnabled && (
        <sprite position={[0, 0.25, 0]} scale={[0.85, 0.85, 1]}>
          <spriteMaterial
            map={glowTex}
            color={color}
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      )}
    </group>
  )
}

function TrafficHeatmapLayer({ grid }: { grid: CellType[][] }) {
  const groupRef = useRef<THREE.Group>(null)
  const height = grid.length
  const width = grid[0]?.length ?? 24

  const tiles = useMemo(() => {
    const out: { x: number; y: number; color: string; baseOpacity: number }[] = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = grid[y][x]
        if (cell !== 'ROAD' && cell !== 'CROWDED' && cell !== 'CHARGER') continue
        const n = isRoadCell(grid, x, y - 1) ? 1 : 0
        const s = isRoadCell(grid, x, y + 1) ? 1 : 0
        const w = isRoadCell(grid, x - 1, y) ? 1 : 0
        const e = isRoadCell(grid, x + 1, y) ? 1 : 0
        const degree = n + s + w + e
        const nearCrowded =
          grid[y - 1]?.[x] === 'CROWDED' ||
          grid[y + 1]?.[x] === 'CROWDED' ||
          grid[y]?.[x - 1] === 'CROWDED' ||
          grid[y]?.[x + 1] === 'CROWDED'

        if (cell === 'CROWDED') {
          out.push({ x, y, color: '#EF4444', baseOpacity: 0.48 })
        } else if (degree >= 3) {
          out.push({ x, y, color: '#F59E0B', baseOpacity: 0.36 })
        } else if (nearCrowded || cell === 'CHARGER') {
          out.push({ x, y, color: '#10B981', baseOpacity: 0.24 })
        }
      }
    }
    return out
  }, [grid, height, width])

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    const pulse = 0.85 + Math.sin(clock.getElapsedTime() * 2.2) * 0.15
    groupRef.current.children.forEach((child, idx) => {
      const mesh = child as THREE.Mesh
      const mat = mesh.material as THREE.MeshBasicMaterial
      const tile = tiles[idx]
      if (mat && tile) {
        mat.opacity = tile.baseOpacity * pulse
      }
    })
  })

  return (
    <group ref={groupRef}>
      {tiles.map((t) => (
        <mesh key={`heat-${t.x}-${t.y}`} position={[t.x, 0.036, t.y]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.92, 0.92]} />
          <meshBasicMaterial color={t.color} transparent opacity={t.baseOpacity} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

function collectAndOrBranches(node: ComplexPlanTreeNode | undefined, acc: [number, number][][]) {
  if (!node) return
  if (node.type === 'OR' && node.outcomes) {
    for (const out of node.outcomes) {
      collectAndOrBranches(out, acc)
    }
  }
  if (node.type === 'AND' && node.outcomes) {
    for (const out of node.outcomes) {
      if (node.pos && out.pos) {
        acc.push([node.pos, out.pos])
      }
      collectAndOrBranches(out, acc)
    }
  }
  if (node.next) {
    if (node.pos && node.next.pos) {
      acc.push([node.pos, node.next.pos])
    }
    collectAndOrBranches(node.next, acc)
  }
}

function Complex3DHologramLayer({
  overlay,
  bloomEnabled
}: {
  overlay: ComplexOverlayState
  bloomEnabled: boolean
}) {
  const { mode, data, stepIdx, selectedBranchIdx } = overlay

  const andOrSegments = useMemo(() => {
    const segs: [number, number][][] = []
    if (mode === 'and_or' && data.plan_tree) {
      collectAndOrBranches(data.plan_tree, segs)
    }
    return segs
  }, [mode, data])

  if (mode === 'and_or') {
    const slipperyTiles: [number, number][] = [
      [10, 3], [11, 3], [12, 3],
      [10, 4], [11, 4], [12, 4],
      [10, 5], [11, 5], [12, 5]
    ]
    return (
      <group>
        {slipperyTiles.map(([sx, sy]) => (
          <mesh key={`slip-${sx}-${sy}`} position={[sx, 0.042, sy]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.88, 0.88]} />
            <meshBasicMaterial color="#F59E0B" transparent opacity={0.34} depthWrite={false} />
          </mesh>
        ))}
        {data.path && data.path.length >= 2 && (
          <PathLine points={data.path} color="#22C55E" yOffset={0.16} />
        )}
        {andOrSegments.map((seg, idx) => (
          <PathLine key={`ao-seg-${idx}`} points={seg} color="#F59E0B" dashed yOffset={0.19} />
        ))}
        <DestinationBeacon pos={[11, 5]} color="#22C55E" bloomEnabled={bloomEnabled} />
      </group>
    )
  }

  if (mode === 'sensorless') {
    const trace = data.belief_trace ?? []
    const activeBelief = trace[stepIdx]?.belief ?? data.initial_belief ?? []
    return (
      <group>
        {activeBelief.map(([bx, by], idx) => (
          <group key={`bel-${bx}-${by}-${idx}`} position={[bx, 0, by]}>
            <mesh position={[0, 0.48, 0]}>
              <boxGeometry args={[0.68, 0.92, 0.68]} />
              <meshStandardMaterial
                color="#A855F7"
                emissive="#A855F7"
                emissiveIntensity={0.65}
                transparent
                opacity={0.34}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.32, 0.44, 24]} />
              <meshBasicMaterial color="#C084FC" transparent opacity={0.85} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 1.05, 0]}>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshBasicMaterial color="#E9D5FF" />
            </mesh>
          </group>
        ))}
        <DestinationBeacon pos={[5, 4]} color="#22C55E" bloomEnabled={bloomEnabled} />
      </group>
    )
  }

  const branches = data.plan_tree?.branches ?? []
  const activeBelief =
    branches[selectedBranchIdx]?.belief ??
    data.belief_trace?.[0]?.belief ??
    data.initial_belief ??
    []

  return (
    <group>
      {activeBelief.map(([px, py], idx) => (
        <group key={`po-${px}-${py}-${idx}`} position={[px, 0, py]}>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.64, 0.8, 0.64]} />
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#0EA5E9"
              emissiveIntensity={0.65}
              transparent
              opacity={0.34}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.32, 0.42, 24]} />
            <meshBasicMaterial color="#7DD3FC" transparent opacity={0.85} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {data.path && data.path.length >= 2 && (
        <PathLine points={data.path} color="#38BDF8" yOffset={0.16} />
      )}
      <DestinationBeacon pos={[11, 3]} color="#38BDF8" bloomEnabled={bloomEnabled} />
    </group>
  )
}

interface SolarState {
  bgColor: string
  fogNear: number
  fogFar: number
  sunPos: [number, number, number]
  sunColor: string
  sunIntensity: number
  rimColor: string
  rimIntensity: number
  ambientIntensity: number
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  envTopColor: string
  envTopIntensity: number
  envSunColor: string
  envSunIntensity: number
  lightsOn: boolean
  isDarkEnv: boolean
  showStars: boolean
  showSky: boolean
  turbidity: number
  rayleigh: number
  exposure: number
}

function lerpColorHex(hexA: string, hexB: string, t: number): string {
  const c = new THREE.Color(hexA)
  c.lerp(new THREE.Color(hexB), Math.max(0, Math.min(1, t)))
  return `#${c.getHexString()}`
}

function computeSolarState(timeOfDay: number, isRain: boolean): SolarState {
  const clamped = Math.max(6, Math.min(23, timeOfDay))
  const showSky = !isRain && clamped >= 6 && clamped < 18.6
  const showStars = !isRain && clamped >= 18.6
  const lightsOn = clamped < 6.9 || clamped >= 17.0 || isRain
  const isDarkEnv = clamped >= 18.3 || isRain

  let bgColor = '#DCE6F2'
  let sunColor = '#FFFBEB'
  let sunIntensity = 1.48
  let ambientIntensity = 0.72
  let rimColor = '#BAE6FD'
  let rimIntensity = 0.42
  let envTopColor = '#E0F2FE'
  let envTopIntensity = 1.8
  let envSunColor = '#FEF3C7'
  let envSunIntensity = 2.6
  let turbidity = 4.2
  let rayleigh = 1.1
  let exposure = 1.12

  if (clamped < 8) {
    const t = (clamped - 6) / 2
    bgColor = lerpColorHex('#F4B896', '#DCE6F2', t)
    sunColor = lerpColorHex('#FDBA74', '#FFFBEB', t)
    sunIntensity = 1.25 + t * 0.23
    ambientIntensity = 0.56 + t * 0.16
    turbidity = 6.8 - t * 2.6
    rayleigh = 2.0 - t * 0.9
  } else if (clamped < 16) {
    bgColor = '#DCE6F2'
    sunColor = '#FFFBEB'
    sunIntensity = 1.48
    ambientIntensity = 0.72
  } else if (clamped < 18) {
    const t = (clamped - 16) / 2
    bgColor = lerpColorHex('#DCE6F2', '#E8A87C', t)
    sunColor = lerpColorHex('#FFFBEB', '#FB923C', t)
    sunIntensity = 1.48 + t * 0.37
    ambientIntensity = 0.72 - t * 0.2
    rimColor = lerpColorHex('#BAE6FD', '#F472B6', t)
    envTopColor = lerpColorHex('#E0F2FE', '#FDBA74', t)
    envSunColor = lerpColorHex('#FEF3C7', '#FDE68A', t)
    turbidity = 4.2 + t * 4.3
    rayleigh = 1.1 + t * 1.5
    exposure = 1.12 + t * 0.04
  } else if (clamped < 19.5) {
    const t = (clamped - 18) / 1.5
    bgColor = lerpColorHex('#E8A87C', '#060B14', t)
    sunColor = lerpColorHex('#FB923C', '#93C5FD', t)
    sunIntensity = 1.85 - t * 1.33
    ambientIntensity = 0.52 - t * 0.18
    rimColor = lerpColorHex('#F472B6', '#38BDF8', t)
    rimIntensity = 0.42 - t * 0.17
    envTopColor = lerpColorHex('#FDBA74', '#38BDF8', t)
    envTopIntensity = 1.4 - t * 0.95
    envSunColor = lerpColorHex('#FDE68A', '#93C5FD', t)
    envSunIntensity = 2.6 - t * 2.0
    exposure = 1.15 - t * 0.1
  } else {
    bgColor = '#060B14'
    sunColor = '#93C5FD'
    sunIntensity = 0.52
    ambientIntensity = 0.34
    rimColor = '#38BDF8'
    rimIntensity = 0.25
    envTopColor = '#38BDF8'
    envTopIntensity = 0.45
    envSunColor = '#93C5FD'
    envSunIntensity = 0.6
    exposure = 1.05
  }

  if (isRain) {
    bgColor = lerpColorHex(bgColor, '#1B263B', 0.8)
    sunColor = '#94A3B8'
    sunIntensity = 0.62
    ambientIntensity = 0.42
    rimColor = '#38BDF8'
    rimIntensity = 0.25
    envTopColor = '#64748B'
    envTopIntensity = 0.7
    envSunColor = '#94A3B8'
    envSunIntensity = 0.85
    exposure = 1.05
  }

  const sunT = Math.max(0, Math.min(1, (clamped - 6) / 12.5))
  const sunAz = -0.22 - sunT * (Math.PI * 0.82)
  const sunPos: [number, number, number] =
    clamped < 18.6 && !isRain
      ? [
          11.5 + Math.cos(sunAz) * 26.5,
          3.6 + Math.sin(sunT * Math.PI) * 14.5,
          7.2 + Math.sin(sunAz) * 26.5
        ]
      : [18, 26, 16]

  return {
    bgColor,
    fogNear: isRain ? 24 : isDarkEnv ? 34 : 36,
    fogFar: isRain ? 62 : isDarkEnv ? 72 : 80,
    sunPos,
    sunColor,
    sunIntensity,
    rimColor,
    rimIntensity,
    ambientIntensity,
    hemiSky: clamped >= 16.2 && clamped < 18.6 && !isRain ? '#FDBA74' : isDarkEnv ? '#334155' : '#FFF7ED',
    hemiGround: isDarkEnv ? '#0F172A' : '#94A3B8',
    hemiIntensity: isDarkEnv ? 0.38 : 0.65,
    envTopColor,
    envTopIntensity,
    envSunColor,
    envSunIntensity,
    lightsOn,
    isDarkEnv,
    showStars,
    showSky,
    turbidity,
    rayleigh,
    exposure
  }
}

const TRAIL_POINTS_MAX = 28

function RobotLightTrail({
  robotId,
  color,
  nightMode,
  liveRegistryRef
}: {
  robotId: string
  color: string
  nightMode: boolean
  liveRegistryRef: React.MutableRefObject<Record<string, [number, number]>>
}) {
  const geomRef = useRef<THREE.BufferGeometry>(null)
  const historyRef = useRef<[number, number][]>([])
  const trailTex = useMemo(() => createTrailFadeTexture(), [])

  const { positions, uvs, indices } = useMemo(() => {
    const pos = new Float32Array(TRAIL_POINTS_MAX * 2 * 3)
    const uv = new Float32Array(TRAIL_POINTS_MAX * 2 * 2)
    const idx: number[] = []
    for (let i = 0; i < TRAIL_POINTS_MAX - 1; i++) {
      const a = i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      idx.push(a, c, b, b, c, d)
    }
    return { positions: pos, uvs: uv, indices: idx }
  }, [])

  useFrame(() => {
    const live = liveRegistryRef.current[robotId]
    if (!live || !geomRef.current) return
    const [lx, lz] = live
    const hist = historyRef.current

    if (hist.length === 0) {
      hist.push([lx, lz], [lx, lz])
    } else {
      const last = hist[hist.length - 1]
      const dist = Math.hypot(lx - last[0], lz - last[1])
      if (dist > 3.2) {
        hist.length = 0
        hist.push([lx, lz], [lx, lz])
      } else if (dist >= 0.06) {
        hist.push([lx, lz])
        if (hist.length > TRAIL_POINTS_MAX) {
          hist.shift()
        }
      }
    }

    const posAttr = geomRef.current.getAttribute('position') as THREE.BufferAttribute
    const uvAttr = geomRef.current.getAttribute('uv') as THREE.BufferAttribute
    const posArr = posAttr.array as Float32Array
    const uvArr = uvAttr.array as Float32Array
    const count = hist.length

    for (let i = 0; i < TRAIL_POINTS_MAX; i++) {
      const sampleIdx = Math.min(count - 1, Math.max(0, i - (TRAIL_POINTS_MAX - count)))
      const [px, pz] = hist[sampleIdx]
      const prev = hist[Math.max(0, sampleIdx - 1)]
      const next = hist[Math.min(count - 1, sampleIdx + 1)]
      let dx = next[0] - prev[0]
      let dz = next[1] - prev[1]
      const len = Math.hypot(dx, dz)
      if (len < 0.001) {
        dx = 0
        dz = 1
      } else {
        dx /= len
        dz /= len
      }
      const nx = -dz
      const nz = dx
      const u = i / (TRAIL_POINTS_MAX - 1)
      const halfW = 0.015 + u * 0.13

      const vBase = i * 6
      posArr[vBase] = px + nx * halfW
      posArr[vBase + 1] = 0.068
      posArr[vBase + 2] = pz + nz * halfW
      posArr[vBase + 3] = px - nx * halfW
      posArr[vBase + 4] = 0.068
      posArr[vBase + 5] = pz - nz * halfW

      const uvBase = i * 4
      uvArr[uvBase] = u
      uvArr[uvBase + 1] = 0
      uvArr[uvBase + 2] = u
      uvArr[uvBase + 3] = 1
    }

    posAttr.needsUpdate = true
    uvAttr.needsUpdate = true
  })

  return (
    <mesh frustumCulled={false}>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-uv" args={[uvs, 2]} />
        <bufferAttribute attach="index" args={[new Uint16Array(indices), 1]} />
      </bufferGeometry>
      <meshBasicMaterial
        map={trailTex}
        color={color}
        transparent
        opacity={nightMode ? 0.92 : 0.68}
        blending={nightMode ? THREE.AdditiveBlending : THREE.NormalBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

function ShadowBakeController({
  isRunning,
  timeOfDay,
  dynamicBlocksCount
}: {
  isRunning: boolean
  timeOfDay: number
  dynamicBlocksCount: number
}) {
  const { gl } = useThree()
  const elapsedRef = useRef(0)

  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    const t1 = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true
    }, 600)
    const t2 = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true
    }, 1500)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [gl])

  useEffect(() => {
    gl.shadowMap.needsUpdate = true
  }, [gl, timeOfDay, dynamicBlocksCount])

  useFrame((_, delta) => {
    if (!isRunning) return
    elapsedRef.current += delta
    if (elapsedRef.current >= 0.08) {
      elapsedRef.current = 0
      gl.shadowMap.needsUpdate = true
    }
  })

  return null
}

export const CampusScene3D: React.FC<CampusScene3DProps> = ({
  grid,
  buildings,
  robots,
  obstacles,
  dynamicBlocks,
  showExplored,
  showLidar,
  showHeatmap,
  atmosphere,
  timeOfDay,
  ledStatusLine,
  bloomEnabled,
  roadTool,
  autoOrbit,
  selectedRobotId,
  selectedEntity,
  complexOverlay,
  focusTargetPos,
  deliveringRobots,
  cameraPreset,
  cameraSeq,
  stepDurationMs,
  isRunning,
  onUserCameraInteract,
  onUserCameraInteractEnd,
  onRoadCellClick,
  onSelectBuilding,
  onSelectRobot
}) => {
  const initialRobot = robots.find((r) => r.id === selectedRobotId) ?? robots[0]
  const activeRobotLivePosRef = useRef(
    new THREE.Vector3(initialRobot?.pos[0] ?? 11, 0, initialRobot?.pos[1] ?? 3)
  )
  const liveRegistryRef = useRef<Record<string, [number, number]>>({})

  const isRain = atmosphere === 'rain'
  const solar = useMemo(() => computeSolarState(timeOfDay, isRain), [timeOfDay, isRain])
  const { isDarkEnv, lightsOn } = solar
  const cloudAtmo: AtmosphereMode = isRain
    ? 'rain'
    : timeOfDay >= 16.5 && timeOfDay < 18.6
      ? 'sunset'
      : 'morning'

  useEffect(() => {
    const win = window as unknown as { __getAgentPositions?: () => Record<string, [number, number]> }
    win.__getAgentPositions = () => ({ ...liveRegistryRef.current })
    const warmTimer = window.setTimeout(() => {
      prewarmCampusTextures()
    }, 120)
    return () => {
      window.clearTimeout(warmTimer)
      delete win.__getAgentPositions
    }
  }, [])

  const safeTrees = useMemo(
    () =>
      TREE_ITEMS.filter(
        (t) =>
          isSafeGrass(grid, buildings, t.pos[0], t.pos[1]) &&
          Math.hypot(t.pos[0] - 15.5, t.pos[1] - 6.5) > 0.85
      ),
    [grid, buildings]
  )

  const safeBushes = useMemo(
    () =>
      BUSH_ITEMS.filter(
        (b) =>
          isSafeGrass(grid, buildings, b.pos[0], b.pos[1]) &&
          Math.hypot(b.pos[0] - 15.5, b.pos[1] - 6.5) > 0.85
      ),
    [grid, buildings]
  )

  const safeLandmarks = useMemo(
    () =>
      CAMPUS_LANDMARK_PROPS.filter((p) => {
        if (!p.isStudent) return true
        return (
          isSafeGrass(grid, buildings, p.pos[0], p.pos[2]) &&
          Math.hypot(p.pos[0] - 15.5, p.pos[2] - 6.5) > 0.78
        )
      }),
    [grid, buildings]
  )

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
        cursor: roadTool !== 'none' ? 'crosshair' : 'grab'
      }}
    >
      <Canvas
        shadows
        dpr={[1, 1.35]}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: solar.exposure
        }}
        style={{ width: '100%', height: '100%', display: 'block' }}
        camera={{ position: [21.5, 20.2, 23.2], fov: 35, near: 0.1, far: 140 }}
      >
        <color attach="background" args={[solar.bgColor]} />
        <fog attach="fog" args={[solar.bgColor, solar.fogNear, solar.fogFar]} />

        {solar.showSky && (
          <Sky
            distance={450}
            sunPosition={solar.sunPos}
            turbidity={solar.turbidity}
            rayleigh={solar.rayleigh}
            mieCoefficient={0.01}
            mieDirectionalG={0.84}
          />
        )}

        <Environment resolution={128} frames={1}>
          <Lightformer
            form="rect"
            intensity={1.2}
            color="#E0F2FE"
            scale={[24, 12, 1]}
            position={[0, 18, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="circle"
            intensity={1.8}
            color="#FEF3C7"
            scale={6}
            position={[18, 22, 16]}
          />
          <Lightformer
            form="rect"
            intensity={0.6}
            color="#BAE6FD"
            scale={[18, 6, 1]}
            position={[-16, 10, -14]}
            rotation={[0, Math.PI / 4, 0]}
          />
        </Environment>

        <ambientLight intensity={solar.ambientIntensity} />
        <hemisphereLight args={[solar.hemiSky, solar.hemiGround, solar.hemiIntensity]} />
        <directionalLight
          position={solar.sunPos}
          intensity={solar.sunIntensity}
          color={solar.sunColor}
          castShadow
          shadow-mapSize={[1536, 1536]}
          shadow-camera-left={-22}
          shadow-camera-right={24}
          shadow-camera-top={22}
          shadow-camera-bottom={-22}
          shadow-camera-near={1}
          shadow-camera-far={75}
          shadow-bias={-0.0004}
        />
        <directionalLight
          position={[-14, 16, -12]}
          intensity={solar.rimIntensity}
          color={solar.rimColor}
        />

        {solar.showStars && <NightAtmosphereStars />}
        <CelestialSunMoon timeOfDay={timeOfDay} isRain={isRain} />
        <CampusClouds atmosphere={cloudAtmo} nightMode={isDarkEnv && !isRain} />
        {isRain && <RainEffect />}

        <CampusPatrolDrone lightsOn={lightsOn} bloomEnabled={bloomEnabled} />

        <ShadowBakeController
          isRunning={isRunning}
          timeOfDay={timeOfDay}
          dynamicBlocksCount={dynamicBlocks.length}
        />

        <CameraRig
          preset={cameraPreset}
          cameraSeq={cameraSeq}
          buildings={buildings}
          activeRobotLivePosRef={activeRobotLivePosRef}
          focusTargetPos={focusTargetPos}
          autoOrbit={autoOrbit}
          onUserCameraInteract={onUserCameraInteract}
          onUserCameraInteractEnd={onUserCameraInteractEnd}
        />

        <CampusHorizonBackdrop
          timeOfDay={timeOfDay}
          isRain={isRain}
          nightMode={isDarkEnv}
          lightsOn={lightsOn}
        />

        <CampusGroundAndRoads
          grid={grid}
          buildings={buildings}
          nightMode={isDarkEnv}
          isRain={isRain}
          bloomEnabled={bloomEnabled}
          roadTool={roadTool}
          onRoadCellClick={onRoadCellClick}
        />

        <CampusWeatherGroundFX isRain={isRain} timeOfDay={timeOfDay} lightsOn={lightsOn} />

        {showHeatmap && <TrafficHeatmapLayer grid={grid} />}
        {complexOverlay && <Complex3DHologramLayer overlay={complexOverlay} bloomEnabled={bloomEnabled} />}

        <CentralReflectingFountain pos={[15.5, 6.5]} nightMode={isDarkEnv} />
        <ScenicCampusPond nightMode={isDarkEnv} />
        <CampusFlagpole windy={isRain} />
        <UniversityMainGate lightsOn={lightsOn} />
        <GlassBusShelter lightsOn={lightsOn} />
        <SolarChargerCanopy lightsOn={lightsOn} robots={robots} />
        <HubDispatchConveyor />
        <ParkBench pos={[14.75, 0, 5.95]} rotY={0.4} />
        <ParkBench pos={[16.25, 0, 7.05]} rotY={-2.7} />
        <RoadEdgeLedStuds grid={grid} lightsOn={lightsOn} />
        <CampusFireflies active={lightsOn && !isRain} />
        <SunsetDriftingLeaves active={timeOfDay >= 15.8 && timeOfDay < 18.6 && !isRain} />

        {buildings.map((b) => (
          <BuildingAssemblyMesh
            key={b.id}
            building={b}
            nightMode={isDarkEnv}
            lightsOn={lightsOn}
            timeOfDay={timeOfDay}
            ledStatusLine={ledStatusLine}
            isSelected={selectedEntity?.kind === 'building' && selectedEntity.id === b.id}
            roadTool={roadTool}
            activeRobotLivePosRef={activeRobotLivePosRef}
            onSelect={() => onSelectBuilding(b)}
          />
        ))}

        <Suspense fallback={null}>
          {safeTrees.map((t, idx) => (
            <SwayingTree key={`tree-${idx}`} pos={[t.pos[0], 0, t.pos[1]]} phase={idx} windy={isRain}>
              <NormalizedGlbModel url={t.url} position={[0, 0, 0]} targetHeight={t.h} />
            </SwayingTree>
          ))}
          {safeBushes.map((b, idx) => (
            <NormalizedGlbModel
              key={`bush-${idx}`}
              url={b.url}
              position={[b.pos[0], 0, b.pos[1]]}
              targetHeight={b.h}
              castShadow={false}
            />
          ))}
          {safeLandmarks.map((p, idx) =>
            p.isStudent ? (
              <LivingStudentProp key={`prop-${idx}`} pos={p.pos} rotY={p.rotY} phase={idx}>
                <NormalizedGlbModel
                  url={p.url}
                  position={[0, 0, 0]}
                  targetHeight={p.h}
                />
              </LivingStudentProp>
            ) : (
              <NormalizedGlbModel
                key={`prop-${idx}`}
                url={p.url}
                position={p.pos}
                rotation={[0, p.rotY, 0]}
                targetHeight={p.h}
              />
            )
          )}
          {STOP_SIGN_POSITIONS.map((s, idx) => (
            <NormalizedGlbModel
              key={`sign-${idx}`}
              url="/models/roads/road-sign-stop.glb"
              position={[s.pos[0], 0, s.pos[1]]}
              rotation={[0, s.rotY, 0]}
              targetHeight={0.62}
            />
          ))}
        </Suspense>

        {TRAFFIC_LIGHT_POSITIONS.map((tl, idx) => (
          <TrafficLightProp
            key={`tl-${idx}`}
            pos={tl.pos}
            rotY={tl.rotY}
            phase={tl.phase}
            lightsOn={lightsOn}
          />
        ))}

        {LAMP_POSITIONS.map((item, idx) => (
          <StreetLampGlb
            key={`lamp-${idx}`}
            pos={item.pos}
            isDouble={item.isDouble}
            lightsOn={lightsOn}
            bloomEnabled={bloomEnabled}
          />
        ))}

        {showExplored && allExplored.length > 0 && <ExploredWave cells={allExplored} nightMode={isDarkEnv} />}

        {robots.map((r) => (
          <React.Fragment key={`paths-${r.id}`}>
            {r.path && r.path.length > 1 && (
              <>
                <PathLine points={r.path} color={r.color} yOffset={0.08} />
                <PathFlowParticles points={r.path} color={r.color} bloomEnabled={bloomEnabled} />
                <DestinationBeacon pos={r.path[r.path.length - 1]} color={r.color} bloomEnabled={bloomEnabled} />
              </>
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
            nightMode={isDarkEnv}
            lightsOn={lightsOn}
            stepDurationMs={stepDurationMs}
            isRunning={isRunning}
            liveRegistryRef={liveRegistryRef}
          />
        ))}

        {robots.map((r) => (
          <React.Fragment key={`robot-unit-${r.id}`}>
            <RobotLightTrail
              robotId={r.id}
              color={r.color}
              nightMode={isDarkEnv}
              liveRegistryRef={liveRegistryRef}
            />
            <RobotVehicleMesh
              robot={r}
              showLidar={showLidar}
              nightMode={isDarkEnv}
              lightsOn={lightsOn}
              bloomEnabled={bloomEnabled}
              isSelected={r.id === selectedRobotId}
              isDelivering={Boolean(deliveringRobots[r.id])}
              roadTool={roadTool}
              stepDurationMs={stepDurationMs}
              isRunning={isRunning}
              activeRobotLivePosRef={activeRobotLivePosRef}
              liveRegistryRef={liveRegistryRef}
              onSelect={() => onSelectRobot(r.id)}
            />
          </React.Fragment>
        ))}
      </Canvas>
    </div>
  )
}
