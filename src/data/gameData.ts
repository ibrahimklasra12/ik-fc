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
    title: 'El Clásico Match',
    subtitle: 'Full 11–12 Real Madrid vs FC Barcelona broadcast match',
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
    subtitle: 'Attacking free kicks & penalties with Ronaldo knuckleballs',
    icon: 'gps_fixed',
  },
];

export const GOAL_BANNER_PRIMARY = 'WHAT A BEAUTIFUL GOAL!';
export const GOAL_BANNER_SECONDARY = 'GOAL FOR IBRAHIM KLASRA FOOTBALL CLUB!';

export const GOAL_COMMENTARY_LINES = [
  'WHAT A BEAUTIFUL GOAL!',
  'INCREDIBLE FINISH!',
  'UNBELIEVABLE!',
  'WHAT A STRIKE!',
  'RONALDOOOOO!',
  'SIUUUUUU!',
];

export const CLUBS: Record<ClubId, ClubConfig> = {
  real_madrid: {
    id: 'real_madrid',
    name: 'Real Madrid',
    shortCode: 'RMA',
    eraLabel: '2011–12 La Liga Champions',
    manager: 'José Mourinho',
    ratings: { att: 91, mid: 88, def: 86 },
    colors: {
      homePrimary: '#F8FAFC',
      homeSecondary: '#D4AF37',
      homeText: '#0D1322',
      awayPrimary: '#111827',
      awaySecondary: '#00A3FF',
      awayText: '#F8FAFC',
      gkPrimary: '#10B981',
    },
    defaultFormation: '4-2-3-1',
  },
  fc_barcelona: {
    id: 'fc_barcelona',
    name: 'FC Barcelona',
    shortCode: 'FCB',
    eraLabel: '2011–12 Tiki-Taka Icons',
    manager: 'Pep Guardiola',
    ratings: { att: 92, mid: 93, def: 86 },
    colors: {
      homePrimary: '#A50044',
      homeSecondary: '#004D98',
      homeText: '#FACC15',
      awayPrimary: '#0F172A',
      awaySecondary: '#38BDF8',
      awayText: '#F8FAFC',
      gkPrimary: '#F59E0B',
    },
    defaultFormation: '4-3-3',
  },
};

export const PLAYERS: PlayerProfile[] = [
  // REAL MADRID 2011-12 (Starters + Impact Substitutes)
  {
    id: 'ronaldo',
    name: 'Cristiano Ronaldo',
    shortName: 'Ronaldo',
    clubId: 'real_madrid',
    number: 7,
    position: 'LW',
    role: 'FWD',
    nationality: 'Portugal',
    ovr: 94,
    stats: { pac: 93, sho: 94, dri: 91, pas: 83, def: 38, phy: 88 },
    signatureCelebration: 'SIUUU Celebration',
    preferredFoot: 'Right',
    heroImage: STITCH_IMAGES.ronaldoHero,
  },
  {
    id: 'benzema',
    name: 'Karim Benzema',
    shortName: 'Benzema',
    clubId: 'real_madrid',
    number: 9,
    position: 'ST',
    role: 'FWD',
    nationality: 'France',
    ovr: 88,
    stats: { pac: 84, sho: 88, dri: 87, pas: 82, def: 35, phy: 79 },
    signatureCelebration: 'Arms Crossed Salute',
    preferredFoot: 'Right',
  },
  {
    id: 'ozil',
    name: 'Mesut Özil',
    shortName: 'Özil',
    clubId: 'real_madrid',
    number: 10,
    position: 'CAM',
    role: 'MID',
    nationality: 'Germany',
    ovr: 89,
    stats: { pac: 81, sho: 79, dri: 90, pas: 93, def: 34, phy: 66 },
    signatureCelebration: 'Finger Point Assist',
    preferredFoot: 'Left',
  },
  {
    id: 'di_maria',
    name: 'Ángel Di María',
    shortName: 'Di María',
    clubId: 'real_madrid',
    number: 22,
    position: 'RW',
    role: 'MID',
    nationality: 'Argentina',
    ovr: 87,
    stats: { pac: 91, sho: 81, dri: 89, pas: 85, def: 48, phy: 70 },
    signatureCelebration: 'Heart Hands',
    preferredFoot: 'Left',
  },
  {
    id: 'xabi_alonso',
    name: 'Xabi Alonso',
    shortName: 'Alonso',
    clubId: 'real_madrid',
    number: 14,
    position: 'CDM',
    role: 'MID',
    nationality: 'Spain',
    ovr: 88,
    stats: { pac: 68, sho: 81, dri: 79, pas: 92, def: 83, phy: 82 },
    signatureCelebration: 'Fist Pump',
    preferredFoot: 'Right',
  },
  {
    id: 'ramos',
    name: 'Sergio Ramos',
    shortName: 'Ramos',
    clubId: 'real_madrid',
    number: 4,
    position: 'CB',
    role: 'DEF',
    nationality: 'Spain',
    ovr: 89,
    stats: { pac: 82, sho: 66, dri: 74, pas: 78, def: 89, phy: 88 },
    signatureCelebration: 'Crown Gesture',
    preferredFoot: 'Right',
  },
  {
    id: 'casillas',
    name: 'Iker Casillas',
    shortName: 'Casillas',
    clubId: 'real_madrid',
    number: 1,
    position: 'GK',
    role: 'GK',
    nationality: 'Spain',
    ovr: 91,
    stats: { pac: 64, sho: 40, dri: 62, pas: 76, def: 90, phy: 84 },
    signatureCelebration: 'Double Fist Roar',
    preferredFoot: 'Left',
  },
  // Real Madrid Bench Substitutes
  {
    id: 'higuain',
    name: 'Gonzalo Higuaín',
    shortName: 'Higuaín',
    clubId: 'real_madrid',
    number: 20,
    position: 'ST',
    role: 'FWD',
    nationality: 'Argentina',
    ovr: 86,
    stats: { pac: 85, sho: 89, dri: 83, pas: 75, def: 32, phy: 78 },
    signatureCelebration: 'Fist Slide',
    preferredFoot: 'Right',
  },
  {
    id: 'kaka',
    name: 'Ricardo Kaká',
    shortName: 'Kaká',
    clubId: 'real_madrid',
    number: 8,
    position: 'CAM',
    role: 'MID',
    nationality: 'Brazil',
    ovr: 87,
    stats: { pac: 85, sho: 84, dri: 88, pas: 87, def: 38, phy: 73 },
    signatureCelebration: 'Skyward Hands',
    preferredFoot: 'Right',
  },
  {
    id: 'pepe',
    name: 'Képler Pepe',
    shortName: 'Pepe',
    clubId: 'real_madrid',
    number: 3,
    position: 'CB',
    role: 'DEF',
    nationality: 'Portugal',
    ovr: 86,
    stats: { pac: 79, sho: 55, dri: 68, pas: 72, def: 88, phy: 89 },
    signatureCelebration: 'Chest Thump',
    preferredFoot: 'Right',
  },

  // FC BARCELONA 2011-12 (Starters + Impact Substitutes)
  {
    id: 'messi',
    name: 'Lionel Messi',
    shortName: 'Messi',
    clubId: 'fc_barcelona',
    number: 10,
    position: 'RW',
    role: 'FWD',
    nationality: 'Argentina',
    ovr: 94,
    stats: { pac: 92, sho: 91, dri: 96, pas: 92, def: 32, phy: 72 },
    signatureCelebration: 'Skyward Point',
    preferredFoot: 'Left',
    heroImage: STITCH_IMAGES.messiHero,
  },
  {
    id: 'villa',
    name: 'David Villa',
    shortName: 'Villa',
    clubId: 'fc_barcelona',
    number: 7,
    position: 'ST',
    role: 'FWD',
    nationality: 'Spain',
    ovr: 88,
    stats: { pac: 85, sho: 90, dri: 86, pas: 80, def: 34, phy: 74 },
    signatureCelebration: 'Knee Slide',
    preferredFoot: 'Both',
  },
  {
    id: 'iniesta',
    name: 'Andrés Iniesta',
    shortName: 'Iniesta',
    clubId: 'fc_barcelona',
    number: 8,
    position: 'CM',
    role: 'MID',
    nationality: 'Spain',
    ovr: 91,
    stats: { pac: 79, sho: 78, dri: 94, pas: 93, def: 62, phy: 69 },
    signatureCelebration: 'Arms Wide Glide',
    preferredFoot: 'Right',
  },
  {
    id: 'xavi',
    name: 'Xavi Hernández',
    shortName: 'Xavi',
    clubId: 'fc_barcelona',
    number: 6,
    position: 'CM',
    role: 'MID',
    nationality: 'Spain',
    ovr: 92,
    stats: { pac: 73, sho: 77, dri: 90, pas: 96, def: 68, phy: 70 },
    signatureCelebration: 'Crest Tap',
    preferredFoot: 'Right',
  },
  {
    id: 'busquets',
    name: 'Sergio Busquets',
    shortName: 'Busquets',
    clubId: 'fc_barcelona',
    number: 16,
    position: 'CDM',
    role: 'MID',
    nationality: 'Spain',
    ovr: 87,
    stats: { pac: 66, sho: 65, dri: 81, pas: 88, def: 87, phy: 81 },
    signatureCelebration: 'Calm Gesture',
    preferredFoot: 'Right',
  },
  {
    id: 'puyol',
    name: 'Carles Puyol',
    shortName: 'Puyol',
    clubId: 'fc_barcelona',
    number: 5,
    position: 'CB',
    role: 'DEF',
    nationality: 'Spain',
    ovr: 89,
    stats: { pac: 77, sho: 58, dri: 70, pas: 76, def: 91, phy: 90 },
    signatureCelebration: 'Captain Armband Kiss',
    preferredFoot: 'Right',
  },
  {
    id: 'valdes',
    name: 'Víctor Valdés',
    shortName: 'Valdés',
    clubId: 'fc_barcelona',
    number: 1,
    position: 'GK',
    role: 'GK',
    nationality: 'Spain',
    ovr: 86,
    stats: { pac: 62, sho: 42, dri: 61, pas: 80, def: 86, phy: 82 },
    signatureCelebration: 'Glove Clench',
    preferredFoot: 'Right',
  },
  // FC Barcelona Bench Substitutes
  {
    id: 'fabregas',
    name: 'Cesc Fàbregas',
    shortName: 'Fàbregas',
    clubId: 'fc_barcelona',
    number: 4,
    position: 'CAM',
    role: 'MID',
    nationality: 'Spain',
    ovr: 88,
    stats: { pac: 76, sho: 83, dri: 87, pas: 91, def: 64, phy: 76 },
    signatureCelebration: 'Two-Finger Salute',
    preferredFoot: 'Right',
  },
  {
    id: 'pedro',
    name: 'Pedro Rodríguez',
    shortName: 'Pedro',
    clubId: 'fc_barcelona',
    number: 17,
    position: 'LW',
    role: 'FWD',
    nationality: 'Spain',
    ovr: 85,
    stats: { pac: 89, sho: 83, dri: 86, pas: 81, def: 42, phy: 66 },
    signatureCelebration: 'Corner Flag Sprint',
    preferredFoot: 'Both',
  },
  {
    id: 'pique',
    name: 'Gerard Piqué',
    shortName: 'Piqué',
    clubId: 'fc_barcelona',
    number: 3,
    position: 'CB',
    role: 'DEF',
    nationality: 'Spain',
    ovr: 87,
    stats: { pac: 74, sho: 62, dri: 72, pas: 80, def: 88, phy: 86 },
    signatureCelebration: 'Double Peace Sign',
    preferredFoot: 'Right',
  },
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

export const DEFAULT_SETTINGS: GameSettings = {
  switchMode: 'manual_auto',
  autoPlayerControl: true,
  halfDurationSeconds: 90,
  difficulty: 'world_class',
  varEnabled: true,
  slowMoReplayEnabled: true,
  soundEnabled: true,
  masterVolume: 0.85,
  touchControlsMode: 'always_on',
  controlsScale: 'standard',
  graphicsQuality: 'auto',
  cameraDistance: 'standard',
};

export const CAREER_LEAGUE_CLUBS: {
  clubKey: string;
  name: string;
  shortCode: string;
  color: string;
  strength: number;
  stadiumId: StadiumId;
}[] = [
  { clubKey: 'real_madrid', name: 'Real Madrid', shortCode: 'RMA', color: '#F8FAFC', strength: 92, stadiumId: 'bernabeu_night' },
  { clubKey: 'fc_barcelona', name: 'FC Barcelona', shortCode: 'FCB', color: '#A50044', strength: 92, stadiumId: 'camp_nou_evening' },
  { clubKey: 'valencia', name: 'Valencia CF', shortCode: 'VAL', color: '#F97316', strength: 83, stadiumId: 'mestalla_rain' },
  { clubKey: 'atletico', name: 'Atlético Madrid', shortCode: 'ATM', color: '#DC2626', strength: 85, stadiumId: 'bernabeu_night' },
  { clubKey: 'athletic', name: 'Athletic Club', shortCode: 'ATH', color: '#EF4444', strength: 81, stadiumId: 'mestalla_rain' },
  { clubKey: 'malaga', name: 'Málaga CF', shortCode: 'MAL', color: '#0284C7', strength: 80, stadiumId: 'camp_nou_evening' },
  { clubKey: 'sevilla', name: 'Sevilla FC', shortCode: 'SEV', color: '#E2E8F0', strength: 82, stadiumId: 'mestalla_rain' },
  { clubKey: 'villarreal', name: 'Villarreal CF', shortCode: 'VIL', color: '#FACC15', strength: 79, stadiumId: 'camp_nou_evening' },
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
  const n = keys.length; // 8 clubs -> 7 rounds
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
      const diff = ((hTeam?.strength ?? 82) + 3 - (aTeam?.strength ?? 82)) / 18;
      const simH = Math.max(0, Math.min(5, Math.round(Math.max(0, 1.2 + diff * 0.7 + (Math.random() - 0.35) * 2.1))));
      const simA = Math.max(0, Math.min(5, Math.round(Math.max(0, 1.0 - diff * 0.5 + (Math.random() - 0.35) * 2.0))));
      applyMatchResultToStandings(nextStandings, f.homeClubKey, f.awayClubKey, simH, simA);

      // Update AI star stats for opposing giant club (e.g., Barca / Real) when AI plays
      const aiClubToUpdate =
        f.homeClubKey === 'real_madrid' || f.homeClubKey === 'fc_barcelona'
          ? { key: f.homeClubKey, goals: simH }
          : f.awayClubKey === 'real_madrid' || f.awayClubKey === 'fc_barcelona'
          ? { key: f.awayClubKey, goals: simA }
          : null;
      if (aiClubToUpdate && aiClubToUpdate.goals > 0) {
        const starId = aiClubToUpdate.key === 'real_madrid' ? 'ronaldo' : 'messi';
        const ps = nextStats.find((s) => s.playerId === starId);
        if (ps) ps.goals += Math.min(2, aiClubToUpdate.goals);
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
        title: 'IK FC La Liga Champions',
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

