import React, { useState } from 'react'
import { Activity, AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Terminal } from 'lucide-react'
import {
  resolveBuildingName,
  type BenchmarkEntry,
  type RealTimeEvent,
  type RobotState,
  type SearchAlgo,
  type SystemLogItem
} from '../types/campus'

interface RightTelemetryPanelProps {
  robots: RobotState[]
  selectedRobotId: string
  benchmarks: BenchmarkEntry[]
  cspSummary: string
  events: RealTimeEvent[]
  logs: SystemLogItem[]
  nightMode: boolean
  searchAlgo: SearchAlgo
  presentationMode: boolean
  onSelectRobot: (robotId: string) => void
}

type TelemetryTab = 'fleet' | 'benchmark' | 'logs'

export const RightTelemetryPanel: React.FC<RightTelemetryPanelProps> = ({
  robots,
  selectedRobotId,
  benchmarks,
  cspSummary,
  events,
  logs,
  nightMode,
  searchAlgo,
  presentationMode,
  onSelectRobot
}) => {
  const [collapsed, setCollapsed] = useState(false)
  const [activeTab, setActiveTab] = useState<TelemetryTab>('fleet')
  const maxNodes = Math.max(1, ...benchmarks.map((b) => b.nodes_expanded))

  return (
    <aside className={`glass-panel right-panel custom-scroll hud-panel-transition ${presentationMode ? 'hud-hidden-right' : ''}`}>
      <div className="section-header-row">
        <div className="section-heading">ĐỘI ROBOT &amp; TELEMETRY</div>
        <button
          type="button"
          className="btn-secondary"
          style={{ padding: '3px 7px' }}
          onClick={() => setCollapsed((v) => !v)}
          title="Thu gọn / Mở rộng"
          aria-label="Thu gọn hoặc mở rộng telemetry"
        >
          {collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
        </button>
      </div>

      {!collapsed && (
        <>
          <div className="segmented-pills" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <button
              type="button"
              className={`segment-btn ${activeTab === 'fleet' ? 'segment-btn-active' : ''}`}
              onClick={() => setActiveTab('fleet')}
            >
              Đội xe
            </button>
            <button
              type="button"
              className={`segment-btn ${activeTab === 'benchmark' ? 'segment-btn-active' : ''}`}
              onClick={() => setActiveTab('benchmark')}
            >
              Benchmark
            </button>
            <button
              type="button"
              className={`segment-btn ${activeTab === 'logs' ? 'segment-btn-active' : ''}`}
              onClick={() => setActiveTab('logs')}
            >
              Nhật ký
            </button>
          </div>

          {activeTab === 'fleet' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {robots.map((r) => {
                  const loadRatio = Math.min(100, Math.round((r.current_load / Math.max(0.1, r.max_load)) * 100))
                  const targetVi = resolveBuildingName(r.target_building)
                  const isSelected = r.id === selectedRobotId
                  return (
                    <div
                      key={r.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectRobot(r.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onSelectRobot(r.id)
                        }
                      }}
                      className="glass-card"
                      style={{
                        padding: '9px 10px',
                        cursor: 'pointer',
                        borderColor: isSelected ? r.color : undefined,
                        boxShadow: isSelected ? `0 0 0 1px ${r.color}` : undefined
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: '4px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 700, fontSize: '12px' }}>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: '999px',
                              backgroundColor: r.color
                            }}
                          />
                          <span>{r.name}</span>
                        </div>
                        <span className="font-mono" style={{ fontSize: '11px', fontWeight: 700, color: r.color }}>
                          {`Pin ${Math.round(r.battery)}%`}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '11px',
                          opacity: 0.86,
                          marginBottom: '5px'
                        }}
                      >
                        <span>{`Tải: ${r.current_load.toFixed(1)} / ${r.max_load.toFixed(1)} kg`}</span>
                        <span style={{ fontWeight: 600 }}>{`Đích: ${targetVi}`}</span>
                      </div>

                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${loadRatio}%`,
                            backgroundColor: r.color
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              {cspSummary && (
                <div className="glass-card font-mono" style={{ padding: '8px 10px', fontSize: '10.5px', lineHeight: 1.45 }}>
                  {cspSummary}
                </div>
              )}

              {events.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {events.slice(0, 2).map((evt) => {
                    const isDanger = evt.severity === 'danger'
                    return (
                      <div
                        key={evt.id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: '12px',
                          background: isDanger
                            ? (nightMode ? 'rgba(127, 29, 29, 0.42)' : 'rgba(254, 226, 226, 0.85)')
                            : (nightMode ? 'rgba(6, 78, 59, 0.42)' : 'rgba(220, 252, 231, 0.85)'),
                          border: `1px solid ${isDanger ? 'rgba(239, 68, 68, 0.45)' : 'rgba(22, 163, 74, 0.45)'}`
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '11px',
                            fontWeight: 700,
                            color: isDanger ? (nightMode ? '#FCA5A5' : '#991B1B') : (nightMode ? '#86EFAC' : '#166534'),
                            marginBottom: '2px'
                          }}
                        >
                          {isDanger ? <AlertCircle size={12} /> : <CheckCircle2 size={12} />}
                          <span>{evt.title}</span>
                        </div>
                        <div style={{ fontSize: '10.5px', lineHeight: 1.4 }}>{evt.detail}</div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}

          {activeTab === 'benchmark' && (
            <div className="glass-card" style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="field-label" style={{ marginBottom: 0 }}>
                <span>So sánh 6 thuật toán tìm đường</span>
                <span className="formula-tag">{`${benchmarks.length} algos`}</span>
              </div>
              {benchmarks.map((b) => {
                const pct = Math.max(8, Math.round((b.nodes_expanded / maxNodes) * 100))
                const isSelected = b.algo === searchAlgo
                return (
                  <div
                    key={b.algo}
                    style={{
                      padding: isSelected ? '5px 7px' : '2px 0',
                      borderRadius: '10px',
                      border: isSelected ? `1px solid ${nightMode ? '#38BDF8' : '#0A84FF'}` : '1px solid transparent',
                      background: isSelected
                        ? (nightMode ? 'rgba(56, 189, 248, 0.12)' : 'rgba(10, 132, 255, 0.08)')
                        : 'transparent'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '11px',
                        marginBottom: '3px',
                        fontWeight: isSelected ? 700 : 600
                      }}
                    >
                      <span>{b.label}</span>
                      <span className="font-mono">{`cost ${b.total_cost} | ${b.nodes_expanded} ô`}</span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: b.color
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {activeTab === 'logs' && (
            <>
              {events.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Activity size={12} />
                    <span>SỰ KIỆN ĐỘNG</span>
                  </div>
                  {events.slice(0, 2).map((evt) => (
                    <div key={evt.id} className="glass-card" style={{ padding: '8px 10px', fontSize: '10.5px', lineHeight: 1.4 }}>
                      <div style={{ fontWeight: 700, marginBottom: '2px' }}>{evt.title}</div>
                      <div style={{ opacity: 0.86 }}>{evt.detail}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Terminal size={12} />
                <span>NHẬT KÝ HỆ THỐNG</span>
              </div>

              <div
                className="glass-card font-mono custom-scroll"
                style={{
                  padding: '9px 10px',
                  fontSize: '10px',
                  lineHeight: 1.55,
                  maxHeight: '220px',
                  overflowY: 'auto'
                }}
              >
                {logs.map((item) => (
                  <div key={item.id}>
                    <span style={{ opacity: 0.55 }}>{`[${item.time}] `}</span>
                    <span>{item.message}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </aside>
  )
}
