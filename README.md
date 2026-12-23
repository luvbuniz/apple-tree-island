# Apple Tree Island

**[Play Apple Tree Island](https://luvbuniz.github.io/apple-tree-island/)** in your browser. Nothing to install.

A gentle 3D game for kids ages 5 to 8. Find lost pets, build them homes, and wake up the sleepy Moon.

No ads, no accounts, no chat, no monsters, and no way to lose.

## What you do
- **Make your own character** and give them any name you like.
- **Build whenever you want.** Tap Build and put up houses, castles, gardens and cozy rooms, piece by piece, or drop in a whole house and change it. Walk inside when you are done.
- **Pick a quest, or don't.** The Quests window offers a few to choose from. Each one wins something new to build with, a color or a hat. Stop any time.
- **Find lost pets and name them yourself.** There are name ideas for anyone who is stuck.
- **Feed, wash, cuddle and play.** Each pet that finds a home opens the Moon's eyes a little more.
- **Explore.** Eight places to find, twelve hidden star stones, bouncy mushrooms, and apple trees to tap.
- **Keep collecting.** There are 24 pets to meet and 20 prizes to win.

Foxley the Fox Queen shows the way, with Luna the gardener, Milo the builder and Otto the otter.

## Good to know
- Nothing has to be done in order. Every line is short and spoken by a recorded voice.
- Made for touch screens. Works on tablets, phones and computers.
- Up to six players on one device, each with their own character and island.
- Everything is saved on the device itself. The game does not send anything anywhere.

## Status
First version. Still being tested.

## Files
- `index.html` page and styles
- `game.js` island, quests and activities
- `build.js` the building pieces
- `wild.js` the hills, river, lake, woods, cave and beach
- `models.js` characters, pets, pet houses and big prizes
- `audio.js` songs, animal voices and voices
- `voices.bin`, `voices.json` the recorded lines
- `sw.js` lets it work offline after the first visit
- `vendor/` Three.js

Open it through a web server, not by double-clicking the file:

    python3 -m http.server 8771

The game starts with lighter graphics on tablets, and steps down further by itself if it ever runs slowly.

Built with [Three.js](https://threejs.org) (MIT license). Voices made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0 license).
