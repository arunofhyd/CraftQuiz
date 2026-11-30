import React, { useEffect, useRef, useState } from 'react';
import { Play, Users, Eye, ArrowRight, Trophy, Copy, Check, LogOut, Clock } from 'lucide-react';
import { subscribeSession, updateSession, cleanupFinishedQuiz } from '../lib/quizStore';
import MediaBlock from './MediaBlock';
import Leaderboard from './Leaderboard';

const OPTION_COLORS = ['#ff5d47', '#ffb800', '#2ec486', '#3a86ff'];

export default function HostView({ roomCode, onExit }) {
  const [session, setSession] = useState(null);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [floating, setFloating] = useState([]);
  const seenReactionsRef = useRef(new Set());
  const mountedAtRef = useRef(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const unsub = subscribeSession(roomCode, setSession);
    return () => unsub && unsub();
  }, [roomCode]);

  useEffect(() => {
    const reactions = session?.reactions;
    if (!reactions) return;
    const fresh = [];
    Object.entries(reactions).forEach(([id, item]) => {
      if (seenReactionsRef.current.has(id)) return;
      seenReactionsRef.current.add(id);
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
  }, [session?.reactions]);

  if (!session) {
    return (
      <div className="craft-card" style={{ maxWidth: 520, margin: '40px auto', padding: '32px', textAlign: 'center' }}>
        Loading room <strong>{roomCode}</strong>...
      </div>
    );
  }

  const players = Object.values(session.players || {});
  const qIndex = session.currentIndex || 0;
  const question = session.questions[qIndex];
  const isLast = qIndex >= session.questions.length - 1;

  const answeredCount = players.filter(
    (p) => p.answers && p.answers[qIndex] !== undefined
  ).length;

  const copyInvite = () => {
    const url = `${window.location.origin}?code=${session.code}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExit = async () => {
    if (session.status === 'finished') {
      const ok = window.confirm(
        'Exiting will delete all uploaded media for this quiz to save storage. You will need to re-upload them if you host this quiz again. Continue?'
      );
      if (!ok) return;
      await cleanupFinishedQuiz(session.code, session.quizId);
    }
    onExit();
  };

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', paddingBottom: '60px' }}>
      {floating.map((item) => (
        <div key={item.id} className="floating-reaction" style={{ left: `${item.left}%` }}>
          <span style={{ fontSize: '2.3rem', lineHeight: 1 }}>{item.emoji}</span>
          <span className="craft-badge" style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
            {item.sender}
          </span>
        </div>
      ))}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className="craft-badge" style={{ background: 'var(--accent-amber)', color: '#1e1b18', fontSize: '0.95rem' }}>
            Room: {session.code}
          </span>
          <button className="craft-btn" style={{ padding: '6px 12px', fontSize: '0.85rem', background: 'var(--bg-card)', color: 'var(--ink)' }} onClick={copyInvite}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied Link!' : 'Copy Join Link'}
          </button>
        </div>
        <button className="craft-btn" style={{ padding: '8px 14px', background: 'var(--bg-card)', color: 'var(--ink)' }} onClick={handleExit}>
          <LogOut size={16} /> Exit Host
        </button>
      </div>

      {session.status === 'lobby' && (
        <div className="craft-card" style={{ padding: '36px', textAlign: 'center' }}>
          <span className="craft-badge" style={{ marginBottom: '12px' }}>Waiting Room</span>
          <h1 style={{ fontSize: '2.2rem', margin: '8px 0' }}>{session.quizTitle}</h1>
          <p style={{ color: 'var(--ink-muted)', marginBottom: '24px' }}>
            Share code <strong style={{ color: 'var(--ink)', fontSize: '1.2rem' }}>{session.code}</strong> with your team to join.
          </p>

          <div
            className="craft-card-sm"
            style={{ padding: '20px', background: 'var(--bg-subtle)', marginBottom: '28px', minHeight: '90px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '12px', fontWeight: 700 }}>
              <Users size={18} /> {players.length} {players.length === 1 ? 'Player' : 'Players'} Joined
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
              {players.length === 0 ? (
                <span style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>Waiting for players...</span>
              ) : (
                players.map((p) => (
                  <span key={p.id} className="craft-badge" style={{ background: 'var(--bg-card)', color: 'var(--ink)', fontSize: '0.9rem' }}>
                    {p.name}
                  </span>
                ))
              )}
            </div>
          </div>

          <button
            className="craft-btn"
            style={{ background: 'var(--accent-mint)', color: '#1e1b18', fontSize: '1.15rem', padding: '14px 32px' }}
            onClick={() =>
              updateSession(session.code, {
                status: 'question',
                currentIndex: 0,
                questionStartedAt: Date.now(),
                reactions: {},
              })
            }
          >
            <Play size={20} /> Start Quiz
          </button>
        </div>
      )}

      {(session.status === 'question' || session.status === 'reveal') && question && (
        <div className="craft-card" style={{ padding: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="craft-badge" style={{ background: 'var(--accent-sky)', color: '#fff' }}>
              Question {qIndex + 1} / {session.questions.length}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {session.status === 'question' && (() => {
                const limit = question.timeLimit || 20;
                const elapsed = session.questionStartedAt ? (now - session.questionStartedAt) / 1000 : 0;
                const left = Math.max(0, Math.ceil(limit - elapsed));
                return (
                  <span
                    className="craft-badge"
                    style={{
                      background: left <= 5 ? '#ffe4e0' : 'var(--accent-amber)',
                      color: '#1e1b18',
                    }}
                  >
                    <Clock size={14} /> {left}s
                  </span>
                );
              })()}
              <span className="craft-badge">
                {answeredCount} / {players.length} answered
              </span>
            </div>
          </div>

          <h2 style={{ fontSize: '1.7rem', margin: '0 0 12px 0' }}>{question.prompt}</h2>
          <MediaBlock media={question.media} />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
              marginTop: '20px',
            }}
          >
            {question.options.map((opt, idx) => {
              const isCorrect = idx === question.correctIndex;
              const votes = players.filter((p) => p.answers?.[qIndex]?.optionIndex === idx).length;
              const dimmed = session.status === 'reveal' && !isCorrect;
              return (
                <div
                  key={idx}
                  className="craft-card-sm"
                  style={{
                    padding: '14px 16px',
                    background: OPTION_COLORS[idx % OPTION_COLORS.length],
                    color: idx === 1 ? '#1e1b18' : '#fff',
                    opacity: dimmed ? 0.35 : 1,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontWeight: 700,
                  }}
                >
                  <span>{opt}</span>
                  {session.status === 'reveal' && (
                    <span className="craft-badge" style={{ background: '#fff', color: '#1e1b18' }}>
                      {votes} {isCorrect ? '✓' : ''}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
            {session.status === 'question' ? (
              <button
                className="craft-btn"
                style={{
                  background:
                    players.length > 0 && answeredCount === players.length
                      ? 'var(--accent-mint)'
                      : 'var(--accent-amber)',
                  color: '#1e1b18',
                }}
                onClick={() => updateSession(session.code, { status: 'reveal' })}
              >
                <Eye size={18} />
                {players.length > 0 && answeredCount === players.length
                  ? 'All Answered! Reveal'
                  : 'Reveal Answer'}
              </button>
            ) : (
              <button
                className="craft-btn"
                style={{ background: 'var(--accent-mint)', color: '#1e1b18' }}
                onClick={() => {
                  if (isLast) {
                    updateSession(session.code, { status: 'finished' });
                  } else {
                    updateSession(session.code, {
                      status: 'question',
                      currentIndex: qIndex + 1,
                      questionStartedAt: Date.now(),
                      reactions: {},
                    });
                  }
                }}
              >
                {isLast ? <Trophy size={18} /> : <ArrowRight size={18} />}
                {isLast ? 'Show Final Leaderboard' : 'Next Question'}
              </button>
            )}
          </div>
        </div>
      )}

      {session.status === 'finished' && (
        <div className="craft-card" style={{ padding: '32px' }}>
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <span className="craft-badge" style={{ background: 'var(--accent-amber)', color: '#1e1b18', marginBottom: '8px' }}>
              Quiz Complete!
            </span>
            <h1 style={{ fontSize: '2.2rem', margin: '8px 0' }}>Final Leaderboard</h1>
          </div>
          <Leaderboard players={session.players} />
        </div>
      )}
    </div>
  );
}
