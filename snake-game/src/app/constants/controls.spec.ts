import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../app.routes';
import { Frogger } from '../frogger/frogger';
import { Pacman } from '../pacman/pacman';
import { Snake } from '../snake/snake';

describe.each([
  { path: '/snake', label: 'Move' },
  { path: '/frogger', label: 'Hop' },
  { path: '/pacman', label: 'Move' },
])('direction controls for $path', ({ path, label }) => {
  it('connects each on-screen button and keyboard shortcut to the correct direction', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create(path);
    const game = harness.routeDebugElement!.componentInstance as Snake | Frogger | Pacman;
    const move = game instanceof Frogger ? vi.spyOn(game, 'hop') : vi.spyOn(game, 'turn');
    const buttons = harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>('.dpad button');
    const directions = [
      { direction: 'up', symbol: '↑', keys: ['ArrowUp', 'W'] },
      { direction: 'left', symbol: '←', keys: ['ArrowLeft', 'A'] },
      { direction: 'down', symbol: '↓', keys: ['ArrowDown', 'S'] },
      { direction: 'right', symbol: '→', keys: ['ArrowRight', 'D'] },
    ] as const;

    expect(buttons).toHaveLength(4);
    directions.forEach(({ direction, symbol, keys }, index) => {
      expect(buttons[index].classList.contains(direction)).toBe(true);
      expect(buttons[index].getAttribute('aria-label')).toBe(`${label} ${direction}`);
      expect(buttons[index].textContent?.trim()).toBe(symbol);
      buttons[index].click();
      expect(move).toHaveBeenLastCalledWith(direction);
      for (const key of keys) {
        const event = new KeyboardEvent('keydown', { key, cancelable: true });
        game.onKeydown(event);
        expect(event.defaultPrevented).toBe(true);
        expect(move).toHaveBeenLastCalledWith(direction);
      }
    });
    expect(move).toHaveBeenCalledTimes(12);
  });

  it('preserves repeat handling and the pause shortcut', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create(path);
    const game = harness.routeDebugElement!.componentInstance as Snake | Frogger | Pacman;
    const move = game instanceof Frogger ? vi.spyOn(game, 'hop') : vi.spyOn(game, 'turn');
    const pause = vi.spyOn(game, 'togglePause');

    const repeatedDirection = new KeyboardEvent('keydown', { key: 'ArrowUp', repeat: true, cancelable: true });
    game.onKeydown(repeatedDirection);
    expect(repeatedDirection.defaultPrevented).toBe(true);
    expect(move).toHaveBeenCalledTimes(game instanceof Frogger ? 0 : 1);
    game.onKeydown(new KeyboardEvent('keydown', { key: 'p' }));
    game.onKeydown(new KeyboardEvent('keydown', { key: 'p', repeat: true }));
    expect(pause).toHaveBeenCalledTimes(1);
    const unrelated = new KeyboardEvent('keydown', { key: 'constructor', cancelable: true });
    game.onKeydown(unrelated);
    expect(unrelated.defaultPrevented).toBe(false);
  });
});
