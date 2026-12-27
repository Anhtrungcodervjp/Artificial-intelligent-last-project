import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  CloudRain,
  CornerDownLeft,
  EyeOff,
  GitBranch,
  Layers,
  Moon,
  Orbit,
  Paintbrush,
  Route,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  X
} from 'lucide-react'
import type {
  AdversarialAlgo,
  AtmosphereMode,
  CameraPreset,
  ComplexAlgo,
  CspAlgo,
  LocalSearchAlgo,
  RoadToolMode,
  ScenarioData,
  SearchAlgo
} from '../types/campus'

interface CommandPaletteProps {
  open: boolean
  atmosphere: AtmosphereMode
  bloomEnabled: boolean
  showHeatmap: boolean
  roadTool: RoadToolMode
  autoOrbit: boolean
  searchAlgo: SearchAlgo
  localAlgo: LocalSearchAlgo
  cspAlgo: CspAlgo
  adversarialAlgo: AdversarialAlgo
  scenarioId: string
  scenarios: Record<string, ScenarioData>
  cameraPreset: CameraPreset
  presentationMode: boolean
  onClose: () => void
  onSelectSearch: (algo: SearchAlgo) => void
  onSelectLocal: (algo: LocalSearchAlgo) => void
  onSelectComplex: (mode: ComplexAlgo) => void
  onSelectCsp: (algo: CspAlgo) => void
  onSelectAdversarial: (algo: AdversarialAlgo) => void
  onSelectScenario: (id: string) => void
  onSelectCamera: (preset: CameraPreset) => void
  onChangeAtmosphere: (mode: AtmosphereMode) => void
  onToggleBloom: () => void
  onToggleHeatmap: () => void
  onChangeRoadTool: (tool: RoadToolMode) => void
  onToggleAutoOrbit: () => void
  onTogglePresentation: () => void
}

interface CommandItem {
  id: string
  group: string
  title: string
  subtitle: string
  keywords: string
  active?: boolean
  icon: React.ReactNode
  run: () => void
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  atmosphere,
  bloomEnabled,
  showHeatmap,
  roadTool,
  autoOrbit,
  searchAlgo,
  localAlgo,
  cspAlgo,
  adversarialAlgo,
  scenarioId,
  scenarios,
  cameraPreset,
  presentationMode,
  onClose,
  onSelectSearch,
  onSelectLocal,
  onSelectComplex,
  onSelectCsp,
  onSelectAdversarial,
  onSelectScenario,
  onSelectCamera,
  onChangeAtmosphere,
  onToggleBloom,
  onToggleHeatmap,
  onChangeRoadTool,
  onToggleAutoOrbit,
  onTogglePresentation
}) => {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      {
        id: 'algo-bfs',
        group: '01 - Tìm kiếm mù',
        title: 'BFS (Breadth-First Search)',
        subtitle: 'Tìm kiếm theo chiều rộng - FIFO Queue',
        keywords: 'bfs blind uninformed tim kiem mu',
        active: searchAlgo === 'bfs',
        icon: <Search size={14} />,
        run: () => onSelectSearch('bfs')
      },
      {
        id: 'algo-dfs',
        group: '01 - Tìm kiếm mù',
        title: 'DFS (Depth-First Search)',
        subtitle: 'Tìm kiếm theo chiều sâu - LIFO Stack',
        keywords: 'dfs blind uninformed tim kiem mu',
        active: searchAlgo === 'dfs',
        icon: <Search size={14} />,
        run: () => onSelectSearch('dfs')
      },
      {
        id: 'algo-ucs',
        group: '01 - Tìm kiếm mù',
        title: 'UCS (Uniform-Cost Search)',
        subtitle: 'Tìm kiếm chi phí đồng nhất - f = g(n)',
        keywords: 'ucs cost uninformed tim kiem mu',
        active: searchAlgo === 'ucs',
        icon: <Search size={14} />,
        run: () => onSelectSearch('ucs')
      },
      {
        id: 'algo-greedy',
        group: '02 - Có thông tin',
        title: 'Greedy Best-First Search',
        subtitle: 'Tìm kiếm tham lam - f = h(n)',
        keywords: 'greedy heuristic informed co thong tin',
        active: searchAlgo === 'greedy',
        icon: <Sparkles size={14} />,
        run: () => onSelectSearch('greedy')
      },
      {
        id: 'algo-astar',
        group: '02 - Có thông tin',
        title: 'A* Search',
        subtitle: 'Tối ưu đường đi - f = g(n) + h(n)',
        keywords: 'astar a* heuristic optimal co thong tin',
        active: searchAlgo === 'astar',
        icon: <Sparkles size={14} />,
        run: () => onSelectSearch('astar')
      },
      {
        id: 'algo-rbfs',
        group: '02 - Có thông tin',
        title: 'RBFS (Recursive Best-First Search)',
        subtitle: 'Giới hạn bộ nhớ tuyến tính - f_limit',
        keywords: 'rbfs recursive informed co thong tin',
        active: searchAlgo === 'rbfs',
        icon: <Sparkles size={14} />,
        run: () => onSelectSearch('rbfs')
      },
      {
        id: 'algo-hc',
        group: '03 - Tìm kiếm cục bộ',
        title: 'Hill Climbing (HC)',
        subtitle: 'Tối ưu thứ tự giao hàng - argmax dE',
        keywords: 'hc hill climbing local cuc bo',
        active: localAlgo === 'hc',
        icon: <Route size={14} />,
        run: () => onSelectLocal('hc')
      },
      {
        id: 'algo-beam',
        group: '03 - Tìm kiếm cục bộ',
        title: 'Local Beam Search',
        subtitle: 'Tìm kiếm chùm k = 3 trạng thái',
        keywords: 'beam local cuc bo',
        active: localAlgo === 'beam',
        icon: <Route size={14} />,
        run: () => onSelectLocal('beam')
      },
      {
        id: 'algo-sa',
        group: '03 - Tìm kiếm cục bộ',
        title: 'Simulated Annealing (SA)',
        subtitle: 'Tôi luyện mô phỏng - P = exp(-dE/T)',
        keywords: 'sa simulated annealing local cuc bo',
        active: localAlgo === 'sa',
        icon: <Route size={14} />,
        run: () => onSelectLocal('sa')
      },
      {
        id: 'algo-andor',
        group: '04 - Môi trường phức tạp',
        title: 'AND-OR Search',
        subtitle: 'Mở trình khám phá cây kế hoạch bất định',
        keywords: 'and-or and or complex phuc tap',
        icon: <GitBranch size={14} />,
        run: () => onSelectComplex('and_or')
      },
      {
        id: 'algo-sensorless',
        group: '04 - Môi trường phức tạp',
        title: 'Sensorless Search',
        subtitle: 'Mở trình mô phỏng Belief-State không cảm biến',
        keywords: 'sensorless belief complex phuc tap',
        icon: <GitBranch size={14} />,
        run: () => onSelectComplex('sensorless')
      },
      {
        id: 'algo-po',
        group: '04 - Môi trường phức tạp',
        title: 'Partially Observable Search',
        subtitle: 'Mở trình phân nhánh quan sát một phần',
        keywords: 'partial obs partially observable percept phuc tap',
        icon: <GitBranch size={14} />,
        run: () => onSelectComplex('partially_observable')
      },
      {
        id: 'algo-ac3',
        group: '05 - Phân công CSP',
        title: 'CSP AC-3 (Arc Consistency)',
        subtitle: 'Lọc miền giá trị ràng buộc tải & vùng',
        keywords: 'ac3 ac-3 csp phan cong',
        active: cspAlgo === 'ac3',
        icon: <Layers size={14} />,
        run: () => onSelectCsp('ac3')
      },
      {
        id: 'algo-btfc',
        group: '05 - Phân công CSP',
        title: 'CSP Backtracking + Forward Checking',
        subtitle: 'Quay lui kèm kiểm tra trước',
        keywords: 'bt fc backtracking forward checking csp',
        active: cspAlgo === 'bt_fc',
        icon: <Layers size={14} />,
        run: () => onSelectCsp('bt_fc')
      },
      {
        id: 'algo-mincon',
        group: '05 - Phân công CSP',
        title: 'CSP Min-Conflicts',
        subtitle: 'Tìm kiếm cục bộ giảm xung đột phân công',
        keywords: 'min conflicts csp phan cong',
        active: cspAlgo === 'min_conflicts',
        icon: <Layers size={14} />,
        run: () => onSelectCsp('min_conflicts')
      },
      {
        id: 'algo-minimax',
        group: '06 - Giao lộ đối kháng',
        title: 'Minimax Search',
        subtitle: 'Tránh va chạm giao lộ độ sâu D = 3',
        keywords: 'minimax adversarial doi khang giao lo',
        active: adversarialAlgo === 'minimax',
        icon: <Shield size={14} />,
        run: () => onSelectAdversarial('minimax')
      },
      {
        id: 'algo-alphabeta',
        group: '06 - Giao lộ đối kháng',
        title: 'Alpha-Beta Pruning',
        subtitle: 'Cắt tỉa nhánh Minimax tại giao lộ',
        keywords: 'alphabeta alpha beta pruning doi khang',
        active: adversarialAlgo === 'alphabeta',
        icon: <Shield size={14} />,
        run: () => onSelectAdversarial('alphabeta')
      },
      {
        id: 'algo-expectimax',
        group: '06 - Giao lộ đối kháng',
        title: 'Expectimax Search',
        subtitle: 'Mô hình nút ngẫu nhiên CHANCE cho người đi bộ',
        keywords: 'expectimax chance doi khang',
        active: adversarialAlgo === 'expectimax',
        icon: <Shield size={14} />,
        run: () => onSelectAdversarial('expectimax')
      }
    ]

    Object.values(scenarios).forEach((sc) => {
      list.push({
        id: `sc-${sc.id}`,
        group: 'Kịch bản thực nghiệm',
        title: sc.name,
        subtitle: sc.description || 'Chuyển kịch bản mô phỏng 3D',
        keywords: `scenario kich ban ${sc.id} ${sc.name}`,
        active: scenarioId === sc.id,
        icon: <SlidersHorizontal size={14} />,
        run: () => onSelectScenario(sc.id)
      })
    })

    const cameras: { id: CameraPreset; title: string; subtitle: string }[] = [
      { id: 'isometric', title: 'Camera: Toàn cảnh (Phím 1)', subtitle: 'Góc nhìn tổng thể khuôn viên 3D' },
      { id: 'follow_r1', title: 'Camera: Theo Robot (Phím 2)', subtitle: 'Bám theo Robot đang chọn kèm X-Ray' },
      { id: 'intersection', title: 'Camera: Giao lộ (Phím 3)', subtitle: 'Quan sát nút giao trung tâm' },
      { id: 'top_down', title: 'Camera: Từ trên (Phím 4)', subtitle: 'Góc nhìn thẳng đứng 2D/3D' },
      { id: 'cinema_tour', title: 'Camera: Tham quan 3D Cinema Tour (Phím 5)', subtitle: 'Bay lượn mượt trên cao quanh toàn cảnh khuôn viên' }
    ]
    cameras.forEach((cam) => {
      list.push({
        id: `cam-${cam.id}`,
        group: 'Góc nhìn Camera',
        title: cam.title,
        subtitle: cam.subtitle,
        keywords: `camera goc nhin ${cam.title} ${cam.id}`,
        active: cameraPreset === cam.id,
        icon: <Camera size={14} />,
        run: () => onSelectCamera(cam.id)
      })
    })

    const atmosphereModes: { id: AtmosphereMode; title: string; subtitle: string; icon: React.ReactNode }[] = [
      { id: 'morning', title: 'Thời tiết: Sáng trong', subtitle: 'Bầu trời sáng rõ chuẩn ánh nắng ban ngày', icon: <Sun size={14} /> },
      { id: 'sunset', title: 'Thời tiết: Hoàng hôn (Golden Hour)', subtitle: 'Nắng chiều ấm áp, bóng đổ dài và đèn bật sáng', icon: <Sunset size={14} /> },
      { id: 'night', title: 'Thời tiết: Đêm sao (Obsidian)', subtitle: 'Không gian ban đêm cùng đèn đường và đèn pha', icon: <Moon size={14} /> },
      { id: 'rain', title: 'Thời tiết: Mưa nhẹ', subtitle: 'Hạt mưa 3D rơi, mặt đường ướt phản chiếu ánh sáng', icon: <CloudRain size={14} /> }
    ]
    atmosphereModes.forEach((m) => {
      list.push({
        id: `atmo-${m.id}`,
        group: 'Thời tiết & Ánh sáng',
        title: m.title,
        subtitle: m.subtitle,
        keywords: `thoi tiet anh sang ${m.title} ${m.id}`,
        active: atmosphere === m.id,
        icon: m.icon,
        run: () => onChangeAtmosphere(m.id)
      })
    })

    const roadTools: { id: RoadToolMode; title: string; subtitle: string }[] = [
      { id: 'none', title: 'Cọ đường 3D: Tắt (Quan sát)', subtitle: 'Bấm tòa nhà hoặc Robot trên bản đồ 3D' },
      { id: 'barrier', title: 'Cọ đường 3D: Đặt rào chắn', subtitle: 'Bấm vào ô đường để chặn đường và Replan' },
      { id: 'crowded', title: 'Cọ đường 3D: Vẽ vùng đông người', subtitle: 'Bấm vào ô đường để bật/tắt vạch CROWDED' },
      { id: 'pedestrian', title: 'Cọ đường 3D: Thả sinh viên đi bộ', subtitle: 'Bấm vào ô đường để thêm người đi bộ tránh né' }
    ]
    roadTools.forEach((rt) => {
      list.push({
        id: `roadtool-${rt.id}`,
        group: 'Tương tác bản đồ 3D',
        title: rt.title,
        subtitle: rt.subtitle,
        keywords: `co duong tuong tac ${rt.title} ${rt.id}`,
        active: roadTool === rt.id,
        icon: <Paintbrush size={14} />,
        run: () => onChangeRoadTool(rt.id)
      })
    })

    list.push({
      id: 'auto-orbit-toggle',
      group: 'Hệ thống & Giao diện',
      title: autoOrbit ? 'Tắt xoay tự động Auto-Orbit (Phím O)' : 'Bật xoay tự động Auto-Orbit 360 (Phím O)',
      subtitle: 'Tự động xoay nhẹ camera quanh khuôn viên 3D',
      keywords: 'auto orbit xoay 360 camera o',
      active: autoOrbit,
      icon: <Orbit size={14} />,
      run: onToggleAutoOrbit
    })

    list.push({
      id: 'bloom-toggle',
      group: 'Hệ thống & Giao diện',
      title: bloomEnabled ? 'Tắt hiệu ứng Bloom ánh sáng' : 'Bật hiệu ứng Bloom ánh sáng',
      subtitle: 'Hào quang phát sáng quanh đèn đường, sạc và LiDAR',
      keywords: 'bloom glow anh sang hao quang',
      active: bloomEnabled,
      icon: <Sparkles size={14} />,
      run: onToggleBloom
    })

    list.push({
      id: 'heatmap-toggle',
      group: 'Hệ thống & Giao diện',
      title: showHeatmap ? 'Tắt Bản đồ nhiệt giao thông 3D' : 'Bật Bản đồ nhiệt giao thông 3D (Heatmap)',
      subtitle: 'Tô màu mật độ giao lộ và vùng đông người trên mặt đường 3D',
      keywords: 'heatmap ban do nhiet mat do giao thong',
      active: showHeatmap,
      icon: <Sparkles size={14} />,
      run: onToggleHeatmap
    })

    list.push({
      id: 'presentation-toggle',
      group: 'Hệ thống & Giao diện',
      title: presentationMode ? 'Thoát chế độ Trình chiếu (H)' : 'Bật chế độ Trình chiếu (H)',
      subtitle: 'Ẩn toàn bộ bảng điều khiển để quay/trình diễn 3D',
      keywords: 'presentation trinh chieu hide hud h',
      active: presentationMode,
      icon: <EyeOff size={14} />,
      run: onTogglePresentation
    })

    return list
  }, [
    adversarialAlgo,
    atmosphere,
    autoOrbit,
    bloomEnabled,
    cameraPreset,
    cspAlgo,
    localAlgo,
    onChangeAtmosphere,
    onChangeRoadTool,
    onSelectAdversarial,
    onSelectCamera,
    onSelectComplex,
    onSelectCsp,
    onSelectLocal,
    onSelectScenario,
    onSelectSearch,
    onToggleAutoOrbit,
    onToggleBloom,
    onToggleHeatmap,
    onTogglePresentation,
    presentationMode,
    roadTool,
    scenarioId,
    scenarios,
    searchAlgo,
    showHeatmap
  ])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    )
  }, [items, query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setSelectedIndex(0)
      requestAnimationFrame(() => {
        inputRef.current?.focus()
      })
    }
  }, [open])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  if (!open) return null

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => (filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const chosen = filtered[selectedIndex]
      if (chosen) {
        chosen.run()
        onClose()
      }
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel command-palette-box"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="command-search-row">
          <Search size={16} style={{ opacity: 0.72, flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            className="command-search-input"
            placeholder="Tìm nhanh 18 thuật toán, kịch bản, camera, giao diện..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Tìm kiếm lệnh và thuật toán"
          />
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '4px 8px' }}
            onClick={onClose}
            aria-label="Đóng bảng tìm kiếm"
          >
            <X size={14} />
          </button>
        </div>

        <div className="command-list custom-scroll">
          {filtered.length === 0 ? (
            <div className="command-empty">Không tìm thấy thuật toán hoặc lệnh phù hợp.</div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`command-item ${isSelected ? 'command-item-selected' : ''}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.run()
                    onClose()
                  }}
                >
                  <div className="command-item-icon">{item.icon}</div>
                  <div className="command-item-body">
                    <div className="command-item-title-row">
                      <span className="command-item-title">{item.title}</span>
                      <span className="command-item-group">{item.group}</span>
                    </div>
                    <div className="command-item-sub">{item.subtitle}</div>
                  </div>
                  <div className="command-item-right">
                    {item.active && <span className="command-active-pill">Đang chọn</span>}
                    {isSelected && <CornerDownLeft size={13} style={{ opacity: 0.7 }} />}
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="command-footer font-mono">
          <span>Up/Down: Di chuyển</span>
          <span>Enter: Thực thi</span>
          <span>Esc: Đóng</span>
        </div>
      </div>
    </div>
  )
}
