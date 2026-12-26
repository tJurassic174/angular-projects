import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FrogIcon } from './frog-icon';
import { Header } from './header';

@Component({
  selector: 'app-home',
  imports: [FrogIcon, Header, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {}
