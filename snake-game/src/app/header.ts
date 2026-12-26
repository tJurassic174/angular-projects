import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ColorSettingsService } from './color-settings.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/" aria-label="Arcade home">
        <span class="brand-mark" aria-hidden="true">S</span>
        <span>THE ARCADE <small>CLASSICS CLUB</small></span>
      </a>
      <div class="top-actions" (keydown)="$event.stopPropagation()" (keydown.escape)="settingsOpen.set(false); settingsToggle.focus()">
        <span class="top-label"><span class="status-dot"></span> READY PLAYER ONE</span>
        <button #settingsToggle class="settings-toggle" type="button" aria-label="Settings" aria-controls="color-settings"
          [attr.aria-expanded]="settingsOpen()" (click)="settingsOpen.set(!settingsOpen())">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/>
            <path d="m19.4 15 .2 2-2 2-2-.2-1.3.8-.6 1.9h-3l-.6-1.9-1.3-.8-2 .2-2-2 .2-2-.8-1.3-1.9-.6v-3l1.9-.6.8-1.3-.2-2 2-2 2 .2 1.3-.8.6-1.9h3l.6 1.9 1.3.8 2-.2 2 2-.2 2 .8 1.3 1.9.6v3l-1.9.6-.8 1.3Z"/>
          </svg>
        </button>
        @if (settingsOpen()) {
          <section id="color-settings" class="settings-panel" aria-label="Color settings">
            <div class="settings-heading">
              <h2>Settings</h2>
              <button type="button" class="settings-close" aria-label="Close settings" (click)="settingsOpen.set(false); settingsToggle.focus()">×</button>
            </div>
            <p>Customize your dark arcade colors.</p>
            <label>Background color <input type="color" [value]="settings.colors().background" (input)="changeColor('background', $event)"></label>
            <label>Primary color (panels) <input type="color" [value]="settings.colors().primary" (input)="changeColor('primary', $event)"></label>
            <label>Secondary color (buttons) <input type="color" [value]="settings.colors().secondary" (input)="changeColor('secondary', $event)"></label>
            @if (settings.error()) {
              <p class="settings-error" role="alert">{{ settings.error() }}</p>
            }
            <button type="button" class="settings-reset" (click)="settings.reset()">RESET COLORS</button>
          </section>
        }
      </div>
    </header>
  `,
})
export class Header {
  readonly settings = inject(ColorSettingsService);
  readonly settingsOpen = signal(false);

  changeColor(setting: 'background' | 'primary' | 'secondary', event: Event): void {
    const input = event.target as HTMLInputElement;
    this.settings.setColor(setting, input.value);
    input.value = this.settings.colors()[setting];
  }
}
