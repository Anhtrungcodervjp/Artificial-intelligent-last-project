import {
  getCampusInitLocal,
  runBenchmarkLocal,
  runComplexDemoLocal,
  runCspLocal,
  runOptimizeLocal,
  runPathfindLocal,
  runStepDynamicLocal
} from '../fallback/localEngine'
import type {
  AdversarialAlgo,
  AdversarialDecision,
  BenchmarkEntry,
  BuildingDef,
  CampusInitResponse,
  CellType,
  ComplexAlgo,
  ComplexDemoResponse,
  ComplexPlanTreeNode,
  CspAlgo,
  CspAssignResponse,
  DynamicObstacle,
  HeuristicMode,
  LocalSearchAlgo,
  OptimizeRouteResponse,
  OrderItem,
  PathfindResponse,
  RobotState,
  ScenarioData,
  SearchAlgo,
  StepDynamicResponse
} from '../types/campus'

const API_BASE = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE) || '/api'

async function fetchJsonWithTimeout<T>(url: string, options?: RequestInit, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers ?? {})
      }
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

interface RawServerInit {
  map?: {
    width?: number
    height?: number
    grid?: CellType[][]
    buildings?: Record<string, BuildingDef> | BuildingDef[]
  }
  width?: number
  height?: number
  grid?: CellType[][]
  buildings?: BuildingDef[]
  scenarios?: Record<string, Record<string, unknown>>
}

const OBSTACLE_NAME_MAP: Record<string, string> = {
  'Sinh vien di bo 1': 'Sinh viên đi bộ 1',
  'Sinh vien di bo 2': 'Sinh viên đi bộ 2',
  'Xe dien noi khu': 'Xe điện nội khu',
  'Nhom sinh vien': 'Nhóm sinh viên'
}

function normalizeObstacleName(name: string): string {
  return OBSTACLE_NAME_MAP[name] ?? name
}

function normalizeScenario(rawSc: Record<string, unknown>, fallbackSc?: ScenarioData): ScenarioData {
  const rawRobots = (rawSc.robots as RobotState[] | undefined) ?? fallbackSc?.robots ?? []
  const robots: RobotState[] = rawRobots.map((r) => ({
    ...r,
    path: r.path ?? [],
    explored_cells: r.explored_cells ?? []
  }))
  const orders = (rawSc.orders as OrderItem[] | undefined) ?? fallbackSc?.orders ?? []
  const rawObstacles =
    (rawSc.obstacles as DynamicObstacle[] | undefined) ??
    (rawSc.dynamic_obstacles as DynamicObstacle[] | undefined) ??
    fallbackSc?.obstacles ??
    []
  const obstacles = rawObstacles.map((ob) => ({
    ...ob,
    name: normalizeObstacleName(ob.name)
  }))
  const dynamicBlocks =
    (rawSc.dynamic_blocks as [number, number][] | undefined) ??
    (rawSc.blocked_cells as [number, number][] | undefined) ??
    fallbackSc?.dynamic_blocks ??
    []
  const crowdedCells =
    (rawSc.crowded_cells as [number, number][] | undefined) ??
    (rawSc.extra_crowded as [number, number][] | undefined) ??
    fallbackSc?.crowded_cells ??
    []

  return {
    id: String(rawSc.id ?? fallbackSc?.id ?? 'scenario_1'),
    name: String(rawSc.name ?? fallbackSc?.name ?? 'Kịch bản 1'),
    description: String(rawSc.description ?? fallbackSc?.description ?? ''),
    robots,
    orders,
    dynamic_blocks: dynamicBlocks,
    obstacles,
    crowded_cells: crowdedCells
  }
}

function normalizeBuilding(b: Record<string, unknown>, idx: number): BuildingDef {
  const fp = b.footprint as unknown
  let footprint = { x_min: 10, x_max: 12, y_min: 1, y_max: 2 }
  if (Array.isArray(fp) && fp.length >= 4) {
    footprint = {
      x_min: Number(fp[0]),
      y_min: Number(fp[1]),
      x_max: Number(fp[2]),
      y_max: Number(fp[3])
    }
  } else if (fp && typeof fp === 'object') {
    const obj = fp as Record<string, unknown>
    footprint = {
      x_min: Number(obj.x_min ?? 10),
      x_max: Number(obj.x_max ?? 12),
      y_min: Number(obj.y_min ?? 1),
      y_max: Number(obj.y_max ?? 2)
    }
  }
  const id = String(b.id ?? `B-${idx}`)
  const heightMap: Record<string, number> = {
    HUB: 1.85,
    LIB: 2.0,
    LAB_AI: 1.9,
    CHARGER_STATION: 1.35,
    HALL_A: 1.75,
    MULTI: 1.55,
    DORM: 2.1,
    HALL_B: 1.65,
    OFFICE: 1.45
  }
  return {
    id,
    name: String(b.name ?? id),
    zone: String(b.zone ?? 'CENTER'),
    color: String(b.color ?? '#64748B'),
    footprint,
    gate: (b.gate as [number, number]) ?? [11, 3],
    height: typeof b.height === 'number' ? b.height : (heightMap[id] ?? 1.7)
  }
}

export async function apiCampusInit(): Promise<{ data: CampusInitResponse; online: boolean }> {
  const local = getCampusInitLocal()
  try {
    const raw = await fetchJsonWithTimeout<RawServerInit>(`${API_BASE}/campus-init`)
    const mapObj = raw.map ?? raw
    const rawBuildings = mapObj.buildings
    const rawList = Array.isArray(rawBuildings)
      ? rawBuildings
      : rawBuildings && typeof rawBuildings === 'object'
        ? Object.values(rawBuildings)
        : []
    const buildings: BuildingDef[] =
      rawList.length > 0
        ? rawList.map((b, idx) => normalizeBuilding(b as unknown as Record<string, unknown>, idx))
        : local.buildings

    const grid = mapObj.grid && Array.isArray(mapObj.grid) ? mapObj.grid : local.grid
    const width = mapObj.width ?? local.width
    const height = mapObj.height ?? local.height

    const scenarios: Record<string, ScenarioData> = {}
    if (raw.scenarios && typeof raw.scenarios === 'object') {
      for (const [key, val] of Object.entries(raw.scenarios)) {
        scenarios[key] = normalizeScenario(val, local.scenarios[key])
      }
    } else {
      Object.assign(scenarios, local.scenarios)
    }

    return {
      data: { width, height, grid, buildings, scenarios },
      online: true
    }
  } catch {
    return { data: local, online: false }
  }
}

export async function apiPathfind(
  grid: CellType[][],
  start: [number, number],
  goal: [number, number],
  algo: SearchAlgo,
  dynamicBlocks: [number, number][],
  scenarioId = 'scenario_1',
  heuristicMode: HeuristicMode = 'manhattan'
): Promise<PathfindResponse> {
  try {
    return await fetchJsonWithTimeout<PathfindResponse>(`${API_BASE}/pathfind`, {
      method: 'POST',
      body: JSON.stringify({
        scenario_id: scenarioId,
        start,
        goal,
        algo,
        heuristic_mode: heuristicMode,
        dynamic_blocks: dynamicBlocks
      })
    })
  } catch {
    return runPathfindLocal(grid, start, goal, algo, dynamicBlocks, heuristicMode)
  }
}

export async function apiAssignCsp(
  robots: RobotState[],
  orders: OrderItem[],
  mode: CspAlgo,
  dynamicBlocks: [number, number][],
  scenarioId: string
): Promise<CspAssignResponse> {
  try {
    return await fetchJsonWithTimeout<CspAssignResponse>(`${API_BASE}/assign-csp`, {
      method: 'POST',
      body: JSON.stringify({
        scenario_id: scenarioId,
        mode,
        robots,
        orders,
        dynamic_blocks: dynamicBlocks
      })
    })
  } catch {
    return runCspLocal(robots, orders, mode)
  }
}

export async function apiOptimizeRoute(
  grid: CellType[][],
  robot: RobotState,
  orders: OrderItem[],
  method: LocalSearchAlgo,
  dynamicBlocks: [number, number][],
  scenarioId: string
): Promise<OptimizeRouteResponse> {
  try {
    return await fetchJsonWithTimeout<OptimizeRouteResponse>(`${API_BASE}/optimize-route`, {
      method: 'POST',
      body: JSON.stringify({
        scenario_id: scenarioId,
        robot_id: robot.id,
        robot,
        orders,
        method,
        dynamic_blocks: dynamicBlocks
      })
    })
  } catch {
    return runOptimizeLocal(grid, robot, orders, method, dynamicBlocks)
  }
}

export async function apiStepDynamic(
  grid: CellType[][],
  robotPos: [number, number],
  goal: [number, number],
  currentPath: [number, number][],
  actualBlocks: [number, number][],
  obstacles: DynamicObstacle[],
  adversarialAlgo: AdversarialAlgo,
  scenarioId = 'scenario_3',
  allRobotPositions: [number, number][] = []
): Promise<StepDynamicResponse> {
  const localStep = runStepDynamicLocal(
    grid,
    robotPos,
    goal,
    currentPath,
    actualBlocks,
    obstacles,
    adversarialAlgo,
    allRobotPositions
  )
  try {
    const raw = await fetchJsonWithTimeout<{
      replan?: {
        detected_blocks?: [number, number][]
        replanned?: boolean
        new_path?: [number, number][]
        explored_cells?: [number, number][]
        blocked_segment?: [number, number][]
      }
      adversarial?: AdversarialDecision
      obstacles?: DynamicObstacle[]
    }>(`${API_BASE}/step-dynamic`, {
      method: 'POST',
      body: JSON.stringify({
        scenario_id: scenarioId,
        robot_state: { pos: robotPos, sensor_radius: 3 },
        goal,
        current_path: currentPath,
        known_blocks: actualBlocks,
        actual_blocks: actualBlocks,
        obstacles,
        all_robot_positions: allRobotPositions,
        adversarial_algo: adversarialAlgo,
        depth: 3
      })
    })
    const serverObstacles = Array.isArray(raw.obstacles) && raw.obstacles.length > 0
      ? raw.obstacles.map((ob) => ({ ...ob, name: normalizeObstacleName(ob.name) }))
      : localStep.obstacles
    return {
      ...localStep,
      detected_blocks: raw.replan?.detected_blocks ?? localStep.detected_blocks,
      replanned: raw.replan?.replanned ?? localStep.replanned,
      new_path: raw.replan?.new_path && raw.replan.new_path.length > 0 ? raw.replan.new_path : localStep.new_path,
      explored_cells: raw.replan?.explored_cells ?? localStep.explored_cells,
      blocked_segment: raw.replan?.blocked_segment ?? localStep.blocked_segment,
      obstacles: serverObstacles,
      adversarial: raw.adversarial ?? localStep.adversarial
    }
  } catch {
    return localStep
  }
}

const BENCHMARK_META: Record<string, { label: string; color: string; category: string }> = {
  bfs: { label: 'BFS (Uninformed)', color: '#64748B', category: 'Uninformed' },
  dfs: { label: 'DFS (Uninformed)', color: '#475569', category: 'Uninformed' },
  ucs: { label: 'UCS (Uninformed)', color: '#38BDF8', category: 'Uninformed' },
  greedy: { label: 'Greedy (Informed)', color: '#F59E0B', category: 'Informed' },
  astar: { label: 'A* (Informed)', color: '#22C55E', category: 'Informed' },
  rbfs: { label: 'RBFS (Informed)', color: '#10B981', category: 'Informed' }
}

export async function apiBenchmark(grid: CellType[][]): Promise<BenchmarkEntry[]> {
  try {
    const res = await fetchJsonWithTimeout<{
      search_comparison?: Array<Record<string, unknown>>
    }>(`${API_BASE}/benchmark`)
    if (Array.isArray(res.search_comparison) && res.search_comparison.length > 0) {
      return res.search_comparison.slice(0, 6).map((item) => {
        const rawAlgo = String(item.algo ?? 'astar').toLowerCase()
        const key = rawAlgo.includes('a*') || rawAlgo.includes('astar') ? 'astar' : rawAlgo
        const meta = BENCHMARK_META[key] ?? {
          label: String(item.algo ?? 'Search'),
          color: '#38BDF8',
          category: 'Search'
        }
        return {
          algo: key,
          label: String(item.label ?? meta.label),
          category: String(item.category ?? meta.category),
          nodes_expanded: Number(item.nodes_expanded ?? 0),
          total_cost: Number(item.total_cost ?? 0),
          time_ms: Number(item.time_ms ?? 0),
          color: String(item.color ?? meta.color)
        }
      })
    }
    return runBenchmarkLocal(grid)
  } catch {
    return runBenchmarkLocal(grid)
  }
}

export async function apiComplexDemo(mode: ComplexAlgo): Promise<ComplexDemoResponse> {
  const local = runComplexDemoLocal(mode)
  try {
    const res = await fetchJsonWithTimeout<Record<string, unknown>>(`${API_BASE}/complex-demo`, {
      method: 'POST',
      body: JSON.stringify({ demo_type: mode })
    })
    if (mode === 'and_or' && res && res.algo === 'and_or_search') {
      return {
        mode: 'and_or',
        source: 'backend',
        title: 'AND-OR Search (Hành động bất định - đường trơn trượt)',
        summary: 'Mỗi nút OR chọn một hướng di chuyển, môi trường sinh ra các nhánh kết quả AND (đi đúng hướng hoặc trượt ngang). Kế hoạch chỉ hợp lệ khi mọi nhánh AND đều tới đích.',
        found: Boolean(res.found),
        nodes_expanded: Number(res.nodes_expanded ?? 0),
        time_ms: Number(res.time_ms ?? 0),
        contingency_branches: Number(res.contingency_branches ?? 0),
        plan_tree: (res.plan_tree as ComplexPlanTreeNode | undefined) ?? undefined,
        path: (res.nominal_path as [number, number][] | undefined) ?? []
      }
    }
    if (mode === 'sensorless' && res && res.algo === 'sensorless_search') {
      return {
        mode: 'sensorless',
        source: 'backend',
        title: 'Sensorless Search (Không có quan sát - Belief-State BFS)',
        summary: 'Robot không dùng cảm biến để biết vị trí hiện tại trong tập trạng thái tin cậy ban đầu. Thuật toán tìm chuỗi hành động cố định dồn toàn bộ belief state về đúng đích Thư viện (5, 4).',
        found: Boolean(res.found),
        nodes_expanded: Number(res.nodes_expanded ?? 0),
        time_ms: Number(res.time_ms ?? 0),
        initial_belief: (res.initial_belief as [number, number][] | undefined) ?? [],
        final_belief: (res.final_belief as [number, number][] | undefined) ?? [],
        plan_actions: (res.plan_actions as string[] | undefined) ?? [],
        belief_trace: (res.belief_trace as ComplexDemoResponse['belief_trace']) ?? [],
        path: (res.path as [number, number][] | undefined) ?? []
      }
    }
    if (mode === 'partially_observable' && res && res.algo === 'partially_observable_search') {
      return {
        mode: 'partially_observable',
        source: 'backend',
        title: 'Partially Observable Search (Quan sát một phần - Belief-State)',
        summary: 'Robot nhận cảm biến cục bộ (loại ô đường + hướng mở U/R/D/L) để tách tập belief state thành các nhánh quan sát riêng biệt, lập kế hoạch có điều kiện đưa mọi nhánh về Hub (11, 3).',
        found: Boolean(res.found),
        nodes_expanded: Number(res.nodes_expanded ?? 0),
        time_ms: Number(res.time_ms ?? 0),
        belief_states_count: Number(res.belief_states_count ?? 0),
        initial_belief: (res.initial_belief as [number, number][] | undefined) ?? [],
        belief_trace: (res.belief_trace as ComplexDemoResponse['belief_trace']) ?? [],
        plan_tree: (res.plan_tree as ComplexPlanTreeNode | undefined) ?? undefined,
        path: (res.path as [number, number][] | undefined) ?? []
      }
    }
    return local
  } catch {
    return local
  }
}
