import { Component, HostListener, OnDestroy, computed, signal } from '@angular/core';
import { PACMAN_CHARACTER, PACMAN_GHOSTS } from '../constants/characters';
import { DIRECTION_BUTTONS, DIRECTION_KEYS, DIRECTION_VECTORS, Direction } from '../constants/controls';
import { Header } from '../header';

type GameState = 'ready' | 'playing' | 'paused' | 'over';
type Point = { x: number; y: number };
type Ghost = { id: number; position: Point; direction: Direction; respawn: number };
type Motion = { from: Point; to: Point; started: number; duration: number };

const MAZE = [
  '###################',
  '#o...............o#',
  '#.###.###.###.###.#',
  '#.................#',
  '#.###.#.#####.#.###',
  '#.....#...#...#...#',
  '#####.###.#.###.#.#',
  '#.....#.........#.#',
  '#.###.#.##.##.#.#.#',
  '#...#...123...#...#',
  '###.#.#.##.##.#.###',
  '#...#.#...4...#...#',
  '#.###.###.#.###.#.#',
  '#.........#.....#.#',
  '#.###.###.###.###.#',
  '#o..#....P....#..o#',
  '###.#.#.###.#.#.###',
  '#.....#.....#.....#',
  '###################',
];
const SIZE = MAZE.length;
const TICK_MS = PACMAN_CHARACTER.moveIntervalMs;
const START: Point = { ...PACMAN_CHARACTER.startPosition };
const GHOST_STARTS: Point[] = PACMAN_GHOSTS.starts.map(({ position }) => ({ ...position }));
const DIRECTIONS: Direction[] = ['up', 'left', 'down', 'right'];
const OPPOSITE: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const same = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;
const key = (point: Point): number => point.y * SIZE + point.x;

@Component({
  selector: 'app-pacman',
  imports: [Header],
  styleUrls: ['../snake/snake.css', './pacman.css'],
  templateUrl: './pacman.html',
})
export class Pacman implements OnDestroy {
  readonly size = SIZE;
  readonly character = PACMAN_CHARACTER;
  readonly ghostCharacter = PACMAN_GHOSTS;
  readonly directionButtons = DIRECTION_BUTTONS;
  readonly state = signal<GameState>('ready');
  readonly player = signal<Point>(START);
  readonly direction = signal<Direction>(PACMAN_CHARACTER.initialDirection);
  readonly ghosts = signal<Ghost[]>(this.initialGhosts());
  readonly displayedPlayer = signal<Point>(START);
  readonly displayedGhosts = signal<Point[]>(GHOST_STARTS);
  readonly pellets = signal<Set<number>>(this.initialPellets());
  readonly powerTicks = signal(0);
  readonly score = signal(0);
  readonly lives = signal<number>(PACMAN_CHARACTER.initialLives);
  readonly level = signal(1);
  readonly message = signal('');
  readonly lifeIcons = computed(() => Array.from({ length: this.lives() }, (_, i) => i));
  readonly cells = MAZE.flatMap((row, y) => [...row].map((cell, x) => ({
    id: key({ x, y }), wall: cell === '#', power: cell === 'o',
  })));
  private nextDirection: Direction = PACMAN_CHARACTER.initialDirection;
  private ticks = 0;
  private ghostsEaten = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private animationFrame: number | undefined;
  private playerMotion: Motion | undefined;
  private ghostMotions = new Map<number, Motion>();
  private pausedAt: number | undefined;
  private positionVersion = 0;

  start(): void {
    this.stopTimer();
    this.score.set(0);
    this.lives.set(PACMAN_CHARACTER.initialLives);
    this.level.set(1);
    this.pellets.set(this.initialPellets());
    this.message.set('');
    this.resetPositions();
    this.resume();
  }

  togglePause(): void {
    if (this.state() === 'playing') {
      this.pausedAt = performance.now();
      this.updateAnimation(this.pausedAt);
      this.stopTimer();
      this.state.set('paused');
    } else if (this.state() === 'paused') {
      this.resume();
    }
  }

  turn(direction: Direction): void {
    if (this.state() === 'playing') this.nextDirection = direction;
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

  private resume(): void {
    if (this.pausedAt !== undefined) {
      const pausedDuration = performance.now() - this.pausedAt;
      if (this.playerMotion) this.playerMotion.started += pausedDuration;
      for (const motion of this.ghostMotions.values()) motion.started += pausedDuration;
      this.pausedAt = undefined;
    }
    this.state.set('playing');
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.scheduleAnimation();
  }

  private tick(): void {
    const previousPlayer = this.player();
    const previousGhosts = this.ghosts();
    const positionVersion = this.positionVersion;
    this.advanceGame();
    if (positionVersion !== this.positionVersion) return;

    const now = performance.now();
    if (!same(previousPlayer, this.player())) {
      this.playerMotion = { from: previousPlayer, to: this.player(), started: now, duration: TICK_MS };
      this.displayedPlayer.set(previousPlayer);
    }
    const displayedGhosts = [...this.displayedGhosts()];
    for (const ghost of this.ghosts()) {
      const previous = previousGhosts.find((item) => item.id === ghost.id);
      if (!previous || (previous.respawn === 0 && ghost.respawn > 0)) {
        this.ghostMotions.delete(ghost.id);
        displayedGhosts[ghost.id] = ghost.position;
      } else if (!same(previous.position, ghost.position)) {
        this.ghostMotions.set(ghost.id, {
          from: previous.position, to: ghost.position, started: now, duration: TICK_MS * PACMAN_GHOSTS.moveEveryTicks,
        });
        displayedGhosts[ghost.id] = previous.position;
      }
    }
    this.displayedGhosts.set(displayedGhosts);
    this.scheduleAnimation();
  }

  private advanceGame(): void {
    this.ticks++;
    if (this.powerTicks() > 0) this.powerTicks.update((ticks) => ticks - 1);
    if (this.canMove(this.player(), this.nextDirection)) this.direction.set(this.nextDirection);
    if (this.canMove(this.player(), this.direction())) {
      this.player.set(this.move(this.player(), this.direction()));
    }

    const position = this.player();
    const cell = key(position);
    if (this.pellets().has(cell)) {
      this.pellets.update((pellets) => {
        const remaining = new Set(pellets);
        remaining.delete(cell);
        return remaining;
      });
      if (MAZE[position.y][position.x] === 'o') {
        this.powerTicks.set(PACMAN_CHARACTER.powerTicks);
        this.ghostsEaten = 0;
        this.score.update((score) => score + 50);
      } else {
        this.score.update((score) => score + 10);
      }
    }

    if (this.resolveCollisions()) return;
    if (this.pellets().size === 0) {
      this.level.update((level) => level + 1);
      this.pellets.set(this.initialPellets());
      this.resetPositions();
      this.message.set('Maze cleared! Next level.');
      return;
    }

    this.ghosts.update((ghosts) => ghosts.map((ghost) => {
      if (ghost.respawn > 0) return { ...ghost, respawn: ghost.respawn - 1 };
      if (this.ticks % PACMAN_GHOSTS.moveEveryTicks !== 0) return ghost;
      return this.moveGhost(ghost);
    }));
    this.resolveCollisions();
  }

  private resolveCollisions(): boolean {
    const collisions = this.ghosts().filter((ghost) => ghost.respawn === 0 && same(ghost.position, this.player()));
    if (collisions.length === 0) return false;
    if (this.powerTicks() > 0) {
      const eaten = new Set(collisions.map((ghost) => ghost.id));
      for (const ghost of collisions) {
        this.score.update((score) => score + 200 * 2 ** Math.min(this.ghostsEaten, 3));
        this.ghostsEaten++;
      }
      this.ghosts.update((ghosts) => ghosts.map((ghost) => eaten.has(ghost.id)
        ? { ...ghost, position: GHOST_STARTS[ghost.id], respawn: PACMAN_GHOSTS.respawnTicks }
        : ghost));
      this.message.set(`${PACMAN_GHOSTS.name} caught!`);
      return false;
    }
    this.lives.update((lives) => lives - 1);
    this.resetPositions();
    if (this.lives() === 0) {
      this.stopTimer();
      this.state.set('over');
      this.message.set('Game over!');
    } else {
      this.message.set('Caught! Try again.');
    }
    return true;
  }

  private moveGhost(ghost: Ghost): Ghost {
    const options = DIRECTIONS.filter((direction) => this.canMove(ghost.position, direction));
    const forward = options.filter((direction) => direction !== OPPOSITE[ghost.direction]);
    const choices = forward.length ? forward : options;
    if (!choices.length) return ghost;
    const player = this.player();
    const vector = DIRECTION_VECTORS[this.direction()];
    const target = ghost.id % 2 === 0 ? player : {
      x: player.x + vector.x * PACMAN_GHOSTS.targetLookahead,
      y: player.y + vector.y * PACMAN_GHOSTS.targetLookahead,
    };
    const distance = (direction: Direction): number => {
      const next = this.move(ghost.position, direction);
      return Math.abs(next.x - target.x) + Math.abs(next.y - target.y);
    };
    choices.sort((a, b) => this.powerTicks() > 0 ? distance(b) - distance(a) : distance(a) - distance(b));
    const direction = choices[0];
    return { ...ghost, position: this.move(ghost.position, direction), direction };
  }

  private move(point: Point, direction: Direction): Point {
    const vector = DIRECTION_VECTORS[direction];
    return { x: point.x + vector.x, y: point.y + vector.y };
  }

  private canMove(point: Point, direction: Direction): boolean {
    const next = this.move(point, direction);
    return MAZE[next.y]?.[next.x] !== undefined && MAZE[next.y][next.x] !== '#';
  }

  private initialPellets(): Set<number> {
    return new Set(this.cellsForPellets());
  }

  private cellsForPellets(): number[] {
    return MAZE.flatMap((row, y) => [...row].flatMap((cell, x) =>
      cell === '.' || cell === 'o' ? [key({ x, y })] : []));
  }

  private initialGhosts(): Ghost[] {
    return PACMAN_GHOSTS.starts.map(({ direction }, id) => ({ id, position: GHOST_STARTS[id], direction, respawn: 0 }));
  }

  private resetPositions(): void {
    this.positionVersion++;
    this.player.set(START);
    this.direction.set(PACMAN_CHARACTER.initialDirection);
    this.nextDirection = PACMAN_CHARACTER.initialDirection;
    this.ghosts.set(this.initialGhosts());
    this.powerTicks.set(0);
    this.ghostsEaten = 0;
    this.ticks = 0;
    this.playerMotion = undefined;
    this.ghostMotions.clear();
    this.pausedAt = undefined;
    this.displayedPlayer.set(START);
    this.displayedGhosts.set([...GHOST_STARTS]);
  }

  private scheduleAnimation(): void {
    if (this.animationFrame !== undefined || (!this.playerMotion && this.ghostMotions.size === 0)) return;
    this.animationFrame = requestAnimationFrame(() => {
      this.animationFrame = undefined;
      this.updateAnimation(performance.now());
      this.scheduleAnimation();
    });
  }

  private updateAnimation(now: number): void {
    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const interpolate = (motion: Motion): Point => {
      const progress = reducedMotion ? 1 : Math.min(1, Math.max(0, (now - motion.started) / motion.duration));
      return {
        x: motion.from.x + (motion.to.x - motion.from.x) * progress,
        y: motion.from.y + (motion.to.y - motion.from.y) * progress,
      };
    };
    if (this.playerMotion) {
      this.displayedPlayer.set(interpolate(this.playerMotion));
      if (reducedMotion || now - this.playerMotion.started >= this.playerMotion.duration) this.playerMotion = undefined;
    }
    if (this.ghostMotions.size) {
      const displayedGhosts = [...this.displayedGhosts()];
      for (const [id, motion] of this.ghostMotions) {
        displayedGhosts[id] = interpolate(motion);
        if (reducedMotion || now - motion.started >= motion.duration) this.ghostMotions.delete(id);
      }
      this.displayedGhosts.set(displayedGhosts);
    }
  }

  private stopTimer(): void {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    if (this.animationFrame !== undefined) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = undefined;
    }
  }
}
