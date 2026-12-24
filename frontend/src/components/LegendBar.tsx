import React from 'react'

interface LegendBarProps {
  searchLabel: string
  nightMode: boolean
}

export const LegendBar: React.FC<LegendBarProps> = ({ searchLabel, nightMode }) => {
  return (
    <div className="glass-panel legend-bar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ width: 8, height: 8, borderRadius: '999px', backgroundColor: '#22C55E' }} />
        <span>{`Lộ trình ${searchLabel} R1`}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ width: 8, height: 8, borderRadius: '999px', backgroundColor: '#38BDF8' }} />
        <span>{`Lộ trình ${searchLabel} R2`}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ width: 8, height: 8, borderRadius: '999px', backgroundColor: '#F59E0B' }} />
        <span>{`Lộ trình ${searchLabel} R3`}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ width: 8, height: 8, borderRadius: '999px', backgroundColor: '#0284C7' }} />
        <span>Ô Explored</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ width: 8, height: 8, borderRadius: '999px', backgroundColor: '#EF4444' }} />
        <span>{nightMode ? 'Đường cũ bị chặn' : 'Khu vực hạn chế'}</span>
      </div>
    </div>
  )
}
