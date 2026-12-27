import React from 'react'
import { ChevronLeft, ChevronRight, GitBranch, Pause, Play, X } from 'lucide-react'
import type { ComplexAlgo, ComplexOverlayState } from '../types/campus'

interface Complex3DOverlayBarProps {
  overlay: ComplexOverlayState | null
  presentationMode: boolean
  onSwitchMode: (mode: ComplexAlgo) => void
  onStepChange: (nextStep: number) => void
  onToggleAutoPlay: () => void
  onSelectBranch: (idx: number) => void
  onOpenDetailModal: () => void
  onClose: () => void
}

const MODE_TABS: { id: ComplexAlgo; label: string }[] = [
  { id: 'and_or', label: 'AND-OR' },
  { id: 'sensorless', label: 'Sensorless' },
  { id: 'partially_observable', label: 'Partial Obs' }
]

export const Complex3DOverlayBar: React.FC<Complex3DOverlayBarProps> = ({
  overlay,
  presentationMode,
  onSwitchMode,
  onStepChange,
  onToggleAutoPlay,
  onSelectBranch,
  onOpenDetailModal,
  onClose
}) => {
  if (!overlay || presentationMode) return null

  const { mode, data, stepIdx, selectedBranchIdx, autoPlay } = overlay
  const trace = data.belief_trace ?? []
  const maxStep = Math.max(0, trace.length - 1)
  const curTrace = trace[Math.min(stepIdx, maxStep)]
  const branches = data.plan_tree?.branches ?? []

  return (
    <section className="glass-panel complex-overlay-bar">
      <div className="section-header-row" style={{ gap: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {MODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`algo-btn ${mode === tab.id ? 'algo-btn-active-sky' : ''}`}
              style={{ padding: '4px 9px', borderRadius: '999px', fontSize: '10.5px' }}
              onClick={() => onSwitchMode(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '4px 9px', fontSize: '10.5px' }}
            onClick={onOpenDetailModal}
          >
            <GitBranch size={12} />
            <span>Chi tiết cây</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '4px 7px' }}
            onClick={onClose}
            aria-label="Đóng lớp chiếu 3D Nhóm 04"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      {mode === 'sensorless' && (
        <div className="section-header-row" style={{ gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '4px 8px', fontSize: '10.5px' }}
              disabled={stepIdx <= 0}
              onClick={() => onStepChange(Math.max(0, stepIdx - 1))}
            >
              <ChevronLeft size={12} />
              <span>Trước</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: '4px 9px', fontSize: '10.5px' }}
              onClick={onToggleAutoPlay}
            >
              {autoPlay ? <Pause size={12} /> : <Play size={12} />}
              <span>Tự động</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '4px 8px', fontSize: '10.5px' }}
              disabled={stepIdx >= maxStep}
              onClick={() => onStepChange(Math.min(maxStep, stepIdx + 1))}
            >
              <span>Sau</span>
              <ChevronRight size={12} />
            </button>
          </div>

          <span className="formula-tag">
            {`Bước ${stepIdx}/${maxStep} | ${curTrace?.action ?? 'INIT'} | Còn ${curTrace?.belief_size ?? data.initial_belief?.length ?? 0} ô`}
          </span>
        </div>
      )}

      {mode === 'and_or' && (
        <div className="formula-tag" style={{ textAlign: 'center', padding: '5px 10px' }}>
          {`Tìm thấy | ${data.nodes_expanded} nút | ${data.contingency_branches ?? 0} nhánh trượt dự phòng | Vùng trơn (10..12, 3..5)`}
        </div>
      )}

      {mode === 'partially_observable' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
          {branches.length > 0 ? (
            branches.map((br, idx) => (
              <button
                key={`${br.percept}-${idx}`}
                type="button"
                className={`algo-btn ${selectedBranchIdx === idx ? 'algo-btn-active-sky' : ''}`}
                style={{ padding: '4px 8px', fontSize: '10px', borderRadius: '999px' }}
                onClick={() => onSelectBranch(idx)}
              >
                {`Nhánh ${idx + 1}: ${br.percept} (${br.belief.length} ô)`}
              </button>
            ))
          ) : (
            <span className="formula-tag">
              {`Quan sát cục bộ | ${data.belief_states_count ?? 0} trạng thái | Hub (11, 3)`}
            </span>
          )}
        </div>
      )}
    </section>
  )
}
