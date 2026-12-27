import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../app.routes';
import { DUEL_FIGHTERS } from '../constants/characters';
import { NeonDuel } from './neon-duel';

describe('Neon Duel', () => {
  let game: NeonDuel;

  beforeEach(() => {
    vi.useFakeTimers();
    game = new NeonDuel();
    start('two-player');
  });

  afterEach(() => {
    game.ngOnDestroy();
    vi.useRealTimers();
  });

  function key(key: string): void {
    game.onKeydown(new KeyboardEvent('keydown', { key, cancelable: true }));
  }

  function start(mode: 'cpu' | 'two-player'): void {
    game.selectMode(mode);
    game.selectCharacter(0, DUEL_FIGHTERS[0]);
    if (mode === 'two-player') game.selectCharacter(1, DUEL_FIGHTERS[1]);
    game.start();
  }

  it('requires different selections from both human players', () => {
    game.chooseFighters();
    game.start();
    expect(game.state()).toBe('select');
    expect(game.selectionError()).toBeTruthy();
    game.selectCharacter(0, DUEL_FIGHTERS[1]);
    game.selectCharacter(1, DUEL_FIGHTERS[1]);
    expect(game.selections()[1]).toBeNull();
    game.selectCharacter(1, DUEL_FIGHTERS[0]);
    game.selectCharacter(0, DUEL_FIGHTERS[0]);
    expect(game.selections()[1]).toBeNull();
    game.selectCharacter(0, DUEL_FIGHTERS[1]);
    game.selectCharacter(1, DUEL_FIGHTERS[0]);
    game.start();
    expect(game.characters().map((character) => character.name)).toEqual(['Flux', 'Rook']);
    expect(game.fighters().map((fighter) => fighter.x)).toEqual([30, 70]);
    game.fighters.update(([first, second]) => [{ ...first, health: 70 }, second]);
    game.timeLeft.set(0.01);
    vi.advanceTimersByTime(100);
    expect(game.result()).toBe('Rook wins!');
    game.start();
    expect(game.characters().map((character) => character.name)).toEqual(['Flux', 'Rook']);
    expect(game.state()).toBe('playing');
    game.chooseFighters();
    expect(game.state()).toBe('select');
    expect(game.selections()).toEqual([null, null]);
    expect(document.body.classList.contains('duel-scroll-locked')).toBe(false);
  });

  it('clears a human opponent choice when changing modes', () => {
    game.chooseFighters();
    game.selectCharacter(0, DUEL_FIGHTERS[1]);
    game.selectCharacter(1, DUEL_FIGHTERS[0]);
    game.selectMode('cpu');
    expect(game.selections().map((character) => character?.name)).toEqual(['Flux', undefined]);
    game.selectMode('two-player');
    expect(game.selections().map((character) => character?.name)).toEqual(['Flux', undefined]);
    game.selectMode('cpu');
    expect(game.selections().map((character) => character?.name)).toEqual(['Flux', undefined]);
  });

  it('can choose each other fighter as the computer opponent, including on rematches', () => {
    const random = vi.spyOn(Math, 'random');
    try {
      for (const selected of DUEL_FIGHTERS) {
        game.chooseFighters();
        game.selectMode('cpu');
        game.selectCharacter(0, selected);
        const opponents = DUEL_FIGHTERS.filter((character) => character.id !== selected.id);
        expect(opponents).toHaveLength(3);
        for (const [index, value] of [0, 0.34, 0.999].entries()) {
          random.mockReturnValue(value);
          game.start();
          expect(game.characters()[0]).toBe(selected);
          expect(game.characters()[1]).toBe(opponents[index]);
          game.timeLeft.set(0.01);
          vi.advanceTimersByTime(100);
          expect(game.state()).toBe('over');
        }
      }
    } finally {
      random.mockRestore();
    }
  });

  it('moves both fighters and lets them jump without crossing', () => {
    key('d');
    key('ArrowLeft');
    key(' ');
    vi.advanceTimersByTime(160);
    expect(game.fighters()[0].x).toBeGreaterThan(30);
    expect(game.fighters()[1].x).toBeLessThan(70);
    expect(game.fighters()[0].y).toBeGreaterThan(0);
    vi.advanceTimersByTime(2000);
    expect(game.fighters()[1].x - game.fighters()[0].x).toBeGreaterThanOrEqual(9);
  });

  it('uses Space to jump while W activates an ability without intercepting button activation', () => {
    key('w');
    expect(game.fighters()[0].velocityY).toBe(0);
    expect(game.fighters()[0].cooldowns[1]).toBe(5000);
    const button = document.createElement('button');
    const buttonSpace = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    button.dispatchEvent(buttonSpace);
    game.onKeydown(buttonSpace);
    expect(buttonSpace.defaultPrevented).toBe(false);
    expect(game.fighters()[0].velocityY).toBe(0);
    key(' ');
    key('ArrowUp');
    expect(game.fighters()[0].velocityY).toBeGreaterThan(0);
    expect(game.fighters()[1].velocityY).toBeGreaterThan(0);
  });

  it('tracks actual movement and briefly marks a landing for the artwork', () => {
    key('d');
    vi.advanceTimersByTime(80);
    expect(game.fighters()[0].moving).toBe(true);
    game.onKeyup(new KeyboardEvent('keyup', { key: 'd' }));
    vi.advanceTimersByTime(80);
    expect(game.fighters()[0].moving).toBe(false);

    key(' ');
    vi.advanceTimersByTime(300);
    expect(game.fighters()[0].y).toBeGreaterThan(10);
    vi.advanceTimersByTime(350);
    expect(game.fighters()[0].y).toBe(0);
    expect(game.fighters()[0].landing).toBeGreaterThan(0);
    vi.advanceTimersByTime(200);
    expect(game.fighters()[0].landing).toBe(0);
  });

  it('faces each fighter in their movement direction and retains it when stopped', () => {
    expect(game.fighters().map((fighter) => fighter.facing)).toEqual(['right', 'left']);
    key('a');
    key('ArrowRight');
    vi.advanceTimersByTime(80);
    expect(game.fighters().map((fighter) => fighter.facing)).toEqual(['left', 'right']);

    game.onKeyup(new KeyboardEvent('keyup', { key: 'a' }));
    game.onKeyup(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
    vi.advanceTimersByTime(80);
    expect(game.fighters().map((fighter) => fighter.facing)).toEqual(['left', 'right']);

    key('d');
    key('ArrowLeft');
    vi.advanceTimersByTime(80);
    expect(game.fighters().map((fighter) => fighter.facing)).toEqual(['right', 'left']);
  });

  it('absorbs hits with the block bubble and applies excess damage when it breaks', () => {
    game.fighters.update(([rook, flux]) => [{ ...rook, x: 40 }, { ...flux, x: 51 }]);
    key('ArrowDown');
    key('f');
    vi.advanceTimersByTime(500);
    expect(game.fighters()[1].health).toBe(100);
    expect(game.fighters()[1].blockHealth).toBe(12);
    key('f');
    vi.advanceTimersByTime(500);
    expect(game.fighters()[1].blockHealth).toBe(4);
    key('f');
    vi.advanceTimersByTime(200);
    expect(game.fighters()[1].blockHealth).toBe(0);
    expect(game.fighters()[1].health).toBe(96);
    expect(game.fighters()[1].blocking).toBe(false);
    expect(game.fighters()[1].blockCooldown).toBeGreaterThan(9800);
  });

  it('ends a released block immediately and freezes its cooldown while paused', () => {
    key('s');
    expect(game.fighters()[0].blockHealth).toBe(20);
    game.onKeyup(new KeyboardEvent('keyup', { key: 's' }));
    expect(game.fighters()[0].blocking).toBe(false);
    expect(game.fighters()[0].blockCooldown).toBe(10000);
    key('s');
    expect(game.fighters()[0].blocking).toBe(false);
    game.togglePause();
    vi.advanceTimersByTime(2000);
    expect(game.fighters()[0].blockCooldown).toBe(10000);
    game.togglePause();
    vi.advanceTimersByTime(10100);
    key('s');
    expect(game.fighters()[0].blockHealth).toBe(20);
    game.start();
    expect(game.fighters()[0].blockCooldown).toBe(0);
  });

  it('uses Rook’s existing kick in slot 1 and keeps the normal kick available during cooldown', () => {
    game.fighters.update(([rook, flux]) => [{ ...rook, x: 40 }, { ...flux, x: 51 }]);
    const browserShortcut = new KeyboardEvent('keydown', { key: 'q', ctrlKey: true, cancelable: true });
    game.onKeydown(browserShortcut);
    expect(browserShortcut.defaultPrevented).toBe(false);
    expect(game.fighters()[0].attack).toBeNull();
    key('q');
    expect(game.fighters()[0].attack?.kind).toBe('kick');
    expect(game.fighters()[0].cooldowns[0]).toBe(5000);
    vi.advanceTimersByTime(700);
    expect(game.fighters()[1].health).toBe(87);
    key('q');
    expect(game.fighters()[0].attack).toBeNull();
    key('g');
    expect(game.fighters()[0].attack?.kind).toBe('kick');
  });

  it('maps Q, W, E, R and T to the five ability slots instead of number keys', () => {
    key('1');
    expect(game.fighters()[0].cooldowns).toEqual([0, 0, 0, 0, 0]);
    for (const [slot, abilityKey] of ['q', 'W', 'e', 'r', 't'].entries()) {
      game.start();
      game.fighters.update(([rook, flux]) => [{ ...rook, health: 80 }, flux]);
      key(abilityKey);
      expect(game.fighters()[0].cooldowns[slot]).toBe(5000);
      expect(game.fighters()[1].cooldowns).toEqual([0, 0, 0, 0, 0]);
    }
  });

  it('pauses cooldowns and resets them for a rematch', () => {
    key('w');
    vi.advanceTimersByTime(500);
    const remaining = game.fighters()[0].cooldowns[1];
    expect(remaining).toBeGreaterThan(0);
    game.togglePause();
    vi.advanceTimersByTime(2000);
    expect(game.fighters()[0].cooldowns[1]).toBe(remaining);
    game.togglePause();
    vi.advanceTimersByTime(5100);
    expect(game.fighters()[0].cooldowns[1]).toBe(0);
    key('w');
    expect(game.fighters()[0].cooldowns[1]).toBe(5000);
    game.start();
    expect(game.fighters()[0].cooldowns).toEqual([0, 0, 0, 0, 0]);
  });

  it('applies healing, guard and knockback to the correct fighter', () => {
    key('t');
    expect(game.fighters()[0].cooldowns[4]).toBe(0);
    game.fighters.update(([rook, flux]) => [{ ...rook, x: 40, health: 96 }, { ...flux, x: 51 }]);
    key('t');
    expect(game.fighters()[0].health).toBe(100);
    key('r');
    expect(game.fighters()[0].guard).toBe(3000);
    game.useAbility(1, 2);
    vi.advanceTimersByTime(200);
    expect(game.fighters()[0].health).toBe(94);
    expect(game.fighters()[0].x).toBe(35);
    expect(game.fighters()[0].stun).toBeGreaterThan(0);
  });

  it('only assigns ability keys to player 1 and lets player 2 use their own buttons', () => {
    key('t');
    expect(game.fighters()[1].haste).toBe(0);
    game.useAbility(1, 4);
    expect(game.fighters()[1].haste).toBe(3000);
    expect(game.fighters()[1].cooldowns[4]).toBe(5000);
    key('ArrowRight');
    vi.advanceTimersByTime(200);
    expect(game.fighters()[1].x).toBeGreaterThan(75);
  });

  it('lets the computer use abilities and does not allow a human to activate them for it', () => {
    start('cpu');
    game.fighters.update(([first, second]) => [{ ...first, x: 40 }, { ...second, x: 51 }]);
    game.useAbility(1, 4);
    expect(game.fighters()[1].cooldowns[4]).toBe(0);
    vi.advanceTimersByTime(600);
    expect(game.fighters()[1].cooldowns.some((remaining) => remaining > 0)).toBe(true);
  });

  it('starts the computer block cooldown even when it immediately uses an ability', () => {
    start('cpu');
    game.fighters.update(([first, second]) => [{ ...first, x: 40 }, { ...second, x: 51 }]);
    key('f');
    vi.advanceTimersByTime(180);
    expect(game.fighters()[1].blockHealth).toBe(12);
    vi.advanceTimersByTime(350);
    expect(game.fighters()[1].blocking).toBe(false);
    expect(game.fighters()[1].blockCooldown).toBeGreaterThan(9000);
  });

  it('uses a left mouse press for a basic punch', () => {
    game.fighters.update(([rook, flux]) => [{ ...rook, x: 40 }, { ...flux, x: 51 }]);
    const press = new MouseEvent('mousedown', { button: 0, cancelable: true });
    game.onArenaMouseDown(press);
    expect(press.defaultPrevented).toBe(true);
    expect(game.fighters()[0].attack?.kind).toBe('punch');
    vi.advanceTimersByTime(200);
    expect(game.fighters()[1].health).toBe(92);
  });

  it('holds block with the right mouse button without releasing a held keyboard block', () => {
    game.onArenaMouseDown(new MouseEvent('mousedown', { button: 2, cancelable: true }));
    vi.advanceTimersByTime(80);
    expect(game.fighters()[0].blocking).toBe(true);
    key('s');
    game.onMouseUp(new MouseEvent('mouseup', { button: 2 }));
    vi.advanceTimersByTime(80);
    expect(game.fighters()[0].blocking).toBe(true);
    expect(game.fighters()[0].blockCooldown).toBe(0);
    game.onKeyup(new KeyboardEvent('keyup', { key: 's' }));
    expect(game.fighters()[0].blocking).toBe(false);
    expect(game.fighters()[0].blockCooldown).toBe(10000);
  });

  it('clears mouse block on pause and only suppresses the arena menu during play', () => {
    const activeMenu = new MouseEvent('contextmenu', { button: 2, cancelable: true });
    game.onArenaContextMenu(activeMenu);
    expect(activeMenu.defaultPrevented).toBe(true);
    game.onArenaMouseDown(new MouseEvent('mousedown', { button: 2, cancelable: true }));
    vi.advanceTimersByTime(80);
    game.togglePause();
    const pausedMenu = new MouseEvent('contextmenu', { button: 2, cancelable: true });
    game.onArenaContextMenu(pausedMenu);
    expect(pausedMenu.defaultPrevented).toBe(false);
    game.togglePause();
    vi.advanceTimersByTime(80);
    expect(game.fighters()[0].blocking).toBe(false);
  });

  it('unlocks page scrolling on pause, blur, round end, and destruction', () => {
    const locked = () => [document.documentElement, document.body].map((element) =>
      element.classList.contains('duel-scroll-locked'));
    expect(locked()).toEqual([true, true]);
    game.togglePause();
    expect(locked()).toEqual([false, false]);
    game.togglePause();
    expect(locked()).toEqual([true, true]);
    game.onBlur();
    expect(locked()).toEqual([false, false]);
    game.togglePause();
    game.timeLeft.set(0.01);
    vi.advanceTimersByTime(100);
    expect(game.state()).toBe('over');
    expect(locked()).toEqual([false, false]);
    start('cpu');
    expect(locked()).toEqual([true, true]);
    game.ngOnDestroy();
    expect(locked()).toEqual([false, false]);
  });

  it('preserves a pre-existing scroll lock when the game stops', () => {
    game.ngOnDestroy();
    document.documentElement.classList.add('duel-scroll-locked');
    try {
      start('cpu');
      game.togglePause();
      expect(document.documentElement.classList.contains('duel-scroll-locked')).toBe(true);
      expect(document.body.classList.contains('duel-scroll-locked')).toBe(false);
    } finally {
      document.documentElement.classList.remove('duel-scroll-locked');
    }
  });

  it('ends a round on knockout and stops advancing', () => {
    game.fighters.update(([rook, flux]) => [{ ...rook, x: 40 }, { ...flux, x: 51, health: 8 }]);
    key('f');
    vi.advanceTimersByTime(200);
    expect(game.state()).toBe('over');
    expect(game.result()).toBe('Rook wins!');
    const remaining = game.timeLeft();
    vi.advanceTimersByTime(1000);
    expect(game.timeLeft()).toBe(remaining);
  });

  it('awards the round to the fighter with more health when time expires', () => {
    game.fighters.update(([rook, flux]) => [{ ...rook, health: 70 }, flux]);
    game.timeLeft.set(0.01);
    vi.advanceTimersByTime(100);
    expect(game.state()).toBe('over');
    expect(game.result()).toBe('Flux wins!');
  });

  it('pauses and clears held controls, then resumes without moving', () => {
    key('d');
    vi.advanceTimersByTime(100);
    game.togglePause();
    const position = game.fighters()[0].x;
    const time = game.timeLeft();
    vi.advanceTimersByTime(1000);
    expect(game.fighters()[0].x).toBe(position);
    expect(game.timeLeft()).toBe(time);
    game.togglePause();
    vi.advanceTimersByTime(100);
    expect(game.fighters()[0].x).toBe(position);
    expect(game.timeLeft()).toBeLessThan(time);
  });

  it('moves the computer opponent and ignores unrelated keys', () => {
    start('cpu');
    const unrelated = new KeyboardEvent('keydown', { key: 'constructor', cancelable: true });
    game.onKeydown(unrelated);
    vi.advanceTimersByTime(200);
    expect(unrelated.defaultPrevented).toBe(false);
    expect(game.fighters()[1].x).toBeLessThan(70);
  });
});

describe('Neon Duel interface', () => {
  it('opens from the arcade and starts two-player mode', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('a[href="/neon-duel"]')!.click();
    await harness.fixture.whenStable();
    const element = harness.routeNativeElement!;
    expect(element.querySelector('.arena')).toBeNull();
    expect(element.querySelector('#selection-title')?.textContent).toContain('Choose your character');
    expect(element.querySelectorAll('.fighter-preview')).toHaveLength(0);
    const initialChoices = element.querySelectorAll<HTMLButtonElement>('[aria-label="Player 1 character"] button');
    expect(initialChoices).toHaveLength(4);
    for (const [index, fighter] of DUEL_FIGHTERS.entries()) {
      initialChoices[index].click();
      harness.fixture.detectChanges();
      expect(element.querySelector('.fighter-backstory')?.textContent).toBe(fighter.backstory);
    }
    initialChoices[0].click();
    harness.fixture.detectChanges();
    expect(element.querySelectorAll('.fighter-preview')).toHaveLength(1);
    expect(element.querySelector('.fighter-preview strong')?.textContent).toContain('Rook');
    const buttons = element.querySelectorAll<HTMLButtonElement>('[aria-label="Game mode"] button');
    buttons[1].click();
    harness.fixture.detectChanges();
    const playerOne = element.querySelectorAll<HTMLButtonElement>('[aria-label="Player 1 character"] button');
    playerOne[1].click();
    harness.fixture.detectChanges();
    expect(element.querySelectorAll('.fighter-preview')).toHaveLength(1);
    expect(element.querySelector('.fighter-preview strong')?.textContent).toContain('Flux');
    expect(element.querySelector('.preview-fighter')?.classList.contains('flux')).toBe(true);
    const playerTwo = element.querySelectorAll<HTMLButtonElement>('[aria-label="Player 2 character"] button');
    expect(playerTwo[1].disabled).toBe(true);
    playerTwo[0].click();
    harness.fixture.detectChanges();
    expect(element.querySelectorAll('.fighter-preview')).toHaveLength(2);
    expect(element.querySelectorAll('.fighter-preview strong')[1].textContent).toContain('Rook');
    expect(element.querySelectorAll('.fighter-backstory')[0].textContent).toBe(DUEL_FIGHTERS[1].backstory);
    expect(element.querySelectorAll('.fighter-backstory')[1].textContent).toBe(DUEL_FIGHTERS[0].backstory);
    playerOne[0].click();
    harness.fixture.detectChanges();
    expect(element.querySelectorAll('.fighter-preview')).toHaveLength(1);
    expect(element.querySelector('.fighter-preview strong')?.textContent).toContain('Rook');
    playerOne[1].click();
    harness.fixture.detectChanges();
    playerTwo[0].click();
    harness.fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.start-duel')!.click();
    harness.fixture.detectChanges();
    expect(element.querySelectorAll('.control-set')).toHaveLength(2);
    expect(element.querySelector('.overlay')).toBeNull();
    expect(element.querySelectorAll('.fighter')[0].classList.contains('flux')).toBe(true);
    expect(element.querySelectorAll('.fighter')[1].classList.contains('flux')).toBe(false);
    expect(element.querySelectorAll('.health-group strong')[0].textContent).toContain('FLUX');
    expect(element.querySelectorAll('.health-group strong')[1].textContent).toContain('ROOK');
    const game = harness.routeDebugElement!.componentInstance as NeonDuel;
    game.onKeydown(new KeyboardEvent('keydown', { key: 's', cancelable: true }));
    harness.fixture.detectChanges();
    expect(element.querySelectorAll('.block-bubble')).toHaveLength(1);
    expect(element.querySelector('.block-status')?.textContent).toContain('20 / 20');
    game.onKeyup(new KeyboardEvent('keyup', { key: 's' }));
    harness.fixture.detectChanges();
    expect(element.querySelectorAll('.block-bubble')).toHaveLength(0);
    expect(element.querySelector('.block-status')?.textContent).toContain('10s cooldown');
    const abilityGroups = element.querySelectorAll('.ability-buttons');
    expect(abilityGroups).toHaveLength(2);
    expect(abilityGroups[0].querySelectorAll('button')).toHaveLength(5);
    const playerTwoAbility = abilityGroups[1].querySelectorAll<HTMLButtonElement>('button')[3];
    playerTwoAbility.click();
    harness.fixture.detectChanges();
    expect(game.fighters()[1].guard).toBe(3000);
    expect(playerTwoAbility.disabled).toBe(true);
    const arena = element.querySelector<HTMLElement>('.arena')!;
    const frame = element.querySelector<HTMLElement>('.duel-frame')!;
    expect(document.activeElement).toBe(arena);
    expect(element.querySelector('.duel-page')!.classList.contains('is-playing')).toBe(true);
    const punch = new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true });
    frame.dispatchEvent(punch);
    expect(punch.defaultPrevented).toBe(true);
    expect(game.fighters()[0].attack?.kind).toBe('punch');
    const block = new MouseEvent('mousedown', { button: 2, bubbles: true, cancelable: true });
    frame.dispatchEvent(block);
    expect(block.defaultPrevented).toBe(true);
    const menu = new MouseEvent('contextmenu', { button: 2, bubbles: true, cancelable: true });
    frame.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
    window.dispatchEvent(new MouseEvent('mouseup', { button: 2 }));
    element.querySelector<HTMLButtonElement>('.game-bottom button')!.click();
    harness.fixture.detectChanges();
    expect(element.querySelector('.duel-page')!.classList.contains('is-playing')).toBe(false);
    expect(document.body.classList.contains('duel-scroll-locked')).toBe(false);
    element.querySelector<HTMLButtonElement>('.duel-overlay > button')!.click();
    harness.fixture.detectChanges();
    expect(document.activeElement).toBe(arena);
    game.fighters.update(([rook, flux]) => [{ ...rook, facing: 'left' }, { ...flux, facing: 'right' }]);
    harness.fixture.detectChanges();
    const fighters = element.querySelectorAll('.fighter');
    expect(fighters[0].classList.contains('facing-left')).toBe(true);
    expect(fighters[1].classList.contains('facing-left')).toBe(false);
    harness.fixture.destroy();
    expect(document.body.classList.contains('duel-scroll-locked')).toBe(false);
  });

  it('shows the new fighters in the preview and in a computer duel', () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const fixture = TestBed.createComponent(NeonDuel);
    try {
      fixture.detectChanges();
      const element = fixture.nativeElement as HTMLElement;
      const choices = element.querySelectorAll<HTMLButtonElement>('[aria-label="Player 1 character"] button');
      choices[2].click();
      fixture.detectChanges();
      expect(element.querySelector('.preview-fighter')?.classList.contains('ember')).toBe(true);
      expect(element.querySelector('.preview-fighter .ember-detail')).not.toBeNull();
      expect(element.querySelector<HTMLButtonElement>('.start-duel')!.disabled).toBe(false);
      element.querySelector<HTMLButtonElement>('.start-duel')!.click();
      fixture.detectChanges();
      const fighters = element.querySelectorAll<HTMLElement>('.arena .fighter');
      expect(fighters[0].classList.contains('ember')).toBe(true);
      expect(fighters[1].classList.contains('vesper')).toBe(true);
      expect(fighters[0].style.getPropertyValue('--suit')).toBe(DUEL_FIGHTERS[2].suit);
      expect(fighters[1].style.getPropertyValue('--suit')).toBe(DUEL_FIGHTERS[3].suit);
      expect(fighters[1].querySelector('.vesper-detail')).not.toBeNull();
      expect(element.querySelectorAll('.health-group strong')[0].textContent).toContain('EMBER');
      expect(element.querySelectorAll('.health-group strong')[1].textContent).toContain('VESPER');
      const game = fixture.componentInstance;
      game.fighters.update(([first, second]) => [
        { ...first, moving: true, velocityY: 10, attack: { kind: 'kick', elapsed: 0, connected: false } },
        { ...second, landing: 100 },
      ]);
      fixture.detectChanges();
      expect(fighters[0].classList.contains('walking')).toBe(true);
      expect(fighters[0].classList.contains('airborne')).toBe(true);
      expect(fighters[0].classList.contains('kicking')).toBe(true);
      expect(fighters[0].style.getPropertyValue('--attack-duration')).toBe('650ms');
      expect(fighters[1].classList.contains('landing')).toBe(true);
      game.togglePause();
      fixture.detectChanges();
      expect(fighters[0].classList.contains('animation-paused')).toBe(true);
    } finally {
      fixture.destroy();
      random.mockRestore();
    }
  });
});
