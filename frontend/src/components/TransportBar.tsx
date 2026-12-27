import React from 'react'
import {
  Camera,
  Orbit,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Zap
} from 'lucide-react'
import type { CameraPreset } from '../types/campus'

interface TransportBarProps {
  isRunning: boolean
  speed: 1 | 2 | 4
  cameraPreset: CameraPreset
  selectedRobotId: string
  autoOrbit: boolean
  presentationMode: boolean
  onToggleRun: () => void
  onStepOnce: () => void
  onCycleSpeed: () => void
  onAddOrder: () => void
  onReset: () => void
  onChangeCamera: (preset: CameraPreset) => void
  onToggleAutoOrbit: () => void
}

export const TransportBar: React.FC<TransportBarProps> = ({
  isRunning,
  speed,
  cameraPreset,
  selectedRobotId,
  autoOrbit,
  presentationMode,
  onToggleRun,
  onStepOnce,
  onCycleSpeed,
  onAddOrder,
  onReset,
  onChangeCamera,
  onToggleAutoOrbit
}) => {
  const cameraLabels: { id: CameraPreset; label: string }[] = [
    { id: 'isometric', label: 'Toàn cảnh' },
    { id: 'follow_r1', label: `Theo ${selectedRobotId}` },
    { id: 'cinema_tour', label: 'Tham quan 3D' },
    { id: 'intersection', label: 'Giao lộ' },
    { id: 'top_down', label: 'Từ trên' }
  ]

  return (
    <div className="glass-panel transport-bar">
      <button type="button" className="btn-primary" onClick={onToggleRun}>
        {isRunning ? <Pause size={13} /> : <Play size={13} />}
        <span>{isRunning ? 'Tạm dừng' : 'Chạy'}</span>
      </button>

      {!presentationMode && (
        <>
          <button type="button" className="btn-secondary" onClick={onStepOnce} title="Bước đơn">
            <SkipForward size={13} />
            <span>Bước</span>
          </button>

          <button type="button" className="btn-secondary" onClick={onCycleSpeed} title="Tốc độ mô phỏng">
            <Zap size={13} />
            <span>{`x${speed}`}</span>
          </button>

          <button type="button" className="btn-secondary" onClick={onAddOrder}>
            <Plus size={13} />
            <span>Thêm đơn</span>
          </button>

          <button type="button" className="btn-secondary" onClick={onReset} title="Đặt lại" aria-label="Đặt lại kịch bản">
            <RotateCcw size={13} />
          </button>
        </>
      )}

      <div style={{ width: '1px', height: '20px', background: 'rgba(148, 163, 184, 0.28)', margin: '0 2px' }} />

      <Camera size={13} style={{ opacity: 0.72 }} />
      {cameraLabels.map((cam) => (
        <button
          key={cam.id}
          type="button"
          className={`algo-btn ${cameraPreset === cam.id ? 'algo-btn-active-sky' : ''}`}
          style={{ padding: '4px 9px', borderRadius: '999px' }}
          onClick={() => onChangeCamera(cam.id)}
        >
          {cam.label}
        </button>
      ))}

      <button
        type="button"
        className={`algo-btn ${autoOrbit ? 'algo-btn-active' : ''}`}
        style={{ padding: '4px 9px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        onClick={onToggleAutoOrbit}
        title="Xoay tự động 360 độ (Phím O)"
      >
        <Orbit size={12} />
        <span>Xoay 360</span>
      </button>
    </div>
  )
}
