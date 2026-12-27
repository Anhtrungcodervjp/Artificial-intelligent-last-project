import React, { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Eye,
  EyeOff,
  GitBranch,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  X
} from 'lucide-react'
import { apiComplexDemo } from '../api/client'
import type {
  CellType,
  ComplexAlgo,
  ComplexDemoResponse,
  ComplexPlanTreeNode
} from '../types/campus'

interface ComplexDemoModalProps {
  open: boolean
  initialMode: ComplexAlgo
  nightMode: boolean
  grid: CellType[][]
  onClose: () => void
}

const FALLBACK_AND_OR_TREE: ComplexPlanTreeNode = {
  type: 'OR',
  pos: [11, 3],
  action: 'DOWN',
  next: {
    type: 'AND',
    outcomes: [
      {
        type: 'OR',
        pos: [11, 4],
        action: 'DOWN',
        next: { type: 'GOAL', pos: [11, 5] }
      },
      {
        type: 'OR',
        pos: [12, 4],
        action: 'LEFT -> DOWN',
        next: { type: 'GOAL', pos: [11, 5] }
      }
    ]
  }
}

function collectCoordsFromTree(node: ComplexPlanTreeNode | undefined, out: [number, number][], depth = 0): void {
  if (!node || depth > 5) return
  if (node.pos) out.push(node.pos)
  if (node.belief) out.push(...node.belief)
  if (node.next) collectCoordsFromTree(node.next, out, depth + 1)
  node.outcomes?.slice(0, 4).forEach((c) => collectCoordsFromTree(c, out, depth + 1))
  node.branches?.slice(0, 4).forEach((b) => {
    out.push(...b.belief)
    collectCoordsFromTree(b.next, out, depth + 1)
  })
}

function renderContingencyTree(
  node: ComplexPlanTreeNode | undefined,
  nightMode: boolean,
  depth = 0
): React.ReactNode {
  if (!node || depth > 5) return null

  if (node.type === 'GOAL') {
    const label = node.pos
      ? `(${node.pos[0]}, ${node.pos[1]})`
      : (node.belief ?? []).map((p) => `(${p[0]}, ${p[1]})`).join(', ')
    return (
      <div key={`goal-${depth}-${label}`} className="tree-node-row">
        <span className="tree-pill tree-pill-goal">
          {`GOAL ${label}`}
        </span>
      </div>
    )
  }

  if (node.type === 'OR') {
    const stateLabel = node.pos
      ? `(${node.pos[0]}, ${node.pos[1]})`
      : `{${(node.belief ?? []).map((p) => `(${p[0]},${p[1]})`).join(', ')}}`
    return (
      <div key={`or-${depth}-${node.action ?? ''}-${stateLabel}`} className="tree-branch-card">
        <div className="tree-node-header">
          <span className="tree-pill tree-pill-or">OR</span>
          <span className="font-mono tree-coord">{stateLabel}</span>
          {node.action && (
            <span className="tree-action-chip font-mono">
              {node.action}
            </span>
          )}
        </div>
        {node.next && (
          <div className="tree-children-col" style={{ borderColor: nightMode ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.16)' }}>
            {renderContingencyTree(node.next, nightMode, depth + 1)}
          </div>
        )}
      </div>
    )
  }

  return (
    <div key={`and-${depth}`} className="tree-and-card">
      <div className="tree-node-header" style={{ marginBottom: '6px' }}>
        <span className="tree-pill tree-pill-and">AND</span>
        <span style={{ fontSize: '11px', fontWeight: 600 }}>
          {`${node.outcomes?.length ?? 0} kết quả môi trường`}
        </span>
      </div>
      <div className="tree-children-col" style={{ borderColor: nightMode ? 'rgba(56,189,248,0.34)' : 'rgba(10,132,255,0.25)' }}>
        {node.outcomes?.slice(0, 3).map((child, idx) => (
          <div key={`out-${depth}-${idx}`}>{renderContingencyTree(child, nightMode, depth + 1)}</div>
        ))}
      </div>
    </div>
  )
}

export const ComplexDemoModal: React.FC<ComplexDemoModalProps> = ({
  open,
  initialMode,
  nightMode,
  grid,
  onClose
}) => {
  const [mode, setMode] = useState<ComplexAlgo>(initialMode)
  const [data, setData] = useState<ComplexDemoResponse | null>(null)
  const [stepIdx, setStepIdx] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [selectedPoIdx, setSelectedPoIdx] = useState<number>(0)

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode, open])

  useEffect(() => {
    if (!open) {
      setIsPlaying(false)
      return
    }
    let active = true
    setStepIdx(0)
    setSelectedPoIdx(0)
    setIsPlaying(false)
    apiComplexDemo(mode).then((res) => {
      if (active) setData(res)
    })
    return () => {
      active = false
    }
  }, [open, mode])

  const traceList = data?.belief_trace ?? []

  useEffect(() => {
    if (!isPlaying || mode !== 'sensorless' || traceList.length <= 1) return
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= traceList.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, 950)
    return () => clearInterval(timer)
  }, [isPlaying, mode, traceList.length])

  const poBranches = useMemo(() => {
    if (mode !== 'partially_observable' || !data) return []
    if (data.plan_tree?.branches && data.plan_tree.branches.length > 0) {
      return data.plan_tree.branches.map((br, idx) => ({
        id: `branch-${idx}`,
        percept: br.percept,
        action: br.next?.action ?? (br.next?.type === 'GOAL' ? 'GOAL' : 'STEP'),
        belief: br.belief,
        isGoal: br.next?.type === 'GOAL'
      }))
    }
    return (data.belief_trace ?? []).map((st, idx) => ({
      id: `trace-${idx}`,
      percept: st.percept ?? st.action,
      action: st.action,
      belief: st.belief,
      isGoal: st.action === 'GOAL' || st.belief_size === 1
    }))
  }, [data, mode])

  const activeBeliefCells = useMemo<[number, number][]>(() => {
    if (!data) return []
    if (mode === 'sensorless') {
      return traceList[stepIdx]?.belief ?? data.initial_belief ?? []
    }
    if (mode === 'partially_observable') {
      return poBranches[selectedPoIdx]?.belief ?? data.initial_belief ?? []
    }
    return []
  }, [data, mode, poBranches, selectedPoIdx, stepIdx, traceList])

  const mapBounds = useMemo(() => {
    const pts: [number, number][] = []
    if (data?.path) pts.push(...data.path)
    if (data?.initial_belief) pts.push(...data.initial_belief)
    if (data?.final_belief) pts.push(...data.final_belief)
    data?.belief_trace?.forEach((t) => pts.push(...t.belief))
    collectCoordsFromTree(data?.plan_tree, pts)

    const gridH = grid.length || 16
    const gridW = grid[0]?.length || 24

    if (pts.length === 0) {
      return { minX: 4, maxX: 14, minY: 2, maxY: 8 }
    }

    let minX = Math.min(...pts.map((p) => p[0])) - 2
    let maxX = Math.max(...pts.map((p) => p[0])) + 2
    let minY = Math.min(...pts.map((p) => p[1])) - 2
    let maxY = Math.max(...pts.map((p) => p[1])) + 2

    while (maxX - minX < 7) {
      if (minX > 0) minX--
      if (maxX < gridW - 1) maxX++
    }
    while (maxY - minY < 5) {
      if (minY > 0) minY--
      if (maxY < gridH - 1) maxY++
    }

    return {
      minX: Math.max(0, minX),
      maxX: Math.min(gridW - 1, maxX),
      minY: Math.max(0, minY),
      maxY: Math.min(gridH - 1, maxY)
    }
  }, [data, grid])

  const goalCell = useMemo<[number, number] | null>(() => {
    if (!data) return null
    if (data.final_belief && data.final_belief.length > 0) return data.final_belief[0]
    if (data.path && data.path.length > 0) return data.path[data.path.length - 1]
    return null
  }, [data])

  const slipperySet = useMemo(() => {
    const set = new Set<string>()
    if (mode !== 'and_or' || !data?.path) return set
    data.path.forEach(([px, py]) => {
      const neighbors: [number, number][] = [
        [px + 1, py],
        [px - 1, py],
        [px, py + 1],
        [px, py - 1]
      ]
      neighbors.forEach(([nx, ny]) => {
        const cell = grid[ny]?.[nx]
        if (cell === 'ROAD' || cell === 'CROWDED') {
          set.add(`${nx},${ny}`)
        }
      })
    })
    return set
  }, [data, grid, mode])

  if (!open) return null

  const cols = mapBounds.maxX - mapBounds.minX + 1
  const rows = mapBounds.maxY - mapBounds.minY + 1
  const cellSize = 26
  const pad = 12
  const svgW = cols * cellSize + pad * 2
  const svgH = rows * cellSize + pad * 2

  const beliefSet = new Set(activeBeliefCells.map(([x, y]) => `${x},${y}`))
  const pathPoints = (data?.path ?? [])
    .map(([x, y]) => `${pad + (x - mapBounds.minX) * cellSize + cellSize / 2},${pad + (y - mapBounds.minY) * cellSize + cellSize / 2}`)
    .join(' ')

  const fourthMetricLabel = mode === 'and_or' ? 'Nhánh dự phòng' : 'Belief States'
  const fourthMetricValue =
    mode === 'and_or'
      ? String(data?.contingency_branches ?? 0)
      : String(data?.belief_states_count ?? traceList.length ?? 0)

  const cellFill = (cell: CellType): string => {
    if (cell === 'BUILDING') return nightMode ? '#334155' : '#CBD5E1'
    if (cell === 'RESTRICTED') return nightMode ? '#132A24' : '#DCECE2'
    if (cell === 'CROWDED') return nightMode ? '#452A12' : '#FEF3C7'
    if (cell === 'CHARGER') return nightMode ? '#0C2D48' : '#E0F2FE'
    return nightMode ? '#1E293B' : '#F8FAFC'
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel complex-modal-box custom-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="complex-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div className="complex-icon-badge">
              {mode === 'and_or' ? (
                <GitBranch size={17} />
              ) : mode === 'sensorless' ? (
                <EyeOff size={17} />
              ) : (
                <Eye size={17} />
              )}
            </div>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 700, lineHeight: 1.25 }}>
                Nhóm 04 - Môi trường Phức tạp
              </div>
              <div style={{ fontSize: '11px', opacity: 0.78 }}>
                {data?.title ?? 'Đang tải mô phỏng...'}
              </div>
            </div>
            {data && (
              <span
                className={`font-mono complex-source-pill ${
                  data.source === 'backend' ? 'complex-source-real' : 'complex-source-fallback'
                }`}
              >
                {data.source === 'backend' ? 'FastAPI Real' : 'Fallback'}
              </span>
            )}
          </div>

          <button
            type="button"
            className="complex-close-btn"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
          >
            <X size={16} />
          </button>
        </div>

        <div className="segmented-pills" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <button
            type="button"
            className={`segment-btn ${mode === 'and_or' ? 'segment-btn-active' : ''}`}
            style={{ padding: '7px 8px', fontSize: '11.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            onClick={() => setMode('and_or')}
          >
            <GitBranch size={13} />
            <span>AND-OR Search</span>
          </button>
          <button
            type="button"
            className={`segment-btn ${mode === 'sensorless' ? 'segment-btn-active' : ''}`}
            style={{ padding: '7px 8px', fontSize: '11.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            onClick={() => setMode('sensorless')}
          >
            <EyeOff size={13} />
            <span>Sensorless</span>
          </button>
          <button
            type="button"
            className={`segment-btn ${mode === 'partially_observable' ? 'segment-btn-active' : ''}`}
            style={{ padding: '7px 8px', fontSize: '11.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            onClick={() => setMode('partially_observable')}
          >
            <Eye size={13} />
            <span>Partial Obs</span>
          </button>
        </div>

        {data && (
          <>
            <div className="kpi-grid-4">
              <div className="glass-card kpi-card">
                <div className="kpi-label">
                  <ShieldCheck size={12} />
                  <span>Trạng thái</span>
                </div>
                <div className="kpi-value font-mono" style={{ color: data.found ? (nightMode ? '#4ADE80' : '#15803D') : '#EF4444' }}>
                  {data.found ? 'Tìm thấy' : 'Thất bại'}
                </div>
              </div>

              <div className="glass-card kpi-card">
                <div className="kpi-label">
                  <Cpu size={12} />
                  <span>Nút mở rộng</span>
                </div>
                <div className="kpi-value font-mono">{data.nodes_expanded}</div>
              </div>

              <div className="glass-card kpi-card">
                <div className="kpi-label">
                  <Clock size={12} />
                  <span>Thời gian</span>
                </div>
                <div className="kpi-value font-mono">{`${data.time_ms} ms`}</div>
              </div>

              <div className="glass-card kpi-card">
                <div className="kpi-label">
                  <Layers size={12} />
                  <span>{fourthMetricLabel}</span>
                </div>
                <div className="kpi-value font-mono">{fourthMetricValue}</div>
              </div>
            </div>

            <div className="complex-layout-grid">
              <div className="glass-card complex-map-card">
                <div className="field-label" style={{ marginBottom: '6px' }}>
                  <span>Bản đồ không gian 2D</span>
                  <span className="formula-tag">{`(${mapBounds.minX}..${mapBounds.maxX}, ${mapBounds.minY}..${mapBounds.maxY})`}</span>
                </div>

                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  style={{ width: '100%', height: 'auto', borderRadius: '12px', display: 'block' }}
                >
                  {Array.from({ length: rows }).map((_, ry) =>
                    Array.from({ length: cols }).map((__, rx) => {
                      const gx = mapBounds.minX + rx
                      const gy = mapBounds.minY + ry
                      const cell = grid[gy]?.[gx] ?? 'RESTRICTED'
                      const key = `${gx},${gy}`
                      const isBelief = beliefSet.has(key)
                      const isSlippery = slipperySet.has(key)
                      const isGoal = goalCell && goalCell[0] === gx && goalCell[1] === gy
                      const px = pad + rx * cellSize
                      const py = pad + ry * cellSize

                      return (
                        <g key={key}>
                          <rect
                            x={px + 1}
                            y={py + 1}
                            width={cellSize - 2}
                            height={cellSize - 2}
                            rx={5}
                            fill={cellFill(cell)}
                            stroke={
                              isBelief
                                ? (nightMode ? '#38BDF8' : '#0A84FF')
                                : isSlippery
                                  ? '#F59E0B'
                                  : (nightMode ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.1)')
                            }
                            strokeWidth={isBelief ? 2.2 : isSlippery ? 1.5 : 0.8}
                          />

                          {isSlippery && !isBelief && (
                            <rect
                              x={px + 3}
                              y={py + 3}
                              width={cellSize - 6}
                              height={cellSize - 6}
                              rx={3.5}
                              fill="rgba(245, 158, 11, 0.24)"
                            />
                          )}

                          {isBelief && (
                            <rect
                              x={px + 3}
                              y={py + 3}
                              width={cellSize - 6}
                              height={cellSize - 6}
                              rx={4}
                              fill={nightMode ? 'rgba(56, 189, 248, 0.35)' : 'rgba(10, 132, 255, 0.24)'}
                            />
                          )}

                          {isGoal && (
                            <polygon
                              points={`${px + cellSize / 2},${py + 4} ${px + cellSize / 2 + 2.4},${py + 9.5} ${px + cellSize - 4.5},${py + 10} ${px + cellSize / 2 + 3.5},${py + 14} ${px + cellSize / 2 + 4.8},${py + 20} ${px + cellSize / 2},${py + 16.6} ${px + cellSize / 2 - 4.8},${py + 20} ${px + cellSize / 2 - 3.5},${py + 14} ${px + 4.5},${py + 10} ${px + cellSize / 2 - 2.4},${py + 9.5}`}
                              fill="#16A34A"
                              stroke="#FFFFFF"
                              strokeWidth="0.8"
                            />
                          )}

                          <text
                            x={px + cellSize / 2}
                            y={py + cellSize - 4}
                            textAnchor="middle"
                            fontSize="6.5"
                            fontFamily="JetBrains Mono, monospace"
                            fill={nightMode ? '#94A3B8' : '#475569'}
                            opacity={isGoal ? 0 : 0.78}
                          >
                            {`${gx},${gy}`}
                          </text>
                        </g>
                      )
                    })
                  )}

                  {data.path && data.path.length > 1 && (
                    <polyline
                      points={pathPoints}
                      fill="none"
                      stroke={nightMode ? '#4ADE80' : '#16A34A'}
                      strokeWidth="2.2"
                      strokeDasharray="4 3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </svg>

                <div className="complex-map-legend">
                  <span className="legend-dot-item">
                    <span className="legend-swatch" style={{ background: '#16A34A' }} />
                    Đích
                  </span>
                  {mode === 'and_or' ? (
                    <span className="legend-dot-item">
                      <span className="legend-swatch" style={{ background: '#F59E0B' }} />
                      Ô trơn trượt
                    </span>
                  ) : (
                    <span className="legend-dot-item">
                      <span className="legend-swatch" style={{ background: nightMode ? '#38BDF8' : '#0A84FF' }} />
                      Belief hiện tại
                    </span>
                  )}
                  <span className="legend-dot-item">
                    <span className="legend-swatch" style={{ background: nightMode ? '#334155' : '#CBD5E1' }} />
                    Tòa nhà
                  </span>
                </div>
              </div>

              <div className="glass-card complex-explorer-card custom-scroll">
                <div style={{ fontSize: '12px', lineHeight: 1.48, opacity: 0.88, marginBottom: '10px' }}>
                  {data.summary}
                </div>

                {mode === 'sensorless' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div className="playback-toolbar">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '4px 8px' }}
                          disabled={stepIdx <= 0}
                          onClick={() => {
                            setIsPlaying(false)
                            setStepIdx((s) => Math.max(0, s - 1))
                          }}
                          aria-label="Bước trước"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ padding: '4px 10px' }}
                          onClick={() => {
                            if (stepIdx >= traceList.length - 1) setStepIdx(0)
                            setIsPlaying((p) => !p)
                          }}
                        >
                          {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                          <span>{isPlaying ? 'Dừng' : 'Tự chạy'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '4px 8px' }}
                          disabled={stepIdx >= traceList.length - 1}
                          onClick={() => {
                            setIsPlaying(false)
                            setStepIdx((s) => Math.min(traceList.length - 1, s + 1))
                          }}
                          aria-label="Bước tiếp"
                        >
                          <ChevronRight size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '4px 8px' }}
                          onClick={() => {
                            setIsPlaying(false)
                            setStepIdx(0)
                          }}
                          title="Đặt lại bước 0"
                          aria-label="Đặt lại playback"
                        >
                          <RotateCcw size={12} />
                        </button>
                      </div>

                      <span className="formula-tag">
                        {`Bước ${stepIdx}/${Math.max(0, traceList.length - 1)} | Kích thước: ${traceList.map((t) => t.belief_size).join(' -> ')}`}
                      </span>
                    </div>

                    <div className="action-chip-chain">
                      {traceList.map((st, idx) => (
                        <button
                          key={`${st.step}-${st.action}`}
                          type="button"
                          className={`action-chip-btn font-mono ${idx === stepIdx ? 'action-chip-btn-active' : ''}`}
                          onClick={() => {
                            setIsPlaying(false)
                            setStepIdx(idx)
                          }}
                        >
                          <span>{st.action}</span>
                          <span className="action-chip-size">{st.belief_size}</span>
                        </button>
                      ))}
                    </div>

                    {traceList[stepIdx] && (
                      <div className="glass-card" style={{ padding: '10px 12px' }}>
                        <div style={{ fontSize: '11.5px', fontWeight: 700, marginBottom: '6px' }}>
                          {`Tập trạng thái tin cậy tại bước ${traceList[stepIdx].step} (${traceList[stepIdx].action})`}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                          {traceList[stepIdx].belief.map((pt) => (
                            <span key={`${pt[0]}-${pt[1]}`} className="coord-pill font-mono">
                              {`(${pt[0]}, ${pt[1]})`}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {mode === 'and_or' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div className="field-label" style={{ marginBottom: 0 }}>
                      <span>Cây kế hoạch dự phòng (Contingency Tree)</span>
                      <span className="formula-tag">OR / AND / GOAL</span>
                    </div>
                    {renderContingencyTree(data.plan_tree ?? FALLBACK_AND_OR_TREE, nightMode, 0)}
                  </div>
                )}

                {mode === 'partially_observable' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div className="field-label" style={{ marginBottom: 0 }}>
                      <span>Phân nhánh theo cảm biến (Percept Branches)</span>
                      <span className="formula-tag">{`${poBranches.length} nhánh`}</span>
                    </div>
                    {poBranches.map((br, idx) => {
                      const active = idx === selectedPoIdx
                      return (
                        <button
                          key={br.id}
                          type="button"
                          className={`po-branch-card ${active ? 'po-branch-card-active' : ''}`}
                          onClick={() => setSelectedPoIdx(idx)}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
                            <span className="font-mono" style={{ fontSize: '11px', fontWeight: 700 }}>
                              {`if percept(${br.percept})`}
                            </span>
                            <span className={`tree-pill ${br.isGoal ? 'tree-pill-goal' : 'tree-pill-and'}`}>
                              {br.action}
                            </span>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {br.belief.map((pt) => (
                              <span key={`${br.id}-${pt[0]}-${pt[1]}`} className="coord-pill font-mono">
                                {`(${pt[0]}, ${pt[1]})`}
                              </span>
                            ))}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
