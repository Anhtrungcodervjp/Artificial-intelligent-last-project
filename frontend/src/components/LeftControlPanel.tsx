import React, { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type {
  AdversarialAlgo,
  ComplexAlgo,
  CspAlgo,
  HeuristicMode,
  LocalSearchAlgo,
  ScenarioData,
  SearchAlgo
} from '../types/campus'

interface LeftControlPanelProps {
  searchAlgo: SearchAlgo
  heuristicMode: HeuristicMode
  localAlgo: LocalSearchAlgo
  cspAlgo: CspAlgo
  adversarialAlgo: AdversarialAlgo
  scenarioId: string
  scenarios: Record<string, ScenarioData>
  showExplored: boolean
  showLidar: boolean
  barrierMode: boolean
  nightMode: boolean
  onChangeSearch: (algo: SearchAlgo) => void
  onChangeHeuristic: (mode: HeuristicMode) => void
  onChangeLocal: (algo: LocalSearchAlgo) => void
  onChangeCsp: (algo: CspAlgo) => void
  onChangeAdversarial: (algo: AdversarialAlgo) => void
  onChangeScenario: (id: string) => void
  onToggleExplored: () => void
  onToggleLidar: () => void
  onToggleBarrierMode: () => void
  onToggleNightMode: () => void
  onOpenComplexMode: (mode: ComplexAlgo) => void
}

const UNINFORMED_ALGOS: { id: SearchAlgo; label: string }[] = [
  { id: 'bfs', label: 'BFS' },
  { id: 'dfs', label: 'DFS' },
  { id: 'ucs', label: 'UCS' }
]

const INFORMED_ALGOS: { id: SearchAlgo; label: string }[] = [
  { id: 'greedy', label: 'Greedy' },
  { id: 'astar', label: 'A*' },
  { id: 'rbfs', label: 'RBFS' }
]

const LOCAL_ALGOS: { id: LocalSearchAlgo; label: string }[] = [
  { id: 'hc', label: 'HC' },
  { id: 'beam', label: 'Beam' },
  { id: 'sa', label: 'SA' }
]

const COMPLEX_ALGOS: { id: ComplexAlgo; label: string }[] = [
  { id: 'and_or', label: 'AND-OR' },
  { id: 'sensorless', label: 'Sensorless' },
  { id: 'partially_observable', label: 'Partial Obs' }
]

const CSP_ALGOS: { id: CspAlgo; label: string }[] = [
  { id: 'ac3', label: 'AC-3' },
  { id: 'bt_fc', label: 'BT+FC' },
  { id: 'min_conflicts', label: 'Min-Con' }
]

const ADV_ALGOS: { id: AdversarialAlgo; label: string }[] = [
  { id: 'minimax', label: 'Minimax' },
  { id: 'alphabeta', label: 'AlphaBeta' },
  { id: 'expectimax', label: 'Expecti' }
]

function searchFormula(algo: SearchAlgo, heuristicMode: HeuristicMode): string {
  if (algo === 'bfs') return 'FIFO Queue'
  if (algo === 'dfs') return 'LIFO Stack'
  if (algo === 'ucs') return 'f = g(n)'
  if (algo === 'greedy') return 'f = h(n)'
  if (algo === 'rbfs') return 'f_limit'
  return heuristicMode === 'terrain' ? 'g + h_terrain' : 'g + h_manh'
}

function ToggleItem({
  label,
  checked,
  onClick
}: {
  label: string
  checked: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className="toggle-row" onClick={onClick}>
      <span>{label}</span>
      <span className={`switch-track ${checked ? 'switch-track-on' : ''}`}>
        <span className={`switch-thumb ${checked ? 'switch-thumb-on' : ''}`} />
      </span>
    </button>
  )
}

export const LeftControlPanel: React.FC<LeftControlPanelProps> = ({
  searchAlgo,
  heuristicMode,
  localAlgo,
  cspAlgo,
  adversarialAlgo,
  scenarioId,
  scenarios,
  showExplored,
  showLidar,
  barrierMode,
  nightMode,
  onChangeSearch,
  onChangeHeuristic,
  onChangeLocal,
  onChangeCsp,
  onChangeAdversarial,
  onChangeScenario,
  onToggleExplored,
  onToggleLidar,
  onToggleBarrierMode,
  onToggleNightMode,
  onOpenComplexMode
}) => {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <aside className="glass-panel left-panel custom-scroll">
      <div className="section-header-row">
        <div className="section-heading">18 THUẬT TOÁN (6 NHÓM x 3)</div>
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
          <div>
            <div className="field-label">
              <span>01 / TÌM KIẾM MÙ</span>
              <span className="formula-tag">{['bfs', 'dfs', 'ucs'].includes(searchAlgo) ? searchFormula(searchAlgo, heuristicMode) : '3 thuật toán'}</span>
            </div>
            <div className="algo-grid">
              {UNINFORMED_ALGOS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`algo-btn ${searchAlgo === a.id ? 'algo-btn-active' : ''}`}
                  onClick={() => onChangeSearch(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label">
              <span>02 / CÓ THÔNG TIN</span>
              <span className="formula-tag">{['greedy', 'astar', 'rbfs'].includes(searchAlgo) ? searchFormula(searchAlgo, heuristicMode) : '3 thuật toán'}</span>
            </div>
            <div className="algo-grid">
              {INFORMED_ALGOS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`algo-btn ${searchAlgo === a.id ? 'algo-btn-active' : ''}`}
                  onClick={() => onChangeSearch(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
            {searchAlgo === 'astar' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', marginTop: '4px' }}>
                <button
                  type="button"
                  className={`algo-btn ${heuristicMode === 'manhattan' ? 'algo-btn-active-sky' : ''}`}
                  style={{ fontSize: '10px', padding: '3px 4px' }}
                  onClick={() => onChangeHeuristic('manhattan')}
                >
                  h: Manhattan
                </button>
                <button
                  type="button"
                  className={`algo-btn ${heuristicMode === 'terrain' ? 'algo-btn-active-sky' : ''}`}
                  style={{ fontSize: '10px', padding: '3px 4px' }}
                  onClick={() => onChangeHeuristic('terrain')}
                >
                  h: Terrain
                </button>
              </div>
            )}
          </div>

          <div>
            <div className="field-label">
              <span>03 / TÌM KIẾM CỤC BỘ</span>
              <span className="formula-tag">{localAlgo === 'sa' ? 'P = exp(-dE/T)' : localAlgo === 'beam' ? 'k = 3' : 'argmax dE'}</span>
            </div>
            <div className="algo-grid">
              {LOCAL_ALGOS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`algo-btn ${localAlgo === a.id ? 'algo-btn-active-sky' : ''}`}
                  onClick={() => onChangeLocal(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label">
              <span>04 / MÔI TRƯỜNG PHỨC TẠP</span>
              <span className="formula-tag">Belief / Plan</span>
            </div>
            <div className="algo-grid">
              {COMPLEX_ALGOS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="algo-btn"
                  onClick={() => onOpenComplexMode(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label">
              <span>05 / PHÂN CÔNG CSP</span>
              <span className="formula-tag">W &lt;= Wmax</span>
            </div>
            <div className="algo-grid">
              {CSP_ALGOS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`algo-btn ${cspAlgo === a.id ? 'algo-btn-active' : ''}`}
                  onClick={() => onChangeCsp(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label">
              <span>06 / GIAO LỘ ĐỐI KHÁNG</span>
              <span className="formula-tag">Depth = 3</span>
            </div>
            <div className="algo-grid">
              {ADV_ALGOS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`algo-btn ${adversarialAlgo === a.id ? 'algo-btn-active-sky' : ''}`}
                  onClick={() => onChangeAdversarial(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label">KỊCH BẢN THỰC NGHIỆM</div>
            <select
              className="select-input"
              value={scenarioId}
              onChange={(e) => onChangeScenario(e.target.value)}
            >
              {Object.values(scenarios).map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <ToggleItem
              label="Hiển thị ô đã duyệt (Explored)"
              checked={showExplored}
              onClick={onToggleExplored}
            />
            <ToggleItem
              label="Vùng cảm biến LiDAR (R = 3)"
              checked={showLidar}
              onClick={onToggleLidar}
            />
            <ToggleItem
              label="Đặt rào chắn 3D (Click mặt đường)"
              checked={barrierMode}
              onClick={onToggleBarrierMode}
            />
            <ToggleItem
              label="Chế độ Ban đêm (Obsidian)"
              checked={nightMode}
              onClick={onToggleNightMode}
            />
          </div>
        </>
      )}
    </aside>
  )
}
