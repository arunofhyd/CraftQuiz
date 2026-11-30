import React, { useState } from 'react';
import { Plus, Trash2, Upload, CheckCircle2, ArrowLeft, Save, X } from 'lucide-react';
import { saveQuiz, uploadMedia } from '../lib/quizStore';
import MediaBlock from './MediaBlock';

const emptyQuestion = () => ({
  id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  prompt: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  timeLimit: 20,
  media: null,
});

export default function QuizCreator({ initialQuiz = null, onSaved, onCancel }) {
  const [title, setTitle] = useState(initialQuiz?.title || '');
  const [description, setDescription] = useState(initialQuiz?.description || '');
  const [questions, setQuestions] = useState(
    initialQuiz?.questions?.length ? initialQuiz.questions : [emptyQuestion()]
  );
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const updateQuestion = (idx, patch) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIdx, optIdx, value) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleMediaUpload = async (qIdx, file) => {
    if (!file) return;
    setError('');
    setUploadingIdx(qIdx);
    try {
      const media = await uploadMedia(file);
      updateQuestion(qIdx, { media });
    } catch (err) {
      setError(err.message || 'Failed to upload media');
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleSave = async () => {
    setError('');
    if (!title.trim()) {
      setError('Please give your quiz a title.');
      return;
    }
    const cleanedQuestions = questions.map((q) => {
      const validOpts = q.options.map((o) => o.trim()).filter(Boolean);
      return { ...q, prompt: q.prompt.trim(), options: validOpts };
    });

    for (let i = 0; i < cleanedQuestions.length; i += 1) {
      const q = cleanedQuestions[i];
      if (!q.prompt) {
        setError(`Question ${i + 1} needs a prompt.`);
        return;
      }
      if (q.options.length < 2) {
        setError(`Question ${i + 1} needs at least 2 answer options.`);
        return;
      }
      if (q.correctIndex >= q.options.length) {
        q.correctIndex = 0;
      }
    }

    setSaving(true);
    try {
      const saved = await saveQuiz({
        id: initialQuiz?.id,
        createdAt: initialQuiz?.createdAt,
        title: title.trim(),
        description: description.trim(),
        questions: cleanedQuestions,
      });
      onSaved(saved);
    } catch (err) {
      setError(err.message || 'Failed to save quiz.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '820px', margin: '0 auto', paddingBottom: '60px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
        <button className="craft-btn" style={{ background: '#fff' }} onClick={onCancel}>
          <ArrowLeft size={18} /> Back
        </button>
        <button
          className="craft-btn"
          style={{ background: 'var(--accent-mint)', color: '#1e1b18' }}
          onClick={handleSave}
          disabled={saving}
        >
          <Save size={18} /> {saving ? 'Saving...' : 'Save Quiz'}
        </button>
      </div>

      {error && (
        <div
          className="craft-card-sm"
          style={{ padding: '12px 16px', background: '#ffe4e0', marginBottom: '16px', fontWeight: 600 }}
        >
          {error}
        </div>
      )}

      <div className="craft-card" style={{ padding: '24px', marginBottom: '24px' }}>
        <h2 style={{ margin: '0 0 16px 0', fontSize: '1.5rem' }}>Quiz Details</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ fontWeight: 700, fontSize: '0.85rem', display: 'block', marginBottom: '6px' }}>
              Quiz Title
            </label>
            <input
              className="craft-input"
              placeholder="e.g. Friday Design Trivia"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label style={{ fontWeight: 700, fontSize: '0.85rem', display: 'block', marginBottom: '6px' }}>
              Short Description (optional)
            </label>
            <input
              className="craft-input"
              placeholder="Warmup round for the team"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {questions.map((q, qIdx) => (
          <div key={q.id} className="craft-card" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span className="craft-badge" style={{ background: 'var(--accent-amber)' }}>
                Question {qIdx + 1}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                  Timer:
                  <select
                    value={q.timeLimit}
                    onChange={(e) => updateQuestion(qIdx, { timeLimit: Number(e.target.value) })}
                    style={{
                      marginLeft: '6px',
                      padding: '4px 8px',
                      borderRadius: '8px',
                      border: '2px solid #1e1b18',
                      fontWeight: 600,
                    }}
                  >
                    <option value={10}>10s</option>
                    <option value={15}>15s</option>
                    <option value={20}>20s</option>
                    <option value={30}>30s</option>
                    <option value={45}>45s</option>
                    <option value={60}>60s</option>
                  </select>
                </label>
                {questions.length > 1 && (
                  <button
                    className="craft-btn"
                    style={{ padding: '6px 10px', background: '#ffe4e0' }}
                    onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                    title="Remove question"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            <input
              className="craft-input"
              placeholder="Type your question here..."
              value={q.prompt}
              onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
              style={{ marginBottom: '12px', fontWeight: 600 }}
            />

            {/* Media Upload */}
            <div style={{ marginBottom: '16px' }}>
              {!q.media ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <label
                    className="craft-btn"
                    style={{
                      background: 'var(--bg-subtle)',
                      color: 'var(--ink)',
                      fontSize: '0.9rem',
                      padding: '8px 14px',
                      cursor: 'pointer',
                    }}
                  >
                    <Upload size={16} />
                    {uploadingIdx === qIdx ? 'Compressing...' : 'Upload Image, Audio, or Video'}
                    <input
                      type="file"
                      accept="image/*,audio/*,video/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleMediaUpload(qIdx, e.target.files?.[0])}
                    />
                  </label>
                  <input
                    className="craft-input"
                    placeholder="Or paste media URL (.mp3, .mp4, image)"
                    style={{ flex: 1, minWidth: '220px', padding: '8px 12px', fontSize: '0.9rem' }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = e.currentTarget.value.trim();
                        if (!val) return;
                        const lower = val.toLowerCase();
                        const type = lower.match(/\.(mp3|wav|ogg|m4a|webm)(\?|$)/)
                          ? 'audio'
                          : lower.match(/\.(mp4|mov|webm)(\?|$)/)
                            ? 'video'
                            : 'image';
                        updateQuestion(qIdx, { media: { type, url: val, name: 'External URL' } });
                      }
                    }}
                  />
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '-8px' }}>
                    <button
                      className="craft-btn"
                      style={{ padding: '4px 10px', fontSize: '0.8rem', background: '#ffe4e0' }}
                      onClick={() => updateQuestion(qIdx, { media: null })}
                    >
                      <X size={14} /> Remove Media
                    </button>
                  </div>
                  <MediaBlock media={q.media} compact />
                </div>
              )}
            </div>

            {/* Options */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
              {q.options.map((opt, optIdx) => {
                const isCorrect = q.correctIndex === optIdx;
                return (
                  <div
                    key={optIdx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '6px 10px',
                      borderRadius: '12px',
                      border: '2px solid var(--border)',
                      background: isCorrect ? '#dcfce7' : 'var(--bg-paper)',
                      color: isCorrect ? '#1e1b18' : 'var(--ink)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => updateQuestion(qIdx, { correctIndex: optIdx })}
                      title="Mark as correct answer"
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 0,
                        display: 'flex',
                        color: isCorrect ? '#16a34a' : '#a8a29e',
                      }}
                    >
                      <CheckCircle2 size={20} />
                    </button>
                    <input
                      value={opt}
                      onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                      placeholder={`Option ${optIdx + 1}`}
                      style={{
                        border: 'none',
                        outline: 'none',
                        background: 'transparent',
                        color: 'inherit',
                        width: '100%',
                        fontSize: '0.95rem',
                        fontWeight: 500,
                      }}
                    />
                    {q.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextOpts = q.options.filter((_, idx) => idx !== optIdx);
                          const nextCorrect =
                            q.correctIndex === optIdx
                              ? 0
                              : q.correctIndex > optIdx
                                ? q.correctIndex - 1
                                : q.correctIndex;
                          updateQuestion(qIdx, { options: nextOpts, correctIndex: nextCorrect });
                        }}
                        title="Remove option"
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0,
                          display: 'flex',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {q.options.length < 6 && (
              <button
                type="button"
                className="craft-btn"
                onClick={() => updateQuestion(qIdx, { options: [...q.options, ''] })}
                style={{
                  marginTop: '10px',
                  padding: '6px 12px',
                  fontSize: '0.85rem',
                  background: 'var(--bg-subtle)',
                  color: 'var(--ink)',
                }}
              >
                <Plus size={15} /> Add Option
              </button>
            )}
          </div>
        ))}
      </div>

      <div style={{ marginTop: '20px', textAlign: 'center' }}>
        <button
          className="craft-btn"
          style={{ background: 'var(--accent-amber)' }}
          onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
        >
          <Plus size={18} /> Add Question
        </button>
      </div>
    </div>
  );
}
