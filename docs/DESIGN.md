# Pillow Keep: how it plays

Written while the game was part of Couch, and moved here with it. File names may be from before the move.

**Pillow Keep Solo** (solo island; a single-player Diablo-like, the keep tower on the west bank). Pick
a hero, each with its own save: the **Pillow Knight** (melee, lots of health; main stat Strength), the
**Feather Archer** (arrows from afar; Dexterity) or the **Bubble Wizard** (bubbles that trap, spells,
lots of mana; Magic). It plays with mouse and keyboard like Diablo (the gamepad still works). On the
first floors the controls come one at a time, each when it is useful, for the input in use (skippable; see
*Onboarding (tutorials)*):

Each act has its own look (patchwork walls, hedges, foam, clouds), its own trap (a circle on the floor first;
it hurts grumbles too, so lure them in), and its own grumble: the *Balloon Grumble* pops and takes its friends
along, the *Nurse Grumble* mends the others, the *Soap Skater* bounces off the walls, and the *Dreamer* hides
between two echoes (the real one has the star). Floors can hold two **wishing stones** (stand on one for 45
seconds of its blessing; the other goes out), **jars** to smash, a **coin thief** to corner, a **grumpy chest**
(three waves, then treasure), and a **secret closet** behind a cracked, glittering wall (bonk it three times).
The first floor stays plain. Code: `src/scenes/keepsolo/more.js`; test: `tests/more.test.mjs`.

| Mouse and keyboard | |
|---|---|
| Left click the floor (hold to keep walking) | walk there, on a path around walls |
| Left click a grumble, nest or boss (hold to keep going) | walk up and attack it; held, it stays your target even when the pointer slides off it (the whole grumble and a little around it is clickable) |
| Left click an item name, chest, locked door, portal, person or shop | walk there and use it |
| Shift + left click | attack in place toward the pointer (at the grumble under it) |
| Right click | the skill on the right button, cast at the pointer (at the grumble under it; shots lead a walking grumble) |
| 1 2 3 4 | the four hotbar skills, cast at the pointer |
| Walking with the keys and clicking a grumble | it stays your target: the attack comes as soon as it is in reach |
| 5 6 7 8 | drink / read from the belt column (a belt worn gives a second row) |
| Alt (hold) | names of everything on the floor (rare and better always show) |
| I / C / T | bag / hero page (stat points) / skill tree; Esc closes |
| Mouse wheel | zoom out a little (never closer than the normal view) |
| The keyboard player's own keys (WASD, Space, E, Q) | still walk, attack, class move and skill like the gamepad; with the mouse in use, Space attacks toward the grumble under the pointer |

| Gamepad | |
|---|---|
| Stick | walk (aim help on attacks) |
| A | attack (talk and use in town) |
| Y (town) | the emote wheel (G on a keyboard; see Controls, Emotes): the townsfolk nearby join in. In the keep, panels and menus Y is A as before |
| B | the class move: block (hold), dodge roll, bubble hop |
| tap C / hold C | the skill on C (picks up gear you stand on) / menu: skills (choosing one puts it on C and the right button), potions, Town Portal, bag, hero page, skill tree |
| In panels | the stick moves a hand pointer, A clicks, C right-clicks, B closes |

The HUD has a red health orb and a blue mana orb with the belt, the mouse buttons and keys 1-4
between them, and badges for unspent points. Skills cost mana (it comes back slowly; blue potions
refill it) and big ones have a short recharge. Every level gives 5 stat points (Strength, Dexterity,
Magic, Vitality: +1% damage per point of the main stat, +2 health per Vitality, mana from Magic,
attack speed from Dexterity, armor from Strength) and a skill point; each class has a tree of ten
skills with ranks 1-5 (Knight: Cushion Block, Big Bonk, Pillow Spin, Pillow Rush, Thick Stuffing,
Feather Quake, Pillow Leap, Pillow Power, Brave Cheer, Pillow Avalanche; Archer: Dodge Roll, Snooze
Arrow, Feather Fan, Big Arrow, Sharp Eye, Feather Rain, Feather Trap, Light Feet, Owl Friend, Star
Arrow; Wizard: Bubble Hop, Soap Bolt, Bubble Ring, Bubble Bomb, Deep Thoughts, Snooze Cloud, Bubble
Shield, Soapy Power, Bubble Storm, Big Splash). Gear can need stats ("Needs 25 Strength", red when not
met). The bag is a Diablo grid (10x4; charms and potions 1x1, helmets, gloves, boots and orbs 2x2,
belts 2x1, armor, bows, quivers, big pillows, staves and big shields 2x3, pillows and wands 1x3):
drag and drop or click to pick up and put down (swapping with the item under it), right click to
wear or drink, Ctrl+click to the stash or to sell at a shop, and a tooltip that compares with what you
wear (green ▲ = better). Gold is just a number (walk over coins). Magic and better items drop
unidentified: Old Snorewell the sage identifies them for coins (and resets stat and skill points for
coins), or read an Identify scroll and click the item. Town Portal scrolls (Auntie Fizz sells them,
grumbles and chests drop them) open the portal home and back to the same spot.

Pillowby has Bolster's forge (upgrade gear up to +5 with coins and fluff, salvage into fluff), Auntie
Fizz's shop (red and blue potions, scrolls, a potion belt, mystery boxes; sell here), the 14x10 stash
shared by the profile's three heroes, the quest board, the sage and four more townsfolk with jokes;
everything they say is read aloud. The gate leads to any floor reached: four acts of three random
floors (Pillow Fort Cellars, Feather Forest, Bubble Bath Grotto, the Dream Keep) ending in Big Teddy,
Honk the Goose, Captain Quack and the Sleepy Sheep (every boss attack is painted on the floor first),
then the endless Deep Keep. Dungeons are dark with a warm light circle around the hero (bigger with
"+light radius" gear and next to torches); town stays bright. Champion packs (blue names, shared
modifiers, a sure item from the last one), unique grumbles (gold names, followers, 1-2 better items)
and twelve hand-made named uniques (three per act, such as Sir Snorts-a-Lot and Admiral Rubberducky)
have modifiers: fast, extra tough, jelly trail, bubble shield, blinking, sleepy aura, splitter. Gear is
rarer than in co-op (about 3-4 items per floor: most drops are coins, potions and scrolls). Beating the
Sleepy Sheep opens **Nightmare**, and on Nightmare **Hell**: all four acts again (and their own Deep
Keep) with stronger grumbles, more modifiers and higher item levels (marked ☾ and ✹). At zero health
you faint and wake up in town; your bag (not what you wear, not the belt, never the stash) waits where
you fainted until you walk over it, and only the newest dropped bag is kept. Old saves load into the
new bag (what does not fit goes to the stash, then a lost-and-found chest in town) with their points
to spend. Progress is saved per profile.
