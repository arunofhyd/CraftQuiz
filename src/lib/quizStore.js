import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  onSnapshot,
  updateDoc,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, isFirebaseConfigured } from './firebase';

const LOCAL_QUIZZES_KEY = 'craftquiz_quizzes_v1';
const LOCAL_SESSIONS_KEY = 'craftquiz_sessions_v1';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('craftquiz_sync') : null;

const SAMPLE_QUIZ = {
  id: 'demo-studio-101',
  title: 'Office Studio Warmup',
  description: 'A quick 3-question sample quiz to test CraftQuiz right away.',
  createdAt: Date.now(),
  questions: [
    {
      id: 'q1',
      prompt: 'Which tool is famous for crashing right before an all-hands?',
      options: ['CraftQuiz', 'Slido', 'Notepad', 'Carrier Pigeon'],
      correctIndex: 1,
      timeLimit: 20,
      media: null,
    },
    {
      id: 'q2',
      prompt: 'What is the best snack for a Friday afternoon quiz?',
      options: ['Samosas', 'Cold Pizza', 'Filter Coffee', 'All of the above'],
      correctIndex: 3,
      timeLimit: 20,
      media: null,
    },
    {
      id: 'q3',
      prompt: 'True or False: You can drop images, audio, and video into CraftQuiz.',
      options: ['True — all three!', 'False — text only'],
      correctIndex: 0,
      timeLimit: 15,
      media: null,
    },
  ],
};

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  if (channel) channel.postMessage({ key });
}

export function getHostToken() {
  const key = 'craftquiz_host_token';
  let token = localStorage.getItem(key);
  if (!token) {
    token = `host-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, token);
  }
  return token;
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

async function compressImage(file, maxDim = 1200, maxBytes = 650 * 1024) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load image for compression'));
    el.src = URL.createObjectURL(file);
  });

  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const scale = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);
  URL.revokeObjectURL(img.src);

  for (const quality of [0.82, 0.65, 0.5, 0.35]) {
    const dataUrl = canvas.toDataURL('image/webp', quality);
    if (dataUrl.length * 0.75 <= maxBytes) return dataUrl;
  }
  return canvas.toDataURL('image/jpeg', 0.4);
}

async function compressAudio(file, maxBytes = 650 * 1024) {
  if (file.size <= maxBytes) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read audio file'));
      reader.readAsDataURL(file);
    });
  }

  const arrayBuf = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  const decoded = await ctx.decodeAudioData(arrayBuf);
  await ctx.close();

  // Downmix to mono at 22050 Hz and re-encode via MediaRecorder (Opus/WebM)
  const targetRate = 22050;
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * targetRate), targetRate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();

  const playCtx = new AudioCtx({ sampleRate: targetRate });
  const dest = playCtx.createMediaStreamDestination();
  const playSrc = playCtx.createBufferSource();
  playSrc.buffer = rendered;
  playSrc.connect(dest);

  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : 'audio/webm';
  const recorder = new MediaRecorder(dest.stream, {
    mimeType,
    audioBitsPerSecond: 32000,
  });

  const chunks = [];
  const done = new Promise((resolve, reject) => {
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to encode compressed audio'));
      reader.readAsDataURL(blob);
    };
    recorder.onerror = () => reject(new Error('Audio compression failed'));
  });

  recorder.start();
  playSrc.start(0);
  playSrc.onended = () => {
    recorder.stop();
    playCtx.close();
  };

  const dataUrl = await done;
  if (dataUrl.length * 0.75 > maxBytes) {
    throw new Error('Audio is still over 700 KB after compression. Try a shorter clip.');
  }
  return dataUrl;
}

export async function uploadMedia(file) {
  if (!file) return null;
  const kind = file.type.startsWith('image/')
    ? 'image'
    : file.type.startsWith('audio/')
      ? 'audio'
      : file.type.startsWith('video/')
        ? 'video'
        : null;

  if (!kind) throw new Error('Unsupported file type. Use image, audio, or video.');

  // Auto-compress images and audio so they fit comfortably in Firestore
  if (kind === 'image') {
    const url = await compressImage(file);
    return { type: 'image', url, name: file.name };
  }

  if (kind === 'audio') {
    const url = await compressAudio(file);
    return { type: 'audio', url, name: file.name };
  }

  // Video: check size limit (Firestore 1 MB doc limit without Storage)
  if (isFirebaseConfigured && file.size > 700 * 1024) {
    throw new Error(
      'Video file is over 700 KB (Firestore limit without Storage). Use a smaller clip.'
    );
  }

  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
  return { type: kind, url, name: file.name };
}

export async function listQuizzes() {
  const myToken = getHostToken();
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(collection(db, 'quizzes'));
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((q) => q.ownerToken === myToken);
    return items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  const local = readLocal(LOCAL_QUIZZES_KEY, null);
  if (!local) {
    const seeded = [{ ...SAMPLE_QUIZ, ownerToken: myToken }];
    writeLocal(LOCAL_QUIZZES_KEY, seeded);
    return seeded;
  }
  return local
    .filter((q) => !q.ownerToken || q.ownerToken === myToken)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function saveQuiz(quiz) {
  const id = quiz.id || `quiz-${Date.now()}`;
  const payload = {
    ...quiz,
    id,
    ownerToken: quiz.ownerToken || getHostToken(),
    createdAt: quiz.createdAt || Date.now(),
  };
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'quizzes', id), payload);
    return payload;
  }
  const list = await listQuizzes();
  const idx = list.findIndex((q) => q.id === id);
  if (idx >= 0) list[idx] = payload;
  else list.unshift(payload);
  writeLocal(LOCAL_QUIZZES_KEY, list);
  return payload;
}

export async function deleteQuiz(id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'quizzes', id));
    return;
  }
  const list = await listQuizzes();
  writeLocal(
    LOCAL_QUIZZES_KEY,
    list.filter((q) => q.id !== id)
  );
}

export async function createSession(quiz) {
  const code = generateRoomCode();
  const session = {
    code,
    quizId: quiz.id,
    quizTitle: quiz.title,
    questions: quiz.questions,
    status: 'lobby', // lobby | question | reveal | leaderboard | finished
    currentIndex: 0,
    questionStartedAt: null,
    players: {},
    createdAt: Date.now(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'sessions', code), session);
    return session;
  }
  const sessions = readLocal(LOCAL_SESSIONS_KEY, {});
  sessions[code] = session;
  writeLocal(LOCAL_SESSIONS_KEY, sessions);
  return session;
}

export async function getSession(code) {
  const normalized = code.trim().toUpperCase();
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'sessions', normalized));
    return snap.exists() ? snap.data() : null;
  }
  const sessions = readLocal(LOCAL_SESSIONS_KEY, {});
  return sessions[normalized] || null;
}

export function subscribeSession(code, callback) {
  const normalized = code.trim().toUpperCase();
  if (isFirebaseConfigured && db) {
    return onSnapshot(doc(db, 'sessions', normalized), (snap) => {
      callback(snap.exists() ? snap.data() : null);
    });
  }

  const emit = () => {
    const sessions = readLocal(LOCAL_SESSIONS_KEY, {});
    callback(sessions[normalized] || null);
  };
  emit();

  const onStorage = (e) => {
    if (e.key === LOCAL_SESSIONS_KEY) emit();
  };
  const onMsg = () => emit();
  window.addEventListener('storage', onStorage);
  if (channel) channel.addEventListener('message', onMsg);
  const timer = setInterval(emit, 1200);

  return () => {
    window.removeEventListener('storage', onStorage);
    if (channel) channel.removeEventListener('message', onMsg);
    clearInterval(timer);
  };
}

export async function joinSession(code, playerName) {
  const normalized = code.trim().toUpperCase();
  const playerId = `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const player = {
    id: playerId,
    name: playerName.trim(),
    score: 0,
    streak: 0,
    answers: {},
    joinedAt: Date.now(),
  };

  if (isFirebaseConfigured && db) {
    const refDoc = doc(db, 'sessions', normalized);
    const snap = await getDoc(refDoc);
    if (!snap.exists()) throw new Error('Room not found. Check the code!');
    await updateDoc(refDoc, { [`players.${playerId}`]: player });
    return { session: snap.data(), player };
  }

  const sessions = readLocal(LOCAL_SESSIONS_KEY, {});
  const session = sessions[normalized];
  if (!session) throw new Error('Room not found. Check the code!');
  session.players[playerId] = player;
  writeLocal(LOCAL_SESSIONS_KEY, sessions);
  return { session, player };
}

export async function cleanupFinishedQuiz(code, quizId) {
  const normalized = code.trim().toUpperCase();
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'sessions', normalized)).catch(() => {});
    if (quizId) {
      const qRef = doc(db, 'quizzes', quizId);
      const qSnap = await getDoc(qRef);
      if (qSnap.exists()) {
        const data = qSnap.data();
        const stripped = (data.questions || []).map((q) => ({ ...q, media: null }));
        await updateDoc(qRef, { questions: stripped }).catch(() => {});
      }
    }
    return;
  }

  const sessions = readLocal(LOCAL_SESSIONS_KEY, {});
  delete sessions[normalized];
  writeLocal(LOCAL_SESSIONS_KEY, sessions);

  if (quizId) {
    const list = readLocal(LOCAL_QUIZZES_KEY, []);
    const updated = list.map((q) =>
      q.id === quizId
        ? { ...q, questions: (q.questions || []).map((item) => ({ ...item, media: null })) }
        : q
    );
    writeLocal(LOCAL_QUIZZES_KEY, updated);
  }
}

export async function sendReaction(code, emoji, sender) {
  const normalized = code.trim().toUpperCase();
  const id = `r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const payload = { emoji, sender: sender || 'Player', at: Date.now() };

  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'sessions', normalized), {
      [`reactions.${id}`]: payload,
    });
    return;
  }

  const sessions = readLocal(LOCAL_SESSIONS_KEY, {});
  if (!sessions[normalized]) return;
  sessions[normalized].reactions = {
    ...(sessions[normalized].reactions || {}),
    [id]: payload,
  };
  writeLocal(LOCAL_SESSIONS_KEY, sessions);
}

export async function updateSession(code, patch) {
  const normalized = code.trim().toUpperCase();
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'sessions', normalized), patch);
    return;
  }
  const sessions = readLocal(LOCAL_SESSIONS_KEY, {});
  if (!sessions[normalized]) return;
  sessions[normalized] = { ...sessions[normalized], ...patch };
  writeLocal(LOCAL_SESSIONS_KEY, sessions);
}

export async function submitAnswer(code, playerId, questionIndex, optionIndex, timeTakenMs) {
  const normalized = code.trim().toUpperCase();
  const session = await getSession(normalized);
  if (!session) return;
  const question = session.questions[questionIndex];
  const player = session.players[playerId];
  if (!question || !player) return;
  if (player.answers && player.answers[questionIndex] !== undefined) return;

  const isCorrect = optionIndex === question.correctIndex;
  const maxTimeMs = (question.timeLimit || 20) * 1000;
  const speedBonus = isCorrect ? Math.max(0, Math.round((1 - timeTakenMs / maxTimeMs) * 500)) : 0;
  const points = isCorrect ? 500 + speedBonus : 0;
  const newStreak = isCorrect ? (player.streak || 0) + 1 : 0;

  const updatedPlayer = {
    ...player,
    score: (player.score || 0) + points,
    streak: newStreak,
    answers: {
      ...(player.answers || {}),
      [questionIndex]: { optionIndex, isCorrect, points, timeTakenMs },
    },
  };

  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'sessions', normalized), {
      [`players.${playerId}`]: updatedPlayer,
    });
    return;
  }

  const sessions = readLocal(LOCAL_SESSIONS_KEY, {});
  if (!sessions[normalized]) return;
  sessions[normalized].players[playerId] = updatedPlayer;
  writeLocal(LOCAL_SESSIONS_KEY, sessions);
}
