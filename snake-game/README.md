# Snake

A classic Snake game built with Angular.

## Run locally

Install a Node.js version supported by Angular 22 (22.22.3 or later in the 22.x series, 24.15.0 or later in the 24.x series, or 26.0.0 or later), then run:

```sh
npm install
npm start
```

Open the address printed in the terminal (usually http://localhost:4200).

## How to play

Pick Snake on the home page (or go to `/snake`). The logo at the top takes you back home, which ends the current run.

Start with no lives and use the arrow keys, WASD, or the on-screen arrows to steer. Eat dots to grow and earn points; going through a wall brings you out on the opposite side, but avoid your tail and the randomly placed blockers. You earn a life every 8 points. Hitting a blocker or your tail with a life uses it and cuts your snake in half (the blocker is smashed); without a life, the game ends. Two more blockers appear every 10 points. Use the pause button or P to pause and resume.

The arcade uses dark mode on every page. Open Settings in the header to customize the background, panel (primary), and button and accent (secondary) colors. Colors are saved in your browser and must keep text readable.

## Frogger

Pick the frog on the home page (or go to `/frogger`). Hop with the arrow keys, WASD, or the on-screen arrows; P pauses. Dodge traffic, ride logs and floating lily pads across the river, and fill all five home lily pads to reach the next, faster level. You have three lives and 30 seconds per frog.

Forward hops are animated; the game respects your device's reduced-motion setting.

## Pac-Man

Pick Pac-Man on the home page (or go to `/pacman`). Steer with the arrow keys, WASD, or the on-screen arrows; P pauses. Eat every pellet to clear the maze. Large pellets temporarily let you eat ghosts for bonus points. You have three lives, and clearing the maze starts a new level.

Shared directional keys, movement vectors, and on-screen button definitions are exported from `src/app/constants/controls.ts` for use by all games. Each game keeps its own movement rules.

Run `npm test` for the tests and `npm run build` for a production build.
