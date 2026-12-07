// Selat Bintang — every tuning number and place in one place.
// The chart is a fixed 1280x720 logical sea of stars; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the mission clock. Survey all eight sites or make the clock run out. */
export const MISSION_SECONDS = 180;

export const SHIP = {
  radius: 11,
  turnSpeed: 3.4,
  thrust: 260,
  brake: 0.86,
  drag: 0.18,
  maxSpeed: 260,
  fuelMax: 100,
  fuelBurn: 5,
  hullMax: 100,
};

/** How close the ship must be to scan a site, and how long a scan takes to hold. */
export const SCAN = {
  range: 92,
  seconds: 2.2,
};

export const ASTEROID = {
  oreValue: 15,
  damage: 14,
  count: 12,
};

/** The home base: dock slow beside it to refuel and patch the hull. */
export const BASE = {
  x: 118,
  y: 600,
  radius: 34,
  dockRange: 78,
  refuelPerSecond: 26,
  repairPerSecond: 10,
};

/**
 * The eight places worth reaching. Each one carries its own colour, size, survey
 * reward and a line for the discovery log. Positions are spread so a good route
 * crosses the whole chart instead of hugging one corner.
 */
export const SITES = [
  { id: 'nusa-api', name: 'Nusa Api', kind: 'planet', x: 330, y: 170, radius: 46, color: '#e2603a', ring: '#f2a35e', data: 120, credit: 40, note: 'Sungai lava di bawah langit sulfur — peta bilang jangan pernah mendarat.' },
  { id: 'lautan-tenang', name: 'Lautan Tenang', kind: 'planet', x: 640, y: 110, radius: 54, color: '#2f7fc9', ring: '#7cc4e8', data: 100, credit: 35, note: 'Satu samudra, tanpa daratan. Ada yang bernyanyi di bawah lapisan es.' },
  { id: 'rimba-es', name: 'Rimba Es', kind: 'planet', x: 1030, y: 170, radius: 42, color: '#bfe3ea', ring: '#ffffff', data: 110, credit: 35, note: 'Hutan beku yang berdenting saat angin berbalik.' },
  { id: 'gurun-kaca', name: 'Gurun Kaca', kind: 'planet', x: 1080, y: 470, radius: 48, color: '#d9a441', ring: '#f2d492', data: 90, credit: 30, note: 'Bukit kaca yang dipoles seribu tahun badai.' },
  { id: 'bulan-karang', name: 'Bulan Karang', kind: 'moon', x: 790, y: 560, radius: 30, color: '#c98bb0', ring: '#e8b7d2', data: 80, credit: 25, note: 'Bulan karang, masih tumbuh, masih hangat di hatinya.' },
  { id: 'bangkai-kencana', name: 'Bangkai Kencana', kind: 'wreck', x: 480, y: 430, radius: 30, color: '#8a94a6', ring: '#d8c27a', data: 150, credit: 60, note: 'Kapal kencana Kencana, hilang tahun 2141. Brankasnya terbuka.' },
  { id: 'sinyal-hampa', name: 'Sinyal Hampa', kind: 'anomaly', x: 240, y: 330, radius: 26, color: '#9d7bea', ring: '#cdb4ff', data: 160, credit: 55, note: 'Sinyal tanpa sumber, menghitung mundur dalam bilangan prima.' },
  { id: 'komet-senja', name: 'Komet Senja', kind: 'comet', x: 930, y: 330, radius: 24, color: '#7fd4c1', ring: '#c9f2e4', data: 130, credit: 45, note: 'Komet senja berjejak debu emas — kejar sebelum ia pergi.' },
];

/** Points the final tally adds for a finished chart and for bringing the ship home whole. */
export const BONUS = {
  allSurveyed: 200,
  hullSafe: 50,
};

export const LOG_LINES = 5;

/** localStorage key for the best score on this machine. */
export const BEST_KEY = 'selat-bintang-best';

export const COLORS = {
  space: '#070b1a',
  star: '#ffffff',
  hud: '#dfe9ff',
  hudDim: '#8fa3c8',
  panel: 'rgba(10, 18, 38, 0.78)',
  panelLine: 'rgba(140, 170, 220, 0.35)',
  fuel: '#ffb347',
  hull: '#5fd68a',
  danger: '#ff5d5d',
  scan: '#7ce8ff',
  beacon: '#ffd166',
  trail: 'rgba(124, 232, 255, 0.5)',
};
