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
    id: 'rook', name: 'Rook', suit: '#f7f6f0', suitDark: '#c7ccd0', trim: '#e87819', healthColor: '#e87983',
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
  jumpSpeed: 75,
  attackMoveMultiplier: 0.4,
  verticalHitRange: 12,
  blockHealth: 20,
  blockCooldownMs: 10000,
  hitStunMs: 220,
  attacks: {
    punch: { duration: 400, start: 100, end: 250, range: 14, damage: 8 },
    kick: { duration: 650, start: 180, end: 390, range: 18, damage: 13 },
  },
} as const;

export const DUEL_ABILITY_SLOTS = [0, 1, 2, 3, 4] as const;
export type DuelAbilitySlot = typeof DUEL_ABILITY_SLOTS[number];
export type DuelAttackAbility = {
  type: 'attack';
  name: string;
  description: string;
  kind: 'punch' | 'kick';
  duration: number;
  start: number;
  end: number;
  range: number;
  damage: number;
  stunMs?: number;
  push?: number;
};
export type DuelAbility = DuelAttackAbility | {
  type: 'heal' | 'guard' | 'haste';
  name: string;
  description: string;
  amount: number;
};
type DuelAbilitySet = readonly [DuelAbility, DuelAbility, DuelAbility, DuelAbility, DuelAbility];

export const DUEL_ABILITY_COOLDOWN_MS = 5000;
export const DUEL_ABILITIES: Record<typeof DUEL_FIGHTERS[number]['id'], DuelAbilitySet> = {
  rook: [
    { type: 'attack', name: 'Kick', description: 'The normal kick: 13 damage.', kind: 'kick', ...DUEL_FIGHTER_STATS.attacks.kick },
    { type: 'attack', name: 'Stone Palm', description: 'A powerful palm strike: 14 damage.', kind: 'punch', ...DUEL_FIGHTER_STATS.attacks.punch, damage: 14 },
    { type: 'attack', name: 'Sweeping Kick', description: 'A kick that stuns longer: 10 damage.', kind: 'kick', ...DUEL_FIGHTER_STATS.attacks.kick, damage: 10, stunMs: 450 },
    { type: 'guard', name: 'Iron Guard', description: 'Halves unblocked damage for 3 seconds.', amount: 3000 },
    { type: 'heal', name: 'Inner Focus', description: 'Restore 10 health.', amount: 10 },
  ],
  flux: [
    { type: 'attack', name: 'Tactical Jab', description: 'A precise strike: 10 damage.', kind: 'punch', ...DUEL_FIGHTER_STATS.attacks.punch, damage: 10 },
    { type: 'attack', name: 'Shock Kick', description: 'A kick that stuns longer: 11 damage.', kind: 'kick', ...DUEL_FIGHTER_STATS.attacks.kick, damage: 11, stunMs: 450 },
    { type: 'attack', name: 'Impact Strike', description: 'A heavy strike that pushes back: 12 damage.', kind: 'punch', ...DUEL_FIGHTER_STATS.attacks.punch, damage: 12, push: 5 },
    { type: 'guard', name: 'Armor Up', description: 'Halves unblocked damage for 3 seconds.', amount: 3000 },
    { type: 'haste', name: 'Adrenaline', description: 'Move 50% faster for 3 seconds.', amount: 3000 },
  ],
  ember: [
    { type: 'attack', name: 'Cinder Strike', description: 'A close-range flame strike: 10 damage.', kind: 'punch', ...DUEL_FIGHTER_STATS.attacks.punch, damage: 10 },
    { type: 'attack', name: 'Flame Arc', description: 'A longer-reaching kick: 12 damage.', kind: 'kick', ...DUEL_FIGHTER_STATS.attacks.kick, range: 21, damage: 12 },
    { type: 'attack', name: 'Blazing Palm', description: 'A powerful flame strike: 15 damage.', kind: 'punch', ...DUEL_FIGHTER_STATS.attacks.punch, damage: 15 },
    { type: 'guard', name: 'Flame Ward', description: 'Halves unblocked damage for 3 seconds.', amount: 3000 },
    { type: 'heal', name: 'Rekindle', description: 'Restore 10 health.', amount: 10 },
  ],
  vesper: [
    { type: 'attack', name: 'Quick Strike', description: 'A swift strike: 10 damage.', kind: 'punch', ...DUEL_FIGHTER_STATS.attacks.punch, damage: 10 },
    { type: 'attack', name: 'Shadow Kick', description: 'A kick that stuns longer: 11 damage.', kind: 'kick', ...DUEL_FIGHTER_STATS.attacks.kick, damage: 11, stunMs: 450 },
    { type: 'attack', name: 'Feinting Blow', description: 'A surprise strike that pushes back: 12 damage.', kind: 'punch', ...DUEL_FIGHTER_STATS.attacks.punch, damage: 12, push: 5 },
    { type: 'guard', name: 'Smoke Veil', description: 'Halves unblocked damage for 3 seconds.', amount: 3000 },
    { type: 'haste', name: 'Quickstep', description: 'Move 50% faster for 3 seconds.', amount: 3000 },
  ],
};
