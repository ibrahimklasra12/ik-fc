import { useEffect, useState } from 'react';
import { MainMenu } from './components/MainMenu';
import { MatchEngine } from './components/MatchEngine';
import { PlayerSelection } from './components/PlayerSelection';
import { SettingsScreen } from './components/SettingsScreen';
import { StadiumSelection } from './components/StadiumSelection';
import { TeamSelection } from './components/TeamSelection';
import { TopBroadcastHeader } from './components/TopBroadcastHeader';
import { DEFAULT_SETTINGS, STITCH_IMAGES } from './data/gameData';
import { GameSettings, MatchSelection, ScreenId, SuperstarId } from './types/game';
import { soundFx } from './utils/soundFx';

const SETTINGS_STORAGE_KEY = 'ik_fc_2026_settings_v2';
const SELECTION_STORAGE_KEY = 'ik_fc_2026_selection_v1';

const DEFAULT_SELECTION: MatchSelection = {
  userClub: 'real_madrid',
  featuredSuperstar: 'ronaldo',
  captainId: 'ronaldo',
  homeKit: 'home',
  awayKit: 'home',
  formation: '4-2-3-1',
  stadiumId: 'bernabeu_night',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('MAIN_MENU');
  const [bgImgErr, setBgImgErr] = useState(false);

  const [settings, setSettings] = useState<GameSettings>(() =>
    loadStored(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS)
  );
  const [selection, setSelection] = useState<MatchSelection>(() =>
    loadStored(SELECTION_STORAGE_KEY, DEFAULT_SELECTION)
  );

  useEffect(() => {
    soundFx.setEnabled(settings.soundEnabled);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(selection));
    } catch {
      // Ignore storage quota issues
    }
  }, [selection]);

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateSelection = (patch: Partial<MatchSelection>) => {
    setSelection((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectSuperstar = (star: SuperstarId) => {
    if (star === 'ronaldo') {
      handleUpdateSelection({
        featuredSuperstar: 'ronaldo',
        userClub: 'real_madrid',
        captainId: 'ronaldo',
        formation: '4-2-3-1',
      });
    } else {
      handleUpdateSelection({
        featuredSuperstar: 'messi',
        userClub: 'fc_barcelona',
        captainId: 'messi',
        formation: '4-3-3',
      });
    }
  };

  const handleToggleSound = () => {
    const next = !settings.soundEnabled;
    soundFx.setEnabled(next);
    handleUpdateSettings({ soundEnabled: next });
    if (next) {
      soundFx.playClick();
    }
  };

  if (screen === 'MATCH') {
    return (
      <MatchEngine
        selection={selection}
        settings={settings}
        onExitToMenu={() => setScreen('MAIN_MENU')}
        onToggleSound={handleToggleSound}
      />
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-dark-surface flex flex-col justify-between">
      {/* Full-Bleed Cinematic Stadium Background + Directional Scrims */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        {!bgImgErr ? (
          <img
            src={STITCH_IMAGES.stadiumNightBg}
            alt="International football stadium at night under floodlights"
            referrerPolicy="no-referrer"
            onError={() => setBgImgErr(true)}
            className="w-full h-full object-cover object-center opacity-55"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-dark-surface-container-lowest via-dark-surface to-dark-surface-container-high" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-dark-surface-container-lowest via-dark-surface/85 to-dark-surface/40" />
        <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-container-lowest via-transparent to-dark-surface-container-lowest/90" />
      </div>

      <TopBroadcastHeader
        currentScreen={screen}
        userClub={selection.userClub}
        settings={settings}
        onNavigate={setScreen}
        onToggleSound={handleToggleSound}
      />

      {screen === 'MAIN_MENU' && (
        <MainMenu
          selection={selection}
          settings={settings}
          onSelectSuperstar={handleSelectSuperstar}
          onNavigate={setScreen}
          onStartMatch={() => setScreen('MATCH')}
        />
      )}

      {screen === 'TEAM_SELECTION' && (
        <TeamSelection
          selection={selection}
          onUpdateSelection={handleUpdateSelection}
          onStartMatch={() => setScreen('MATCH')}
          onBack={() => setScreen('MAIN_MENU')}
        />
      )}

      {screen === 'PLAYER_SELECTION' && (
        <PlayerSelection
          selection={selection}
          onUpdateSelection={handleUpdateSelection}
          onBack={() => setScreen('MAIN_MENU')}
        />
      )}

      {screen === 'STADIUM_SELECTION' && (
        <StadiumSelection
          selection={selection}
          onUpdateSelection={handleUpdateSelection}
          onBack={() => setScreen('MAIN_MENU')}
        />
      )}

      {screen === 'SETTINGS' && (
        <SettingsScreen
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetDefaults={() => setSettings(DEFAULT_SETTINGS)}
          onBack={() => setScreen('MAIN_MENU')}
        />
      )}

      {/* BOTTOM LANDSCAPE CONTROL & RULES STRIP */}
      <footer className="relative z-10 w-full px-4 sm:px-page-margin py-gutter-md border-t border-dark-outline-variant/60 bg-dark-surface-container-lowest/90 flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md sm:gap-gutter-lg">
          <div className="flex items-center gap-gutter-xs text-metallic-silver">
            <span className="material-symbols-outlined text-title-md text-electric-blue" aria-hidden="true">
              gamepad
            </span>
            <span className="font-label text-label-sm uppercase">
              Left Thumb: Virtual Joystick (or WASD)
            </span>
          </div>
          <div className="flex items-center gap-gutter-xs text-metallic-silver">
            <span className="material-symbols-outlined text-title-md text-electric-blue" aria-hidden="true">
              touch_app
            </span>
            <span className="font-label text-label-sm uppercase">
              Right Thumb: Shoot • Pass • Sprint • Skill • Tackle • Switch
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md">
          <div className="flex items-center gap-gutter-xs text-dark-on-surface-variant">
            <span
              className={`material-symbols-outlined text-title-md ${
                settings.varEnabled ? 'text-dark-tertiary' : 'text-dark-outline'
              }`}
              aria-hidden="true"
            >
              gavel
            </span>
            <span className="font-label text-label-sm uppercase">
              VAR Review &amp; Offside {settings.varEnabled ? 'Active' : 'Off'}
            </span>
          </div>
          <div className="flex items-center gap-gutter-xs text-dark-on-surface-variant">
            <span
              className={`material-symbols-outlined text-title-md ${
                settings.slowMoReplayEnabled ? 'text-electric-blue' : 'text-dark-outline'
              }`}
              aria-hidden="true"
            >
              videocam
            </span>
            <span className="font-label text-label-sm uppercase">
              Auto Slow-Mo Goal Replay {settings.slowMoReplayEnabled ? 'Active' : 'Off'}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
