import React from 'react';
import { DEFAULT_SETTINGS } from '../data/gameData';
import {
  CameraDistance,
  ControlsScale,
  DifficultyLevel,
  GameSettings,
  GraphicsQuality,
} from '../types/game';
import { UpdateCheckState } from '../hooks/usePWAInstall';
import { soundFx } from '../utils/soundFx';

interface SettingsScreenProps {
  settings: GameSettings;
  isInstalled?: boolean;
  updateState?: UpdateCheckState;
  updateMessage?: string;
  onCheckUpdates?: () => void;
  onApplyUpdate?: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetDefaults: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  isInstalled,
  updateState,
  updateMessage,
  onCheckUpdates,
  onApplyUpdate,
  onUpdateSettings,
  onResetDefaults,
  onBack,
}) => {
  const difficulties: { id: DifficultyLevel; label: string }[] = [
    { id: 'semi_pro', label: 'Semi-Pro' },
    { id: 'world_class', label: 'World Class' },
    { id: 'legendary', label: 'Legendary' },
  ];

  const durations: (60 | 90 | 150)[] = [60, 90, 150];

  const graphicsOptions: { id: GraphicsQuality; label: string }[] = [
    { id: 'auto', label: 'Auto' },
    { id: 'low', label: 'Low' },
    { id: 'medium', label: 'Med' },
    { id: 'high', label: 'High' },
    { id: 'ultra', label: 'Ultra' },
  ];

  const cameraDistances: { id: CameraDistance; label: string }[] = [
    { id: 'close', label: 'Close' },
    { id: 'standard', label: 'Broadcast' },
    { id: 'wide', label: 'Wide' },
  ];

  const controlScales: { id: ControlsScale; label: string }[] = [
    { id: 'compact', label: 'Compact' },
    { id: 'standard', label: 'Standard' },
    { id: 'large', label: 'Large' },
  ];

  return (
    <main className="relative z-10 flex-1 w-full px-4 sm:px-page-margin py-gutter-lg grid grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-stretch">
      {/* Left: Graphics, Camera & Game Controls */}
      <section className="col-span-12 lg:col-span-6 rounded-lg bg-dark-surface-container/95 border border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-md">
          <div>
            <span className="font-label text-label-sm text-electric-blue uppercase tracking-widest">
              Graphics, Camera &amp; Game Controls
            </span>
            <h2 className="font-headline text-headline-lg text-dark-on-surface uppercase tracking-tight">
              Display &amp; Controls
            </h2>
          </div>

          {/* Graphics Quality Settings */}
          <div className="flex flex-col gap-gutter-sm">
            <label className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
              Graphics Settings (3D Stadium, Grass &amp; Bloom)
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {graphicsOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSettings({ graphicsQuality: opt.id });
                  }}
                  className={`px-2 py-2.5 rounded border font-label text-label-sm uppercase cursor-pointer transition-colors ${
                    settings.graphicsQuality === opt.id
                      ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                      : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* TV Broadcast Camera Distance */}
          <div className="flex flex-col gap-gutter-sm">
            <label className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
              TV Broadcast Camera Distance
            </label>
            <div className="grid grid-cols-3 gap-gutter-sm">
              {cameraDistances.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSettings({ cameraDistance: opt.id });
                  }}
                  className={`px-gutter-sm py-2.5 rounded border font-label text-label-sm uppercase cursor-pointer transition-colors ${
                    settings.cameraDistance === opt.id
                      ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                      : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Player Switching Mode — Locked to Manual Only */}
          <div className="rounded-md bg-dark-surface-container-low border border-electric-blue/60 p-gutter-md flex items-center justify-between gap-3">
            <div>
              <span className="font-label text-label-sm text-electric-blue uppercase tracking-wider">
                Player Switching: Manual Only
              </span>
              <p className="font-body text-xs text-dark-on-surface-variant mt-1">
                Automatic player switching is completely disabled. Control stays locked to your selected player until you tap Change Player or press Q.
              </p>
            </div>
            <span className="px-3 py-1 rounded-sm bg-pitch-green text-dark-on-primary-container font-label text-label-sm uppercase shrink-0">
              Locked
            </span>
          </div>

          {/* Two-Thumb Touch Overlay & Button Scale */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <label className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
                Touch Controls
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'auto', label: 'Auto' },
                  { id: 'always_on', label: 'On' },
                  { id: 'off', label: 'Off' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSettings({ touchControlsMode: opt.id });
                    }}
                    className={`px-2 py-2 rounded border font-label text-xs uppercase cursor-pointer transition-colors ${
                      settings.touchControlsMode === opt.id
                        ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                        : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <label className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
                Touch Button Size
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {controlScales.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSettings({ controlsScale: opt.id });
                    }}
                    className={`px-2 py-2 rounded border font-label text-xs uppercase cursor-pointer transition-colors ${
                      settings.controlsScale === opt.id
                        ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                        : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Keyboard Quick Reference */}
        <div className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-electric-blue uppercase">Keyboard Bindings</span>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            Move: <span className="font-mono text-dark-on-surface">WASD / Arrows</span> · Pass:{' '}
            <span className="font-mono text-dark-on-surface">Space / J</span> · Shoot / Tackle:{' '}
            <span className="font-mono text-dark-on-surface">K / Enter</span> · Sprint:{' '}
            <span className="font-mono text-dark-on-surface">Shift</span> · Skill:{' '}
            <span className="font-mono text-dark-on-surface">E</span> · Switch:{' '}
            <span className="font-mono text-dark-on-surface">Q</span> · Camera:{' '}
            <span className="font-mono text-dark-on-surface">C</span>
          </p>
        </div>
      </section>

      {/* Right: Sound Settings, Match Rules, VAR, Replays */}
      <section className="col-span-12 lg:col-span-6 rounded-lg bg-dark-surface-container/95 border border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-md">
          <div>
            <span className="font-label text-label-sm text-metallic-silver uppercase tracking-widest">
              Sound Settings &amp; Match Rules
            </span>
            <h3 className="font-headline text-headline-md text-dark-on-surface uppercase">
              Audio &amp; Officiating
            </h3>
          </div>

          {/* Master SFX & Background Music Volume Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <div className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
                  Match SFX Volume
                </span>
                <span className="font-mono text-sm text-electric-blue tabular-nums">
                  {settings.soundEnabled ? `${Math.round(settings.masterVolume * 100)}%` : 'MUTED'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.masterVolume * 100)}
                onChange={(e) => {
                  const vol = Number(e.target.value) / 100;
                  onUpdateSettings({ masterVolume: vol, soundEnabled: vol > 0 });
                }}
                aria-label="Master Audio Volume"
                className="w-full accent-[#00A3FF] cursor-pointer"
              />
            </div>

            <div className="rounded-md bg-dark-surface-container-low border border-amber-400/35 p-gutter-md flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="font-label text-label-sm text-amber-300 uppercase tracking-wider">
                    Background Music
                  </span>
                  <span className="font-body text-[10px] text-dark-on-surface-variant">
                    Funk/Phonk intro &amp; menu soundtrack
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextOn = !(settings.musicEnabled ?? true);
                    onUpdateSettings({ musicEnabled: nextOn });
                    soundFx.playClick();
                  }}
                  aria-pressed={settings.musicEnabled ?? true}
                  className={`px-3 py-1 rounded-sm font-label text-xs font-bold uppercase cursor-pointer transition-colors shrink-0 ${
                    (settings.musicEnabled ?? true)
                      ? 'bg-pitch-green text-dark-on-primary-container'
                      : 'bg-dark-surface-container-highest text-dark-on-surface-variant border border-white/15'
                  }`}
                >
                  {(settings.musicEnabled ?? true) ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-label text-metallic-silver uppercase">Music Volume</span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {(settings.musicEnabled ?? true)
                    ? `${Math.round((settings.musicVolume ?? 0.55) * 100)}%`
                    : 'OFF'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((settings.musicVolume ?? 0.55) * 100)}
                onChange={(e) => {
                  const vol = Number(e.target.value) / 100;
                  onUpdateSettings({ musicVolume: vol, musicEnabled: vol > 0 });
                }}
                aria-label="Background Music Volume"
                className="w-full accent-[#FACC15] cursor-pointer"
              />
            </div>
          </div>

          {/* Difficulty */}
          <div className="flex flex-col gap-gutter-sm">
            <label className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
              AI Difficulty
            </label>
            <div className="grid grid-cols-3 gap-gutter-sm">
              {difficulties.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSettings({ difficulty: d.id });
                  }}
                  className={`px-gutter-sm py-gutter-sm rounded border font-label text-label-sm uppercase cursor-pointer transition-colors ${
                    settings.difficulty === d.id
                      ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                      : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Half Duration */}
          <div className="flex flex-col gap-gutter-sm">
            <label className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
              Half Length (Real-Time)
            </label>
            <div className="grid grid-cols-3 gap-gutter-sm">
              {durations.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    soundFx.playClick();
                    onUpdateSettings({ halfDurationSeconds: sec });
                  }}
                  className={`px-gutter-sm py-gutter-sm rounded border font-mono text-mono-sm uppercase cursor-pointer transition-colors ${
                    settings.halfDurationSeconds === sec
                      ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
                      : 'bg-dark-surface-container-low border-dark-outline-variant text-dark-on-surface hover:border-electric-blue'
                  }`}
                >
                  {sec === 60 ? '1 Min' : sec === 90 ? '1.5 Min' : '2.5 Min'}
                </button>
              ))}
            </div>
          </div>

          {/* Toggle Switches */}
          <div className="flex flex-col gap-gutter-sm">
            {[
              {
                key: 'varEnabled' as const,
                title: 'VAR Review & Offside Enforcement',
                desc: 'Freeze-frame offside line check on tight forward passes and goals.',
                icon: 'gavel',
              },
              {
                key: 'slowMoReplayEnabled' as const,
                title: 'Multi-Angle Goal Replay',
                desc: 'Smooth stadium, close-up & goal-line replay angles after goals.',
                icon: 'videocam',
              },
              {
                key: 'replayAnnouncerEnabled' as const,
                title: 'Goal Replay Announcer',
                desc: 'Short excited voice call during goal replays only (never live play).',
                icon: 'campaign',
              },
              {
                key: 'soundEnabled' as const,
                title: 'Match Audio, Music & Crowd FX',
                desc: 'Tournament soundtrack, stadium crowd, ball kicks, whistle & goal horn.',
                icon: 'volume_up',
              },
            ].map((item) => {
              const active = settings[item.key] ?? true;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ [item.key]: !active });
                    soundFx.playClick();
                  }}
                  className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md hover:border-electric-blue cursor-pointer text-left"
                >
                  <div className="flex items-center gap-gutter-md">
                    <span className="material-symbols-outlined text-title-lg text-electric-blue" aria-hidden="true">
                      {item.icon}
                    </span>
                    <div>
                      <div className="font-title text-title-md text-dark-on-surface">{item.title}</div>
                      <div className="font-body text-body-md text-dark-on-surface-variant">{item.desc}</div>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-sm font-label text-label-sm uppercase shrink-0 ${
                      active
                        ? 'bg-pitch-green text-dark-on-primary-container'
                        : 'bg-dark-surface-container-highest text-dark-on-surface-variant'
                    }`}
                  >
                    {active ? 'Active' : 'Off'}
                  </span>
                </button>
              );
            })}
          </div>

          {onCheckUpdates && (
            <div className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex items-center justify-between gap-3">
              <div>
                <div className="font-label text-xs text-electric-blue uppercase tracking-wider">
                  IKFC 2027 App Updates
                </div>
                <div className="font-body text-xs text-dark-on-surface-variant mt-0.5">
                  {updateMessage || (isInstalled ? 'Installed for offline play. Check anytime for new updates.' : 'Checks for newer offline builds without erasing saved data.')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  if (updateState === 'available' && onApplyUpdate) onApplyUpdate();
                  else onCheckUpdates();
                }}
                className="px-3 py-2 rounded bg-electric-blue/15 border border-electric-blue text-electric-blue font-label text-[11px] uppercase whitespace-nowrap cursor-pointer hover:bg-electric-blue/25"
              >
                {updateState === 'available' ? 'Install Update' : updateState === 'checking' ? 'Checking...' : 'Check Updates'}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-gutter-sm pt-2">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onResetDefaults();
            }}
            className="px-gutter-md py-gutter-md rounded bg-dark-surface-container-high border border-dark-outline-variant text-metallic-silver font-label text-label-sm uppercase hover:border-electric-blue cursor-pointer"
          >
            Reset Defaults ({DEFAULT_SETTINGS.halfDurationSeconds}s)
          </button>
          <button
            type="button"
            onClick={() => {
              soundFx.playConfirm();
              onBack();
            }}
            className="flex-1 px-gutter-lg py-gutter-md rounded bg-electric-blue text-dark-on-primary-container font-headline text-title-md uppercase hover:brightness-110 cursor-pointer"
          >
            Save &amp; Return
          </button>
        </div>
      </section>
    </main>
  );
};
