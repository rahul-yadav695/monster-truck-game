import { create } from 'zustand';
import type { SettingsData } from '@/types';
import { gameDataService } from '@/services/gameDataService';

interface SettingsState extends SettingsData {
  set: <K extends keyof SettingsData>(key: K, value: SettingsData[K]) => void;
  toggle: (key: 'music' | 'sound' | 'showFps' | 'invertSteering' | 'hapticFeedback') => void;
  reset: () => void;
}

const initial = gameDataService.loadSettings();

function persist(state: SettingsState) {
  gameDataService.saveSettings({
    version: state.version,
    music: state.music,
    sound: state.sound,
    musicVolume: state.musicVolume,
    soundVolume: state.soundVolume,
    graphics: state.graphics,
    controlMode: state.controlMode,
    showFps: state.showFps,
    invertSteering: state.invertSteering,
    hapticFeedback: state.hapticFeedback,
  });
}

export const useSettingsStore = create<SettingsState>()((set, get) => ({
  ...initial,
  set: (key, value) => {
    set({ [key]: value } as Partial<SettingsState>);
    persist(get());
  },
  toggle: (key) => {
    set({ [key]: !get()[key] } as Partial<SettingsState>);
    persist(get());
  },
  reset: () => {
    set({ ...gameDataService.loadSettings() });
    persist(get());
  },
}));

export const readSettings = () => useSettingsStore.getState();
