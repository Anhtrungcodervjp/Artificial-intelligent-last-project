export type CellType = 'ROAD' | 'CROWDED' | 'RESTRICTED' | 'CHARGER' | 'BUILDING'

export type SearchAlgo = 'bfs' | 'dfs' | 'ucs' | 'greedy' | 'astar' | 'rbfs'
export type HeuristicMode = 'manhattan' | 'terrain'
export type LocalSearchAlgo = 'hc' | 'beam' | 'sa'
export type ComplexAlgo = 'and_or' | 'sensorless' | 'partially_observable'
export type CspAlgo = 'ac3' | 'bt_fc' | 'min_conflicts'
export type AdversarialAlgo = 'minimax' | 'alphabeta' | 'expectimax'
export type CameraPreset =
  | 'isometric'
  | 'follow_r1'
  | 'cinema_tour'
  | 'intersection'
  | 'top_down'
  | 'focus_building'
  | 'free'
export type AtmosphereMode = 'morning' | 'sunset' | 'night' | 'rain'
export type RoadToolMode = 'none' | 'barrier' | 'crowded' | 'pedestrian'
export type DockSection = '01' | '02' | '03' | '04' | '05' | '06' | 'settings'
export type SelectedEntity =
  | { kind: 'building'; id: string }
  | { kind: 'robot'; id: string }
  | null

export interface ComplexOverlayState {
  mode: ComplexAlgo
  data: ComplexDemoResponse
  stepIdx: number
  selectedBranchIdx: number
  autoPlay: boolean
}

export const BUILDING_NAME_MAP: Record<string, string> = {
  HUB: 'Hub nhận hàng',
  LIB: 'Thư viện',
  LAB_AI: 'Phòng Lab AI',
  CHARGER_STATION: 'Trạm sạc pin',
  HALL_A: 'Giảng đường A',
  MULTI: 'Nhà đa năng',
  DORM: 'Ký túc xá',
  HALL_B: 'Giảng đường B',
  OFFICE: 'Văn phòng'
}

export function resolveBuildingName(codeOrName?: string): string {
  if (!codeOrName) return 'Hub nhận hàng'
  return BUILDING_NAME_MAP[codeOrName] ?? codeOrName
}

export interface BuildingDef {
  id: string
  name: string
  zone: string
  color: string
  footprint: {
    x_min: number
    x_max: number
    y_min: number
    y_max: number
  }
  gate: [number, number]
  height?: number
}

export interface RobotState {
  id: string
  name: string
  color: string
  pos: [number, number]
  battery: number
  max_load: number
  current_load: number
  allowed_zones: string[]
  sensor_radius: number
  target_building?: string
  path?: [number, number][]
  explored_cells?: [number, number][]
  blocked_segment?: [number, number][]
  replan_path?: [number, number][]
  status_text?: string
}

export interface OrderItem {
  id: string
  item_name: string
  target_building: string
  target_pos: [number, number]
  target_zone: string
  weight: number
  deadline: number
  priority: number
}

export interface DynamicObstacle {
  id: string
  kind: 'pedestrian' | 'cart'
  name: string
  pos: [number, number]
  direction: [number, number]
}

export interface ScenarioData {
  id: string
  name: string
  description: string
  robots: RobotState[]
  orders: OrderItem[]
  dynamic_blocks: [number, number][]
  obstacles: DynamicObstacle[]
  crowded_cells?: [number, number][]
}

export interface CampusInitResponse {
  width: number
  height: number
  grid: CellType[][]
  buildings: BuildingDef[]
  scenarios: Record<string, ScenarioData>
}

export interface PathfindResponse {
  algo: string
  found: boolean
  path: [number, number][]
  explored_cells: [number, number][]
  total_cost: number
  battery_used: number
  nodes_expanded: number
  max_frontier: number
  time_ms: number
}

export interface OptimizeRouteResponse {
  robot_id: string
  method: string
  initial_order: string[]
  optimized_order: string[]
  waypoints: [number, number][]
  full_path: [number, number][]
  initial_cost: number
  optimized_cost: number
  saved_percent: number
  needs_charging: boolean
  charger_pos: [number, number] | null
  iterations: number
  history: number[]
  time_ms: number
}

export interface CspAssignResponse {
  mode: string
  valid: boolean
  assignments: Record<string, string>
  robot_orders: Record<string, string[]>
  initial_domains: Record<string, string[]>
  pruned_domains: Record<string, string[]>
  steps: number
  nodes_visited: number
  time_ms: number
  explanation: string[]
}

export interface AdversarialCandidate {
  action: string
  label: string
  next_pos: [number, number]
  score: number
  note?: string
}

export interface AdversarialDecision {
  algo: string
  depth: number
  chosen_action: string
  chosen_label: string
  next_pos: [number, number]
  best_score: number
  nodes_evaluated: number
  pruned_branches: number
  candidates: AdversarialCandidate[]
}

export interface StepDynamicResponse {
  robot_pos: [number, number]
  detected_blocks: [number, number][]
  replanned: boolean
  new_path: [number, number][]
  explored_cells: [number, number][]
  blocked_segment: [number, number][]
  obstacles: DynamicObstacle[]
  adversarial: AdversarialDecision | null
  events: RealTimeEvent[]
}

export interface ComplexPlanTreeNode {
  type: 'OR' | 'AND' | 'GOAL'
  action?: string
  pos?: [number, number]
  belief?: [number, number][]
  next?: ComplexPlanTreeNode
  outcomes?: ComplexPlanTreeNode[]
  branches?: {
    percept: string
    belief: [number, number][]
    next: ComplexPlanTreeNode
  }[]
}

export interface ComplexDemoResponse {
  mode: ComplexAlgo
  source: 'backend' | 'fallback'
  title: string
  summary: string
  found: boolean
  nodes_expanded: number
  time_ms: number
  belief_states_count?: number
  contingency_branches?: number
  initial_belief?: [number, number][]
  final_belief?: [number, number][]
  plan_actions?: string[]
  belief_trace?: {
    step: number
    action: string
    percept?: string
    belief: [number, number][]
    belief_size: number
  }[]
  plan_tree?: ComplexPlanTreeNode
  path: [number, number][]
}

export interface BenchmarkEntry {
  algo: string
  label: string
  category: string
  nodes_expanded: number
  total_cost: number
  time_ms: number
  color: string
}

export interface RealTimeEvent {
  id: string
  severity: 'danger' | 'success' | 'info' | 'warning'
  title: string
  detail: string
  timestamp: string
}

export interface SystemLogItem {
  id: string
  time: string
  message: string
}
