# First Fire

**Goal:** a survival game for people who like crafting and science: wake on an island 3,000 years from now and rebuild, starting with fire.

## Files
- `woman.js`, `man.js`: the player's body (also how friends see each other). One file holds every hairstyle and outfit in white; `dress` in `game.js` picks the parts and paints them in the chosen colours. Each also holds the close-up hand you see in front of you. Made by `art/you.py` (`python art/you.py woman`, then `python art/you.py man`).
- `trees.js`: all trees (two palms, breadfruit, two broad trees, the great round tree) and one small picture with all the leaves. Made by the scripts in `art/`, never edited by hand.
- `huts.js`: the two village homes, each in six steps (marked ground, posts, frame, walls, roof, bed). Made by `art/huts.py`, never edited by hand. `art/kit.py` holds the tools shared with `art/trees.py`.
- `iola.js`, `josiah.js`: their bodies, movements and stone shells. Made by the scripts in `art/`, never edited by hand.
- `art/figure.py`: the shared Blender toolkit (sculpting, skeleton, posing, stone statue, writing files). `art/iola.py` and `art/josiah.py`: one small file per person. Setup: `pip install bpy scikit-image scipy`; run `python art/iola.py`, a few seconds. The `.blend` files are for looking at in Blender; changes made in them by hand do not reach the game.
- `art/leaves.py` then `art/trees.py`: the trees. The first models real leaves and takes their picture (`leaves.png`: red = leaf or gap, green = light, blue = yellow). The second sculpts trunks, places leaf cards and paints the soft shade in. In `game.js`: `treeG`, `treeMat`, `wood`. Every third tree is a breadfruit tree with fingered leaves. Keep the crown shapes where the fruit hangs (`fruits`).
- `index.html` – open this to play. Page layout, buttons, colours.
- `ideas.js` – items, recipes, food values, cooking and tool life. Easiest file to change.
- `craft.js` – backpack, crafting grid, recipe book, tool wear.
- `game.js` – the island, player, day and night, building, water, food, saving. Settings are at the top.
- `world.js` – shape of the real coastline. Do not edit by hand.
- `three.min.js` – the 3D drawing library.
- `party.js` – carries messages between players. `peerjs.min.js` – the library it uses to connect browsers.

## What works
- Gather, craft in a grid, chop, mine, make fire before the first night.
- Building: floor, wall, window wall, door, roof, bed. Pieces snap to a grid. Hold the axe and press E to take a piece back.
- Water: spring (raw, 3 in 10 chance of illness), boiled water (safe), sea water (makes you thirstier, boil it for salt).
- Food: coconut flesh, roast crab, roast breadfruit, island feast.
- Axe and pick last 40 hits. Craft with a sharp flake to sharpen.
- First sleeper: study, 3 warm wraps, coconut oil, 2 torches (or a campfire) close by, then a breathing mini-game. Give her boiled water and food. Iola then lives at your camp, tells her story, brings a gift each morning and replants up to 10 trees a day.
- Iola's movements: asleep, weak, rise, idle, talk, walk, run, warm (hands at the fire), plant (seeds near the camp). `actor` in `game.js` plays the movements for both of them. All stone sleepers on the beach use her statue.
- Second sleeper, Josiah Baptiste: strong, loud, kind, always working (loads bananas, sings, axe called Miss Beverley). He hums inside the stone after Iola has told her story. 2 warm wraps, then soap (the inner crust is greasy), then push together in a rhythm, then three meals. Along: he follows and chops the tree or rock you hit. At camp: 3 trees a day, stacked by the fire (`palStep`). He leaves trees with breadfruit, lizards or nests, and trees near buildings. His state is `G.pal` and `G.wake2`. **His body is made in Blender** (`josiah.js`): one skin, 25 bones, 9 movements (idle, talk, hungry, walk, run, carry, chop, lift, cheer). `joMove` in `game.js` picks the movement, blends between them, matches steps to speed and the axe to the hit, and makes him blink and look at you.
- Village life: once Iola and Josiah have told their stories they live days of their own. Morning: food (Iola fishes, Josiah gets a coconut and then fishes). Day: Josiah brings wood to the fire as before, and both build their own home, 4 loads a day, 12 loads in all, so about 3 days. The player can bring a load too (2 palm leaves for Iola, a log for Josiah). Evening: they eat by the fire and leave spare roast fish. Night: they sleep, in bed once there is a roof. Asking them along, talking, or the conch always comes first. Homes and people are on the map. Rescued animals are never hunted.
- The listening station: rope and grappling hook, Iola walks with you (`Set off with Iola`), climbing mini-game (hands, grip, gusts, two ledges), the recorder drum (find 3 strange marks), signal fire (3 logs plus a burning torch or bow drill), and an answer from a boat.
- Lizards (colours from real St Vincent photos): 4 ground lizards and 9 tree lizards, frozen in ash. A warm wrap frees one. Freed ground lizards can lead you to fruit or healing plants. Morning dew frees two tree lizards a day.
- Jackspana (red paper wasps, coloured from a real photo): 3 frozen nests and 4 empty ones on trees. A warm wrap frees them. They sting if you run nearby or chop their tree; walking slowly or holding a torch is safe. Aloe gel cures stings. While any nest is awake, thyme and aloe give double and empty nests return each morning.
- Nest paper: paper tinder, and a paper lantern (light only, no warmth, safe on wooden floors).
- Sunset sky matched to real St Vincent photos (orange near the sun, dark clouds with gold edges, sunrays, golden path on the sea). Same look at sunrise.
- Game controllers (Retroid, Xbox, Bluetooth pads): sticks walk and look, A use/chop, X place, Y craft, B back, L1/R1 choose item, Select hint. Each button just presses the matching key.
- Greenery shaped after real photos: feathered palms, leafy trees and bushes, red ixora, sago palms, beach vines (my addition) and one great round tree. Trunks did not move, so old saves still fit. Fewer leaves on touch devices.
- Fishing: shell hook + rod (workbench) + bait (cut-up crab or ballyhoo). Cast from the shore, strike when the float goes under, then hold to pull and let go when the line is tight. Which fish bite depends on time of day, bait and light. Parrotfish are always released (St Vincent banned catching them in 2019). Roast jackfish + roast breadfruit + leaf = the national dish.
- Slingshot: two arms, handle and cord (workbench), plus pebbles (one stone alone in the grid makes 6). Hold F (X on a controller, or the on-screen button) to pull, let go to shoot. Dots turn gold on a fruit, red on an animal, and it refuses to shoot animals. Coconuts and breadfruit grow back each morning.
- Canoe: a canoe log (6 logs in two rows, rope above the middle) is placed on sand near the sea, then built in stages at the log: shape with the axe (6), burn with a lit torch, scrape with a sharp flake (5), open with steam (3 stones, sea water, burning campfire), seal with breadfruit sap (flake at a breadfruit tree plus a shell). Paddle: 2 sticks above a log. `G.boat` = place, direction, stage; `G.aboard` = sitting in it. Forward paddles towards where you look, left/right turns, run is faster. Get out near a beach, or slip into the water to dive. Swimmers must stay within 14 m of the canoe in the strong current.
- Small island (`CAY`) added to the height map after all placement code, so old saves keep their layout. Sea grapes grow there and three stone brown noddies sit on the rocks. Freed noddies circle by day over the place where big fish feed (`shoalAt`, a new place each day). Mahi mahi and blackfin tuna only bite in deep water, best under the birds.
- Fireflies: three old mossy logs in the grass (`glades`) with stone beetles. A warm wrap wakes them; by day they hide under the bark, by night they fly. With a lantern or burning torch you can `Answer the flashes`: count, then flash the same number back, three times (`TALK`, mode `talk`). Then fireflies follow you until dawn (`G.glow`): a light that needs no hand and draws ballyhoo when fishing, but gives no warmth. All lights are one set of glowing dots (`flyPts`). A log hides if you build on it.
- Whistling frogs: four dasheen patches (`patches`), each with a stone frog on the tallest leaf. A warm wrap wakes it. Once one is awake, every night a singer whistles from a new hidden place (`singerSpot`). `whistle()` plays in the left or right ear and louder when close; rings show where it is, so it also works without sound. Running nearby makes it go quiet for 5 seconds. Finding it heals a little, once a night. Awake frogs eat insects, so each dasheen leaf picked gives two. Dasheen raw hurts; roast it, then mix with roast crab and boiled water for callaloo soup.
- Bumpy surfaces (`BUMP`, `relief()`): small pictures drawn by code when the game loads tell the light which way each spot leans, so sand, grass, boulders and bark look rough while the shapes stay simple. Boulders have their own paint (`stoneMat`) with moss on top; bark is found by colour (brown = trunk, green = leaf). Ground bumps fade with distance. Nothing moved, so old saves fit.
- Deep grass (`meadow`): a patch of tall grass travels with the player, so you always walk through it. It bends away from your legs and stays out of floors.
- Drop items: G (Shift+G the whole stack), or drag out of the crafting window. Storage chest: 7 logs at a workbench, 24 spaces.
- Quick switch: hold R, or L1/R1, or press long on a hotbar place. Time stops while it is open.
- Menu (`#pause`): Esc, P, Start or the top-right button. Three save files; file 1 uses the old storage names. Losing the window also pauses.
- Your character (`LOOKS`, `G.me`): name, skin, hair, clothes. Colours your hands; friends see the whole figure.
- Map: M, Select or the map button. `G.chart` holds the squares you have seen. Eight hidden finds (`relicParts`) with a small story each.
- Clear screen (`hudStep`): after a moment of walking, goal, bars and hotbar fade. They return when you stop, something changes or a bar is low. Messages sit top right, actions bottom right.
- Play together (`party.js` and the "playing together" part of `game.js`): one player shares their island with a five-letter code, three friends can join. Only changes are sent. The host keeps the time, the days and Iola. A guest keeps a backpack for each island, and their own save files are untouched. Guests cannot wake sleepers or do Iola's story steps. When one player sleeps, morning comes for all.
- Web version: github.com repository `first-fire`, with a Full screen button, home-screen icon and offline play (`sw.js`, `manifest.webmanifest`).
- Diving: walk into deep water to swim. Look down + forward dives; look up, hold Space (B on a controller) or let go to rise. About 38 seconds of breath, double after a sea moss drink. Running out costs health but never ends the game.
- Sea finds: sea moss (roast to gel; drink, longer-lasting wraps), sea lettuce (eat, fish broth), sargassum (burn to soda ash; soap), conch shell (horn that calls Iola). Reef life: robin, jacks, ballyhoo, parrotfish, lionfish, urchins (sting, never harmed), a hawksbill turtle.
- Healing plants: broad-leaf thyme makes a tonic (health, and no night cold for 150 seconds), aloe makes gel (health). Game remedies, not medical advice.
- Days and nights repeat. Sticks, stones, crabs and fruit return each morning. Trees only grow back once Iola is awake.
- Saves in this browser every few seconds. Collapsing wakes you the next day with everything kept.

## Not done or not checked
- Playing together was tested between two browsers on one computer with a local copy of the connecting service, not yet over the real internet between two homes. Some networks block direct connections. Joining shows four steps and keeps trying for 75 seconds. When the direct way is blocked, both sides switch to a relay (`relay()` in `party.js`): free public MQTT services (EMQX, HiveMQ, Eclipse), scrambled with a key only the two devices know. Tested against a local copy only, because this workspace cannot open that kind of connection. These services are meant for testing; if they prove unreliable, the next move is a paid or account-based relay. A device with the game behind another app or tab is asleep and cannot answer. The claude.ai page cannot connect; use the GitHub page.
- Not tested on a real phone. Balance (how fast thirst and hunger fall) needs a real player.
- One floor height per house; no stairs or upper floors.
- Collapsing on day 1 before fire skips to morning.

## Next ideas
- RULE: finish chapter 1 fully before starting chapter 2 (the mountain).
- Chapter 1, the sea, in small steps:
  1. DONE: fishing rod from the shore, with seven real fish.
  2. DONE: swimming and diving, sea moss and other sea finds.
  3. DONE: slingshot, for knocking down coconuts and breadfruit (never for animals).
  4. DONE: dugout canoe, a small island, brown noddies and two open-sea fish.
- DONE: fireflies and headlight beetles.
- DONE: whistling frogs and dasheen (callaloo).
- DONE: first visual upgrade, bumpy ground, rock and bark. Later, one at a time: richer colours, soft dark corners, wet shine, glowing leaves.
- DONE: resting. Sit anywhere (round button, Space, or B on a controller), sleeping mat (2 palm leaves + 2 dry grass, crossed over in the 2 x 2 grid, sleep next to a lit fire), hammock (cord, rope, cord in a row at the workbench, tied between two trees, naps of a few hours). Code: "resting" part of `game.js`, `G.mats`, `G.hams`; recipes in `ideas.js`. Save point before it: `a5db117`.
- DONE: two people in one canoe. `G.aboard` is the seat: 1 steers from the back, 2 rides in front (looks around, fishes, or paddles too for 35% more speed). If the steerer gets out, the rider takes over. Code: `SEATS`, `getIn`, `rideStep` in `game.js`. Save point before it: `d0b6551`.
- DONE: palm hat (30% less thirst by day) and rope sandals (10% faster). Worn things live in `G.wear`; the shapes hang on the head and foot bones (`accessorize`). Hair above the brim is hidden while a hat is on. Take off: crafting window, "Wearing".
- DONE: friends help with the whole story: waking both sleepers, food and water, listening to Iola and Josiah, walking to the tower, chopping with Josiah. Every story moment is one entry in `STEP` (`game.js`): `ok` (allowed?), `go` (what changes, host only), `pay` (what it costs), `show` (what everyone within 30 m sees). A visitor asks, the host decides and tells everybody. `lead` = who Iola or Josiah is walking with; if that friend leaves, they go home. Both players need the same version of the game. Save point before it: `2464eb2`.
- DONE: bark cloth and dyes. A sharp flake at a breadfruit tree peels 4 strips, once a day per tree (if you carry an empty shell and still need sap for the canoe, you get sap first). Stone + 2 strips = 2 cloth (by hand). 5 cloth + cord = clothes (workbench); the night cold hurts a third as much. New bushes: roucou (red dye with coconut oil) and wild indigo (blue dye with boiled water and soda ash); sea grapes give purple. Dye + plain clothes = coloured clothes. Colours are in `GARB`, sent to friends inside the `o` bits. The bushes are placed last and without the shared dice, so old islands keep their layout. Save point before it: `5b85543`.
- DONE: recipe wheel and favourites. The recipe book shows one category at a time on a wheel (swipe, tap, mouse wheel, arrow keys, L1/R1). A star (tap, T, or R2) puts a known recipe in Favourites, the first stop on the wheel. Favourites are kept per device (`first-fire-favourites`), for all save files. Code: `CATS`, `turn`, `star` in `craft.js`. A new recipe group appears on the wheel by itself; give it a picture in `FACE`. On short or narrow screens a compact layout in `index.html` keeps the crafting window from scrolling. Save point before it: `bc3f6cc`.
- Next for clothes and materials: leaf rain cape and carrying belt.
- Next for playing together: naps for visitors, waving and short messages, carrying a big log together.
- Next in chapter 1, wildlife still to add: termite nests.
- Chapter 2 mountain: real cloud-topped look, parrot, look-alike poisonous plants.
- The boat arrives: who is on it, and what do they know about the ash? (next chapter)
- Wake the other three sleepers, each with a skill.
- Blender: Josiah runs smoothly on the Retroid (checked by the player). Iola is done too. The player's character is done too, with a Female / Male choice (`G.me.body`; old saves start as Female). Next candidate: trees. Save points: `02f48c3` old Josiah, `2c60d86` old Iola, `d88e9c3` old player character.
- Blender world, step 1 of 6 DONE: trees and palms. Trees, fruit, lizards and nests stand where they did (nest trees are now a fixed list). Save point before it: `d9d3bce`. Next steps: bushes and plants, rocks and tower, tools and items, buildings and canoe, animals. Not yet tried on the real Retroid.
- FIXED: spinning heads (seen in the player's video). The animation mixer only writes a bone when its pose changes, so anything added on top (glance, blink, holding) must first be undone. `actor` keeps the clean pose in `clean`. A new bone that gets an extra turn must be listed there.
- DONE: daily life and homes (`folk`, `live`, `phase`, `siteFor`, `amble`, `lifeStep` in `game.js`). `live` returns what to do now, or null when the older habits go on. Only the host thinks; visitors get `f.act`, `f.home`, `f.face`. `f.home` = [x, y, z, direction, loads built]. New movements in `art/iola.py` and `art/josiah.py`: fish, eat, lie, weave, carry. Save point before it: `50a2764`. Next for the village: wake a third sleeper, a shared garden or cooking place, visiting each other, more to say about the day.
- Clay pots, garden.

## Save points
- `first-fire-v1` – before grid crafting. `first-fire-v2` – before building, water and food. `first-fire-v3` – before Iola. `first-fire-v4` – before the listening station. `first-fire-v5` – before lizards. `first-fire-v6` – before jackspana. `first-fire-v7` – before the sunset and controller. `first-fire-v8` – before the greenery. `first-fire-v9` – before fishing. `first-fire-v10` – before diving. `first-fire-v11` – before the slingshot. After that, GitHub keeps the history.

## Story so far (original)
Three thousand years ago cold ash fell from a clear sky and put everyone to sleep. It did not come from the volcano. Iola, who listened to the mountain for a living, thinks it was meant to protect people. Her recorder on the ridge may say from what. The recorder showed total silence, then three even beats: a signal, made by a mind. The same three beats were scratched again only days ago. A signal fire on the tower was answered by three flashes from a boat. Josiah, who was carrying a neighbour's fridge up the hill when the ash fell, pushed against his stone every day and never stopped singing.
