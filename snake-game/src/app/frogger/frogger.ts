import { Component, HostListener, OnDestroy, computed, signal } from '@angular/core';
import { FROG_CHARACTER } from '../constants/characters';
import { DIRECTION_BUTTONS, DIRECTION_KEYS, DIRECTION_VECTORS, Direction } from '../constants/controls';
import { FrogIcon } from '../frog-icon';
import { Header } from '../header';

type GameState = 'ready' | 'playing' | 'paused' | 'over';
type Lane = { kind: 'log' | 'lily' | 'car' | 'truck'; pattern: string; dir: 1 | -1; period: number };

const SIZE = 13;
// Timer and lane periods are measured in units of this many milliseconds.
const UNIT_MS = 100;
const MAX_FRAME_MS = 50;
const HOP_MS = 180;
const TIME_LIMIT = 300;
const CAR_COLORS: Record<number, string> = { 8: '#e0674f', 9: '#f0c23b', 10: '#4f9be0', 11: '#b07bd8' };
const HOMES = [0, 3, 6, 9, 12];
const START = { ...FROG_CHARACTER.startPosition };
// Keyed by row. A dot is empty, anything else is part of a platform or vehicle.
const LANES: Record<number, Lane> = {
  1: { kind: 'log', pattern: 'XXXX..XXXX...', dir: 1, period: 7 },
  2: { kind: 'lily', pattern: 'XX..XX..XX...', dir: -1, period: 6 },
  3: { kind: 'log', pattern: 'XXXXX...XXXX.', dir: 1, period: 5 },
  4: { kind: 'log', pattern: 'XXX..XXX..XXX', dir: 1, period: 9 },
  5: { kind: 'lily', pattern: 'XXX.XXX.XXX..', dir: -1, period: 7 },
  7: { kind: 'truck', pattern: 'XX.....XX....', dir: -1, period: 7 },
  8: { kind: 'car', pattern: 'X.......X....', dir: 1, period: 4 },
  9: { kind: 'car', pattern: 'X...X...X....', dir: -1, period: 8 },
  10: { kind: 'car', pattern: 'X.....X......', dir: 1, period: 6 },
  11: { kind: 'car', pattern: 'X....X....X..', dir: -1, period: 9 },
};
// Unbroken stretches of each pattern, including ones that wrap around the edge.
const RUNS = Object.entries(LANES).map(([row, lane]) => ({
  row: Number(row),
  lane,
  runs: [...lane.pattern].flatMap((cell, start) => {
    if (cell === '.' || lane.pattern[(start + SIZE - 1) % SIZE] !== '.') return [];
    let length = 1;
    while (lane.pattern[(start + length) % SIZE] !== '.') length++;
    return [{ start, length }];
  }),
}));
@Component({
  selector: 'app-frogger',
  imports: [Header, FrogIcon],
  styleUrls: ['../snake/snake.css', './frogger.css'],
  templateUrl: './frogger.html',
})
export class Frogger implements OnDestroy {
  readonly Math = Math;
  readonly character = FROG_CHARACTER;
  readonly directionButtons = DIRECTION_BUTTONS;
  readonly state = signal<GameState>('ready');
  readonly frog = signal<{ x: number; y: number }>(START);
  readonly hopProgress = signal<number | null>(null);
  readonly hopTransform = computed(() => {
    const progress = this.hopProgress();
    if (progress === null) return null;
    const lift = Math.sin(progress * Math.PI);
    return `translateY(${(1 - progress) * 100 - lift * 25}%) scale(${1 + lift * 0.12})`;
  });
  readonly homes = signal<Set<number>>(new Set());
  readonly lives = signal<number>(FROG_CHARACTER.initialLives);
  readonly score = signal(0);
  readonly level = signal(1);
  readonly elapsed = signal(0);
  readonly timeLeft = signal(TIME_LIMIT);
  readonly message = signal('');
  readonly lifeIcons = computed(() => Array.from({ length: this.lives() }, (_, index) => index));
  readonly tiles = computed(() =>
    Array.from({ length: SIZE * SIZE }, (_, id) => {
      const x = id % SIZE;
      const y = Math.floor(id / SIZE);
      return { id, type: this.tileType(x, y), filled: y === 0 && this.homes().has(x) };
    }),
  );
  // Everything that slides along a lane. Positions and lengths are in squares.
  readonly objects = computed(() =>
    RUNS.flatMap(({ row, lane, runs }) => {
      const shift = (lane.dir * this.elapsed()) / (this.period(lane) * UNIT_MS);
      return runs.flatMap(({ start, length }, index) => {
        const left = (((start + shift) % SIZE) + SIZE) % SIZE;
        // A second copy shows the part that has wrapped around to the other side.
        const lefts = left + length > SIZE ? [left, left - SIZE] : [left];
        return lefts.map((position, copy) => ({
          id: `${row}-${index}-${copy}`,
          kind: lane.kind,
          row,
          left: position,
          length,
          reverse: lane.dir === -1,
          color: CAR_COLORS[row],
        }));
      });
    }),
  );
  private furthestRow: number = START.y;
  private frame: number | undefined;
  private lastFrame: number | undefined;

  start(): void {
    this.stopTimer();
    this.homes.set(new Set());
    this.lives.set(FROG_CHARACTER.initialLives);
    this.score.set(0);
    this.level.set(1);
    this.elapsed.set(0);
    this.message.set('');
    this.resetFrog();
    this.resume();
  }

  togglePause(): void {
    if (this.state() === 'playing') {
      this.stopTimer();
      this.state.set('paused');
    } else if (this.state() === 'paused') {
      this.resume();
    }
  }

  hop(direction: Direction): void {
    if (this.state() !== 'playing') return;
    let x = this.frog().x + DIRECTION_VECTORS[direction].x;
    const y = this.frog().y + DIRECTION_VECTORS[direction].y;
    if (x < -0.5 || x > SIZE - 0.5 || y < 0 || y >= SIZE) return;
    // Off the river the frog lines up with the squares again.
    if (!this.isRiver(y)) x = Math.min(SIZE - 1, Math.max(0, Math.round(x)));
    this.message.set('');
    this.hopProgress.set(null);
    this.frog.set({ x, y });
    if (y === 0) {
      this.reachHome(x);
      return;
    }
    if (y < this.furthestRow) {
      this.furthestRow = y;
      this.score.update((score) => score + 10);
    }
    this.checkHazard();
    if (direction === 'up' && this.frog().y === y) this.hopProgress.set(0);
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    const direction = DIRECTION_KEYS.get(key);
    if (direction) {
      event.preventDefault();
      if (!event.repeat) this.hop(direction);
    } else if (key === 'p' && !event.repeat) {
      this.togglePause();
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private resume(): void {
    this.state.set('playing');
    this.lastFrame = undefined;
    this.frame = requestAnimationFrame(this.step);
  }

  private readonly step = (now: number): void => {
    this.frame = requestAnimationFrame(this.step);
    // Capped so a stalled or hidden tab doesn't make traffic leap forward.
    if (this.lastFrame !== undefined) this.advance(Math.min(now - this.lastFrame, MAX_FRAME_MS));
    this.lastFrame = now;
  };

  private advance(ms: number): void {
    this.hopProgress.update((progress) => {
      if (progress === null) return null;
      const next = progress + ms / HOP_MS;
      return next >= 1 ? null : next;
    });
    this.elapsed.update((elapsed) => elapsed + ms);
    this.timeLeft.update((time) => time - ms / UNIT_MS);
    if (this.timeLeft() <= 0) {
      this.loseLife('Out of time!');
      return;
    }
    const { x, y } = this.frog();
    if (this.isRiver(y)) {
      const carried = x + (LANES[y].dir * ms) / (this.period(LANES[y]) * UNIT_MS);
      if (carried < -0.5 || carried > SIZE - 0.5) {
        this.loseLife('Swept away!');
        return;
      }
      this.frog.set({ x: carried, y });
    }
    this.checkHazard();
  }

  private checkHazard(): void {
    const { x, y } = this.frog();
    if (!LANES[y]) return;
    const lane = this.objects().filter((object) => object.row === y);
    if (this.isRiver(y)) {
      const center = x + 0.5;
      if (!lane.some(({ left, length }) => center >= left && center <= left + length)) {
        this.loseLife('Splash!');
      }
    } else if (lane.some(({ left, length }) => left + 0.1 < x + 0.8 && left + length - 0.1 > x + 0.2)) {
      // Both shapes are slightly inset so only a visible touch counts.
      this.loseLife('Splat!');
    }
  }

  private reachHome(position: number): void {
    const x = Math.round(position);
    if (!HOMES.includes(x) || this.homes().has(x)) {
      this.loseLife('Missed the lily pad!');
      return;
    }
    this.score.update((score) => score + 50 + Math.floor(this.timeLeft() / 10) * 10);
    this.homes.update((homes) => new Set([...homes, x]));
    this.message.set('Safe at home!');
    if (this.homes().size === HOMES.length) {
      this.score.update((score) => score + 1000);
      this.level.update((level) => level + 1);
      this.homes.set(new Set());
      this.elapsed.set(0);
      this.message.set('Level complete!');
    }
    this.resetFrog();
  }

  private loseLife(message: string): void {
    this.message.set(message);
    this.lives.update((lives) => lives - 1);
    this.resetFrog();
    if (this.lives() === 0) {
      this.stopTimer();
      this.state.set('over');
    }
  }

  private resetFrog(): void {
    this.hopProgress.set(null);
    this.frog.set(START);
    this.timeLeft.set(TIME_LIMIT);
    this.furthestRow = START.y;
  }

  private tileType(x: number, y: number): string {
    if (y === 0) return HOMES.includes(x) ? 'home' : 'hedge';
    const lane = LANES[y];
    if (!lane) return 'grass';
    if (this.isRiver(y)) return 'water';
    if (y === 7) return 'road curb-top';
    return y === 11 ? 'road lane-line curb-bottom' : 'road lane-line';
  }

  private isRiver(y: number): boolean {
    return y >= 1 && y <= 5;
  }

  private period(lane: Lane): number {
    return Math.max(2, lane.period - this.level() + 1);
  }

  private stopTimer(): void {
    if (this.frame !== undefined) {
      cancelAnimationFrame(this.frame);
      this.frame = undefined;
    }
  }
}
