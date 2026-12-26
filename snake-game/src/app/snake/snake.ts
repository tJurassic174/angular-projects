import { Component, HostListener, OnDestroy, computed, signal } from '@angular/core';
import { SNAKE_CHARACTER } from '../constants/characters';
import { DIRECTION_BUTTONS, DIRECTION_KEYS, DIRECTION_VECTORS, Direction } from '../constants/controls';
import { Header } from '../header';

type GameState = 'ready' | 'playing' | 'paused' | 'over' | 'won';
type Point = { x: number; y: number };

const SIZE = 18;
const BLOCKER_COUNT = 3;

@Component({
  selector: 'app-snake',
  imports: [Header],
  styleUrl: './snake.css',
  templateUrl: './snake.html',
})
export class Snake implements OnDestroy {
  readonly size = SIZE;
  readonly character = SNAKE_CHARACTER;
  readonly directionButtons = DIRECTION_BUTTONS;
  readonly cells = Array.from({ length: SIZE * SIZE }, (_, index) => index);
  readonly snake = signal<Point[]>(this.initialSnake());
  readonly food = signal<Point>({ x: 13, y: 8 });
  readonly blockers = signal<Set<number>>(new Set());
  readonly state = signal<GameState>('ready');
  readonly score = signal(0);
  readonly lives = signal<number>(SNAKE_CHARACTER.initialLives);
  readonly lifeIcons = computed(() => Array.from({ length: this.lives() }, (_, index) => index));
  readonly occupied = computed(() => new Set(this.snake().map(({ x, y }) => y * SIZE + x)));
  readonly head = computed(() => this.snake()[0].y * SIZE + this.snake()[0].x);
  readonly foodCell = computed(() => this.food().y * SIZE + this.food().x);
  private direction: Direction = SNAKE_CHARACTER.initialDirection;
  private nextDirection: Direction = SNAKE_CHARACTER.initialDirection;
  private turnQueued = false;
  private timer: ReturnType<typeof setInterval> | undefined;

  start(): void {
    this.stopTimer();
    this.snake.set(this.initialSnake());
    this.food.set({ x: 13, y: 8 });
    const head = this.snake()[0];
    const initialVector = DIRECTION_VECTORS[SNAKE_CHARACTER.initialDirection];
    const nextX = (head.x + initialVector.x + SIZE) % SIZE;
    const nextY = (head.y + initialVector.y + SIZE) % SIZE;
    const unavailable = new Set([...this.occupied(), this.foodCell(), nextY * SIZE + nextX]);
    const available = this.cells.filter((cell) => !unavailable.has(cell));
    const blockers = new Set<number>();
    for (let i = 0; i < BLOCKER_COUNT; i++) {
      const index = Math.floor(Math.random() * available.length);
      blockers.add(available.splice(index, 1)[0]);
    }
    this.blockers.set(blockers);
    this.score.set(0);
    this.lives.set(SNAKE_CHARACTER.initialLives);
    this.direction = SNAKE_CHARACTER.initialDirection;
    this.nextDirection = SNAKE_CHARACTER.initialDirection;
    this.turnQueued = false;
    this.state.set('playing');
    this.timer = setInterval(() => this.tick(), SNAKE_CHARACTER.moveIntervalMs);
  }

  togglePause(): void {
    if (this.state() === 'playing') {
      this.stopTimer();
      this.state.set('paused');
    } else if (this.state() === 'paused') {
      this.state.set('playing');
      this.timer = setInterval(() => this.tick(), SNAKE_CHARACTER.moveIntervalMs);
    }
  }

  turn(direction: Direction): void {
    if (this.state() !== 'playing' || this.turnQueued) return;
    const current = DIRECTION_VECTORS[this.direction];
    const next = DIRECTION_VECTORS[direction];
    if (current.x + next.x === 0 && current.y + next.y === 0) return;
    if (direction === this.direction) return;
    this.nextDirection = direction;
    this.turnQueued = true;
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    const direction = DIRECTION_KEYS.get(key);
    if (direction) {
      event.preventDefault();
      this.turn(direction);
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
    const vector = DIRECTION_VECTORS[this.direction];
    const next = {
      x: (current[0].x + vector.x + SIZE) % SIZE,
      y: (current[0].y + vector.y + SIZE) % SIZE,
    };
    const eating = next.x === this.food().x && next.y === this.food().y;
    const body = eating ? current : current.slice(0, -1);
    const nextCell = next.y * SIZE + next.x;
    const crashed = this.blockers().has(nextCell) ||
      body.some((part) => part.x === next.x && part.y === next.y);
    if (crashed && this.lives() === 0) {
      this.stopTimer();
      this.state.set('over');
      return;
    }

    let updated = [next, ...body];
    if (crashed) {
      this.lives.update((lives) => lives - 1);
      // Moving on (smashing the brick or passing over the tail) avoids losing another life to the same crash.
      this.blockers.update((blockers) => new Set([...blockers].filter((cell) => cell !== nextCell)));
      updated = updated.slice(0, Math.ceil(current.length / 2));
    }
    this.snake.set(updated);
    if (eating) {
      this.score.update((score) => score + 1);
      if (this.score() % SNAKE_CHARACTER.pointsPerLife === 0) {
        this.lives.update((lives) => lives + 1);
      }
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

  private initialSnake(): Point[] {
    return SNAKE_CHARACTER.initialBody.map((part) => ({ ...part }));
  }

  private stopTimer(): void {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}
