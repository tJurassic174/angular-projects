import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, HostListener, OnDestroy, ViewChild, signal } from '@angular/core';
import {
  DUEL_ABILITIES, DUEL_ABILITY_COOLDOWN_MS, DUEL_ABILITY_SLOTS, DUEL_FIGHTERS, DUEL_FIGHTER_STATS,
  DUEL_START_POSITIONS, type DuelAbility, type DuelAbilitySlot, type DuelAttackAbility,
} from '../constants/characters';
import { DUEL_ABILITY_KEYS, DUEL_BUTTONS, DUEL_KEYS, DUEL_MOUSE_BUTTONS, type DuelAction, type DuelPlayer } from '../constants/controls';
import { Header } from '../header';

type GameState = 'select' | 'playing' | 'paused' | 'over';
type GameMode = 'cpu' | 'two-player';
type DuelCharacter = typeof DUEL_FIGHTERS[number];
type AttackKind = Extract<DuelAction, 'punch' | 'kick'>;
type Attack = { kind: AttackKind; elapsed: number; connected: boolean; ability?: DuelAttackAbility };
type Fighter = {
  x: number;
  y: number;
  facing: 'left' | 'right';
  velocityY: number;
  health: number;
  stun: number;
  blocking: boolean;
  blockHealth: number;
  blockCooldown: number;
  moving: boolean;
  landing: number;
  cooldowns: number[];
  guard: number;
  haste: number;
  abilityDisplay: number;
  abilityName: string;
  attack: Attack | null;
};

const ROUND_SECONDS = 60;
const MAX_FRAME_MS = 50;
const GRAVITY = 260;
const MIN_DISTANCE = 9;
const LANDING_MS = 180;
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
    blockHealth: 0,
    blockCooldown: 0,
    moving: false,
    landing: 0,
    cooldowns: DUEL_ABILITY_SLOTS.map(() => 0),
    guard: 0,
    haste: 0,
    abilityDisplay: 0,
    abilityName: '',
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
  readonly abilities = DUEL_ABILITIES;
  readonly abilitySlots = DUEL_ABILITY_SLOTS;
  readonly abilityKeys = DUEL_ABILITY_KEYS;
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
      this.fighters.update(([first, second]) => {
        const fighters: [Fighter, Fighter] = [{ ...first }, { ...second }];
        fighters.forEach((fighter) => this.endBlock(fighter));
        return fighters;
      });
      this.state.set('paused');
    } else if (this.state() === 'paused') {
      this.resume();
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if (key === ' ' && event.target instanceof HTMLElement && event.target.closest('button, a[href], [role="button"]')) return;
    if (key === 'p' && !event.repeat) {
      this.togglePause();
      return;
    }
    const slot = event.ctrlKey || event.altKey || event.metaKey ? undefined
      : DUEL_ABILITY_SLOTS.find((index) => DUEL_ABILITY_KEYS[index] === key);
    if (slot !== undefined && this.state() === 'playing') {
      event.preventDefault();
      if (!event.repeat) this.useAbility(0, slot);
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
    const key = event.key.toLowerCase();
    this.keys.delete(key);
    const control = DUEL_KEYS.get(key);
    if (control?.action === 'block') this.releaseBlock(control.player);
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
    const control = DUEL_MOUSE_BUTTONS.get(event.button);
    if (control?.action === 'block') this.releaseBlock(control.player);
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
    if (action === 'block') this.releaseBlock(player);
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

  useAbility(player: DuelPlayer, slot: DuelAbilitySlot): void {
    if (this.state() !== 'playing' || (player === 1 && this.mode() === 'cpu')) return;
    this.fighters.update((fighters) => {
      const ability = DUEL_ABILITIES[this.characters()[player].id][slot];
      const updated = this.activateAbility(fighters[player], ability, slot);
      if (!updated) return fighters;
      const next: [Fighter, Fighter] = [...fighters];
      next[player] = updated;
      return next;
    });
  }

  private activateAbility(fighter: Fighter, ability: DuelAbility, slot: DuelAbilitySlot): Fighter | null {
    if (fighter.cooldowns[slot] > 0 || fighter.stun > 0 || fighter.blocking || fighter.attack) return null;
    if (ability.type === 'heal' && fighter.health >= DUEL_FIGHTER_STATS.maxHealth) return null;
    const updated: Fighter = {
      ...fighter,
      cooldowns: fighter.cooldowns.map((remaining, index) => index === slot ? DUEL_ABILITY_COOLDOWN_MS : remaining),
      abilityName: ability.name,
      abilityDisplay: 800,
    };
    if (ability.type === 'attack') {
      updated.attack = { kind: ability.kind, elapsed: 0, connected: false, ability };
    } else if (ability.type === 'heal') {
      updated.health = Math.min(DUEL_FIGHTER_STATS.maxHealth, fighter.health + ability.amount);
    } else if (ability.type === 'guard') {
      updated.guard = ability.amount;
    } else {
      updated.haste = ability.amount;
    }
    return updated;
  }

  private perform(player: DuelPlayer, action: DuelAction): void {
    if (action !== 'jump' && action !== 'punch' && action !== 'kick' && action !== 'block') return;
    this.fighters.update((fighters) => {
      const current = fighters[player];
      if (current.stun > 0 || current.blocking) return fighters;
      let updated: Fighter;
      if (action === 'block') {
        updated = { ...current };
        this.beginBlock(updated);
      } else if (action === 'jump') {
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

  private beginBlock(fighter: Fighter): void {
    if (fighter.blocking || fighter.blockCooldown > 0 || fighter.stun > 0 || fighter.attack
      || fighter.y > 0 || fighter.velocityY !== 0) return;
    fighter.blocking = true;
    fighter.blockHealth = DUEL_FIGHTER_STATS.blockHealth;
  }

  private endBlock(fighter: Fighter): void {
    if (!fighter.blocking) return;
    fighter.blocking = false;
    fighter.blockHealth = 0;
    fighter.blockCooldown = DUEL_FIGHTER_STATS.blockCooldownMs;
  }

  private releaseBlock(player: DuelPlayer): void {
    if (this.held(player, 'block') || !this.fighters()[player].blocking) return;
    this.fighters.update((fighters) => {
      const next: [Fighter, Fighter] = [...fighters];
      next[player] = { ...fighters[player] };
      this.endBlock(next[player]);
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
    for (const fighter of fighters) {
      fighter.cooldowns = fighter.cooldowns.map((remaining) => Math.max(0, remaining - ms));
      fighter.guard = Math.max(0, fighter.guard - ms);
      fighter.haste = Math.max(0, fighter.haste - ms);
      fighter.abilityDisplay = Math.max(0, fighter.abilityDisplay - ms);
      fighter.blockCooldown = Math.max(0, fighter.blockCooldown - ms);
    }
    const distance = Math.abs(fighters[0].x - fighters[1].x);
    const cpuBlocking = this.mode() === 'cpu' && distance < 18 && !!fighters[0].attack
      && Math.floor(this.elapsed / 1500) % 2 === 0
      && (fighters[1].blocking || fighters[1].blockCooldown === 0)
      && fighters[1].stun === 0 && !fighters[1].attack
      && fighters[1].y === 0 && fighters[1].velocityY === 0;
    if (this.mode() === 'cpu' && !cpuBlocking) this.endBlock(fighters[1]);
    if (this.mode() === 'cpu' && !cpuBlocking && this.cpuCooldown <= 0 && !fighters[1].attack && fighters[1].stun <= 0) {
      const available = DUEL_ABILITIES[this.characters()[1].id];
      const slots = DUEL_ABILITY_SLOTS.map((_, index) => DUEL_ABILITY_SLOTS[(index + this.cpuAttacks) % DUEL_ABILITY_SLOTS.length]);
      const slot = slots.find((index) => {
        const ability = available[index];
        if (fighters[1].cooldowns[index] > 0) return false;
        if (ability.type === 'attack') return distance <= ability.range
          && Math.abs(fighters[0].y - fighters[1].y) <= DUEL_FIGHTER_STATS.verticalHitRange;
        if (ability.type === 'heal') return fighters[1].health < DUEL_FIGHTER_STATS.maxHealth;
        if (ability.type === 'guard') return distance < 22 && fighters[1].guard === 0;
        return distance > 18 && fighters[1].haste === 0;
      });
      const special = slot === undefined ? null
        : this.activateAbility(fighters[1], available[slot], slot);
      const cpuAttack: AttackKind = this.cpuAttacks % 2 ? 'kick' : 'punch';
      if (special) {
        fighters[1] = special;
        this.cpuAttacks++;
        this.cpuCooldown = 800;
      } else if (distance <= ATTACKS[cpuAttack].range) {
        fighters[1].attack = { kind: cpuAttack, elapsed: 0, connected: false };
        this.cpuAttacks++;
        this.cpuCooldown = 800;
      }
    }

    for (const player of [0, 1] as const) {
      const fighter = fighters[player];
      fighter.stun = Math.max(0, fighter.stun - ms);
      fighter.landing = Math.max(0, fighter.landing - ms);
      const isCpu = player === 1 && this.mode() === 'cpu';
      if (isCpu ? cpuBlocking : this.held(player, 'block')) this.beginBlock(fighter);
      else this.endBlock(fighter);
      const direction = isCpu
        ? (distance > 12 ? Math.sign(fighters[0].x - fighter.x) : 0)
        : Number(this.held(player, 'right')) - Number(this.held(player, 'left'));
      if (!fighter.blocking && fighter.stun === 0) {
        if (direction !== 0) fighter.facing = direction < 0 ? 'left' : 'right';
        fighter.x = Math.max(7, Math.min(93, fighter.x + direction * DUEL_FIGHTER_STATS.moveSpeed * seconds
          * (fighter.haste > 0 ? 1.5 : 1)
          * (fighter.attack ? DUEL_FIGHTER_STATS.attackMoveMultiplier : 1)));
      }
      if (fighter.velocityY !== 0 || fighter.y > 0) {
        fighter.y = Math.max(0, fighter.y + fighter.velocityY * seconds);
        fighter.velocityY -= GRAVITY * seconds;
        if (fighter.y === 0 && fighter.velocityY < 0) {
          fighter.velocityY = 0;
          fighter.landing = LANDING_MS;
        }
      }
      if (fighter.attack) fighter.attack.elapsed += ms;
    }

    if (fighters[1].x - fighters[0].x < MIN_DISTANCE) {
      const center = (fighters[0].x + fighters[1].x) / 2;
      fighters[0].x = Math.max(7, Math.min(93 - MIN_DISTANCE, center - MIN_DISTANCE / 2));
      fighters[1].x = fighters[0].x + MIN_DISTANCE;
    }
    for (const player of [0, 1] as const) {
      fighters[player].moving = Math.abs(fighters[player].x - previous[player].x) > 0.001;
    }

    const hits: { target: DuelPlayer; damage: number; stun: number; push: number }[] = [];
    for (const player of [0, 1] as const) {
      const attacker = fighters[player];
      const target: DuelPlayer = player === 0 ? 1 : 0;
      const defender = fighters[target];
      const attack = attacker.attack;
      if (!attack) continue;
      const details = attack.ability ?? ATTACKS[attack.kind];
      if (!attack.connected && attack.elapsed >= details.start && attack.elapsed <= details.end
        && Math.abs(attacker.x - defender.x) <= details.range
        && Math.abs(attacker.y - defender.y) <= DUEL_FIGHTER_STATS.verticalHitRange) {
        attack.connected = true;
        hits.push({
          target, damage: details.damage,
          stun: attack.ability?.stunMs ?? DUEL_FIGHTER_STATS.hitStunMs,
          push: attack.ability?.push ?? 0,
        });
      }
      if (attack.elapsed >= details.duration) attacker.attack = null;
    }
    for (const hit of hits) {
      const fighter = fighters[hit.target];
      let damage = hit.damage;
      if (fighter.blocking) {
        const absorbed = Math.min(fighter.blockHealth, damage);
        fighter.blockHealth -= absorbed;
        damage -= absorbed;
        if (fighter.blockHealth === 0) this.endBlock(fighter);
      }
      if (damage > 0) {
        fighter.health = Math.max(0, fighter.health - (fighter.guard > 0 ? Math.ceil(damage / 2) : damage));
        fighter.stun = Math.max(fighter.stun, hit.stun);
        fighter.attack = null;
        fighter.x = Math.max(7, Math.min(93, fighter.x + (hit.target === 0 ? -hit.push : hit.push)));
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
