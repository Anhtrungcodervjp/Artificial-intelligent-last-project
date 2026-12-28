import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eye } from 'lucide-react'
import {
  apiAssignCsp,
  apiBenchmark,
  apiCampusInit,
  apiComplexDemo,
  apiOptimizeRoute,
  apiPathfind,
  apiStepDynamic
} from './api/client'
import { CampusMinimap } from './components/CampusMinimap'
import { CampusScene3D } from './components/CampusScene3D'
import { CommandPalette } from './components/CommandPalette'
import { Complex3DOverlayBar } from './components/Complex3DOverlayBar'
import { ComplexDemoModal } from './components/ComplexDemoModal'
import { HeaderBar } from './components/HeaderBar'
import { LeftControlPanel } from './components/LeftControlPanel'
import { MinimaxCard } from './components/MinimaxCard'
import { RightTelemetryPanel } from './components/RightTelemetryPanel'
import { SelectionInspector } from './components/SelectionInspector'
import { TransportBar } from './components/TransportBar'
import {
  BUILDINGS,
  buildGrid,
  getCampusInitLocal,
  isPassable,
  runAdversarialLocal,
  runBenchmarkLocal,
  SCENARIOS
} from './fallback/localEngine'
import {
  resolveBuildingName,
  type AdversarialAlgo,
  type AdversarialDecision,
  type AtmosphereMode,
  type BenchmarkEntry,
  type BuildingDef,
  type CameraPreset,
  type CellType,
  type ComplexAlgo,
  type ComplexOverlayState,
  type CspAlgo,
  type DockSection,
  type DynamicObstacle,
  type HeuristicMode,
  type LocalSearchAlgo,
  type OrderItem,
  type RealTimeEvent,
  type RoadToolMode,
  type RobotState,
  type ScenarioData,
  type SearchAlgo,
  type SelectedEntity,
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

const ATMOSPHERE_ORDER: AtmosphereMode[] = ['morning', 'sunset', 'night', 'rain']

const ATMOSPHERE_LABEL: Record<AtmosphereMode, string> = {
  morning: 'Sáng trong',
  sunset: 'Hoàng hôn',
  night: 'Đêm sao',
  rain: 'Mưa nhẹ'
}

function getBuildingCenter(b: BuildingDef): [number, number] {
  const fp = b.footprint as unknown
  const xMin = Array.isArray(fp) ? Number(fp[0]) : Number(b.footprint.x_min)
  const yMin = Array.isArray(fp) ? Number(fp[1]) : Number(b.footprint.y_min)
  const xMax = Array.isArray(fp) ? Number(fp[2]) : Number(b.footprint.x_max)
  const yMax = Array.isArray(fp) ? Number(fp[3]) : Number(b.footprint.y_max)
  return [(xMin + xMax) / 2, (yMin + yMax) / 2]
}

export const App: React.FC = () => {
  const initLocal = getCampusInitLocal()
  const [grid, setGrid] = useState<CellType[][]>(initLocal.grid)
  const [buildings, setBuildings] = useState<BuildingDef[]>(BUILDINGS)
  const [scenarios, setScenarios] = useState<Record<string, ScenarioData>>(SCENARIOS)
  const [scenarioId, setScenarioId] = useState<string>('scenario_1')
  const [backendOnline, setBackendOnline] = useState<boolean>(false)

  const [activeDock, setActiveDock] = useState<DockSection | null>(null)
  const [searchAlgo, setSearchAlgo] = useState<SearchAlgo>('astar')
  const [heuristicMode, setHeuristicMode] = useState<HeuristicMode>('manhattan')
  const [localAlgo, setLocalAlgo] = useState<LocalSearchAlgo>('sa')
  const [cspAlgo, setCspAlgo] = useState<CspAlgo>('ac3')
  const [adversarialAlgo, setAdversarialAlgo] = useState<AdversarialAlgo>('alphabeta')
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric')
  const [cameraSeq, setCameraSeq] = useState<number>(0)

  const [showExplored, setShowExplored] = useState<boolean>(true)
  const [showLidar, setShowLidar] = useState<boolean>(true)
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false)
  const [atmosphere, setAtmosphere] = useState<AtmosphereMode>('morning')
  const [timeOfDay, setTimeOfDay] = useState<number>(10.5)
  const [bloomEnabled, setBloomEnabled] = useState<boolean>(true)
  const [roadTool, setRoadTool] = useState<RoadToolMode>('none')
  const [autoOrbit, setAutoOrbit] = useState<boolean>(false)
  const [autoGlassFocus, setAutoGlassFocus] = useState<boolean>(true)
  const [isInteracting3D, setIsInteracting3D] = useState<boolean>(false)
  const [selectedRobotId, setSelectedRobotId] = useState<string>('R1')
  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity>(null)
  const [focusTargetPos, setFocusTargetPos] = useState<[number, number] | null>(null)
  const [deliveringRobots, setDeliveringRobots] = useState<Record<string, boolean>>({})

  const [complexOverlay, setComplexOverlay] = useState<ComplexOverlayState | null>(null)
  const [complexModalOpen, setComplexModalOpen] = useState<boolean>(false)
  const [complexMode, setComplexMode] = useState<ComplexAlgo>('and_or')

  const [presentationMode, setPresentationMode] = useState<boolean>(false)
  const [isRunning, setIsRunning] = useState<boolean>(true)
  const [speed, setSpeed] = useState<1 | 2 | 4>(2)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false)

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

  const nightMode = atmosphere === 'rain' || timeOfDay >= 18.3

  const pathStepRef = useRef<Record<string, number>>({ R1: 0, R2: 0, R3: 0 })
  const pathDirRef = useRef<Record<string, 1 | -1>>({ R1: 1, R2: 1, R3: 1 })
  const stuckTicksRef = useRef<Record<string, number>>({ R1: 0, R2: 0, R3: 0 })
  const replanningRobotsRef = useRef<Set<string>>(new Set())
  const robotMissionRef = useRef<
    Record<
      string,
      {
        homePos: [number, number]
        targetPos: [number, number]
        leg: 'to_target' | 'to_home'
      }
    >
  >({})
  const interactTimerRef = useRef<number | null>(null)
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

  useEffect(() => {
    return () => {
      if (interactTimerRef.current !== null) {
        window.clearTimeout(interactTimerRef.current)
      }
    }
  }, [])

  const appendLog = useCallback((message: string) => {
    setLogs((prev) => [{ id: `log-${Date.now()}-${Math.random()}`, time: nowTimeLabel(), message }, ...prev].slice(0, 20))
  }, [])

  const handleAtmosphereChange = useCallback(
    (mode: AtmosphereMode) => {
      setAtmosphere(mode)
      if (mode === 'morning') setTimeOfDay(10.5)
      if (mode === 'sunset') setTimeOfDay(17.5)
      if (mode === 'night') setTimeOfDay(21.5)
      appendLog(`Chuyển thời tiết sang: ${ATMOSPHERE_LABEL[mode]}`)
      if (mode === 'rain') {
        setEvents((prev) => [
          {
            id: `rain-${Date.now()}`,
            severity: 'warning',
            title: 'Mặt đường trơn trượt do mưa nhẹ',
            detail: 'Điều kiện mặt đường ẩm ướt liên kết trực tiếp với bài toán Nhóm 04 (AND-OR Search).',
            timestamp: nowTimeLabel()
          },
          ...prev.slice(0, 1)
        ])
      }
    },
    [appendLog]
  )

  const handleTimeOfDayChange = useCallback(
    (hour: number) => {
      const clamped = Math.max(6, Math.min(23, hour))
      setTimeOfDay(clamped)
      setAtmosphere((prev) => {
        if (prev === 'rain') return 'rain'
        if (clamped >= 18.5) return 'night'
        if (clamped >= 16.5 || clamped < 7.2) return 'sunset'
        return 'morning'
      })
    },
    []
  )

  useEffect(() => {
    if (!complexOverlay || !complexOverlay.autoPlay || complexOverlay.mode !== 'sensorless') {
      return
    }
    const maxStep = Math.max(0, (complexOverlay.data.belief_trace?.length ?? 1) - 1)
    if (maxStep === 0) return
    const timer = setInterval(() => {
      setComplexOverlay((prev) => {
        if (!prev || prev.mode !== 'sensorless' || !prev.autoPlay) return prev
        const nextIdx = prev.stepIdx >= maxStep ? 0 : prev.stepIdx + 1
        return { ...prev, stepIdx: nextIdx }
      })
    }, 950)
    return () => clearInterval(timer)
  }, [complexOverlay?.autoPlay, complexOverlay?.mode, complexOverlay?.data])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen((v) => !v)
        return
      }
      if (e.key === 'Escape' && !commandPaletteOpen && !complexModalOpen) {
        setSelectedEntity(null)
        return
      }
      const tag = (document.activeElement?.tagName ?? '').toUpperCase()
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (e.key === 'h' || e.key === 'H') {
        setPresentationMode((v) => !v)
      } else if (e.key === 'n' || e.key === 'N') {
        setAtmosphere((prev) => ATMOSPHERE_ORDER[(ATMOSPHERE_ORDER.indexOf(prev) + 1) % ATMOSPHERE_ORDER.length])
      } else if (e.key === 'o' || e.key === 'O') {
        setAutoOrbit((v) => !v)
      } else if (e.code === 'Space') {
        e.preventDefault()
        setIsRunning((v) => !v)
      } else if (e.key === '1') {
        setCameraPreset('isometric')
        setCameraSeq((n) => n + 1)
      } else if (e.key === '2') {
        setCameraPreset('follow_r1')
        setCameraSeq((n) => n + 1)
      } else if (e.key === '3') {
        setCameraPreset('intersection')
        setCameraSeq((n) => n + 1)
      } else if (e.key === '4') {
        setCameraPreset('top_down')
        setCameraSeq((n) => n + 1)
      } else if (e.key === '5') {
        setCameraPreset('cinema_tour')
        setCameraSeq((n) => n + 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [commandPaletteOpen, complexModalOpen])

  const liveDiffLabel = useMemo(() => {
    const cur = benchmarks.find((b) => b.algo === searchAlgo)
    const bfs = benchmarks.find((b) => b.algo === 'bfs')
    if (!cur) return `${ALGO_DISPLAY[searchAlgo]} Active`
    if (bfs && bfs.total_cost > 0 && bfs.nodes_expanded > 0 && cur.algo !== 'bfs') {
      const costDiff = Math.round(((cur.total_cost - bfs.total_cost) / bfs.total_cost) * 100)
      const nodesDiff = Math.round(((cur.nodes_expanded - bfs.nodes_expanded) / bfs.nodes_expanded) * 100)
      if (costDiff < 0 && nodesDiff < 0) {
        return `${ALGO_DISPLAY[searchAlgo]} ${costDiff}% cost`
      }
    }
    return `${ALGO_DISPLAY[searchAlgo]}: ${cur.total_cost}c`
  }, [benchmarks, searchAlgo])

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
          let firstOrder = rOrders[0]
          if (rOrders.length > 0) {
            const opt = await apiOptimizeRoute(activeGrid, r, rOrders, lAlgo, activeBlocks, scId)
            totalInitCost += opt.initial_cost
            totalOptCost += opt.optimized_cost
            const firstOptId = opt.optimized_order[0]
            if (firstOptId) {
              firstOrder = rOrders.find((o) => o.id === firstOptId) ?? firstOrder
            }
          }

          const primaryGoal: [number, number] =
            firstOrder?.target_pos ??
            BUILDINGS.find((b) => b.name === resolveBuildingName(r.target_building))?.gate ??
            [11, 5]

          const pathRes = await apiPathfind(activeGrid, r.pos, primaryGoal, sAlgo, activeBlocks, scId, hMode)
          robotMissionRef.current[r.id] = {
            homePos: [r.pos[0], r.pos[1]],
            targetPos: [primaryGoal[0], primaryGoal[1]],
            leg: 'to_target'
          }

          const loadSum = rOrders.reduce((acc, o) => acc + o.weight, 0)
          return {
            ...r,
            current_load: rOrders.length > 0 ? Number(loadSum.toFixed(1)) : r.current_load,
            target_building: resolveBuildingName(firstOrder?.target_building ?? r.target_building),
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
      stuckTicksRef.current = { R1: 0, R2: 0, R3: 0 }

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
      setSelectedEntity(null)
      setDeliveringRobots({})
      setEvents([])
      if (id === 'scenario_3') {
        setAtmosphere('night')
        setTimeOfDay(21.5)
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
        setAtmosphere('morning')
        setTimeOfDay(10.5)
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
    const blockedSet = new Set<string>()
    for (const [bx, by] of curBlocks) {
      forbiddenTiles.add(`${bx},${by}`)
      blockedSet.add(`${bx},${by}`)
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

    const arrivedRobots: { id: string; target: string }[] = []
    const detourRequests: {
      robotId: string
      from: [number, number]
      goalPos: [number, number]
      avoidCells: [number, number][]
      logOnApply?: string
    }[] = []

    const nextRobots = prevRobots.map((r) => {
      const curKey = `${r.pos[0]},${r.pos[1]}`
      const path = r.path
      if (!path || path.length < 2) return r

      const mission = robotMissionRef.current[r.id]
      const curIdx = pathStepRef.current[r.id] ?? 0
      let dir = pathDirRef.current[r.id] ?? 1
      let nextIdx = curIdx + dir

      if (nextIdx >= path.length || nextIdx < 0) {
        if (mission) {
          mission.leg = mission.leg === 'to_target' ? 'to_home' : 'to_target'
          const nextLegGoal = mission.leg === 'to_target' ? mission.targetPos : mission.homePos
          const oppEnd = nextIdx >= path.length ? path[0] : path[path.length - 1]
          const matchesFullLeg =
            oppEnd[0] === nextLegGoal[0] && oppEnd[1] === nextLegGoal[1]
          if (!matchesFullLeg) {
            if (!replanningRobotsRef.current.has(r.id)) {
              detourRequests.push({
                robotId: r.id,
                from: r.pos,
                goalPos: nextLegGoal,
                avoidCells: []
              })
            }
            forbiddenTiles.add(curKey)
            return r
          }
        }
        if (nextIdx >= path.length) {
          dir = -1
          nextIdx = Math.max(0, path.length - 2)
        } else {
          dir = 1
          nextIdx = Math.min(path.length - 1, 1)
        }
      }

      const activeGoal: [number, number] = mission
        ? mission.leg === 'to_target'
          ? mission.targetPos
          : mission.homePos
        : dir === 1
          ? path[path.length - 1]
          : path[0]

      const candidatePos = path[nextIdx]
      const candKey = `${candidatePos[0]},${candidatePos[1]}`
      const shouldWait =
        forbiddenTiles.has(candKey) ||
        (r.id === 'R1' && advDecision?.chosen_action?.toUpperCase() === 'WAIT')

      if (shouldWait) {
        const otherPositions = prevRobots
          .filter((other) => other.id !== r.id)
          .map((other) => other.pos)
        const avoidCells = [candidatePos, ...otherPositions].filter(
          (cell) => cell[0] !== activeGoal[0] || cell[1] !== activeGoal[1]
        )

        const advAction = advDecision?.chosen_action?.toLowerCase()
        if (
          r.id === 'R1' &&
          (advAction === 'left' || advAction === 'right') &&
          advDecision?.next_pos
        ) {
          const [ax, ay] = advDecision.next_pos
          const advKey = `${ax},${ay}`
          if (isPassable(curGrid, ax, ay, blockedSet) && !forbiddenTiles.has(advKey)) {
            forbiddenTiles.delete(curKey)
            forbiddenTiles.add(advKey)
            stuckTicksRef.current[r.id] = 0
            detourRequests.push({
              robotId: r.id,
              from: [ax, ay],
              goalPos: activeGoal,
              avoidCells,
              logOnApply: `Robot ${r.id} tự động đổi lộ trình tránh kẹt đường`
            })
            return {
              ...r,
              pos: [ax, ay] as [number, number]
            }
          }
        }

        const stuckLimit = r.id === 'R3' ? 1 : r.id === 'R2' ? 2 : 3
        stuckTicksRef.current[r.id] = (stuckTicksRef.current[r.id] ?? 0) + 1
        if (
          stuckTicksRef.current[r.id] >= stuckLimit &&
          !replanningRobotsRef.current.has(r.id)
        ) {
          if (r.id !== 'R1' || stuckTicksRef.current[r.id] >= stuckLimit + 1) {
            const sideOffsets: [number, number][] = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1]
            ]
            for (const [dx, dy] of sideOffsets) {
              const sx = r.pos[0] + dx
              const sy = r.pos[1] + dy
              if (sx === candidatePos[0] && sy === candidatePos[1]) continue
              const sKey = `${sx},${sy}`
              if (isPassable(curGrid, sx, sy, blockedSet) && !forbiddenTiles.has(sKey)) {
                forbiddenTiles.delete(curKey)
                forbiddenTiles.add(sKey)
                stuckTicksRef.current[r.id] = 0
                detourRequests.push({
                  robotId: r.id,
                  from: [sx, sy],
                  goalPos: activeGoal,
                  avoidCells,
                  logOnApply: `Robot ${r.id} chủ động tránh đường và định tuyến lại`
                })
                return {
                  ...r,
                  pos: [sx, sy] as [number, number]
                }
              }
            }
          }

          detourRequests.push({
            robotId: r.id,
            from: r.pos,
            goalPos: activeGoal,
            avoidCells,
            logOnApply: `Robot ${r.id} tự động đổi lộ trình tránh kẹt đường`
          })
        }
        forbiddenTiles.add(curKey)
        return r
      }

      stuckTicksRef.current[r.id] = 0
      forbiddenTiles.delete(curKey)
      forbiddenTiles.add(candKey)
      pathDirRef.current[r.id] = dir
      pathStepRef.current[r.id] = nextIdx

      if (
        candidatePos[0] === activeGoal[0] &&
        candidatePos[1] === activeGoal[1] &&
        (!mission || mission.leg === 'to_target')
      ) {
        arrivedRobots.push({ id: r.id, target: resolveBuildingName(r.target_building) })
      }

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

    if (detourRequests.length > 0) {
      for (const req of detourRequests) {
        replanningRobotsRef.current.add(req.robotId)
        apiPathfind(
          curGrid,
          req.from,
          req.goalPos,
          searchAlgo,
          [...curBlocks, ...req.avoidCells],
          scenarioId,
          heuristicMode
        )
          .then((res) => {
            if (res.found && res.path.length >= 2) {
              setRobots((prev) => {
                const curRobot = prev.find((rb) => rb.id === req.robotId)
                if (!curRobot) return prev
                const matchIdx = res.path.findIndex(
                  (pt) => pt[0] === curRobot.pos[0] && pt[1] === curRobot.pos[1]
                )
                if (matchIdx === -1) return prev
                pathStepRef.current[req.robotId] = matchIdx
                pathDirRef.current[req.robotId] = 1
                stuckTicksRef.current[req.robotId] = 0
                return prev.map((rb) =>
                  rb.id === req.robotId
                    ? { ...rb, path: res.path, explored_cells: res.explored_cells }
                    : rb
                )
              })
              if (req.logOnApply) {
                appendLog(req.logOnApply)
              }
            }
          })
          .finally(() => {
            replanningRobotsRef.current.delete(req.robotId)
          })
      }
    }

    if (arrivedRobots.length > 0) {
      setDeliveringRobots((prev) => {
        const updated = { ...prev }
        for (const item of arrivedRobots) {
          updated[item.id] = true
        }
        return updated
      })
      for (const item of arrivedRobots) {
        appendLog(`Robot ${item.id} mở khoang giao hàng tại ${item.target}`)
        setTimeout(() => {
          setDeliveringRobots((prev) => ({ ...prev, [item.id]: false }))
        }, 2800)
      }
    }

    setRobots(nextRobots)
    setObstacles(nextObstacles)
    if (advDecision) {
      setAdversarialDecision(advDecision)
    }
    if (stepEvents.length > 0 && curBlocks.length > 0) {
      setEvents(stepEvents)
    }
  }, [adversarialAlgo, appendLog, heuristicMode, scenarioId, searchAlgo])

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

  const handleRoadCellClick = async (x: number, y: number) => {
    if (roadTool === 'barrier') {
      await handleToggleBarrier(x, y)
      return
    }
    if (roadTool === 'crowded') {
      const nextGrid = grid.map((row) => [...row])
      const curCell = nextGrid[y]?.[x]
      if (curCell !== 'ROAD' && curCell !== 'CROWDED') return
      const nextCell: CellType = curCell === 'CROWDED' ? 'ROAD' : 'CROWDED'
      nextGrid[y][x] = nextCell
      setGrid(nextGrid)
      appendLog(nextCell === 'CROWDED' ? `Vẽ vùng đông người tại (${x}, ${y})` : `Gỡ vùng đông người tại (${x}, ${y})`)
      await recomputeFleetPlans(
        nextGrid,
        robots,
        orders,
        dynamicBlocks,
        obstacles,
        scenarioId,
        searchAlgo,
        localAlgo,
        cspAlgo,
        adversarialAlgo
      )
      const bm = await apiBenchmark(nextGrid)
      setBenchmarks(bm)
      return
    }
    if (roadTool === 'pedestrian') {
      const nextObs: DynamicObstacle = {
        id: `obs-user-${Date.now()}`,
        kind: 'pedestrian',
        name: `Sinh viên #${obstacles.length + 1}`,
        pos: [x, y],
        direction: [1, 0]
      }
      setObstacles((prev) => [...prev, nextObs])
      appendLog(`Thả ${nextObs.name} tại (${x}, ${y})`)
    }
  }

  const handleSelectBuilding = (building: BuildingDef) => {
    setSelectedEntity({ kind: 'building', id: building.id })
    setFocusTargetPos(getBuildingCenter(building))
    setAutoOrbit(false)
    setCameraPreset('focus_building')
    setCameraSeq((n) => n + 1)
  }

  const handleSelectRobot = (robotId: string) => {
    setSelectedRobotId(robotId)
    setSelectedEntity({ kind: 'robot', id: robotId })
  }

  const handleCreateOrderForBuilding = async (building: BuildingDef) => {
    const newOrder: OrderItem = {
      id: `ORD-${String(orders.length + 10).padStart(2, '0')}`,
      item_name: `Đơn nhanh -> ${building.name}`,
      target_building: building.name,
      target_pos: building.gate,
      target_zone: building.zone,
      weight: 1.0,
      deadline: 16,
      priority: 1
    }
    const nextOrders = [...orders, newOrder]
    setOrders(nextOrders)
    setCspAlgo('min_conflicts')
    appendLog(`+ Tạo đơn ${newOrder.id} -> ${building.name} (Min-Conflicts)`)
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

  const handleSetBuildingAsTarget = async (building: BuildingDef) => {
    const targetRobot = robots.find((r) => r.id === selectedRobotId) ?? robots[0]
    if (!targetRobot) return
    const pathRes = await apiPathfind(
      grid,
      targetRobot.pos,
      building.gate,
      searchAlgo,
      dynamicBlocks,
      scenarioId,
      heuristicMode
    )
    setRobots((prev) =>
      prev.map((r) =>
        r.id === targetRobot.id
          ? {
              ...r,
              target_building: building.name,
              path: pathRes.path,
              explored_cells: pathRes.explored_cells
            }
          : r
      )
    )
    pathStepRef.current[targetRobot.id] = 0
    pathDirRef.current[targetRobot.id] = 1
    stuckTicksRef.current[targetRobot.id] = 0
    robotMissionRef.current[targetRobot.id] = {
      homePos: robotMissionRef.current[targetRobot.id]?.homePos ?? [11, 3],
      targetPos: [building.gate[0], building.gate[1]],
      leg: 'to_target'
    }
    appendLog(`Đặt đích ${targetRobot.id} -> ${building.name} (${ALGO_DISPLAY[searchAlgo]})`)
  }

  const handleSendRobotToCharger = async (robotId: string) => {
    const targetRobot = robots.find((r) => r.id === robotId)
    if (!targetRobot) return
    const chargerGate: [number, number] = [15, 3]
    const pathRes = await apiPathfind(
      grid,
      targetRobot.pos,
      chargerGate,
      searchAlgo,
      dynamicBlocks,
      scenarioId,
      heuristicMode
    )
    setRobots((prev) =>
      prev.map((r) =>
        r.id === robotId
          ? {
              ...r,
              target_building: 'Trạm sạc pin',
              path: pathRes.path,
              explored_cells: pathRes.explored_cells
            }
          : r
      )
    )
    pathStepRef.current[robotId] = 0
    pathDirRef.current[robotId] = 1
    stuckTicksRef.current[robotId] = 0
    robotMissionRef.current[robotId] = {
      homePos: robotMissionRef.current[robotId]?.homePos ?? [11, 3],
      targetPos: [chargerGate[0], chargerGate[1]],
      leg: 'to_target'
    }
    appendLog(`Điều hướng ${robotId} về Trạm sạc pin (15, 3)`)
  }

  const handleActivateComplex3D = async (mode: ComplexAlgo) => {
    setComplexMode(mode)
    setSelectedEntity(null)
    const data = await apiComplexDemo(mode)
    setComplexOverlay({
      mode,
      data,
      stepIdx: 0,
      selectedBranchIdx: 0,
      autoPlay: false
    })
    const targetFocus: [number, number] = mode === 'sensorless' ? [6, 4.5] : [11, 4.5]
    setFocusTargetPos(targetFocus)
    setAutoOrbit(false)
    setCameraPreset('focus_building')
    setCameraSeq((n) => n + 1)
    appendLog(`Chiếu lớp Hologram 3D: Nhóm 04 (${mode})`)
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

  const ledStatusLine = `${ALGO_DISPLAY[searchAlgo]} | CSP ${assignedCount}/${orders.length} | ${localAlgo.toUpperCase()} -${savedPercent}%`
  const autoDimActive = autoGlassFocus && isInteracting3D && !presentationMode

  return (
    <div className={`app-root ${nightMode ? 'theme-night' : 'theme-day'} atmosphere-${atmosphere} ${autoDimActive ? 'auto-glass-dim' : ''}`}>
      <div className="canvas-layer">
        <CampusScene3D
          grid={grid}
          buildings={buildings}
          robots={robots}
          obstacles={obstacles}
          dynamicBlocks={dynamicBlocks}
          showExplored={showExplored}
          showLidar={showLidar}
          showHeatmap={showHeatmap}
          atmosphere={atmosphere}
          timeOfDay={timeOfDay}
          ledStatusLine={ledStatusLine}
          bloomEnabled={bloomEnabled}
          roadTool={roadTool}
          autoOrbit={autoOrbit}
          selectedRobotId={selectedRobotId}
          selectedEntity={selectedEntity}
          complexOverlay={complexOverlay}
          focusTargetPos={focusTargetPos}
          deliveringRobots={deliveringRobots}
          cameraPreset={cameraPreset}
          cameraSeq={cameraSeq}
          stepDurationMs={stepDurationMs}
          isRunning={isRunning}
          onUserCameraInteract={() => {
            if (interactTimerRef.current !== null) {
              window.clearTimeout(interactTimerRef.current)
              interactTimerRef.current = null
            }
            setIsInteracting3D(true)
            setCameraPreset('free')
            setAutoOrbit(false)
          }}
          onUserCameraInteractEnd={() => {
            if (interactTimerRef.current !== null) {
              window.clearTimeout(interactTimerRef.current)
            }
            interactTimerRef.current = window.setTimeout(() => {
              setIsInteracting3D(false)
              interactTimerRef.current = null
            }, 850)
          }}
          onRoadCellClick={handleRoadCellClick}
          onSelectBuilding={handleSelectBuilding}
          onSelectRobot={handleSelectRobot}
        />
      </div>

      <HeaderBar
        atmosphere={atmosphere}
        timeOfDay={timeOfDay}
        nightMode={nightMode}
        backendOnline={backendOnline}
        assignedCount={assignedCount}
        totalOrders={orders.length}
        savedPercent={savedPercent}
        localMethod={localAlgo}
        searchAlgo={searchAlgo}
        advAlgo={adversarialAlgo}
        liveDiffLabel={liveDiffLabel}
        presentationMode={presentationMode}
        onJumpToDock={(section) => setActiveDock((prev) => (prev === section ? null : section))}
        onChangeAtmosphere={handleAtmosphereChange}
        onChangeTimeOfDay={handleTimeOfDayChange}
        onTogglePresentation={() => setPresentationMode((v) => !v)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      />

      <Complex3DOverlayBar
        overlay={complexOverlay}
        presentationMode={presentationMode}
        onSwitchMode={handleActivateComplex3D}
        onStepChange={(nextStep) =>
          setComplexOverlay((prev) => (prev ? { ...prev, stepIdx: nextStep, autoPlay: false } : null))
        }
        onToggleAutoPlay={() =>
          setComplexOverlay((prev) => (prev ? { ...prev, autoPlay: !prev.autoPlay } : null))
        }
        onSelectBranch={(idx) =>
          setComplexOverlay((prev) => (prev ? { ...prev, selectedBranchIdx: idx } : null))
        }
        onOpenDetailModal={() => {
          if (complexOverlay) {
            setComplexMode(complexOverlay.mode)
            setComplexModalOpen(true)
          }
        }}
        onClose={() => setComplexOverlay(null)}
      />

      {!complexOverlay && (
        <SelectionInspector
          selectedEntity={selectedEntity}
          buildings={buildings}
          robots={robots}
          orders={orders}
          selectedRobotId={selectedRobotId}
          nightMode={nightMode}
          presentationMode={presentationMode}
          onClose={() => setSelectedEntity(null)}
          onCreateOrderForBuilding={handleCreateOrderForBuilding}
          onSetBuildingAsTarget={handleSetBuildingAsTarget}
          onFollowRobot={(id) => {
            setSelectedRobotId(id)
            setCameraPreset('follow_r1')
            setCameraSeq((n) => n + 1)
          }}
          onSendRobotToCharger={handleSendRobotToCharger}
        />
      )}

      {presentationMode && (
        <button
          type="button"
          className="glass-panel presentation-exit-pill"
          onClick={() => setPresentationMode(false)}
          title="Hiện lại bảng điều khiển (Phím H)"
        >
          <Eye size={14} />
          <span>Hiện bảng điều khiển (H)</span>
        </button>
      )}

      <LeftControlPanel
        activeDock={activeDock}
        searchAlgo={searchAlgo}
        heuristicMode={heuristicMode}
        localAlgo={localAlgo}
        cspAlgo={cspAlgo}
        adversarialAlgo={adversarialAlgo}
        activeComplexMode={complexOverlay?.mode ?? null}
        scenarioId={scenarioId}
        scenarios={scenarios}
        showExplored={showExplored}
        showLidar={showLidar}
        showHeatmap={showHeatmap}
        atmosphere={atmosphere}
        timeOfDay={timeOfDay}
        bloomEnabled={bloomEnabled}
        roadTool={roadTool}
        autoOrbit={autoOrbit}
        autoGlassFocus={autoGlassFocus}
        presentationMode={presentationMode}
        onChangeActiveDock={setActiveDock}
        onChangeSearch={handleSearchChange}
        onChangeHeuristic={handleHeuristicChange}
        onChangeLocal={handleLocalChange}
        onChangeCsp={handleCspChange}
        onChangeAdversarial={handleAdversarialChange}
        onChangeScenario={applyScenario}
        onToggleExplored={() => setShowExplored((v) => !v)}
        onToggleLidar={() => setShowLidar((v) => !v)}
        onToggleHeatmap={() => setShowHeatmap((v) => !v)}
        onChangeAtmosphere={handleAtmosphereChange}
        onChangeTimeOfDay={handleTimeOfDayChange}
        onToggleBloom={() => setBloomEnabled((v) => !v)}
        onChangeRoadTool={setRoadTool}
        onToggleAutoOrbit={() => setAutoOrbit((v) => !v)}
        onToggleAutoGlassFocus={() => setAutoGlassFocus((v) => !v)}
        onOpenComplexMode={handleActivateComplex3D}
      />

      <RightTelemetryPanel
        robots={robots}
        selectedRobotId={selectedRobotId}
        benchmarks={benchmarks}
        cspSummary={cspSummary}
        events={events}
        logs={logs}
        nightMode={nightMode}
        searchAlgo={searchAlgo}
        presentationMode={presentationMode}
        onSelectRobot={handleSelectRobot}
      />

      <MinimaxCard
        decision={adversarialDecision}
        nightMode={nightMode}
        presentationMode={presentationMode}
      />

      <CampusMinimap
        grid={grid}
        buildings={buildings}
        robots={robots}
        obstacles={obstacles}
        dynamicBlocks={dynamicBlocks}
        selectedRobotId={selectedRobotId}
        complexOverlay={complexOverlay}
        nightMode={nightMode}
        presentationMode={presentationMode}
        onFocusMapPoint={(pt) => {
          setFocusTargetPos(pt)
          setAutoOrbit(false)
          setCameraPreset('focus_building')
          setCameraSeq((n) => n + 1)
        }}
      />

      <TransportBar
        isRunning={isRunning}
        speed={speed}
        cameraPreset={cameraPreset}
        selectedRobotId={selectedRobotId}
        autoOrbit={autoOrbit}
        presentationMode={presentationMode}
        onToggleRun={() => setIsRunning((v) => !v)}
        onStepOnce={stepSimulationOnce}
        onCycleSpeed={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
        onAddOrder={handleAddOrder}
        onReset={() => applyScenario(scenarioId)}
        onChangeCamera={(preset) => {
          setCameraPreset(preset)
          setCameraSeq((n) => n + 1)
        }}
        onToggleAutoOrbit={() => setAutoOrbit((v) => !v)}
      />

      <ComplexDemoModal
        open={complexModalOpen}
        initialMode={complexMode}
        nightMode={nightMode}
        grid={grid}
        onClose={() => setComplexModalOpen(false)}
      />

      <CommandPalette
        open={commandPaletteOpen}
        atmosphere={atmosphere}
        bloomEnabled={bloomEnabled}
        showHeatmap={showHeatmap}
        roadTool={roadTool}
        autoOrbit={autoOrbit}
        searchAlgo={searchAlgo}
        localAlgo={localAlgo}
        cspAlgo={cspAlgo}
        adversarialAlgo={adversarialAlgo}
        scenarioId={scenarioId}
        scenarios={scenarios}
        cameraPreset={cameraPreset}
        presentationMode={presentationMode}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectSearch={handleSearchChange}
        onSelectLocal={handleLocalChange}
        onSelectComplex={handleActivateComplex3D}
        onSelectCsp={handleCspChange}
        onSelectAdversarial={handleAdversarialChange}
        onSelectScenario={applyScenario}
        onSelectCamera={(preset) => {
          setCameraPreset(preset)
          setCameraSeq((n) => n + 1)
        }}
        onChangeAtmosphere={handleAtmosphereChange}
        onToggleBloom={() => setBloomEnabled((v) => !v)}
        onToggleHeatmap={() => setShowHeatmap((v) => !v)}
        onChangeRoadTool={setRoadTool}
        onToggleAutoOrbit={() => setAutoOrbit((v) => !v)}
        onTogglePresentation={() => setPresentationMode((v) => !v)}
      />
    </div>
  )
}

export default App
