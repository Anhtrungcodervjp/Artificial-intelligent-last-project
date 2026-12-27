import React, { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createGlowSpriteTexture } from './ProceduralTextures'

interface AutonomousRover3DProps {
  color: string
  nightMode: boolean
  isDelivering?: boolean
  bloomEnabled?: boolean
  headlightsOn?: boolean
  speedRef?: React.MutableRefObject<number>
  turnRateRef?: React.MutableRefObject<number>
}

const WHEEL_POSITIONS: [number, number, number][] = [
  [-0.245, 0.075, 0.215],
  [0.245, 0.075, 0.215],
  [-0.255, 0.075, 0],
  [0.255, 0.075, 0],
  [-0.245, 0.075, -0.215],
  [0.245, 0.075, -0.215]
]

export const AutonomousRover3D: React.FC<AutonomousRover3DProps> = ({
  color,
  nightMode,
  isDelivering = false,
  bloomEnabled = true,
  headlightsOn,
  speedRef,
  turnRateRef
}) => {
  const chassisRef = useRef<THREE.Group>(null)
  const lidarDomeRef = useRef<THREE.Group>(null)
  const lidPivotRef = useRef<THREE.Group>(null)
  const wheelRefs = useRef<(THREE.Group | null)[]>([])
  const glowTex = useMemo(() => createGlowSpriteTexture(), [])

  const lightsActive = headlightsOn ?? nightMode
  const bloomScale = bloomEnabled ? 1.25 : 0.8

  useFrame(({ clock }, delta) => {
    const speed = speedRef?.current ?? 0
    const turnRate = turnRateRef?.current ?? 0
    const t = clock.getElapsedTime()

    if (lidarDomeRef.current) {
      lidarDomeRef.current.rotation.y += delta * 5.2
    }

    const wheelSpin = speed * delta * 11.5
    for (let i = 0; i < wheelRefs.current.length; i++) {
      const wheel = wheelRefs.current[i]
      if (wheel) {
        wheel.rotation.x += wheelSpin
      }
    }

    if (lidPivotRef.current) {
      const targetAngle = isDelivering ? -0.88 : 0
      lidPivotRef.current.rotation.x += (targetAngle - lidPivotRef.current.rotation.x) * Math.min(1, delta * 6)
    }

    if (chassisRef.current) {
      const bob = speed > 0.05 ? Math.sin(t * 16) * 0.008 * Math.min(1, speed) : Math.sin(t * 2.2) * 0.002
      chassisRef.current.position.y = bob
      const targetBank = Math.max(-0.09, Math.min(0.09, -turnRate * 0.14))
      chassisRef.current.rotation.z += (targetBank - chassisRef.current.rotation.z) * Math.min(1, delta * 10)
    }
  })

  return (
    <group>
      {WHEEL_POSITIONS.map((pos, idx) => (
        <group
          key={`wheel-${idx}`}
          position={pos}
          ref={(el) => {
            wheelRefs.current[idx] = el
          }}
        >
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, 0.054, 18]} />
            <meshStandardMaterial color="#1A202C" roughness={0.86} metalness={0.08} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.046, 0.046, 0.058, 14]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.24} metalness={0.84} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.019, 0.019, 0.062, 10]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.35 * bloomScale}
              roughness={0.3}
            />
          </mesh>
        </group>
      ))}

      {[-0.195, 0.195].map((rx, idx) => (
        <group key={`rocker-${idx}`} position={[rx, 0.095, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.036, 0.032, 0.48]} />
            <meshStandardMaterial color="#1E293B" roughness={0.42} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.04, 0.12]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[0.026, 0.026, 0.14]} />
            <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.04, -0.12]} rotation={[-0.45, 0, 0]}>
            <boxGeometry args={[0.026, 0.026, 0.14]} />
            <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.6} />
          </mesh>
        </group>
      ))}

      <group ref={chassisRef}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 0.07, 0.62]} />
          <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.5} />
        </mesh>

        <mesh position={[0, 0.13, 0.325]} castShadow>
          <boxGeometry args={[0.4, 0.065, 0.055]} />
          <meshStandardMaterial color="#0F172A" roughness={0.48} metalness={0.52} />
        </mesh>
        <mesh position={[0, 0.13, -0.325]} castShadow>
          <boxGeometry args={[0.4, 0.065, 0.055]} />
          <meshStandardMaterial color="#0F172A" roughness={0.48} metalness={0.52} />
        </mesh>

        <mesh position={[0, 0.23, 0.01]} castShadow receiveShadow>
          <boxGeometry args={[0.41, 0.15, 0.59]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.24} metalness={0.26} />
        </mesh>

        <mesh position={[0, 0.22, 0.308]} rotation={[-0.22, 0, 0]} castShadow>
          <boxGeometry args={[0.38, 0.12, 0.045]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.26} metalness={0.32} />
        </mesh>

        <group position={[0, 0.275, -0.02]}>
          <mesh castShadow>
            <boxGeometry args={[0.21, 0.07, 0.26]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.62} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.036, 0]}>
            <boxGeometry args={[0.055, 0.008, 0.265]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.35} metalness={0.18} />
          </mesh>
        </group>

        <group ref={lidPivotRef} position={[0, 0.31, -0.265]}>
          <mesh position={[0, 0.015, 0.245]} castShadow receiveShadow>
            <boxGeometry args={[0.37, 0.06, 0.49]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.2} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.048, 0.245]} castShadow>
            <boxGeometry args={[0.32, 0.018, 0.42]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.28} metalness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.245]}>
            <boxGeometry args={[0.386, 0.024, 0.506]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={(lightsActive ? 0.85 : 0.35) * bloomScale}
              roughness={0.25}
              metalness={0.3}
            />
          </mesh>
        </group>

        <mesh position={[0, 0.335, -0.265]}>
          <boxGeometry args={[0.24, 0.022, 0.026]} />
          <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.75} />
        </mesh>

        <mesh position={[0, 0.255, 0.312]}>
          <boxGeometry args={[0.26, 0.032, 0.022]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={(lightsActive ? 1.85 : 1.0) * bloomScale}
            roughness={0.15}
          />
        </mesh>

        {bloomEnabled && lightsActive && (
          <sprite position={[0, 0.255, 0.34]} scale={[0.52, 0.22, 1]}>
            <spriteMaterial
              map={glowTex}
              color={color}
              transparent
              opacity={0.62}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        )}

        <mesh position={[-0.145, 0.195, 0.325]}>
          <boxGeometry args={[0.068, 0.032, 0.022]} />
          <meshStandardMaterial
            color="#FEF9C3"
            emissive="#FDE047"
            emissiveIntensity={(lightsActive ? 1.9 : 0.7) * bloomScale}
          />
        </mesh>
        <mesh position={[0.145, 0.195, 0.325]}>
          <boxGeometry args={[0.068, 0.032, 0.022]} />
          <meshStandardMaterial
            color="#FEF9C3"
            emissive="#FDE047"
            emissiveIntensity={(lightsActive ? 1.9 : 0.7) * bloomScale}
          />
        </mesh>

        {lightsActive && (
          <>
            <mesh position={[-0.145, 0.16, 0.58]} rotation={[-Math.PI / 2 - 0.12, 0, 0]}>
              <coneGeometry args={[0.18, 0.52, 16, 1, true]} />
              <meshBasicMaterial
                color="#FEF08A"
                transparent
                opacity={0.16}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0.145, 0.16, 0.58]} rotation={[-Math.PI / 2 - 0.12, 0, 0]}>
              <coneGeometry args={[0.18, 0.52, 16, 1, true]} />
              <meshBasicMaterial
                color="#FEF08A"
                transparent
                opacity={0.16}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </>
        )}

        <mesh position={[-0.135, 0.205, -0.325]}>
          <boxGeometry args={[0.068, 0.032, 0.022]} />
          <meshStandardMaterial
            color="#EF4444"
            emissive="#EF4444"
            emissiveIntensity={(lightsActive ? 1.55 : 0.65) * bloomScale}
          />
        </mesh>
        <mesh position={[0.135, 0.205, -0.325]}>
          <boxGeometry args={[0.068, 0.032, 0.022]} />
          <meshStandardMaterial
            color="#EF4444"
            emissive="#EF4444"
            emissiveIntensity={(lightsActive ? 1.55 : 0.65) * bloomScale}
          />
        </mesh>

        <mesh position={[0, 0.435, 0.18]} castShadow>
          <cylinderGeometry args={[0.018, 0.024, 0.16, 12]} />
          <meshStandardMaterial color="#0F172A" roughness={0.28} metalness={0.72} />
        </mesh>

        <group ref={lidarDomeRef} position={[0, 0.535, 0.18]}>
          <mesh>
            <cylinderGeometry args={[0.056, 0.056, 0.048, 16]} />
            <meshStandardMaterial
              color="#0284C7"
              emissive="#38BDF8"
              emissiveIntensity={(lightsActive ? 1.65 : 0.95) * bloomScale}
              roughness={0.15}
              metalness={0.4}
            />
          </mesh>
          <mesh position={[0, 0.028, 0]}>
            <cylinderGeometry args={[0.052, 0.058, 0.012, 16]} />
            <meshStandardMaterial color="#0F172A" roughness={0.3} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0, 0.052]}>
            <boxGeometry args={[0.024, 0.024, 0.014]} />
            <meshBasicMaterial color="#BAE6FD" />
          </mesh>
          {bloomEnabled && lightsActive && (
            <sprite scale={[0.36, 0.36, 1]}>
              <spriteMaterial
                map={glowTex}
                color="#38BDF8"
                transparent
                opacity={0.55}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          )}
        </group>
      </group>
    </group>
  )
}
