import React from 'react';
import { DEFAULT_SETTINGS } from '../data/gameData';
import {
  CameraDistance,
  ControlsScale,
  DifficultyLevel,
  GameSettings,
  GraphicsQuality,
} from '../types/game';
import { soundFx } from '../utils/soundFx';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetDefaults: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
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

          {/* Auto Player Control */}
          <div className="flex flex-col gap-gutter-sm">
            <label className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
              Auto Player Control
            </label>
            <div className="grid grid-cols-2 gap-gutter-sm">
              {([
                {
                  enabled: true,
                  label: 'ON (Auto Control)',
                  desc: 'Automatically select the teammate who receives or controls the ball. Manual Q / PLAYER SWITCH always active.',
                },
                {
                  enabled: false,
                  label: 'OFF (Manual Lock)',
                  desc: 'Keep the manually selected player until you press Q or PLAYER SWITCH.',
                },
              ]).map((mode) => {
                const isAutoEnabled =
                  settings.autoPlayerControl ?? settings.switchMode !== 'manual_only';
                const active = isAutoEnabled === mode.enabled;
                return (
                  <button
                    key={String(mode.enabled)}
                    type="button"
                    onClick={() => {
                      soundFx.playClick();
                      onUpdateSettings({
                        autoPlayerControl: mode.enabled,
                        switchMode: mode.enabled ? 'manual_auto' : 'manual_only',
                      });
                    }}
                    className={`rounded-md p-gutter-md border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-dark-surface-container-high border-2 border-electric-blue'
                        : 'bg-dark-surface-container-low border-dark-outline-variant hover:border-electric-blue'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-sm text-dark-on-surface uppercase">{mode.label}</span>
                      {active && (
                        <span className="font-label text-[10px] text-electric-blue uppercase">Active</span>
                      )}
                    </div>
                    <p className="font-body text-xs text-dark-on-surface-variant mt-1">{mode.desc}</p>
                  </button>
                );
              })}
            </div>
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

          {/* Sound Volume Slider */}
          <div className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-gutter-md flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-metallic-silver uppercase tracking-wider">
                Master Audio Volume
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
                title: 'Auto Slow-Mo Goal Replay',
                desc: '0.35x broadcast replay & signature celebration after confirmed goals.',
                icon: 'videocam',
              },
              {
                key: 'soundEnabled' as const,
                title: 'Match Audio & Whistle FX',
                desc: 'Crowd goal horn, ball kicks, referee whistle, and VAR alerts.',
                icon: 'volume_up',
              },
            ].map((item) => {
              const active = settings[item.key];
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
