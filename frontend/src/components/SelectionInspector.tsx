import React from 'react'
import {
  BatteryCharging,
  Building2,
  Eye,
  MapPin,
  Navigation,
  PackagePlus,
  Truck,
  X
} from 'lucide-react'
import {
  resolveBuildingName,
  type BuildingDef,
  type OrderItem,
  type RobotState,
  type SelectedEntity
} from '../types/campus'

interface SelectionInspectorProps {
  selectedEntity: SelectedEntity
  buildings: BuildingDef[]
  robots: RobotState[]
  orders: OrderItem[]
  selectedRobotId: string
  nightMode: boolean
  presentationMode: boolean
  onClose: () => void
  onCreateOrderForBuilding: (building: BuildingDef) => void
  onSetBuildingAsTarget: (building: BuildingDef) => void
  onFollowRobot: (robotId: string) => void
  onSendRobotToCharger: (robotId: string) => void
}

export const SelectionInspector: React.FC<SelectionInspectorProps> = ({
  selectedEntity,
  buildings,
  robots,
  orders,
  selectedRobotId,
  nightMode,
  presentationMode,
  onClose,
  onCreateOrderForBuilding,
  onSetBuildingAsTarget,
  onFollowRobot,
  onSendRobotToCharger
}) => {
  if (!selectedEntity || presentationMode) {
    return null
  }

  if (selectedEntity.kind === 'building') {
    const building = buildings.find((b) => b.id === selectedEntity.id)
    if (!building) return null
    const buildingOrders = orders.filter(
      (o) => resolveBuildingName(o.target_building) === building.name || o.target_building === building.id
    )

    return (
      <section className="glass-panel selection-inspector">
        <div className="section-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Building2 size={15} color={nightMode ? '#38BDF8' : '#0A84FF'} />
            <span style={{ fontSize: '13px', fontWeight: 700 }}>{building.name}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="formula-tag">{`Khu ${building.zone}`}</span>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '3px 7px' }}
              onClick={onClose}
              aria-label="Đóng thẻ thông tin tòa nhà"
            >
              <X size={12} />
            </button>
          </div>
        </div>

        <div className="font-mono" style={{ fontSize: '11px', opacity: 0.8, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MapPin size={12} />
          <span>{`Cổng tiếp nhận: (${building.gate[0]}, ${building.gate[1]})`}</span>
        </div>

        <div className="glass-card" style={{ padding: '7px 9px', fontSize: '11px' }}>
          <div style={{ fontWeight: 700, marginBottom: '4px' }}>
            {`Đơn hàng tới tòa này (${buildingOrders.length})`}
          </div>
          {buildingOrders.length === 0 ? (
            <div style={{ opacity: 0.72 }}>Hiện chưa có đơn hàng nào đang chờ giao tới đây.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {buildingOrders.slice(0, 3).map((ord) => (
                <div
                  key={ord.id}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span>{`${ord.id} - ${ord.item_name}`}</span>
                  <span className="font-mono" style={{ opacity: 0.82 }}>{`${ord.weight} kg`}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="algo-grid-2">
          <button
            type="button"
            className="btn-primary"
            style={{ borderRadius: '11px', padding: '7px 8px' }}
            onClick={() => onCreateOrderForBuilding(building)}
          >
            <PackagePlus size={13} />
            <span>+ Tạo đơn tới đây</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ borderRadius: '11px', padding: '7px 8px' }}
            onClick={() => onSetBuildingAsTarget(building)}
          >
            <Navigation size={13} />
            <span>{`Đích cho ${selectedRobotId}`}</span>
          </button>
        </div>
      </section>
    )
  }

  const robot = robots.find((r) => r.id === selectedEntity.id)
  if (!robot) return null
  const batPct = Math.max(0, Math.min(100, Math.round(robot.battery)))
  const targetVi = resolveBuildingName(robot.target_building)

  return (
    <section className="glass-panel selection-inspector">
      <div className="section-header-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          <Truck size={15} color={robot.color} />
          <span style={{ fontSize: '13px', fontWeight: 700 }}>{`${robot.name} (${robot.id})`}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span className="font-mono" style={{ fontSize: '11px', fontWeight: 700, color: robot.color }}>
            {`Pin ${batPct}%`}
          </span>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '3px 7px' }}
            onClick={onClose}
            aria-label="Đóng thẻ thông tin robot"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${batPct}%`, backgroundColor: robot.color }} />
      </div>

      <div className="glass-card" style={{ padding: '7px 9px', fontSize: '11px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{`Vị trí hiện tại: (${robot.pos[0]}, ${robot.pos[1]})`}</span>
          <span className="font-mono">{`Tải: ${robot.current_load.toFixed(1)}/${robot.max_load.toFixed(1)} kg`}</span>
        </div>
        <div style={{ opacity: 0.85 }}>{`Mục tiêu đang giao: ${targetVi}`}</div>
      </div>

      <div className="algo-grid-2">
        <button
          type="button"
          className="btn-primary"
          style={{ borderRadius: '11px', padding: '7px 8px', fontSize: '11px' }}
          onClick={() => onFollowRobot(robot.id)}
        >
          <Eye size={13} />
          <span>Theo dõi xe</span>
        </button>
        <button
          type="button"
          className="btn-secondary"
          style={{ borderRadius: '11px', padding: '7px 8px', fontSize: '11px' }}
          onClick={() => onSendRobotToCharger(robot.id)}
        >
          <BatteryCharging size={13} />
          <span>Gọi về Trạm sạc</span>
        </button>
      </div>
    </section>
  )
}
