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

## Neon Duel

Pick Neon Duel on the home page (or go to `/neon-duel`), then choose the computer or two-player mode and select Rook, Flux, Ember, or Vesper. Selected fighters and their backstories appear in the preview panel. In two-player mode, each player chooses a different fighter; in single-player mode, the computer randomly chooses one of the other fighters for each duel, including rematches. Start the duel to enter the moonlit monastery courtyard. The game screen expands and page scrolling is disabled during play; pausing restores the page. Player 1 uses A/D to move, Space to jump, S to block, F to punch, and G to kick. On the game screen, player 1 can also left-click to punch or hold right-click to block. Player 2 uses the arrow keys to move, jump, and block, K to punch, and L to kick. Fighters face the direction they move. Holding block creates a bubble with 20 health that absorbs attack damage; excess damage hits the fighter. Releasing it, breaking it, or pausing starts a 10-second cooldown, which pauses with the game. On-screen controls are available for both players. P pauses the round; the fighter with more health when time expires wins. After a round, choose a rematch or select different fighters.

Each fighter has five abilities, listed with their effects in the fighter preview. Player 1 can use Q, W, E, R, and T or the on-screen buttons; player 2 uses the on-screen ability buttons. Each ability has its own five-second cooldown, which pauses with the game and resets for a new round. Rook's first ability is his normal kick; G still works independently. Healing cannot be activated at full health. The computer also uses abilities.

Directional keys, movement vectors, and on-screen button definitions are exported from `src/app/constants/controls.ts`, along with Neon Duel's two-player and action controls. Character names, starting values, and gameplay stats are in `src/app/constants/characters.ts`. Each game keeps its own gameplay rules and visuals.

Run `npm test` for the tests and `npm run build` for a production build.
