import React, { useState } from 'react'
import { ChevronDown, ChevronUp, Pin, ShieldCheck } from 'lucide-react'
import type { AdversarialDecision } from '../types/campus'

interface MinimaxCardProps {
  decision: AdversarialDecision
  nightMode: boolean
  presentationMode: boolean
}

function algoShortTag(algo: string): string {
  const lower = algo.toLowerCase()
  if (lower.includes('alpha')) return 'AB'
  if (lower.includes('expect')) return 'EX'
  return 'MM'
}

export const MinimaxCard: React.FC<MinimaxCardProps> = ({ decision, nightMode, presentationMode }) => {
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const isExpanded = hovered || pinned
  const candidates = decision.candidates.slice(0, 4)
  const scorePrefix = decision.best_score > 0 ? '+' : ''
  const isDanger = decision.best_score < 0

  const badgeColor = isDanger
    ? (nightMode ? '#F87171' : '#DC2626')
    : (nightMode ? '#4ADE80' : '#16A34A')

  return (
    <section
      className={`glass-panel minimax-card ${isExpanded ? 'minimax-card-expanded' : 'minimax-card-pill'} hud-panel-transition ${presentationMode ? 'hud-hidden-bottom-left' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {!isExpanded ? (
        <button
          type="button"
          className="minimax-pill-trigger"
          onClick={() => setPinned(true)}
          aria-label="Mở rộng cây quyết định giao lộ"
        >
          <ShieldCheck size={14} color={badgeColor} />
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '999px',
              backgroundColor: badgeColor,
              display: 'inline-block',
              flexShrink: 0
            }}
          />
          <span>{`MAX: ${decision.chosen_label}`}</span>
          <span className="font-mono" style={{ fontSize: '10.5px', color: badgeColor, fontWeight: 700 }}>
            {`(${scorePrefix}${decision.best_score})`}
          </span>
          <span className="formula-tag">{algoShortTag(decision.algo)}</span>
          <ChevronUp size={12} style={{ opacity: 0.72 }} />
        </button>
      ) : (
        <div className="minimax-expand-body">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '6px'
            }}
          >
            <div className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <ShieldCheck size={13} color={nightMode ? '#38BDF8' : '#0A84FF'} />
              <span>{`CÂY ${decision.algo.toUpperCase()} (D = ${decision.depth})`}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span className="font-mono" style={{ fontSize: '10px', opacity: 0.8 }}>
                {`${decision.nodes_evaluated} nút | Cắt ${decision.pruned_branches}`}
              </span>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '2px 6px' }}
                onClick={() => {
                  if (pinned) {
                    setPinned(false)
                    setHovered(false)
                  } else {
                    setPinned(true)
                  }
                }}
                title={pinned ? 'Thu gọn về dạng pill' : 'Ghim mở thẻ'}
                aria-label={pinned ? 'Thu gọn về dạng pill' : 'Ghim mở thẻ'}
              >
                {pinned ? <ChevronDown size={12} /> : <Pin size={11} />}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '4px' }}>
            <div
              className="font-mono"
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: '999px',
                border: `1px solid ${nightMode ? '#38BDF8' : '#0A84FF'}`,
                background: nightMode ? 'rgba(56, 189, 248, 0.16)' : 'rgba(10, 132, 255, 0.1)'
              }}
            >
              {`MAX (R1) - Chọn: ${decision.chosen_label}`}
            </div>
            <svg width="320" height="18" viewBox="0 0 320 18" style={{ display: 'block', width: '100%', maxWidth: '320px' }}>
              <line x1="160" y1="0" x2="40" y2="18" stroke="currentColor" strokeOpacity="0.34" strokeWidth="1.2" />
              <line x1="160" y1="0" x2="120" y2="18" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.35" />
              <line x1="160" y1="0" x2="200" y2="18" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.35" />
              <line x1="160" y1="0" x2="280" y2="18" stroke="currentColor" strokeOpacity="0.34" strokeWidth="1.2" />
            </svg>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
            {candidates.map((cand) => {
              const isChosen = cand.action === decision.chosen_action
              const candDanger = cand.score < 0
              const candPrefix = cand.score > 0 ? '+' : ''
              return (
                <div
                  key={cand.action}
                  className="glass-card"
                  style={{
                    padding: '6px 4px',
                    textAlign: 'center',
                    borderColor: isChosen
                      ? (nightMode ? '#30D158' : '#16A34A')
                      : undefined,
                    background: isChosen
                      ? (nightMode ? 'rgba(48, 209, 88, 0.18)' : 'rgba(22, 163, 74, 0.12)')
                      : undefined
                  }}
                >
                  <div style={{ fontSize: '10.5px', fontWeight: 700, marginBottom: '2px', whiteSpace: 'nowrap' }}>
                    {cand.label}
                  </div>
                  <div className="font-mono" style={{ fontSize: '9px', opacity: 0.72, marginBottom: '2px' }}>
                    {decision.algo === 'expectimax' ? 'CHANCE' : 'MIN'}
                  </div>
                  <div
                    className="font-mono"
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      color: isChosen
                        ? (nightMode ? '#4ADE80' : '#15803D')
                        : candDanger
                          ? (nightMode ? '#F87171' : '#DC2626')
                          : (nightMode ? '#FBBF24' : '#B45309')
                    }}
                  >
                    {`${candPrefix}${cand.score}`}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
