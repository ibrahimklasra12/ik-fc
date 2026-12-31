import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { CareerMode } from './components/CareerMode';
import { GameModeSelection } from './components/GameModeSelection';
import { LandscapeGuardOverlay } from './components/LandscapeGuardOverlay';
import { LaunchGate, useAdminSession } from './components/LaunchGate';
import { MainMenu } from './components/MainMenu';
import { MatchEngine } from './components/MatchEngine';
import { PlayerSelection } from './components/PlayerSelection';
import { SettingsScreen } from './components/SettingsScreen';
import { StadiumSelection } from './components/StadiumSelection';
import { TeamSelection } from './components/TeamSelection';
import { TopBroadcastHeader } from './components/TopBroadcastHeader';
import { UpdatesCenter } from './components/UpdatesCenter';
import { verifyAdminCode } from './utils/launchGate';
import {
  CLUBS,
  createNewCareerSeason,
  DEFAULT_SETTINGS,
  recordUserCareerMatch,
  STITCH_IMAGES,
} from './data/gameData';
import { useLandscapeOrientation } from './hooks/useLandscapeOrientation';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  CareerFixture,
  CareerSeasonState,
  ClubId,
  GameSettings,
  MatchCompleteReport,
  MatchSelection,
  ScreenId,
  SuperstarId,
} from './types/game';
import { musicEngine } from './utils/musicEngine';
import { playerTracker } from './utils/playerTracker';
import { soundFx } from './utils/soundFx';

const SETTINGS_STORAGE_KEY = 'ik_fc_2026_settings_v3';
const SELECTION_STORAGE_KEY = 'ik_fc_2026_selection_v2';
const CAREER_STORAGE_KEY = 'ik_fc_2026_career_v1';

const DEFAULT_SELECTION: MatchSelection = {
  userClub: 'real_madrid',
  opponentClub: 'fc_barcelona',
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

function IKFCGameApp() {
  const [screen, setScreen] = useState<ScreenId>('MAIN_MENU');
  const [bgImgErr, setBgImgErr] = useState(false);

  const isOnline = useOnlineStatus();
  const { isAdminLoggedIn, canUseAdmin, logoutAdmin, markAdminLoggedIn } = useAdminSession();
  const { needsRotatePrompt, tryLockLandscape } = useLandscapeOrientation();
  const {
    canPromptInstall,
    isInstalled,
    isIOS,
    offlineState,
    downloadProgress,
    completedFiles,
    totalFiles,
    downloadedBytes,
    currentFileLabel,
    storageInsufficient,
    storageInfo,
    estimatedPackBytes,
    promptInstall,
    downloadOfflineGame,
    updateState,
    updateProgress,
    updateMessage,
    checkForUpdates,
    applyUpdate,
    dismissUpdateNotice,
  } = usePWAInstall();

  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<'overview' | 'assistant'>('overview');
  const [adminAuthOpen, setAdminAuthOpen] = useState(false);
  const [adminAuthPwd, setAdminAuthPwd] = useState('');
  const [adminAuthErr, setAdminAuthErr] = useState<string | null>(null);
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);
  const [openAssistantAfterAuth, setOpenAssistantAfterAuth] = useState(false);
  const [showPostLaunchNotice, setShowPostLaunchNotice] = useState(false);

  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadStored(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS);
    return {
      ...loaded,
      musicEnabled: loaded.musicEnabled ?? true,
      // Manual player switching enforced as default behavior
      switchMode: 'manual_only',
      autoPlayerControl: false,
    };
  });
  const [selection, setSelection] = useState<MatchSelection>(() => {
    const loaded = loadStored(SELECTION_STORAGE_KEY, DEFAULT_SELECTION);
    if (!CLUBS[loaded.userClub]) loaded.userClub = 'real_madrid';
    if (!loaded.opponentClub || !CLUBS[loaded.opponentClub] || loaded.opponentClub === loaded.userClub) {
      loaded.opponentClub = loaded.userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid';
    }
    return loaded;
  });
  const [career, setCareer] = useState<CareerSeasonState | null>(() => {
    try {
      const raw = localStorage.getItem(CAREER_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CareerSeasonState) : null;
    } catch {
      return null;
    }
  });

  // Unlock background music safely on first user gesture & start global player tracker
  useEffect(() => {
    playerTracker.init();
    const unlock = () => musicEngine.unlockFromGesture();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      playerTracker.dispose();
    };
  }, []);

  // Sync current screen/club/superstar to player tracker
  useEffect(() => {
    playerTracker.setContext({
      screen,
      clubId: selection.userClub,
      superstar: selection.featuredSuperstar,
    });
  }, [screen, selection.userClub, selection.featuredSuperstar]);

  // Sync audio & music engine volumes + settings persistence
  useEffect(() => {
    soundFx.setEnabled(settings.soundEnabled);
    soundFx.setVolume(settings.masterVolume ?? 0.85);
    soundFx.setReplayAnnouncerEnabled(settings.replayAnnouncerEnabled ?? true);
    const musicOn = (settings.musicEnabled ?? true) && settings.soundEnabled;
    musicEngine.setEnabled(musicOn);
    musicEngine.setVolume(settings.musicVolume ?? 0.55);
    if (!musicOn) {
      musicEngine.stop();
    }
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  // Distinct energetic tournament tracks per menu screen (only when musicEnabled is ON)
  useEffect(() => {
    if (screen === 'MATCH') {
      return;
    }
    const musicOn = (settings.musicEnabled ?? true) && settings.soundEnabled;
    if (!musicOn) {
      musicEngine.stop();
      return;
    }
    if (screen === 'TEAM_SELECTION' || screen === 'PLAYER_SELECTION' || screen === 'STADIUM_SELECTION') {
      musicEngine.playTrack('team_select');
    } else {
      musicEngine.playTrack('menu');
    }
  }, [screen, settings.musicEnabled, settings.soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(selection));
    } catch {
      // Ignore storage quota issues
    }
  }, [selection]);

  useEffect(() => {
    try {
      if (career) {
        localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(career));
      } else {
        localStorage.removeItem(CAREER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota issues
    }
  }, [career]);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateSelection = useCallback((patch: Partial<MatchSelection>) => {
    setSelection((prev) => {
      const next = { ...prev, ...patch };
      if (!next.opponentClub || next.opponentClub === next.userClub) {
        next.opponentClub = next.userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid';
      }
      return next;
    });
  }, []);

  const handleSelectClub = (clubId: ClubId) => {
    const clubCfg = CLUBS[clubId] ?? CLUBS.real_madrid;
    const star: SuperstarId = clubId === 'fc_barcelona' ? 'messi' : 'ronaldo';
    const nextOpp: ClubId =
      selection.opponentClub && selection.opponentClub !== clubId
        ? selection.opponentClub
        : clubId === 'real_madrid'
        ? 'fc_barcelona'
        : 'real_madrid';
    handleUpdateSelection({
      userClub: clubId,
      opponentClub: nextOpp,
      featuredSuperstar: star,
      captainId: clubId === 'real_madrid' ? 'ronaldo' : clubId === 'fc_barcelona' ? 'messi' : clubCfg.captainId,
      formation: clubCfg.defaultFormation,
      userLineupIds: undefined,
    });
  };

  const handleSelectSuperstar = (star: SuperstarId) => {
    if (star === 'ronaldo') {
      handleUpdateSelection({
        featuredSuperstar: 'ronaldo',
        userClub: 'real_madrid',
        opponentClub: 'fc_barcelona',
        captainId: 'ronaldo',
        formation: '4-2-3-1',
        userLineupIds: undefined,
      });
    } else {
      handleUpdateSelection({
        featuredSuperstar: 'messi',
        userClub: 'fc_barcelona',
        opponentClub: 'real_madrid',
        captainId: 'messi',
        formation: '4-3-3',
        userLineupIds: undefined,
      });
    }
  };

  const settingsSoundRef = useRef({ soundEnabled: settings.soundEnabled, musicEnabled: settings.musicEnabled ?? true });
  settingsSoundRef.current = { soundEnabled: settings.soundEnabled, musicEnabled: settings.musicEnabled ?? true };

  const handleToggleSound = useCallback(() => {
    const next = !settingsSoundRef.current.soundEnabled;
    soundFx.setEnabled(next);
    musicEngine.setEnabled(next && settingsSoundRef.current.musicEnabled);
    setSettings((prev) => ({ ...prev, soundEnabled: next }));
    if (next) {
      soundFx.playClick();
    }
  }, []);

  const handleStartMatch = () => {
    handleUpdateSelection({
      activeCareerFixtureId: undefined,
      activeCareerOpponentName: undefined,
      activeCareerOpponentShort: undefined,
    });
    void tryLockLandscape(true);
    setScreen('MATCH');
  };

  const handleStartCareer = (clubId: ClubId) => {
    setCareer(createNewCareerSeason(clubId, 1, []));
  };

  const handleStartNextSeason = () => {
    setCareer((prev) =>
      prev ? createNewCareerSeason(prev.userClub, prev.seasonNumber + 1, prev.trophies) : null
    );
  };

  const handleResetCareer = () => {
    setCareer(null);
  };

  const handlePlayCareerFixture = (fixture: CareerFixture) => {
    if (!career) return;
    const userClub = career.userClub;
    const isUserHome = fixture.homeClubKey === userClub;
    const oppName = isUserHome ? fixture.awayName : fixture.homeName;
    const oppShort = isUserHome ? fixture.awayShortCode : fixture.homeShortCode;
    const oppClubKey = (isUserHome ? fixture.awayClubKey : fixture.homeClubKey) as ClubId;
    const star: SuperstarId = userClub === 'fc_barcelona' ? 'messi' : 'ronaldo';
    handleUpdateSelection({
      userClub,
      opponentClub: CLUBS[oppClubKey] ? oppClubKey : userClub === 'real_madrid' ? 'fc_barcelona' : 'real_madrid',
      featuredSuperstar: star,
      captainId: userClub === 'real_madrid' ? 'ronaldo' : userClub === 'fc_barcelona' ? 'messi' : CLUBS[userClub].captainId,
      formation: CLUBS[userClub].defaultFormation,
      stadiumId: fixture.stadiumId,
      gameMode: 'classic_match',
      userLineupIds: undefined,
      activeCareerFixtureId: fixture.id,
      activeCareerOpponentName: oppName,
      activeCareerOpponentShort: oppShort,
    });
    void tryLockLandscape(true);
    setScreen('MATCH');
  };

  const activeCareerFixtureIdRef = useRef(selection.activeCareerFixtureId);
  activeCareerFixtureIdRef.current = selection.activeCareerFixtureId;

  const handleMatchComplete = useCallback((report: MatchCompleteReport) => {
    const fixtureId = activeCareerFixtureIdRef.current;
    if (!fixtureId) return;
    setCareer((prev) => (prev ? recordUserCareerMatch(prev, fixtureId, report) : prev));
  }, []);

  const handleExitFromMatch = useCallback(() => {
    const wasCareer = Boolean(activeCareerFixtureIdRef.current);
    handleUpdateSelection({
      activeCareerFixtureId: undefined,
      activeCareerOpponentName: undefined,
      activeCareerOpponentShort: undefined,
    });
    setScreen(wasCareer ? 'CAREER' : 'GAME_MODES');
  }, [handleUpdateSelection]);

  const handleOpenAdminAssistant = useCallback(() => {
    if (canUseAdmin && isAdminLoggedIn) {
      setAdminInitialTab('assistant');
      setAdminPanelOpen(true);
      return;
    }
    if (canUseAdmin) {
      setOpenAssistantAfterAuth(true);
      setAdminAuthErr(null);
      setAdminAuthOpen(true);
      return;
    }
    setShowPostLaunchNotice(true);
  }, [canUseAdmin, isAdminLoggedIn]);

  const handleOpenAdminAuth = useCallback(() => {
    if (!canUseAdmin) return;
    setOpenAssistantAfterAuth(false);
    setAdminAuthErr(null);
    setAdminAuthOpen(true);
  }, [canUseAdmin]);

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthPwd.trim() || adminAuthBusy) return;
    setAdminAuthBusy(true);
    setAdminAuthErr(null);
    const res = await verifyAdminCode(adminAuthPwd.trim());
    setAdminAuthBusy(false);
    if (!res.ok) {
      setAdminAuthErr(res.error || 'Invalid administrator password.');
      return;
    }
    setAdminAuthPwd('');
    setAdminAuthOpen(false);
    markAdminLoggedIn();
    if (openAssistantAfterAuth) {
      setOpenAssistantAfterAuth(false);
      setAdminInitialTab('assistant');
      setAdminPanelOpen(true);
    }
  };

  if (screen === 'MATCH') {
    return (
      <>
        <MatchEngine
          selection={selection}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onUpdateSelection={handleUpdateSelection}
          onMatchComplete={handleMatchComplete}
          onExitToMenu={handleExitFromMatch}
          onToggleSound={handleToggleSound}
        />
        <LandscapeGuardOverlay
          visible={needsRotatePrompt}
          onRetryLock={() => tryLockLandscape(true)}
        />
      </>
    );
  }

  return (
    <div className="relative min-h-[100dvh] w-full max-w-full overflow-x-clip bg-dark-surface flex flex-col justify-between pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* Animated Football Stadium Backdrop + Broadcast Lighting Atmosphere */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {!bgImgErr ? (
          <img
            src={STITCH_IMAGES.stadiumNightBg}
            alt="International football stadium at night under floodlights"
            onError={() => setBgImgErr(true)}
            className="w-full h-full object-cover object-center opacity-55 scale-[1.03]"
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
        opponentClub={selection.opponentClub}
        settings={settings}
        isOnline={isOnline}
        offlineState={offlineState}
        isInstalled={isInstalled}
        updateState={updateState}
        updateProgress={updateProgress}
        updateMessage={updateMessage}
        onCheckUpdates={checkForUpdates}
        onApplyUpdate={applyUpdate}
        onDismissUpdate={dismissUpdateNotice}
        onNavigate={setScreen}
        onToggleSound={handleToggleSound}
        showAdminLogout={canUseAdmin && isAdminLoggedIn}
        onAdminLogout={logoutAdmin}
        onOpenAdminPanel={() => {
          setAdminInitialTab('overview');
          setAdminPanelOpen(true);
        }}
      />

      {screen === 'MAIN_MENU' && (
        <MainMenu
          selection={selection}
          isOnline={isOnline}
          canPromptInstall={canPromptInstall}
          isInstalled={isInstalled}
          isIOS={isIOS}
          offlineState={offlineState}
          updateState={updateState}
          canUseAdmin={canUseAdmin}
          isAdminLoggedIn={isAdminLoggedIn}
          onPromptInstall={promptInstall}
          onSelectSuperstar={handleSelectSuperstar}
          onNavigate={setScreen}
          onOpenAdminAssistant={handleOpenAdminAssistant}
          onOpenAdminAuth={handleOpenAdminAuth}
          onAdminLogout={logoutAdmin}
        />
      )}

      {screen === 'GAME_MODES' && (
        <GameModeSelection
          selection={selection}
          career={career}
          onUpdateSelection={handleUpdateSelection}
          onNavigate={setScreen}
          onStartMatch={handleStartMatch}
          onBack={() => setScreen('MAIN_MENU')}
        />
      )}

      {screen === 'UPDATES' && (
        <UpdatesCenter
          isOnline={isOnline}
          isInstalled={isInstalled}
          updateState={updateState}
          updateProgress={updateProgress}
          updateMessage={updateMessage}
          offlineState={offlineState}
          downloadProgress={downloadProgress}
          completedFiles={completedFiles}
          totalFiles={totalFiles}
          downloadedBytes={downloadedBytes}
          currentFileLabel={currentFileLabel}
          storageInsufficient={storageInsufficient}
          storageInfo={storageInfo}
          estimatedPackBytes={estimatedPackBytes}
          onCheckUpdates={checkForUpdates}
          onApplyUpdate={applyUpdate}
          onDownloadOfflineGame={downloadOfflineGame}
          onBack={() => setScreen('MAIN_MENU')}
        />
      )}

      {screen === 'CAREER' && (
        <CareerMode
          career={career}
          onStartCareer={handleStartCareer}
          onStartNextSeason={handleStartNextSeason}
          onResetCareer={handleResetCareer}
          onPlayFixture={handlePlayCareerFixture}
          onBack={() => setScreen('MAIN_MENU')}
        />
      )}

      {screen === 'TEAM_SELECTION' && (
        <TeamSelection
          selection={selection}
          onUpdateSelection={handleUpdateSelection}
          onStartMatch={handleStartMatch}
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
          isInstalled={isInstalled}
          updateState={updateState}
          updateMessage={updateMessage}
          onCheckUpdates={checkForUpdates}
          onApplyUpdate={applyUpdate}
          onUpdateSettings={handleUpdateSettings}
          onResetDefaults={() => setSettings(DEFAULT_SETTINGS)}
          onBack={() => setScreen('MAIN_MENU')}
        />
      )}

      {/* BOTTOM LANDSCAPE CONTROL & RULES STRIP */}
      <footer className="hidden md:flex relative z-10 w-full px-4 sm:px-page-margin py-gutter-md border-t border-dark-outline-variant/60 bg-dark-surface-container-lowest/90 flex-wrap items-center justify-between gap-gutter-md">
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

      <LandscapeGuardOverlay
        visible={needsRotatePrompt}
        onRetryLock={() => tryLockLandscape(true)}
      />

      {canUseAdmin && isAdminLoggedIn && (
        <AdminDashboardModal
          isOpen={adminPanelOpen}
          initialTab={adminInitialTab}
          onClose={() => setAdminPanelOpen(false)}
        />
      )}

      {canUseAdmin && !isAdminLoggedIn && adminAuthOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Admin Login"
          onClick={() => setAdminAuthOpen(false)}
        >
          <form
            onSubmit={handleAdminAuthSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-[#FBBF24]/50 bg-[#0A101E] p-6 shadow-2xl flex flex-col gap-4"
          >
            <div>
              <h3 className="font-display text-2xl font-black italic uppercase text-white">
                Admin Login
              </h3>
              <p className="mt-1 font-body text-xs text-[#94A3B8]">
                {openAssistantAfterAuth
                  ? 'Sign in to access the IK FC 27 Admin Assistant and live tracker.'
                  : 'Owner login available until 31 December 2026 (PKT).'}
              </p>
            </div>
            <input
              type="password"
              value={adminAuthPwd}
              onChange={(e) => setAdminAuthPwd(e.target.value)}
              placeholder="Enter admin password"
              autoFocus
              className="w-full min-h-[44px] rounded-lg border border-white/20 bg-[#050811] px-3.5 py-2.5 text-sm text-white focus:border-[#FBBF24] focus:outline-none"
            />
            {adminAuthErr && (
              <p className="text-xs text-rose-400">{adminAuthErr}</p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdminAuthOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-white/15 text-[#CBD5E1] hover:text-white font-label text-xs uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adminAuthBusy || !adminAuthPwd.trim()}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-[#FBBF24] disabled:opacity-50 text-[#050811] font-display text-xs font-black italic uppercase cursor-pointer"
              >
                {adminAuthBusy ? 'Checking...' : 'Sign In'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showPostLaunchNotice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Admin Assistant Notice"
          onClick={() => setShowPostLaunchNotice(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-white/20 bg-[#0A101E] p-6 shadow-2xl flex flex-col gap-4"
          >
            <h3 className="font-display text-xl font-black italic uppercase text-white">
              Admin Tools Closed
            </h3>
            <p className="font-body text-sm text-[#CBD5E1]">
              Starting 1 January 2027 (PKT), the Admin Login and Assistant panel are disabled for normal players. Full offline and online football gameplay remains available anytime.
            </p>
            <button
              type="button"
              onClick={() => setShowPostLaunchNotice(false)}
              className="self-end min-h-[44px] px-5 py-2 rounded-lg bg-[#FBBF24] text-[#050811] font-display text-xs font-black italic uppercase cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <LaunchGate>
      <IKFCGameApp />
    </LaunchGate>
  );
}
