// ASHFALL GP — tuning, track shape, cars and race constants.
// One job: every number the rest of the game reads lives here.

export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  laps: 3,
  carCount: 8,
  totalLaps: 3,
};

// The island is 2800 x 1900 world units. The circuit is a closed
// Catmull-Rom loop around the volcano: a long north straight, an east
// hairpin, a south straight and an S-curve home. Shape is the memorable
// part — a volcano loop with a bridge over the lava flow.
export const TRACK_POINTS = [
  [480, 950],
  [820, 640],
  [1330, 520],
  [1860, 580],
  [2230, 820],
  [2380, 1080],
  [2140, 1330],
  [1680, 1470],
  [1150, 1520],
  [760, 1420],
  [520, 1200],
];

export const TRACK_HALF_WIDTH = 58;
export const TRACK_SAMPLES_PER_SEGMENT = 64;

// Physics (world units per second).
export const PHYSICS = {
  accel: 470,
  brake: 820,
  reverseAccel: 300,
  maxSpeed: 545,
  maxReverse: 150,
  drag: 0.35,
  offTrackDrag: 1.15,
  offTrackMaxFactor: 0.55,
  gripOnTrack: 9.0,
  gripOffTrack: 3.6,
  gripDrift: 1.15,
  steerRate: 2.75,
  steerAtSpeed: 0.38,
  driftSteerBoost: 1.55,
  driftMinSpeed: 180,
  driftBoostSpeed: 150,
  driftBoostTime: 0.85,
  boostPadSpeed: 175,
  boostPadMaxSpeed: 660,
  wallBounce: 0.55,
  wallSlow: 0.62,
};

// Boost pads: [fraction along lap, length in world units].
export const BOOST_PADS = [
  { at: 0.18, length: 110 },
  { at: 0.47, length: 110 },
  { at: 0.78, length: 110 },
];

// The 8-car field. The player is EMBER #7 (amber). Silhouettes differ by
// roof shape and stripe; colours differ so the pack reads at a glance.
export const CARS = [
  { name: 'EMBER', number: 7, color: '#ffb300', stripe: '#7a4d00', roof: 'spoiler', player: true, skill: 1.0 },
  { name: 'VOLT', number: 12, color: '#e33f2f', stripe: '#ffffff', roof: 'plain', player: false, skill: 0.985 },
  { name: 'REEF', number: 23, color: '#2f7fe3', stripe: '#cfe6ff', roof: 'fin', player: false, skill: 0.97 },
  { name: 'MOSS', number: 34, color: '#37b24d', stripe: '#d3f9d8', roof: 'plain', player: false, skill: 0.96 },
  { name: 'ONYX', number: 45, color: '#9775fa', stripe: '#e5dbff', roof: 'spoiler', player: false, skill: 0.975 },
  { name: 'SURGE', number: 56, color: '#22b8cf', stripe: '#c5f6fa', roof: 'fin', player: false, skill: 0.95 },
  { name: 'CORAL', number: 67, color: '#f783ac', stripe: '#fff0f6', roof: 'plain', player: false, skill: 0.965 },
  { name: 'FROST', number: 88, color: '#f1f3f5', stripe: '#495057', roof: 'spoiler', player: false, skill: 0.94 },
];

export const CAR_LENGTH = 36;
export const CAR_WIDTH = 19;

// Countdown: 3 lights, then GO.
export const COUNTDOWN_SECONDS = 3.2;

// Race clock starts when the lights go out.
export const FINISH_WAIT_AFTER_PLAYER = 9;

// Screenshot scenes (deterministic): name -> seed.
export const SHOTS = [
  { name: 'title', seed: 3 },
  { name: 'start', seed: 5 },
  { name: 'play', seed: 7 },
  { name: 'finish', seed: 11 },
];
