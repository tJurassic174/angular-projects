import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from './app.routes';
import { ColorSettingsService } from './color-settings.service';
import { Snake } from './snake/snake';

describe('Color settings', () => {
  afterEach(() => {
    localStorage.removeItem('arcade-colors');
    localStorage.removeItem('arcade-colors-v2');
    for (const setting of ['background', 'primary', 'secondary']) {
      document.documentElement.style.removeProperty(`--arcade-${setting}`);
    }
  });

  it('updates and saves colors from the header across pages', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/');
    const header = harness.routeNativeElement!.querySelector('app-header')!;
    header.querySelector<HTMLButtonElement>('.settings-toggle')!.click();
    harness.fixture.detectChanges();

    const inputs = header.querySelectorAll<HTMLInputElement>('input[type="color"]');
    const colors = ['#112233', '#203040', '#aabbcc'];
    inputs.forEach((input, index) => {
      input.value = colors[index];
      input.dispatchEvent(new Event('input'));
    });
    harness.fixture.detectChanges();
    expect(document.documentElement.style.getPropertyValue('--arcade-background')).toBe(colors[0]);
    expect(document.documentElement.style.getPropertyValue('--arcade-primary')).toBe(colors[1]);
    expect(document.documentElement.style.getPropertyValue('--arcade-secondary')).toBe(colors[2]);
    expect(JSON.parse(localStorage.getItem('arcade-colors-v2')!)).toEqual({
      background: colors[0], primary: colors[1], secondary: colors[2],
    });

    await harness.navigateByUrl('/snake');
    const nextHeader = harness.routeNativeElement!.querySelector('app-header')!;
    nextHeader.querySelector<HTMLButtonElement>('.settings-toggle')!.click();
    harness.fixture.detectChanges();
    expect(nextHeader.querySelector<HTMLInputElement>('input[type="color"]')!.value).toBe(colors[0]);

    TestBed.resetTestingModule();
    expect(TestBed.inject(ColorSettingsService).colors().background).toBe(colors[0]);
  });

  it('rejects unreadable colors and can restore defaults', () => {
    const settings = TestBed.inject(ColorSettingsService);
    settings.setColor('background', '#ffffff');
    expect(settings.colors().background).toBe('#18211c');
    expect(settings.error()).toContain('darker');
    settings.setColor('primary', '#ffffff');
    expect(settings.colors().primary).toBe('#26342a');
    expect(settings.error()).toContain('darker');
    settings.setColor('secondary', '#000000');
    expect(settings.colors().secondary).toBe('#a7c993');
    expect(settings.error()).toContain('lighter');
    settings.setColor('primary', '#203040');
    expect(settings.error()).toBe('');
    settings.reset();
    expect(settings.colors().primary).toBe('#26342a');
    expect(JSON.parse(localStorage.getItem('arcade-colors-v2')!).primary).toBe('#26342a');
  });

  it('migrates saved colors without changing the existing appearance', () => {
    localStorage.setItem('arcade-colors', JSON.stringify({
      background: '#112233', primary: '#aabbcc', secondary: '#203040',
    }));
    const settings = TestBed.inject(ColorSettingsService);
    expect(settings.colors()).toEqual({
      background: '#112233', primary: '#203040', secondary: '#aabbcc',
    });
    expect(JSON.parse(localStorage.getItem('arcade-colors-v2')!)).toEqual(settings.colors());
  });

  it('lets settings inputs use keys without controlling the game', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/snake');
    const game = harness.routeDebugElement!.componentInstance as Snake;
    const turn = vi.spyOn(game, 'turn');
    const pause = vi.spyOn(game, 'togglePause');
    const header = harness.routeNativeElement!.querySelector('app-header')!;
    const toggle = header.querySelector<HTMLButtonElement>('.settings-toggle')!;
    toggle.click();
    harness.fixture.detectChanges();

    const input = header.querySelector<HTMLInputElement>('input[type="color"]')!;
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
    input.dispatchEvent(arrow);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
    expect(arrow.defaultPrevented).toBe(false);
    expect(turn).not.toHaveBeenCalled();
    expect(pause).not.toHaveBeenCalled();

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    harness.fixture.detectChanges();
    expect(header.querySelector('.settings-panel')).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });
});
