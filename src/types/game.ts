export type ScreenId =
  | 'MAIN_MENU'
  | 'TEAM_SELECTION'
  | 'PLAYER_SELECTION'
  | 'STADIUM_SELECTION'
  | 'SETTINGS'
  | 'MATCH';

export type ClubId = 'real_madrid' | 'fc_barcelona';
export type SuperstarId = 'ronaldo' | 'messi';
export type SwitchMode = 'manual_auto' | 'manual_only' | 'auto_assist';
export type DifficultyLevel = 'semi_pro' | 'world_class' | 'legendary';
export type FormationId = '4-2-3-1' | '4-3-3' | '4-4-2';
export type KitVariant = 'home' | 'away';
export type StadiumId = 'bernabeu_night' | 'camp_nou_evening' | 'mestalla_rain';
export type GraphicsQuality = 'auto' | 'ultra' | 'high' | 'medium';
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
  ratings: {
    att: number;
    mid: number;
    def: number;
  };
  colors: {
    homePrimary: string;
    homeSecondary: string;
    homeText: string;
    awayPrimary: string;
    awaySecondary: string;
    awayText: string;
    gkPrimary: string;
  };
  defaultFormation: FormationId;
}

export interface StadiumProfile {
  id: StadiumId;
  name: string;
  city: string;
  capacity: string;
  conditionLabel: string;
  weather: 'clear_night' | 'crisp_evening' | 'rain_night';
  turfPrimary: string;
  turfStripe: string;
  ballFriction: number;
  atmosphereNote: string;
  ambientGlow: string;
}

export interface GameSettings {
  switchMode: SwitchMode;
  halfDurationSeconds: 60 | 90 | 150;
  difficulty: DifficultyLevel;
  varEnabled: boolean;
  slowMoReplayEnabled: boolean;
  soundEnabled: boolean;
  masterVolume: number;
  touchControlsMode: 'auto' | 'always_on' | 'off';
  controlsScale: ControlsScale;
  graphicsQuality: GraphicsQuality;
  cameraDistance: CameraDistance;
}

export interface MatchSelection {
  userClub: ClubId;
  featuredSuperstar: SuperstarId;
  captainId: string;
  homeKit: KitVariant;
  awayKit: KitVariant;
  formation: FormationId;
  stadiumId: StadiumId;
  userLineupIds?: string[];
}
