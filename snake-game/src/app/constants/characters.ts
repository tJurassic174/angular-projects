export const SNAKE_CHARACTER = {
  name: 'snake',
  initialLives: 0,
  initialDirection: 'right',
  initialBody: [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }],
  moveIntervalMs: 140,
  pointsPerLife: 8,
} as const;

export const FROG_CHARACTER = {
  name: 'frog',
  initialLives: 3,
  startPosition: { x: 6, y: 12 },
} as const;

export const PACMAN_CHARACTER = {
  name: 'Pac-Man',
  initialLives: 3,
  startPosition: { x: 9, y: 15 },
  initialDirection: 'left',
  moveIntervalMs: 150,
  powerTicks: 48,
} as const;

export const PACMAN_GHOSTS = {
  name: 'Ghost',
  starts: [
    { position: { x: 8, y: 9 }, direction: 'left' },
    { position: { x: 9, y: 9 }, direction: 'right' },
    { position: { x: 10, y: 9 }, direction: 'left' },
    { position: { x: 10, y: 11 }, direction: 'right' },
  ],
  moveEveryTicks: 2,
  respawnTicks: 8,
  targetLookahead: 3,
} as const;

export const DUEL_FIGHTERS = [
  {
    id: 'rook', name: 'Rook', suit: '#d76677', suitDark: '#793b52', trim: '#f2a0a9', healthColor: '#e87983',
    backstory: 'A Shaolin monk trained in martial combat, Rook enters the arena to test his discipline beyond the monastery walls.',
  },
  {
    id: 'flux', name: 'Flux', suit: '#55a9cd', suitDark: '#315979', trim: '#a4d8e6', healthColor: '#70c4e5',
    backstory: 'Former special forces, Flux now works as a mercenary, relying on tactical skill and adaptability.',
  },
  {
    id: 'ember', name: 'Ember', suit: '#d67a42', suitDark: '#88452d', trim: '#ffd199', healthColor: '#f4a96b',
    backstory: 'A witch devoted to fire magic, Ember seeks to master her flames under pressure.',
  },
  {
    id: 'vesper', name: 'Vesper', suit: '#9570bb', suitDark: '#523a75', trim: '#d3b6ef', healthColor: '#bc9add',
    backstory: 'A cunning thief, Vesper uses sleight of hand and misdirection to stay one step ahead.',
  },
] as const;

export const DUEL_START_POSITIONS = [
  { x: 30, y: 0, facing: 'right' },
  { x: 70, y: 0, facing: 'left' },
] as const;

export const DUEL_FIGHTER_STATS = {
  maxHealth: 100,
  moveSpeed: 24,
  jumpSpeed: 42,
  attackMoveMultiplier: 0.4,
  verticalHitRange: 12,
  blockedDamage: 2,
  hitStunMs: 220,
  attacks: {
    punch: { duration: 400, start: 100, end: 250, range: 14, damage: 8 },
    kick: { duration: 650, start: 180, end: 390, range: 18, damage: 13 },
  },
} as const;
