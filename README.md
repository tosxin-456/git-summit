# Git Summit

Your GitHub year is a mountain. Climb it.

**[Play it](https://play-git-summit.vercel.app)**

![A climber leaping between blocks numbered with commit counts, up a snowy ridge](public/og.jpg)

Type a GitHub username. Your contribution graph appears, a line traces a route through it, and it lifts into the mountain. Every week is a leap, and only the days with commits hold your weight. You have three ropes: miss a landing and one catches you, miss with none left and you fall. Land on other climbers to steal theirs. Your busiest month is a storm.

## Run it

```sh
npm run dev    # http://localhost:5180
npm test
```

No keys and nothing to install. Node 20 or newer.

## Where things are

- `public/game.js`: the rules. A fixed step, so the same year and inputs give the same climb.
- `public/world.js`: the 3D ridge, climbers and weather, with three.js.
- `public/main.js`: screens, controls and the ending.
- `public/flags.js`: flags kept on your device, and flags carried in shared links.
- `lib/calendar.js`, `api/calendar.js`: read GitHub's public contribution calendar.
- `dev/server.mjs`: local server only.

## Credits

Inspired by [Git Fall](https://github.com/Sammy949/gitfall) by Samuel Urah Yahaya. All code and art here is its own. 3D by [three.js](https://threejs.org) (MIT).
