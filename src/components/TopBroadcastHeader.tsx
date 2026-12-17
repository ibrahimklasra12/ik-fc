import React from 'react';
import { CLUBS } from '../data/gameData';
import { ClubId, GameSettings, ScreenId } from '../types/game';
import { soundFx } from '../utils/soundFx';

interface TopBroadcastHeaderProps {
  currentScreen: ScreenId;
  userClub: ClubId;
  settings: GameSettings;
  onNavigate: (screen: ScreenId) => void;
  onToggleSound: () => void;
}

const SWITCH_MODE_LABELS: Record<GameSettings['switchMode'], string> = {
  manual_auto: 'Manual + Auto',
  manual_only: 'Manual Only',
  auto_assist: 'Auto Assist',
};

export const TopBroadcastHeader: React.FC<TopBroadcastHeaderProps> = ({
  currentScreen,
  userClub,
  settings,
  onNavigate,
  onToggleSound,
}) => {
  const homeClub = userClub === 'real_madrid' ? CLUBS.real_madrid : CLUBS.fc_barcelona;
  const awayClub = userClub === 'real_madrid' ? CLUBS.fc_barcelona : CLUBS.real_madrid;

  return (
    <header className="relative z-20 w-full px-4 sm:px-page-margin pt-gutter-md sm:pt-gutter-lg pb-gutter-md flex flex-wrap items-center justify-between gap-gutter-md border-b border-dark-outline-variant/60 bg-dark-surface-container-lowest/85 backdrop-blur-sm">
      {/* Brand Crest & Franchise Title */}
      <div className="flex items-center gap-gutter-md">
        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onNavigate('MAIN_MENU');
          }}
          aria-label="Return to Main Menu"
          className="w-12 h-12 rounded-md bg-dark-surface-container-high border border-electric-blue/60 flex items-center justify-center shrink-0 hover:border-electric-blue transition-colors focus-visible:outline-2 focus-visible:outline-electric-blue"
        >
          <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
            <polygon points="20,2 36,10 32,30 20,38 8,30 4,10" fill="#080E1D" stroke="#B9C8DE" strokeWidth="2" />
            <polygon points="20,6 31,12 28,27 20,33 12,27 9,12" fill="none" stroke="#00A3FF" strokeWidth="1.5" />
            <path
              d="M15 14 L15 26 M20 14 L20 26 M20 20 L26 14 M20 20 L26 26"
              stroke="#DDE2F8"
              strokeWidth="2.4"
              strokeLinecap="square"
              fill="none"
            />
          </svg>
        </button>

        <div className="flex flex-col">
          <div className="flex items-center gap-gutter-sm flex-wrap">
            <h1 className="font-display text-2xl sm:text-headline-lg text-dark-on-surface uppercase italic tracking-tight">
              IK FC 2026
            </h1>
            <span className="inline-flex items-center shrink-0 px-gutter-sm py-gutter-xs rounded-sm bg-dark-surface-container-highest border border-dark-outline-variant text-metallic-silver font-label uppercase tracking-wider whitespace-nowrap">
              <span className="text-label-sm">2011–12 CLASSIC ERA</span>
            </span>
          </div>
          <p className="font-label text-label-sm text-dark-on-surface-variant uppercase tracking-widest">
            Android Landscape Edition • 1920×1080
          </p>
        </div>
      </div>

      {/* Center Matchup & Control Mode Telemetry */}
      <div className="hidden xl:flex items-center gap-gutter-md bg-dark-surface-container border border-dark-outline-variant rounded-md px-gutter-md py-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-electric-blue" aria-hidden="true" />
          <span className="font-label text-label-lg text-dark-on-surface uppercase whitespace-nowrap">
            {homeClub.name}
          </span>
          <span className="font-label text-label-sm text-electric-blue uppercase">vs</span>
          <span className="font-label text-label-lg text-dark-on-surface uppercase whitespace-nowrap">
            {awayClub.name}
          </span>
        </div>
        <span className="h-4 w-px bg-dark-outline-variant" aria-hidden="true" />
        <div className="flex items-center gap-gutter-xs text-metallic-silver">
          <span className="material-symbols-outlined text-title-md text-electric-blue" aria-hidden="true">
            swap_horiz
          </span>
          <span className="font-label text-label-sm uppercase whitespace-nowrap">
            Switch: {SWITCH_MODE_LABELS[settings.switchMode]}
          </span>
        </div>
      </div>

      {/* Right Utility Actions */}
      <div className="flex items-center gap-gutter-sm">
        {currentScreen !== 'MAIN_MENU' && (
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onNavigate('MAIN_MENU');
            }}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface font-label text-label-sm uppercase hover:border-electric-blue hover:text-electric-blue transition-colors whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Main Menu</span>
          </button>
        )}

        <div className="hidden sm:flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-dark-surface-container border border-dark-outline-variant text-metallic-silver whitespace-nowrap shrink-0">
          <span className="material-symbols-outlined text-title-md text-pitch-green" aria-hidden="true">
            sports_esports
          </span>
          <span className="font-label text-label-sm uppercase">
            {settings.touchControlsMode === 'off' ? 'Keyboard Ready' : 'Two-Thumb Ready'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            onToggleSound();
          }}
          aria-label={settings.soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
          title={settings.soundEnabled ? 'Audio On' : 'Audio Muted'}
          className={`inline-flex items-center justify-center w-11 h-11 rounded bg-dark-surface-container-high border transition-colors duration-120 ease-out active:scale-95 ${
            settings.soundEnabled
              ? 'border-dark-outline-variant text-metallic-silver hover:text-electric-blue hover:border-electric-blue'
              : 'border-card-red/60 text-card-red hover:border-card-red'
          }`}
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            {settings.soundEnabled ? 'volume_up' : 'volume_off'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            onNavigate(currentScreen === 'SETTINGS' ? 'MAIN_MENU' : 'SETTINGS');
          }}
          aria-label="Open Settings"
          title="Controls & Match Rules"
          className={`inline-flex items-center justify-center w-11 h-11 rounded border transition-colors duration-120 ease-out active:scale-95 ${
            currentScreen === 'SETTINGS'
              ? 'bg-electric-blue border-electric-blue text-dark-on-primary-container'
              : 'bg-dark-surface-container-high border-dark-outline-variant text-metallic-silver hover:text-electric-blue hover:border-electric-blue'
          }`}
        >
          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
            settings
          </span>
        </button>
      </div>
    </header>
  );
};
