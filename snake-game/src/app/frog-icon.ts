import { Component } from '@angular/core';

@Component({
  selector: 'app-frog-icon',
  template: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="53" rx="23" ry="6" fill="#172f1c" opacity=".22" />
      <g stroke="#294d27" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">
        <path fill="#648c43" d="M22 35C14 34 9 39 9 46l5 4-5 5-4-1-2 2 6 2 3-3 3 4 2-1-2-5 5-4 7 3zM42 35c8-1 13 4 13 11l-5 4 5 5 4-1 2 2-6 2-3-3-3 4-2-1 2-5-5-4-7 3z" />
        <path fill="#82a958" d="M22 20c-5 1-8 5-9 10l-5 4-4-1-2 2 6 2 4-2 1 4 2-1 1-6 9-5zM42 20c5 1 8 5 9 10l5 4 4-1 2 2-6 2-4-2-1 4-2-1-1-6-9-5z" />
        <path fill="#759c4c" d="M19 22c-2-5 0-11 5-13 3-1 5 0 8 1 3-1 5-2 8-1 5 2 7 8 5 13 4 7 5 17 1 24-3 6-8 9-14 9s-11-3-14-9c-4-7-3-17 1-24z" />
        <path fill="#94b766" stroke="none" d="M22 23c-1-5 3-9 10-9s11 4 10 9c3 7 3 16 0 22-2 4-6 6-10 6s-8-2-10-6c-3-6-3-15 0-22z" />
        <path fill="none" stroke="#d0d69b" opacity=".7" d="M23 27c-2 9-1 16 3 20M41 27c2 9 1 16-3 20" />
        <circle cx="23" cy="13" r="6" fill="#769e4c" />
        <circle cx="41" cy="13" r="6" fill="#769e4c" />
        <circle cx="23" cy="12" r="3.6" fill="#c6a45e" stroke="#43552d" />
        <circle cx="41" cy="12" r="3.6" fill="#c6a45e" stroke="#43552d" />
      </g>
      <g fill="#203124">
        <ellipse cx="23" cy="12" rx="1.3" ry="3" />
        <ellipse cx="41" cy="12" rx="1.3" ry="3" />
        <circle cx="28" cy="19" r="1" /><circle cx="36" cy="19" r="1" />
      </g>
      <g fill="#557b3c" opacity=".75">
        <ellipse cx="27" cy="30" rx="2.5" ry="1.5" /><ellipse cx="38" cy="28" rx="2" ry="1.4" />
        <ellipse cx="33" cy="36" rx="3" ry="1.8" /><ellipse cx="25" cy="41" rx="1.7" ry="1.2" />
        <ellipse cx="39" cy="42" rx="2.4" ry="1.5" />
      </g>
    </svg>
  `,
  styles: ':host, svg { display: block; width: 100%; height: 100%; }',
})
export class FrogIcon {}
