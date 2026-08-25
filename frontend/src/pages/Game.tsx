import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getLevel, isValidLevelId } from '@/data/levels';
import { getTruck } from '@/data/trucks';
import { EMPTY_UPGRADES } from '@/data/upgrades';
import { useGameStore } from '@/stores/gameStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { GameScene } from '@/game/GameScene';
import { emitGameEvent, resetRuntime, runtime } from '@/game/runtime';
import { resetInput } from '@/game/controls/input';
import { useKeyboardControls } from '@/game/controls/useKeyboardControls';
import { HUD } from '@/components/game/HUD';
import { TouchControls } from '@/components/game/TouchControls';
import {
  Countdown,
  CrashScreen,
  PauseMenu,
  SceneLoading,
  WinScreen,
} from '@/components/game/Overlays';
import { SettingsPanel } from '@/components/ui/SettingsPanel';
import { audioService } from '@/services/audioService';
import { haptic, useIsTouchDevice } from '@/hooks/useDevice';
import { useLandscapeLock } from '@/hooks/useLandscapeLock';

const AUTO_RESPAWN_MS = 3200;

export function Game() {
  const params = useParams<{ levelId: string }>();
  const navigate = useNavigate();
  const levelId = Number(params.levelId);

  const level = useMemo(() => getLevel(levelId), [levelId]);

  const status = useGameStore((s) => s.status);
  const runId = useGameStore((s) => s.runId);
  const result = useGameStore((s) => s.result);
  const crashReason = useGameStore((s) => s.crashReason);

  const settings = useSettingsStore();
  const isTouchDevice = useIsTouchDevice();

  // Racing is a landscape game: turn the phone sideways on the way in and
  // hand the orientation back when the player leaves the track.
  useLandscapeLock(isTouchDevice);

  const selectedTruckId = usePlayerStore((s) => s.selectedTruck);
  const upgradesMap = usePlayerStore((s) => s.upgrades);
  const completeLevel = usePlayerStore((s) => s.completeLevel);
  const setLastPlayedLevel = usePlayerStore((s) => s.setLastPlayedLevel);

  const truck = useMemo(() => getTruck(selectedTruckId), [selectedTruckId]);
  const upgrades = useMemo(
    () => upgradesMap[selectedTruckId] ?? { ...EMPTY_UPGRADES },
    [upgradesMap, selectedTruckId],
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const finishedRef = useRef(false);

  const showTouchControls =
    settings.controlMode === 'touch' || (settings.controlMode === 'auto' && isTouchDevice);

  /* --------------------------- level loading ------------------------- */
  useEffect(() => {
    if (!level) {
      navigate('/levels', { replace: true });
      return;
    }
    finishedRef.current = false;
    resetInput();
    resetRuntime(level);
    useGameStore.getState().loadLevel(level.id);
    setLastPlayedLevel(level.id);
  }, [level, navigate, setLastPlayedLevel]);

  /* Once the canvas reports it is up, run the countdown. */
  useEffect(() => {
    if (sceneReady && status === 'loading') {
      const timer = window.setTimeout(() => useGameStore.getState().beginCountdown(), 260);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [sceneReady, status]);

  /* Keep the audio engine in sync with settings changes made mid-run. */
  useEffect(() => {
    audioService.applySettings({
      sound: settings.sound,
      music: settings.music,
      soundVolume: settings.soundVolume,
      musicVolume: settings.musicVolume,
    });
  }, [settings.sound, settings.music, settings.soundVolume, settings.musicVolume]);

  /* Music is a distraction while driving; engine noise takes over. */
  useEffect(() => {
    audioService.stopMusic();
    return () => {
      audioService.stopEngine();
      if (useSettingsStore.getState().music) audioService.startMusic();
    };
  }, []);

  /* ----------------------------- actions ----------------------------- */
  const handlePause = useCallback(() => {
    const s = useGameStore.getState();
    if (s.status === 'playing') {
      audioService.playSfx('click');
      s.pause();
    } else if (s.status === 'paused') {
      s.resume();
    }
  }, []);

  const handleResume = useCallback(() => useGameStore.getState().resume(), []);

  const handleRestart = useCallback(() => {
    if (!level) return;
    finishedRef.current = false;
    resetInput();
    useGameStore.getState().restart();
  }, [level]);

  const handleRespawn = useCallback(() => {
    useGameStore.getState().respawn();
  }, []);

  /** The HUD's respawn button: same action, with the feedback a tap wants. */
  const handleHudRespawn = useCallback(() => {
    audioService.playSfx('click');
    if (settings.hapticFeedback) haptic(18);
    handleRespawn();
  }, [handleRespawn, settings.hapticFeedback]);

  const handleCamera = useCallback(() => {
    audioService.playSfx('click');
    useGameStore.getState().cycleCamera();
  }, []);

  const handleMenu = useCallback(() => {
    audioService.playSfx('back');
    useGameStore.getState().leave();
    navigate('/menu');
  }, [navigate]);

  const handleLevels = useCallback(() => {
    audioService.playSfx('back');
    useGameStore.getState().leave();
    navigate('/levels');
  }, [navigate]);

  const handleGarage = useCallback(() => {
    audioService.playSfx('click');
    useGameStore.getState().leave();
    navigate('/garage');
  }, [navigate]);

  /* ------------------------------ finish ----------------------------- */
  const handleFinish = useCallback(() => {
    if (finishedRef.current || !level) return;
    const state = useGameStore.getState();
    if (state.status !== 'playing') return;
    finishedRef.current = true;

    const timeMs = runtime.elapsedMs;
    const coinsCollected = runtime.coins;
    const outcome = completeLevel({ levelId: level.id, timeMs, coinsCollected });

    emitGameEvent('finish', undefined);
    audioService.playSfx('levelComplete');
    runtime.progress = 1;

    state.finish({
      levelId: level.id,
      timeMs,
      coinsCollected,
      stars: outcome.stars,
      coinsEarned: outcome.coinsEarned,
      isNewBest: outcome.isNewBest,
      unlockedLevelId: outcome.unlockedLevelId,
    });
  }, [level, completeLevel]);

  /* Crash sound is fired once per crash. */
  useEffect(() => {
    if (status === 'crashed') {
      emitGameEvent('crash', { reason: crashReason ?? 'fall' });
      audioService.playSfx('levelFail');
    }
  }, [status, crashReason]);

  const nextLevelId = level && isValidLevelId(level.id + 1) ? level.id + 1 : null;

  const handleNext = useCallback(() => {
    if (!nextLevelId) return;
    audioService.playSfx('click');
    navigate(`/play/${nextLevelId}`);
  }, [navigate, nextLevelId]);

  /* --------------------------- keyboard ------------------------------ */
  useKeyboardControls({
    enabled:
      !settingsOpen &&
      (status === 'countdown' ||
        status === 'playing' ||
        status === 'paused' ||
        status === 'crashed'),
    onPause: handlePause,
    onRespawn: () => undefined, // consumed by the vehicle through inputFlags
    onCameraCycle: handleCamera,
  });

  /* Pause when the tab loses focus so the truck does not drive off alone. */
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) useGameStore.getState().pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  if (!level) return null;

  const hudVisible = status === 'playing' || status === 'countdown';
  const controlsVisible = showTouchControls && status === 'playing';

  return (
    <div className="relative h-full w-full overflow-hidden bg-night-900">
      <GameScene
        level={level}
        truck={truck}
        upgrades={upgrades}
        quality={settings.graphics}
        runId={runId}
        onFinish={handleFinish}
        onReady={() => setSceneReady(true)}
      />

      {hudVisible ? (
        <HUD
          level={level}
          onPause={handlePause}
          onCamera={handleCamera}
          onRespawn={handleHudRespawn}
          showFps={settings.showFps}
        />
      ) : null}

      <TouchControls visible={controlsVisible} />

      <SceneLoading open={status === 'loading' || !sceneReady} levelName={level.name} />

      {status === 'countdown' ? (
        <Countdown onDone={() => useGameStore.getState().startPlaying()} />
      ) : null}

      <PauseMenu
        open={status === 'paused' && !settingsOpen}
        level={level}
        onResume={handleResume}
        onRestart={handleRestart}
        onSettings={() => setSettingsOpen(true)}
        onMenu={handleMenu}
      />

      <CrashScreen
        open={status === 'crashed' && !settingsOpen}
        reason={crashReason}
        hasCheckpoint={runtime.checkpointIndex >= 0}
        autoRespawnMs={AUTO_RESPAWN_MS}
        onRespawn={handleRespawn}
        onRetry={handleRestart}
        onMenu={handleMenu}
      />

      <WinScreen
        open={status === 'finished'}
        level={level}
        result={result}
        hasNextLevel={nextLevelId !== null}
        onRetry={handleRestart}
        onNext={handleNext}
        onGarage={handleGarage}
        onMenu={handleMenu}
        onLevels={handleLevels}
      />

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* Keyboard cheat sheet. The respawn button that used to sit here is gone
          — it is in the HUD now, next to the camera, on every device. */}
      {!showTouchControls && status === 'playing' ? (
        <div className="pointer-events-none absolute bottom-4 left-4 z-20 safe-area">
          <p className="max-w-[15rem] text-[10px] leading-relaxed text-white/35">
            W/S drive · A/D steer · Space nitro · Shift handbrake · R respawn · C camera · Esc pause
          </p>
        </div>
      ) : null}
    </div>
  );
}
