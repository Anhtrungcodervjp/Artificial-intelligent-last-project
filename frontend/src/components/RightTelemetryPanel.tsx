import React, { useState } from 'react'
import { Activity, AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Terminal } from 'lucide-react'
import {
  resolveBuildingName,
  type BenchmarkEntry,
  type RealTimeEvent,
  type RobotState,
  type SystemLogItem
} from '../types/campus'

interface RightTelemetryPanelProps {
  robots: RobotState[]
  benchmarks: BenchmarkEntry[]
  cspSummary: string
  events: RealTimeEvent[]
  logs: SystemLogItem[]
  nightMode: boolean
}

export const RightTelemetryPanel: React.FC<RightTelemetryPanelProps> = ({
  robots,
  benchmarks,
  cspSummary,
  events,
  logs,
  nightMode
}) => {
  const [collapsed, setCollapsed] = useState(false)
  const maxNodes = Math.max(1, ...benchmarks.map((b) => b.nodes_expanded))

  return (
    <aside className="glass-panel right-panel custom-scroll">
      <div className="section-header-row">
        <div className="section-heading">ĐỘI ROBOT &amp; TELEMETRY</div>
        <button
          type="button"
          className="btn-secondary"
          style={{ padding: '3px 6px' }}
          onClick={() => setCollapsed((v) => !v)}
          title="Thu gọn / Mở rộng"
        >
          {collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
        </button>
      </div>

      {!collapsed && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {robots.map((r) => {
              const loadRatio = Math.min(100, Math.round((r.current_load / Math.max(0.1, r.max_load)) * 100))
              const targetVi = resolveBuildingName(r.target_building)
              return (
                <div key={r.id} className="glass-card" style={{ padding: '9px 10px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '5px'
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
                      opacity: 0.85,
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

          <div className="section-heading" style={{ marginTop: '2px' }}>
            SO SÁNH TÌM ĐƯỜNG (3 + 3 BENCHMARK)
          </div>

          <div className="glass-card" style={{ padding: '9px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {benchmarks.map((b) => {
              const pct = Math.max(8, Math.round((b.nodes_expanded / maxNodes) * 100))
              return (
                <div key={b.algo}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '11px',
                      marginBottom: '2px',
                      fontWeight: 600
                    }}
                  >
                    <span>{b.label}</span>
                    <span className="font-mono">{`${b.nodes_expanded} ô`}</span>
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

          {cspSummary && (
            <div className="glass-card font-mono" style={{ padding: '7px 9px', fontSize: '10.5px', lineHeight: 1.45 }}>
              {cspSummary}
            </div>
          )}

          {(nightMode || events.length > 0) && (
            <>
              <div className="section-heading" style={{ marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Activity size={12} />
                <span>SỰ KIỆN THỜI GIAN THỰC</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {events.slice(0, 2).map((evt) => {
                  const isDanger = evt.severity === 'danger'
                  return (
                    <div
                      key={evt.id}
                      style={{
                        padding: '8px 9px',
                        borderRadius: '6px',
                        background: isDanger
                          ? (nightMode ? 'rgba(127, 29, 29, 0.35)' : 'rgba(254, 226, 226, 0.8)')
                          : (nightMode ? 'rgba(6, 78, 59, 0.35)' : 'rgba(220, 252, 231, 0.8)'),
                        border: `1px solid ${isDanger ? 'rgba(220, 38, 38, 0.45)' : 'rgba(22, 163, 74, 0.45)'}`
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
                          marginBottom: '3px'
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
            </>
          )}

          <div className="section-heading" style={{ marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Terminal size={12} />
            <span>NHẬT KÝ HỆ THỐNG</span>
          </div>

          <div
            className="glass-card font-mono custom-scroll"
            style={{
              padding: '8px 9px',
              fontSize: '10px',
              lineHeight: 1.5,
              maxHeight: '108px',
              overflowY: 'auto'
            }}
          >
            {logs.slice(0, 6).map((item) => (
              <div key={item.id}>
                <span style={{ opacity: 0.55 }}>{`[${item.time}] `}</span>
                <span>{item.message}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </aside>
  )
}
