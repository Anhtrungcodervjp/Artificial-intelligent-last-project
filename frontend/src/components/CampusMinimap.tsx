import React, { useState } from 'react'
import { ChevronDown, ChevronUp, Radar } from 'lucide-react'
import type {
  BuildingDef,
  CellType,
  ComplexOverlayState,
  DynamicObstacle,
  RobotState
} from '../types/campus'

interface CampusMinimapProps {
  grid: CellType[][]
  buildings: BuildingDef[]
  robots: RobotState[]
  obstacles: DynamicObstacle[]
  dynamicBlocks: [number, number][]
  selectedRobotId: string
  complexOverlay: ComplexOverlayState | null
  nightMode: boolean
  presentationMode: boolean
  onFocusMapPoint: (pos: [number, number]) => void
}

const ZONE_FILL: Record<string, string> = {
  NORTH: '#10B981',
  WEST: '#6366F1',
  CENTER: '#0A84FF',
  EAST: '#F59E0B',
  SOUTH: '#EC4899'
}

export const CampusMinimap: React.FC<CampusMinimapProps> = ({
  grid,
  buildings,
  robots,
  obstacles,
  dynamicBlocks,
  selectedRobotId,
  complexOverlay,
  nightMode,
  presentationMode,
  onFocusMapPoint
}) => {
  const [collapsed, setCollapsed] = useState(false)

  if (presentationMode) return null

  const height = grid.length || 16
  const width = grid[0]?.length || 24

  const overlayCells: [number, number][] = (() => {
    if (!complexOverlay) return []
    if (complexOverlay.mode === 'sensorless') {
      const trace = complexOverlay.data.belief_trace ?? []
      return trace[complexOverlay.stepIdx]?.belief ?? complexOverlay.data.initial_belief ?? []
    }
    if (complexOverlay.mode === 'partially_observable') {
      const branches = complexOverlay.data.plan_tree?.branches ?? []
      return branches[complexOverlay.selectedBranchIdx]?.belief ?? complexOverlay.data.initial_belief ?? []
    }
    return [
      [10, 3], [11, 3], [12, 3],
      [10, 4], [11, 4], [12, 4],
      [10, 5], [11, 5], [12, 5]
    ]
  })()

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const rx = Math.max(0, Math.min(width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * width)))
    const ry = Math.max(0, Math.min(height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * height)))
    onFocusMapPoint([rx, ry])
  }

  return (
    <section className="glass-panel minimap-card">
      <div className="section-header-row">
        <div className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <Radar size={13} color={nightMode ? '#38BDF8' : '#0A84FF'} />
          <span>RADAR BẢN ĐỒ 2D</span>
        </div>
        <button
          type="button"
          className="btn-secondary"
          style={{ padding: '2px 6px' }}
          onClick={() => setCollapsed((v) => !v)}
          aria-label="Thu gọn hoặc mở rộng bản đồ radar"
        >
          {collapsed ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>

      {!collapsed && (
        <div className="minimap-svg-wrap">
          <svg
            viewBox="0 0 240 160"
            style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair', borderRadius: '10px' }}
            onClick={handleSvgClick}
          >
            <rect
              x="0"
              y="0"
              width="240"
              height="160"
              rx="10"
              fill={nightMode ? '#0B1324' : '#E2E8F0'}
            />

            {grid.map((row, y) =>
              row.map((cell, x) => {
                if (cell === 'RESTRICTED' || cell === 'BUILDING') return null
                const fill =
                  cell === 'CHARGER'
                    ? '#38BDF8'
                    : cell === 'CROWDED'
                      ? (nightMode ? '#7C2D12' : '#FDBA74')
                      : (nightMode ? '#1E293B' : '#94A3B8')
                return (
                  <rect
                    key={`m-${x}-${y}`}
                    x={x * 10 + 0.5}
                    y={y * 10 + 0.5}
                    width="9"
                    height="9"
                    rx="1.5"
                    fill={fill}
                  />
                )
              })
            )}

            {buildings.map((b) => {
              const fp = b.footprint as unknown
              const xMin = Array.isArray(fp) ? Number(fp[0]) : Number(b.footprint.x_min)
              const yMin = Array.isArray(fp) ? Number(fp[1]) : Number(b.footprint.y_min)
              const xMax = Array.isArray(fp) ? Number(fp[2]) : Number(b.footprint.x_max)
              const yMax = Array.isArray(fp) ? Number(fp[3]) : Number(b.footprint.y_max)
              return (
                <rect
                  key={`mb-${b.id}`}
                  x={xMin * 10 + 1}
                  y={yMin * 10 + 1}
                  width={(xMax - xMin + 1) * 10 - 2}
                  height={(yMax - yMin + 1) * 10 - 2}
                  rx="2.5"
                  fill={ZONE_FILL[b.zone] ?? '#64748B'}
                  fillOpacity="0.65"
                />
              )
            })}

            {overlayCells.map(([ox, oy], idx) => (
              <rect
                key={`mo-${ox}-${oy}-${idx}`}
                x={ox * 10 + 1.5}
                y={oy * 10 + 1.5}
                width="7"
                height="7"
                rx="1.5"
                fill={complexOverlay?.mode === 'and_or' ? '#F59E0B' : '#A855F7'}
                fillOpacity="0.85"
              />
            ))}

            {robots.map((r) => {
              if (!r.path || r.path.length < 2) return null
              const pts = r.path.map(([px, py]) => `${px * 10 + 5},${py * 10 + 5}`).join(' ')
              return (
                <polyline
                  key={`mp-${r.id}`}
                  points={pts}
                  fill="none"
                  stroke={r.color}
                  strokeWidth="1.5"
                  strokeOpacity="0.7"
                />
              )
            })}

            {dynamicBlocks.map(([bx, by], idx) => (
              <rect
                key={`mbk-${idx}`}
                x={bx * 10 + 2}
                y={by * 10 + 2}
                width="6"
                height="6"
                rx="1"
                fill="#F97316"
              />
            ))}

            {obstacles.map((ob) => (
              <circle
                key={`mob-${ob.id}`}
                cx={ob.pos[0] * 10 + 5}
                cy={ob.pos[1] * 10 + 5}
                r="3.2"
                fill="#EF4444"
              />
            ))}

            {robots.map((r) => {
              const isSelected = r.id === selectedRobotId
              return (
                <g key={`mr-${r.id}`}>
                  {isSelected && (
                    <circle
                      cx={r.pos[0] * 10 + 5}
                      cy={r.pos[1] * 10 + 5}
                      r="6"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                    />
                  )}
                  <circle
                    cx={r.pos[0] * 10 + 5}
                    cy={r.pos[1] * 10 + 5}
                    r="4"
                    fill={r.color}
                    stroke="#0F172A"
                    strokeWidth="1"
                  />
                </g>
              )
            })}
          </svg>
        </div>
      )}
    </section>
  )
}
