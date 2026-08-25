import { Gamepad2, Music, Trash2, Volume2 } from 'lucide-react';
import type { ControlMode, GraphicsQuality } from '@/types';
import { useSettingsStore } from '@/stores/settingsStore';
import { usePlayerStore } from '@/stores/playerStore';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { audioService, playClick } from '@/services/audioService';
import { isPersistent } from '@/services/storageService';
import { useState } from 'react';

function Toggle({
  label,
  checked,
  onChange,
  icon,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-left transition-colors hover:bg-black/35"
      onClick={() => {
        playClick();
        onChange(!checked);
      }}
    >
      <span className="flex items-center gap-2.5 text-sm font-semibold text-white/85">
        {icon}
        {label}
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-toxic-500' : 'bg-white/20'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? 'left-[22px]' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  );
}

function Slider({
  label,
  value,
  onChange,
  icon,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-2.5 text-sm font-semibold text-white/85">
          {icon}
          {label}
        </span>
        <span className="font-display text-xs tabular-nums text-white/60">
          {Math.round(value * 100)}%
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-flame-500"
      />
    </div>
  );
}

function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3">
      <div className="mb-2 flex items-center gap-2.5 text-sm font-semibold text-white/85">
        {icon}
        {label}
      </div>
      <div className="flex gap-1.5 rounded-xl bg-black/40 p-1">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => {
              playClick();
              onChange(option.value);
            }}
            className={`flex-1 rounded-lg px-2 py-1.5 font-display text-[11px] uppercase tracking-wide transition-colors ${
              value === option.value
                ? 'bg-gradient-to-b from-flame-400 to-flame-600 text-white'
                : 'text-white/55 hover:text-white/80'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useSettingsStore();
  const resetProgress = usePlayerStore((s) => s.resetProgress);
  const [confirmReset, setConfirmReset] = useState(false);

  const update = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    settings.set(key as never, value as never);
    // Push audio changes through immediately so the user hears the result.
    const next = { ...settings, [key]: value };
    audioService.applySettings({
      sound: next.sound,
      music: next.music,
      soundVolume: next.soundVolume,
      musicVolume: next.musicVolume,
    });
    if (key === 'music' && value === true) audioService.startMusic();
  };

  return (
    <Modal open={open} title="Settings">
      <div className="flex flex-col gap-2.5">
        <Toggle
          label="Sound Effects"
          icon={<Volume2 size={16} className="text-sky2-400" />}
          checked={settings.sound}
          onChange={(v) => update('sound', v)}
        />
        {settings.sound ? (
          <Slider
            label="SFX Volume"
            value={settings.soundVolume}
            onChange={(v) => update('soundVolume', v)}
          />
        ) : null}

        <Toggle
          label="Music"
          icon={<Music size={16} className="text-grape-500" />}
          checked={settings.music}
          onChange={(v) => update('music', v)}
        />
        {settings.music ? (
          <Slider
            label="Music Volume"
            value={settings.musicVolume}
            onChange={(v) => update('musicVolume', v)}
          />
        ) : null}

        <SegmentedControl<GraphicsQuality>
          label="Graphics Quality"
          value={settings.graphics}
          options={[
            { value: 'low', label: 'Low' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High' },
          ]}
          onChange={(v) => settings.set('graphics', v)}
        />

        <SegmentedControl<ControlMode>
          label="Controls"
          icon={<Gamepad2 size={16} className="text-toxic-400" />}
          value={settings.controlMode}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'touch', label: 'Touch' },
            { value: 'keyboard', label: 'Keys' },
          ]}
          onChange={(v) => settings.set('controlMode', v)}
        />

        <Toggle
          label="Invert Steering"
          checked={settings.invertSteering}
          onChange={(v) => settings.set('invertSteering', v)}
        />
        <Toggle
          label="Vibration"
          checked={settings.hapticFeedback}
          onChange={(v) => settings.set('hapticFeedback', v)}
        />
        <Toggle
          label="Show FPS"
          checked={settings.showFps}
          onChange={(v) => settings.set('showFps', v)}
        />

        {!isPersistent ? (
          <p className="rounded-2xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200/85">
            Browser storage is unavailable, so progress will only last for this session.
          </p>
        ) : null}

        <div className="mt-2 border-t border-white/10 pt-3">
          {confirmReset ? (
            <div className="flex flex-col gap-2">
              <p className="text-center text-xs text-white/60">
                Erase all coins, upgrades and level progress?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    resetProgress();
                    setConfirmReset(false);
                  }}
                >
                  Erase
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              fullWidth
              icon={<Trash2 size={14} />}
              onClick={() => setConfirmReset(true)}
            >
              Reset Progress
            </Button>
          )}
        </div>

        <Button variant="primary" size="lg" fullWidth className="mt-2" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}
