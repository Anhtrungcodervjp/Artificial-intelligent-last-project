import React from 'react'
import { ShieldCheck } from 'lucide-react'
import type { AdversarialDecision } from '../types/campus'

interface MinimaxCardProps {
  decision: AdversarialDecision
  nightMode: boolean
}

export const MinimaxCard: React.FC<MinimaxCardProps> = ({ decision, nightMode }) => {
  const topCandidates = decision.candidates.slice(0, 3)

  return (
    <section className="glass-panel minimax-card">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '6px'
        }}
      >
        <div className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <ShieldCheck size={13} color={nightMode ? '#38BDF8' : '#1D4ED8'} />
          <span>{`CÂY TRÒ CHƠI ${decision.algo.toUpperCase()} (D = ${decision.depth})`}</span>
        </div>
        <span className="font-mono" style={{ fontSize: '10px', opacity: 0.78 }}>
          {`${decision.nodes_evaluated} nút | Cắt ${decision.pruned_branches}`}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '4px' }}>
        <div
          className="font-mono"
          style={{
            fontSize: '10.5px',
            fontWeight: 700,
            padding: '3px 10px',
            borderRadius: '5px',
            border: `1px solid ${nightMode ? '#38BDF8' : '#1D4ED8'}`,
            background: nightMode ? 'rgba(56, 189, 248, 0.14)' : 'rgba(29, 78, 216, 0.1)'
          }}
        >
          {`MAX (R1) - Chọn: ${decision.chosen_label}`}
        </div>
        <svg width="240" height="18" viewBox="0 0 240 18" style={{ display: 'block' }}>
          <line x1="120" y1="0" x2="40" y2="18" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1.2" />
          <line x1="120" y1="0" x2="120" y2="18" stroke="currentColor" strokeOpacity="0.48" strokeWidth="1.4" />
          <line x1="120" y1="0" x2="200" y2="18" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1.2" />
        </svg>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
        {topCandidates.map((cand) => {
          const isChosen = cand.action === decision.chosen_action
          const isDanger = cand.score < 0
          const scorePrefix = cand.score > 0 ? '+' : ''
          return (
            <div
              key={cand.action}
              className="glass-card"
              style={{
                padding: '6px 5px',
                textAlign: 'center',
                borderColor: isChosen
                  ? (nightMode ? '#22C55E' : '#15803D')
                  : undefined,
                background: isChosen
                  ? (nightMode ? 'rgba(34, 197, 94, 0.16)' : 'rgba(21, 128, 61, 0.12)')
                  : undefined
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, marginBottom: '2px' }}>
                {cand.label}
              </div>
              <div className="font-mono" style={{ fontSize: '9.5px', opacity: 0.72, marginBottom: '2px' }}>
                {decision.algo === 'expectimax' ? 'CHANCE' : 'MIN'}
              </div>
              <div
                className="font-mono"
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: isChosen
                    ? (nightMode ? '#4ADE80' : '#15803D')
                    : isDanger
                      ? (nightMode ? '#F87171' : '#DC2626')
                      : (nightMode ? '#FBBF24' : '#B45309')
                }}
              >
                {`${scorePrefix}${cand.score}`}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
