import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../app.routes';
import { Pacman } from './pacman';

describe('Pacman', () => {
  let game: Pacman;

  beforeEach(() => {
    vi.useFakeTimers();
    game = TestBed.runInInjectionContext(() => new Pacman());
    game.start();
  });

  afterEach(() => {
    game.ngOnDestroy();
    vi.useRealTimers();
  });

  it('makes every pellet reachable from the starting position', () => {
    const available = new Set(game.cells.filter((cell) => !cell.wall).map((cell) => cell.id));
    const start = 15 * game.size + 9;
    const visited = new Set([start]);
    const queue = [start];
    for (const cell of queue) {
      const x = cell % game.size;
      const y = Math.floor(cell / game.size);
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nextX = x + dx;
        const nextY = y + dy;
        const next = nextY * game.size + nextX;
        if (nextX >= 0 && nextX < game.size && nextY >= 0 && nextY < game.size && available.has(next) && !visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    expect([...game.pellets()].every((pellet) => visited.has(pellet))).toBe(true);
  });

  it('collects pellets and takes a queued turn when the path opens', () => {
    game.ghosts.set([]);
    vi.advanceTimersByTime(150);
    game.turn('up');
    vi.advanceTimersByTime(450);
    expect(game.player()).toEqual({ x: 5, y: 15 });
    expect(game.score()).toBe(40);
    vi.advanceTimersByTime(150);
    expect(game.player()).toEqual({ x: 5, y: 14 });
  });

  it('eats a ghost on a power pellet and does not eat it again while it respawns', () => {
    game.player.set({ x: 2, y: 1 });
    game.ghosts.set([{ id: 0, position: { x: 1, y: 1 }, direction: 'left', respawn: 0 }]);
    game.turn('left');
    vi.advanceTimersByTime(150);
    expect(game.score()).toBe(250);
    expect(game.powerTicks()).toBeGreaterThan(0);
    expect(game.ghosts()[0].respawn).toBeGreaterThan(0);
    vi.advanceTimersByTime(150);
    expect(game.score()).toBe(250);
  });

  it('loses only one life on collision and retains collected pellets', () => {
    game.player.set({ x: 2, y: 3 });
    game.ghosts.set([{ id: 0, position: { x: 1, y: 3 }, direction: 'left', respawn: 0 }]);
    game.turn('left');
    vi.advanceTimersByTime(150);
    expect(game.lives()).toBe(2);
    expect(game.player()).toEqual({ x: 9, y: 15 });
    expect(game.pellets().has(3 * game.size + 1)).toBe(false);
    expect(game.state()).toBe('playing');
  });

  it('detects ghosts moving onto the player and ends on the last life', () => {
    game.lives.set(1);
    game.player.set({ x: 1, y: 3 });
    game.ghosts.set([{ id: 0, position: { x: 2, y: 3 }, direction: 'left', respawn: 0 }]);
    game.turn('left');
    vi.advanceTimersByTime(300);
    expect(game.lives()).toBe(0);
    expect(game.state()).toBe('over');
    const score = game.score();
    vi.advanceTimersByTime(1000);
    expect(game.score()).toBe(score);
  });

  it('pauses movement and power time', () => {
    game.ghosts.set([]);
    game.powerTicks.set(10);
    game.togglePause();
    vi.advanceTimersByTime(1000);
    expect(game.player()).toEqual({ x: 9, y: 15 });
    expect(game.powerTicks()).toBe(10);
    game.togglePause();
    vi.advanceTimersByTime(150);
    expect(game.powerTicks()).toBe(9);
  });

  it('animates between cells and freezes the animation while paused', () => {
    game.ghosts.set([]);
    vi.advanceTimersByTime(150);
    expect(game.player()).toEqual({ x: 8, y: 15 });
    expect(game.displayedPlayer()).toEqual({ x: 9, y: 15 });

    vi.advanceTimersByTime(64);
    expect(game.displayedPlayer().x).toBeLessThan(9);
    expect(game.displayedPlayer().x).toBeGreaterThan(8);
    game.togglePause();
    const pausedPosition = game.displayedPlayer().x;
    vi.advanceTimersByTime(1000);
    expect(game.displayedPlayer().x).toBe(pausedPosition);

    game.togglePause();
    vi.advanceTimersByTime(48);
    expect(game.displayedPlayer().x).toBeLessThan(pausedPosition);
    expect(game.displayedPlayer().x).toBeGreaterThan(8);
  });

  it('animates ghosts and snaps positions back after a collision', () => {
    game.player.set({ x: 1, y: 3 });
    game.ghosts.set([{ id: 0, position: { x: 4, y: 3 }, direction: 'left', respawn: 0 }]);
    game.turn('left');
    vi.advanceTimersByTime(300);
    expect(game.displayedGhosts()[0]).toEqual({ x: 4, y: 3 });
    vi.advanceTimersByTime(144);
    expect(game.displayedGhosts()[0].x).toBeLessThan(4);
    expect(game.displayedGhosts()[0].x).toBeGreaterThan(3);
    vi.advanceTimersByTime(456);
    expect(game.lives()).toBe(2);
    expect(game.displayedPlayer()).toEqual({ x: 9, y: 15 });
    expect(game.displayedGhosts()[0]).toEqual({ x: 8, y: 9 });
  });

  it('starts a new level after collecting the last pellet', () => {
    game.ghosts.set([]);
    game.player.set({ x: 2, y: 1 });
    game.pellets.set(new Set([game.size + 1]));
    game.turn('left');
    vi.advanceTimersByTime(150);
    expect(game.level()).toBe(2);
    expect(game.score()).toBe(50);
    expect(game.pellets().size).toBeGreaterThan(1);
    expect(game.player()).toEqual({ x: 9, y: 15 });
    expect(game.powerTicks()).toBe(0);
  });

  it('opens from the home page', async () => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('a[href="/pacman"]')!.click();
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement!.querySelectorAll('.maze-cell')).toHaveLength(361);
  });
});
