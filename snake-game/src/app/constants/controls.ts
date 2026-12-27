export const DIRECTION_VECTORS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
} as const;

export type Direction = keyof typeof DIRECTION_VECTORS;

export const DIRECTION_KEYS: ReadonlyMap<string, Direction> = new Map([
  ['arrowup', 'up'], ['w', 'up'],
  ['arrowdown', 'down'], ['s', 'down'],
  ['arrowleft', 'left'], ['a', 'left'],
  ['arrowright', 'right'], ['d', 'right'],
]);

export const DIRECTION_BUTTONS: readonly { direction: Direction; symbol: string }[] = [
  { direction: 'up', symbol: '↑' },
  { direction: 'left', symbol: '←' },
  { direction: 'down', symbol: '↓' },
  { direction: 'right', symbol: '→' },
];

export type DuelPlayer = 0 | 1;
export type DuelAction = Extract<Direction, 'left' | 'right'> | 'block' | 'jump' | 'punch' | 'kick';

export const DUEL_ABILITY_KEYS = ['q', 'w', 'e', 'r', 't'] as const;

export const DUEL_KEYS: ReadonlyMap<string, { player: DuelPlayer; action: DuelAction }> = new Map([
  ['a', { player: 0, action: 'left' }], ['d', { player: 0, action: 'right' }],
  [' ', { player: 0, action: 'jump' }], ['s', { player: 0, action: 'block' }],
  ['f', { player: 0, action: 'punch' }], ['g', { player: 0, action: 'kick' }],
  ['arrowleft', { player: 1, action: 'left' }], ['arrowright', { player: 1, action: 'right' }],
  ['arrowup', { player: 1, action: 'jump' }], ['arrowdown', { player: 1, action: 'block' }],
  ['k', { player: 1, action: 'punch' }], ['l', { player: 1, action: 'kick' }],
]);

export const DUEL_MOUSE_BUTTONS: ReadonlyMap<number, { player: DuelPlayer; action: DuelAction }> = new Map([
  [0, { player: 0, action: 'punch' }],
  [2, { player: 0, action: 'block' }],
]);

export const DUEL_BUTTONS: readonly { action: DuelAction; label: string }[] = [
  { action: 'left', label: 'Left' }, { action: 'right', label: 'Right' },
  { action: 'jump', label: 'Jump' }, { action: 'block', label: 'Block' },
  { action: 'punch', label: 'Punch' }, { action: 'kick', label: 'Kick' },
];
