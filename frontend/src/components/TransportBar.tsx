import React from 'react'
import {
  Camera,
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
  onToggleRun: () => void
  onStepOnce: () => void
  onCycleSpeed: () => void
  onAddOrder: () => void
  onReset: () => void
  onChangeCamera: (preset: CameraPreset) => void
}

const CAMERA_LABELS: { id: CameraPreset; label: string }[] = [
  { id: 'isometric', label: 'Toàn cảnh' },
  { id: 'follow_r1', label: 'Theo R1' },
  { id: 'intersection', label: 'Giao lộ' },
  { id: 'top_down', label: 'Từ trên' }
]

export const TransportBar: React.FC<TransportBarProps> = ({
  isRunning,
  speed,
  cameraPreset,
  onToggleRun,
  onStepOnce,
  onCycleSpeed,
  onAddOrder,
  onReset,
  onChangeCamera
}) => {
  return (
    <div className="glass-panel transport-bar">
      <button type="button" className="btn-primary" onClick={onToggleRun}>
        {isRunning ? <Pause size={13} /> : <Play size={13} />}
        <span>{isRunning ? 'Tạm dừng' : 'Chạy'}</span>
      </button>

      <button type="button" className="btn-secondary" onClick={onStepOnce} title="Bước đơn">
        <SkipForward size={13} />
        <span>Bước</span>
      </button>

      <button type="button" className="btn-secondary" onClick={onCycleSpeed}>
        <Zap size={13} />
        <span>{`x${speed}`}</span>
      </button>

      <button type="button" className="btn-secondary" onClick={onAddOrder}>
        <Plus size={13} />
        <span>Thêm đơn</span>
      </button>

      <button type="button" className="btn-secondary" onClick={onReset} title="Đặt lại">
        <RotateCcw size={13} />
      </button>

      <div style={{ width: '1px', height: '20px', background: 'rgba(148, 163, 184, 0.25)', margin: '0 2px' }} />

      <Camera size={13} style={{ opacity: 0.7 }} />
      {CAMERA_LABELS.map((cam) => (
        <button
          key={cam.id}
          type="button"
          className={`algo-btn ${cameraPreset === cam.id ? 'algo-btn-active-sky' : ''}`}
          style={{ padding: '4px 8px' }}
          onClick={() => onChangeCamera(cam.id)}
        >
          {cam.label}
        </button>
      ))}
    </div>
  )
}
