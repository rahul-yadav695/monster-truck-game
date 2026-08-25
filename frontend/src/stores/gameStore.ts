import { create } from 'zustand';
import type { CameraMode, GameStatus } from '@/types';
import { getLevel } from '@/data/levels';
import { emitGameEvent, resetRuntime, runtime } from '@/game/runtime';

export interface RunResult {
  levelId: number;
  timeMs: number;
  coinsCollected: number;
  stars: number;
  coinsEarned: number;
  isNewBest: boolean;
  unlockedLevelId: number | null;
}

interface GameState {
  status: GameStatus;
  levelId: number;
  /** Bumped on every restart to force a clean remount of the scene. */
  runId: number;
  checkpointsReached: number;
  checkpointTotal: number;
  cameraMode: CameraMode;
  result: RunResult | null;
  crashReason: 'fall' | 'flip' | null;
  /** Rises when a checkpoint toast should be shown. */
  toast: { id: number; text: string } | null;

  loadLevel: (levelId: number) => boolean;
  beginCountdown: () => void;
  startPlaying: () => void;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  crash: (reason: 'fall' | 'flip') => void;
  respawn: () => void;
  registerCheckpoint: (index: number) => void;
  finish: (result: RunResult) => void;
  cycleCamera: () => void;
  showToast: (text: string) => void;
  leave: () => void;
}

const CAMERA_ORDER: CameraMode[] = ['chase', 'far', 'hood', 'cinematic'];

let toastId = 0;

export const useGameStore = create<GameState>()((set, get) => ({
  status: 'idle',
  levelId: 1,
  runId: 0,
  checkpointsReached: 0,
  checkpointTotal: 0,
  cameraMode: 'chase',
  result: null,
  crashReason: null,
  toast: null,

  loadLevel: (levelId) => {
    const level = getLevel(levelId);
    if (!level) return false;
    resetRuntime(level);
    set((s) => ({
      status: 'loading',
      levelId,
      runId: s.runId + 1,
      checkpointsReached: 0,
      checkpointTotal: level.checkpointCount,
      result: null,
      crashReason: null,
      toast: null,
    }));
    return true;
  },

  beginCountdown: () => {
    if (get().status !== 'loading') return;
    set({ status: 'countdown' });
  },

  startPlaying: () => {
    runtime.timerRunning = true;
    set({ status: 'playing' });
  },

  pause: () => {
    if (get().status !== 'playing') return;
    runtime.timerRunning = false;
    set({ status: 'paused' });
  },

  resume: () => {
    if (get().status !== 'paused') return;
    runtime.timerRunning = true;
    set({ status: 'playing' });
  },

  restart: () => {
    const level = getLevel(get().levelId);
    if (!level) return;
    resetRuntime(level);
    set((s) => ({
      status: 'loading',
      runId: s.runId + 1,
      checkpointsReached: 0,
      result: null,
      crashReason: null,
      toast: null,
    }));
  },

  crash: (reason) => {
    const status = get().status;
    if (status === 'crashed' || status === 'finished') return;
    runtime.timerRunning = false;
    runtime.crashes += 1;
    set({ status: 'crashed', crashReason: reason });
  },

  /** Put the truck back on the track at the last checkpoint and keep going. */
  respawn: () => {
    const status = get().status;
    if (status !== 'crashed' && status !== 'playing') return;
    emitGameEvent('respawn', undefined);
    runtime.timerRunning = true;
    set({ status: 'playing', crashReason: null });
  },

  registerCheckpoint: (index) => {
    set((s) => ({
      checkpointsReached: Math.max(s.checkpointsReached, index + 1),
      toast: { id: (toastId += 1), text: 'CHECKPOINT!' },
    }));
  },

  finish: (result) => {
    if (get().status === 'finished') return;
    runtime.timerRunning = false;
    set({ status: 'finished', result });
  },

  cycleCamera: () => {
    const current = get().cameraMode;
    const next = CAMERA_ORDER[(CAMERA_ORDER.indexOf(current) + 1) % CAMERA_ORDER.length];
    set({ cameraMode: next });
  },

  showToast: (text) => set({ toast: { id: (toastId += 1), text } }),

  leave: () => {
    runtime.timerRunning = false;
    set({ status: 'idle', result: null, crashReason: null, toast: null });
  },
}));

export const readGame = () => useGameStore.getState();
