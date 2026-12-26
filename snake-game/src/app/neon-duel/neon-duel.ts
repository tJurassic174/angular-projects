import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, HostListener, OnDestroy, ViewChild, signal } from '@angular/core';
import { DUEL_FIGHTERS, DUEL_FIGHTER_STATS, DUEL_START_POSITIONS } from '../constants/characters';
import { DUEL_BUTTONS, DUEL_KEYS, DUEL_MOUSE_BUTTONS, type DuelAction, type DuelPlayer } from '../constants/controls';
import { Header } from '../header';

type GameState = 'select' | 'playing' | 'paused' | 'over';
type GameMode = 'cpu' | 'two-player';
type DuelCharacter = typeof DUEL_FIGHTERS[number];
type AttackKind = Extract<DuelAction, 'punch' | 'kick'>;
type Attack = { kind: AttackKind; elapsed: number; connected: boolean };
type Fighter = {
  x: number;
  y: number;
  facing: 'left' | 'right';
  velocityY: number;
  health: number;
  stun: number;
  blocking: boolean;
  attack: Attack | null;
};

const ROUND_SECONDS = 60;
const MAX_FRAME_MS = 50;
const GRAVITY = 115;
const MIN_DISTANCE = 9;
const ATTACKS = DUEL_FIGHTER_STATS.attacks;
function initialFighters(): [Fighter, Fighter] {
  const fighter = (player: DuelPlayer): Fighter => ({
    x: DUEL_START_POSITIONS[player].x,
    y: DUEL_START_POSITIONS[player].y,
    facing: DUEL_START_POSITIONS[player].facing,
    velocityY: 0,
    health: DUEL_FIGHTER_STATS.maxHealth,
    stun: 0,
    blocking: false,
    attack: null,
  });
  return [fighter(0), fighter(1)];
}

@Component({
  selector: 'app-neon-duel',
  imports: [Header, NgTemplateOutlet],
  styleUrls: ['../snake/snake.css', './neon-duel.css'],
  templateUrl: './neon-duel.html',
})
export class NeonDuel implements OnDestroy {
  readonly Math = Math;
  readonly availableCharacters = DUEL_FIGHTERS;
  readonly characters = signal<[DuelCharacter, DuelCharacter]>([DUEL_FIGHTERS[0], DUEL_FIGHTERS[1]]);
  readonly selections = signal<[DuelCharacter | null, DuelCharacter | null]>([null, null]);
  readonly selectionError = signal('');
  readonly characterStats = DUEL_FIGHTER_STATS;
  readonly controlButtons = DUEL_BUTTONS;
  readonly state = signal<GameState>('select');
  readonly mode = signal<GameMode>('cpu');
  readonly fighters = signal<[Fighter, Fighter]>(initialFighters());
  readonly timeLeft = signal(ROUND_SECONDS);
  readonly result = signal('');
  pageHeight = 0;
  @ViewChild('page') private page?: ElementRef<HTMLElement>;
  @ViewChild('arena') set arenaRef(arena: ElementRef<HTMLElement> | undefined) {
    this.arena = arena;
    if (arena && this.state() === 'playing') arena.nativeElement.focus({ preventScroll: true });
  }
  private arena?: ElementRef<HTMLElement>;
  private readonly keys = new Set<string>();
  private readonly mouseButtons = new Set<number>();
  private readonly touch: [Set<DuelAction>, Set<DuelAction>] = [new Set<DuelAction>(), new Set<DuelAction>()];
  private frame: number | undefined;
  private lastFrame: number | undefined;
  private cpuCooldown = 0;
  private cpuAttacks = 0;
  private elapsed = 0;
  private scrollLock: { html: boolean; body: boolean } | undefined;

  selectMode(mode: GameMode): void {
    if (this.mode() === mode) return;
    this.mode.set(mode);
    this.selections.update(([first]) => [first, null]);
    this.selectionError.set('');
  }

  selectCharacter(player: DuelPlayer, character: DuelCharacter): void {
    const [first, second] = this.selections();
    if (player === 1 && (this.mode() === 'cpu' || !first || first.id === character.id)) {
      this.selectionError.set('Choose a different fighter for player 2.');
      return;
    }
    if (player === 0) {
      const opponent = this.mode() === 'cpu' || second?.id === character.id ? null : second;
      this.selections.set([character, opponent]);
    } else {
      this.selections.set([first, character]);
    }
    this.selectionError.set('');
  }

  start(): void {
    const [first, selectedOpponent] = this.selections();
    if (!first) {
      this.selectionError.set('Choose a fighter before starting.');
      return;
    }
    const opponents = DUEL_FIGHTERS.filter((fighter) => fighter.id !== first.id);
    const second = this.mode() === 'cpu'
      ? opponents[Math.floor(Math.random() * opponents.length)]
      : selectedOpponent;
    if (!second || first.id === second.id) {
      this.selectionError.set('Choose a different fighter for each player before starting.');
      return;
    }
    this.stopLoop();
    this.clearControls();
    this.characters.set([first, second]);
    this.fighters.set(initialFighters());
    this.timeLeft.set(ROUND_SECONDS);
    this.result.set('');
    this.cpuCooldown = 400;
    this.cpuAttacks = 0;
    this.elapsed = 0;
    this.resume();
  }

  chooseFighters(): void {
    this.stopLoop();
    this.clearControls();
    this.selections.set([null, null]);
    this.selectionError.set('');
    this.state.set('select');
  }

  togglePause(): void {
    if (this.state() === 'playing') {
      this.stopLoop();
      this.clearControls();
      this.state.set('paused');
    } else if (this.state() === 'paused') {
      this.resume();
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if (key === 'p' && !event.repeat) {
      this.togglePause();
      return;
    }
    const control = DUEL_KEYS.get(key);
    if (!control || this.state() !== 'playing' || (control.player === 1 && this.mode() === 'cpu')) return;
    event.preventDefault();
    this.keys.add(key);
    if (!event.repeat) this.perform(control.player, control.action);
  }

  @HostListener('window:keyup', ['$event'])
  onKeyup(event: KeyboardEvent): void {
    this.keys.delete(event.key.toLowerCase());
  }

  onArenaMouseDown(event: MouseEvent): void {
    const control = DUEL_MOUSE_BUTTONS.get(event.button);
    if (!control || this.state() !== 'playing') return;
    event.preventDefault();
    this.arena?.nativeElement.focus({ preventScroll: true });
    this.mouseButtons.add(event.button);
    this.perform(control.player, control.action);
  }

  @HostListener('window:mouseup', ['$event'])
  onMouseUp(event: MouseEvent): void {
    this.mouseButtons.delete(event.button);
  }

  onArenaContextMenu(event: MouseEvent): void {
    if (this.state() === 'playing' && DUEL_MOUSE_BUTTONS.get(event.button)?.action === 'block') event.preventDefault();
  }

  @HostListener('window:blur')
  onBlur(): void {
    if (this.state() === 'playing') this.togglePause();
  }

  pointerDown(player: DuelPlayer, action: DuelAction, event: PointerEvent): void {
    if (this.state() !== 'playing' || (player === 1 && this.mode() === 'cpu')) return;
    event.preventDefault();
    const button = event.currentTarget;
    if (button instanceof HTMLElement) button.setPointerCapture(event.pointerId);
    this.touch[player].add(action);
    this.perform(player, action);
  }

  pointerUp(player: DuelPlayer, action: DuelAction): void {
    this.touch[player].delete(action);
  }

  controlKey(player: DuelPlayer, action: DuelAction, event: KeyboardEvent, pressed: boolean): void {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    if (!pressed) {
      this.pointerUp(player, action);
    } else if (!event.repeat && this.state() === 'playing') {
      this.touch[player].add(action);
      this.perform(player, action);
    }
  }

  ngOnDestroy(): void {
    this.stopLoop();
    this.clearControls();
  }

  private perform(player: DuelPlayer, action: DuelAction): void {
    if (action !== 'jump' && action !== 'punch' && action !== 'kick') return;
    this.fighters.update((fighters) => {
      const current = fighters[player];
      if (current.stun > 0 || current.blocking) return fighters;
      let updated: Fighter;
      if (action === 'jump') {
        if (current.y > 0 || current.velocityY !== 0) return fighters;
        updated = { ...current, velocityY: DUEL_FIGHTER_STATS.jumpSpeed };
      } else {
        if (current.attack) return fighters;
        updated = { ...current, attack: { kind: action, elapsed: 0, connected: false } };
      }
      const next: [Fighter, Fighter] = [...fighters];
      next[player] = updated;
      return next;
    });
  }

  private held(player: DuelPlayer, action: DuelAction): boolean {
    if (this.touch[player].has(action)) return true;
    for (const button of this.mouseButtons) {
      const control = DUEL_MOUSE_BUTTONS.get(button);
      if (control?.player === player && control.action === action) return true;
    }
    for (const [key, control] of DUEL_KEYS) {
      if (control.player === player && control.action === action && this.keys.has(key)) return true;
    }
    return false;
  }

  private resume(): void {
    this.lastFrame = undefined;
    this.pageHeight = this.page?.nativeElement.offsetHeight ?? 0;
    this.state.set('playing');
    this.lockPageScroll();
    this.arena?.nativeElement.focus({ preventScroll: true });
    this.frame = requestAnimationFrame(this.step);
  }

  private readonly step = (now: number): void => {
    this.frame = undefined;
    if (this.state() !== 'playing') return;
    if (this.lastFrame !== undefined) this.advance(Math.min(MAX_FRAME_MS, Math.max(0, now - this.lastFrame)));
    this.lastFrame = now;
    if (this.state() === 'playing') this.frame = requestAnimationFrame(this.step);
  };

  private advance(ms: number): void {
    const seconds = ms / 1000;
    this.elapsed += ms;
    this.cpuCooldown -= ms;
    const previous = this.fighters();
    const fighters: [Fighter, Fighter] = [
      { ...previous[0], attack: previous[0].attack ? { ...previous[0].attack } : null },
      { ...previous[1], attack: previous[1].attack ? { ...previous[1].attack } : null },
    ];
    const distance = Math.abs(fighters[0].x - fighters[1].x);
    const cpuBlocking = this.mode() === 'cpu' && distance < 18 && !!fighters[0].attack
      && Math.floor(this.elapsed / 1500) % 2 === 0;
    const cpuAttack: AttackKind = this.cpuAttacks % 2 ? 'kick' : 'punch';
    if (this.mode() === 'cpu' && distance <= ATTACKS[cpuAttack].range && !cpuBlocking && this.cpuCooldown <= 0
      && !fighters[1].attack && fighters[1].stun <= 0) {
      fighters[1].attack = { kind: cpuAttack, elapsed: 0, connected: false };
      this.cpuAttacks++;
      this.cpuCooldown = 800;
    }

    for (const player of [0, 1] as const) {
      const fighter = fighters[player];
      fighter.stun = Math.max(0, fighter.stun - ms);
      const isCpu = player === 1 && this.mode() === 'cpu';
      fighter.blocking = fighter.y === 0 && fighter.stun === 0 && !fighter.attack
        && (isCpu ? cpuBlocking : this.held(player, 'block'));
      const direction = isCpu
        ? (distance > 12 ? Math.sign(fighters[0].x - fighter.x) : 0)
        : Number(this.held(player, 'right')) - Number(this.held(player, 'left'));
      if (!fighter.blocking && fighter.stun === 0) {
        if (direction !== 0) fighter.facing = direction < 0 ? 'left' : 'right';
        fighter.x = Math.max(7, Math.min(93, fighter.x + direction * DUEL_FIGHTER_STATS.moveSpeed * seconds
          * (fighter.attack ? DUEL_FIGHTER_STATS.attackMoveMultiplier : 1)));
      }
      if (fighter.velocityY !== 0 || fighter.y > 0) {
        fighter.y = Math.max(0, fighter.y + fighter.velocityY * seconds);
        fighter.velocityY -= GRAVITY * seconds;
        if (fighter.y === 0 && fighter.velocityY < 0) fighter.velocityY = 0;
      }
      if (fighter.attack) fighter.attack.elapsed += ms;
    }

    if (fighters[1].x - fighters[0].x < MIN_DISTANCE) {
      const center = (fighters[0].x + fighters[1].x) / 2;
      fighters[0].x = Math.max(7, Math.min(93 - MIN_DISTANCE, center - MIN_DISTANCE / 2));
      fighters[1].x = fighters[0].x + MIN_DISTANCE;
    }

    const hits: { target: DuelPlayer; damage: number; blocked: boolean }[] = [];
    for (const player of [0, 1] as const) {
      const attacker = fighters[player];
      const target: DuelPlayer = player === 0 ? 1 : 0;
      const defender = fighters[target];
      const attack = attacker.attack;
      if (!attack) continue;
      const details = ATTACKS[attack.kind];
      if (!attack.connected && attack.elapsed >= details.start && attack.elapsed <= details.end
        && Math.abs(attacker.x - defender.x) <= details.range
        && Math.abs(attacker.y - defender.y) <= DUEL_FIGHTER_STATS.verticalHitRange) {
        attack.connected = true;
        hits.push({ target, damage: defender.blocking ? DUEL_FIGHTER_STATS.blockedDamage : details.damage, blocked: defender.blocking });
      }
      if (attack.elapsed >= details.duration) attacker.attack = null;
    }
    for (const hit of hits) {
      const fighter = fighters[hit.target];
      fighter.health = Math.max(0, fighter.health - hit.damage);
      if (!hit.blocked) {
        fighter.stun = DUEL_FIGHTER_STATS.hitStunMs;
        fighter.attack = null;
      }
    }
    this.fighters.set(fighters);
    this.timeLeft.update((time) => Math.max(0, time - seconds));
    if (fighters[0].health === 0 || fighters[1].health === 0 || this.timeLeft() === 0) {
      const [first, second] = fighters;
      const winner = first.health > second.health ? this.characters()[0] : this.characters()[1];
      this.result.set(first.health === second.health ? 'Draw!' : `${winner.name} wins!`);
      this.stopLoop();
      this.clearControls();
      this.state.set('over');
    }
  }

  private stopLoop(): void {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    this.lastFrame = undefined;
    this.unlockPageScroll();
  }

  private lockPageScroll(): void {
    if (this.scrollLock) return;
    const html = document.documentElement;
    const body = document.body;
    this.scrollLock = {
      html: html.classList.contains('duel-scroll-locked'),
      body: body.classList.contains('duel-scroll-locked'),
    };
    html.classList.add('duel-scroll-locked');
    body.classList.add('duel-scroll-locked');
  }

  private unlockPageScroll(): void {
    if (!this.scrollLock) return;
    if (!this.scrollLock.html) document.documentElement.classList.remove('duel-scroll-locked');
    if (!this.scrollLock.body) document.body.classList.remove('duel-scroll-locked');
    this.scrollLock = undefined;
  }

  private clearControls(): void {
    this.keys.clear();
    this.mouseButtons.clear();
    this.touch[0].clear();
    this.touch[1].clear();
  }
}
