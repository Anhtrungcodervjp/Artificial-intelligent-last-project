import React, { useEffect, useState } from 'react'
import { Eye, EyeOff, GitBranch, X } from 'lucide-react'
import { apiComplexDemo } from '../api/client'
import type { ComplexAlgo, ComplexDemoResponse, ComplexPlanTreeNode } from '../types/campus'

interface ComplexDemoModalProps {
  open: boolean
  initialMode: ComplexAlgo
  onClose: () => void
}

function renderPlanTree(node: ComplexPlanTreeNode | undefined, depth = 0): React.ReactNode {
  if (!node || depth > 5) return null
  const indent = depth * 12
  if (node.type === 'GOAL') {
    const label = node.pos
      ? `(${node.pos[0]}, ${node.pos[1]})`
      : (node.belief ?? []).map((p) => `(${p[0]}, ${p[1]})`).join(', ')
    return (
      <div
        key={`goal-${depth}-${label}`}
        className="font-mono"
        style={{ marginLeft: indent, fontSize: '10.5px', color: '#86EFAC', padding: '2px 0' }}
      >
        {`GOAL -> ${label}`}
      </div>
    )
  }
  if (node.type === 'OR') {
    const stateLabel = node.pos
      ? `(${node.pos[0]}, ${node.pos[1]})`
      : `{${(node.belief ?? []).map((p) => `(${p[0]},${p[1]})`).join(', ')}}`
    return (
      <div key={`or-${depth}-${node.action ?? ''}-${stateLabel}`} style={{ marginLeft: indent, padding: '2px 0' }}>
        <div className="font-mono" style={{ fontSize: '10.5px', color: '#FDE68A' }}>
          {`OR ${stateLabel} -> action: ${node.action ?? ''}`}
        </div>
        {node.next && renderPlanTree(node.next, depth + 1)}
        {node.branches && node.branches.slice(0, 3).map((br, idx) => (
          <div key={`br-${depth}-${idx}`} style={{ marginLeft: 10, padding: '1px 0' }}>
            <div className="font-mono" style={{ fontSize: '10px', color: '#7DD3FC' }}>
              {`if percept(${br.percept}) -> belief {${br.belief.map((p) => `(${p[0]},${p[1]})`).join(', ')}}`}
            </div>
            {renderPlanTree(br.next, depth + 1)}
          </div>
        ))}
      </div>
    )
  }
  return (
    <div key={`and-${depth}`} style={{ marginLeft: indent, padding: '1px 0' }}>
      <div className="font-mono" style={{ fontSize: '10px', color: '#7DD3FC' }}>
        {`AND (${node.outcomes?.length ?? 0} kết quả môi trường):`}
      </div>
      {node.outcomes?.slice(0, 3).map((child, idx) => (
        <div key={`out-${depth}-${idx}`}>{renderPlanTree(child, depth + 1)}</div>
      ))}
    </div>
  )
}

export const ComplexDemoModal: React.FC<ComplexDemoModalProps> = ({
  open,
  initialMode,
  onClose
}) => {
  const [mode, setMode] = useState<ComplexAlgo>(initialMode)
  const [data, setData] = useState<ComplexDemoResponse | null>(null)

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode, open])

  useEffect(() => {
    if (!open) return
    let active = true
    apiComplexDemo(mode).then((res) => {
      if (active) setData(res)
    })
    return () => {
      active = false
    }
  }, [open, mode])

  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel modal-box custom-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 700 }}>
            <GitBranch size={18} color="#38BDF8" />
            <span>Nhóm 04 - Môi trường Phức tạp (3 thuật toán Syllabus)</span>
          </div>
          <button type="button" className="btn-secondary" onClick={onClose} style={{ padding: '5px 8px' }}>
            <X size={15} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px' }}>
          <button
            type="button"
            className={`algo-btn ${mode === 'and_or' ? 'algo-btn-active' : ''}`}
            style={{ padding: '8px 8px' }}
            onClick={() => setMode('and_or')}
          >
            <GitBranch size={13} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'middle' }} />
            AND-OR Search
          </button>
          <button
            type="button"
            className={`algo-btn ${mode === 'sensorless' ? 'algo-btn-active-sky' : ''}`}
            style={{ padding: '8px 8px' }}
            onClick={() => setMode('sensorless')}
          >
            <EyeOff size={13} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'middle' }} />
            Sensorless
          </button>
          <button
            type="button"
            className={`algo-btn ${mode === 'partially_observable' ? 'algo-btn-active-sky' : ''}`}
            style={{ padding: '8px 8px' }}
            onClick={() => setMode('partially_observable')}
          >
            <Eye size={13} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'middle' }} />
            Partial Obs
          </button>
        </div>

        {data && (
          <>
            <div className="glass-card" style={{ padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#F8FAFC' }}>
                  {data.title}
                </div>
                <span
                  className="font-mono"
                  style={{
                    fontSize: '10px',
                    padding: '2px 7px',
                    borderRadius: '4px',
                    background: data.source === 'backend' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                    color: data.source === 'backend' ? '#86EFAC' : '#FDE68A'
                  }}
                >
                  {data.source === 'backend' ? 'FastAPI Real' : 'Fallback'}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: '#CBD5E1', lineHeight: 1.5 }}>
                {data.summary}
              </div>
              <div className="font-mono" style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '11px', color: '#7DD3FC', marginTop: '8px' }}>
                <span>{`found: ${String(data.found)}`}</span>
                <span>{`nodes: ${data.nodes_expanded}`}</span>
                <span>{`time: ${data.time_ms} ms`}</span>
                {data.contingency_branches !== undefined && (
                  <span>{`nhánh dự phòng: ${data.contingency_branches}`}</span>
                )}
                {data.belief_states_count !== undefined && (
                  <span>{`belief states: ${data.belief_states_count}`}</span>
                )}
              </div>
            </div>

            {data.plan_actions && data.plan_actions.length > 0 && (
              <div className="glass-card" style={{ padding: '10px 12px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#FDE68A', marginBottom: '4px' }}>
                  Chuỗi hành động cố định (không cần cảm biến):
                </div>
                <div className="font-mono" style={{ fontSize: '11.5px', color: '#86EFAC' }}>
                  {data.plan_actions.join(' -> ')}
                </div>
              </div>
            )}

            {data.belief_trace && data.belief_trace.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {data.belief_trace.map((st) => (
                  <div key={`${st.step}-${st.action}`} className="glass-card" style={{ padding: '9px 12px' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#38BDF8', marginBottom: '3px' }}>
                      {`Bước ${st.step}: ${st.action}${st.percept ? ` | Quan sát: ${st.percept}` : ''} (kích thước belief = ${st.belief_size})`}
                    </div>
                    <div className="font-mono" style={{ fontSize: '11px', color: '#E2E8F0' }}>
                      {`{ ${st.belief.map((p) => `(${p[0]}, ${p[1]})`).join(', ')} }`}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {data.plan_tree && data.plan_tree.type && (
              <div className="glass-card custom-scroll" style={{ padding: '10px 12px', maxHeight: '190px', overflowY: 'auto' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#FDE68A', marginBottom: '5px' }}>
                  Cây kế hoạch có điều kiện sinh từ backend Python:
                </div>
                {renderPlanTree(data.plan_tree, 0)}
              </div>
            )}

            {data.path && data.path.length > 0 && (
              <div className="font-mono" style={{ fontSize: '11px', color: '#94A3B8' }}>
                {`Lộ trình đại diện: ${data.path.map((p) => `(${p[0]}, ${p[1]})`).join(' -> ')}`}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
