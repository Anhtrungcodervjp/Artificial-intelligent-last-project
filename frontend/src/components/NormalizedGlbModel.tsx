import React, { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

interface NormalizedGlbModelProps {
  url: string
  position?: [number, number, number]
  rotation?: [number, number, number]
  targetWidth?: number
  targetHeight?: number
  targetDepth?: number
  uniformScale?: number
}

export const NormalizedGlbModel: React.FC<NormalizedGlbModelProps> = ({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  targetWidth,
  targetHeight,
  targetDepth,
  uniformScale
}) => {
  const { scene } = useGLTF(url)

  const { wrapper, scaleVec } = useMemo(() => {
    const cloned = scene.clone(true)
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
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

    return { wrapper: cloned, scaleVec: finalScale }
  }, [scene, targetWidth, targetHeight, targetDepth, uniformScale])

  return (
    <group position={position} rotation={rotation} scale={scaleVec}>
      <primitive object={wrapper} />
    </group>
  )
}
