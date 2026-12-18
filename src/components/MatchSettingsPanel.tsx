import React, { useState } from 'react';
import { WEATHER_PRESETS } from '../data/gameData';
import { CameraDistance, GameSettings, GraphicsQuality, PlayerProfile, WeatherMode } from '../types/game';
import { soundFx } from '../utils/soundFx';

export type MatchCameraMode =
  | 'TV_BROADCAST'
  | 'TELE_WIDE'
  | 'TACTICAL_OVERHEAD'
  | 'SIDELINE_LOW'
  | 'CLOSE_UP'
  | 'GOAL_AREA'
  | 'BEHIND_PLAYER';

interface MatchSettingsPanelProps {
  open: boolean;
  isPaused: boolean;
  settings: GameSettings;
  cameraMode: MatchCameraMode;
  weatherOverride: 'auto' | WeatherMode;
  benchPlayers: PlayerProfile[];
  hasReplayAvailable?: boolean;
  onClose: () => void;
  onPauseMatch: () => void;
  onResumeMatch: () => void;
  onWatchInstantReplay?: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onChangeCameraMode: (mode: MatchCameraMode) => void;
  onChangeWeather: (weather: 'auto' | WeatherMode) => void;
  onMakeSubstitution: (benchProfileId: string) => void;
  onToggleSound: () => void;
  onExitToMenu: () => void;
}

const GRAPHICS_OPTIONS: { id: GraphicsQuality; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Med' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];

const CAMERA_ANGLES: { id: MatchCameraMode; label: string }[] = [
  { id: 'TV_BROADCAST', label: 'Wide Broadcast' },
  { id: 'SIDELINE_LOW', label: 'Sideline' },
  { id: 'TACTICAL_OVERHEAD', label: 'Overhead' },
  { id: 'CLOSE_UP', label: 'Close-Up' },
  { id: 'GOAL_AREA', label: 'Goal-Area' },
  { id: 'BEHIND_PLAYER', label: 'Pro Behind' },
];

const CAMERA_DISTANCES: { id: CameraDistance; label: string }[] = [
  { id: 'close', label: 'Close' },
  { id: 'standard', label: 'Standard' },
  { id: 'wide', label: 'Wide' },
];

export const MatchSettingsPanel: React.FC<MatchSettingsPanelProps> = ({
  open,
  isPaused,
  settings,
  cameraMode,
  weatherOverride,
  benchPlayers,
  hasReplayAvailable = false,
  onClose,
  onPauseMatch,
  onResumeMatch,
  onWatchInstantReplay,
  onUpdateSettings,
  onChangeCameraMode,
  onChangeWeather,
  onMakeSubstitution,
  onToggleSound,
  onExitToMenu,
}) => {
  const [tab, setTab] = useState<'match' | 'tactics'>('match');
  const volumePct = Math.round((settings.soundEnabled ? settings.masterVolume ?? 0.85 : 0) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match Settings"
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget && open) {
          onClose();
        }
      }}
      className={`fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 transition-all duration-200 ease-out ${
        open ? 'opacity-100 pointer-events-auto bg-black/72' : 'opacity-0 pointer-events-none bg-black/0'
      }`}
    >
      <div
        className={`w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-xl bg-[#0D1322] border border-white/15 shadow-2xl p-4 sm:p-5 flex flex-col gap-3.5 text-dark-on-surface transition-all duration-200 ease-out ${
          open ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-electric-blue text-xl" aria-hidden="true">
              tune
            </span>
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Match Settings
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-md bg-white/6 p-0.5 border border-white/10">
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setTab('match');
                }}
                className={`px-2 py-1 rounded text-[11px] font-label uppercase cursor-pointer ${
                  tab === 'match' ? 'bg-electric-blue text-[#002843]' : 'text-metallic-silver'
                }`}
              >
                AV / Cam
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setTab('tactics');
                }}
                className={`px-2 py-1 rounded text-[11px] font-label uppercase cursor-pointer ${
                  tab === 'tactics' ? 'bg-electric-blue text-[#002843]' : 'text-metallic-silver'
                }`}
              >
                Subs / Controls
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/16 border border-white/12 text-metallic-silver hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>

        {tab === 'match' ? (
          <>
            {/* Volume Controls */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-xs font-semibold text-metallic-silver">
                  Audio Volume
                </span>
                <span className="font-mono text-xs text-white tabular-nums">{volumePct}%</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={settings.soundEnabled ? 'Mute Sound' : 'Unmute Sound'}
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    settings.soundEnabled
                      ? 'bg-electric-blue/20 border-electric-blue/60 text-electric-blue'
                      : 'bg-white/5 border-white/12 text-metallic-silver'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    {settings.soundEnabled ? 'volume_up' : 'volume_off'}
                  </span>
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={volumePct}
                  aria-label="Master Volume"
                  onChange={(e) => {
                    const nextVol = Number(e.target.value) / 100;
                    soundFx.setVolume(nextVol);
                    if (nextVol > 0 && !settings.soundEnabled) {
                      soundFx.setEnabled(true);
                      onUpdateSettings({ soundEnabled: true, masterVolume: nextVol });
                    } else if (nextVol === 0 && settings.soundEnabled) {
                      soundFx.setEnabled(false);
                      onUpdateSettings({ soundEnabled: false, masterVolume: 0 });
                    } else {
                      onUpdateSettings({ masterVolume: nextVol });
                    }
                  }}
                  className="w-full h-2 rounded-lg appearance-none bg-white/12 accent-electric-blue cursor-pointer"
                />
              </div>
            </div>

            {/* Graphics Settings */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-metallic-silver">
                Graphics Quality
              </span>
              <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-white/6 border border-white/10">
                {GRAPHICS_OPTIONS.map((opt) => {
                  const active = settings.graphicsQuality === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        onUpdateSettings({ graphicsQuality: opt.id });
                      }}
                      className={`py-1.5 px-1 rounded-md font-label text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-electric-blue text-[#002843] shadow-sm'
                          : 'text-metallic-silver hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Camera Settings */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-metallic-silver">
                Camera Angle &amp; Distance
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-white/6 border border-white/10">
                {CAMERA_ANGLES.map((cam) => {
                  const active = cameraMode === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        onChangeCameraMode(cam.id);
                      }}
                      className={`py-1.5 px-1.5 rounded-md font-label text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-electric-blue text-[#002843] shadow-sm'
                          : 'text-metallic-silver hover:text-white'
                      }`}
                    >
                      {cam.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-white/6 border border-white/10">
                {CAMERA_DISTANCES.map((dist) => {
                  const active = settings.cameraDistance === dist.id;
                  return (
                    <button
                      key={dist.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        onUpdateSettings({ cameraDistance: dist.id });
                      }}
                      className={`py-1.5 px-2 rounded-md font-label text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active ? 'bg-white/20 text-white' : 'text-metallic-silver hover:text-white'
                      }`}
                    >
                      {dist.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weather Selector */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-metallic-silver">
                Stadium Weather
              </span>
              <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-white/6 border border-white/10">
                {WEATHER_PRESETS.map((w) => {
                  const active = weatherOverride === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        onChangeWeather(w.id);
                      }}
                      className={`py-1.5 px-1 rounded-md font-label text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active ? 'bg-electric-blue text-[#002843]' : 'text-metallic-silver hover:text-white'
                      }`}
                    >
                      {w.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Quick Substitutions */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-metallic-silver">
                Quick Bench Substitutions
              </span>
              {benchPlayers.length === 0 ? (
                <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs text-metallic-silver">
                  All impact substitutes have entered the pitch.
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {benchPlayers.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        soundFx.playConfirm();
                        onMakeSubstitution(sub.id);
                      }}
                      className="rounded-lg bg-white/6 hover:bg-electric-blue/15 border border-white/10 hover:border-electric-blue px-3 py-2 flex items-center justify-between text-left transition-colors cursor-pointer"
                    >
                      <div>
                        <span className="font-mono text-xs text-electric-blue mr-2">#{sub.number}</span>
                        <span className="font-title text-xs text-white uppercase">{sub.name}</span>
                        <span className="font-label text-[11px] text-metallic-silver ml-2">
                          {sub.position} • {sub.ovr} OVR
                        </span>
                      </div>
                      <span className="font-label text-[11px] text-emerald-400 uppercase font-bold">
                        Sub On
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Auto Player Control Mode */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-xs font-semibold text-metallic-silver">
                  Auto Player Control
                </span>
                <span className="font-label text-[10px] text-metallic-silver">
                  {settings.autoPlayerControl ?? settings.switchMode !== 'manual_only'
                    ? 'Auto-select ball receiver'
                    : 'Manual PLAYER SWITCH only'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-white/6 border border-white/10">
                {[
                  { enabled: true, label: 'ON' },
                  { enabled: false, label: 'OFF' },
                ].map((opt) => {
                  const isAutoEnabled =
                    settings.autoPlayerControl ?? settings.switchMode !== 'manual_only';
                  const active = isAutoEnabled === opt.enabled;
                  return (
                    <button
                      key={String(opt.enabled)}
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        onUpdateSettings({
                          autoPlayerControl: opt.enabled,
                          switchMode: opt.enabled ? 'manual_auto' : 'manual_only',
                        });
                      }}
                      className={`py-1.5 px-2 rounded-md font-label text-xs font-semibold transition-colors cursor-pointer ${
                        active ? 'bg-electric-blue text-[#002843]' : 'text-metallic-silver hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Signature Moves & Controls Guide */}
            <div className="rounded-lg bg-white/5 border border-white/10 p-3 flex flex-col gap-1.5 text-xs">
              <span className="font-label text-electric-blue uppercase font-bold">
                Signature Controls &amp; Moves
              </span>
              <p className="text-metallic-silver">
                <strong className="text-white">Bicycle / Scissor Kick:</strong> Shoot on airborne cross or Skill (E) + Shoot in box.
              </p>
              <p className="text-metallic-silver">
                <strong className="text-white">Stepover / Body Feint / Nutmeg:</strong> Tap Skill (E) dribbling near defenders.
              </p>
              <p className="text-metallic-silver">
                <strong className="text-white">Knuckleball / Curler:</strong> Hold Shoot 70%+ for Knuckleball or medium for Curler.
              </p>
            </div>
          </div>
        )}

        {/* Match Actions: Pause, Resume, Instant Replay, Return to Main Menu */}
        <div className="flex flex-col gap-2 pt-1 border-t border-white/10">
          {hasReplayAvailable && onWatchInstantReplay && (
            <button
              type="button"
              onClick={() => {
                soundFx.playConfirm();
                onWatchInstantReplay();
              }}
              className="w-full py-2 px-3 rounded-lg bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/60 text-amber-200 font-label text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                replay
              </span>
              <span>Watch Instant Replay</span>
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onPauseMatch}
              className={`py-2 px-3 rounded-lg border font-label text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                isPaused
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                  : 'bg-white/8 border-white/12 text-white hover:bg-white/14'
              }`}
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                pause
              </span>
              <span>Pause Match</span>
            </button>

            <button
              type="button"
              onClick={onResumeMatch}
              className="py-2 px-3 rounded-lg bg-electric-blue text-[#002843] font-label text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                play_arrow
              </span>
              <span>Resume Match</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onExitToMenu();
            }}
            className="w-full py-2 px-4 rounded-lg bg-white/6 hover:bg-red-500/15 border border-white/12 hover:border-red-400/60 text-metallic-silver hover:text-red-300 font-label text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              exit_to_app
            </span>
            <span>Return to Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
