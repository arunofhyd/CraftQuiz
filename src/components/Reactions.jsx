import React, { useEffect, useRef, useState } from 'react';
import { sendReaction } from '../lib/quizStore';

const REACTIONS = ['🔥', '👏', '😂', '🤯'];

export function FloatingReactions({ reactions }) {
  const [floating, setFloating] = useState([]);
  const seenRef = useRef(new Set());
  const mountedAtRef = useRef(Date.now());

  useEffect(() => {
    if (!reactions) return;
    const fresh = [];
    Object.entries(reactions).forEach(([id, item]) => {
      if (seenRef.current.has(id)) return;
      seenRef.current.add(id);
      if ((item.at || 0) >= mountedAtRef.current - 4000) {
        fresh.push({
          id,
          emoji: item.emoji,
          sender: item.sender,
          left: 12 + Math.random() * 76,
        });
      }
    });
    if (fresh.length === 0) return;
    setFloating((prev) => [...prev, ...fresh]);
    const ids = new Set(fresh.map((f) => f.id));
    setTimeout(() => {
      setFloating((prev) => prev.filter((f) => !ids.has(f.id)));
    }, 2600);
  }, [reactions]);

  return (
    <>
      {floating.map((item) => (
        <div key={item.id} className="floating-reaction" style={{ left: `${item.left}%` }}>
          <span style={{ fontSize: '2.3rem', lineHeight: 1 }}>{item.emoji}</span>
          <span className="craft-badge" style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
            {item.sender}
          </span>
        </div>
      ))}
    </>
  );
}

export function ReactionBar({ roomCode, senderName }) {
  const [lastReactAt, setLastReactAt] = useState(0);

  const handleReact = (emoji) => {
    const t = Date.now();
    if (t - lastReactAt < 450) return;
    setLastReactAt(t);
    sendReaction(roomCode, emoji, senderName);
  };

  return (
    <div
      className="craft-card-sm"
      style={{
        marginTop: '16px',
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        flexWrap: 'wrap',
      }}
    >
      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-muted)' }}>React live:</span>
      {REACTIONS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          className="craft-btn"
          onClick={() => handleReact(emoji)}
          style={{
            padding: '6px 12px',
            fontSize: '1.25rem',
            background: 'var(--bg-subtle)',
            borderRadius: '12px',
          }}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
