# CampusDeliveryAI - Smart Campus 3D Delivery AI

Hệ thống mô phỏng và điều phối đội robot giao nhận học thuật trong khuôn viên đại học 3D (Đề tài T7 - ARIN230585), cài đặt đúng **18 thuật toán trong Syllabus ARIN230585 (6 nhóm x 3 thuật toán)** để 3 thành viên chia đều **mỗi người 6 thuật toán (1 thuật toán/nhóm)** khi vấn đáp.

## Phân công 18 thuật toán (6 nhóm x 3 thành viên)

| Nhóm Syllabus | Module `ai_core/` | Thành viên 1 | Thành viên 2 | Thành viên 3 |
|---|---|---|---|---|
| **1. Uninformed Search** | `uninformed.py` | `bfs_search` (BFS) | `dfs_search` (DFS) | `ucs_search` (UCS) |
| **2. Informed Search** | `informed.py` | `greedy_best_first_search` (Greedy) | `astar_search` (A* - Manhattan/Terrain) | `rbfs_search` (RBFS) |
| **3. Local Search** | `local_search.py` | `hill_climbing_route` (HC) | `local_beam_route` (Beam `k=3`) | `simulated_annealing_route` (SA) |
| **4. Complex Environment** | `complex_env.py` | `and_or_slippery_search` (AND-OR) | `sensorless_search` (Sensorless) | `partially_observable_search` (Partially Observable) |
| **5. CSP** | `csp.py` | `ac3_assign` / `ac3_prune` (AC-3) | `backtracking_fc_assign` (BT+FC) | `min_conflicts_reassign` (Min-Conflicts) |
| **6. Adversarial Search** | `adversarial.py` | `minimax_decision` (Minimax) | `alphabeta_decision` (Alpha-Beta) | `expectimax_decision` (Expectimax) |

*(File `ai_core/simulation.py` chỉ chứa tiện ích mô phỏng 3D runtime: cảm biến LiDAR `R=3`, cập nhật tránh vật cản động và né rào chắn, không tính vào 18 thuật toán chấm điểm.)*

## Cấu trúc thư mục

- `ai_core/`: 6 file thuật toán Python thuần stdlib (`uninformed.py`, `informed.py`, `local_search.py`, `complex_env.py`, `csp.py`, `adversarial.py`) + `models.py` (bản đồ 24x16, 9 tòa nhà, 3 kịch bản) + `simulation.py` (tiện ích runtime)
- `server.py`: FastAPI REST API trên cổng `8000`
- `frontend/`: Giao diện 3D Digital Twin (React + TypeScript + Vite + Three.js + 125 model GLB Kenney)
- `benchmark/`: Kịch bản đo hiệu năng 18 thuật toán và biểu đồ PNG
- `tests/`: Bộ kiểm thử đơn vị và FastAPI (`test_ai_core.py`)
- Tài liệu báo cáo, file giải thích và video demo nằm ở thư mục riêng `../TaiLieu_BaoCao_VideoDemo/`

## Cài đặt & Khởi chạy

1. Cài đặt thư viện Python:
```bash
pip install -r requirements.txt
```

2. Chạy kiểm thử và benchmark:
```bash
python -m unittest discover -s tests -v
python benchmark/run_benchmarks.py
```

3. Khởi chạy Backend + Frontend:
```bash
start.bat
```
Hoặc chạy thủ công:
- Backend: `uvicorn server:app --host 127.0.0.1 --port 8000`
- Frontend: `cd frontend && npm install && npm run dev`
