# Changelog

## 0.19.3

- Now in Spanish too. This is a machine translation. For Spanish you need Exiled's Toolkit 0.53.1 or later.

## 0.19.2

- Fixed: picking a rat in the Home tab at a rat cage with no free mouse slots put it in the cage's food. The rat now stays where it is, and the game tells you the slots are full.
- Made for Survival Log 1.3.25706.

## 0.19.1

- Fixed: dragging food from the bag column onto the pot opened the food's popup and put nothing in the pot. This also happened when you double-clicked food there, and when you clicked food in the Home tab at a stove. Dragging and clicking now put it in.
- Fixed: clicking food in the Home tab at the rat cage opened its popup too. It now goes in as rat food.
- Made for Survival Log 1.3.25706.

## 0.19.0

- The Storage Hub panel has a new look that matches Cooking Hub and Crafting Hub. Items show as tiles with their pictures, and your bag, every storage and the floor are listed on the left. Pick one to see only what is in it.
- The panel now shows how full each storage is, your bag's weight, and when the food in each place spoils.
- Sort items by name, by amount or by what spoils first, or show one kind of item, such as Food.
- Move an item straight from one storage to another. Click a place on the right to see where the item can go, best places first.
- Items on the floor at home are in the list too, and you can pick them up from there.
- The Home tab, the storage tabs and the Home storage window match the new look.
- The bag column now works with Brewing Hub 0.4.0 or later too.
- Needs Exiled's Toolkit 0.51.0 or newer.
- Made for Survival Log 1.3.25706.

## 0.18.3

- Fixed: with AetherStorage installed and a lot of storages at home, your bag could end up off the left of the screen when you opened a storage. It now stays on screen.
- Fixed: the Home tab could go missing from the bag and trade screens with AetherStorage installed.
- AetherStorage swaps the game's bag and trade screens for its own copies and changes their file names. It shouldn't do that. Mods often find a screen by its file name, so renaming it can break any mod that works with that screen. The rename wasn't needed either, because AetherStorage's copy of the shop screen keeps its name. Storage Hub now finds these screens even when they have been renamed.
- Made for Survival Log 1.2.25264.

## 0.18.2

- The bag screen fix for homes with a lot of storages now goes in as soon as the bag screen loads, even if another station's screen is still open behind it.
- Made for Survival Log 1.2.25264.

## 0.18.1

- Home in the bag column now starts with what lies on the floor at home, and Rotting soon includes it too. Double click a floor item to put one pile in your bag. Drag it onto a storage, or use "Move to", to put all of that item there.
- "Put floor away" in the bag column shows how many piles are on the floor, and is dimmed when there are none.
- Fixed: picking an item with a long name or many places stretched the bag column and cut off its buttons. The buttons now sit under the name.
- Made for Survival Log 1.2.25264.

## 0.18.0

- New setting `BagColumn` (on by default). It lets the new Cooking Hub and Crafting Hub screens show your bag and every home storage in one column beside the stove and the workbench. It does nothing until one of those screens is turned on.
- In the column you can search, sort, open a storage, see how full each one is, and move items by dragging them onto a storage or with "Move to". Dragging a storage changes the order, and the game keeps it. Locked items stay put.
- Made for Survival Log 1.2.25264.

## 0.17.19

- Now in Korean, Japanese, Russian and French too. These are machine translations. They need Exiled's Toolkit 0.47.0 or later.
- Status messages keep their colors in the new languages.
- Made for Survival Log 1.2.24806.

## 0.17.18

- Made for Survival Log 1.2.24510. Needs Exiled's Toolkit 0.38.0 or newer.
- The panel and the home list say "1 storage", "1 item" and "1 kind of item" where they said "1 storages", "1 items" and "1 kinds of item".

## 0.17.17

- Made for Survival Log 1.2.24510. Needs Exiled's Toolkit 0.34.0 or newer.
- Cleaned up how the mod keeps its text, so it can be translated. Nothing you see changes.

## 0.17.16

- Made for Survival Log 1.2.24510.
- Fixed the bag screen when you have a lot of home storages. Their tabs could push the bag's side off the left of the screen, so its items and the storage you picked never showed. It now stays on screen, and the arrows beside the tabs scroll through the rest.

## 0.17.15

- Made for Survival Log 1.2.24330.
- At the shredder and the workbench, clicking an item in the Home tab now skips the items you locked in your bag, the same as Put away.

## 0.17.14

- Fixed the Home tab and the storage tabs on the new tab bar in Survival Log 1.2. The arrows and the mouse wheel still scroll the storage tabs a whole tab at a time.

## 0.17.13

- Made for Survival Log 1.2.24311.
- When a tidy tops up stacks, a waterlogged item no longer goes into a dry stack of the same item.

## 0.17.12

- Put away and Put bag away now leave the items you locked in your bag alone. A locked stack counts toward your keep list.
- Organizing your bag no longer tops up a locked stack or takes from one.
- Made for Survival Log 1.1.22650.

## 0.17.11

- The check for station screens no longer runs on the main menu.
- Item names follow a language pack picked in the menu once you load a save.
- Made for Survival Log 1.1.21671.

## 0.17.10

- Fixed: at the drone trade with a big bag and Pack Rat's scroll bars off, the screen could end up a little taller than the window and show a scroll bar. Every screen with a Home tab now shrinks to fit again once the tab is in.
- Made for Survival Log 1.1.21671.

## 0.17.9

- At the ration press, your bag's tab and the Home tab now sit together at the front of the tab bar and stay put while the storage tabs scroll, the same as at the shredder. Before, the Home tab was at the far end, past every storage tab, and your bag's tab scrolled out of sight with the rest.
- Made for Survival Log 1.1.21671.

## 0.17.8

- Fixed: at the stove, the brewing barrel, the dye vat and other stations, the Home tab could push your last bag tab past the edge of the panel with no way to reach it. The arrows at the ends of the tab bar now show whenever the tabs don't fit.
- Made for Survival Log 1.1.21671.

## 0.17.7

- Clearer wording in the settings.
- Made for Survival Log 1.1.20719.

## 0.17.6

- Clearer wording in the settings, the panel and the Mods menu. In the Mods menu, "Put away by tag" is now "Put bag away" and "Put away floor" is now "Put floor away", the same names as the panel buttons.
- Made for Survival Log 1.1.20719.

## 0.17.5

- Drone deliveries putting themselves away (`AutoPutAway`) and tidying a storage when you open it (`OrganizeOnOpen`) are now off for a new install, since both move your things without a click. Turn them on in the config or on the Mod Manager's Mods screen. Settings you already saved are kept.
- Made for Survival Log 1.1.20719.

## 0.17.4

- Now uses Exiled's Toolkit for its shared parts, so it needs Exiled's Toolkit 0.19.0 or newer.
- Made for Survival Log 1.1.20719.

## 0.17.3

- **Warning:** needs Exiled's Toolkit 0.15.0 or newer. Storage Hub no longer loads without it. Install or update the Toolkit first.
- Fixed: opening the Home tab beside a storage, the basket or the car trunk hid the tab bar above it. The Backpack, Home and storage tabs now stay in place while the Home list shows.
- Made for Survival Log 1.1.20151.

## 0.17.2

- The tab bar at the workbench, the stove and the other crafting stations now has the same flat look as the storage screen's, with the chosen tab in gold and Home marked with a house.
- Made for Survival Log 1.1.20151.

## 0.17.1

- The Home tab beside a basket or a storage now shows its list inside the storage window, with the storage tabs still at the top, instead of over the game.
- Made for Survival Log 1.1.20151.

## 0.17.0

- The Mods menu now comes from Exiled's Toolkit, the same menu the other mods use. Home storage is still in it on the inventory, and Put away by tag and Put away floor on the inventory and the station screens.
- Exiled's Toolkit 0.15.0 or newer is now required.
- Made for Survival Log 1.1.20151.

## 0.16.4

- The panel key is now unbound by default. Use the chest button in the HUD, or set a key in the settings.
- The panel key no longer opens or closes the panel while you type in a text box.
- Exiled's Toolkit 0.12.0 or newer is now required.
- Made for Survival Log 1.1.20151.

## 0.16.3

- Clearer descriptions for the `AutoPutAway` and `CompactSmallItems` settings.
- Made for Survival Log 1.1.20151.

## 0.16.2

- Fixed: the Home list in a station's bag panel (rat cage, cooking, brewing barrel and the others) ignored `UiScale`. It now follows it, with bigger rows in the same space.
- Made for Survival Log 1.1.19611.

## 0.16.1

- Results shown while the panel is closed, such as a drone delivery put away, are now Exiled's Toolkit toasts, so they appear beside the game's HUD and in the Notifications history.
- Exiled's Toolkit 0.11.0 or newer is now required.
- Made for Survival Log 1.1.19611.

## 0.16.0

- New: `UiScale` under Interface sets the size of Storage Hub's own windows on their own, from 75% to 200%, whatever Exiled's Toolkit's UI size is. At 0, the default, they follow the Toolkit's. Needs Exiled's Toolkit 0.11.0 or newer.
- Made for Survival Log 1.1.19611.

## 0.15.5

- Fixed: the game could stutter for a moment when a drone came home with a delivery, most of all the first one of a session, and the first time you opened a station with the Home tab on.
- Made for Survival Log 1.1.19611.

## 0.15.4

- The Storage Hub panel, its tips, its short messages and the Storage Hub window on the inventory screen follow the UI size setting of Exiled's Toolkit 0.10.0 or newer. A change shows at once, and a bigger panel still fits the game's window. The Home tab inside the game's storage and station screens keeps the game's size.
- Made for Survival Log 1.1.19611.

## 0.15.3

- Fixed: the game could stutter for a moment when you opened the stove, brewing barrel, workbench or another station with the Home tab on.
- The Home tab at stations now only rebuilds its list when something in your storages changes, so stations run smoother while they are open.
- The panel and the Home tab read your storages faster and do less work each second, so the game runs smoother with them open.
- Made for Survival Log 1.1.19611.

## 0.15.2

- Fixed: the search box in the Storage Hub panel now accepts Chinese and other typing that needs an input method.
- Made for Survival Log 1.1.19611.

## 0.15.1

- The game no longer stutters the first time you open the panel: item icons now load in the background when the game starts.
- The game no longer stutters when you open the item list for Keep in bag.
- The panel no longer causes small hitches while it is open: it only rebuilds its list when something in your storages changes.
- The Home tab at stations and the putting away of drone deliveries do less work, so the game runs smoother at stations and when a drone lands.
- Made for Survival Log 1.1.19611.

## 0.15.0

- "Put away by tag" and "Put away floor" are now also in the Mods button on the workbench, stove, ration press, greenhouse, drone hub, brewing barrel, dye vat, rat cage, material rack and shop screens, so you can put your bag away without going back to the inventory.
- Made for Survival Log 1.1.19611.

## 0.14.3

- When you loot out exploring, the tabs look the same as without the mod. The new tab style is only at home.
- Switching storages with A and D scrolls the tab row to the chosen tab.
- The tab row scrolls by whole tabs, so the first tab after the arrow is never cut in half. The arrows move to the next tabs not fully shown, and each mouse wheel notch moves one tab.
- Made for Survival Log 1.1.19611.

## 0.14.2

- The storage tabs at home and at the basket are smaller and sit in one bar, with the open tab filled gold, so more storages fit before the row scrolls.
- Made for Survival Log 1.1.19611.

## 0.14.1

- Fixed: the Storage Hub window (F8) did not open. This broke in 0.13.1.
- Made for Survival Log 1.1.19611.

## 0.14.0

- At home, opening any storage, the neighbor's basket or the trunk puts every home storage in a row of tabs above your bag, with Home after the bag's tab, the way the crafting bench and other stations show them. Clicking an item in Home puts it in the storage that is open.
- At the basket every storage gets a tab, whether or not she has asked for anything yet.
- Out exploring, looting looks the same as before.
- Made for Survival Log 1.1.19611.

## 0.13.1

- Fixed: at the neighbor's basket, a long row of storage tabs widened the bag panel past the left edge of the screen and left a wide gap between the bag and the basket. The tab row now stays as wide as the bag panel and scrolls.
- At the basket, storage tabs are only added for storages holding something she asks for today, and each tab shows its storage's name instead of "Backpack".
- Made for Survival Log 1.1.19131. Also works on 1.1.19611.

## 0.13.0

- The neighbor's basket can be put away into your storages by tag, the same way as your bag. The button for it is Neighbor Basket's "Put away" on the basket screen (Neighbor Basket 0.2.0 or newer, optional). What no storage wants stays in the basket.
- Made for Survival Log 1.1.19131.

## 0.12.0

- The neighbor's basket screen gets a "Home" tab right after "Character Inventory", and a bag tab for every home storage holding something the basket accepts. Clicking an item in the Home list puts it in the basket. What she asks for today is marked "Wanted" and listed first.
- When there are more tabs than fit, the bag tab and Home stay put and the rest scroll, with arrows at each end. The mouse wheel scrolls them too.
- What is in the basket shows in the panel under its own storage, but nothing is ever put away into the basket or taken back out of it by "Fill bag from storage".
- Fixed: at a station, a Home click that had to switch the storage tab first closed the Home list. It now stays open.
- Made for Survival Log 1.1.19131.

## 0.11.2

- Fixed: pressing A or D while a station's Home tab was showing switched the inventory hidden under it, and the Home list stayed. Now the Home list closes and the inventory you switched to shows.
- Made for Survival Log 1.1.19131.

## 0.11.1

- Fixed the game freezing when taking more than one item from a stack with "Take 5" or "Fill bag from storage".
- Made for Survival Log 1.1.19131.

## 0.11.0

- A chest button at the top of the HUD's tool column opens and closes the panel, with the panel key in its tooltip.
- Each storage row in an item's detail has "Take all", and with Stacking installed a slider to pick how many to take, with a "Take 5" button.
- "Fill bag from storage" on the "Keep in bag" tab takes what your bag is short of from your home storages, never from a drone. Each row says how many storage holds, or "None in storage" in red when your bag is short and storage has none.
- Pointing at a button shows what it does. Pointing at an item shows Info Pack's tooltip with Info Pack 0.8.7 or later, or a short tooltip of its own without it.
- Made for Survival Log 1.1.19131.

## 0.10.1

- Fixed: typing A or D in a search box, the Home tab's included, also switched the game's inventory tabs. The game's keys now wait while you type.
- Made for Survival Log 1.1.19131.

## 0.10.0

- A new look for the panel. "Items", "Rotting soon" and "Keep in bag" are tabs along the top, each with a count.
- Item rows show where the item sits under its name, your bag first. An "All places" drop-down beside the search box shows only the items in one storage.
- The item's detail says how many places hold it, and has a Keep button.
- The Keep button on item rows is a bell that shows when you point at the row, and stays lit with the amount once the item is kept.
- "Rotting soon" is split into Spoiled, Under a day, This week and Later.
- Keep list rows have a bar that fills as your bag gets to the amount to keep.
- "Put bag away" is the big button at the bottom right, with "Put floor away" beside it.
- The status line is green when everything moved, amber when something was left behind and red when something failed.
- The Home tab at stations and the Home storage window have the same new look. The "usable" and "Everything" switch shows how many items each side holds.
- With Info Pack 0.8.4 or later, pointing at an item in the Home tab or the Home storage window shows its item tooltip.
- Made for Survival Log 1.1.19131.

## 0.9.5

- After a game update, Mod Manager can tell you if this mod may need an update.
- Made for Survival Log 1.1.19131.

## 0.9.4

- The Auto Organize button in the drone trade tidies your bag the same way as the inventory's Sort button, and tops up partial stacks of the same item. Stacks you have offered keep their count.

## 0.9.3

- In the drone trade, dragging an offered item from the drone onto the Home tab takes it back off the offer. With Stacking installed, Shift or Ctrl held while you let go takes back only part of it. Clicking a stack in the Home tab offers one unit (with Stacking installed).

## 0.9.2

- At the workbench, clicking an item in the Home tab puts one unit on the bench, not the whole stack, the same as at the shredder. Without Stacking installed it still moves the whole stack.

## 0.9.1

- At the shredder, clicking an item in the Home tab puts one unit in the hopper, not the whole stack. Without Stacking installed it still moves the whole stack.

## 0.9.0

- Mod Manager's Mods screen links to this changelog.
- On the Mods screen, a setting that only matters while another one is on stays hidden until that one is on.
- On the Mods screen, the diagnostics settings are in the Advanced group, which starts folded.
- Settings changed on the Mod Manager's Mods screen take effect at once.
- The Mods screen shows the mod's name, description, category and links, and lists Stacking as an optional companion.
- Exiled's Toolkit 0.4.0 or newer is optional. With it, settings you change on the Mods screen take effect right away. Without it, they take effect the next time you start the game.

## 0.8.3

- The "Home" tab and the home storage tabs now also show at the workbench, with a "For the workbench" filter for anything a recipe uses. The workbench takes recipe materials from every storage tab it lists, so a home storage tab there also feeds crafting.
- At a station, clicking an item in the "Home" tab that goes to your bag now moves one unit instead of the whole stack. This needs Stacking 0.5.0 or later. Without it the whole stack moves as before.
- The "Open" button in the "Home" tab now works at the drone trade.

## 0.8.2

- The "Home" tab and the home storage tabs now also show at the brewing barrel, dye vat, shredder, ration press and drone trade. Each has its own filter ("For brewing", "For dyeing", "For the shredder", "For the ration press", "For trading"). At the drone trade, clicking a tradable item puts it on your side of the trade. The trade's tabs only show when it has more than one, so the "Home" tab needs at least one storage tab there too.

## 0.8.1

- Stack merging works again for items that never spoil, such as wire, dyes, fuel and seeds. They merge whenever they were picked up and whether they were found on the map, made or bought.
- Food found on the map no longer differs from other food by the shelf factor it came with. The time left decides, as before.
- When partial stacks of one item stay apart, the log says why (which trait differs, or freshness or uses), once per item per session.

## 0.8.0

- A searchable home storage list. At the stove and the rat cage it is a "Home" tab on the bag panel. On the inventory screen it is the "Home storage" window in the Mods menu. At a station, "For cooking" or "For the rat cage" shows only what it can use, and clicking a usable item puts it into the station. Anything else goes to your bag. In the window, "Open" shows a storage beside your bag. `Esc` or the close button shuts it. New setting `HomeStorageList`.
- The stove and the rat cage get a bag tab for every home storage holding something they can use. New setting `StorageTabs`.
- At the rat cage, the mouse slots scroll past three rows, so a big cage no longer shrinks the whole screen.

## 0.7.4

Changes since 0.3.2:

- "Rotting soon" switches the list to food that spoils, soonest first, with where it sits and the time left.
- A keep list names items you always carry. Putting your bag away leaves that many in your bag.
- Put-away actions moved into a shared Mods menu.
- Storages tidy when you open them: a compact layout packs small items, stacks merge, and moldy bags are tidied around their mold.
- Drone deliveries are put away where their tags say, fill material racks, and count toward retrieve-supplies events.
- Material racks are ranked the way the game's robots rank them. New setting `SkipRacksWithRobotPutOff` leaves out racks with their robot put switch off.
- The panel, menu entries and messages are in Simplified Chinese too, and every config entry is explained in plain English and Chinese.
- The panel footer names the key you set.
- Fixed: units, clicks and lists no longer get lost. An emptied drone stops offering a retrieve. The mod only reads game objects after the game has built them.
