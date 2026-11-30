import React, { useEffect, useState } from 'react';
import { LogOut, CheckCircle2, XCircle, Sparkles, Clock } from 'lucide-react';
import { subscribeSession, submitAnswer, sendReaction } from '../lib/quizStore';
import MediaBlock from './MediaBlock';
import Leaderboard from './Leaderboard';

const OPTION_COLORS = ['#ff5d47', '#ffb800', '#2ec486', '#3a86ff'];
const REACTIONS = ['🔥', '👏', '😂', '🤯'];

export default function PlayerView({ roomCode, playerId, onExit }) {
  const [session, setSession] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [lastReactAt, setLastReactAt] = useState(0);

  useEffect(() => {
    const unsub = subscribeSession(roomCode, setSession);
    return () => unsub && unsub();
  }, [roomCode]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  if (!session) {
    return (
      <div className="craft-card" style={{ maxWidth: 480, margin: '40px auto', padding: '32px', textAlign: 'center' }}>
        Connecting to room <strong>{roomCode}</strong>...
      </div>
    );
  }

  const me = session.players?.[playerId];
  const qIndex = session.currentIndex || 0;
  const question = session.questions?.[qIndex];
  const myAnswer = me?.answers?.[qIndex];
  const timeLimit = question?.timeLimit || 20;
  const elapsedSec = session.questionStartedAt ? (now - session.questionStartedAt) / 1000 : 0;
  const timeLeft = Math.max(0, Math.ceil(timeLimit - elapsedSec));
  const timeUp = session.status === 'question' && timeLeft === 0;

  const handlePick = (optIdx) => {
    if (myAnswer !== undefined || session.status !== 'question' || timeUp) return;
    const elapsed = Date.now() - (session.questionStartedAt || Date.now());
    submitAnswer(session.code, playerId, qIndex, optIdx, elapsed);
  };

  const handleReact = (emoji) => {
    const t = Date.now();
    if (t - lastReactAt < 500) return;
    setLastReactAt(t);
    sendReaction(session.code, emoji, me?.name);
  };

  return (
    <div style={{ maxWidth: '620px', margin: '0 auto', paddingBottom: '60px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
        <span className="craft-badge" style={{ background: 'var(--bg-card)', color: 'var(--ink)' }}>
          {me?.name || 'Player'} • {me?.score || 0} pts
        </span>
        <button className="craft-btn" style={{ padding: '6px 12px', fontSize: '0.85rem', background: 'var(--bg-card)', color: 'var(--ink)' }} onClick={onExit}>
          <LogOut size={15} /> Leave
        </button>
      </div>

      {session.status === 'lobby' && (
        <div className="craft-card" style={{ padding: '36px', textAlign: 'center' }}>
          <Sparkles size={36} style={{ color: 'var(--accent-amber)', marginBottom: '12px' }} />
          <h2 style={{ fontSize: '1.8rem', margin: '0 0 8px 0' }}>You're in!</h2>
          <p style={{ color: 'var(--ink-muted)' }}>
            Waiting for the host to start <strong>{session.quizTitle}</strong>...
          </p>
        </div>
      )}

      {(session.status === 'question' || session.status === 'reveal') && question && (
        <div className="craft-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span className="craft-badge" style={{ background: 'var(--accent-sky)', color: '#fff' }}>
              Q{qIndex + 1} / {session.questions.length}
            </span>
            {session.status === 'question' && (
              <span
                className="craft-badge"
                style={{
                  background: timeLeft <= 5 ? '#ffe4e0' : 'var(--accent-amber)',
                  color: '#1e1b18',
                }}
              >
                <Clock size={14} /> {timeLeft}s
              </span>
            )}
          </div>

          <h2 style={{ fontSize: '1.4rem', margin: '0 0 10px 0' }}>{question.prompt}</h2>
          <MediaBlock media={question.media} compact />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '18px' }}>
            {question.options.map((opt, idx) => {
              const picked = myAnswer?.optionIndex === idx;
              const isCorrect = idx === question.correctIndex;
              const showReveal = session.status === 'reveal';
              return (
                <button
                  key={idx}
                  className="craft-btn"
                  disabled={myAnswer !== undefined || session.status !== 'question' || timeUp}
                  onClick={() => handlePick(idx)}
                  style={{
                    background: OPTION_COLORS[idx % OPTION_COLORS.length],
                    color: idx === 1 ? '#1e1b18' : '#fff',
                    justifyContent: 'space-between',
                    padding: '16px 18px',
                    fontSize: '1.05rem',
                    opacity: showReveal && !isCorrect && !picked ? 0.35 : 1,
                    outline: picked ? '4px solid var(--border)' : 'none',
                  }}
                >
                  <span>{opt}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {picked && (
                      <span className="craft-badge" style={{ background: '#fff', color: '#1e1b18', fontSize: '0.75rem' }}>
                        Your pick
                      </span>
                    )}
                    {showReveal && isCorrect && <CheckCircle2 size={20} />}
                    {showReveal && picked && !isCorrect && <XCircle size={20} />}
                  </span>
                </button>
              );
            })}
          </div>

          {myAnswer && session.status === 'question' && (
            <p style={{ textAlign: 'center', marginTop: '16px', fontWeight: 600, color: 'var(--ink-muted)' }}>
              Answer locked! Waiting for host to reveal...
            </p>
          )}
          {!myAnswer && timeUp && (
            <p style={{ textAlign: 'center', marginTop: '16px', fontWeight: 600, color: '#ff5d47' }}>
              Time's up! Waiting for host to reveal...
            </p>
          )}
          {session.status === 'reveal' && myAnswer && (
            <p style={{ textAlign: 'center', marginTop: '16px', fontWeight: 700, color: myAnswer.isCorrect ? '#2ec486' : '#ff5d47' }}>
              {myAnswer.isCorrect ? `Correct! +${myAnswer.points} pts` : 'Not quite! +0 pts'}
            </p>
          )}
        </div>
      )}

      {session.status === 'finished' && (
        <div className="craft-card" style={{ padding: '28px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.9rem', margin: '0 0 18px 0' }}>Final Standings</h2>
          <Leaderboard players={session.players} highlightPlayerId={playerId} />
        </div>
      )}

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
    </div>
  );
}
