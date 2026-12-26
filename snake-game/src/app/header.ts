import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/" aria-label="Arcade home">
        <span class="brand-mark" aria-hidden="true">S</span>
        <span>THE ARCADE <small>CLASSICS CLUB</small></span>
      </a>
      <span class="top-label"><span class="status-dot"></span> READY PLAYER ONE</span>
    </header>
  `,
})
export class Header {}
