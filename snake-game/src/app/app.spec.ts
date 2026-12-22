import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app';

describe('Snake', () => {
  let app: App;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    app = new App();
  });

  afterEach(() => {
    app.ngOnDestroy();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('grows and places food on an empty cell after eating', () => {
    app.start();
    vi.advanceTimersByTime(5 * 140);
    expect(app.score()).toBe(1);
    expect(app.snake()).toHaveLength(4);
    expect(app.food()).toEqual({ x: 3, y: 0 });
    expect(app.occupied().has(app.foodCell())).toBe(false);
    expect(app.blockers().has(app.foodCell())).toBe(false);
  });

  it.each([9, 19])('adds two random blockers when the score reaches %i', (score) => {
    app.start();
    app.score.set(score);
    app.snake.set([{ x: 4, y: 5 }]);
    app.food.set({ x: 5, y: 5 });
    const blockersBefore = new Set(app.blockers());

    vi.advanceTimersByTime(140);

    expect(app.score()).toBe(score + 1);
    expect(app.blockers().size).toBe(blockersBefore.size + 2);
    for (const cell of app.blockers()) {
      expect(app.occupied().has(cell)).toBe(false);
      expect(cell).not.toBe(app.foodCell());
    }
  });

  it('places three distinct blockers away from the starting snake, food and next cell on each start', () => {
    app.start();
    const first = [...app.blockers()];
    expect(first).toHaveLength(3);
    for (const cell of first) {
      expect(app.occupied().has(cell)).toBe(false);
      expect(cell).not.toBe(app.foodCell());
      expect(cell).not.toBe(8 * app.size + 9);
    }
    vi.mocked(Math.random).mockReturnValue(0.999);
    app.start();
    expect(app.blockers().size).toBe(3);
    expect([...app.blockers()]).not.toEqual(first);
    for (const cell of app.blockers()) {
      expect(app.occupied().has(cell)).toBe(false);
      expect(cell).not.toBe(app.foodCell());
      expect(cell).not.toBe(8 * app.size + 9);
    }
  });

  it.each([
    { head: { x: 4, y: 5 }, blocker: 5 * 18 + 5 },
    { head: { x: 17, y: 5 }, blocker: 5 * 18 },
  ])('spends a life and respawns when the snake hits a blocker', ({ head, blocker }) => {
    app.start();
    app.snake.set([head]);
    app.blockers.set(new Set([blocker]));
    vi.advanceTimersByTime(140);
    expect(app.lives()).toBe(2);
    expect(app.state()).toBe('playing');
    expect(app.snake()).toHaveLength(3);
    expect(app.snake().every(({ x, y }) => !app.blockers().has(y * app.size + x))).toBe(true);
  });

  it('ends the game after the last life is lost', () => {
    app.start();
    app.lives.set(1);
    app.snake.set([{ x: 4, y: 5 }]);
    app.blockers.set(new Set([5 * app.size + 5]));

    vi.advanceTimersByTime(140);

    expect(app.lives()).toBe(0);
    expect(app.state()).toBe('over');
  });

  it('resets lives when a new game starts', () => {
    app.start();
    app.lives.set(1);
    app.start();
    expect(app.lives()).toBe(3);
  });

  it('prevents reversing and only accepts one turn per tick', () => {
    app.start();
    app.turn('left');
    app.turn('up');
    app.turn('left');
    vi.advanceTimersByTime(140);
    expect(app.snake()[0]).toEqual({ x: 8, y: 7 });
    vi.advanceTimersByTime(140);
    expect(app.snake()[0]).toEqual({ x: 8, y: 6 });
  });

  it('pauses and resumes', () => {
    app.start();
    app.togglePause();
    vi.advanceTimersByTime(1400);
    expect(app.snake()[0]).toEqual({ x: 8, y: 8 });
    app.togglePause();
    vi.advanceTimersByTime(140);
    expect(app.snake()[0]).toEqual({ x: 9, y: 8 });
    expect(app.state()).toBe('playing');
    app.start();
    expect(app.state()).toBe('playing');
    expect(app.score()).toBe(0);
  });

  it.each([
    { direction: 'right' as const, head: { x: 17, y: 5 }, expected: { x: 0, y: 5 } },
    { direction: 'left' as const, head: { x: 0, y: 5 }, expected: { x: 17, y: 5 } },
    { direction: 'up' as const, head: { x: 5, y: 0 }, expected: { x: 5, y: 17 } },
    { direction: 'down' as const, head: { x: 5, y: 17 }, expected: { x: 5, y: 0 } },
  ])('wraps through the $direction wall and keeps playing', ({ direction, head, expected }) => {
    app.start();
    if (direction === 'left') {
      app.turn('up');
      vi.advanceTimersByTime(140);
    }
    app.turn(direction);
    app.snake.set([head]);
    vi.advanceTimersByTime(140);
    expect(app.snake()[0]).toEqual(expected);
    expect(app.state()).toBe('playing');
    vi.advanceTimersByTime(140);
    expect(app.state()).toBe('playing');
    expect(app.snake()[0]).not.toEqual(expected);
  });

  it('eats food on the opposite side of a wall', () => {
    app.start();
    app.snake.set([{ x: 17, y: 5 }, { x: 16, y: 5 }]);
    app.food.set({ x: 0, y: 5 });
    vi.advanceTimersByTime(140);
    expect(app.snake()[0]).toEqual({ x: 0, y: 5 });
    expect(app.snake()).toHaveLength(3);
    expect(app.score()).toBe(1);
    expect(app.state()).toBe('playing');
  });

  it('spends a life when wrapping into the body', () => {
    app.start();
    app.snake.set([{ x: 17, y: 5 }, { x: 0, y: 5 }, { x: 1, y: 5 }]);
    vi.advanceTimersByTime(140);
    expect(app.lives()).toBe(2);
    expect(app.state()).toBe('playing');
  });

  it('allows moving into the departing tail but not the body', () => {
    app.start();
    app.snake.set([{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 2 }]);
    vi.advanceTimersByTime(140);
    expect(app.state()).toBe('playing');
    app.start();
    app.snake.set([{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 2 }, { x: 4, y: 2 }]);
    vi.advanceTimersByTime(140);
    expect(app.lives()).toBe(2);
    expect(app.state()).toBe('playing');
  });

  it('wins when the last free cell is eaten', () => {
    app.start();
    app.blockers.set(new Set([2, 3, 4]));
    app.snake.set([
      { x: 0, y: 0 },
      ...app.cells.filter((cell) => cell > 1 && !app.blockers().has(cell))
        .map((cell) => ({ x: cell % app.size, y: Math.floor(cell / app.size) })),
    ]);
    app.food.set({ x: 1, y: 0 });
    vi.advanceTimersByTime(140);
    expect(app.state()).toBe('won');
    expect(app.snake()).toHaveLength(app.size * app.size - 3);
  });
});

describe('Snake interface', () => {
  afterEach(() => {
    localStorage.removeItem('snake-dark-mode');
  });

  it('renders the start screen and starts a game', async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('snake');
    expect(element.querySelector('.score [role="img"]')?.getAttribute('aria-label')).toBe('Lives: 3');
    expect(element.querySelectorAll('.life-heart')).toHaveLength(3);
    element.querySelector<HTMLButtonElement>('.primary-button')?.click();
    fixture.detectChanges();
    expect(element.querySelector('.overlay')).toBeNull();
    expect(element.querySelectorAll('.cell.blocker')).toHaveLength(3);
    fixture.destroy();
  });

  it('toggles dark mode and restores the saved choice', async () => {
    localStorage.removeItem('snake-dark-mode');
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector<HTMLButtonElement>('.theme-toggle')!;
    expect(element.querySelector('.page')?.classList.contains('dark-mode')).toBe(false);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    expect(element.querySelector('.page')?.classList.contains('dark-mode')).toBe(true);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('snake-dark-mode')).toBe('true');
    fixture.destroy();

    const restored = TestBed.createComponent(App);
    restored.detectChanges();
    const restoredElement = restored.nativeElement as HTMLElement;
    expect(restoredElement.querySelector('.page')?.classList.contains('dark-mode')).toBe(true);
    restoredElement.querySelector<HTMLButtonElement>('.theme-toggle')!.click();
    restored.detectChanges();
    expect(restoredElement.querySelector('.page')?.classList.contains('dark-mode')).toBe(false);
    expect(localStorage.getItem('snake-dark-mode')).toBe('false');
    restored.destroy();
  });
});
