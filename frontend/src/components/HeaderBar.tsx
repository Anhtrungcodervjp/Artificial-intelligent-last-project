import React from 'react'
import { Compass, Moon, Sun, Wifi, WifiOff } from 'lucide-react'

interface HeaderBarProps {
  nightMode: boolean
  backendOnline: boolean
  assignedCount: number
  totalOrders: number
  savedPercent: number
  localMethod: string
  r1Battery: number
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  nightMode,
  backendOnline,
  assignedCount,
  totalOrders,
  savedPercent,
  localMethod,
  r1Battery
}) => {
  return (
    <header className="glass-panel header-bar">
      <div className="header-left">
        <div
          className="brand-badge"
          style={{
            background: nightMode ? '#38BDF8' : '#C84B24',
            color: nightMode ? '#0B0F17' : '#FFFFFF'
          }}
        >
          <Compass size={18} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="header-title">
            {nightMode
              ? 'Obsidian Nocturne - Cảm biến LiDAR & Giao lộ Đối kháng'
              : 'Smart Campus 3D Delivery Studio - Đề tài T7'}
          </div>
          <div className="header-subtitle">
            {nightMode
              ? '18 thuật toán Syllabus (6 nhóm x 3) - Minimax / Alpha-Beta / Expectimax - Lưới 24x16'
              : '18 thuật toán Syllabus (6 nhóm x 3) - Python FastAPI + Three.js GLB'}
          </div>
        </div>
      </div>

      <div className="header-pills">
        <div className="status-pill">
          <span>{`CSP: ${assignedCount}/${totalOrders} đơn`}</span>
        </div>

        <div className="status-pill">
          <span>{`Local (${localMethod.toUpperCase()}): -${savedPercent}% quãng đường`}</span>
        </div>

        <div className="status-pill">
          {nightMode ? <Moon size={13} /> : <Sun size={13} />}
          <span>{nightMode ? 'Chế độ Đêm - Đèn BẬT' : 'Chế độ Ngày - Vellum'}</span>
        </div>

        <div
          className="status-pill"
          title={`Pin R1: ${Math.round(r1Battery)}%`}
        >
          {backendOnline ? <Wifi size={12} color={nightMode ? '#22C55E' : '#15803D'} /> : <WifiOff size={12} color="#D97706" />}
          <span>{backendOnline ? 'FastAPI Online' : 'Fallback Mode'}</span>
        </div>
      </div>
    </header>
  )
}
