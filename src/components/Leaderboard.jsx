import React, { useEffect } from 'react';
import { Trophy, Flame } from 'lucide-react';
import confetti from 'canvas-confetti';

const MEDAL_COLORS = ['#ffb800', '#d9d4cc', '#e08e6d'];

export default function Leaderboard({ players = {}, highlightPlayerId = null }) {
  const sorted = Object.values(players).sort((a, b) => (b.score || 0) - (a.score || 0));

  useEffect(() => {
    if (sorted.length > 0) {
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
    }
  }, []);

  if (sorted.length === 0) {
    return (
      <div className="craft-card-sm" style={{ padding: '24px', textAlign: 'center', color: 'var(--ink-muted)' }}>
        No players scored yet.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {sorted.map((p, idx) => {
        const isMe = highlightPlayerId && p.id === highlightPlayerId;
        const badgeBg = idx < 3 ? MEDAL_COLORS[idx] : '#f3ede0';
        return (
          <div
            key={p.id}
            className="craft-card-sm"
            style={{
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: isMe ? '#fff6d6' : 'var(--bg-card)',
              color: isMe ? '#1e1b18' : 'var(--ink)',
              borderWidth: isMe ? '2.5px' : '2px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '10px',
                  background: badgeBg,
                  border: '2px solid #1e1b18',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'Fredoka, sans-serif',
                  fontWeight: 700,
                }}
              >
                {idx === 0 ? <Trophy size={17} /> : `#${idx + 1}`}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                  {p.name} {isMe && <span style={{ fontSize: '0.8rem', color: '#ff5d47' }}>(You)</span>}
                </div>
                {p.streak > 1 && (
                  <div style={{ fontSize: '0.75rem', color: '#ff5d47', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                    <Flame size={13} /> {p.streak} streak
                  </div>
                )}
              </div>
            </div>
            <div style={{ fontFamily: 'Fredoka, sans-serif', fontWeight: 700, fontSize: '1.15rem' }}>
              {p.score || 0} <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>pts</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
