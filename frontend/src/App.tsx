import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Splash } from '@/pages/Splash';
import { MainMenu } from '@/pages/MainMenu';
import { LevelSelect } from '@/pages/LevelSelect';
import { Garage } from '@/pages/Garage';
import { Game } from '@/pages/Game';
import { Profile } from '@/pages/Profile';
import { Shop } from '@/pages/Shop';
import { Auth } from '@/pages/Auth';
import { Terms } from '@/pages/Terms';
import { Privacy } from '@/pages/Privacy';
import { DeleteAccount } from '@/pages/DeleteAccount';
import { ErrorBoundary, WebGLUnsupported, isWebGLAvailable } from '@/components/ui/ErrorBoundary';
import { audioService } from '@/services/audioService';
import { useSettingsStore } from '@/stores/settingsStore';
import { useAuthStore } from '@/stores/authStore';

function AudioBootstrap() {
  const sound = useSettingsStore((s) => s.sound);
  const music = useSettingsStore((s) => s.music);
  const soundVolume = useSettingsStore((s) => s.soundVolume);
  const musicVolume = useSettingsStore((s) => s.musicVolume);

  useEffect(() => {
    audioService.applySettings({ sound, music, soundVolume, musicVolume });
  }, [sound, music, soundVolume, musicVolume]);

  // Browsers only allow audio after a gesture; the splash screen is the gate,
  // but this catches players who deep-link straight into a route.
  useEffect(() => {
    const unlock = () => audioService.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return null;
}

/**
 * Turns a stored token back into a live session, once, on boot.
 *
 * An account is optional here — the game plays and saves fine without one —
 * so this never blocks a route. It just means a returning player sees their
 * account on the profile screen instead of "playing offline".
 */
function AuthBootstrap() {
  const restore = useAuthStore((s) => s.restore);
  useEffect(() => {
    void restore();
  }, [restore]);
  return null;
}

export default function App() {
  if (!isWebGLAvailable()) return <WebGLUnsupported />;

  return (
    <ErrorBoundary>
      {/* HashRouter keeps deep links working when the build is served as
          static files from any path, with no server rewrite rules needed. */}
      <HashRouter>
        <AudioBootstrap />
        <AuthBootstrap />
        <Routes>
          <Route path="/" element={<Splash />} />
          <Route path="/menu" element={<MainMenu />} />
          <Route path="/levels" element={<LevelSelect />} />
          <Route path="/garage" element={<Garage />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/play/:levelId" element={<Game />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/delete-account" element={<DeleteAccount />} />
          <Route path="*" element={<Navigate to="/menu" replace />} />
        </Routes>
      </HashRouter>
    </ErrorBoundary>
  );
}
