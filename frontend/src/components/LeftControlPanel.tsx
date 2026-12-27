import React from 'react'
import {
  GitBranch,
  Layers,
  Route,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  X
} from 'lucide-react'
import type {
  AdversarialAlgo,
  AtmosphereMode,
  ComplexAlgo,
  CspAlgo,
  DockSection,
  HeuristicMode,
  LocalSearchAlgo,
  RoadToolMode,
  ScenarioData,
  SearchAlgo
} from '../types/campus'

interface LeftControlPanelProps {
  activeDock: DockSection | null
  searchAlgo: SearchAlgo
  heuristicMode: HeuristicMode
  localAlgo: LocalSearchAlgo
  cspAlgo: CspAlgo
  adversarialAlgo: AdversarialAlgo
  activeComplexMode: ComplexAlgo | null
  scenarioId: string
  scenarios: Record<string, ScenarioData>
  showExplored: boolean
  showLidar: boolean
  showHeatmap: boolean
  atmosphere: AtmosphereMode
  timeOfDay: number
  bloomEnabled: boolean
  roadTool: RoadToolMode
  autoOrbit: boolean
  autoGlassFocus: boolean
  presentationMode: boolean
  onChangeActiveDock: (section: DockSection | null) => void
  onChangeSearch: (algo: SearchAlgo) => void
  onChangeHeuristic: (mode: HeuristicMode) => void
  onChangeLocal: (algo: LocalSearchAlgo) => void
  onChangeCsp: (algo: CspAlgo) => void
  onChangeAdversarial: (algo: AdversarialAlgo) => void
  onChangeScenario: (id: string) => void
  onToggleExplored: () => void
  onToggleLidar: () => void
  onToggleHeatmap: () => void
  onChangeAtmosphere: (mode: AtmosphereMode) => void
  onChangeTimeOfDay: (hour: number) => void
  onToggleBloom: () => void
  onChangeRoadTool: (tool: RoadToolMode) => void
  onToggleAutoOrbit: () => void
  onToggleAutoGlassFocus: () => void
  onOpenComplexMode: (mode: ComplexAlgo) => void
}

const DOCK_ITEMS: { id: DockSection; label: string; badge: string; icon: React.ReactNode }[] = [
  { id: '01', label: '01 / Tìm kiếm mù', badge: '01', icon: <Search size={16} /> },
  { id: '02', label: '02 / Có thông tin', badge: '02', icon: <Sparkles size={16} /> },
  { id: '03', label: '03 / Tìm kiếm cục bộ', badge: '03', icon: <Route size={16} /> },
  { id: '04', label: '04 / Môi trường phức tạp', badge: '04', icon: <GitBranch size={16} /> },
  { id: '05', label: '05 / Phân công CSP', badge: '05', icon: <Layers size={16} /> },
  { id: '06', label: '06 / Giao lộ đối kháng', badge: '06', icon: <Shield size={16} /> },
  { id: 'settings', label: 'Kịch bản & hiển thị 3D', badge: '', icon: <SlidersHorizontal size={16} /> }
]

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

const ATMOSPHERE_ITEMS: { id: AtmosphereMode; label: string }[] = [
  { id: 'morning', label: 'Sáng' },
  { id: 'sunset', label: 'Hoàng hôn' },
  { id: 'night', label: 'Đêm' },
  { id: 'rain', label: 'Mưa' }
]

const ROAD_TOOL_ITEMS: { id: RoadToolMode; label: string }[] = [
  { id: 'none', label: 'Quan sát' },
  { id: 'barrier', label: 'Rào chắn' },
  { id: 'crowded', label: 'Vùng đông' },
  { id: 'pedestrian', label: 'Sinh viên' }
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

function roadToolFooterLabel(tool: RoadToolMode): string {
  if (tool === 'barrier') return 'Cọ: Rào chắn'
  if (tool === 'crowded') return 'Cọ: Vùng đông'
  if (tool === 'pedestrian') return 'Cọ: Sinh viên'
  return 'Cọ đường 3D'
}

export const LeftControlPanel: React.FC<LeftControlPanelProps> = ({
  activeDock,
  searchAlgo,
  heuristicMode,
  localAlgo,
  cspAlgo,
  adversarialAlgo,
  activeComplexMode,
  scenarioId,
  scenarios,
  showExplored,
  showLidar,
  showHeatmap,
  atmosphere,
  timeOfDay,
  bloomEnabled,
  roadTool,
  autoOrbit,
  autoGlassFocus,
  presentationMode,
  onChangeActiveDock,
  onChangeSearch,
  onChangeHeuristic,
  onChangeLocal,
  onChangeCsp,
  onChangeAdversarial,
  onChangeScenario,
  onToggleExplored,
  onToggleLidar,
  onToggleHeatmap,
  onChangeAtmosphere,
  onChangeTimeOfDay,
  onToggleBloom,
  onChangeRoadTool,
  onToggleAutoOrbit,
  onToggleAutoGlassFocus,
  onOpenComplexMode
}) => {
  const runningSearchGroup: DockSection = ['bfs', 'dfs', 'ucs'].includes(searchAlgo) ? '01' : '02'

  const handleDockClick = (id: DockSection) => {
    onChangeActiveDock(activeDock === id ? null : id)
  }

  const cycleQuickRoadTool = () => {
    const order: RoadToolMode[] = ['none', 'barrier', 'crowded', 'pedestrian']
    const idx = order.indexOf(roadTool)
    onChangeRoadTool(order[(idx + 1) % order.length])
  }

  return (
    <aside className={`spatial-dock-wrap hud-panel-transition ${presentationMode ? 'hud-hidden-left' : ''}`}>
      <div className="glass-panel spatial-dock">
        {DOCK_ITEMS.map((item) => {
          const isOpen = activeDock === item.id
          const isRunningGroup = item.id === runningSearchGroup
          return (
            <button
              key={item.id}
              type="button"
              className={`dock-item ${isOpen ? 'dock-item-active' : ''}`}
              onClick={() => handleDockClick(item.id)}
              title={item.label}
              aria-label={item.label}
            >
              {isRunningGroup && <span className="dock-active-dot" aria-hidden="true" />}
              {item.icon}
              {item.badge && <span className="dock-badge">{item.badge}</span>}
            </button>
          )
        })}
      </div>

      {activeDock !== null && (
        <div className="glass-panel spatial-popover custom-scroll">
          <div className="section-header-row">
            <div className="section-heading">18 THUẬT TOÁN (6 x 3)</div>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '3px 7px' }}
              onClick={() => onChangeActiveDock(null)}
              title="Thu gọn chỉ còn thanh Dock"
              aria-label="Đóng bảng thuật toán"
            >
              <X size={13} />
            </button>
          </div>

          {activeDock === '01' && (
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
          )}

          {activeDock === '02' && (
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
                <div className="algo-grid-2" style={{ marginTop: '6px' }}>
                  <button
                    type="button"
                    className={`algo-btn ${heuristicMode === 'manhattan' ? 'algo-btn-active-sky' : ''}`}
                    style={{ fontSize: '10.5px', padding: '4px 6px' }}
                    onClick={() => onChangeHeuristic('manhattan')}
                  >
                    h: Manhattan
                  </button>
                  <button
                    type="button"
                    className={`algo-btn ${heuristicMode === 'terrain' ? 'algo-btn-active-sky' : ''}`}
                    style={{ fontSize: '10.5px', padding: '4px 6px' }}
                    onClick={() => onChangeHeuristic('terrain')}
                  >
                    h: Terrain
                  </button>
                </div>
              )}
            </div>
          )}

          {activeDock === '03' && (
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
          )}

          {activeDock === '04' && (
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
                    className={`algo-btn ${activeComplexMode === a.id ? 'algo-btn-active-sky' : ''}`}
                    onClick={() => onOpenComplexMode(a.id)}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeDock === '05' && (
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
          )}

          {activeDock === '06' && (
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
          )}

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

          {activeDock === 'settings' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <div>
                <div className="field-label">THỜI TIẾT &amp; ÁNH SÁNG</div>
                <div className="algo-grid-4">
                  {ATMOSPHERE_ITEMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`algo-btn ${atmosphere === item.id ? 'algo-btn-active-sky' : ''}`}
                      style={{ fontSize: '10px', padding: '5px 3px' }}
                      onClick={() => onChangeAtmosphere(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div style={{ marginTop: '7px' }}>
                  <div className="field-label" style={{ marginBottom: '3px' }}>
                    <span>Giờ mặt trời 24h</span>
                    <span className="formula-tag">
                      {`${String(Math.floor(timeOfDay)).padStart(2, '0')}:${String(Math.round((timeOfDay - Math.floor(timeOfDay)) * 60)).padStart(2, '0')}`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={23}
                    step={0.25}
                    value={timeOfDay}
                    onChange={(e) => onChangeTimeOfDay(Number(e.target.value))}
                    className="sun-range-input"
                  />
                </div>
              </div>

              <div>
                <div className="field-label">CÔNG CỤ TƯƠNG TÁC ĐƯỜNG 3D</div>
                <div className="algo-grid-4">
                  {ROAD_TOOL_ITEMS.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      className={`algo-btn ${roadTool === tool.id ? 'algo-btn-active' : ''}`}
                      style={{ fontSize: '9.5px', padding: '5px 2px' }}
                      onClick={() => onChangeRoadTool(tool.id)}
                    >
                      {tool.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <ToggleItem label="Ô đã duyệt (Explored)" checked={showExplored} onClick={onToggleExplored} />
                <ToggleItem label="Vùng cảm biến LiDAR (R = 3)" checked={showLidar} onClick={onToggleLidar} />
                <ToggleItem label="Bản đồ nhiệt giao thông 3D" checked={showHeatmap} onClick={onToggleHeatmap} />
                <ToggleItem label="Hiệu ứng Bloom ánh sáng" checked={bloomEnabled} onClick={onToggleBloom} />
                <ToggleItem label="Xoay tự động 360 (Auto-Orbit)" checked={autoOrbit} onClick={onToggleAutoOrbit} />
                <ToggleItem label="Auto-Glass Focus (Mờ UI khi xoay)" checked={autoGlassFocus} onClick={onToggleAutoGlassFocus} />
              </div>
            </div>
          ) : (
            <div className="algo-grid-2">
              <button
                type="button"
                className={`algo-btn ${showExplored ? 'algo-btn-active-sky' : ''}`}
                style={{ fontSize: '10.5px', padding: '4px 6px' }}
                onClick={onToggleExplored}
              >
                {showExplored ? 'Explored: BẬT' : 'Explored: TẮT'}
              </button>
              <button
                type="button"
                className={`algo-btn ${roadTool !== 'none' ? 'algo-btn-active' : ''}`}
                style={{ fontSize: '10.5px', padding: '4px 6px' }}
                onClick={cycleQuickRoadTool}
                title="Chuyển nhanh cọ tương tác đường 3D"
              >
                {roadToolFooterLabel(roadTool)}
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  )
}
