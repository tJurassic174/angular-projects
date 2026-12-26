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
