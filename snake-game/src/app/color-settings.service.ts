import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

type ColorSetting = 'background' | 'primary' | 'secondary';
type ColorSettings = Record<ColorSetting, string>;

const STORAGE_KEY = 'arcade-colors-v2';
const LEGACY_STORAGE_KEY = 'arcade-colors';
const DEFAULT_COLORS: ColorSettings = {
  background: '#18211c',
  primary: '#26342a',
  secondary: '#a7c993',
};

function luminance(color: string): number {
  const channels = [1, 3, 5].map((index) => {
    const channel = parseInt(color.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function validColor(setting: ColorSetting, color: string): boolean {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return false;
  const colorLuminance = luminance(color);
  const textColor = setting === 'secondary' ? '#1b2b1d' : setting === 'background' ? '#dc8059' : '#adbea9';
  const textLuminance = luminance(textColor);
  const light = Math.max(colorLuminance, textLuminance);
  const dark = Math.min(colorLuminance, textLuminance);
  return (light + 0.05) / (dark + 0.05) >= 4.5
    && (setting === 'secondary' ? colorLuminance > textLuminance : colorLuminance < textLuminance);
}

@Injectable({ providedIn: 'root' })
export class ColorSettingsService {
  private readonly document = inject(DOCUMENT);
  readonly colors = signal<ColorSettings>({ ...DEFAULT_COLORS });
  readonly error = signal('');

  constructor() {
    try {
      const current = localStorage.getItem(STORAGE_KEY);
      const legacy = current === null;
      const saved = current ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (!this.isColorSettings(parsed, legacy)) throw new Error('Invalid saved color settings');
        this.colors.set(legacy
          ? { background: parsed.background, primary: parsed.secondary, secondary: parsed.primary }
          : parsed);
        if (legacy) this.save();
      }
    } catch (error) {
      console.warn('Could not load color settings.', error);
      this.error.set('Could not load saved colors. Using defaults.');
    }
    this.applyColors();
  }

  setColor(setting: ColorSetting, color: string): void {
    if (!validColor(setting, color)) {
      this.error.set(setting === 'secondary'
        ? 'Choose a lighter secondary color so button text remains readable.'
        : 'Choose a darker color to keep the page dark and text readable.');
      return;
    }
    this.colors.update((colors) => ({ ...colors, [setting]: color }));
    this.save();
  }

  reset(): void {
    this.colors.set({ ...DEFAULT_COLORS });
    this.save();
  }

  private isColorSettings(value: unknown, legacy: boolean): value is ColorSettings {
    if (typeof value !== 'object' || value === null) return false;
    return 'background' in value && typeof value.background === 'string' && validColor('background', value.background)
      && 'primary' in value && typeof value.primary === 'string' && validColor(legacy ? 'secondary' : 'primary', value.primary)
      && 'secondary' in value && typeof value.secondary === 'string' && validColor(legacy ? 'primary' : 'secondary', value.secondary);
  }

  private save(): void {
    this.applyColors();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.colors()));
      this.error.set('');
    } catch (error) {
      console.warn('Could not save color settings.', error);
      this.error.set('Colors changed, but could not be saved in this browser.');
    }
  }

  private applyColors(): void {
    const style = this.document.documentElement.style;
    for (const [setting, color] of Object.entries(this.colors())) {
      style.setProperty(`--arcade-${setting}`, color);
    }
  }
}
