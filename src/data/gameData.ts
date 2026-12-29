import {
  CareerClubStanding,
  CareerFixture,
  CareerPlayerStat,
  CareerSeasonState,
  CareerTrophy,
  ClubConfig,
  ClubId,
  GameModeId,
  GameSettings,
  MatchCompleteReport,
  PlayerProfile,
  StadiumId,
  StadiumProfile,
  WeatherMode,
} from '../types/game';

const BASE = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/ik-fc/';

export const STITCH_IMAGES = {
  stadiumNightBg: `${BASE}images/stadium-bg.jpg`,
  ronaldoHero: `${BASE}images/ronaldo-hero.jpg`,
  messiHero: `${BASE}images/messi-hero.jpg`,
};

export const WEATHER_PRESETS: { id: 'auto' | WeatherMode; label: string; shortLabel: string; icon: string }[] = [
  { id: 'auto', label: 'Stadium Default', shortLabel: 'Auto', icon: 'stadium' },
  { id: 'clear_day', label: 'Clear Sunny', shortLabel: 'Sunny', icon: 'wb_sunny' },
  { id: 'cloudy_day', label: 'Cloudy Day', shortLabel: 'Cloudy', icon: 'cloud' },
  { id: 'clear_night', label: 'Floodlit Night', shortLabel: 'Night', icon: 'nights_stay' },
  { id: 'rain_night', label: 'Light Rain', shortLabel: 'Rain', icon: 'rainy' },
];

export const GAME_MODES: { id: GameModeId; title: string; subtitle: string; icon: string }[] = [
  {
    id: 'classic_match',
    title: 'Classic Match',
    subtitle: 'Full 11–12 & modern European clash with authentic kits',
    icon: 'sports_soccer',
  },
  {
    id: 'ronaldo_superstar',
    title: 'Ronaldo Superstar',
    subtitle: 'CR7 #7 begins on the ball with boosted acrobatic finishing',
    icon: 'bolt',
  },
  {
    id: 'free_kick_challenge',
    title: 'Free Kick & Set Piece',
    subtitle: 'Attacking free kicks & penalties with knuckleball curves',
    icon: 'gps_fixed',
  },
];

export const GOAL_BANNER_PRIMARY = 'WHAT A BEAUTIFUL GOAL!';
export const GOAL_BANNER_SECONDARY = 'IKFC 2027 • MADE BY IBRAHIM KLASRA';

export const CLUB_ORDER: ClubId[] = [
  'real_madrid',
  'fc_barcelona',
  'man_city',
  'bayern_munich',
  'liverpool',
  'psg',
  'arsenal',
  'inter_milan',
];

export const CLUBS: Record<ClubId, ClubConfig> = {
  real_madrid: {
    id: 'real_madrid',
    name: 'Real Madrid',
    shortCode: 'RMA',
    eraLabel: 'Los Blancos • Champions',
    manager: 'José Mourinho',
    captainId: 'ramos',
    kitPattern: 'solid_sash',
    ratings: { att: 93, mid: 90, def: 88 },
    colors: {
      homePrimary: '#F8FAFC',
      homeSecondary: '#D4AF37',
      homeShorts: '#F8FAFC',
      homeSocks: '#F8FAFC',
      homeAccent: '#D4AF37',
      homeText: '#0D1322',
      awayPrimary: '#0F172A',
      awaySecondary: '#00A3FF',
      awayShorts: '#0F172A',
      awaySocks: '#0F172A',
      awayAccent: '#00A3FF',
      awayText: '#F8FAFC',
      gkPrimary: '#10B981',
      gkAccent: '#047857',
      coachColor: '#0F172A',
      subBibColor: '#FACC15',
    },
    defaultFormation: '4-2-3-1',
  },
  fc_barcelona: {
    id: 'fc_barcelona',
    name: 'FC Barcelona',
    shortCode: 'FCB',
    eraLabel: 'Blaugrana Icons',
    manager: 'Pep Guardiola',
    captainId: 'puyol',
    kitPattern: 'vertical_stripes',
    ratings: { att: 92, mid: 94, def: 87 },
    colors: {
      homePrimary: '#A50044',
      homeSecondary: '#004D98',
      homeShorts: '#003875',
      homeSocks: '#003875',
      homeAccent: '#FACC15',
      homeText: '#FACC15',
      awayPrimary: '#0F172A',
      awaySecondary: '#38BDF8',
      awayShorts: '#0F172A',
      awaySocks: '#1E293B',
      awayAccent: '#38BDF8',
      awayText: '#F8FAFC',
      gkPrimary: '#F59E0B',
      gkAccent: '#B45309',
      coachColor: '#1E293B',
      subBibColor: '#38BDF8',
    },
    defaultFormation: '4-3-3',
  },
  man_city: {
    id: 'man_city',
    name: 'Manchester City',
    shortCode: 'MCI',
    eraLabel: 'Sky Blues • Premier',
    manager: 'Roberto Mancini',
    captainId: 'kompany',
    kitPattern: 'classic_clean',
    ratings: { att: 91, mid: 91, def: 89 },
    colors: {
      homePrimary: '#6CABDD',
      homeSecondary: '#FFFFFF',
      homeShorts: '#FFFFFF',
      homeSocks: '#6CABDD',
      homeAccent: '#1C2C5B',
      homeText: '#0B162C',
      awayPrimary: '#6B1D2E',
      awaySecondary: '#D4AF37',
      awayShorts: '#6B1D2E',
      awaySocks: '#6B1D2E',
      awayAccent: '#D4AF37',
      awayText: '#FFFFFF',
      gkPrimary: '#84CC16',
      gkAccent: '#4D7C0F',
      coachColor: '#1C2C5B',
      subBibColor: '#F472B6',
    },
    defaultFormation: '4-2-3-1',
  },
  bayern_munich: {
    id: 'bayern_munich',
    name: 'FC Bayern Munich',
    shortCode: 'BAY',
    eraLabel: 'Rekordmeister',
    manager: 'Jupp Heynckes',
    captainId: 'lahm',
    kitPattern: 'classic_clean',
    ratings: { att: 90, mid: 90, def: 89 },
    colors: {
      homePrimary: '#DC052D',
      homeSecondary: '#FFFFFF',
      homeShorts: '#DC052D',
      homeSocks: '#DC052D',
      homeAccent: '#0066B2',
      homeText: '#FFFFFF',
      awayPrimary: '#1E293B',
      awaySecondary: '#DC052D',
      awayShorts: '#0F172A',
      awaySocks: '#1E293B',
      awayAccent: '#DC052D',
      awayText: '#F8FAFC',
      gkPrimary: '#06B6D4',
      gkAccent: '#0E7490',
      coachColor: '#7F1D1D',
      subBibColor: '#FB923C',
    },
    defaultFormation: '4-2-3-1',
  },
  liverpool: {
    id: 'liverpool',
    name: 'Liverpool FC',
    shortCode: 'LIV',
    eraLabel: 'The Reds • Anfield',
    manager: 'Jürgen Klopp',
    captainId: 'gerrard',
    kitPattern: 'classic_clean',
    ratings: { att: 89, mid: 88, def: 87 },
    colors: {
      homePrimary: '#C8102E',
      homeSecondary: '#F6EB61',
      homeShorts: '#C8102E',
      homeSocks: '#C8102E',
      homeAccent: '#F6EB61',
      homeText: '#FFFFFF',
      awayPrimary: '#F3EFE6',
      awaySecondary: '#00B2A9',
      awayShorts: '#1E293B',
      awaySocks: '#F3EFE6',
      awayAccent: '#00B2A9',
      awayText: '#0F172A',
      gkPrimary: '#111827',
      gkAccent: '#FACC15',
      coachColor: '#991B1B',
      subBibColor: '#22C55E',
    },
    defaultFormation: '4-3-3',
  },
  psg: {
    id: 'psg',
    name: 'Paris Saint-Germain',
    shortCode: 'PSG',
    eraLabel: 'Parc des Princes',
    manager: 'Carlo Ancelotti',
    captainId: 'thiago_silva',
    kitPattern: 'center_stripe',
    ratings: { att: 91, mid: 87, def: 86 },
    colors: {
      homePrimary: '#004170',
      homeSecondary: '#DA291C',
      homeShorts: '#004170',
      homeSocks: '#004170',
      homeAccent: '#FFFFFF',
      homeText: '#FFFFFF',
      awayPrimary: '#FFFFFF',
      awaySecondary: '#DA291C',
      awayShorts: '#FFFFFF',
      awaySocks: '#FFFFFF',
      awayAccent: '#004170',
      awayText: '#004170',
      gkPrimary: '#7C3AED',
      gkAccent: '#4C1D95',
      coachColor: '#0C2340',
      subBibColor: '#FACC15',
    },
    defaultFormation: '4-3-3',
  },
  arsenal: {
    id: 'arsenal',
    name: 'Arsenal FC',
    shortCode: 'ARS',
    eraLabel: 'The Gunners • London',
    manager: 'Arsène Wenger',
    captainId: 'adams_koscielny',
    kitPattern: 'contrast_sleeves',
    ratings: { att: 88, mid: 89, def: 85 },
    colors: {
      homePrimary: '#EF0107',
      homeSecondary: '#FFFFFF',
      homeShorts: '#FFFFFF',
      homeSocks: '#EF0107',
      homeAccent: '#063672',
      homeText: '#FFFFFF',
      awayPrimary: '#FACC15',
      awaySecondary: '#063672',
      awayShorts: '#063672',
      awaySocks: '#FACC15',
      awayAccent: '#063672',
      awayText: '#063672',
      gkPrimary: '#14B8A6',
      gkAccent: '#0F766E',
      coachColor: '#7F1D1D',
      subBibColor: '#38BDF8',
    },
    defaultFormation: '4-2-3-1',
  },
  inter_milan: {
    id: 'inter_milan',
    name: 'Inter Milan',
    shortCode: 'INT',
    eraLabel: 'Nerazzurri • San Siro',
    manager: 'Simone Inzaghi',
    captainId: 'zanetti',
    kitPattern: 'vertical_stripes',
    ratings: { att: 87, mid: 87, def: 88 },
    colors: {
      homePrimary: '#010E80',
      homeSecondary: '#0F172A',
      homeShorts: '#0F172A',
      homeSocks: '#0F172A',
      homeAccent: '#F59E0B',
      homeText: '#FFFFFF',
      awayPrimary: '#F8FAFC',
      awaySecondary: '#010E80',
      awayShorts: '#F8FAFC',
      awaySocks: '#F8FAFC',
      awayAccent: '#010E80',
      awayText: '#010E80',
      gkPrimary: '#F97316',
      gkAccent: '#C2410C',
      coachColor: '#020617',
      subBibColor: '#FDE047',
    },
    defaultFormation: '4-4-2',
  },
};

export const PLAYERS: PlayerProfile[] = [
  // REAL MADRID (10 players)
  { id: 'ronaldo', name: 'Cristiano Ronaldo', shortName: 'Ronaldo', clubId: 'real_madrid', number: 7, position: 'LW', role: 'FWD', nationality: 'Portugal', ovr: 94, stats: { pac: 93, sho: 94, dri: 91, pas: 83, def: 38, phy: 88 }, signatureCelebration: 'SIUUU Celebration', preferredFoot: 'Right', heroImage: STITCH_IMAGES.ronaldoHero },
  { id: 'benzema', name: 'Karim Benzema', shortName: 'Benzema', clubId: 'real_madrid', number: 9, position: 'ST', role: 'FWD', nationality: 'France', ovr: 88, stats: { pac: 84, sho: 88, dri: 87, pas: 82, def: 35, phy: 79 }, signatureCelebration: 'Arms Crossed Salute', preferredFoot: 'Right' },
  { id: 'ozil', name: 'Mesut Özil', shortName: 'Özil', clubId: 'real_madrid', number: 10, position: 'CAM', role: 'MID', nationality: 'Germany', ovr: 89, stats: { pac: 81, sho: 79, dri: 90, pas: 93, def: 34, phy: 66 }, signatureCelebration: 'Finger Point Assist', preferredFoot: 'Left' },
  { id: 'di_maria', name: 'Ángel Di María', shortName: 'Di María', clubId: 'real_madrid', number: 22, position: 'RW', role: 'MID', nationality: 'Argentina', ovr: 87, stats: { pac: 91, sho: 81, dri: 89, pas: 85, def: 48, phy: 70 }, signatureCelebration: 'Heart Hands', preferredFoot: 'Left' },
  { id: 'xabi_alonso', name: 'Xabi Alonso', shortName: 'Alonso', clubId: 'real_madrid', number: 14, position: 'CDM', role: 'MID', nationality: 'Spain', ovr: 88, stats: { pac: 68, sho: 81, dri: 79, pas: 92, def: 83, phy: 82 }, signatureCelebration: 'Fist Pump', preferredFoot: 'Right' },
  { id: 'ramos', name: 'Sergio Ramos', shortName: 'Ramos', clubId: 'real_madrid', number: 4, position: 'CB', role: 'DEF', nationality: 'Spain', ovr: 89, stats: { pac: 82, sho: 66, dri: 74, pas: 78, def: 89, phy: 88 }, signatureCelebration: 'Crown Gesture', preferredFoot: 'Right' },
  { id: 'casillas', name: 'Iker Casillas', shortName: 'Casillas', clubId: 'real_madrid', number: 1, position: 'GK', role: 'GK', nationality: 'Spain', ovr: 91, stats: { pac: 64, sho: 40, dri: 62, pas: 76, def: 90, phy: 84 }, signatureCelebration: 'Double Fist Roar', preferredFoot: 'Left' },
  { id: 'higuain', name: 'Gonzalo Higuaín', shortName: 'Higuaín', clubId: 'real_madrid', number: 20, position: 'ST', role: 'FWD', nationality: 'Argentina', ovr: 86, stats: { pac: 85, sho: 89, dri: 83, pas: 75, def: 32, phy: 78 }, signatureCelebration: 'Fist Slide', preferredFoot: 'Right' },
  { id: 'kaka', name: 'Ricardo Kaká', shortName: 'Kaká', clubId: 'real_madrid', number: 8, position: 'CAM', role: 'MID', nationality: 'Brazil', ovr: 87, stats: { pac: 85, sho: 84, dri: 88, pas: 87, def: 38, phy: 73 }, signatureCelebration: 'Skyward Hands', preferredFoot: 'Right' },
  { id: 'pepe', name: 'Képler Pepe', shortName: 'Pepe', clubId: 'real_madrid', number: 3, position: 'CB', role: 'DEF', nationality: 'Portugal', ovr: 86, stats: { pac: 79, sho: 55, dri: 68, pas: 72, def: 88, phy: 89 }, signatureCelebration: 'Chest Thump', preferredFoot: 'Right' },

  // FC BARCELONA (10 players)
  { id: 'messi', name: 'Lionel Messi', shortName: 'Messi', clubId: 'fc_barcelona', number: 10, position: 'RW', role: 'FWD', nationality: 'Argentina', ovr: 94, stats: { pac: 92, sho: 91, dri: 96, pas: 92, def: 32, phy: 72 }, signatureCelebration: 'Skyward Point', preferredFoot: 'Left', heroImage: STITCH_IMAGES.messiHero },
  { id: 'villa', name: 'David Villa', shortName: 'Villa', clubId: 'fc_barcelona', number: 7, position: 'ST', role: 'FWD', nationality: 'Spain', ovr: 88, stats: { pac: 85, sho: 90, dri: 86, pas: 80, def: 34, phy: 74 }, signatureCelebration: 'Knee Slide', preferredFoot: 'Both' },
  { id: 'iniesta', name: 'Andrés Iniesta', shortName: 'Iniesta', clubId: 'fc_barcelona', number: 8, position: 'CM', role: 'MID', nationality: 'Spain', ovr: 91, stats: { pac: 79, sho: 78, dri: 94, pas: 93, def: 62, phy: 69 }, signatureCelebration: 'Arms Wide Glide', preferredFoot: 'Right' },
  { id: 'xavi', name: 'Xavi Hernández', shortName: 'Xavi', clubId: 'fc_barcelona', number: 6, position: 'CM', role: 'MID', nationality: 'Spain', ovr: 92, stats: { pac: 73, sho: 77, dri: 90, pas: 96, def: 68, phy: 70 }, signatureCelebration: 'Crest Tap', preferredFoot: 'Right' },
  { id: 'busquets', name: 'Sergio Busquets', shortName: 'Busquets', clubId: 'fc_barcelona', number: 16, position: 'CDM', role: 'MID', nationality: 'Spain', ovr: 87, stats: { pac: 66, sho: 65, dri: 81, pas: 88, def: 87, phy: 81 }, signatureCelebration: 'Calm Gesture', preferredFoot: 'Right' },
  { id: 'puyol', name: 'Carles Puyol', shortName: 'Puyol', clubId: 'fc_barcelona', number: 5, position: 'CB', role: 'DEF', nationality: 'Spain', ovr: 89, stats: { pac: 77, sho: 58, dri: 70, pas: 76, def: 91, phy: 90 }, signatureCelebration: 'Captain Armband Kiss', preferredFoot: 'Right' },
  { id: 'valdes', name: 'Víctor Valdés', shortName: 'Valdés', clubId: 'fc_barcelona', number: 1, position: 'GK', role: 'GK', nationality: 'Spain', ovr: 86, stats: { pac: 62, sho: 42, dri: 61, pas: 80, def: 86, phy: 82 }, signatureCelebration: 'Glove Clench', preferredFoot: 'Right' },
  { id: 'fabregas', name: 'Cesc Fàbregas', shortName: 'Fàbregas', clubId: 'fc_barcelona', number: 4, position: 'CAM', role: 'MID', nationality: 'Spain', ovr: 88, stats: { pac: 76, sho: 83, dri: 87, pas: 91, def: 64, phy: 76 }, signatureCelebration: 'Two-Finger Salute', preferredFoot: 'Right' },
  { id: 'pedro', name: 'Pedro Rodríguez', shortName: 'Pedro', clubId: 'fc_barcelona', number: 17, position: 'LW', role: 'FWD', nationality: 'Spain', ovr: 85, stats: { pac: 89, sho: 83, dri: 86, pas: 81, def: 42, phy: 66 }, signatureCelebration: 'Corner Flag Sprint', preferredFoot: 'Both' },
  { id: 'pique', name: 'Gerard Piqué', shortName: 'Piqué', clubId: 'fc_barcelona', number: 3, position: 'CB', role: 'DEF', nationality: 'Spain', ovr: 87, stats: { pac: 74, sho: 62, dri: 72, pas: 80, def: 88, phy: 86 }, signatureCelebration: 'Double Peace Sign', preferredFoot: 'Right' },

  // MANCHESTER CITY (10 players)
  { id: 'aguero', name: 'Sergio Agüero', shortName: 'Agüero', clubId: 'man_city', number: 16, position: 'ST', role: 'FWD', nationality: 'Argentina', ovr: 91, stats: { pac: 89, sho: 92, dri: 90, pas: 80, def: 32, phy: 78 }, signatureCelebration: 'Arms Out Roar', preferredFoot: 'Right' },
  { id: 'david_silva', name: 'David Silva', shortName: 'Silva', clubId: 'man_city', number: 21, position: 'CAM', role: 'MID', nationality: 'Spain', ovr: 90, stats: { pac: 79, sho: 80, dri: 92, pas: 93, def: 42, phy: 66 }, signatureCelebration: 'Crest Salute', preferredFoot: 'Left' },
  { id: 'yaya_toure', name: 'Yaya Touré', shortName: 'Touré', clubId: 'man_city', number: 42, position: 'CM', role: 'MID', nationality: 'Ivory Coast', ovr: 89, stats: { pac: 80, sho: 86, dri: 85, pas: 86, def: 81, phy: 91 }, signatureCelebration: 'Power Stride', preferredFoot: 'Right' },
  { id: 'de_bruyne', name: 'Kevin De Bruyne', shortName: 'De Bruyne', clubId: 'man_city', number: 17, position: 'CAM', role: 'MID', nationality: 'Belgium', ovr: 91, stats: { pac: 78, sho: 86, dri: 88, pas: 95, def: 62, phy: 78 }, signatureCelebration: 'Fist Pump', preferredFoot: 'Both' },
  { id: 'nasri', name: 'Samir Nasri', shortName: 'Nasri', clubId: 'man_city', number: 19, position: 'RW', role: 'MID', nationality: 'France', ovr: 85, stats: { pac: 83, sho: 78, dri: 87, pas: 85, def: 44, phy: 69 }, signatureCelebration: 'Calm Smile', preferredFoot: 'Right' },
  { id: 'kompany', name: 'Vincent Kompany', shortName: 'Kompany', clubId: 'man_city', number: 4, position: 'CB', role: 'DEF', nationality: 'Belgium', ovr: 89, stats: { pac: 78, sho: 64, dri: 72, pas: 76, def: 90, phy: 90 }, signatureCelebration: 'Captain Roar', preferredFoot: 'Right' },
  { id: 'joe_hart', name: 'Joe Hart', shortName: 'Hart', clubId: 'man_city', number: 25, position: 'GK', role: 'GK', nationality: 'England', ovr: 85, stats: { pac: 60, sho: 38, dri: 58, pas: 72, def: 85, phy: 84 }, signatureCelebration: 'Chest Beat', preferredFoot: 'Right' },
  { id: 'tevez', name: 'Carlos Tévez', shortName: 'Tévez', clubId: 'man_city', number: 32, position: 'ST', role: 'FWD', nationality: 'Argentina', ovr: 87, stats: { pac: 85, sho: 87, dri: 86, pas: 79, def: 46, phy: 86 }, signatureCelebration: 'Fist Slide', preferredFoot: 'Right' },
  { id: 'balotelli', name: 'Mario Balotelli', shortName: 'Balotelli', clubId: 'man_city', number: 45, position: 'ST', role: 'FWD', nationality: 'Italy', ovr: 84, stats: { pac: 84, sho: 86, dri: 82, pas: 74, def: 30, phy: 86 }, signatureCelebration: 'Stone Cold Pose', preferredFoot: 'Right' },
  { id: 'zabaleta', name: 'Pablo Zabaleta', shortName: 'Zabaleta', clubId: 'man_city', number: 5, position: 'RB', role: 'DEF', nationality: 'Argentina', ovr: 83, stats: { pac: 79, sho: 58, dri: 74, pas: 77, def: 84, phy: 82 }, signatureCelebration: 'Clap Cheer', preferredFoot: 'Right' },

  // FC BAYERN MUNICH (10 players)
  { id: 'robben', name: 'Arjen Robben', shortName: 'Robben', clubId: 'bayern_munich', number: 10, position: 'RW', role: 'FWD', nationality: 'Netherlands', ovr: 90, stats: { pac: 93, sho: 88, dri: 92, pas: 83, def: 32, phy: 68 }, signatureCelebration: 'Knee Slide', preferredFoot: 'Left' },
  { id: 'ribery', name: 'Franck Ribéry', shortName: 'Ribéry', clubId: 'bayern_munich', number: 7, position: 'LW', role: 'FWD', nationality: 'France', ovr: 89, stats: { pac: 91, sho: 81, dri: 93, pas: 86, def: 36, phy: 69 }, signatureCelebration: 'Jump Wave', preferredFoot: 'Right' },
  { id: 'muller', name: 'Thomas Müller', shortName: 'Müller', clubId: 'bayern_munich', number: 25, position: 'CAM', role: 'MID', nationality: 'Germany', ovr: 88, stats: { pac: 82, sho: 85, dri: 83, pas: 84, def: 52, phy: 78 }, signatureCelebration: 'Arms Wide', preferredFoot: 'Right' },
  { id: 'schweinsteiger', name: 'Bastian Schweinsteiger', shortName: 'Schweini', clubId: 'bayern_munich', number: 31, position: 'CM', role: 'MID', nationality: 'Germany', ovr: 88, stats: { pac: 72, sho: 82, dri: 81, pas: 88, def: 82, phy: 84 }, signatureCelebration: 'Fist Pump', preferredFoot: 'Right' },
  { id: 'kroos', name: 'Toni Kroos', shortName: 'Kroos', clubId: 'bayern_munich', number: 39, position: 'CM', role: 'MID', nationality: 'Germany', ovr: 88, stats: { pac: 68, sho: 82, dri: 82, pas: 93, def: 71, phy: 76 }, signatureCelebration: 'Calm Slide', preferredFoot: 'Both' },
  { id: 'lahm', name: 'Philipp Lahm', shortName: 'Lahm', clubId: 'bayern_munich', number: 21, position: 'RB', role: 'DEF', nationality: 'Germany', ovr: 89, stats: { pac: 83, sho: 58, dri: 83, pas: 84, def: 89, phy: 72 }, signatureCelebration: 'Captain Clap', preferredFoot: 'Right' },
  { id: 'neuer', name: 'Manuel Neuer', shortName: 'Neuer', clubId: 'bayern_munich', number: 1, position: 'GK', role: 'GK', nationality: 'Germany', ovr: 92, stats: { pac: 66, sho: 45, dri: 64, pas: 85, def: 91, phy: 88 }, signatureCelebration: 'Double Fist', preferredFoot: 'Right' },
  { id: 'gomez', name: 'Mario Gómez', shortName: 'Gómez', clubId: 'bayern_munich', number: 33, position: 'ST', role: 'FWD', nationality: 'Germany', ovr: 86, stats: { pac: 81, sho: 89, dri: 78, pas: 70, def: 30, phy: 86 }, signatureCelebration: 'Matador Salute', preferredFoot: 'Right' },
  { id: 'alaba', name: 'David Alaba', shortName: 'Alaba', clubId: 'bayern_munich', number: 27, position: 'LB', role: 'DEF', nationality: 'Austria', ovr: 85, stats: { pac: 86, sho: 74, dri: 80, pas: 82, def: 84, phy: 78 }, signatureCelebration: 'Jump Pump', preferredFoot: 'Left' },
  { id: 'boateng', name: 'Jérôme Boateng', shortName: 'Boateng', clubId: 'bayern_munich', number: 17, position: 'CB', role: 'DEF', nationality: 'Germany', ovr: 85, stats: { pac: 79, sho: 54, dri: 69, pas: 75, def: 86, phy: 88 }, signatureCelebration: 'Clap Cheer', preferredFoot: 'Right' },

  // LIVERPOOL FC (10 players)
  { id: 'salah', name: 'Mohamed Salah', shortName: 'Salah', clubId: 'liverpool', number: 11, position: 'RW', role: 'FWD', nationality: 'Egypt', ovr: 91, stats: { pac: 93, sho: 90, dri: 91, pas: 84, def: 42, phy: 76 }, signatureCelebration: 'Arms Out Smile', preferredFoot: 'Left' },
  { id: 'suarez', name: 'Luis Suárez', shortName: 'Suárez', clubId: 'liverpool', number: 7, position: 'ST', role: 'FWD', nationality: 'Uruguay', ovr: 90, stats: { pac: 86, sho: 92, dri: 89, pas: 82, def: 46, phy: 84 }, signatureCelebration: 'Wrist Kiss', preferredFoot: 'Right' },
  { id: 'gerrard', name: 'Steven Gerrard', shortName: 'Gerrard', clubId: 'liverpool', number: 8, position: 'CM', role: 'MID', nationality: 'England', ovr: 90, stats: { pac: 78, sho: 89, dri: 82, pas: 90, def: 80, phy: 86 }, signatureCelebration: 'Knee Slide', preferredFoot: 'Right' },
  { id: 'mane', name: 'Sadio Mané', shortName: 'Mané', clubId: 'liverpool', number: 10, position: 'LW', role: 'FWD', nationality: 'Senegal', ovr: 88, stats: { pac: 92, sho: 86, dri: 88, pas: 80, def: 44, phy: 78 }, signatureCelebration: 'Jump Salute', preferredFoot: 'Right' },
  { id: 'henderson', name: 'Jordan Henderson', shortName: 'Henderson', clubId: 'liverpool', number: 14, position: 'CDM', role: 'MID', nationality: 'England', ovr: 84, stats: { pac: 74, sho: 72, dri: 78, pas: 84, def: 81, phy: 84 }, signatureCelebration: 'Fist Roar', preferredFoot: 'Right' },
  { id: 'van_dijk', name: 'Virgil van Dijk', shortName: 'Van Dijk', clubId: 'liverpool', number: 4, position: 'CB', role: 'DEF', nationality: 'Netherlands', ovr: 90, stats: { pac: 81, sho: 64, dri: 74, pas: 78, def: 91, phy: 91 }, signatureCelebration: 'Calm Fold', preferredFoot: 'Right' },
  { id: 'alisson', name: 'Alisson Becker', shortName: 'Alisson', clubId: 'liverpool', number: 1, position: 'GK', role: 'GK', nationality: 'Brazil', ovr: 89, stats: { pac: 62, sho: 40, dri: 60, pas: 84, def: 89, phy: 85 }, signatureCelebration: 'Fist Clench', preferredFoot: 'Right' },
  { id: 'firmino', name: 'Roberto Firmino', shortName: 'Firmino', clubId: 'liverpool', number: 9, position: 'ST', role: 'FWD', nationality: 'Brazil', ovr: 86, stats: { pac: 81, sho: 83, dri: 88, pas: 84, def: 58, phy: 77 }, signatureCelebration: 'No-Look Smile', preferredFoot: 'Right' },
  { id: 'trent', name: 'Trent Alexander-Arnold', shortName: 'Arnold', clubId: 'liverpool', number: 66, position: 'RB', role: 'DEF', nationality: 'England', ovr: 86, stats: { pac: 82, sho: 72, dri: 82, pas: 91, def: 79, phy: 74 }, signatureCelebration: 'Arms Cross', preferredFoot: 'Right' },
  { id: 'robertson', name: 'Andy Robertson', shortName: 'Robertson', clubId: 'liverpool', number: 26, position: 'LB', role: 'DEF', nationality: 'Scotland', ovr: 85, stats: { pac: 85, sho: 62, dri: 79, pas: 82, def: 83, phy: 80 }, signatureCelebration: 'Fist Pump', preferredFoot: 'Left' },

  // PARIS SAINT-GERMAIN (10 players)
  { id: 'mbappe', name: 'Kylian Mbappé', shortName: 'Mbappé', clubId: 'psg', number: 7, position: 'LW', role: 'FWD', nationality: 'France', ovr: 92, stats: { pac: 97, sho: 90, dri: 92, pas: 82, def: 36, phy: 79 }, signatureCelebration: 'Arms Crossed Slide', preferredFoot: 'Right' },
  { id: 'ibrahimovic', name: 'Zlatan Ibrahimović', shortName: 'Zlatan', clubId: 'psg', number: 10, position: 'ST', role: 'FWD', nationality: 'Sweden', ovr: 90, stats: { pac: 82, sho: 93, dri: 86, pas: 82, def: 34, phy: 92 }, signatureCelebration: 'Arms Out Roar', preferredFoot: 'Right' },
  { id: 'neymar', name: 'Neymar Jr', shortName: 'Neymar', clubId: 'psg', number: 11, position: 'CAM', role: 'FWD', nationality: 'Brazil', ovr: 90, stats: { pac: 91, sho: 86, dri: 95, pas: 87, def: 32, phy: 66 }, signatureCelebration: 'Jump Wave', preferredFoot: 'Right' },
  { id: 'verratti', name: 'Marco Verratti', shortName: 'Verratti', clubId: 'psg', number: 6, position: 'CM', role: 'MID', nationality: 'Italy', ovr: 87, stats: { pac: 71, sho: 64, dri: 90, pas: 88, def: 80, phy: 70 }, signatureCelebration: 'Clap Cheer', preferredFoot: 'Right' },
  { id: 'matuidi', name: 'Blaise Matuidi', shortName: 'Matuidi', clubId: 'psg', number: 14, position: 'CDM', role: 'MID', nationality: 'France', ovr: 85, stats: { pac: 80, sho: 70, dri: 78, pas: 79, def: 84, phy: 86 }, signatureCelebration: 'Wing Flap', preferredFoot: 'Left' },
  { id: 'thiago_silva', name: 'Thiago Silva', shortName: 'T. Silva', clubId: 'psg', number: 2, position: 'CB', role: 'DEF', nationality: 'Brazil', ovr: 89, stats: { pac: 78, sho: 58, dri: 74, pas: 79, def: 90, phy: 84 }, signatureCelebration: 'Captain Salute', preferredFoot: 'Right' },
  { id: 'donnarumma', name: 'Gianluigi Donnarumma', shortName: 'Donnarumma', clubId: 'psg', number: 99, position: 'GK', role: 'GK', nationality: 'Italy', ovr: 88, stats: { pac: 60, sho: 38, dri: 58, pas: 72, def: 88, phy: 88 }, signatureCelebration: 'Double Roar', preferredFoot: 'Right' },
  { id: 'cavani', name: 'Edinson Cavani', shortName: 'Cavani', clubId: 'psg', number: 9, position: 'ST', role: 'FWD', nationality: 'Uruguay', ovr: 87, stats: { pac: 84, sho: 88, dri: 80, pas: 74, def: 52, phy: 85 }, signatureCelebration: 'Arrow Shot', preferredFoot: 'Right' },
  { id: 'hakimi', name: 'Achraf Hakimi', shortName: 'Hakimi', clubId: 'psg', number: 20, position: 'RB', role: 'DEF', nationality: 'Morocco', ovr: 85, stats: { pac: 94, sho: 76, dri: 82, pas: 80, def: 79, phy: 78 }, signatureCelebration: 'Knee Slide', preferredFoot: 'Right' },
  { id: 'marquinhos', name: 'Marquinhos', shortName: 'Marquinhos', clubId: 'psg', number: 5, position: 'CB', role: 'DEF', nationality: 'Brazil', ovr: 87, stats: { pac: 80, sho: 56, dri: 75, pas: 78, def: 88, phy: 82 }, signatureCelebration: 'Fist Pump', preferredFoot: 'Right' },

  // ARSENAL FC (10 players)
  { id: 'saka', name: 'Bukayo Saka', shortName: 'Saka', clubId: 'arsenal', number: 7, position: 'RW', role: 'FWD', nationality: 'England', ovr: 89, stats: { pac: 89, sho: 85, dri: 89, pas: 85, def: 58, phy: 74 }, signatureCelebration: 'Arms Wide', preferredFoot: 'Left' },
  { id: 'henry', name: 'Thierry Henry', shortName: 'Henry', clubId: 'arsenal', number: 14, position: 'ST', role: 'FWD', nationality: 'France', ovr: 92, stats: { pac: 94, sho: 92, dri: 91, pas: 84, def: 38, phy: 82 }, signatureCelebration: 'Knee Slide', preferredFoot: 'Right' },
  { id: 'odegaard', name: 'Martin Ødegaard', shortName: 'Ødegaard', clubId: 'arsenal', number: 8, position: 'CAM', role: 'MID', nationality: 'Norway', ovr: 88, stats: { pac: 78, sho: 81, dri: 89, pas: 91, def: 62, phy: 68 }, signatureCelebration: 'Fist Pump', preferredFoot: 'Left' },
  { id: 'rice', name: 'Declan Rice', shortName: 'Rice', clubId: 'arsenal', number: 41, position: 'CDM', role: 'MID', nationality: 'England', ovr: 87, stats: { pac: 78, sho: 72, dri: 80, pas: 84, def: 87, phy: 86 }, signatureCelebration: 'Arms Out', preferredFoot: 'Right' },
  { id: 'van_persie', name: 'Robin van Persie', shortName: 'Van Persie', clubId: 'arsenal', number: 10, position: 'ST', role: 'FWD', nationality: 'Netherlands', ovr: 89, stats: { pac: 82, sho: 92, dri: 86, pas: 84, def: 34, phy: 78 }, signatureCelebration: 'Salute Slide', preferredFoot: 'Left' },
  { id: 'adams_koscielny', name: 'Laurent Koscielny', shortName: 'Koscielny', clubId: 'arsenal', number: 6, position: 'CB', role: 'DEF', nationality: 'France', ovr: 86, stats: { pac: 80, sho: 52, dri: 70, pas: 74, def: 87, phy: 82 }, signatureCelebration: 'Captain Clap', preferredFoot: 'Right' },
  { id: 'raya', name: 'David Raya', shortName: 'Raya', clubId: 'arsenal', number: 22, position: 'GK', role: 'GK', nationality: 'Spain', ovr: 85, stats: { pac: 60, sho: 36, dri: 58, pas: 80, def: 85, phy: 78 }, signatureCelebration: 'Glove Pump', preferredFoot: 'Right' },
  { id: 'martinelli', name: 'Gabriel Martinelli', shortName: 'Martinelli', clubId: 'arsenal', number: 11, position: 'LW', role: 'FWD', nationality: 'Brazil', ovr: 85, stats: { pac: 91, sho: 81, dri: 85, pas: 78, def: 52, phy: 74 }, signatureCelebration: 'Jump Wave', preferredFoot: 'Right' },
  { id: 'saliba', name: 'William Saliba', shortName: 'Saliba', clubId: 'arsenal', number: 2, position: 'CB', role: 'DEF', nationality: 'France', ovr: 87, stats: { pac: 82, sho: 50, dri: 73, pas: 76, def: 88, phy: 86 }, signatureCelebration: 'Calm Nod', preferredFoot: 'Right' },
  { id: 'cazorla', name: 'Santi Cazorla', shortName: 'Cazorla', clubId: 'arsenal', number: 19, position: 'CM', role: 'MID', nationality: 'Spain', ovr: 85, stats: { pac: 75, sho: 79, dri: 89, pas: 88, def: 56, phy: 62 }, signatureCelebration: 'Big Smile', preferredFoot: 'Both' },

  // INTER MILAN (10 players)
  { id: 'lautaro', name: 'Lautaro Martínez', shortName: 'Lautaro', clubId: 'inter_milan', number: 10, position: 'ST', role: 'FWD', nationality: 'Argentina', ovr: 89, stats: { pac: 86, sho: 89, dri: 86, pas: 78, def: 46, phy: 85 }, signatureCelebration: 'Bull Horns', preferredFoot: 'Right' },
  { id: 'milito', name: 'Diego Milito', shortName: 'Milito', clubId: 'inter_milan', number: 22, position: 'ST', role: 'FWD', nationality: 'Argentina', ovr: 88, stats: { pac: 81, sho: 90, dri: 84, pas: 78, def: 38, phy: 80 }, signatureCelebration: 'Knee Slide', preferredFoot: 'Right' },
  { id: 'sneijder', name: 'Wesley Sneijder', shortName: 'Sneijder', clubId: 'inter_milan', number: 11, position: 'CAM', role: 'MID', nationality: 'Netherlands', ovr: 89, stats: { pac: 77, sho: 87, dri: 86, pas: 91, def: 52, phy: 70 }, signatureCelebration: 'Arms Out', preferredFoot: 'Both' },
  { id: 'barella', name: 'Nicolò Barella', shortName: 'Barella', clubId: 'inter_milan', number: 23, position: 'CM', role: 'MID', nationality: 'Italy', ovr: 87, stats: { pac: 84, sho: 79, dri: 86, pas: 86, def: 82, phy: 81 }, signatureCelebration: 'Fist Roar', preferredFoot: 'Right' },
  { id: 'cambiasso', name: 'Esteban Cambiasso', shortName: 'Cambiasso', clubId: 'inter_milan', number: 19, position: 'CDM', role: 'MID', nationality: 'Argentina', ovr: 86, stats: { pac: 70, sho: 72, dri: 78, pas: 85, def: 86, phy: 80 }, signatureCelebration: 'Clap Cheer', preferredFoot: 'Left' },
  { id: 'zanetti', name: 'Javier Zanetti', shortName: 'Zanetti', clubId: 'inter_milan', number: 4, position: 'RB', role: 'DEF', nationality: 'Argentina', ovr: 89, stats: { pac: 84, sho: 64, dri: 82, pas: 82, def: 89, phy: 86 }, signatureCelebration: 'Captain Salute', preferredFoot: 'Right' },
  { id: 'julio_cesar', name: 'Júlio César', shortName: 'J. César', clubId: 'inter_milan', number: 1, position: 'GK', role: 'GK', nationality: 'Brazil', ovr: 87, stats: { pac: 60, sho: 38, dri: 58, pas: 74, def: 87, phy: 82 }, signatureCelebration: 'Glove Roar', preferredFoot: 'Left' },
  { id: 'thuram', name: 'Marcus Thuram', shortName: 'Thuram', clubId: 'inter_milan', number: 9, position: 'ST', role: 'FWD', nationality: 'France', ovr: 85, stats: { pac: 88, sho: 83, dri: 84, pas: 76, def: 42, phy: 84 }, signatureCelebration: 'Jump Wave', preferredFoot: 'Right' },
  { id: 'bastoni', name: 'Alessandro Bastoni', shortName: 'Bastoni', clubId: 'inter_milan', number: 95, position: 'CB', role: 'DEF', nationality: 'Italy', ovr: 86, stats: { pac: 78, sho: 52, dri: 74, pas: 84, def: 87, phy: 84 }, signatureCelebration: 'Fist Pump', preferredFoot: 'Left' },
  { id: 'calhanoglu', name: 'Hakan Çalhanoğlu', shortName: 'Hakan', clubId: 'inter_milan', number: 20, position: 'CM', role: 'MID', nationality: 'Turkey', ovr: 86, stats: { pac: 74, sho: 84, dri: 84, pas: 90, def: 76, phy: 76 }, signatureCelebration: 'Salute', preferredFoot: 'Right' },
];

export const STADIUMS: StadiumProfile[] = [
  {
    id: 'bernabeu_night',
    name: 'Santiago Bernabéu',
    city: 'Madrid, Spain',
    capacity: '81,044',
    conditionLabel: 'Night Floodlights • Dry Turf',
    weather: 'clear_night',
    turfPrimary: '#125C38',
    turfStripe: '#166B41',
    ballFriction: 0.985,
    atmosphereNote: 'High-intensity stadium floodlights with crisp ball roll and roaring home stands.',
    ambientGlow: '#00A3FF',
  },
  {
    id: 'camp_nou_evening',
    name: 'Camp Nou',
    city: 'Barcelona, Spain',
    capacity: '99,354',
    conditionLabel: 'European Classic • Fast Pitch',
    weather: 'crisp_evening',
    turfPrimary: '#11583A',
    turfStripe: '#146644',
    ballFriction: 0.988,
    atmosphereNote: 'Slick manicured grass engineered for rapid one-touch passing triangles.',
    ambientGlow: '#10B981',
  },
  {
    id: 'mestalla_rain',
    name: 'Mestalla Neutral Final',
    city: 'Valencia, Spain',
    capacity: '49,430',
    conditionLabel: 'Light Rain • Wet Skim',
    weather: 'rain_night',
    turfPrimary: '#0E482D',
    turfStripe: '#115233',
    ballFriction: 0.991,
    atmosphereNote: 'Rain-soaked surface increases ball glide speed and sliding tackle reach.',
    ambientGlow: '#B9C8DE',
  },
];

// Default settings enforce strict MANUAL player switching, background music volume, and replay announcer!
export const DEFAULT_SETTINGS: GameSettings = {
  switchMode: 'manual_only',
  autoPlayerControl: false,
  halfDurationSeconds: 90,
  difficulty: 'world_class',
  varEnabled: true,
  slowMoReplayEnabled: true,
  soundEnabled: true,
  masterVolume: 0.85,
  musicEnabled: true,
  musicVolume: 0.55,
  replayAnnouncerEnabled: true,
  touchControlsMode: 'always_on',
  controlsScale: 'standard',
  graphicsQuality: 'auto',
  cameraDistance: 'standard',
};

export const CAREER_LEAGUE_CLUBS: {
  clubKey: ClubId;
  name: string;
  shortCode: string;
  color: string;
  strength: number;
  stadiumId: StadiumId;
}[] = [
  { clubKey: 'real_madrid', name: 'Real Madrid', shortCode: 'RMA', color: '#F8FAFC', strength: 93, stadiumId: 'bernabeu_night' },
  { clubKey: 'fc_barcelona', name: 'FC Barcelona', shortCode: 'FCB', color: '#A50044', strength: 92, stadiumId: 'camp_nou_evening' },
  { clubKey: 'man_city', name: 'Manchester City', shortCode: 'MCI', color: '#6CABDD', strength: 91, stadiumId: 'bernabeu_night' },
  { clubKey: 'bayern_munich', name: 'FC Bayern Munich', shortCode: 'BAY', color: '#DC052D', strength: 90, stadiumId: 'camp_nou_evening' },
  { clubKey: 'liverpool', name: 'Liverpool FC', shortCode: 'LIV', color: '#C8102E', strength: 89, stadiumId: 'mestalla_rain' },
  { clubKey: 'psg', name: 'Paris Saint-Germain', shortCode: 'PSG', color: '#004170', strength: 89, stadiumId: 'bernabeu_night' },
  { clubKey: 'arsenal', name: 'Arsenal FC', shortCode: 'ARS', color: '#EF0107', strength: 88, stadiumId: 'camp_nou_evening' },
  { clubKey: 'inter_milan', name: 'Inter Milan', shortCode: 'INT', color: '#010E80', strength: 88, stadiumId: 'mestalla_rain' },
];

export function sortCareerStandings(standings: CareerClubStanding[]): CareerClubStanding[] {
  return [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.name.localeCompare(b.name);
  });
}

function buildRoundRobinFixtures(userClub: ClubId, seasonNumber: number): CareerFixture[] {
  const keys = CAREER_LEAGUE_CLUBS.map((c) => c.clubKey);
  const n = keys.length;
  const fixed = keys[0];
  let rotating = keys.slice(1);
  const fixtures: CareerFixture[] = [];

  for (let round = 1; round <= n - 1; round++) {
    const pairPool = [fixed, ...rotating];
    for (let i = 0; i < n / 2; i++) {
      const aKey = pairPool[i];
      const bKey = pairPool[n - 1 - i];
      const flip = (round + i) % 2 === 1;
      const homeKey = flip ? bKey : aKey;
      const awayKey = flip ? aKey : bKey;
      const homeClub = CAREER_LEAGUE_CLUBS.find((c) => c.clubKey === homeKey)!;
      const awayClub = CAREER_LEAGUE_CLUBS.find((c) => c.clubKey === awayKey)!;
      const isUserMatch = homeKey === userClub || awayKey === userClub;
      fixtures.push({
        id: `s${seasonNumber}_r${round}_${homeKey}_${awayKey}`,
        round,
        homeClubKey: homeKey,
        homeName: homeClub.name,
        homeShortCode: homeClub.shortCode,
        awayClubKey: awayKey,
        awayName: awayClub.name,
        awayShortCode: awayClub.shortCode,
        stadiumId: homeClub.stadiumId,
        played: false,
        isUserMatch,
      });
    }
    rotating = [rotating[rotating.length - 1], ...rotating.slice(0, rotating.length - 1)];
  }
  return fixtures;
}

export function createNewCareerSeason(
  userClub: ClubId,
  seasonNumber = 1,
  existingTrophies: CareerTrophy[] = []
): CareerSeasonState {
  const standings: CareerClubStanding[] = CAREER_LEAGUE_CLUBS.map((c) => ({
    clubKey: c.clubKey,
    name: c.name,
    shortCode: c.shortCode,
    color: c.color,
    strength: c.strength,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
  }));

  const playerStats: CareerPlayerStat[] = PLAYERS.filter((p) => p.role !== 'GK').map((p) => ({
    playerId: p.id,
    name: p.name,
    shortName: p.shortName,
    clubName: CLUBS[p.clubId].name,
    number: p.number,
    goals: 0,
    assists: 0,
  }));

  return {
    started: true,
    seasonNumber,
    managerName: 'Ibrahim Klasra',
    userClub,
    standings: sortCareerStandings(standings),
    fixtures: buildRoundRobinFixtures(userClub, seasonNumber),
    playerStats,
    trophies: existingTrophies,
    seasonCompleted: false,
  };
}

function applyMatchResultToStandings(
  standings: CareerClubStanding[],
  homeKey: string,
  awayKey: string,
  homeGoals: number,
  awayGoals: number
) {
  const h = standings.find((s) => s.clubKey === homeKey);
  const a = standings.find((s) => s.clubKey === awayKey);
  if (!h || !a) return;
  h.played += 1;
  a.played += 1;
  h.gf += homeGoals;
  h.ga += awayGoals;
  a.gf += awayGoals;
  a.ga += homeGoals;
  if (homeGoals > awayGoals) {
    h.won += 1;
    h.points += 3;
    a.lost += 1;
  } else if (awayGoals > homeGoals) {
    a.won += 1;
    a.points += 3;
    h.lost += 1;
  } else {
    h.drawn += 1;
    a.drawn += 1;
    h.points += 1;
    a.points += 1;
  }
}

export function recordUserCareerMatch(
  career: CareerSeasonState,
  fixtureId: string,
  report: MatchCompleteReport
): CareerSeasonState {
  const nextStandings = career.standings.map((s) => ({ ...s }));
  const nextStats = career.playerStats.map((ps) => ({ ...ps }));
  const targetFixture = career.fixtures.find((f) => f.id === fixtureId);
  if (!targetFixture || targetFixture.played) return career;

  const userIsHome = targetFixture.homeClubKey === career.userClub;
  const homeGoals = userIsHome ? report.userScore : report.aiScore;
  const awayGoals = userIsHome ? report.aiScore : report.userScore;

  const nextFixtures = career.fixtures.map((f) => {
    if (f.id === fixtureId) {
      applyMatchResultToStandings(nextStandings, f.homeClubKey, f.awayClubKey, homeGoals, awayGoals);
      return { ...f, played: true, homeGoals, awayGoals };
    }
    if (f.round === targetFixture.round && !f.played && !f.isUserMatch) {
      const hTeam = nextStandings.find((s) => s.clubKey === f.homeClubKey);
      const aTeam = nextStandings.find((s) => s.clubKey === f.awayClubKey);
      const diff = ((hTeam?.strength ?? 88) + 3 - (aTeam?.strength ?? 88)) / 18;
      const simH = Math.max(0, Math.min(5, Math.round(Math.max(0, 1.2 + diff * 0.7 + (Math.random() - 0.35) * 2.1))));
      const simA = Math.max(0, Math.min(5, Math.round(Math.max(0, 1.0 - diff * 0.5 + (Math.random() - 0.35) * 2.0))));
      applyMatchResultToStandings(nextStandings, f.homeClubKey, f.awayClubKey, simH, simA);

      const homeStar = PLAYERS.find((p) => p.clubId === f.homeClubKey && p.role === 'FWD');
      if (homeStar && simH > 0) {
        const ps = nextStats.find((s) => s.playerId === homeStar.id);
        if (ps) ps.goals += Math.min(2, simH);
      }
      return { ...f, played: true, homeGoals: simH, awayGoals: simA };
    }
    return f;
  });

  Object.entries(report.goalsByProfileId).forEach(([pid, count]) => {
    const stat = nextStats.find((s) => s.playerId === pid);
    if (stat) stat.goals += count;
  });
  Object.entries(report.assistsByProfileId).forEach(([pid, count]) => {
    const stat = nextStats.find((s) => s.playerId === pid);
    if (stat) stat.assists += count;
  });

  const sortedStandings = sortCareerStandings(nextStandings);
  const allPlayed = nextFixtures.every((f) => f.played);
  const nextTrophies = [...career.trophies];
  if (allPlayed && !career.seasonCompleted) {
    const champion = sortedStandings[0];
    if (champion && champion.clubKey === career.userClub) {
      nextTrophies.push({
        id: `trophy_league_s${career.seasonNumber}`,
        title: 'IKFC 2027 Champions',
        season: career.seasonNumber,
        clubName: CLUBS[career.userClub].name,
      });
    }
    const topScorer = [...nextStats].sort((a, b) => b.goals - a.goals)[0];
    if (topScorer && topScorer.goals > 0 && topScorer.clubName === CLUBS[career.userClub].name) {
      nextTrophies.push({
        id: `trophy_pichichi_s${career.seasonNumber}`,
        title: `Golden Boot (${topScorer.shortName} · ${topScorer.goals}G)`,
        season: career.seasonNumber,
        clubName: CLUBS[career.userClub].name,
      });
    }
  }

  return {
    ...career,
    standings: sortedStandings,
    fixtures: nextFixtures,
    playerStats: nextStats.sort((a, b) => b.goals - a.goals || b.assists - a.assists),
    trophies: nextTrophies,
    seasonCompleted: allPlayed,
  };
}
