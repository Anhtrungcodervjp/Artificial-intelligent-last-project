import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  apiAssignCsp,
  apiBenchmark,
  apiCampusInit,
  apiOptimizeRoute,
  apiPathfind,
  apiStepDynamic
} from './api/client'
import { CampusScene3D } from './components/CampusScene3D'
import { ComplexDemoModal } from './components/ComplexDemoModal'
import { HeaderBar } from './components/HeaderBar'
import { LeftControlPanel } from './components/LeftControlPanel'
import { MinimaxCard } from './components/MinimaxCard'
import { RightTelemetryPanel } from './components/RightTelemetryPanel'
import { TransportBar } from './components/TransportBar'
import {
  BUILDINGS,
  buildGrid,
  getCampusInitLocal,
  runAdversarialLocal,
  runBenchmarkLocal,
  SCENARIOS
} from './fallback/localEngine'
import {
  resolveBuildingName,
  type AdversarialAlgo,
  type AdversarialDecision,
  type BenchmarkEntry,
  type BuildingDef,
  type CameraPreset,
  type CellType,
  type ComplexAlgo,
  type CspAlgo,
  type DynamicObstacle,
  type HeuristicMode,
  type LocalSearchAlgo,
  type OrderItem,
  type RealTimeEvent,
  type RobotState,
  type ScenarioData,
  type SearchAlgo,
  type SystemLogItem
} from './types/campus'

function nowTimeLabel(): string {
  const d = new Date()
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${mm}:${ss}`
}

const ALGO_DISPLAY: Record<SearchAlgo, string> = {
  bfs: 'BFS',
  dfs: 'DFS',
  ucs: 'UCS',
  greedy: 'Greedy',
  astar: 'A*',
  rbfs: 'RBFS'
}

export const App: React.FC = () => {
  const initLocal = getCampusInitLocal()
  const [grid, setGrid] = useState<CellType[][]>(initLocal.grid)
  const [buildings, setBuildings] = useState<BuildingDef[]>(BUILDINGS)
  const [scenarios, setScenarios] = useState<Record<string, ScenarioData>>(SCENARIOS)
  const [scenarioId, setScenarioId] = useState<string>('scenario_1')
  const [backendOnline, setBackendOnline] = useState<boolean>(false)

  const [searchAlgo, setSearchAlgo] = useState<SearchAlgo>('astar')
  const [heuristicMode, setHeuristicMode] = useState<HeuristicMode>('manhattan')
  const [localAlgo, setLocalAlgo] = useState<LocalSearchAlgo>('sa')
  const [cspAlgo, setCspAlgo] = useState<CspAlgo>('ac3')
  const [adversarialAlgo, setAdversarialAlgo] = useState<AdversarialAlgo>('alphabeta')
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric')
  const [cameraSeq, setCameraSeq] = useState<number>(0)

  const [showExplored, setShowExplored] = useState<boolean>(true)
  const [showLidar, setShowLidar] = useState<boolean>(true)
  const [barrierMode, setBarrierMode] = useState<boolean>(false)
  const [nightMode, setNightMode] = useState<boolean>(false)
  const [isRunning, setIsRunning] = useState<boolean>(true)
  const [speed, setSpeed] = useState<1 | 2 | 4>(2)
  const [complexModalOpen, setComplexModalOpen] = useState<boolean>(false)
  const [complexMode, setComplexMode] = useState<ComplexAlgo>('and_or')

  const [robots, setRobots] = useState<RobotState[]>(SCENARIOS.scenario_1.robots)
  const [orders, setOrders] = useState<OrderItem[]>(SCENARIOS.scenario_1.orders)
  const [obstacles, setObstacles] = useState<DynamicObstacle[]>(SCENARIOS.scenario_1.obstacles)
  const [dynamicBlocks, setDynamicBlocks] = useState<[number, number][]>(SCENARIOS.scenario_1.dynamic_blocks)

  const [assignedCount, setAssignedCount] = useState<number>(6)
  const [savedPercent, setSavedPercent] = useState<number>(28)
  const [cspSummary, setCspSummary] = useState<string>('CSP AC-3: Khởi tạo lọc miền khả thi')
  const [benchmarks, setBenchmarks] = useState<BenchmarkEntry[]>(() => runBenchmarkLocal(initLocal.grid))
  const [adversarialDecision, setAdversarialDecision] = useState<AdversarialDecision>(() =>
    runAdversarialLocal(
      initLocal.grid,
      SCENARIOS.scenario_1.robots[0].pos,
      [5, 4],
      SCENARIOS.scenario_1.obstacles,
      [],
      'alphabeta'
    )
  )
  const [events, setEvents] = useState<RealTimeEvent[]>([])
  const [logs, setLogs] = useState<SystemLogItem[]>([
    { id: 'init-1', time: '00:01', message: 'Khởi tạo khuôn viên 24x16 với 18 thuật toán Syllabus' },
    { id: 'init-2', time: '00:02', message: 'CSP AC-3 hoàn tất lọc miền và phân công đội robot' }
  ])

  const pathStepRef = useRef<Record<string, number>>({ R1: 0, R2: 0, R3: 0 })
  const pathDirRef = useRef<Record<string, 1 | -1>>({ R1: 1, R2: 1, R3: 1 })
  const simRef = useRef({
    robots,
    obstacles,
    dynamicBlocks,
    grid,
    orders
  })

  useEffect(() => {
    simRef.current = { robots, obstacles, dynamicBlocks, grid, orders }
  }, [robots, obstacles, dynamicBlocks, grid, orders])

  const appendLog = useCallback((message: string) => {
    setLogs((prev) => [{ id: `log-${Date.now()}-${Math.random()}`, time: nowTimeLabel(), message }, ...prev].slice(0, 20))
  }, [])

  const recomputeFleetPlans = useCallback(
    async (
      activeGrid: CellType[][],
      activeRobots: RobotState[],
      activeOrders: OrderItem[],
      activeBlocks: [number, number][],
      activeObs: DynamicObstacle[],
      scId: string,
      sAlgo: SearchAlgo,
      lAlgo: LocalSearchAlgo,
      cAlgo: CspAlgo,
      aAlgo: AdversarialAlgo,
      hMode: HeuristicMode = heuristicMode
    ) => {
      const cspRes = await apiAssignCsp(activeRobots, activeOrders, cAlgo, activeBlocks, scId)
      const totalAssigned = Object.keys(cspRes.assignments).length
      setAssignedCount(totalAssigned)
      const lastNote = cspRes.explanation[cspRes.explanation.length - 1] ?? ''
      setCspSummary(`CSP ${cAlgo.toUpperCase()}: ${lastNote} (${cspRes.steps} bước, ${cspRes.nodes_visited} nút)`)

      let totalInitCost = 0
      let totalOptCost = 0

      const updatedRobots = await Promise.all(
        activeRobots.map(async (r) => {
          const rOrderIds = cspRes.robot_orders[r.id] ?? []
          const rOrders = activeOrders.filter((o) => rOrderIds.includes(o.id))
          const primaryGoal: [number, number] =
            rOrders[0]?.target_pos ??
            BUILDINGS.find((b) => b.name === resolveBuildingName(r.target_building))?.gate ??
            [11, 5]

          const pathRes = await apiPathfind(activeGrid, r.pos, primaryGoal, sAlgo, activeBlocks, scId, hMode)
          if (rOrders.length > 0) {
            const opt = await apiOptimizeRoute(activeGrid, r, rOrders, lAlgo, activeBlocks, scId)
            totalInitCost += opt.initial_cost
            totalOptCost += opt.optimized_cost
          }

          const loadSum = rOrders.reduce((acc, o) => acc + o.weight, 0)
          return {
            ...r,
            current_load: rOrders.length > 0 ? Number(loadSum.toFixed(1)) : r.current_load,
            target_building: resolveBuildingName(rOrders[0]?.target_building ?? r.target_building),
            path: pathRes.path,
            explored_cells: pathRes.explored_cells,
            blocked_segment: activeBlocks.length > 0 && r.id === 'R1' ? pathRes.path.slice(1, 4) : undefined,
            replan_path: activeBlocks.length > 0 && r.id === 'R1' ? pathRes.path : undefined
          }
        })
      )

      const computedSaved =
        totalInitCost > totalOptCost && totalInitCost > 0
          ? Math.round(((totalInitCost - totalOptCost) / totalInitCost) * 100)
          : 28
      setSavedPercent(Math.max(1, computedSaved))
      setRobots(updatedRobots)
      pathStepRef.current = { R1: 0, R2: 0, R3: 0 }
      pathDirRef.current = { R1: 1, R2: 1, R3: 1 }

      const r1 = updatedRobots[0]
      if (r1) {
        const goal = activeOrders[0]?.target_pos ?? [5, 4]
        const adv = runAdversarialLocal(activeGrid, r1.pos, goal, activeObs, activeBlocks, aAlgo)
        setAdversarialDecision(adv)
      }
    },
    [heuristicMode]
  )

  useEffect(() => {
    let mounted = true
    apiCampusInit().then(async ({ data, online }) => {
      if (!mounted) return
      setBackendOnline(online)
      setGrid(data.grid)
      setBuildings(data.buildings)
      setScenarios(data.scenarios)
      const sc = data.scenarios[scenarioId] ?? Object.values(data.scenarios)[0]
      if (sc) {
        setRobots(sc.robots)
        setOrders(sc.orders)
        setObstacles(sc.obstacles)
        setDynamicBlocks(sc.dynamic_blocks)
        await recomputeFleetPlans(
          data.grid,
          sc.robots,
          sc.orders,
          sc.dynamic_blocks,
          sc.obstacles,
          sc.id,
          searchAlgo,
          localAlgo,
          cspAlgo,
          adversarialAlgo
        )
      }
      const bm = await apiBenchmark(data.grid)
      if (mounted) setBenchmarks(bm)
    })
    return () => {
      mounted = false
    }
  }, [])

  const applyScenario = useCallback(
    async (id: string) => {
      const sc = scenarios[id]
      if (!sc) return
      setScenarioId(id)
      const nextGrid = buildGrid(sc.crowded_cells ?? [])
      setGrid(nextGrid)
      setRobots(sc.robots)
      setOrders(sc.orders)
      setObstacles(sc.obstacles)
      setDynamicBlocks(sc.dynamic_blocks)
      setEvents([])
      if (id === 'scenario_3') {
        setNightMode(true)
        setEvents([
          {
            id: 'sc3-blk',
            severity: 'danger',
            title: 'Phát hiện rào chắn mới tại (12, 7)',
            detail: 'Cảm biến LiDAR (R = 3 ô) phát hiện đường cũ bị chặn. Đã kích hoạt Online Replan A* tính đường vòng an toàn.',
            timestamp: nowTimeLabel()
          },
          {
            id: 'sc3-adv',
            severity: 'success',
            title: 'Giao lộ đông người - Minimax Alpha-Beta',
            detail: 'Tác nhân MIN (người đi bộ + xe điện) tiến vào ngã tư. Robot MAX chọn nước đi tối ưu.',
            timestamp: nowTimeLabel()
          }
        ])
      } else {
        setNightMode(false)
      }
      appendLog(`Chuyển sang ${sc.name}`)
      await recomputeFleetPlans(
        nextGrid,
        sc.robots,
        sc.orders,
        sc.dynamic_blocks,
        sc.obstacles,
        id,
        searchAlgo,
        localAlgo,
        cspAlgo,
        adversarialAlgo
      )
      const bm = await apiBenchmark(nextGrid)
      setBenchmarks(bm)
    },
    [adversarialAlgo, appendLog, cspAlgo, localAlgo, recomputeFleetPlans, scenarios, searchAlgo]
  )

  const stepSimulationOnce = useCallback(async () => {
    const snap = simRef.current
    const prevRobots = snap.robots
    const prevObstacles = snap.obstacles
    const curBlocks = snap.dynamicBlocks
    const curGrid = snap.grid
    const curOrders = snap.orders

    const r1 = prevRobots[0]
    const goal = curOrders[0]?.target_pos ?? [5, 4]
    const allRobotPos = prevRobots.map((rb) => rb.pos)

    let nextObstacles = prevObstacles
    let advDecision: AdversarialDecision | null = null
    let stepEvents: RealTimeEvent[] = []

    if (r1) {
      const stepRes = await apiStepDynamic(
        curGrid,
        r1.pos,
        goal,
        r1.path ?? [],
        curBlocks,
        prevObstacles,
        adversarialAlgo,
        scenarioId,
        allRobotPos
      )
      nextObstacles = stepRes.obstacles
      advDecision = stepRes.adversarial
      stepEvents = stepRes.events
    }

    const forbiddenTiles = new Set<string>([
      '9,7', '13,7', '7,3', '19,6', '7,12', '15,12'
    ])
    for (const [bx, by] of curBlocks) {
      forbiddenTiles.add(`${bx},${by}`)
    }
    for (const ob of prevObstacles) {
      forbiddenTiles.add(`${ob.pos[0]},${ob.pos[1]}`)
    }
    for (const ob of nextObstacles) {
      forbiddenTiles.add(`${ob.pos[0]},${ob.pos[1]}`)
    }
    for (const rb of prevRobots) {
      forbiddenTiles.add(`${rb.pos[0]},${rb.pos[1]}`)
    }

    const nextRobots = prevRobots.map((r) => {
      const curKey = `${r.pos[0]},${r.pos[1]}`
      const path = r.path
      if (!path || path.length < 2) return r

      const curIdx = pathStepRef.current[r.id] ?? 0
      let dir = pathDirRef.current[r.id] ?? 1
      let nextIdx = curIdx + dir
      if (nextIdx >= path.length) {
        dir = -1
        nextIdx = Math.max(0, path.length - 2)
      } else if (nextIdx < 0) {
        dir = 1
        nextIdx = Math.min(path.length - 1, 1)
      }

      const candidatePos = path[nextIdx]
      const candKey = `${candidatePos[0]},${candidatePos[1]}`
      const shouldWait =
        forbiddenTiles.has(candKey) ||
        (r.id === 'R1' && advDecision?.chosen_action === 'WAIT')

      if (shouldWait) {
        forbiddenTiles.add(curKey)
        return r
      }

      forbiddenTiles.delete(curKey)
      forbiddenTiles.add(candKey)
      pathDirRef.current[r.id] = dir
      pathStepRef.current[r.id] = nextIdx

      const cell = curGrid[candidatePos[1]]?.[candidatePos[0]]
      const nextBat =
        cell === 'CHARGER'
          ? 100
          : Math.max(12, Number((r.battery - (cell === 'CROWDED' ? 0.6 : 0.25)).toFixed(1)))

      return {
        ...r,
        pos: candidatePos,
        battery: nextBat
      }
    })

    setRobots(nextRobots)
    setObstacles(nextObstacles)
    if (advDecision) {
      setAdversarialDecision(advDecision)
    }
    if (stepEvents.length > 0 && curBlocks.length > 0) {
      setEvents(stepEvents)
    }
  }, [adversarialAlgo, scenarioId])

  const stepDurationMs = speed === 4 ? 400 : speed === 2 ? 750 : 1250

  useEffect(() => {
    if (!isRunning) return
    const timer = setInterval(() => {
      stepSimulationOnce()
    }, stepDurationMs)
    return () => clearInterval(timer)
  }, [isRunning, stepDurationMs, stepSimulationOnce])

  const handleToggleBarrier = async (x: number, y: number) => {
    const exists = dynamicBlocks.some((b) => b[0] === x && b[1] === y)
    const nextBlocks: [number, number][] = exists
      ? dynamicBlocks.filter((b) => !(b[0] === x && b[1] === y))
      : [...dynamicBlocks, [x, y]]

    setDynamicBlocks(nextBlocks)
    appendLog(exists ? `Gỡ rào chắn tại (${x}, ${y})` : `Đặt rào chắn (${x}, ${y}) - Online Replan A*`)
    if (!exists) {
      setEvents((prev) => [
        {
          id: `blk-${x}-${y}-${Date.now()}`,
          severity: 'danger',
          title: `Phát hiện rào chắn mới tại (${x}, ${y})`,
          detail: 'Cảm biến LiDAR (R = 3 ô) phát hiện đường cũ bị chặn. Đã kích hoạt Online Replan A* tính đường vòng an toàn.',
          timestamp: nowTimeLabel()
        },
        ...prev.slice(0, 1)
      ])
    }

    await recomputeFleetPlans(
      grid,
      robots,
      orders,
      nextBlocks,
      obstacles,
      scenarioId,
      searchAlgo,
      localAlgo,
      cspAlgo,
      adversarialAlgo
    )
  }

  const handleAddOrder = async () => {
    const b = BUILDINGS[orders.length % BUILDINGS.length]
    const newOrder: OrderItem = {
      id: `ORD-${String(orders.length + 10).padStart(2, '0')}`,
      item_name: 'Đơn khẩn cấp mới',
      target_building: b.name,
      target_pos: b.gate,
      target_zone: b.zone,
      weight: 1.0,
      deadline: 16,
      priority: 1
    }
    const nextOrders = [...orders, newOrder]
    setOrders(nextOrders)
    setCspAlgo('min_conflicts')
    appendLog(`+ Thêm đơn ${newOrder.id} -> ${b.name} (Min-Conflicts)`)
    await recomputeFleetPlans(
      grid,
      robots,
      nextOrders,
      dynamicBlocks,
      obstacles,
      scenarioId,
      searchAlgo,
      localAlgo,
      'min_conflicts',
      adversarialAlgo
    )
  }

  const handleSearchChange = async (algo: SearchAlgo) => {
    setSearchAlgo(algo)
    appendLog(`Đổi thuật toán tìm đường: ${ALGO_DISPLAY[algo]}`)
    await recomputeFleetPlans(
      grid,
      robots,
      orders,
      dynamicBlocks,
      obstacles,
      scenarioId,
      algo,
      localAlgo,
      cspAlgo,
      adversarialAlgo
    )
  }

  const handleHeuristicChange = async (mode: HeuristicMode) => {
    setHeuristicMode(mode)
    appendLog(`Đổi hàm heuristic A*: ${mode}`)
    await recomputeFleetPlans(
      grid,
      robots,
      orders,
      dynamicBlocks,
      obstacles,
      scenarioId,
      searchAlgo,
      localAlgo,
      cspAlgo,
      adversarialAlgo,
      mode
    )
  }

  const handleLocalChange = async (algo: LocalSearchAlgo) => {
    setLocalAlgo(algo)
    appendLog(`Tối ưu thứ tự giao: ${algo.toUpperCase()}`)
    await recomputeFleetPlans(
      grid,
      robots,
      orders,
      dynamicBlocks,
      obstacles,
      scenarioId,
      searchAlgo,
      algo,
      cspAlgo,
      adversarialAlgo
    )
  }

  const handleCspChange = async (algo: CspAlgo) => {
    setCspAlgo(algo)
    appendLog(`Phân công đội xe CSP: ${algo.toUpperCase()}`)
    await recomputeFleetPlans(
      grid,
      robots,
      orders,
      dynamicBlocks,
      obstacles,
      scenarioId,
      searchAlgo,
      localAlgo,
      algo,
      adversarialAlgo
    )
  }

  const handleAdversarialChange = (algo: AdversarialAlgo) => {
    setAdversarialAlgo(algo)
    appendLog(`Tránh va chạm giao lộ: ${algo.toUpperCase()}`)
    const r1 = robots[0]
    if (r1) {
      const goal = orders[0]?.target_pos ?? [5, 4]
      setAdversarialDecision(runAdversarialLocal(grid, r1.pos, goal, obstacles, dynamicBlocks, algo))
    }
  }

  return (
    <div className={`app-root ${nightMode ? 'theme-night' : 'theme-day'}`}>
      <div className="canvas-layer">
        <CampusScene3D
          grid={grid}
          buildings={buildings}
          robots={robots}
          obstacles={obstacles}
          dynamicBlocks={dynamicBlocks}
          showExplored={showExplored}
          showLidar={showLidar}
          barrierMode={barrierMode}
          nightMode={nightMode}
          cameraPreset={cameraPreset}
          cameraSeq={cameraSeq}
          stepDurationMs={stepDurationMs}
          isRunning={isRunning}
          onUserCameraInteract={() => setCameraPreset('free')}
          onToggleBarrier={handleToggleBarrier}
        />
      </div>

      <HeaderBar
        nightMode={nightMode}
        backendOnline={backendOnline}
        assignedCount={assignedCount}
        totalOrders={orders.length}
        savedPercent={savedPercent}
        localMethod={localAlgo}
        r1Battery={robots[0]?.battery ?? 84}
      />

      <LeftControlPanel
        searchAlgo={searchAlgo}
        heuristicMode={heuristicMode}
        localAlgo={localAlgo}
        cspAlgo={cspAlgo}
        adversarialAlgo={adversarialAlgo}
        scenarioId={scenarioId}
        scenarios={scenarios}
        showExplored={showExplored}
        showLidar={showLidar}
        barrierMode={barrierMode}
        nightMode={nightMode}
        onChangeSearch={handleSearchChange}
        onChangeHeuristic={handleHeuristicChange}
        onChangeLocal={handleLocalChange}
        onChangeCsp={handleCspChange}
        onChangeAdversarial={handleAdversarialChange}
        onChangeScenario={applyScenario}
        onToggleExplored={() => setShowExplored((v) => !v)}
        onToggleLidar={() => setShowLidar((v) => !v)}
        onToggleBarrierMode={() => setBarrierMode((v) => !v)}
        onToggleNightMode={() => setNightMode((v) => !v)}
        onOpenComplexMode={(mode) => {
          setComplexMode(mode)
          setComplexModalOpen(true)
        }}
      />

      <RightTelemetryPanel
        robots={robots}
        benchmarks={benchmarks}
        cspSummary={cspSummary}
        events={events}
        logs={logs}
        nightMode={nightMode}
      />

      <MinimaxCard decision={adversarialDecision} nightMode={nightMode} />

      <TransportBar
        isRunning={isRunning}
        speed={speed}
        cameraPreset={cameraPreset}
        onToggleRun={() => setIsRunning((v) => !v)}
        onStepOnce={stepSimulationOnce}
        onCycleSpeed={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
        onAddOrder={handleAddOrder}
        onReset={() => applyScenario(scenarioId)}
        onChangeCamera={(preset) => {
          setCameraPreset(preset)
          setCameraSeq((n) => n + 1)
        }}
      />

      <ComplexDemoModal
        open={complexModalOpen}
        initialMode={complexMode}
        onClose={() => setComplexModalOpen(false)}
      />
    </div>
  )
}

export default App
