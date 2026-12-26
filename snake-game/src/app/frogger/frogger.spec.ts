import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../app.routes';
import { Frogger } from './frogger';

describe('Frogger', () => {
  let game: Frogger;

  beforeEach(() => {
    vi.useFakeTimers();
    game = TestBed.runInInjectionContext(() => new Frogger());
    game.start();
  });

  afterEach(() => {
    game.ngOnDestroy();
    vi.useRealTimers();
  });

  it('loses a life when hit by a car', () => {
    game.frog.set({ x: 0, y: 12 });
    game.hop('up');
    expect(game.lives()).toBe(2);
    expect(game.message()).toBe('Splat!');
    expect(game.frog()).toEqual({ x: 6, y: 12 });
    expect(game.hopProgress()).toBeNull();
  });

  it('animates forward hops and restarts the animation on another hop', () => {
    game.frog.set({ x: 2, y: 12 });
    game.hop('up');
    expect(game.frog()).toEqual({ x: 2, y: 11 });
    expect(game.hopProgress()).toBe(0);
    expect(game.hopTransform()).toContain('translateY(100%)');

    vi.advanceTimersByTime(80);
    expect(game.hopProgress()).toBeGreaterThan(0);
    game.hop('up');
    expect(game.frog()).toEqual({ x: 2, y: 10 });
    expect(game.hopProgress()).toBe(0);

    vi.advanceTimersByTime(200);
    expect(game.hopProgress()).toBeNull();
    expect(game.hopTransform()).toBeNull();
  });

  it('freezes the hop when paused and clears it on a sideways move', () => {
    game.frog.set({ x: 2, y: 12 });
    game.hop('up');
    vi.advanceTimersByTime(48);
    game.togglePause();
    const progress = game.hopProgress();
    vi.advanceTimersByTime(500);
    expect(game.hopProgress()).toBe(progress);
    game.togglePause();
    game.hop('right');
    expect(game.hopProgress()).toBeNull();
  });

  it('clears the hop when a frog reaches home', () => {
    game.frog.set({ x: 6, y: 2 });
    game.hop('up');
    expect(game.hopProgress()).toBe(0);
    game.hop('up');
    expect(game.homes().has(6)).toBe(true);
    expect(game.hopProgress()).toBeNull();
    expect(game.frog()).toEqual({ x: 6, y: 12 });
  });

  it('faces traffic the way it drives', () => {
    const truck = game.objects().find((object) => object.kind === 'truck');
    expect(truck).toMatchObject({ row: 7, left: 0, length: 2, reverse: true });
  });

  it('glides traffic by fractions of a square', () => {
    const car = () => game.objects().find((object) => object.id === '8-0-0')!.left;
    vi.advanceTimersByTime(100);
    expect(car()).toBeGreaterThan(0);
    expect(car()).toBeLessThan(0.5);
  });

  it('drowns in open water but rides a log', () => {
    game.frog.set({ x: 4, y: 2 });
    game.hop('up');
    expect(game.message()).toBe('Splash!');

    game.frog.set({ x: 0, y: 2 });
    game.hop('up');
    vi.advanceTimersByTime(1400);
    expect(game.frog().x).toBeGreaterThan(1.8);
    expect(game.frog().x).toBeLessThanOrEqual(2);
    expect(game.lives()).toBe(2);
  });

  it('advances a level after the last lily pad is filled', () => {
    game.homes.set(new Set([0, 3, 9, 12]));
    game.frog.set({ x: 6, y: 1 });
    game.hop('up');
    expect(game.level()).toBe(2);
    expect(game.homes().size).toBe(0);
    expect(game.lives()).toBe(3);
  });

  it('ends the game when time runs out on the last life', () => {
    game.lives.set(1);
    vi.advanceTimersByTime(31_000);
    expect(game.state()).toBe('over');
  });

  it('opens from the frog icon on the home page', async () => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('a[href="/frogger"]')!.click();
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement!.querySelectorAll('.tile')).toHaveLength(169);
  });
});
