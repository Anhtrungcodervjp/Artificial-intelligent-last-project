import React, { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { createWindowEmissiveMap } from './ProceduralTextures'

interface NormalizedGlbModelProps {
  url: string
  position?: [number, number, number]
  rotation?: [number, number, number]
  targetWidth?: number
  targetHeight?: number
  targetDepth?: number
  uniformScale?: number
  windowGlowIntensity?: number
  windowGlowColor?: string
  castShadow?: boolean
  receiveShadow?: boolean
}

export const NormalizedGlbModel: React.FC<NormalizedGlbModelProps> = ({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  targetWidth,
  targetHeight,
  targetDepth,
  uniformScale,
  windowGlowIntensity,
  windowGlowColor = '#FDE68A',
  castShadow = true,
  receiveShadow = true
}) => {
  const { scene } = useGLTF(url)
  const trackWindowGlow = windowGlowIntensity !== undefined

  const { wrapper, scaleVec, windowMaterials } = useMemo(() => {
    const cloned = scene.clone(true)
    const clonedMats: THREE.MeshStandardMaterial[] = []

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        mesh.castShadow = castShadow
        mesh.receiveShadow = receiveShadow
        if (trackWindowGlow && mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              const clonedMat = m.clone()
              if (clonedMat instanceof THREE.MeshStandardMaterial) {
                if (clonedMat.map) {
                  const mask = createWindowEmissiveMap(clonedMat.map)
                  if (mask) {
                    clonedMat.emissiveMap = mask
                    clonedMat.needsUpdate = true
                  }
                }
                clonedMats.push(clonedMat)
              }
              return clonedMat
            })
          } else {
            const clonedMat = mesh.material.clone()
            if (clonedMat instanceof THREE.MeshStandardMaterial) {
              if (clonedMat.map) {
                const mask = createWindowEmissiveMap(clonedMat.map)
                if (mask) {
                  clonedMat.emissiveMap = mask
                  clonedMat.needsUpdate = true
                }
              }
              clonedMats.push(clonedMat)
            }
            mesh.material = clonedMat
          }
        }
      }
    })

    const box = new THREE.Box3().setFromObject(cloned)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    cloned.position.set(-center.x, -box.min.y, -center.z)

    const sx = targetWidth && size.x > 0.0001 ? targetWidth / size.x : 1
    const sy = targetHeight && size.y > 0.0001 ? targetHeight / size.y : 1
    const sz = targetDepth && size.z > 0.0001 ? targetDepth / size.z : 1

    let finalScale: [number, number, number] = [sx, sy, sz]
    if (uniformScale !== undefined) {
      finalScale = [uniformScale, uniformScale, uniformScale]
    } else if (targetWidth && !targetHeight && !targetDepth) {
      finalScale = [sx, sx, sx]
    } else if (!targetWidth && targetHeight && !targetDepth) {
      finalScale = [sy, sy, sy]
    }

    return { wrapper: cloned, scaleVec: finalScale, windowMaterials: clonedMats }
  }, [scene, targetWidth, targetHeight, targetDepth, uniformScale, trackWindowGlow, castShadow, receiveShadow])

  useEffect(() => {
    return () => {
      for (const mat of windowMaterials) {
        mat.dispose()
      }
    }
  }, [windowMaterials])

  useEffect(() => {
    for (const mat of windowMaterials) {
      if (mat.emissiveMap) {
        mat.emissive.set(windowGlowColor)
        mat.emissiveIntensity = windowGlowIntensity ?? 0
      }
    }
  }, [windowMaterials, windowGlowIntensity, windowGlowColor])

  return (
    <group position={position} rotation={rotation} scale={scaleVec}>
      <primitive object={wrapper} />
    </group>
  )
}
