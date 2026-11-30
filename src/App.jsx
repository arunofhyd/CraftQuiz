import React, { useEffect, useState } from 'react';
import { Sparkles, Plus, Play, Pencil, Trash2, ArrowRight, Moon, Sun } from 'lucide-react';
import { listQuizzes, deleteQuiz, createSession, joinSession } from './lib/quizStore';
import QuizCreator from './components/QuizCreator';
import HostView from './components/HostView';
import PlayerView from './components/PlayerView';

export default function App() {
  const [view, setView] = useState('home'); // home | create | host | play
  const [quizzes, setQuizzes] = useState([]);
  const [editingQuiz, setEditingQuiz] = useState(null);
  const [roomCode, setRoomCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [playerId, setPlayerId] = useState(null);
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem('craftquiz_theme') === 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem('craftquiz_theme', dark ? 'dark' : 'light');
  }, [dark]);

  const refreshQuizzes = async () => {
    const items = await listQuizzes();
    setQuizzes(items);
  };

  useEffect(() => {
    refreshQuizzes();
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('code');
    if (codeParam) setJoinCode(codeParam.toUpperCase());

    try {
      const saved = JSON.parse(sessionStorage.getItem('craftquiz_active_player') || 'null');
      if (saved?.roomCode && saved?.playerId) {
        setRoomCode(saved.roomCode);
        setPlayerId(saved.playerId);
        setView('play');
      }
    } catch {
      // ignore
    }
  }, []);

  const handleHost = async (quiz) => {
    const session = await createSession(quiz);
    setRoomCode(session.code);
    setView('host');
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setJoinError('');
    if (!joinCode.trim() || !nickname.trim()) {
      setJoinError('Enter both a room code and your nickname.');
      return;
    }
    setJoining(true);
    try {
      const { session, player } = await joinSession(joinCode, nickname);
      sessionStorage.setItem(
        'craftquiz_active_player',
        JSON.stringify({ roomCode: session.code, playerId: player.id })
      );
      setRoomCode(session.code);
      setPlayerId(player.id);
      setView('play');
    } catch (err) {
      setJoinError(err.message || 'Could not join room.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div style={{ padding: '20px 18px 60px' }}>
      {/* Top Bar */}
      <header
        style={{
          maxWidth: '960px',
          margin: '0 auto 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div
          onClick={() => setView('home')}
          style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: '12px',
              background: 'var(--accent-coral)',
              border: '2.5px solid #1e1b18',
              boxShadow: '2px 2px 0 #1e1b18',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
            }}
          >
            <Sparkles size={20} />
          </div>
          <span className="font-display" style={{ fontSize: '1.5rem', fontWeight: 700 }}>
            CraftQuiz
          </span>
        </div>

        <button
          className="craft-btn"
          style={{ padding: '6px 12px', fontSize: '0.85rem', background: 'var(--bg-card)', color: 'var(--ink)' }}
          onClick={() => setDark((d) => !d)}
          title="Toggle dark theme"
        >
          {dark ? <Sun size={15} /> : <Moon size={15} />}
          {dark ? 'Light' : 'Dark'}
        </button>
      </header>

      {view === 'home' && (
        <main style={{ maxWidth: '960px', margin: '0 auto', display: 'grid', gap: '28px' }}>
          {/* Join + Create Hero */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '22px',
            }}
          >
            <form onSubmit={handleJoin} className="craft-card" style={{ padding: '26px' }}>
              <span className="craft-badge" style={{ background: 'var(--accent-sky)', color: '#fff', marginBottom: '10px' }}>
                Join a Live Quiz
              </span>
              <h2 style={{ margin: '6px 0 16px', fontSize: '1.6rem' }}>Got a room code?</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <input
                  className="craft-input"
                  placeholder="Room code (e.g. ART429)"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  style={{ textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}
                />
                <input
                  className="craft-input"
                  placeholder="Your nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                />
                {joinError && (
                  <div style={{ color: '#dc2626', fontSize: '0.88rem', fontWeight: 600 }}>{joinError}</div>
                )}
                <button
                  type="submit"
                  className="craft-btn"
                  disabled={joining}
                  style={{ background: 'var(--accent-amber)', marginTop: '4px' }}
                >
                  {joining ? 'Joining...' : 'Join Room'} <ArrowRight size={18} />
                </button>
              </div>
            </form>

            <div
              className="craft-card"
              style={{
                padding: '26px',
                background: 'var(--bg-card)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <span className="craft-badge" style={{ background: 'var(--accent-coral)', color: '#fff', marginBottom: '10px' }}>
                  Host Studio
                </span>
                <h2 style={{ margin: '6px 0 10px', fontSize: '1.6rem' }}>Build a live quiz</h2>
                <p style={{ color: 'var(--ink-muted)', margin: 0, lineHeight: 1.5 }}>
                  Add images, audio clips, or videos to any question. Host live with instant leaderboards.
                </p>
              </div>
              <button
                className="craft-btn"
                style={{ background: 'var(--accent-mint)', marginTop: '20px', alignSelf: 'flex-start' }}
                onClick={() => {
                  setEditingQuiz(null);
                  setView('create');
                }}
              >
                <Plus size={18} /> Create New Quiz
              </button>
            </div>
          </div>

          {/* Quiz Library (scoped to this computer) */}
          <section>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '14px' }}>Your Quizzes ({quizzes.length})</h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
                gap: '16px',
              }}
            >
              {quizzes.map((q) => (
                <div
                  key={q.id}
                  className="craft-card-sm"
                  style={{ padding: '18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}
                >
                  <div>
                    <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>{q.title}</h3>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                      {q.questions?.length || 0} questions
                      {q.description ? ` • ${q.description}` : ''}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      className="craft-btn"
                      style={{ padding: '8px 14px', fontSize: '0.9rem', background: 'var(--accent-amber)', flex: 1 }}
                      onClick={() => handleHost(q)}
                    >
                      <Play size={15} /> Host
                    </button>
                    <button
                      className="craft-btn"
                      style={{ padding: '8px 10px', background: '#fff' }}
                      onClick={() => {
                        setEditingQuiz(q);
                        setView('create');
                      }}
                      title="Edit quiz"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="craft-btn"
                      style={{ padding: '8px 10px', background: '#ffe4e0' }}
                      onClick={async () => {
                        await deleteQuiz(q.id);
                        refreshQuizzes();
                      }}
                      title="Delete quiz"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {view === 'create' && (
        <QuizCreator
          initialQuiz={editingQuiz}
          onSaved={() => {
            refreshQuizzes();
            setView('home');
          }}
          onCancel={() => setView('home')}
        />
      )}

      {view === 'host' && <HostView roomCode={roomCode} onExit={() => setView('home')} />}

      {view === 'play' && (
        <PlayerView
          roomCode={roomCode}
          playerId={playerId}
          onExit={() => {
            sessionStorage.removeItem('craftquiz_active_player');
            setView('home');
          }}
        />
      )}

      <footer
        style={{
          maxWidth: '960px',
          margin: '48px auto 0',
          paddingTop: '18px',
          borderTop: '2px dashed var(--bg-dot)',
          textAlign: 'center',
          fontSize: '0.88rem',
          color: 'var(--ink-muted)',
        }}
      >
        Built by <strong>Arun Thomas</strong> •{' '}
        <a
          href="mailto:arunthomashyd@gmail.com"
          style={{ color: 'var(--ink)', fontWeight: 600, textDecoration: 'underline' }}
        >
          arunthomashyd@gmail.com
        </a>
      </footer>
    </div>
  );
}
