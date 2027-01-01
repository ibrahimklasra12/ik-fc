export type ScreenId =
  | 'MAIN_MENU'
  | 'START_HUB'
  | 'GAME_MODES'
  | 'UPDATES'
  | 'TEAM_SELECTION'
  | 'PLAYER_SELECTION'
  | 'STADIUM_SELECTION'
  | 'CAREER'
  | 'SETTINGS'
  | 'MATCH';

export type ClubId =
  | 'real_madrid'
  | 'fc_barcelona'
  | 'man_city'
  | 'bayern_munich'
  | 'liverpool'
  | 'psg'
  | 'arsenal'
  | 'inter_milan';
export type KitPattern =
  | 'solid_sash'
  | 'vertical_stripes'
  | 'center_stripe'
  | 'contrast_sleeves'
  | 'diagonal_band'
  | 'classic_clean';
export type SuperstarId = 'ronaldo' | 'messi';
export type SwitchMode = 'manual_auto' | 'manual_only' | 'auto_assist';
export type DifficultyLevel = 'semi_pro' | 'world_class' | 'legendary';
export type FormationId = '4-2-3-1' | '4-3-3' | '4-4-2';
export type KitVariant = 'home' | 'away';
export type StadiumId = 'bernabeu_night' | 'camp_nou_evening' | 'mestalla_rain';
export type WeatherMode = 'clear_day' | 'cloudy_day' | 'clear_night' | 'crisp_evening' | 'rain_night';
export type GameModeId = 'classic_match' | 'ronaldo_superstar' | 'free_kick_challenge';
export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type CameraDistance = 'close' | 'standard' | 'wide';
export type ControlsScale = 'compact' | 'standard' | 'large';

export interface PlayerProfile {
  id: string;
  name: string;
  shortName: string;
  clubId: ClubId;
  number: number;
  position: string;
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  nationality: string;
  ovr: number;
  stats: {
    pac: number;
    sho: number;
    dri: number;
    pas: number;
    def: number;
    phy: number;
  };
  signatureCelebration: string;
  preferredFoot: 'Right' | 'Left' | 'Both';
  heroImage?: string;
}

export interface ClubConfig {
  id: ClubId;
  name: string;
  shortCode: string;
  eraLabel: string;
  manager: string;
  captainId: string;
  kitPattern: KitPattern;
  ratings: {
    att: number;
    mid: number;
    def: number;
  };
  colors: {
    homePrimary: string;
    homeSecondary: string;
    homeShorts: string;
    homeSocks: string;
    homeAccent: string;
    homeText: string;
    awayPrimary: string;
    awaySecondary: string;
    awayShorts: string;
    awaySocks: string;
    awayAccent: string;
    awayText: string;
    gkPrimary: string;
    gkAccent: string;
    coachColor: string;
    subBibColor: string;
  };
  defaultFormation: FormationId;
}

export interface StadiumProfile {
  id: StadiumId;
  name: string;
  city: string;
  capacity: string;
  conditionLabel: string;
  weather: WeatherMode;
  turfPrimary: string;
  turfStripe: string;
  ballFriction: number;
  atmosphereNote: string;
  ambientGlow: string;
}

export interface GameSettings {
  switchMode: SwitchMode;
  autoPlayerControl: boolean;
  halfDurationSeconds: 60 | 90 | 150;
  difficulty: DifficultyLevel;
  varEnabled: boolean;
  slowMoReplayEnabled: boolean;
  soundEnabled: boolean;
  masterVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  replayAnnouncerEnabled: boolean;
  touchControlsMode: 'auto' | 'always_on' | 'off';
  controlsScale: ControlsScale;
  graphicsQuality: GraphicsQuality;
  cameraDistance: CameraDistance;
}

export interface MatchSelection {
  userClub: ClubId;
  opponentClub?: ClubId;
  featuredSuperstar: SuperstarId;
  captainId: string;
  homeKit: KitVariant;
  awayKit: KitVariant;
  formation: FormationId;
  stadiumId: StadiumId;
  weatherOverride?: 'auto' | WeatherMode;
  gameMode?: GameModeId;
  userLineupIds?: string[];
  activeCareerFixtureId?: string;
  activeCareerOpponentName?: string;
  activeCareerOpponentShort?: string;
}

export interface CareerClubStanding {
  clubKey: string;
  name: string;
  shortCode: string;
  color: string;
  strength: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface CareerFixture {
  id: string;
  round: number;
  homeClubKey: string;
  homeName: string;
  homeShortCode: string;
  awayClubKey: string;
  awayName: string;
  awayShortCode: string;
  stadiumId: StadiumId;
  played: boolean;
  homeGoals?: number;
  awayGoals?: number;
  isUserMatch: boolean;
}

export interface CareerPlayerStat {
  playerId: string;
  name: string;
  shortName: string;
  clubName: string;
  number: number;
  goals: number;
  assists: number;
}

export interface CareerTrophy {
  id: string;
  title: string;
  season: number;
  clubName: string;
}

export interface CareerSeasonState {
  started: boolean;
  seasonNumber: number;
  managerName: string;
  userClub: ClubId;
  standings: CareerClubStanding[];
  fixtures: CareerFixture[];
  playerStats: CareerPlayerStat[];
  trophies: CareerTrophy[];
  seasonCompleted: boolean;
}

export interface MatchCompleteReport {
  userScore: number;
  aiScore: number;
  goalsByProfileId: Record<string, number>;
  assistsByProfileId: Record<string, number>;
}

