from dataclasses import dataclass, field


GRID_WIDTH = 24
GRID_HEIGHT = 16

DIRECTIONS = [(0, -1), (1, 0), (0, 1), (-1, 0)]

CELL_COSTS = {
    "ROAD": 1,
    "CROWDED": 3,
    "CHARGER": 1,
}

CELL_BATTERY_COSTS = {
    "ROAD": 1.0,
    "CROWDED": 2.0,
    "CHARGER": 1.0,
}

CHARGER_CELLS = [(15, 3), (16, 3)]

BUILDINGS_DATA = {
    "HUB": {
        "id": "HUB",
        "name": "Hub nhận hàng",
        "zone": "NORTH",
        "color": "#10B981",
        "footprint": (10, 1, 12, 2),
        "gate": (11, 3),
    },
    "LIB": {
        "id": "LIB",
        "name": "Thư viện",
        "zone": "WEST",
        "color": "#6366F1",
        "footprint": (4, 2, 6, 3),
        "gate": (5, 4),
    },
    "LAB_AI": {
        "id": "LAB_AI",
        "name": "Phòng Lab AI",
        "zone": "CENTER",
        "color": "#0EA5E9",
        "footprint": (10, 6, 12, 7),
        "gate": (11, 5),
    },
    "CHARGER_STATION": {
        "id": "CHARGER_STATION",
        "name": "Trạm sạc pin",
        "zone": "NORTH",
        "color": "#38BDF8",
        "footprint": (15, 1, 16, 2),
        "gate": (15, 3),
    },
    "HALL_A": {
        "id": "HALL_A",
        "name": "Giảng đường A",
        "zone": "EAST",
        "color": "#64748B",
        "footprint": (19, 3, 21, 4),
        "gate": (18, 4),
    },
    "MULTI": {
        "id": "MULTI",
        "name": "Nhà đa năng",
        "zone": "WEST",
        "color": "#475569",
        "footprint": (2, 8, 4, 9),
        "gate": (5, 8),
    },
    "DORM": {
        "id": "DORM",
        "name": "Ký túc xá",
        "zone": "SOUTH",
        "color": "#F59E0B",
        "footprint": (10, 11, 12, 12),
        "gate": (11, 10),
    },
    "HALL_B": {
        "id": "HALL_B",
        "name": "Giảng đường B",
        "zone": "SOUTH",
        "color": "#64748B",
        "footprint": (17, 11, 19, 12),
        "gate": (17, 10),
    },
    "OFFICE": {
        "id": "OFFICE",
        "name": "Văn phòng",
        "zone": "EAST",
        "color": "#475569",
        "footprint": (21, 8, 22, 9),
        "gate": (20, 8),
    },
}

DEFAULT_CROWDED_CELLS = [
    (9, 5), (10, 5), (12, 5), (13, 5),
    (9, 8), (10, 8), (11, 8), (12, 8), (13, 8),
    (15, 5), (16, 5), (18, 5),
    (15, 8), (16, 8),
    (6, 8), (7, 8),
]

DEFAULT_RESTRICTED_CELLS = [
    (9, 7), (13, 7), (7, 3), (19, 6), (7, 12), (15, 12),
]


@dataclass
class Robot:
    id: str
    name: str
    color: str
    pos: tuple[int, int]
    battery: float
    max_load: float
    current_load: float
    allowed_zones: list[str]
    sensor_radius: int = 3

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "color": self.color,
            "pos": list(self.pos),
            "battery": self.battery,
            "max_load": self.max_load,
            "current_load": self.current_load,
            "allowed_zones": list(self.allowed_zones),
            "sensor_radius": self.sensor_radius,
        }


@dataclass
class Order:
    id: str
    item_name: str
    target_building: str
    target_pos: tuple[int, int]
    target_zone: str
    weight: float
    deadline: int
    priority: int

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "item_name": self.item_name,
            "target_building": self.target_building,
            "target_pos": list(self.target_pos),
            "target_zone": self.target_zone,
            "weight": self.weight,
            "deadline": self.deadline,
            "priority": self.priority,
        }


@dataclass
class DynamicObstacle:
    id: str
    kind: str
    name: str
    pos: tuple[int, int]
    direction: tuple[int, int]

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "kind": self.kind,
            "name": self.name,
            "pos": list(self.pos),
            "direction": list(self.direction),
        }


class CampusMap:
    def __init__(
        self,
        extra_crowded: list[tuple[int, int]] | None = None,
        extra_restricted: list[tuple[int, int]] | None = None,
    ):
        self.width = GRID_WIDTH
        self.height = GRID_HEIGHT
        self.directions = list(DIRECTIONS)
        self.buildings = {k: dict(v) for k, v in BUILDINGS_DATA.items()}
        self.chargers = list(CHARGER_CELLS)
        self.grid = [["RESTRICTED" for _ in range(self.width)] for _ in range(self.height)]
        self._build_default_layout(extra_crowded or [], extra_restricted or [])

    def _carve_road_segment(self, x1: int, y1: int, x2: int, y2: int) -> None:
        if x1 == x2:
            for y in range(min(y1, y2), max(y1, y2) + 1):
                if self.in_bounds(x1, y):
                    self.grid[y][x1] = "ROAD"
        elif y1 == y2:
            for x in range(min(x1, x2), max(x1, x2) + 1):
                if self.in_bounds(x, y1):
                    self.grid[y1][x] = "ROAD"

    def _build_default_layout(
        self,
        extra_crowded: list[tuple[int, int]],
        extra_restricted: list[tuple[int, int]],
    ) -> None:
        road_segments = [
            (8, 3, 18, 3),
            (5, 4, 18, 4),
            (5, 5, 20, 5),
            (5, 8, 20, 8),
            (5, 10, 20, 10),
            (5, 13, 20, 13),
            (5, 4, 5, 13),
            (8, 3, 8, 13),
            (11, 3, 11, 5),
            (11, 8, 11, 10),
            (14, 3, 14, 13),
            (17, 4, 17, 13),
            (18, 3, 18, 5),
            (20, 5, 20, 13),
        ]
        for x1, y1, x2, y2 in road_segments:
            self._carve_road_segment(x1, y1, x2, y2)

        for cx, cy in DEFAULT_CROWDED_CELLS:
            if self.in_bounds(cx, cy) and self.grid[cy][cx] == "ROAD":
                self.grid[cy][cx] = "CROWDED"

        for cx, cy in extra_crowded:
            if self.in_bounds(cx, cy) and self.grid[cy][cx] == "ROAD":
                self.grid[cy][cx] = "CROWDED"

        for b in self.buildings.values():
            x1, y1, x2, y2 = b["footprint"]
            for y in range(y1, y2 + 1):
                for x in range(x1, x2 + 1):
                    if self.in_bounds(x, y):
                        self.grid[y][x] = "BUILDING"
            gx, gy = b["gate"]
            if self.in_bounds(gx, gy):
                self.grid[gy][gx] = "ROAD"

        for cx, cy in self.chargers:
            if self.in_bounds(cx, cy):
                self.grid[cy][cx] = "CHARGER"

        for rx, ry in DEFAULT_RESTRICTED_CELLS:
            if self.in_bounds(rx, ry) and self.grid[ry][rx] != "BUILDING":
                self.grid[ry][rx] = "RESTRICTED"

        for rx, ry in extra_restricted:
            if self.in_bounds(rx, ry) and self.grid[ry][rx] != "BUILDING":
                self.grid[ry][rx] = "RESTRICTED"

    def in_bounds(self, x: int, y: int) -> bool:
        return 0 <= x < self.width and 0 <= y < self.height

    def cell_type(self, x: int, y: int) -> str:
        if not self.in_bounds(x, y):
            return "RESTRICTED"
        return self.grid[y][x]

    def is_passable(
        self,
        x: int,
        y: int,
        dynamic_blocks: set[tuple[int, int]] | list[tuple[int, int]] | None = None,
    ) -> bool:
        if not self.in_bounds(x, y):
            return False
        cell = self.grid[y][x]
        if cell in ("BUILDING", "RESTRICTED"):
            return False
        if dynamic_blocks and (x, y) in dynamic_blocks:
            return False
        return True

    def step_cost(self, x: int, y: int) -> int:
        cell = self.cell_type(x, y)
        return CELL_COSTS.get(cell, 1)

    def battery_cost(self, x: int, y: int) -> float:
        cell = self.cell_type(x, y)
        return CELL_BATTERY_COSTS.get(cell, 1.0)

    def neighbors(
        self,
        pos: tuple[int, int],
        dynamic_blocks: set[tuple[int, int]] | list[tuple[int, int]] | None = None,
    ) -> list[tuple[int, int]]:
        x, y = pos
        result = []
        for dx, dy in self.directions:
            nx, ny = x + dx, y + dy
            if self.is_passable(nx, ny, dynamic_blocks):
                result.append((nx, ny))
        return result

    def nearest_charger(self, pos: tuple[int, int]) -> tuple[int, int]:
        px, py = pos
        return min(
            self.chargers,
            key=lambda c: abs(c[0] - px) + abs(c[1] - py),
        )

    def to_dict(self) -> dict:
        return {
            "width": self.width,
            "height": self.height,
            "grid": [list(row) for row in self.grid],
            "buildings": {
                k: {
                    "id": v["id"],
                    "name": v["name"],
                    "zone": v["zone"],
                    "color": v["color"],
                    "footprint": list(v["footprint"]),
                    "gate": list(v["gate"]),
                }
                for k, v in self.buildings.items()
            },
            "chargers": [list(c) for c in self.chargers],
        }


def build_scenarios() -> dict[str, dict]:
    s1_robots = [
        Robot("R1", "Robot Alpha", "#22C55E", (11, 3), 84.0, 5.0, 0.0, ["NORTH", "WEST", "CENTER", "EAST", "SOUTH"]),
        Robot("R2", "Robot Beta", "#38BDF8", (11, 3), 68.0, 5.0, 0.0, ["NORTH", "WEST", "CENTER", "EAST", "SOUTH"]),
        Robot("R3", "Robot Gamma", "#F59E0B", (11, 3), 52.0, 4.0, 0.0, ["NORTH", "WEST", "CENTER", "SOUTH"]),
    ]
    s1_orders = [
        Order("ORD-01", "Bộ cảm biến LiDAR", "LAB_AI", (11, 5), "CENTER", 1.8, 25, 1),
        Order("ORD-02", "Tài liệu nghiên cứu AI", "LIB", (5, 4), "WEST", 1.2, 30, 2),
        Order("ORD-03", "Máy chiếu lớp học", "HALL_A", (18, 4), "EAST", 2.1, 35, 1),
        Order("ORD-04", "Dụng cụ thể thao", "MULTI", (5, 8), "WEST", 1.5, 45, 3),
        Order("ORD-05", "Bưu phẩm sinh viên", "DORM", (11, 10), "SOUTH", 1.4, 50, 2),
        Order("ORD-06", "Thiết bị âm thanh", "HALL_B", (17, 10), "SOUTH", 2.0, 55, 2),
    ]

    s2_robots = [
        Robot("R1", "Robot Alpha", "#22C55E", (11, 3), 78.0, 5.0, 0.0, ["NORTH", "WEST", "CENTER", "EAST", "SOUTH"]),
        Robot("R2", "Robot Beta", "#38BDF8", (11, 3), 42.0, 4.5, 0.0, ["NORTH", "WEST", "CENTER", "EAST", "SOUTH"]),
        Robot("R3", "Robot Gamma", "#F59E0B", (11, 3), 24.0, 4.0, 0.0, ["NORTH", "WEST", "CENTER", "SOUTH"]),
    ]
    s2_orders = [
        Order("ORD-11", "Kit vi điều khiển", "LAB_AI", (11, 5), "CENTER", 1.2, 18, 1),
        Order("ORD-12", "Sách tham khảo", "LIB", (5, 4), "WEST", 1.6, 22, 1),
        Order("ORD-13", "Hộp hồ sơ thi", "HALL_A", (18, 4), "EAST", 1.9, 26, 1),
        Order("ORD-14", "Hóa chất thực hành", "LAB_AI", (11, 5), "CENTER", 1.4, 24, 2),
        Order("ORD-15", "Nước uống sự kiện", "MULTI", (5, 8), "WEST", 2.2, 32, 2),
        Order("ORD-16", "Vật tư y tế", "DORM", (11, 10), "SOUTH", 1.1, 28, 1),
        Order("ORD-17", "Tài liệu hội thảo", "HALL_B", (17, 10), "SOUTH", 1.7, 36, 2),
        Order("ORD-18", "Con dấu văn thư", "OFFICE", (20, 8), "EAST", 0.9, 30, 1),
    ]

    s3_robots = [
        Robot("R1", "Robot Alpha", "#22C55E", (11, 3), 82.0, 5.0, 0.0, ["NORTH", "WEST", "CENTER", "EAST", "SOUTH"]),
        Robot("R2", "Robot Beta", "#38BDF8", (5, 4), 65.0, 5.0, 0.0, ["NORTH", "WEST", "CENTER", "EAST", "SOUTH"]),
        Robot("R3", "Robot Gamma", "#F59E0B", (14, 10), 58.0, 4.0, 0.0, ["NORTH", "WEST", "CENTER", "EAST", "SOUTH"]),
    ]
    s3_orders = [
        Order("ORD-21", "Thiết bị mạng", "LAB_AI", (11, 5), "CENTER", 1.6, 25, 1),
        Order("ORD-22", "Tài liệu giảng dạy", "HALL_A", (18, 4), "EAST", 1.8, 30, 1),
        Order("ORD-23", "Bình nước nóng", "DORM", (11, 10), "SOUTH", 2.1, 40, 2),
        Order("ORD-24", "Hồ sơ tuyển sinh", "OFFICE", (20, 8), "EAST", 1.3, 35, 1),
        Order("ORD-25", "Sách giáo trình", "LIB", (5, 4), "WEST", 1.5, 38, 2),
        Order("ORD-26", "Micro không dây", "HALL_B", (17, 10), "SOUTH", 1.2, 42, 2),
    ]
    s3_obstacles = [
        DynamicObstacle("OBS-1", "pedestrian", "Sinh viên đi bộ 1", (14, 5), (0, 1)),
        DynamicObstacle("OBS-2", "pedestrian", "Sinh viên đi bộ 2", (8, 8), (1, 0)),
        DynamicObstacle("OBS-3", "shuttle", "Xe điện nội khu", (14, 8), (-1, 0)),
        DynamicObstacle("OBS-4", "pedestrian", "Nhóm sinh viên", (17, 8), (0, -1)),
    ]
    s3_extra_crowded = [
        (8, 4), (14, 4), (17, 5), (17, 8), (14, 9), (8, 10), (14, 10),
    ]
    s3_blocked = [(12, 7), (8, 5)]

    return {
        "scenario_1": {
            "id": "scenario_1",
            "name": "Kịch bản 1: Bình thường",
            "description": "Điều kiện vận hành tiêu chuẩn với 3 robot và 6 đơn hàng học thuật/lab.",
            "robots": s1_robots,
            "orders": s1_orders,
            "dynamic_obstacles": [],
            "blocked_cells": [],
            "extra_crowded": [],
        },
        "scenario_2": {
            "id": "scenario_2",
            "name": "Kịch bản 2: Pin yếu + Nhiều đơn",
            "description": "R2 và R3 pin thấp, 8 đơn hàng tải trọng và hạn giao chặt chẽ.",
            "robots": s2_robots,
            "orders": s2_orders,
            "dynamic_obstacles": [],
            "blocked_cells": [],
            "extra_crowded": [],
        },
        "scenario_3": {
            "id": "scenario_3",
            "name": "Kịch bản 3: Giờ cao điểm + Chặn đường",
            "description": "Mật độ người cao, rào chắn bất ngờ tại [12,7] và [8,5], người đi bộ và xe điện tại giao lộ.",
            "robots": s3_robots,
            "orders": s3_orders,
            "dynamic_obstacles": s3_obstacles,
            "blocked_cells": s3_blocked,
            "extra_crowded": s3_extra_crowded,
        },
    }


SCENARIOS = build_scenarios()
