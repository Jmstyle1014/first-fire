# First Fire

A first-person survival and crafting game about science, set on St Vincent in the Caribbean. You wake from stone on a black-sand beach. Gather, craft, and make fire before night.

Runs in a web browser with touch, keyboard and mouse, or a controller. On Android, open the browser menu and choose "Add to Home screen" to play it full screen like an app.

Up to four people can share an island: choose "Play together", then "Get a code", and send the code or link to people you know. The free PeerJS service introduces the devices to each other, and players' devices then connect directly, so they can see each other's internet address. If a direct connection is blocked, messages go through a free public relay, encrypted between the players.

- `index.html` – the page, menus and styling
- `game.js` – the island, the player and everything that happens
- `ideas.js` – items and recipes
- `craft.js` – the crafting grid and bag
- `world.js` – the shape of the land
- `three.min.js` – the 3D library ([three.js](https://threejs.org), MIT licence)
- `party.js`, `peerjs.min.js` – playing together ([PeerJS](https://peerjs.com), MIT licence)
- `sw.js`, `manifest.webmanifest`, `icon-*.png` – full screen, home screen and offline play
- `NOTES.md` – what works and what comes next

Potions and remedies in the game are make-believe, not medical advice.
