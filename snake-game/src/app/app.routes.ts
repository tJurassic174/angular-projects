import { Routes } from '@angular/router';
import { Frogger } from './frogger/frogger';
import { Home } from './home';
import { NeonDuel } from './neon-duel/neon-duel';
import { Pacman } from './pacman/pacman';
import { Snake } from './snake/snake';

export const routes: Routes = [
  { path: '', component: Home, title: 'The Arcade' },
  { path: 'snake', component: Snake, title: 'Snake | The Arcade' },
  { path: 'frogger', component: Frogger, title: 'Frogger | The Arcade' },
  { path: 'pacman', component: Pacman, title: 'Pac-Man | The Arcade' },
  { path: 'neon-duel', component: NeonDuel, title: 'Neon Duel | The Arcade' },
  { path: '**', redirectTo: '' },
];
