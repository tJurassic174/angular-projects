import { Component, HostListener, OnDestroy, computed, signal } from '@angular/core';

type Direction = 'up' | 'down' | 'left' | 'right';
type GameState = 'ready' | 'playing' | 'paused' | 'over' | 'won';
type Point = { x: number; y: number };

const SIZE = 18;
const BLOCKER_COUNT = 3;
const INITIAL_LIVES = 3;
const TICK_MS = 140;
const THEME_STORAGE_KEY = 'snake-dark-mode';
const DIRECTIONS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

@Component({
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnDestroy {
  readonly size = SIZE;
  readonly cells = Array.from({ length: SIZE * SIZE }, (_, index) => index);
  readonly snake = signal<Point[]>(this.initialSnake());
  readonly food = signal<Point>({ x: 13, y: 8 });
  readonly blockers = signal<Set<number>>(new Set());
  readonly state = signal<GameState>('ready');
  readonly score = signal(0);
  readonly lives = signal(INITIAL_LIVES);
  readonly lifeIcons = computed(() => Array.from({ length: this.lives() }, (_, index) => index));
  readonly darkMode = signal(this.loadDarkMode());
  readonly occupied = computed(() => new Set(this.snake().map(({ x, y }) => y * SIZE + x)));
  readonly head = computed(() => this.snake()[0].y * SIZE + this.snake()[0].x);
  readonly foodCell = computed(() => this.food().y * SIZE + this.food().x);
  private direction: Direction = 'right';
  private nextDirection: Direction = 'right';
  private turnQueued = false;
  private timer: ReturnType<typeof setInterval> | undefined;

  toggleDarkMode(): void {
    const enabled = !this.darkMode();
    this.darkMode.set(enabled);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, String(enabled));
    } catch (error) {
      console.warn('Could not save the theme preference.', error);
    }
  }

  start(): void {
    this.stopTimer();
    this.snake.set(this.initialSnake());
    this.food.set({ x: 13, y: 8 });
    const unavailable = new Set([...this.occupied(), this.foodCell(), this.head() + 1]);
    const available = this.cells.filter((cell) => !unavailable.has(cell));
    const blockers = new Set<number>();
    for (let i = 0; i < BLOCKER_COUNT; i++) {
      const index = Math.floor(Math.random() * available.length);
      blockers.add(available.splice(index, 1)[0]);
    }
    this.blockers.set(blockers);
    this.score.set(0);
    this.lives.set(INITIAL_LIVES);
    this.direction = 'right';
    this.nextDirection = 'right';
    this.turnQueued = false;
    this.state.set('playing');
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  togglePause(): void {
    if (this.state() === 'playing') {
      this.stopTimer();
      this.state.set('paused');
    } else if (this.state() === 'paused') {
      this.state.set('playing');
      this.timer = setInterval(() => this.tick(), TICK_MS);
    }
  }

  turn(direction: Direction): void {
    if (this.state() !== 'playing' || this.turnQueued) return;
    const current = DIRECTIONS[this.direction];
    const next = DIRECTIONS[direction];
    if (current.x + next.x === 0 && current.y + next.y === 0) return;
    if (direction === this.direction) return;
    this.nextDirection = direction;
    this.turnQueued = true;
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const keys: Record<string, Direction> = {
      arrowup: 'up', w: 'up',
      arrowdown: 'down', s: 'down',
      arrowleft: 'left', a: 'left',
      arrowright: 'right', d: 'right',
    };
    const key = event.key.toLowerCase();
    if (keys[key]) {
      event.preventDefault();
      this.turn(keys[key]);
    } else if (key === 'p' && !event.repeat) {
      this.togglePause();
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private tick(): void {
    this.direction = this.nextDirection;
    this.turnQueued = false;
    const current = this.snake();
    const vector = DIRECTIONS[this.direction];
    const next = {
      x: (current[0].x + vector.x + SIZE) % SIZE,
      y: (current[0].y + vector.y + SIZE) % SIZE,
    };
    const eating = next.x === this.food().x && next.y === this.food().y;
    const body = eating ? current : current.slice(0, -1);
    if (this.blockers().has(next.y * SIZE + next.x) ||
      body.some((part) => part.x === next.x && part.y === next.y)) {
      this.lives.update((lives) => lives - 1);
      if (this.lives() === 0 || !this.respawn()) {
        this.stopTimer();
        this.state.set('over');
      }
      return;
    }

    const updated = [next, ...body];
    this.snake.set(updated);
    if (eating) {
      this.score.update((score) => score + 1);
      if (this.score() % 10 === 0) {
        this.addRandomBlockers(2);
      }
      if (updated.length + this.blockers().size === SIZE * SIZE) {
        this.stopTimer();
        this.state.set('won');
        return;
      }
      const occupied = new Set(updated.map(({ x, y }) => y * SIZE + x));
      const empty = this.cells.filter((cell) => !occupied.has(cell) && !this.blockers().has(cell));
      const chosen = empty[Math.floor(Math.random() * empty.length)];
      this.food.set({ x: chosen % SIZE, y: Math.floor(chosen / SIZE) });
    }
  }

  private addRandomBlockers(count: number): void {
    const occupied = new Set(this.snake().map(({ x, y }) => y * SIZE + x));
    const unavailable = new Set([...occupied, ...this.blockers(), this.foodCell()]);
    const available = this.cells.filter((cell) => !unavailable.has(cell));
    const blockers = new Set(this.blockers());

    for (let i = 0; i < count && available.length > 0; i++) {
      const index = Math.floor(Math.random() * available.length);
      blockers.add(available.splice(index, 1)[0]);
    }

    this.blockers.set(blockers);
  }

  private respawn(): boolean {
    const unavailable = new Set([...this.blockers(), this.foodCell()]);
    const candidates: Point[][] = [];

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const snake = [
          { x, y },
          { x: (x - 1 + SIZE) % SIZE, y },
          { x: (x - 2 + SIZE) % SIZE, y },
        ];
        const nextCell = (y * SIZE) + ((x + 1) % SIZE);
        if (snake.every(({ x: partX, y: partY }) => !unavailable.has(partY * SIZE + partX)) &&
          !unavailable.has(nextCell)) {
          candidates.push(snake);
        }
      }
    }

    if (candidates.length === 0) return false;
    this.snake.set(candidates[Math.floor(Math.random() * candidates.length)]);
    this.direction = 'right';
    this.nextDirection = 'right';
    this.turnQueued = false;
    return true;
  }

  private initialSnake(): Point[] {
    return [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
  }

  private loadDarkMode(): boolean {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'true';
    } catch (error) {
      console.warn('Could not load the theme preference.', error);
      return false;
    }
  }

  private stopTimer(): void {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}
