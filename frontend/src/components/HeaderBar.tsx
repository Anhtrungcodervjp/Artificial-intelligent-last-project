import React, { useEffect, useState } from 'react'
import { ChevronRight, Clock, CloudRain, Compass, EyeOff, Moon, Search, Sun, Sunset } from 'lucide-react'
import type { AdversarialAlgo, AtmosphereMode, DockSection, SearchAlgo } from '../types/campus'

interface HeaderBarProps {
  atmosphere: AtmosphereMode
  timeOfDay: number
  nightMode: boolean
  backendOnline: boolean
  assignedCount: number
  totalOrders: number
  savedPercent: number
  localMethod: string
  searchAlgo: SearchAlgo
  advAlgo: AdversarialAlgo
  liveDiffLabel: string
  presentationMode: boolean
  onJumpToDock: (section: DockSection) => void
  onChangeAtmosphere: (mode: AtmosphereMode) => void
  onChangeTimeOfDay: (hour: number) => void
  onTogglePresentation: () => void
  onOpenCommandPalette: () => void
}

const ATMOSPHERE_OPTIONS: { id: AtmosphereMode; title: string; icon: React.ReactNode }[] = [
  { id: 'morning', title: 'Sáng trong', icon: <Sun size={12} /> },
  { id: 'sunset', title: 'Hoàng hôn', icon: <Sunset size={12} /> },
  { id: 'night', title: 'Đêm sao', icon: <Moon size={12} /> },
  { id: 'rain', title: 'Mưa nhẹ', icon: <CloudRain size={12} /> }
]

const SUN_QUICK_TICKS: { label: string; hour: number }[] = [
  { label: '06:30', hour: 6.5 },
  { label: '12:00', hour: 12 },
  { label: '17:30', hour: 17.5 },
  { label: '21:30', hour: 21.5 }
]

function formatHourLabel(hour: number): string {
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function solarPhaseLabel(hour: number): string {
  if (hour < 7.5) return 'Bình minh'
  if (hour < 16.2) return 'Ban ngày'
  if (hour < 18.6) return 'Hoàng hôn'
  return 'Ban đêm'
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  atmosphere,
  timeOfDay,
  nightMode,
  backendOnline,
  assignedCount,
  totalOrders,
  savedPercent,
  localMethod,
  searchAlgo,
  advAlgo,
  liveDiffLabel,
  presentationMode,
  onJumpToDock,
  onChangeAtmosphere,
  onChangeTimeOfDay,
  onTogglePresentation,
  onOpenCommandPalette
}) => {
  const [sunOpen, setSunOpen] = useState(false)
  const [fps, setFps] = useState(60)
  const searchDock: DockSection = ['bfs', 'dfs', 'ucs'].includes(searchAlgo) ? '01' : '02'

  useEffect(() => {
    let rafId = 0
    let frames = 0
    let last = performance.now()
    const tick = (now: number) => {
      frames += 1
      const elapsed = now - last
      if (elapsed >= 600) {
        setFps(Math.max(1, Math.round((frames * 1000) / elapsed)))
        frames = 0
        last = now
      }
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [])

  const fpsColor =
    fps >= 50
      ? (nightMode ? '#4ADE80' : '#16A34A')
      : fps >= 30
        ? (nightMode ? '#FBBF24' : '#D97706')
        : (nightMode ? '#F87171' : '#DC2626')

  return (
    <header className={`glass-panel dynamic-island hud-panel-transition ${presentationMode ? 'hud-hidden-top' : ''}`}>
      <div
        className="brand-badge"
        style={{
          background: nightMode ? '#38BDF8' : '#0A84FF',
          color: nightMode ? '#060B14' : '#FFFFFF'
        }}
      >
        <Compass size={16} />
      </div>

      <span className="island-title">Smart Campus 3D</span>

      <div className="pipeline-strip" title="Dây chuyền 4 tầng AI (bấm để mở nhanh nhóm thuật toán)">
        <button
          type="button"
          className="pipeline-chip font-mono"
          onClick={() => onJumpToDock('05')}
          title="Bước 1: Phân công CSP (Nhóm 05)"
        >
          {`CSP ${assignedCount}/${totalOrders}`}
        </button>
        <ChevronRight size={11} style={{ opacity: 0.48 }} />
        <button
          type="button"
          className="pipeline-chip font-mono"
          onClick={() => onJumpToDock('03')}
          title="Bước 2: Tối ưu thứ tự Local Search (Nhóm 03)"
        >
          {`${localMethod.toUpperCase()} -${savedPercent}%`}
        </button>
        <ChevronRight size={11} style={{ opacity: 0.48 }} />
        <button
          type="button"
          className="pipeline-chip pipeline-chip-blue font-mono"
          onClick={() => onJumpToDock(searchDock)}
          title="Bước 3: Tìm đường từng ô (Nhóm 01 / 02)"
        >
          {liveDiffLabel}
        </button>
        <ChevronRight size={11} style={{ opacity: 0.48 }} />
        <button
          type="button"
          className="pipeline-chip font-mono"
          onClick={() => onJumpToDock('06')}
          title="Bước 4: Né va chạm giao lộ (Nhóm 06)"
        >
          {advAlgo.toUpperCase()}
        </button>
      </div>

      <span
        className="island-chip"
        title={backendOnline ? 'Đã kết nối FastAPI' : 'Đang dùng Fallback cục bộ'}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '999px',
            backgroundColor: backendOnline ? '#22C55E' : '#F59E0B',
            display: 'inline-block'
          }}
        />
        <span>{backendOnline ? 'Online' : 'Fallback'}</span>
      </span>

      <span
        className="island-chip font-mono"
        style={{ padding: '3px 8px', fontSize: '10.5px', color: fpsColor }}
        title="Tốc độ khung hình thực tế"
      >
        {`${fps} FPS`}
      </span>

      <button
        type="button"
        className="island-icon-btn"
        onClick={onOpenCommandPalette}
        title="Tìm nhanh thuật toán & lệnh (Ctrl + K)"
        aria-label="Mở bảng tìm kiếm nhanh"
      >
        <Search size={13} />
        <span className="font-mono" style={{ fontSize: '10px', opacity: 0.78 }}>Ctrl+K</span>
      </button>

      <div className="atmosphere-pill-group" role="group" aria-label="Chọn thời tiết và ánh sáng">
        {ATMOSPHERE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`atmosphere-btn ${atmosphere === opt.id ? 'atmosphere-btn-active' : ''}`}
            onClick={() => onChangeAtmosphere(opt.id)}
            title={`${opt.title} (Phím N)`}
            aria-label={opt.title}
          >
            {opt.icon}
          </button>
        ))}
        <button
          type="button"
          className={`sun-time-chip font-mono ${sunOpen ? 'sun-time-chip-active' : ''}`}
          onClick={() => setSunOpen((v) => !v)}
          title="Chỉnh giờ mặt trời 24h"
          aria-label="Mở thanh chỉnh giờ mặt trời 24h"
        >
          <Clock size={11} />
          <span>{formatHourLabel(timeOfDay)}</span>
        </button>
      </div>

      <button
        type="button"
        className="island-icon-btn"
        onClick={onTogglePresentation}
        title="Chế độ trình chiếu ẩn panel (Phím H)"
        aria-label="Bật chế độ trình chiếu ẩn panel"
      >
        <EyeOff size={13} />
        <span>Trình chiếu (H)</span>
      </button>

      {sunOpen && !presentationMode && (
        <div className="glass-panel sun-scrubber-popover">
          <div className="section-header-row">
            <span className="section-heading">MẶT TRỜI 24H</span>
            <span className="formula-tag">{`${formatHourLabel(timeOfDay)} - ${solarPhaseLabel(timeOfDay)}`}</span>
          </div>

          <input
            type="range"
            min={6}
            max={23}
            step={0.25}
            value={timeOfDay}
            onChange={(e) => onChangeTimeOfDay(Number(e.target.value))}
            className="sun-range-input"
            aria-label="Thanh kéo giờ mặt trời 24h"
          />

          <div className="algo-grid-4">
            {SUN_QUICK_TICKS.map((tick) => (
              <button
                key={tick.label}
                type="button"
                className={`algo-btn font-mono ${Math.abs(timeOfDay - tick.hour) < 0.4 ? 'algo-btn-active-sky' : ''}`}
                style={{ padding: '4px 3px', fontSize: '10px' }}
                onClick={() => onChangeTimeOfDay(tick.hour)}
              >
                {tick.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  )
}
