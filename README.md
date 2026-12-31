# Storage Hub

Storage Hub gives you one searchable list of everything in your bag and your storages at home, and puts your bag away for you, each item into the storage tagged for it. It can also keep the items you always carry in your bag, tidy your storages and put drone deliveries away.

Survival Log makes you open storage after storage to find something, and again to put it back. Storage Hub adds a panel, opened from a chest button in the HUD, that lists every item in your bag, in every storage at home and in the workbench drawer, with a search box. From there you can take items into your bag, or put your bag away with each item going to the storage tagged for it. It can leave the items you always want on you in your bag, tidy a storage each time you open it, and put a drone's cargo away when it lands. Every move goes through the game's quick-move and pickup, so freshness and durability are kept.

## Features

- **The panel**: the chest button in the HUD opens a list of every kind of item in your bag, your storages at home and the workbench drawer, with icons, totals and a search box. Pick an item to see where it sits and how many are in each place, and take it or put it away from there.
- **Put away by tag**: "Put bag away" sends everything in your bag to the storages tagged for it. "Put floor away" does the same for what is lying on the floor at home, and puts anything no storage takes into your bag.
- **Mods menu**: both put-away actions are also in the Mods menu on the game's inventory screen and in the bag panel of most station screens, so you don't need the panel for them.
- **Keep in bag**: a list of items you always want on you, and how many of each. Putting your bag away leaves that many in your bag and stores the rest.
- **Rotting soon**: switches the list to food that spoils, soonest first, with where it sits and how long it has left.
- **Home storage list**: a searchable list of everything in your home storages. It is a "Home" tab on the bag panel at the stove, rat cage, brewing barrel, dye vat, shredder, ration press, drone trade and workbench, and at home whenever you open a storage, the neighbor's basket or the car trunk. On the inventory screen it is the "Home storage" window in the Mods menu. What a click does depends on where you are:
  - At the stove or rat cage, the list shows what the station can use first. Clicking a usable item puts it into the station, and anything else goes to your bag.
  - At the shredder, the workbench and the drone trade, a click puts in or offers one unit of a stack (with Stacking installed). In the drone trade, dragging an offered item from the drone onto the Home tab takes it back off the offer.
  - At an open storage or the trunk, a click puts the item in it.
  - At the basket, a click puts the item in the basket. What the neighbor wants right now is marked "Wanted" and listed first.
  - In the "Home storage" window, "Open" shows a storage beside your bag.

  Pointing at an item in the list shows its item tooltip when Info Pack 0.8.4 or later is installed (optional). Without it you get a short tooltip with the count and the storage.
- **Storage tabs at stations**: the stove, rat cage, brewing barrel, dye vat, shredder, ration press, drone trade and workbench get a bag tab for every home storage holding something they can use, next to the game's storage tabs.
- **Storage tabs at home**: at home, opening a storage, the neighbor's basket or the car trunk gives every home storage a tab above your bag, empty or not, each named after its storage, so you can move things between any of them. When they do not fit, the bag tab and Home stay put and the rest scroll by whole tabs with the arrows or the mouse wheel, and A and D bring the chosen tab into view. When you loot out exploring, the screen looks the same as without the mod.
- **Bag column for the hubs**: with Cooking Hub, Crafting Hub or Brewing Hub installed (optional), their screens at the stove, the workbench and the brewing barrel get a column from Storage Hub. It lists Home, your bag and every home storage, each with a bar for how full it is. A yellow dot marks a storage that has something the chosen recipe needs. Open one to see its items, merged into one tile per item or in its real slots, with search and Sort. Home also lists what lies on the floor at home, and you can move those items into a storage or your bag. Drag an item onto a storage to move it, or right click it for "Move to", which lists the best storages first. Drag a storage to change the order, and the game keeps it. Turn it off with `BagColumn`.
- **Scrolling mouse slots**: the rat cage's mouse slots scroll past three rows, instead of the whole screen shrinking to fit a big cage.
- **Drone deliveries**: turn on `AutoPutAway` and, when a drone comes home, what it brought is put away into the storages tagged for it.
- **Tidy storages**: turn on `OrganizeOnOpen` and opening a storage tidies it. Big items go toward the bottom-right and small ones usually toward the top-left, packed so there are as few wasted gaps as possible and as much room as possible for big items. Items of the same kind stay together when that costs no room. Partial stacks of the same item are topped up from each other first. The game's Sort button packs the same way.
- **A log file**: what the mod did and anything that went wrong is written to `BepInEx\storage-hub.log`.

The keep list, drone deliveries, tidying and stack merging each have their own setting, so you can turn off the ones you don't want (see [CONFIG.md](CONFIG.md)). Drone deliveries and tidying on open start off, since they move your things without a click. Turn them on in the config or on the Mod Manager's Mods screen.

The panel, the Mods menu entries and every message follow the game's language: English, Chinese, Korean, Japanese, Russian, French or Spanish. Korean, Japanese, Russian, French and Spanish are machine translations. The game has no French pack, so to get French, pick it in the Toolkit's `Language` setting. Item and storage names are the same ones the game shows.

Storage Hub keeps nothing of its own in your save and does not edit game files. If you remove the mod, the items it moved stay where they are.

## The panel

The chest button at the top of the HUD's tool column opens and closes it once a save is loaded. A key can do the same: `ToggleKey` is unbound by default, so set one in the settings if you want it, and it does nothing while you type in a text box. `Esc` and the `x` in the top-right corner close it too. While the panel is open, the game's hotkeys are paused, so typing in the search box does not also open a game menu.

- Three tabs along the top switch between "Items", "Rotting soon" and "Keep in bag". Each shows how many rows it holds. The "Rotting soon" count turns red when something has spoiled or has under an hour left.
- The list on the left shows your bag, every storage and the floor at home, each with its picture and how many of its slots are taken. Pick one to see only what is there, with the amounts in that place. Above it is your bag's weight and how much you can carry.
- "Items" shows a tile for each kind of item, with its picture, name, total and where it sits, your bag first. Food also shows how long it has left. Search by name (with several words, an item has to match all of them), show one kind of item, such as Food, or sort by name, by amount or by what spoils first.
- Click an item to see it on the right: its total, then a row for each place that holds it, with how many are there and when they spoil.
- "Take all" on a storage's row moves that storage's stacks of the item into your bag. "Take all into bag" takes the item from every place that holds it.
- Click a place's row to open it. It lists the storages you can move the item to, best ones first: "Tagged" ones, then ones that already hold it, then the ones with room. With [Stacking](https://www.nexusmods.com/survivallog/mods/74) installed (optional), a slider lets you pick how many to take or move. Without Stacking the game can only move whole stacks, so there is no slider and a line under the item says so.
- "Put away" on the Bag row, or "Put away by tag", puts your bag's stacks of that one item away. "Pick up" on the Floor row puts all of the item that lies on the floor into your bag.
- "Put bag away" and "Put floor away" at the bottom right put away your whole bag, or everything on the floor at home.
- The result shows at the bottom left, for example `Moved 4 stacks.` or `Moved 3 stacks. 1 had nowhere to go: Rope.` It is green when everything moved, amber when something was left behind and red when something failed. When the panel is closed, results show as a short message near the bottom of the screen instead.
- Storages with the same name are numbered, like `Wooden Box` and `Wooden Box 2`, so you can tell them apart.
- Pointing at a button for a moment shows what it does. Pointing at an item shows its item tooltip from [Info Pack](https://www.nexusmods.com/survivallog/mods/81) 0.8.7 or later when it is installed (optional), or a short one with its name and where it sits when it is not.
- The list refreshes every second while the panel is open.

Before a save is loaded, the panel opens empty and says `Not available right now`.

### Rotting soon

The "Rotting soon" tab lists food that spoils: everything in your bag, your storages and on the floor at home, soonest first, with where it sits and the time left (`spoiled`, `under 1h`, `5h`, `2d 3h`). The list is split into Spoiled, Under a day, This week and Later. Spoiled food and food with under an hour left are shown in red, and food with under a day left in amber. Items that never spoil, and food the game has stopped spoiling, are left out. The time left is the same as the game's item tooltip shows.

The search box and the list of places filter this list too, and clicking a row shows that item on the right.

### Mods menu

On the game's inventory screen, a "Mods" button sits next to the game's Sort button on your bag's item tab. It holds "Home storage" (the searchable list of your home storages), "Put bag away" and "Put floor away". Other mods that use the same menu, such as Unpack All, list their actions there too. `Esc` or a click elsewhere closes it. The menu does not show during the prologue. The same Mods button is in the bag panel of the workbench, stove, ration press, greenhouse, drone hub, brewing barrel, dye vat, rat cage, material rack and shop screens (not the shredder or the drone trade), with "Put bag away" and "Put floor away". "Home storage" is only on the inventory. The stations with a Home tab show the same list there.

## Putting things away

Each stack in your bag is offered to your home storages in this order:

1. Storages whose tag rule wants the item. The closest-fitting rule goes first, and between equal fits, a storage that already holds that item goes first. Tag rules that care about freshness (a fridge, say) see each stack's real time left.

   A material rack has no tags, so it counts as tagged Materials and is ranked the way the game's robots rank it: one step closer than a storage tagged Materials and nothing else. It only takes the materials it has a slot for.
2. Storages that already hold some of that item, even with no tag for it.
3. Nothing else. A stack no storage wants stays in your bag, and the status line names it.

If a storage is full, the next one in line gets a turn. A whole stack moves at once, since the game cannot split one.

No put-away ever fills a drone, since a drone's bag can hold goods it is about to trade away, and nothing is ever put into the workbench drawer. A drone hub takes put-aways like any other storage.

With [Neighbor Basket](https://github.com/AnExiledDev/SurvivalLog-NeighborBasket) 0.2.0 or newer installed (optional), its "Put away" button on the basket screen sends what the neighbor's basket holds, such as her gifts back, to your storages in the same order. What no storage wants stays in the basket.

Floor pickup uses the same order, then falls back to your bag. Items the game's drone collects after a wave are left for the drone.

## Keep in bag

The keep list names items you always want on you, and how many of each. Putting your bag away leaves that many in your bag and stores the rest. That covers "Put bag away" and "Put away" on one item in the panel, and "Put bag away" in the Mods menu. Floor pickup and drone deliveries ignore the list.

- The "Keep in bag" tab opens the list. Each row shows the item's icon and name, how many to keep, how many your bag holds now, and a bar that fills as your bag gets to that amount. When your bag holds fewer than that, the bar and the count turn amber and say how many you are short.
- Use `-` and `+` to change the amount, or type a number and press Enter. `Esc` while typing puts the old number back and closes the panel. Amounts go from 0 to 9999.
- An amount of 0 keeps the item on the list but keeps none of it, so you can turn one item off without losing its place.
- The `x` at the end of a row takes the item off the list.
- The right side adds items. With the search box empty it shows what is in your bag. Type a name to search every item in the game (while that list is still loading, it searches the items you own). "+ Keep" adds the item, keeping as many as your bag holds now, or 1 if it holds none.
- On the "Items" list, each tile has a bell that shows when you point at the tile and adds the item the same way. Once the item is on the list, the bell stays lit with the amount on it, and pressing it opens the list. The item's detail on the right has the same button, with words ("Keep" or "Keep 5").
- Changes are saved a moment after you stop clicking, and the status line confirms them, for example `Keeping 5 Red Apple in your bag.`
- After a put-away, the status line says what stayed, for example `Moved 4 stacks. Kept in your bag: 6 Red Apple.`
- Each row says how many your home storages hold ("12 in storage"). When your bag is short of an item and no home storage holds any, the row says "None in storage" in red.
- "Fill bag from storage" at the top of the list takes what your bag is short of from your home storages, smallest stacks first, and never from a drone. Beside it, a line says how many items are short and how many of those storage can cover. The status line names what came, for example `Took 3 Rope into your bag. None in storage: Red Apple.` Without Stacking, the last stack comes whole, so you can end up with a few more than the amount.

### Whole stacks only

The game moves a stack whole and cannot split one, so the keep list keeps whole stacks. It keeps at least the amount you set when your bag has that many, and often a few more:

- When one stack is enough, the smallest stack that covers the amount stays.
- When no single stack is enough, the fullest stacks stay until the amount is covered.
- Between two stacks of the same size, the fresher one stays.

For example, keeping 5 apples with stacks of 20 and 6 keeps the 6. With one stack of 10, all 10 stay. If your bag holds fewer than the amount, everything of that item stays.

### Where the list is saved

The list is saved to `BepInEx\config\com.dev.survivallog.storagehub.keep.json`.

**For now this is one list for all your saves.** Changing it in one save changes it in every save.

The mod is careful with that file:

- If the file is not a keep list this version can read (it was edited by hand and broken, say), it is copied to a name like `com.dev.survivallog.storagehub.keep.json.broken-20261012-091400` (the date and time), the list starts empty, and the log says why. Your old list stays in that copy.
- If the file is there but cannot be opened at all (another program has it locked, say), it is left alone. Until it can be read, changes to the list and bag put-aways refuse and say so on the status line, rather than overwrite it or put away items you meant to keep. The mod tries again each time you open the panel, change the list or put your bag away.

With the keep list turned off in the settings, putting away moves everything, and the list stays saved for when you turn it back on. The list's page then shows a note saying it is off.

## Drone deliveries

When a drone comes home and the game drops its cargo into the drone hub (or into the drone itself when the hub is full), Storage Hub puts each delivered stack away the same way the "Put bag away" button does. What no storage takes stays where the game put it. Each delivery writes one line to the log and shows it as a short message on screen (on the panel's status line while the panel is open), for example `Drone delivery: 12 Wood to Wooden Box, 3 Red Apple to Fridge. Stayed in Drone hub: 2 Rope.`

- It works for every drone trip that brings cargo home.
- No drone and no drone hub is ever a target for a delivery, not even one that already holds the item.
- Material racks are filled even when their robot put switch is off. Turn on `SkipRacksWithRobotPutOff` to leave those racks out.
- Two drones landing on one hub at once are put away together, as one delivery with one line.
- When the cargo landed in the drone and all of it was put away, the drone is done: it no longer offers "Retrieve supplies" and its marker goes away, the same as if you had retrieved it yourself. If anything is left in the drone, it still offers "Retrieve supplies" so you can take the rest.
- A delivery that ends up out of the drone, whether the game unloaded it into the hub or Storage Hub emptied the drone, counts as retrieving the supplies for events like "Conduct Drone trade and retrieve supplies". Such an event also needs a completed trade, and an event already stuck clears on the next trade trip home. A drone that still waits for you to retrieve it counts when you do. With `AutoPutAway` off nothing is counted.
- Nothing happens before the prologue is over.

## Tidying storages

This is how tidying works with the default settings. You can turn off the tidy on open, the compact layout or stack merging on their own (see [CONFIG.md](CONFIG.md)).

- Opening a storage tidies it a moment after the screen appears. Only the storage side is tidied. Your own bag is never rearranged when you open a storage.
- Big items are packed toward the bottom-right corner and small items (2 cells or fewer by default) usually toward the top-left. Several layouts are built. One fills the smallest square in the top-left corner with the small items. Each of the others sets the items down one at a time, each where it touches the most of the bag's edges, mold and items already placed. The one whose free space is best is kept. Best means, in order: the fewest empty cells that only a small item could fill, the most room for big items, the biggest free block, and the fewest separate free areas. On a tie, the layout with more items of the same kind side by side wins. The same storage always packs the same way.
- If no compact layout can hold everything, the game's Sort layout is used. If neither can, nothing moves.
- The game's Sort button packs the same way: the game sorts first, then the side you sorted is repacked. That includes your own bag when you press Sort on it, and the bag shown in the drone trade when you press Auto Organize there. Stacks offered in the trade are moved with the rest but never merged.
- A storage that is already tidy is left alone. A storage is tidied once per opening, so whatever you move by hand stays put until you close and reopen it.
- Items are never rotated, since the game has no rotation.
- Moldy cells are kept clear: no item is placed on one, and an item already sitting on one is moved off it. A storage that would only fit by using a moldy cell is left as it is.

### Merging stacks

Before a tidy, partial stacks of the same item are topped up from each other. A storage holding 7, 5 and 4 berries with a stack limit of 10 ends up with 10 and 6. Waterlogged and dry stacks of the same item stay apart.

- Food merges only when the two stacks spoil within an hour of each other, the same rule the Stacking mod uses. The food poured in takes the spoil time of the stack it joins, so it can end up as much as an hour older or fresher than it was.
- Items that never spoil merge when their uses left match, whenever they were picked up and whether they were found on the map, made or bought.
- Stacks also have to match on everything else the item carries (mold, packaging, burn value, weight).
- When partial stacks of one item stay apart, the log says why, once per item per session.
- The stack limit is the game's, so a limit raised by the Stacking mod is used. Works with or without Stacking installed.
- A stack sitting on a moldy cell is never merged.
- Merging only happens after the prologue.

## Known issues and limits

- "Take all into bag" takes from every place listed for the item, a drone included. Check where an item sits before taking all of it if a drone holds trade goods.
- Material racks, cooking furniture, compost bins, hot pots, locked bags and the game's special bags (the vehicle trunk and boxes, the workbench drawer, the shredder and compressor trays, the trap store) are never tidied, because the game places items in them by its own rules.
- A storage whose grid on screen differs from its real grid is left alone, with one line in the log. So is a storage whose mold cannot be read.
- After Sort, the game's layout shows for one frame before the compact one replaces it.
- If the game refuses a tidy move, every item is put back where it was and one line goes to the log. Nothing is shown in game. In rare cases an item the game had saved outside the grid is not put back on its old cell, and the log names it.
- A delivered stack that topped up a stack already in the hub moves whole, including what was there before.
- When the hub is full, the game leaves the cargo in the drone. Anything the game moves out of the drone later is not put away.
- The keep list is one list for all saves.
- The neighbor's basket shows in the panel so you can see what is staged in it, but it is never a place to put things away, and "Fill bag from storage" never takes from it.

## Requirements

- Survival Log 1.3.25706. Built for this version. A game update can break it until the mod is updated.
- The [BepInEx Pack for Survival Log](https://www.nexusmods.com/survivallog/mods/12), the BepInEx 6 (IL2CPP) build for the game.
- Optional: [Stacking](https://www.nexusmods.com/survivallog/mods/74). With it, the panel can take part of a stack and "Fill bag from storage" takes just the amount short.
- Optional: [Info Pack](https://www.nexusmods.com/survivallog/mods/81) 0.8.7 or newer, for its item tooltips in the panel.
- [Exiled's Toolkit](https://github.com/AnExiledDev/SurvivalLog-ExiledToolkit) 0.51.0 or newer. Storage Hub does not load without it. It draws the Mods menu, keeps the toggle key quiet while you type, shows results as toasts while the panel is closed, applies settings changed on the Mod Manager's Mods screen without a restart, and its UI size setting draws the Storage Hub panel and the inventory's Storage Hub window bigger or smaller. Storage Hub's own `UiScale` under Interface sets a size for this mod alone. At 0, the default, it follows the Toolkit's.
- Optional: [Mod Manager](https://www.nexusmods.com/survivallog/mods/73). With it, you can change every setting in game on its Mods screen and see what each one does, without opening the config file.

## Install

1. Install the [BepInEx Pack for Survival Log](https://www.nexusmods.com/survivallog/mods/12) (if no other mods were installed before, start the game once so BepInEx finishes setup, then quit).
2. Install Exiled's Toolkit. Download `ExiledToolkit-x.y.z.zip` from [its latest release](https://github.com/AnExiledDev/SurvivalLog-ExiledToolkit/releases/latest) or from [Nexus Mods](https://www.nexusmods.com/survivallog/mods/61), and extract it into the game folder (the folder with `SurvivalLog.exe`).
3. Download `StorageHub-x.y.z.zip` from the [latest release](https://github.com/AnExiledDev/SurvivalLog-StorageHub/releases/latest) or from [Nexus Mods](https://www.nexusmods.com/survivallog/mods/75).
4. Extract the zip into the game folder (the folder with `SurvivalLog.exe`). It holds a `BepInEx` folder, so the DLL lands in the right place. When asked, merge the folders. The result should be:
   `C:\Program Files (x86)\Steam\steamapps\common\Survival Log\BepInEx\plugins\StorageHub.dll`

## Uninstall

Delete `StorageHub.dll` from the `BepInEx\plugins` folder. For a clean slate, also delete these from `BepInEx\config`: `com.dev.survivallog.storagehub.cfg`, `com.dev.survivallog.storagehub.keep.json` and any `.broken-` copies of it. The log is `BepInEx\storage-hub.log`.

## Configuration

Settings live in `BepInEx\config\com.dev.survivallog.storagehub.cfg`, created the first time the game starts with the mod. Change them in game on the Mod Manager's Mods screen, where they take effect at once, or edit the file while the game is closed. Each setting in the cfg file is explained in English and Simplified Chinese. See [CONFIG.md](CONFIG.md) for every setting.

The keep list is not in that file. Change it in the panel ("Keep in bag").

## Troubleshooting

Built against BepInEx `6.0.0-be.788`.

Check `BepInEx\LogOutput.log` for a line starting `===== Storage Hub 0.19.3 started`. The lines after it name the toggle key and whether verbose logging and the keep list are on, say which game hooks went in, how the tidy and delivery settings are set, and, when a keep list was found, how many items it holds. A hook that failed gets a line starting `could not hook`, which says what will not work. A setting changed on the Mods screen writes its line again.

The same lines are in `BepInEx\storage-hub.log`, which survives restarts, along with every move the mod makes.

If the status line says `Something went wrong. See BepInEx/storage-hub.log.`, the log has the details. To see why an item went where it did, turn on `Verbose` (see [CONFIG.md](CONFIG.md)): the log then lists every planned move and how each storage's tags ranked the item.

## Feedback and bug reports

Found a bug, have an idea, or something feels off? Come say hi in the [unofficial modding Discord for Survival Log](https://discord.gg/pDrQtqbZgb). You can also post in the Posts tab of the mod's Nexus Mods page. When reporting a bug, attach `BepInEx\LogOutput.log` and `BepInEx\storage-hub.log`.

To reach me directly, message `exiled.dev` on Discord; you can find me in the [unofficial modding Discord](https://discord.gg/pDrQtqbZgb) and the [official Survival Log Discord](https://discord.gg/MZGg4gQAUe). I'm also on X as [@AnExiledDev](https://x.com/AnExiledDev).

A Survival Log wiki with detailed documentation for all of my mods is coming soon.

## Build

This is a BepInEx 6 IL2CPP plugin. It compiles against BepInEx and the game's IL2CPP interop assemblies, so a game install with BepInEx set up and started once is required. Those assemblies come from the game and are not part of this repo. The .NET 8 SDK is required.

```
dotnet build src/StorageHub -c Release -p:GameDir="C:\path\to\Survival Log"
```

`GameDir` is the game folder. The default in the project file is a local path you will almost certainly need to override. The output DLL is at `src\StorageHub\bin\Release\StorageHub.dll`.

The unit tests cover the pure rules (put-away choice, the keep list, packing, stack merging, deliveries and the rotting list) and need nothing from the game:

```
dotnet test tests/StorageHub.Tests
```

## License

MIT. Copyright (c) 2026 AnExiledDev. See [LICENSE](LICENSE).
