// Storage Hub's web panel. Runs in Root.html, the document every game page iframe sits in, and draws over all of
// them. Styled with the game's colours and fonts so it reads as part of the game. Talks to the plugin through vuplex.postMessage("slmod|storagehub|<verb>|<args>") and is driven by window.__storagehub.
(function () {
  if (window.__storagehub) return;

  var PREFIX = 'slmod|storagehub|';
  // The HUD button's class, which Exiled's Toolkit gives its styled icon.
  var HUD_CLASS = 'sh-hud-btn';
  // Storage Hub's place in the HUD's tool column when Exiled's Toolkit lays it out in columns of four.
  var DOCK_ORDER = 60;
  // A chest with its lid and clasp, on the 24-unit grid the game's HUD icons use.
  var CHEST_PATH = 'M4 4h16a1 1 0 0 1 1 1v4H3V5a1 1 0 0 1 1-1zm-1 7h7v2h4v-2h7v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z';
  var TIP_ID = 'sh-tip';
  var TIP_DELAY_MS = 300;
  // Styled inline, so the tip looks the same in any page it is drawn in, the Home tab's station pages included.
  var TIP_STYLE = 'position:fixed;z-index:2147483600;display:none;max-width:320px;padding:8px 12px;border-radius:4px;border:1px solid rgba(255,200,58,.45);background:linear-gradient(180deg,#3a3129,#241e18);box-shadow:0 8px 24px rgba(0,0,0,.6);font-family:"Microsoft YaHei","PingFang SC",sans-serif;font-size:13px;line-height:1.45;color:#f0e8d8;white-space:pre-line;text-align:left;pointer-events:none';
  var TIP_TITLE_STYLE = 'display:block;margin-bottom:2px;font-size:14px;font-weight:700;color:#FFC83A';
  var KIND_WORD = { bag: 'kindBag', storage: 'kindStorage', drawer: 'kindDrawer', basket: 'kindBasket' };
  var BUSY_TIMEOUT_MS = 5000;

  var TIMES = '\u00d7';
  var MINUS = '\u2212';
  var MAX_KEEP = 9999;
  // A run of +/- clicks is saved once, this long after the last one.
  var KEEP_SAVE_DELAY_MS = 350;
  var MAX_KEEP_RESULTS = 60;

  // view is 'items', 'rot' (Rotting soon) or 'keep' (Keep in bag).
  var state = { data: { storages: [], items: [], rot: [], keep: { on: true, rows: [] } }, query: '', selected: null, place: null, isPlaceOpen: false, isOpen: false, view: 'items', catalog: [], isCatalogAsked: false };
  // Amounts the player has changed and the game has not yet answered, by item id: { amount, timer, isSent }.
  var pendingKeep = {};
  var ui = null;
  var isBusy = false;
  var busyTimer = 0;
  // A redraw between a mouse press and its click would take the pressed button away and lose the click, so redraws
  // asked for in between wait for the mouse to come up.
  var isPointerDown = false;
  var isRedrawHeld = false;
  // The take slider's last amount per item and storage ("item|storage"), so a refresh does not reset it.
  var takeAmounts = {};
  // Whether a save is loaded, so the HUD button shows, and the panel key its tip names. words: the words its tip was
  // last written in.
  var hud = { isLive: false, key: '', button: null, words: null };
  // Exiled's Toolkit's page API, once its script has loaded.
  var etk = null;

  // The panel's words, used until the plugin sends them in the game's language (window.__storagehubWords) before each call.
  var ENGLISH = {
    search: 'Search items...',
    searchKeep: 'Search every item to add it to the keep list...',
    rotView: 'Rotting soon',
    rotTip: 'Food in your bag, your storages and on the floor at home, soonest to spoil first',
    keepView: 'Keep in bag',
    keepTip: 'Items that stay in your bag when you put your bag away, and how many of each',
    putAwayBag: 'Put each item in your bag into the storages tagged for it',
    putAwayFloor: 'Put each item on the floor at home into the storages tagged for it, and the rest into your bag',
    closeKeys: '{0} / Esc to close',
    escClose: 'Esc to close',
    subItems: '{0} kinds of item across {1} and your bag',
    'subItems.one': '{0} kind of item across {1} and your bag',
    subRot: 'Food that spoils, soonest first, across {0} storages, your bag and the floor at home',
    'subRot.one': 'Food that spoils, soonest first, across {0} storage, your bag and the floor at home',
    subKeep: 'Putting your bag away leaves these in your bag',
    noMatch: 'Nothing matches that search.',
    noItems: 'No items found.',
    keep: 'Keep',
    keepN: 'Keep {0}',
    keepOnTip: 'On the keep list. Click to open the list and change the amount.',
    keepAddTip: 'Add to the keep list. Putting your bag away will then leave it in your bag.',
    keepOff: 'The keep list is turned off in the settings (Enabled under Keep), so putting your bag away moves everything.',
    keepEmpty: 'Nothing on the keep list yet. Find an item on the right, or press the bell on an item in the Items list.',
    keepRemoveTip: 'Remove from the keep list',
    heldNone: '{0} in your bag, none kept',
    held: '{0} in your bag',
    heldShort: '{0} in your bag, {1} short',
    keepLess: 'Keep one fewer',
    keepMore: 'Keep one more',
    keepAmountTip: 'How many to keep in your bag',
    keepAddTitle: 'Add to the keep list',
    noName: 'No item has that name.',
    bagEmpty: 'Your bag is empty. Type a name above to find any item.',
    moreResults: '{0} more. Type more of the name to narrow it down.',
    hintBag: 'These are in your bag now. Type a name above to search every item in the game.',
    hintAll: 'Every item in the game',
    hintLoading: 'Items you own (the full item list is still loading)',
    inBag: '{0} in bag',
    keeping: 'Keeping {0}',
    addKeep: '+ Keep',
    addKeepTip: 'Add to the keep list and keep {0} in your bag',
    nothingSpoils: 'Nothing here spoils.',
    floorOnlyTip: 'This is only on the floor. "Put floor away" picks it up.',
    pickItem: 'Pick an item on the left.',
    itemsView: 'Items',
    goBag: 'Put bag away',
    goFloor: 'Put floor away',
    allPlaces: 'All places',
    placeTip: 'Show only the items in one place',
    totalPlaces: '{1} in total, in {0} places',
    'totalPlaces.one': '{1} in total, in one place',
    keepingBag: 'keeping {0} in your bag',
    whereIs: 'Where it is',
    rotSpoiled: 'Spoiled',
    rotDay: 'Under a day',
    rotWeek: 'This week',
    rotLater: 'Later',
    takeAll: 'Take all into bag',
    putAwayTag: 'Put away by tag',
    putAway: 'Put away',
    take: 'Take',
    kindBag: 'Bag',
    kindStorage: 'Storage',
    kindDrawer: 'Drawer',
    kindBasket: 'Basket',
    menuPutAwayTip: 'Put each item in your bag into the storages tagged for it',
    menuFloor: 'Put floor away',
    menuFloorTip: 'Put each item on the floor at home into the storages tagged for it, and the rest into your bag',
    menuHomeTip: 'Search the storages at home and take items from them',
    homeBag: 'Bag',
    homeTab: 'Home',
    homeTitle: 'Home storage',
    storages: '{0} storages',
    'storages.one': '{0} storage',
    homeSearch: 'Search every storage...',
    scopeCooking: 'For cooking',
    scopeRatCage: 'For the rat cage',
    scopeBrew: 'For brewing',
    scopeDye: 'For dyeing',
    scopeShredder: 'For the shredder',
    scopeCompressor: 'For the ration press',
    scopeTrade: 'For trading',
    scopeWorkbench: 'For the workbench',
    scopeBasket: 'For the basket',
    scopeStorage: 'For this storage',
    scopeAll: 'Everything',
    homeOpen: 'Open',
    homeClose: 'Close',
    homeUsable: '{0} usable',
    homeItems: '{0} items',
    'homeItems.one': '{0} item',
    tagUse: 'Use',
    tagBag: 'To bag',
    tagWish: 'Wanted',
    hintStation: 'Items marked "Use" go into the station. Items marked "To bag" go into your bag.',
    hintBasket: 'Items marked "Use" or "Wanted" go into the basket. "Wanted" is what the neighbor wants right now. Items marked "To bag" go into your bag.',
    hintStorage: 'Click an item to put it in the open storage. The open storage also has its own tab next to Home.',
    hintInv: 'Click an item to take it into your bag, or press "Open" to show a storage beside your bag.',
    homeNoMatch: 'Nothing in your storages matches that search.',
    homeNone: 'No storage holds anything for this station.',
    homeEmpty: 'Your home storages are empty.',
    homeLoading: 'Reading your storages...',
    hudTip: 'Search every storage at home, take items out, and keep what you need in your bag',
    itemsTip: 'Everything in your bag and your home storages',
    closeTip: 'Close the panel',
    takeAllTip: 'Take all of this item from every storage into your bag',
    putAwayTagTip: 'Put this item from your bag into the storages tagged for it',
    takeN: 'Take {0}',
    takeSomeTip: 'Take {0} from {1} into your bag',
    takeHere: 'Take all',
    takeHereTip: 'Take all of this item from {0} into your bag',
    amountTip: 'Drag to pick how many to take',
    noSplit: 'Taking part of a stack needs the Stacking mod, so you can only take all of it from each place.',
    fill: 'Fill bag from storage',
    fillTip: 'Take what your bag is short of from your home storages (never from a drone)',
    fillShort: 'Short of {0} items, {1} of them in storage',
    'fillShort.one': 'Short of {0} item, {1} in storage',
    fillDone: 'Your bag holds everything on the list.',
    stored: '{0} in storage',
    storedTip: 'How many your home storages hold. "Fill bag from storage" can take these.',
    storedNone: 'None in storage',
    storedNoneTip: 'None of your home storages hold any, so "Fill bag from storage" cannot bring it.',
    homeOpenTip: 'Show this storage beside your bag',
    homeTabTip: 'Show the tab for this storage',
    homeCloseTip: 'Close this storage',
    homeShutTip: 'Close the home storage list',
    scopeUsableTip: 'Show only what this station can use',
    scopeAllTip: 'Show everything in your storages',
    homeItemTip: '{0} in {1}',
    colSlots: 'Slots',
    colMergedTip: 'Same items share one tile. Click to show each slot.',
    colSlotsTip: 'Each stack shows in its own slot. Click to put the same items on one tile.',
    colSort: 'Sort',
    colSortTip: 'Sort the items here',
    colWeight: '{0} / {1} kg',
    colSlotsUsed: '{0} / {1} slots',
    colRowTip: '{0} of {1} slots used',
    colDays: '{0}d',
    colHours: '{0}h',
    colHint: 'Drag or right click to move items.',
    colFill: 'Fill bag',
    colMoveTo: 'Move to',
    colOne: 'One',
    colAll: 'All {0}',
    colAmountTip: 'How many to move',
    colFull: 'Full',
    colHas: 'Has {0}',
    colTagged: 'Tagged',
    colFree: '{0} free',
    colEmpty: 'Nothing in here.',
    colNoRot: 'Nothing is about to spoil.',
    colClearTip: 'Unselect this item'
  };

  function words() {
    return window.__storagehubWords || ENGLISH;
  }

  // say('held', 3) fills {0} with 3; a key the plugin's words lack falls back to English. A count line
  // (Texts.PageCounts) takes its count first and picks its form with the Toolkit's text.js.
  function say(key) {
    var args = arguments;
    var all = words();

    if (all[key + '.one'] !== undefined && window.ExiledText) return window.ExiledText.countNamed.apply(null, [all, key, Number(args[1])].concat(Array.prototype.slice.call(args, 2)));

    var text = all[key] || ENGLISH[key] || key;

    return text.replace(/\{(\d)\}/g, function (all, index) { return String(args[Number(index) + 1]); });
  }

  // Runs fn with Exiled's Toolkit's page API: at once once its script has loaded, else when it loads, in order.
  function withToolkit(fn) {
    (window.ExiledToolkitReady = window.ExiledToolkitReady || []).push(fn);
  }

  // A message sent before the Toolkit's script has loaded goes when it loads.
  function send(message) {
    withToolkit(function (toolkit) { toolkit.send(PREFIX, message); });
  }

  // One move at a time: a double click would otherwise queue the same move twice. Every move is answered by a status
  // line, which frees the buttons; the timer frees them anyway if that answer never comes.
  function sendAction(message) {
    if (isBusy) return;

    isBusy = true;
    clearTimeout(busyTimer);
    busyTimer = setTimeout(clearBusy, BUSY_TIMEOUT_MS);
    send(message);
  }

  function clearBusy() {
    isBusy = false;
    clearTimeout(busyTimer);
  }

  // Hands a panel to Exiled's Toolkit to be drawn at the player's UI size, or at Storage Hub's own.
  function uiSize(node, options) {
    var sized = Object.assign({ mod: 'StorageHub' }, options);

    withToolkit(function (toolkit) { toolkit.size(node, sized); });
  }

  // The zoom node is drawn at by the panels the Toolkit sizes that hold it, its own included; 1 without the Toolkit.
  function uiZoom(node) {
    var toolkit = window.ExiledUi;

    if (!toolkit || typeof toolkit.zoomAt !== 'function') return 1;

    try {
      return Number(toolkit.zoomAt(node)) || 1;
    } catch (e) {
      return 1;
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);

    if (className) node.className = className;
    if (text != null) node.textContent = text;

    return node;
  }

  function button(text, action, extraClass) {
    var node = el('button', 'sh-btn' + (extraClass ? ' ' + extraClass : ''), text);
    node.setAttribute('data-act', action);

    return node;
  }

  function actButton(className, text, action) {
    var node = el('button', className, text);
    node.setAttribute('data-act', action);

    return node;
  }
  var BELL_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a6 6 0 0 0-6 6v4l-2 3v1h16v-1l-2-3V8a6 6 0 0 0-6-6zm-2 16a2 2 0 0 0 4 0z"/></svg>';
  var LOOK_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#a89a82" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
  var TONE_ICON = {
    ok: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 5 5 9-10"/></svg>',
    warn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2 21h20zm-1 6h2v6h-2zm0 8h2v2h-2z"/></svg>',
    bad: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2 21h20zm-1 6h2v6h-2zm0 8h2v2h-2z"/></svg>'
  };
  var DOT = ' \u00b7 ';
  var DAY_HOURS = 24;
  var WEEK_HOURS = 168;

  var CSS = [
    '#sh-root{--accent:#FFC83A;--glow:rgba(255,200,58,.35);--text:#f0e8d8;--text2:#cbbfa8;--text3:#a89a82;--text4:#7a6e5a;--line:rgba(220,188,120,.2);--soft:rgba(220,188,120,.11);--card:rgba(70,58,44,.55);--ok:#8cc56a;--warn:#e9b955;--no:#e0876a}',
    '#sh-root{position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;background:rgba(10,6,2,.5);font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:var(--text);user-select:none}',
    '#sh-root *{box-sizing:border-box}',
    '.sh-plate{position:relative;width:min(1180px,92vw);height:min(800px,86vh);display:flex;flex-direction:column;padding:20px 22px 16px;border-radius:4px;border:1px solid rgba(220,188,120,.28);background:radial-gradient(ellipse at 15% 0%,rgba(150,100,40,.28),transparent 55%),linear-gradient(180deg,#3a3129 0%,#2b241d 55%,#241e18 100%);box-shadow:0 30px 90px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,230,180,.08)}',
    '.sh-plate::before{content:"";position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent 10%,var(--accent) 50%,transparent 90%);opacity:.6}',
    '.sh-head{display:flex;align-items:center;gap:14px;flex:none}',
    '.sh-title{display:flex;align-items:center;font-size:22px;font-weight:700;letter-spacing:5px;text-transform:uppercase;color:#fff}',
    '.sh-title::before{content:"";width:4px;height:20px;margin-right:12px;background:var(--accent);box-shadow:0 0 10px var(--glow)}',
    '.sh-sub{flex:1;min-width:0;font-size:13px;color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sh-x{width:30px;height:30px;padding:0;border-radius:4px;border:1px solid var(--line);background:none;color:var(--text3);font:inherit;font-size:18px;line-height:28px;cursor:pointer}',
    '.sh-x:hover{color:var(--accent);border-color:var(--accent)}',
    '.sh-tabs{display:flex;gap:8px;margin-top:14px;padding-bottom:12px;border-bottom:1px solid var(--soft);flex:none}',
    '.sh-tab{display:inline-flex;align-items:center;gap:7px;padding:7px 16px;border-radius:4px;border:1px solid var(--line);background:rgba(255,240,210,.04);color:var(--text2);font:inherit;font-size:14px;cursor:pointer}',
    '.sh-tab:hover{border-color:rgba(255,200,58,.6);color:#fff}',
    '.sh-tab.sh-on{color:var(--accent);background:rgba(255,200,58,.13);border-color:var(--accent);box-shadow:0 0 12px rgba(255,200,58,.16)}',
    '.sh-n{min-width:18px;padding:0 5px;border-radius:8px;text-align:center;font-size:11px;background:rgba(255,240,210,.1);color:var(--text2)}',
    '.sh-tab.sh-on .sh-n{background:var(--accent);color:#2a1f10;font-weight:700}',
    '.sh-tab .sh-n.sh-bad{background:var(--no);color:#2a1208;font-weight:700}',
    '.sh-body{flex:1;min-height:0;display:flex;gap:14px;margin-top:14px}',
    '.sh-col{display:flex;flex-direction:column;min-height:0;padding:14px 16px;border-radius:6px;background:rgba(30,24,18,.45);border:1px solid var(--soft)}',
    '.sh-left{width:48%;flex:none}',
    '.sh-right{flex:1;min-width:0}',
    '.sh-detail{flex:1;min-height:0;display:flex;flex-direction:column}',
    '.sh-tools{display:flex;gap:8px;flex:none}',
    '.sh-slot{display:flex;flex:none}','.sh-slot:empty{display:none}','.sh-slot .sh-tools{flex:1;min-width:0}',
    '.sh-find{flex:1;display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;border-radius:4px;border:1px solid var(--line);background:rgba(20,14,8,.5)}',
    '.sh-find:focus-within{border-color:rgba(255,200,58,.7)}',
    '.sh-search{flex:1;min-width:0;height:100%;padding:0;font:inherit;font-size:14px;color:var(--text);background:none;border:none;outline:none;user-select:text}',
    '.sh-search::placeholder{color:var(--text4)}',
    '.sh-sel{position:relative;flex:none;max-width:42%;height:36px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:4px;border:1px solid var(--line);background:rgba(20,14,8,.5);color:var(--text2);font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}',
    '.sh-sel:hover,.sh-sel.sh-on{border-color:rgba(255,200,58,.6)}',
    '.sh-sel span{overflow:hidden;text-overflow:ellipsis}',
    '.sh-menu{position:absolute;right:0;top:40px;z-index:3;min-width:200px;max-height:360px;overflow-y:auto;padding:4px;border-radius:4px;border:1px solid var(--line);background:#2b241d;box-shadow:0 10px 30px rgba(0,0,0,.6);text-align:left}',
    '.sh-menu div{padding:6px 10px;border-radius:3px;color:var(--text2);overflow:hidden;text-overflow:ellipsis}',
    '.sh-menu div:hover{background:rgba(255,200,58,.1);color:#fff}',
    '.sh-menu div.sh-on{color:var(--accent)}',
    '.sh-list{flex:1;min-height:0;overflow-y:auto;margin-top:10px;padding-right:6px;display:flex;flex-direction:column;gap:5px}',
    '.sh-list>*{flex:none}',
    '.sh-list::-webkit-scrollbar{width:5px}',
    '.sh-list::-webkit-scrollbar-thumb{background:rgba(255,200,58,.3);border-radius:3px}',
    '.sh-row{display:flex;align-items:center;gap:12px;padding:6px 10px;border-radius:4px;background:var(--card);border:1px solid var(--soft);cursor:pointer}',
    '.sh-row:hover{background:rgba(84,70,52,.7);border-color:rgba(255,200,58,.35)}',
    '.sh-row.sh-active{border-color:var(--accent);box-shadow:inset 0 0 0 1px rgba(255,200,58,.25)}',
    '.sh-row.sh-still{cursor:default;opacity:.75}',
    '.sh-row.sh-still:hover{background:var(--card);border-color:var(--soft)}',
    '.sh-icon{flex:none;display:flex;align-items:center;justify-content:center;border-radius:4px;background:rgba(10,8,6,.55);border:1px solid rgba(0,0,0,.5);overflow:hidden;color:var(--text3);font-weight:600}',
    '.sh-icon img{width:86%;height:86%;object-fit:contain}',
    '.sh-i32{width:32px;height:32px;font-size:14px}',
    '.sh-i42{width:42px;height:42px;font-size:17px}',
    '.sh-i72{width:72px;height:72px;font-size:28px}',
    '.sh-main{flex:1;min-width:0}',
    '.sh-name{font-size:15px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sh-where{font-size:12px;color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sh-where b{color:var(--text2);font-weight:600}',
    '.sh-where .sh-bagat,.sh-where .sh-bagat b{color:var(--accent)}',
    '.sh-count{min-width:40px;text-align:right;font-size:16px;font-weight:700;color:var(--accent)}',
    '.sh-bell{position:relative;flex:none;width:28px;height:28px;display:flex;align-items:center;justify-content:center;gap:6px;padding:0;border-radius:4px;border:1px solid var(--line);background:none;color:var(--text4);font:inherit;cursor:pointer;opacity:0}',
    '.sh-row:hover .sh-bell,.sh-bell.sh-on,.sh-bell.sh-wide{opacity:1}',
    '.sh-bell:hover{border-color:rgba(255,200,58,.6);color:var(--text2)}',
    '.sh-bell.sh-on{color:var(--accent);border-color:rgba(255,200,58,.5)}',
    '.sh-bell em{position:absolute;top:-7px;right:-7px;padding:0 4px;border-radius:3px;font-style:normal;font-size:10px;font-weight:700;background:var(--accent);color:#2a1f10}',
    '.sh-bell.sh-wide{width:auto;height:32px;margin-left:auto;padding:0 12px;font-size:13px;color:var(--text2)}',
    '.sh-bell.sh-wide.sh-on{color:var(--accent)}',
    '.sh-dhead{display:flex;align-items:center;gap:16px;flex:none}',
    '.sh-dname{font-size:20px;font-weight:700;color:#fff}',
    '.sh-dsub{margin-top:3px;font-size:13px;color:var(--text3)}',
    '.sh-actions{display:flex;align-items:center;gap:8px;margin-top:14px;flex:none}',
    '.sh-h2{display:flex;align-items:center;gap:8px;margin:18px 0 8px;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:var(--text2);flex:none}',
    '.sh-h2::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--line),transparent)}',
    '.sh-slot+.sh-h2{margin-top:14px}',
    '.sh-locs{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:5px;padding-right:6px}',
    '.sh-locs>*{flex:none}',
    '.sh-locs::-webkit-scrollbar{width:5px}',
    '.sh-locs::-webkit-scrollbar-thumb{background:rgba(255,200,58,.3);border-radius:3px}',
    '.sh-loc{display:grid;grid-template-columns:70px minmax(0,1fr) 50px 110px;align-items:center;gap:10px;padding:7px 10px;border-radius:4px;background:var(--card);border:1px solid var(--soft)}',
    '.sh-kind{font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--text3)}',
    '.sh-loc.sh-bag{border-color:rgba(255,200,58,.35);background:rgba(255,200,58,.07)}',
    '.sh-loc.sh-bag .sh-kind{color:var(--accent)}',
    '.sh-loc.sh-drawer .sh-kind{color:#c9a77a}',
    '.sh-loc .sh-lname{font-size:14px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sh-loc .sh-lcount{text-align:right;font-weight:700;color:var(--text)}',
    '.sh-loc .sh-add{width:100%}',
    '.sh-amt{grid-column:2/-1;display:grid;grid-template-columns:minmax(0,1fr) 110px;align-items:center;gap:10px}',
    '.sh-range{width:100%;height:18px;margin:0;accent-color:#FFC83A;cursor:pointer}',
    '.sh-fill{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:4px;border:1px solid rgba(255,200,58,.3);background:rgba(255,200,58,.06)}',
    '.sh-fill .sh-hint{flex:1;min-width:0}',
    '.sh-add.sh-dim{opacity:.5}',
    '.sh-chip.sh-none{color:#2a1208;background:var(--no);font-weight:700}',
    '.sh-add{height:30px;padding:0 14px;border-radius:4px;border:1px solid rgba(255,200,58,.6);background:rgba(255,200,58,.12);color:var(--accent);font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}',
    '.sh-add:hover{background:rgba(255,200,58,.22)}',
    '.sh-add.sh-sm{height:26px;padding:0 10px;font-size:12px}',
    '.sh-btn{height:34px;padding:0 14px;border-radius:4px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(92,78,60,.9),rgba(66,55,42,.92));color:var(--text);font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}',
    '.sh-btn.sh-sm{height:30px}',
    '.sh-btn:hover{border-color:var(--accent)}',
    '.sh-go{height:46px;padding:0 26px;border-radius:4px;border:1px solid #ffd36a;background:linear-gradient(180deg,#ffd25a,#e8a91c);color:#2a1f10;font:inherit;font-size:16px;font-weight:800;letter-spacing:2px;text-transform:uppercase;box-shadow:0 0 16px rgba(255,200,58,.25);cursor:pointer;white-space:nowrap}',
    '.sh-go:hover{background:linear-gradient(180deg,#ffdc78,#f0b42c)}',
    '.sh-tab,.sh-row,.sh-btn,.sh-add,.sh-bell,.sh-sel{transition:background-color .12s,border-color .12s,color .12s,opacity .12s}',
    '.sh-foot{display:flex;align-items:center;gap:10px;margin-top:14px;flex:none}',
    '.sh-status{flex:1;min-width:0;display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text3)}',
    '.sh-status svg{flex:none}',
    '.sh-status span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sh-status.sh-ok{color:var(--ok)}',
    '.sh-status.sh-warn{color:var(--warn)}',
    '.sh-status.sh-bad{color:var(--no)}',
    '.sh-keys{margin-right:6px;font-size:12px;color:var(--text4);white-space:nowrap}',
    '.sh-empty{margin:auto;padding:20px;text-align:center;font-size:13px;color:var(--text3)}',
    '.sh-hint{flex:none;font-size:13px;color:var(--text3)}',
    '.sh-g{display:flex;align-items:center;gap:8px;padding:8px 2px 2px;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:var(--text2)}',
    '.sh-g::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--line),transparent)}',
    '.sh-g .sh-gc{order:2;font-weight:400;letter-spacing:0;color:var(--text4)}',
    '.sh-g:first-child{padding-top:0}',
    '.sh-ttl{flex:none;min-width:72px;padding:3px 8px;border-radius:3px;text-align:center;font-size:12px;font-weight:700;color:var(--text2);background:rgba(255,240,210,.07)}',
    '.sh-ttl.sh-warn{color:var(--warn);background:rgba(233,185,85,.12)}',
    '.sh-ttl.sh-bad{color:#2a1208;background:var(--no)}',
    '.sh-row.sh-keep{cursor:default;padding:7px 10px}',
    '.sh-row.sh-keep:hover{background:var(--card);border-color:var(--soft)}',
    '.sh-keep-zero .sh-name{color:var(--text3)}',
    '.sh-held{font-size:12px;color:var(--text3)}',
    '.sh-held-short{color:var(--warn)}',
    '.sh-meter{height:4px;margin-top:5px;border-radius:2px;background:rgba(255,240,210,.08);overflow:hidden}',
    '.sh-meter i{display:block;height:100%;background:var(--ok)}',
    '.sh-meter i.sh-low{background:var(--warn)}',
    '.sh-step{flex:none;display:flex;align-items:center;height:30px;border:1px solid var(--line);border-radius:4px;overflow:hidden;background:rgba(20,14,8,.5)}',
    '.sh-step .sh-stepb{width:28px;height:100%;padding:0;border:none;background:rgba(255,240,210,.06);color:var(--text2);font:inherit;font-size:15px;cursor:pointer}',
    '.sh-step .sh-stepb:hover{color:var(--accent);background:rgba(255,200,58,.12)}',
    '.sh-amount{width:52px;height:100%;padding:0 4px;text-align:center;font:inherit;font-size:14px;font-weight:700;color:var(--accent);background:transparent;border:none;outline:none;user-select:text}',
    '.sh-amount:focus{background:rgba(255,200,58,.14)}',
    '.sh-amount::-webkit-outer-spin-button,.sh-amount::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
    '.sh-del{flex:none;width:26px;height:26px;padding:0;border:none;border-radius:4px;background:none;color:var(--text4);font:inherit;font-size:16px;cursor:pointer}',
    '.sh-del:hover{color:var(--no);background:rgba(224,135,106,.12)}',
    '.sh-banner{flex:none;padding:8px 10px;border-radius:4px;border:1px solid rgba(224,135,106,.6);background:rgba(224,135,106,.12);font-size:13px;color:#f0c0ab}',
    '.sh-pick{display:flex;align-items:center;gap:10px;padding:5px 8px;border-radius:4px;border:1px solid transparent}',
    '.sh-pick:hover{background:rgba(255,240,210,.05);border-color:var(--soft)}',
    '.sh-pick .sh-pname{flex:1;min-width:0;font-size:14px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sh-chip{flex:none;padding:1px 7px;border-radius:3px;font-size:11px;color:var(--text3);background:rgba(255,240,210,.07)}',
    '.sh-chip.sh-on{color:var(--accent);background:rgba(255,200,58,.12)}'
  ].join('\n');

  function build() {
    if (ui && document.body.contains(ui.root)) return;

    addPanelStyle();

    var root = el('div');
    root.id = 'sh-root';
    var plate = el('div', 'sh-plate');
    var head = el('div', 'sh-head');
    var sub = el('div', 'sh-sub');
    head.appendChild(el('div', 'sh-title', 'Storage Hub'));
    head.appendChild(sub);
    var x = el('button', 'sh-x', TIMES);
    x.setAttribute('data-act', 'close');
    head.appendChild(x);

    var tabs = el('div', 'sh-tabs');
    var tabNodes = {};
    ['items', 'rot', 'keep'].forEach(function (view) {
      var tab = withArgs(el('button', 'sh-tab'), view);
      tab.setAttribute('data-act', 'view');
      tab.appendChild(el('span'));
      tab.appendChild(el('span', 'sh-n'));
      tabs.appendChild(tab);
      tabNodes[view] = tab;
    });

    // The search and the place filter sit above the list, or above the add list on the right in the keep view.
    var tools = el('div', 'sh-tools');
    var find = el('div', 'sh-find');
    find.innerHTML = LOOK_ICON;
    var search = el('input', 'sh-search');
    search.type = 'text';
    find.appendChild(search);
    var place = el('div', 'sh-sel');
    tools.appendChild(find);
    tools.appendChild(place);

    var body = el('div', 'sh-body');
    var left = el('div', 'sh-col sh-left');
    var leftTools = el('div', 'sh-slot');
    var list = el('div', 'sh-list');
    var right = el('div', 'sh-col sh-right');
    var rightTools = el('div', 'sh-slot');
    var detail = el('div', 'sh-detail');
    leftTools.appendChild(tools);
    left.appendChild(leftTools);
    left.appendChild(list);
    right.appendChild(rightTools);
    right.appendChild(detail);
    body.appendChild(left);
    body.appendChild(right);

    var foot = el('div', 'sh-foot');
    var status = el('div', 'sh-status');
    var closeKeys = el('span', 'sh-keys');
    var floorButton = button('', 'putAwayFloor');
    var bagButton = el('button', 'sh-go');
    bagButton.setAttribute('data-act', 'putAwayBag');
    foot.appendChild(status);
    foot.appendChild(closeKeys);
    foot.appendChild(floorButton);
    foot.appendChild(bagButton);

    plate.appendChild(head);
    plate.appendChild(tabs);
    plate.appendChild(body);
    plate.appendChild(foot);
    root.appendChild(plate);

    document.body.appendChild(root);
    // The mask fills the screen at any size, so the plate on it is what follows the UI size and has to fit.
    uiSize(plate);

    root.addEventListener('click', onClick);
    watchTips(document, root);
    // Clicks inside the plate must not reach the game pages underneath; the mask itself closes nothing on purpose.
    root.addEventListener('mousedown', function (e) {
      isPointerDown = true;
      e.stopPropagation();
    });
    // The same function every build, so a rebuilt panel does not add a second listener.
    document.addEventListener('mouseup', releasePointer, true);
    search.addEventListener('input', function () {
      state.query = search.value;

      if (state.view === 'keep') renderDetail();
      else renderList();
    });
    search.addEventListener('focus', function () { send('focus|1'); });
    search.addEventListener('blur', function () { send('focus|0'); });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') send('close');
      e.stopPropagation();
    });
    // A broken icon path swaps to the first-letter placeholder; error events do not bubble, so capture them.
    root.addEventListener('error', function (e) {
      var img = e.target;

      if (img && img.tagName === 'IMG' && img.parentNode) img.parentNode.textContent = img.getAttribute('data-letter') || '?';
    }, true);

    ui = { root: root, x: x, sub: sub, tabs: tabNodes, tools: tools, leftTools: leftTools, rightTools: rightTools, search: search, place: place, bagButton: bagButton, floorButton: floorButton, closeKeys: closeKeys, list: list, detail: detail, status: status };
  }

  // The click comes straight after mouseup, so the held redraw runs once it is through.
  function releasePointer() {
    if (!isPointerDown) return;

    isPointerDown = false;
    setTimeout(redrawHeld, 0);
  }

  function redrawHeld() {
    if (!isRedrawHeld) return;

    isRedrawHeld = false;

    if (state.isOpen) render();
  }

  // The style outlives a lost panel root, so a rebuild must not stack another copy of it.
  function addPanelStyle() {
    if (document.getElementById('sh-style')) return;

    var style = el('style');
    style.id = 'sh-style';
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function onClick(e) {
    var target = e.target.closest('[data-act],[data-item]');
    var act = target ? target.getAttribute('data-act') : null;

    // Any click outside the place menu closes it.
    if (state.isPlaceOpen && act !== 'placeMenu' && act !== 'placePick') {
      state.isPlaceOpen = false;
      renderPlace();
    }

    if (!target) return;

    e.stopPropagation();
    var item = target.getAttribute('data-item');

    if (item != null) {
      state.selected = item;
      renderList();
      renderDetail();

      return;
    }

    var args = target.getAttribute('data-args');

    // Switching lists is the page's own business; the game is only asked for the item catalog the keep view searches.
    if (act === 'view') {
      showView(args);

      return;
    }

    if (act === 'placeMenu') {
      state.isPlaceOpen = !state.isPlaceOpen;
      renderPlace();

      return;
    }

    if (act === 'placePick') {
      state.place = args || null;
      state.isPlaceOpen = false;
      ui.list.scrollTop = 0;
      renderPlace();
      renderList();

      return;
    }

    if (Object.prototype.hasOwnProperty.call(KEEP_ACTIONS, act)) {
      KEEP_ACTIONS[act](args);

      return;
    }

    if (act === 'close') {
      send(act);

      return;
    }

    if (act === 'keepFill') flushPendingKeeps();

    sendAction(args ? act + '|' + args : act);
  }

  function showView(view) {
    state.view = view;
    state.isPlaceOpen = false;
    ui.list.scrollTop = 0;

    if (state.view === 'keep') askForCatalog();

    render();
  }

  function askForCatalog() {
    if (state.isCatalogAsked) return;

    state.isCatalogAsked = true;
    send('catalog');
  }

  // Keep list edits are not moves, so they skip the one-move-at-a-time lock and a run of +/- clicks stays responsive.
  var KEEP_ACTIONS = {
    keepAdd: function (id) { setKeep(id, suggestedKeep(id)); },
    keepStep: function (args) {
      var parts = String(args).split('|');
      var id = parts[0];

      setKeep(id, keptAmount(id) + Number(parts[1]));
    },
    keepRemove: function (id) {
      dropPendingKeep(id);
      send('keepRemove|' + id);
    },
    // The Keep button on an item list row: adds the item, or once it is on the list, opens the list.
    quickKeep: function (id) {
      if (keepRow(id)) {
        showView('keep');

        return;
      }

      setKeep(id, suggestedKeep(id));
    }
  };

  function setKeep(id, amount) {
    recordKeep(id, amount);
    render();
  }

  // Shown at once and saved once the clicks stop, so the game writes the file once per run of clicks.
  function recordKeep(id, amount) {
    var clamped = Math.max(0, Math.min(MAX_KEEP, Math.floor(amount) || 0));

    dropPendingKeep(id);
    pendingKeep[id] = { amount: clamped, isSent: false, timer: setTimeout(function () { sendKeep(id); }, KEEP_SAVE_DELAY_MS) };
  }

  function sendKeep(id) {
    var pending = pendingKeep[id];

    if (!pending) return;

    pending.isSent = true;
    send('keepSet|' + id + '|' + pending.amount);
  }

  function flushPendingKeeps() {
    Object.keys(pendingKeep).forEach(function (id) {
      if (pendingKeep[id].isSent) return;

      clearTimeout(pendingKeep[id].timer);
      sendKeep(id);
    });
  }

  function dropPendingKeep(id) {
    if (pendingKeep[id]) clearTimeout(pendingKeep[id].timer);

    delete pendingKeep[id];
  }

  // Every edit is answered by a status line and then the new view; once both are in, the view is the truth again,
  // which also puts back an amount the game could not save.
  function settleSentKeeps() {
    setTimeout(function () {
      var isChanged = false;

      Object.keys(pendingKeep).forEach(function (id) {
        if (!pendingKeep[id].isSent) return;

        delete pendingKeep[id];
        isChanged = true;
      });

      if (isChanged && state.isOpen) render();
    }, 300);
  }

  function keepRows() {
    return (state.data.keep && state.data.keep.rows) || [];
  }

  function keepRow(id) {
    var rows = keepRows();

    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].id) === String(id)) return rows[i];
    }

    return null;
  }

  function keptAmount(id) {
    if (pendingKeep[id]) return pendingKeep[id].amount;

    var row = keepRow(id);

    return row ? row.amount : 0;
  }

  function isKept(id) {
    return keepRow(id) != null || pendingKeep[id] != null;
  }

  // What the bag holds now, which is what the player most likely wants to keep; 1 when the bag has none.
  function suggestedKeep(id) {
    return bagCount(id) || 1;
  }

  function bagCount(id) {
    var row = keepRow(id);

    if (row) return row.held;

    var item = findItem(id);

    if (!item) return 0;

    return item.at.reduce(function (sum, at) { return storageOf(at[0]).kind === 'bag' ? sum + at[1] : sum; }, 0);
  }

  function matches(item, words) {
    var name = String(item.name).toLowerCase();

    for (var i = 0; i < words.length; i++) {
      if (name.indexOf(words[i]) < 0) return false;
    }

    return true;
  }

  function searchWords() {
    return state.query.toLowerCase().split(/\s+/).filter(Boolean);
  }

  function visibleItems() {
    var words = searchWords();
    var place = state.place;

    return state.data.items.filter(function (item) {
      return matches(item, words) && (place == null || item.at.some(function (at) { return String(at[0]) === place; }));
    });
  }

  function visibleRot() {
    var words = searchWords();

    return (state.data.rot || []).filter(function (row) { return matches(row, words); });
  }

  function icon(item, sizeClass) {
    var box = el('div', 'sh-icon ' + sizeClass);
    var letter = String(item.name || '?').charAt(0).toUpperCase();

    if (item.icon) {
      var img = el('img');
      img.setAttribute('data-letter', letter);
      img.src = item.icon;
      box.appendChild(img);
    } else {
      box.textContent = letter;
    }

    return box;
  }

  function findItem(id) {
    var items = state.data.items;

    for (var i = 0; i < items.length; i++) {
      if (String(items[i].id) === String(id)) return items[i];
    }

    return null;
  }

  function storageOf(id) {
    var storages = state.data.storages;

    for (var i = 0; i < storages.length; i++) {
      if (storages[i].id === id) return storages[i];
    }

    return { id: id, name: 'Storage ' + id, kind: 'storage' };
  }

  function renderHeader() {
    var homes = state.data.storages.filter(function (s) { return s.kind !== 'bag'; }).length;
    var subtitles = {
      items: say('subItems', state.data.items.length, say('storages', homes)),
      rot: say('subRot', homes),
      keep: say('subKeep')
    };
    var rot = state.data.rot || [];
    ui.sub.textContent = subtitles[state.view];
    ui.search.placeholder = say(state.view === 'keep' ? 'searchKeep' : 'search');
    renderTab('items', say('itemsView'), say('itemsTip'), state.data.items.length, false);
    renderTab('rot', say('rotView'), say('rotTip'), rot.length, rot.some(function (row) { return row.urgent; }));
    renderTab('keep', say('keepView'), say('keepTip'), keepRows().length, false);
    ui.bagButton.textContent = say('goBag');
    tipFor(ui.bagButton, say('putAwayBag'));
    ui.floorButton.textContent = say('goFloor');
    tipFor(ui.floorButton, say('putAwayFloor'));
    tipFor(ui.x, say('closeTip'));
    ui.closeKeys.textContent = window.__storagehubToggleKey ? say('closeKeys', window.__storagehubToggleKey) : say('escClose');

    // The keep view searches every item for the add list on the right, so the search box moves over there.
    var slot = state.view === 'keep' ? ui.rightTools : ui.leftTools;

    if (ui.tools.parentNode !== slot) slot.appendChild(ui.tools);

    renderPlace();
  }

  function renderTab(view, label, tip, count, isUrgent) {
    var tab = ui.tabs[view];
    tab.className = 'sh-tab' + (state.view === view ? ' sh-on' : '');
    tipFor(tab, tip);
    tab.firstChild.textContent = label;
    tab.lastChild.textContent = String(count);
    tab.lastChild.className = 'sh-n' + (isUrgent ? ' sh-bad' : '');
  }

  // A drop-down of the places that hold anything, drawn by the page so it matches the panel; the items view only.
  function renderPlace() {
    var place = ui.place;
    var places = state.data.storages;

    // A storage that went away since it was picked shows everything again.
    if (state.place != null && !places.some(function (s) { return s.id === state.place; })) state.place = null;

    place.style.display = state.view === 'items' ? '' : 'none';
    place.className = 'sh-sel' + (state.isPlaceOpen ? ' sh-on' : '');
    place.setAttribute('data-act', 'placeMenu');
    tipFor(place, say('placeTip'));
    place.textContent = '';
    place.appendChild(el('span', '', state.place == null ? say('allPlaces') : storageOf(state.place).name));
    place.appendChild(el('span', '', '\u25be'));

    if (!state.isPlaceOpen) return;

    var menu = el('div', 'sh-menu');
    menu.appendChild(placeChoice('', say('allPlaces'), state.place == null));

    places.forEach(function (s) { menu.appendChild(placeChoice(String(s.id), s.name, String(s.id) === state.place)); });

    place.appendChild(menu);
  }

  function placeChoice(id, name, isOn) {
    var choice = withArgs(el('div', isOn ? 'sh-on' : '', name), id);
    choice.setAttribute('data-act', 'placePick');

    return choice;
  }

  function renderList() {
    if (state.view === 'rot') {
      renderRot();

      return;
    }

    if (state.view === 'keep') {
      renderKeep();

      return;
    }

    var scroll = ui.list.scrollTop;
    var items = visibleItems();
    ui.list.textContent = '';

    if (items.length === 0) {
      ui.list.appendChild(el('div', 'sh-empty', say(state.query || state.place != null ? 'noMatch' : 'noItems')));

      return;
    }

    var fragment = document.createDocumentFragment();

    items.forEach(function (item) {
      var row = el('div', 'sh-row' + (String(item.id) === state.selected ? ' sh-active' : ''));
      var main = el('div', 'sh-main');
      main.appendChild(el('div', 'sh-name', item.name));
      main.appendChild(whereLine(item));
      row.setAttribute('data-item', String(item.id));
      row.appendChild(itemTip(icon(item, 'sh-i42'), item.id, item.name, itemTipBody(item)));
      row.appendChild(itemTip(main, item.id, item.name, itemTipBody(item)));
      row.appendChild(quickKeepButton(item.id));
      row.appendChild(el('div', 'sh-count', String(item.total)));
      fragment.appendChild(row);
    });

    ui.list.appendChild(fragment);
    ui.list.scrollTop = scroll;
  }

  // The bag first, then the places holding the most.
  function placesOf(item) {
    return item.at.slice().sort(function (a, b) {
      var bagFirst = (storageOf(b[0]).kind === 'bag') - (storageOf(a[0]).kind === 'bag');

      return bagFirst || b[1] - a[1];
    });
  }

  // "Bag 4, Fridge 12, Wooden Box 3" with a middle dot between places
  function whereLine(item) {
    var line = el('div', 'sh-where');

    placesOf(item).forEach(function (at, index) {
      var storage = storageOf(at[0]);
      var part = el('span', storage.kind === 'bag' ? 'sh-bagat' : '', storage.name + ' ');
      part.appendChild(el('b', '', String(at[1])));

      if (index > 0) line.appendChild(document.createTextNode(DOT));

      line.appendChild(part);
    });

    return line;
  }

  // The bell on a list row: shows once the row is hovered, and stays lit with the amount once the item is kept.
  function quickKeepButton(id) {
    var isOnList = isKept(id);
    var node = withArgs(el('button', 'sh-bell' + (isOnList ? ' sh-on' : '')), id);
    node.setAttribute('data-act', 'quickKeep');
    node.innerHTML = BELL_ICON;
    tipFor(node, say(isOnList ? 'keepOnTip' : 'keepAddTip'));

    if (isOnList) node.appendChild(el('em', '', String(keptAmount(id))));

    return node;
  }

  // The keep list, by name: how many to keep, with - and + and a number field, and how many the bag holds now.
  // A field being typed into is left alone, so the refresh every second cannot wipe what the player is typing.
  function renderKeep() {
    if (isTypingAmount()) return;

    var scroll = ui.list.scrollTop;
    var keep = state.data.keep || { on: true, rows: [] };
    ui.list.textContent = '';

    if (!keep.on) ui.list.appendChild(el('div', 'sh-banner', say('keepOff')));

    if (keepRows().length === 0) {
      ui.list.appendChild(el('div', 'sh-empty', say('keepEmpty')));

      return;
    }

    var fragment = document.createDocumentFragment();
    fragment.appendChild(fillBar());

    keepRows().forEach(function (kept) { fragment.appendChild(keepRowNode(kept)); });

    ui.list.appendChild(fragment);
    ui.list.scrollTop = scroll;
  }

  function keepRowNode(kept) {
    var amount = keptAmount(kept.id);
    var row = el('div', 'sh-row sh-keep' + (amount === 0 ? ' sh-keep-zero' : ''));
    var main = el('div', 'sh-main');
    main.appendChild(el('div', 'sh-name', kept.name));
    main.appendChild(heldNode(kept.held, amount));
    main.appendChild(meterNode(kept.held, amount));
    row.appendChild(itemTip(icon(kept, 'sh-i42'), kept.id, kept.name, say('held', kept.held)));
    row.appendChild(itemTip(main, kept.id, kept.name, say('held', kept.held)));

    if (amount > 0) row.appendChild(storedChip(kept, amount));

    row.appendChild(stepperNode(kept.id, amount));

    var remove = withArgs(el('button', 'sh-del', TIMES), kept.id);
    remove.setAttribute('data-act', 'keepRemove');
    tipFor(remove, say('keepRemoveTip'));
    row.appendChild(remove);

    return row;
  }

  // How many the home storages hold for Fill to take, red when the bag is short and none are there to pull.
  function storedChip(kept, amount) {
    var count = storedCount(kept.id);

    if (count > 0) return tipFor(el('span', 'sh-chip', say('stored', count)), say('storedTip'));

    return tipFor(el('span', 'sh-chip' + (kept.held < amount ? ' sh-none' : ''), say('storedNone')), say('storedNoneTip'));
  }

  // Units in home storages, which is where Fill takes from: not the bag, never a drone, and never the neighbor's basket.
  function storedCount(id) {
    var item = findItem(id);

    if (!item) return 0;

    return item.at.reduce(function (sum, at) {
      var storage = storageOf(at[0]);

      return storage.kind === 'bag' || storage.kind === 'basket' || storage.drone ? sum : sum + at[1];
    }, 0);
  }

  // The button that brings the bag up to the list, with how many items are short and how many storage can cover.
  function fillBar() {
    var short = 0;
    var pullable = 0;

    keepRows().forEach(function (kept) {
      if (kept.held >= keptAmount(kept.id)) return;

      short++;

      if (storedCount(kept.id) > 0) pullable++;
    });

    var bar = el('div', 'sh-fill');
    var go = tipFor(actButton('sh-add' + (pullable === 0 ? ' sh-dim' : ''), say('fill'), 'keepFill'), say('fillTip'));
    bar.appendChild(el('div', 'sh-hint', short === 0 ? say('fillDone') : say('fillShort', short, pullable)));
    bar.appendChild(go);

    return bar;
  }

  function heldNode(held, amount) {
    if (amount === 0) return el('div', 'sh-held', say('heldNone', held));

    var isShort = held < amount;

    return el('div', 'sh-held' + (isShort ? ' sh-held-short' : ''), isShort ? say('heldShort', held, amount - held) : say('held', held));
  }

  // How much of the amount to keep the bag holds now: full and green when it has enough, amber while short.
  function meterNode(held, amount) {
    var meter = el('div', 'sh-meter');
    var fill = el('i', held < amount ? 'sh-low' : '');
    fill.style.width = (amount === 0 ? 0 : Math.min(100, Math.round(held / amount * 100))) + '%';
    meter.appendChild(fill);

    return meter;
  }

  function stepperNode(id, amount) {
    var step = el('div', 'sh-step');
    var less = withArgs(el('button', 'sh-stepb', MINUS), id + '|-1');
    var more = withArgs(el('button', 'sh-stepb', '+'), id + '|1');
    less.setAttribute('data-act', 'keepStep');
    more.setAttribute('data-act', 'keepStep');
    tipFor(less, say('keepLess'));
    tipFor(more, say('keepMore'));
    step.appendChild(less);
    step.appendChild(amountField(id, amount));
    step.appendChild(more);

    return step;
  }

  // Enter saves; Esc puts the shown amount back and closes the panel, as Esc in the search box does. The arrow keys
  // step the typed number on purpose, like - and +; the mouse wheel does not, so scrolling the list cannot change it.
  function amountField(id, amount) {
    var field = el('input', 'sh-amount');
    field.type = 'number';
    field.min = '0';
    field.max = String(MAX_KEEP);
    field.value = String(amount);
    field.setAttribute('data-shown', String(amount));
    tipFor(field, say('keepAmountTip'));
    field.addEventListener('focus', function () {
      send('focus|1');
      field.select();
    });
    field.addEventListener('blur', function () {
      send('focus|0');
      // Saved here rather than on change, so a refresh held back while typing is drawn either way. A button clicked to
      // leave the field acts on top of the typed amount, since render waits for that click.
      if (field.value !== String(amount) && field.value !== '') recordKeep(id, Number(field.value));

      render();
    });
    field.addEventListener('keydown', function (e) {
      e.stopPropagation();

      if (e.key === 'Enter') field.blur();

      if (e.key === 'Escape') {
        field.value = String(amount);
        field.blur();
        send('close');
      }
    });
    field.addEventListener('wheel', function (e) {
      if (document.activeElement === field) e.preventDefault();
    }, { passive: false });

    return field;
  }

  function isTypingAmount() {
    var active = document.activeElement;

    return !!active && active.className === 'sh-amount' && ui.list.contains(active);
  }
  // The right side of the keep view: the search box finds any item in the game; with no search, what the bag holds.
  function renderKeepAdd() {
    var scrollBox = ui.detail.querySelector('.sh-locs');
    var scroll = scrollBox ? scrollBox.scrollTop : 0;
    var words = searchWords();
    var source = words.length > 0 && state.catalog.length > 0 ? state.catalog : state.data.items;
    var found = source.filter(function (item) { return words.length > 0 ? matches(item, words) : bagCount(item.id) > 0; });
    ui.detail.textContent = '';
    ui.detail.appendChild(el('div', 'sh-h2', say('keepAddTitle')));
    ui.detail.appendChild(el('div', 'sh-hint', keepAddHint(words.length > 0)));

    if (found.length === 0) {
      ui.detail.appendChild(el('div', 'sh-empty', say(words.length > 0 ? 'noName' : 'bagEmpty')));

      return;
    }

    var picks = el('div', 'sh-locs');
    picks.style.marginTop = '10px';

    found.slice(0, MAX_KEEP_RESULTS).forEach(function (item) { picks.appendChild(keepPickNode(item)); });

    if (found.length > MAX_KEEP_RESULTS) picks.appendChild(el('div', 'sh-empty', say('moreResults', found.length - MAX_KEEP_RESULTS)));

    ui.detail.appendChild(picks);
    picks.scrollTop = scroll;
  }

  function keepAddHint(isSearching) {
    if (!isSearching) return say('hintBag');

    return say(state.catalog.length > 0 ? 'hintAll' : 'hintLoading');
  }

  function keepPickNode(item) {
    var pick = el('div', 'sh-pick');
    var held = bagCount(item.id);
    pick.appendChild(itemTip(icon(item, 'sh-i32'), item.id, item.name, say('held', held)));
    pick.appendChild(itemTip(el('div', 'sh-pname', item.name), item.id, item.name, say('held', held)));

    if (held > 0) pick.appendChild(el('span', 'sh-chip', say('inBag', held)));

    if (isKept(item.id)) {
      pick.appendChild(el('span', 'sh-chip sh-on', say('keeping', keptAmount(item.id))));
    } else {
      var add = withArgs(el('button', 'sh-add sh-sm', say('addKeep')), item.id);
      add.setAttribute('data-act', 'keepAdd');
      tipFor(add, say('addKeepTip', suggestedKeep(item.id)));
      pick.appendChild(add);
    }

    return pick;
  }

  // Food grouped by how long it has left, soonest first; clicking a row shows that item's detail beside the list, as in
  // the item list. A kind that lies only on the floor has no detail (the item list holds bags and storages only), so
  // its rows do not click.
  function renderRot() {
    var scroll = ui.list.scrollTop;
    var rows = visibleRot();
    ui.list.textContent = '';

    if (rows.length === 0) {
      ui.list.appendChild(el('div', 'sh-empty', say(state.query ? 'noMatch' : 'nothingSpoils')));

      return;
    }

    var fragment = document.createDocumentFragment();
    var groups = [];

    rows.forEach(function (rot) {
      var name = rotGroup(rot.hours);
      var group = groups.length > 0 ? groups[groups.length - 1] : null;

      if (!group || group.name !== name) {
        group = { name: name, rows: [] };
        groups.push(group);
      }

      group.rows.push(rot);
    });

    groups.forEach(function (group) {
      var head = el('div', 'sh-g', group.name);
      head.appendChild(el('span', 'sh-gc', String(group.rows.length)));
      fragment.appendChild(head);

      group.rows.forEach(function (rot) { fragment.appendChild(rotRowNode(rot)); });
    });

    ui.list.appendChild(fragment);
    ui.list.scrollTop = scroll;
  }

  function rotGroup(hours) {
    if (hours < 0) return say('rotSpoiled');
    if (hours < DAY_HOURS) return say('rotDay');
    if (hours < WEEK_HOURS) return say('rotWeek');

    return say('rotLater');
  }

  function rotRowNode(rot) {
    var hasDetail = findItem(rot.id) != null;
    var isSelected = hasDetail && String(rot.id) === state.selected;
    var row = el('div', 'sh-row' + (hasDetail ? '' : ' sh-still') + (isSelected ? ' sh-active' : ''));
    var main = el('div', 'sh-main');
    var tone = rot.hours < 1 ? ' sh-bad' : rot.hours < DAY_HOURS ? ' sh-warn' : '';

    if (hasDetail) row.setAttribute('data-item', String(rot.id));
    else tipFor(row, say('floorOnlyTip'));

    main.appendChild(el('div', 'sh-name', rot.name));
    main.appendChild(el('div', 'sh-where', rot.where));
    row.appendChild(itemTip(icon(rot, 'sh-i42'), rot.id, rot.name, rot.where + DOT + rot.left));
    row.appendChild(itemTip(main, rot.id, rot.name, rot.where + DOT + rot.left));
    row.appendChild(el('div', 'sh-count', String(rot.count)));
    row.appendChild(el('div', 'sh-ttl' + tone, rot.left));

    return row;
  }

  function renderDetail() {
    if (state.view === 'keep') {
      renderKeepAdd();

      return;
    }

    var scrollBox = ui.detail.querySelector('.sh-locs');
    var scroll = scrollBox ? scrollBox.scrollTop : 0;
    var item = state.selected == null ? null : findItem(state.selected);
    ui.detail.textContent = '';

    if (!item) {
      ui.detail.appendChild(el('div', 'sh-empty', say('pickItem')));

      return;
    }

    var places = placesOf(item);
    var kept = keptAmount(item.id);
    var line = say('totalPlaces', places.length, item.total);
    var head = el('div', 'sh-dhead');
    var titles = el('div', 'sh-main');
    titles.appendChild(el('div', 'sh-dname', item.name));
    titles.appendChild(el('div', 'sh-dsub', kept > 0 ? line + DOT + say('keepingBag', kept) : line));
    head.appendChild(itemTip(icon(item, 'sh-i72'), item.id, item.name, itemTipBody(item)));
    head.appendChild(titles);
    ui.detail.appendChild(head);

    var hasBag = item.at.some(function (at) { return storageOf(at[0]).kind === 'bag'; });
    var hasElsewhere = item.at.some(function (at) { return storageOf(at[0]).kind !== 'bag'; });
    var actions = el('div', 'sh-actions');

    if (hasElsewhere) actions.appendChild(tipFor(withArgs(actButton('sh-add', say('takeAll'), 'takeAll'), item.id), say('takeAllTip')));
    if (hasBag) actions.appendChild(tipFor(withArgs(button(say('putAwayTag'), 'putAway', 'sh-sm'), item.id), say('putAwayTagTip')));

    actions.appendChild(keepWideButton(item.id));
    ui.detail.appendChild(actions);
    ui.detail.appendChild(el('div', 'sh-h2', say('whereIs')));

    if (!canSplit() && places.some(function (at) { return storageOf(at[0]).kind !== 'bag' && at[1] > 1; })) ui.detail.appendChild(el('div', 'sh-hint', say('noSplit')));

    var locs = el('div', 'sh-locs');

    places.forEach(function (at) {
      var storage = storageOf(at[0]);
      var isBag = storage.kind === 'bag';
      var loc = el('div', 'sh-loc' + (isBag ? ' sh-bag' : storage.kind === 'drawer' ? ' sh-drawer' : ''));
      loc.appendChild(el('div', 'sh-kind', KIND_WORD[storage.kind] ? say(KIND_WORD[storage.kind]) : storage.kind));
      loc.appendChild(el('div', 'sh-lname', storage.name));
      loc.appendChild(el('div', 'sh-lcount', String(at[1])));
      if (isBag) {
        loc.appendChild(tipFor(withArgs(actButton('sh-add sh-sm', say('putAway'), 'putAway'), item.id), say('putAwayTagTip')));
      } else {
        var isPartial = canSplit() && at[1] > 1;
        loc.appendChild(tipFor(withArgs(actButton('sh-add sh-sm', say(isPartial ? 'takeHere' : 'take'), 'take'), item.id + '|' + storage.id), say('takeHereTip', storage.name)));

        if (isPartial) loc.appendChild(amountRow(item, storage, at[1]));
      }

      locs.appendChild(loc);
    });

    ui.detail.appendChild(locs);
    locs.scrollTop = scroll;
  }

  // Without Stacking the game moves stacks whole, so part of one cannot be taken.
  function canSplit() {
    return state.data.canSplit !== false;
  }

  // A slider from 1 to what the place holds, and a button taking that many. Taking all of them is the plain take.
  function amountRow(item, storage, count) {
    var key = item.id + '|' + storage.id;
    var amount = Math.max(1, Math.min(count, takeAmounts[key] || 1));
    var row = el('div', 'sh-amt');
    var range = el('input', 'sh-range');
    var take = el('button', 'sh-add sh-sm');
    range.type = 'range';
    range.min = '1';
    range.max = String(count);
    range.step = '1';
    range.value = String(amount);
    tipFor(range, say('amountTip'));
    takeSomeButton(take, item, storage, amount, count);
    range.addEventListener('input', function () {
      takeAmounts[key] = Number(range.value);
      takeSomeButton(take, item, storage, Number(range.value), count);
    });
    row.appendChild(range);
    row.appendChild(take);

    return row;
  }

  function takeSomeButton(node, item, storage, amount, count) {
    var isAll = amount >= count;
    node.textContent = say('takeN', amount);
    node.setAttribute('data-act', isAll ? 'take' : 'takeSome');
    withArgs(node, item.id + '|' + storage.id + (isAll ? '' : '|' + amount));
    tipFor(node, say('takeSomeTip', amount, storage.name));
  }

  // The bell with words, beside the detail's moves: adds the item to the keep list, or opens the list once it is on it.
  function keepWideButton(id) {
    var isOnList = isKept(id);
    var node = withArgs(el('button', 'sh-bell sh-wide' + (isOnList ? ' sh-on' : '')), id);
    node.setAttribute('data-act', 'quickKeep');
    node.innerHTML = BELL_ICON;
    node.appendChild(el('span', '', isOnList ? say('keepN', keptAmount(id)) : say('keep')));
    tipFor(node, say(isOnList ? 'keepOnTip' : 'keepAddTip'));

    return node;
  }

  function withArgs(node, args) {
    node.setAttribute('data-args', String(args));

    return node;
  }

  // A button's hover tip, drawn by the page itself (see watchTips); an empty text takes it away.
  function tipFor(node, text, title) {
    if (text) node.setAttribute('data-tip', text);
    else node.removeAttribute('data-tip');

    if (title) node.setAttribute('data-tip-title', title);

    return node;
  }

  // An item's hover tip. Info Pack shows its own over anything carrying the config id once it watches the page; the
  // name and body here are the tip drawn when it does not.
  function itemTip(node, configId, name, body) {
    node.setAttribute('data-slip-item', String(configId));
    node.setAttribute('data-item-name', name);
    node.setAttribute('data-item-tip', body);

    return node;
  }

  // "12 in total, in 2 places" and where they are, for an item's own tip.
  function itemTipBody(item) {
    var places = placesOf(item);
    var line = say('totalPlaces', places.length, item.total);

    return line + '\n' + places.map(function (at) { return storageOf(at[0]).name + ' ' + at[1]; }).join(DOT);
  }

  // One floating tip per page, shown a moment after the pointer rests on anything with a tip. The game's web view is
  // not relied on for native title tips, so the page draws its own in the panel's look.
  function watchTips(doc, area) {
    if (area.__shTips) return;

    var timer = 0;
    var shown = null;
    area.__shTips = true;
    area.addEventListener('mouseover', function (e) {
      var target = tipTarget(doc, e.target);

      if (target === shown) return;

      clearTimeout(timer);
      hideTip(doc);
      shown = target;

      if (target) timer = setTimeout(function () { showTip(doc, target); }, TIP_DELAY_MS);
    });
    area.addEventListener('mouseleave', function () {
      clearTimeout(timer);
      shown = null;
      hideTip(doc);
    });
    area.addEventListener('mousedown', function () {
      clearTimeout(timer);
      hideTip(doc);
    }, true);
  }

  function tipTarget(doc, node) {
    var target = node && node.closest ? node.closest('[data-tip],[data-item-tip]') : null;

    if (!target || node.closest('.sh-menu')) return null;

    // Info Pack draws the item tip in a page it watches, so this one stands back there.
    if (!target.hasAttribute('data-tip') && isInfoPackWatching(doc)) return null;

    return target;
  }

  function isInfoPackWatching(doc) {
    var win = doc.defaultView;

    return !!(win && win.__slipTagged);
  }

  function showTip(doc, target) {
    if (!doc.body || !doc.body.contains(target)) return;

    var tip = doc.getElementById(TIP_ID);
    var isItem = !target.hasAttribute('data-tip');
    var title = target.getAttribute(isItem ? 'data-item-name' : 'data-tip-title');

    if (!tip) {
      tip = doc.createElement('div');
      tip.id = TIP_ID;
      tip.style.cssText = TIP_STYLE;
      doc.body.appendChild(tip);
    }

    tip.textContent = '';

    if (title) {
      var head = doc.createElement('b');
      head.style.cssText = TIP_TITLE_STYLE;
      head.textContent = title;
      tip.appendChild(head);
    }

    tip.appendChild(doc.createTextNode(target.getAttribute(isItem ? 'data-item-tip' : 'data-tip') || ''));

    // The tip sits on the page's body, outside the panel, so it takes the zoom of the panel its target is in.
    var zoom = uiZoom(target);

    tip.style.zoom = zoom === 1 ? '' : String(zoom);
    tip.style.display = 'block';
    placeTip(doc, tip, target.getBoundingClientRect(), zoom);
  }

  // Below the target, or above it when there is no room below, and never off the side of the page. The target's box
  // and the window are in screen pixels; the tip's left and top are in its own zoomed pixels.
  function placeTip(doc, tip, rect, zoom) {
    var win = doc.defaultView;
    var width = tip.offsetWidth * zoom;
    var height = tip.offsetHeight * zoom;
    var gap = 8 * zoom;
    var left = Math.max(6, Math.min(rect.left + rect.width / 2 - width / 2, win.innerWidth - width - 6));
    var top = rect.bottom + gap;

    if (top + height > win.innerHeight - 6) top = Math.max(6, rect.top - height - gap);

    tip.style.left = Math.round(left / zoom) + 'px';
    tip.style.top = Math.round(top / zoom) + 'px';
  }

  function hideTip(doc) {
    var tip = doc && doc.getElementById(TIP_ID);

    if (tip) tip.style.display = 'none';
  }

  function render() {
    if (isPointerDown) {
      isRedrawHeld = true;

      return;
    }

    renderHeader();
    renderList();
    renderDetail();
  }

  function open(data) {
    build();
    state.data = data || state.data;
    state.isOpen = true;
    isPointerDown = false;
    ui.status.textContent = '';
    ui.root.style.display = 'flex';
    render();
    ui.search.focus();
    ui.search.select();
  }

  function setData(data) {
    state.data = data || state.data;

    if (state.isOpen) render();
  }

  // Every named item in the game, for the keep view's search. An empty answer means the game had not loaded its item
  // table yet, so the next visit to the keep view asks again.
  function catalog(items) {
    state.catalog = items || [];

    if (state.catalog.length === 0) state.isCatalogAsked = false;

    if (state.isOpen && state.view === 'keep') render();
  }

  function close() {
    state.isOpen = false;
    isPointerDown = false;

    if (!ui) return;

    putBackTypedAmount();
    hideTip(document);
    ui.root.style.display = 'none';

    if (document.activeElement === ui.search) ui.search.blur();
  }

  // Closing is a cancel: a number half typed into an amount field is put back before the blur would save it.
  function putBackTypedAmount() {
    var active = document.activeElement;

    if (!active || active.className !== 'sh-amount') return;

    active.value = active.getAttribute('data-shown');
    active.blur();
  }

  // tone is "ok", "warn", "bad" or "", worked out by the plugin from what happened.
  function status(text, tone) {
    build();
    clearBusy();
    settleSentKeeps();
    var toneClass = TONE_ICON[tone] ? ' sh-' + tone : '';

    // With the panel closed the plugin shows the line as an Exiled's Toolkit toast instead.
    if (!state.isOpen) return;

    ui.status.className = 'sh-status' + toneClass;
    ui.status.innerHTML = text && TONE_ICON[tone] ? TONE_ICON[tone] : '';
    ui.status.appendChild(el('span', '', text));
  }

  // The inventory's Mods menu, with this mod's rows in it, comes from Exiled's Toolkit; the plugin adds them.
  var hasReportedTabFallback = false;

  // Reads the page's Vue state, which a game update can rename; failing open keeps the window on every tab, so the
  // first failure is reported.
  function backpackTabWantsButton(doc) {
    try {
      var setup = doc.getElementById('app')._vnode.component.setupState;

      return setup.curATab === 0 && !setup.isPrologue;
    } catch (e) {
      if (!hasReportedTabFallback) send('diag|cannot read the inventory tab state, keeping the window on every tab: ' + e);
      hasReportedTabFallback = true;

      return true;
    }
  }

  // The home storage list. At a station it is a tab in the bag panel's own tab bar: choosing it
  // shows the list in the bag grid's place, at the same size, so the page's layout and zoom never change. On the
  // inventory screen it is a window opened from the Mods menu. The plugin sends the storages with an ok flag per
  // item, decided by the station's own rules. At a station, a usable item goes in the way the game's click does
  // it: its storage's bag tab is shown underneath, then the item is clicked there. Anything else, or an item whose
  // storage has no tab, is taken into the bag.
  //
  // Each station page names its tab bar (tabs), the box inside it that holds the first tabs (pin; none means the bar
  // itself), the class and element of a tab, the bag panel around the bar, and where the page keeps its tabs (model):
  // 'bag' pages keep an owner per tab and switch with SWITCH_BAG, 'cart' pages keep a tab list in State and switch by
  // index, the drone trade keeps its tabs in Vue, so only the drawn tabs tell their owners, and the workbench
  // ('tooltable') keeps its last bag message in a script variable, tab 0 the bag, 1 the drawer and 2 on its cabinets.
  // quick is the right click that moves an item straight into the station. box names the child of the bag panel that
  // draws its dark box (beside the basket or a storage the bag panel itself has none); the list fills that box, which
  // stays drawn while the grid in it is hidden.
  var BAG_TABS = { tabs: '#bagTabs', pin: '#bagTabPinned', tab: 'bag-tab', tag: 'div', model: 'bag' };
  var CART_TABS = { tab: 'left-tab', tag: 'button', panel: '.cart', model: 'cart', quick: true };
  var STATION_PAGES = [
    withTabs({ kind: 'cooking', page: /Cooking\.html/, host: '.cooking-system', scope: 'scopeCooking', panel: '.panel', quick: false }, BAG_TABS),
    withTabs({ kind: 'ratcage', page: /RatCage\.html/, host: '.generator-system', scope: 'scopeRatCage', panel: '.panel', quick: false }, BAG_TABS),
    withTabs({ kind: 'brew', page: /BrewPanel\.html/, host: '.brew-system', scope: 'scopeBrew', panel: '.col', quick: true }, BAG_TABS),
    withTabs({ kind: 'dye', page: /DyePanel\.html/, host: '.dye-system', scope: 'scopeDye', panel: '.col', quick: true }, BAG_TABS),
    withTabs({ kind: 'shredder', page: /Shredder\.html/, host: '.cart', scope: 'scopeShredder', tabs: '.cart > .left-tabs', pin: '#tabPinned' }, CART_TABS),
    // The ration press draws every tab in its scrolling row, so its bag's tab is moved to a box at the front (pinFirst).
    withTabs({ kind: 'compressor', page: /Compressor\.html/, host: '.cart', scope: 'scopeCompressor', tabs: '.cart > .left-tabs', pin: '.slmh-pinbox', pinFirst: true }, CART_TABS),
    { kind: 'trade', page: /TradeUI\.html/, host: '#app .cols', scope: 'scopeTrade', tabs: '.cols > .col > .bag-tabs', pin: '.bag-tab-pinned', tab: 'bag-tab', tag: 'button', panel: '.col', model: 'trade', quick: true },
    { kind: 'workbench', page: /ToolTable\.html/, host: '.backpack-panel', scope: 'scopeWorkbench', tabs: '.backpack-panel > .left-tabs', pin: '.left-tab-pinned', tab: 'left-tab', tag: 'button', panel: '.backpack-panel', model: 'tooltable', quick: true },
    // The basket screen is the bag screen with the basket beside the bag, so it is matched before the inventory. Its bag
    // side's tabs ('atab') are Vue's, switched by index; the plugin names the storage behind each. The bar sits at the
    // top of the bag's box: the bag's tab and any carton or trunk stay put at the left, and Home goes right after the
    // bag's tab, while the storage tabs scroll in the page's row with its arrows (wholeTabs).
    { kind: 'basket', page: /BackpackUI\.html/, host: '.bag-panel.is-basket-panel', scope: 'scopeBasket', tabs: '.bag-slot.is-anchored .a-tabs', pin: '.a-tab-pinned', tab: 'bag-tab', tag: 'div', panel: '.bag-slot.is-anchored > .bag-panel', box: 'panel', model: 'atab', quick: true, homeAfterFirst: true, wholeTabs: true },
    // Any other storage open beside the bag works the same way at home. Out exploring the plugin answers that it is
    // away, and the screen keeps the inventory's window instead of a Home tab.
    { kind: 'storage', page: /BackpackUI\.html/, host: '.bag-panel.is-storage', scope: 'scopeStorage', tabs: '.bag-slot.is-anchored .a-tabs', pin: '.a-tab-pinned', tab: 'bag-tab', tag: 'div', panel: '.bag-slot.is-anchored > .bag-panel', box: 'panel', model: 'atab', quick: true, homeAfterFirst: true, wholeTabs: true },
    { kind: 'inventory', page: /BackpackUI\.html/, host: '.bag-panel .panel' }
  ];
  // The bag screen's arrows scroll its storage tabs a set distance and its wheel does nothing. There a wheel notch moves
  // the tabs one tab, and an arrow pages to the first tab not wholly shown.
  var WHEEL_NOTCH = 50;
  // How long a smooth scroll to a tab runs; until then the next step counts from where it is going.
  var TAB_SCROLL_MS = 600;
  // The bag screen measures its tab row only when its tabs change, with the same slack.
  var ROW_SLACK = 2;

  // One segmented bar at every station with a Home tab (the bag screen, workbench, stove, shredder, trade and the rest):
  // small tabs split by hairlines, the chosen one filled gold, so more storages fit. Their bars share one shape, a
  // pinned group, the scroll buttons and a scrolling group, under these class names.
  var SEG_PIN = ['.a-tab-pinned', '.left-tab-pinned', '.bag-tab-pinned', '.bag-tab-pinned-slot'];
  var SEG_ROW = ['.left-tabs-scroll', '.bag-tabs-scroll'];
  var SEG_TAB = ['.left-tab', '.bag-tab'];

  function segAll(parts, tail) {
    return parts.map(function (part) { return '.slmh-seg ' + part + (tail || ''); }).join(',');
  }

  var SEG_CSS = [
    '.slmh-seg{gap:0!important;align-items:stretch;background:rgba(10,10,12,.72);border:1px solid rgba(255,255,255,.14);border-radius:6px}',
    segAll(SEG_PIN.concat(SEG_ROW)) + '{gap:0!important;margin:0!important}',
    segAll(SEG_PIN, '::after') + '{display:none!important}',
    '.slmh-pinbox{display:flex;flex:none}',
    segAll(SEG_TAB) + '{flex:0 0 auto;margin:0;padding:4px 11px 5px;font-size:13px;font-weight:600;letter-spacing:.3px;background-color:transparent;background-image:none;border:0;border-right:1px solid rgba(255,255,255,.1);border-radius:0;box-shadow:none;text-shadow:none;color:rgba(255,255,255,.55)}',
    segAll(SEG_TAB, ':hover') + '{color:#fff;background-color:rgba(255,255,255,.06);border-color:rgba(255,255,255,.1)}',
    segAll(SEG_TAB, '.active') + '{color:#1a1408;background-color:#FFC83A;background-image:none;border-color:rgba(255,255,255,.1);box-shadow:none;text-shadow:none;font-weight:700}',
    segAll(SEG_TAB, '.locked') + '{color:rgba(255,255,255,.28);background-color:transparent}',
    '.slmh-seg .slmh-tab{padding-left:28px;color:#FFC83A;background-image:url("' + homeIcon('#FFC83A') + '");background-repeat:no-repeat;background-position:10px 50%;background-size:13px}',
    '.slmh-seg .slmh-tab.active{color:#1a1408;background-image:url("' + homeIcon('#1a1408') + '");background-repeat:no-repeat;background-position:10px 50%;background-size:13px}',
    '.slmh-seg .tab-scroll-btn{width:22px;margin:0;border:0;border-right:1px solid rgba(255,255,255,.1);border-radius:0;background:#111113;color:rgba(255,255,255,.75);font-size:15px}',
    '.slmh-seg .tab-scroll-btn:hover:not(:disabled){color:#fff;background:#1c1c1f;border-color:rgba(255,255,255,.1)}'
  ].join('');

  // The bar the segmented look goes on: the whole row, where the page's tab list is only its scrolling part.
  function segBar(tabs) {
    return tabs.closest('.left-tabs,.bag-tabs') || tabs;
  }

  function homeIcon(colour) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="' + colour +
      '" stroke-width="2.6" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/></svg>');
  }
  var STATION_ASK_MS = 3000;
  var STATION_AFTER_CLICK_MS = [400, 1200];
  var TAB_WAIT_MS = 2000;
  // An Open closes the bag screen and opens it again with the storage beside it, which drops the window; it is put
  // back once the screen is up again, for this long at most.
  var REOPEN_MS = 3000;
  var TAB_POLL_MS = 80;
  var PANE_TAB_GAP = 8;
  var POP_WIDTH = 320;
  var POP_GAP = 24;
  var POP_EDGE = 16;
  var POP_MIN_HEIGHT = 360;
  var SEARCH_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fcfcfc" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
  var HOME_CSS = [
    '.slmh-host{position:relative}',
    // While the list is shown the bag panel keeps its own content and size, only hidden, so nothing reflows.
    // The header beside a storage or the basket holds the tab bar, so it stays as it was.
    '.slmh-on>:not(.panel-title):not(.col-t):not(.bag-tabs):not(.left-tabs):not(.header-slot):not(.slmh-pane){visibility:hidden}',
    // With only the bag the game hides its tab bar, so the bag gets a tab of its own beside ours.
    '.slmh-forced .bag-tabs{display:flex!important}',
    '.slmh-forced #bagPanelTitle{display:none!important}',
    // The box the list fills keeps its background and frame; only what is in it is hidden. The bag screen draws its tab
    // bar at the top of that box, so the bar stays.
    '.slmh-on>.slmh-box{visibility:visible!important}',
    '.slmh-on>.slmh-box>:not(.bag-tabs){visibility:hidden}',
    '.slmh-tag.wish{color:#FFC83A}',
    '.slmh-tag.wish::before{background:#FFC83A;box-shadow:0 0 6px rgba(255,200,58,.6)}',
    '.slmh-pane{position:absolute;z-index:5;display:flex;flex-direction:column;min-height:0;font-family:"Microsoft YaHei","PingFang SC",sans-serif}',
    '.slmh-pop{position:fixed;z-index:50;box-sizing:border-box;display:flex;flex-direction:column;padding:14px 16px 12px;border-radius:4px;background:radial-gradient(ellipse at 15% 0%,rgba(150,100,40,.28),transparent 55%),linear-gradient(180deg,#3a3129 0%,#2b241d 55%,#241e18 100%);border:1px solid rgba(220,188,120,.28);box-shadow:0 12px 40px rgba(0,0,0,.6);font-family:"Microsoft YaHei","PingFang SC",sans-serif}',
    '.slmh-pop::before{content:"";position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent 10%,#FFC83A 50%,transparent 90%);opacity:.6}',
    '.slmh-head{display:flex;align-items:center;margin-bottom:10px}',
    '.slmh-title{display:flex;align-items:center;font-size:15px;font-weight:700;color:#fff;letter-spacing:3px;text-transform:uppercase}',
    '.slmh-title::before{content:"";width:3px;height:15px;margin-right:9px;background:#FFC83A;box-shadow:0 0 8px rgba(255,200,58,.35)}',
    '.slmh-sub{margin-left:10px;font-size:12px;color:#a89a82}',
    '.slmh-x{margin-left:auto;width:26px;height:26px;padding:0;border-radius:4px;border:1px solid rgba(220,188,120,.2);background:none;color:#a89a82;font-size:16px;line-height:1;cursor:pointer;font-family:inherit}',
    '.slmh-x:hover{border-color:#FFC83A;color:#FFC83A}',
    '.slmh-search{position:relative}',
    '.slmh-search input{width:100%;box-sizing:border-box;height:32px;padding:0 10px 0 30px;background:rgba(20,14,8,.6);border:1px solid rgba(220,188,120,.2);border-radius:4px;color:#f0e8d8;font-size:13px;outline:none;font-family:inherit}',
    '.slmh-search input::placeholder{color:#7a6e5a}',
    '.slmh-search input:focus{border-color:rgba(255,200,58,.7)}',
    '.slmh-search svg{position:absolute;left:9px;top:50%;transform:translateY(-50%);opacity:.6}',
    '.slmh-scope{display:flex;margin-top:8px;border:1px solid rgba(220,188,120,.2);border-radius:4px;overflow:hidden;background:rgba(20,14,8,.5)}',
    '.slmh-scope button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;padding:5px 8px;font-size:12.5px;border:none;background:none;color:#cbbfa8;cursor:pointer;font-family:inherit}',
    '.slmh-scope button+button{border-left:1px solid rgba(220,188,120,.2)}',
    '.slmh-scope button:hover{color:#fff}',
    '.slmh-scope button.on{color:#FFC83A;background:rgba(255,200,58,.13)}',
    '.slmh-scope b{min-width:16px;padding:0 5px;border-radius:7px;font-size:11px;font-weight:700;background:rgba(255,240,210,.1);color:#cbbfa8}',
    '.slmh-scope button.on b{background:#FFC83A;color:#2a1f10}',
    '.slmh-list{flex:1;min-height:0;overflow-y:auto;margin-top:8px;padding-right:4px}',
    '.slmh-list::-webkit-scrollbar{width:5px}',
    '.slmh-list::-webkit-scrollbar-thumb{background:rgba(255,200,58,.3);border-radius:3px}',
    '.slmh-store{display:flex;align-items:center;gap:7px;padding:9px 2px 4px;cursor:pointer;font-size:11.5px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#cbbfa8;user-select:none;border-bottom:1px solid rgba(220,188,120,.11)}',
    '.slmh-list>div:first-child>.slmh-store{padding-top:2px}',
    '.slmh-store:hover{color:#fff}',
    '.slmh-store.on{color:#FFC83A}',
    '.slmh-car{width:9px;font-size:8px;color:#FFC83A}',
    '.slmh-store .cnt{font-weight:400;letter-spacing:0;text-transform:none;color:#7a6e5a}',
    '.slmh-open{margin-left:auto;padding:1px 9px;font-size:11px;font-weight:700;letter-spacing:0;text-transform:none;border-radius:3px;border:1px solid rgba(255,200,58,.55);background:rgba(255,200,58,.1);color:#FFC83A;cursor:pointer;font-family:inherit}',
    '.slmh-open:hover{background:rgba(255,200,58,.22)}',
    '.slmh-open.on{background:#FFC83A;color:#2a1f10}',
    '.slmh-row{display:flex;align-items:center;gap:9px;margin-top:4px;padding:3px 8px 3px 4px;cursor:pointer;border-radius:4px;background:rgba(70,58,44,.55);border:1px solid rgba(220,188,120,.11);font-size:12.5px;color:#f0e8d8}',
    '.slmh-row:hover{background:rgba(84,70,52,.7);border-color:rgba(255,200,58,.35)}',
    '.slmh-ic{width:32px;height:32px;flex:none;background:rgba(10,8,6,.55);border:1px solid rgba(0,0,0,.5);border-radius:4px;display:flex;align-items:center;justify-content:center;color:#a89a82;font-size:13px}',
    '.slmh-ic img{max-width:28px;max-height:28px}',
    '.slmh-row .n{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slmh-row .x{color:#FFC83A;font-weight:700;font-size:12px;flex:none}',
    '.slmh-tag{margin-left:auto;flex:none;display:flex;align-items:center;gap:5px;font-size:11px;color:#a89a82}',
    '.slmh-tag::before{content:"";width:6px;height:6px;border-radius:50%;background:#7a6e5a}',
    '.slmh-tag.st{color:#8cc56a}',
    '.slmh-tag.st::before{background:#8cc56a;box-shadow:0 0 6px rgba(140,197,106,.6)}',
    '.slmh-empty{padding:16px 6px;color:#a89a82;font-size:12.5px;text-align:center}',
    '.slmh-hint{display:flex;align-items:center;gap:7px;margin-top:8px;font-size:12px;color:#a89a82}',
    '.slmh-hint::before{content:"";flex:none;width:5px;height:5px;border-radius:50%;background:#FFC83A;opacity:.7}'
  ].join('');

  // isShown: the station's home tab is chosen, or the inventory's window is open.
  // switchingUntil: a Home click is switching the game's tab until then, so that switch does not close the list.
  var home = { data: null, isOff: false, isAway: false, station: null, frame: null, doc: null, ui: null, tab: null, back: null, panel: null, tabsEl: null, barHeight: -1, observer: null, askedAt: 0, shownJson: '', shownTabs: '', query: '', isAllScope: false, folds: {}, openId: null, isShown: false, underTab: -1, switchingUntil: 0, reopen: null };

  function station(data) {
    if (data === null) {
      home.isOff = true;
      dropHome();

      return;
    }

    if (!data || !home.station || data.kind !== home.station.kind) return;

    // A bag column on this page shows the storages itself, so the Home tab stays away.
    if (col && col.doc === home.doc) return;

    // Out exploring the Home tab goes, and the inventory's window takes its place.
    if (!!data.away !== home.isAway) {
      home.isAway = !!data.away;
      removeHomeTab();
    }

    // The tabs decide which storages get an Open button, so a change of tabs redraws too.
    var owners = tabOwners().join(',');
    var json = JSON.stringify(data) + '|' + owners;

    home.data = data;
    home.shownTabs = owners;

    if (!isInventory()) addHomeTab();

    // Redrawn only when something changed, so a click is never lost to a list rebuilt under the pointer.
    if (home.ui && json === home.shownJson) return;

    home.shownJson = json;
    renderHome();
  }

  // found: this poll's findStation, looked up once for the cage slots and the stations.
  function patchStations(found) {
    if (home.isOff) return;

    if (!found) {
      dropHome();

      return;
    }

    // The bag screen stays one page while it moves between the bag alone, a storage and the basket.
    if (found.doc !== home.doc || found.station !== home.station) {
      dropHome();
      home.station = found.station;
      home.frame = found.frame;
      home.doc = found.doc;
      home.askedAt = 0;
    }

    if (col && col.doc === found.doc) {
      hideHome();
      removeHomeTab();

      return;
    }

    if (isInventory()) keepPop();
    else keepHomeTab();

    if (home.reopen && isInventory()) resumePop();

    // One ask learns whether the list is turned off; after that the list is kept fresh only while it shows.
    if (home.askedAt === 0 || (home.isShown && Date.now() - home.askedAt >= STATION_ASK_MS)) askStation();
  }

  // Out exploring, a storage beside the bag gets the inventory's window, as before there were storage tabs.
  function isInventory() {
    return !!home.station && (home.station.kind === 'inventory' || home.isAway);
  }

  function withTabs(own, shared) {
    var merged = {};

    Object.keys(shared).forEach(function (key) { merged[key] = shared[key]; });
    Object.keys(own).forEach(function (key) { merged[key] = own[key]; });

    return merged;
  }

  // Live, so the poll reads the page's frames without a fresh list each time.
  var allFrames = document.getElementsByTagName('iframe');

  // The game names a page's frame after the page (Root.html), and these pages' files have another name. A mod that loads
  // its own copy of a page can rename the file, as AetherStorage does, but the frame keeps its name, so it goes first.
  var FILE_BY_FRAME = { Backpack: 'BackpackUI.html', Trade: 'TradeUI.html' };

  function addressOf(frame) {
    var src = frame.src || '';

    return (src && FILE_BY_FRAME[frame.id]) || src;
  }

  // The station pages a frame address can be, worked out once per address instead of every poll.
  var stationPagesBySrc = {};

  function stationPagesFor(src) {
    var known = stationPagesBySrc[src];

    if (known) return known;

    known = STATION_PAGES.filter(function (station) { return station.page.test(src); });
    stationPagesBySrc[src] = known;

    return known;
  }

  function findStation() {
    var frames = allFrames;

    for (var i = 0; i < frames.length; i++) {
      var pages = stationPagesFor(addressOf(frames[i]));

      for (var s = 0; s < pages.length; s++) {

        var doc = null;

        try {
          doc = frames[i].contentDocument;
        } catch (e) {}

        if (doc && doc.querySelector(pages[s].host)) return { station: pages[s], frame: frames[i], doc: doc };
      }
    }

    return null;
  }

  // The trailing 1 tells the plugin this page still holds the list it last sent for these tabs, so an unchanged list
  // is not sent again.
  function askStation() {
    if (col && col.doc === home.doc) {
      colAsk(col);

      return;
    }

    var hasList = !!home.data && home.shownTabs === tabOwners().join(',');

    home.askedAt = Date.now();
    send('station|' + home.station.kind + (hasList ? '|1' : ''));
  }

  // A run of clicks asks once soon after the first and once after the last, not twice for every click.
  var stationAskSoon = { first: 0, last: 0 };

  function askStationSoon() {
    if (!stationAskSoon.first) {
      stationAskSoon.first = setTimeout(function () {
        stationAskSoon.first = 0;
        if (home.station) askStation();
      }, STATION_AFTER_CLICK_MS[0]);
    }

    clearTimeout(stationAskSoon.last);
    stationAskSoon.last = setTimeout(function () {
      stationAskSoon.last = 0;
      if (home.station) askStation();
    }, STATION_AFTER_CLICK_MS[1]);
  }

  function dropHome() {
    var wasPopOpen = isPopOpen();

    removeHomeUi();
    removeHomeTab();
    home.station = null;
    home.frame = null;
    home.doc = null;
    home.data = null;
    home.shownJson = '';
    home.shownTabs = '';
    home.openId = null;
    home.isShown = false;
    home.isAway = false;

    if (wasPopOpen) holdKeys();
  }

  function removeHomeUi() {
    if (!home.ui) return;
    if (home.ui.root.parentNode) home.ui.root.parentNode.removeChild(home.ui.root);
    if (home.ui.isTyping) send('focus|0');

    home.ui = null;
  }

  function make(doc, tag, className, text) {
    var node = doc.createElement(tag);

    if (className) node.className = className;
    if (text != null) node.textContent = text;

    return node;
  }

  // Reached only from a station page the check found, which starts once the Toolkit's script has loaded.
  function addHomeStyle(doc) {
    etk.addStyle(doc, 'slmh-style', HOME_CSS);
  }

  // The search, the scope buttons at a station, the list and the hint, added to box; returns the ui handles.
  function buildHomeBody(doc, root, box, sub) {
    var search = make(doc, 'div', 'slmh-search');
    var input = make(doc, 'input');
    var scope = make(doc, 'div', 'slmh-scope');
    var list = make(doc, 'div', 'slmh-list');
    var hint = make(doc, 'div', 'slmh-hint', say(isInventory() ? 'hintInv' : home.station.kind === 'basket' ? 'hintBasket' : home.station.kind === 'storage' ? 'hintStorage' : 'hintStation'));

    addHomeStyle(doc);
    // The inventory page passes clicks through to the game unless the element under the pointer is marked interactive.
    root.setAttribute('data-interactive', '1');
    search.innerHTML = SEARCH_ICON;
    input.placeholder = say('homeSearch');
    input.value = home.query;
    search.appendChild(input);
    box.appendChild(search);

    if (!isInventory()) {
      scope.appendChild(tipFor(scopeButton(doc, say(home.station.scope), false), say('scopeUsableTip')));
      scope.appendChild(tipFor(scopeButton(doc, say('scopeAll'), true), say('scopeAllTip')));
      box.appendChild(scope);
    }

    box.appendChild(list);
    box.appendChild(hint);
    home.ui = { root: root, sub: sub, input: input, scope: scope, list: list, isTyping: false };
    watchHomeSearch(input);
    list.addEventListener('click', onHomeClick);
    watchTips(doc, root);
  }

  // One half of the two-part switch: the words, then how many rows that half shows.
  function scopeButton(doc, text, isAll) {
    var node = make(doc, 'button', isAll === home.isAllScope ? 'on' : '');

    node.appendChild(make(doc, 'span', '', text));
    node.appendChild(make(doc, 'b'));

    node.addEventListener('click', function () {
      home.isAllScope = isAll;
      home.folds = {};
      renderHome();
    });

    return node;
  }

  // The game sends keys to the page only while the plugin holds them, and its own hotkeys must not see the typing.
  function watchHomeSearch(input) {
    input.addEventListener('focus', function () {
      if (home.ui) home.ui.isTyping = true;
      send('focus|1');
    });
    input.addEventListener('blur', function () {
      if (home.ui) home.ui.isTyping = false;
      send('focus|0');
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') input.blur();
      e.stopPropagation();
    });
    input.addEventListener('input', function () {
      home.query = input.value;
      home.folds = {};
      renderHome();
    });
  }

  // ---- The station's home tab ----

  // The game redraws its tabs whenever the bag or a storage changes, so the tab is put back on every redraw.
  function keepHomeTab() {
    if (!home.data) return;

    addHomeTab();

    if (!home.isShown) return;
    if (!home.ui || !home.ui.root.isConnected) mountPane();

    placePane();
  }

  function addHomeTab() {
    var doc = home.doc;
    var st = home.station;
    var tabs = doc && doc.querySelector(st.tabs);
    var panel = tabs && tabs.closest(st.panel);

    if (panel && st.pinFirst) pinFirstTab(doc, tabs);

    var pinned = tabs && (st.pin ? tabs.querySelector(st.pin) : tabs);

    // The drone trade draws no tab bar for the bag alone, so it has no home tab then.
    if (!pinned || !panel) {
      dropHomeTab();

      return;
    }

    if (panel !== home.panel || tabs !== home.tabsEl) adoptPanel(doc, tabs, panel);

    var hasGameTab = !!pinned.querySelector(gameTabSelector());

    // A page that redraws the panel may drop the classes, so they are put back on every pass.
    panel.classList.add('slmh-host');
    panel.classList.toggle('slmh-on', home.isShown);
    panel.classList.toggle('slmh-forced', !hasGameTab);

    etk.addStyle(doc, 'slmh-segstyle', SEG_CSS);
    setClass(segBar(tabs), 'slmh-seg', true);

    if (home.station.wholeTabs) pageByWholeTabs(tabs);

    var box = boxOf(panel);

    if (box && !box.classList.contains('slmh-box')) box.classList.add('slmh-box');

    if (hasGameTab && home.back.parentNode) home.back.parentNode.removeChild(home.back);
    if (!hasGameTab) showBackTab(doc, pinned);
    placeHomeTab(pinned);
    if (isSwitchedByKey()) leaveForSwitchedTab();

    markActiveTab();
    recheckPageArrows(tabs);
    refitPage(tabs);
  }

  // The bag's tab goes in a box at the front of the bar, the way the shredder draws it, so it stays put with Home while
  // the storage tabs scroll. The page draws all its tabs again on every change, the bag's included, and the one moved
  // before is then thrown away.
  function pinFirstTab(doc, tabs) {
    var row = tabs.querySelector(SEG_ROW.join(','));
    var drawn = row ? row.querySelectorAll(gameTabSelector()) : [];
    var box = tabs.querySelector('.slmh-pinbox');

    if (!drawn.length) return;

    if (!box) {
      box = doc.createElement('div');
      box.className = 'left-tab-pinned slmh-pinbox';
      tabs.insertBefore(box, tabs.firstElementChild);
    }

    var held = box.querySelectorAll(gameTabSelector());

    if (held.length && drawn.length < cartTabs().length) return;

    Array.prototype.forEach.call(held, function (tab) { box.removeChild(tab); });
    box.insertBefore(drawn[0], box.firstElementChild);
    revealNewChosenTab(doc, box, row, drawn);
  }

  // The page brings a newly chosen tab into view while the bag's tab is still in the row, so once that tab has moved out
  // the chosen one can end up partly hidden. It is brought into view again, only when the choice changed, as the page does.
  function revealNewChosenTab(doc, box, row, drawn) {
    var state = doc.defaultView.State;
    var chosen = state ? state.activeTab : -1;
    var tab = drawn[chosen];

    if (box.slmhChosen === chosen) return;

    box.slmhChosen = chosen;

    if (!tab || tab.parentNode !== row) return;

    var left = tab.offsetLeft;
    var right = left + tab.offsetWidth;

    if (left < row.scrollLeft) row.scrollTo({ left: left, behavior: 'instant' });
    else if (right > row.scrollLeft + row.clientWidth) row.scrollTo({ left: right - row.clientWidth, behavior: 'instant' });
  }

  // Puts the bag's tab back at the front of the row, unless the page has drawn the row again since, and takes the box away.
  function unpinFirstTab(tabs) {
    var box = tabs.querySelector('.slmh-pinbox');
    var row = tabs.querySelector(SEG_ROW.join(','));

    if (!box) return;

    var held = box.children[0];
    var drawn = row ? row.querySelectorAll('.left-tab').length : 0;

    if (row && held && drawn < cartTabs().length) row.insertBefore(held, row.firstElementChild);

    box.parentNode.removeChild(box);
  }

  // The Home tab and the flat look take room from the page's scrolling tab row after the page has checked whether the row
  // needs its arrow buttons, and give the room back when they go. Each page checks again when the row scrolls, so a scroll
  // event is sent: a row that now runs past the panel's edge gets its arrows, and one that fits again loses them.
  function recheckPageArrows(tabs) {
    var row = segBar(tabs).querySelector(SEG_ROW.join(','));
    // A page that has already closed has no window left, and nothing to fix.
    var win = row && row.ownerDocument.defaultView;

    if (!win) return;

    row.dispatchEvent(new win.Event('scroll'));
    recheckBagScreenArrows(row);
  }

  // The bag screen ignores the scroll event. It measures its row only when its tabs change, and shows its arrows from
  // that, so the row is measured here the same way.
  function recheckBagScreenArrows(row) {
    var setup = vueSetupIn(row.ownerDocument);
    var isScrollable = row.scrollWidth > row.clientWidth + ROW_SLACK;

    if (!setup || typeof setup.aTabScrollable !== 'boolean' || setup.aTabScrollable === isScrollable) return;

    setup.aTabScrollable = isScrollable;
  }

  // The Home tab and the flat look can make the tab bar taller after the page has zoomed itself to fit the window. The
  // page then runs past the bottom of the window and scrolls (the drone trade with a big bag and Pack Rat's scroll bars
  // off). Each page zooms to fit again on a resize event, so one is sent whenever the bar's height changes.
  function refitPage(tabs) {
    var bar = segBar(tabs);
    var height = bar.offsetHeight;

    if (height === home.barHeight) return;

    home.barHeight = height;
    sendResize(bar.ownerDocument);
  }

  function sendResize(doc) {
    // A page that has already closed has no window left, and nothing to fit.
    var win = doc && doc.defaultView;

    if (win) win.dispatchEvent(new win.Event('resize'));
  }

  // After the pinned tabs, or right after the bag's own tab where the storage tabs follow in the same bar.
  function placeHomeTab(pinned) {
    var first = home.station.homeAfterFirst ? pinned.querySelector(gameTabSelector()) : null;

    if (!first) {
      if (pinned.lastElementChild !== home.tab) pinned.appendChild(home.tab);

      return;
    }

    if (first.nextElementSibling !== home.tab) pinned.insertBefore(home.tab, first.nextElementSibling);
  }

  // The bag screen's storage tabs scroll in its row with its arrows. Here an arrow pages by whole tabs and the
  // wheel moves one tab, which the bag screen does not do. The bar outlives Home when Home is taken off and put back,
  // and the row inside it is drawn again whenever the storage tabs come and go, so the bar is hooked once and the row
  // is looked up on each use.
  function pageByWholeTabs(tabs) {
    if (tabs.slmhPaging) return;

    tabs.slmhPaging = true;
    // Capture runs before the arrow's own click, which is then stopped so the row does not move twice.
    tabs.addEventListener('click', function (e) {
      var arrow = e.target.closest('.tab-scroll-btn');
      var row = arrow && pagedRow(tabs);

      if (!row) return;

      e.stopPropagation();
      pageTabs(row, arrow.nextElementSibling === row ? -1 : 1);
    }, true);
    tabs.addEventListener('wheel', function (e) {
      var row = pagedRow(tabs);

      if (!row || row.scrollWidth <= row.clientWidth + ROW_SLACK) return;

      e.preventDefault();
      // A notch is one tab; a touchpad's small deltas add up to one.
      row.slmhWheel = (row.slmhWheel || 0) + (e.deltaY || e.deltaX);
      if (Math.abs(row.slmhWheel) < WHEEL_NOTCH) return;
      stepTabs(row, row.slmhWheel > 0 ? 1 : -1);
      row.slmhWheel = 0;
    }, { passive: false });
  }

  // The scrolling row of the bar Home is in now; none once Home has left it.
  function pagedRow(tabs) {
    return home.tabsEl === tabs ? tabs.querySelector('.bag-tabs-scroll') : null;
  }

  // Each stop lines one tab's left edge up with the row's start, so no tab is cut at the start; only the end of the row
  // is cut. Offsets between siblings ignore the page's scaling.
  function rowTabs(row) {
    return Array.prototype.filter.call(row.children, function (tab) { return tab.matches(gameTabSelector()); });
  }

  function tabStops(list) {
    return list.map(function (tab) { return tab.offsetLeft - list[0].offsetLeft; });
  }

  // Where the row is, or where it is still sliding to after a step.
  function tabScrollAt(row) {
    return Date.now() < (row.slmhUntil || 0) ? row.slmhTarget : row.scrollLeft;
  }

  // The farthest the row scrolls shows the last tab whole, so it counts as a stop too.
  function scrollTabsTo(row, x) {
    var end = Math.max(0, row.scrollWidth - row.clientWidth);

    row.slmhTarget = Math.max(0, Math.min(end, x));
    row.slmhUntil = Date.now() + TAB_SCROLL_MS;
    row.scrollLeft = row.slmhTarget;
  }

  function stepTabs(row, by) {
    var list = rowTabs(row);

    if (!list.length) return;

    var stops = tabStops(list);
    var near = nearestStop(stops, tabScrollAt(row));

    scrollTabsTo(row, stops[Math.max(0, Math.min(stops.length - 1, near + by))]);
  }

  // Forward to the first tab cut off on the right; back as far as keeps the tab now at the start in view. At least
  // one tab either way, so a tab wider than the row is not stuck on.
  function pageTabs(row, way) {
    var list = rowTabs(row);

    if (!list.length) return;

    var stops = tabStops(list);
    var at = tabScrollAt(row);
    var view = row.clientWidth;
    var near = nearestStop(stops, at);
    var to = near + way;
    var i;

    if (way > 0) {
      for (i = near + 1; i < list.length && stops[i] + list[i].offsetWidth <= at + view + 1; i++) to = i + 1;
    } else {
      for (i = near - 1; i >= 0 && stops[near] + list[near].offsetWidth - stops[i] <= view + 1; i--) to = i;
    }

    scrollTabsTo(row, stops[Math.max(0, Math.min(stops.length - 1, to))]);
  }

  function nearestStop(stops, at) {
    var near = 0;

    for (var i = 1; i < stops.length; i++) {
      if (Math.abs(stops[i] - at) < Math.abs(stops[near] - at)) near = i;
    }

    return near;
  }

  // Only a real change is written: the tab bar's observer sees every write and would run again for nothing.
  function setClass(node, className, isOn) {
    if (node.classList.contains(className) !== isOn) node.classList.toggle(className, isOn);
  }

  // A and D switch the game's tab with no click, and the game then marks the new tab active. A game tab marked active
  // while the list shows, other than the one the list was opened over, is that switch.
  function isSwitchedByKey() {
    var now = gameTabIndex('active');

    if (!home.isShown || now < 0 || now === home.underTab) return false;

    // A Home click switched it to put an item in: the list stays, over the new tab.
    if (Date.now() < home.switchingUntil) {
      home.underTab = now;

      return false;
    }

    return true;
  }

  // The tab the list was opened over is not the game's chosen one any more, so it does not get its mark back.
  function leaveForSwitchedTab() {
    Array.prototype.forEach.call(home.panel.querySelectorAll(gameTabSelector()), function (tab) {
      tab.classList.remove('slmh-was');
    });
    hideHome();
  }

  function gameTabIndex(className) {
    var tabs = home.panel.querySelectorAll(gameTabSelector());

    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].classList.contains(className)) return i;
    }

    return -1;
  }

  function dropHomeTab() {
    if (!home.panel) return;

    hideHome();
    removeHomeTab();
  }

  function gameTabSelector() {
    // Crafting Hub's bench tab shares the workbench's tab class but is not one of the game's storages.
    return '.' + home.station.tab + ':not(.slmh-tab):not(.slmh-back):not(.cc-tab)';
  }

  function adoptPanel(doc, tabs, panel) {
    var tabClass = '.' + home.station.tab;

    removeHomeTab();
    addHomeStyle(doc);
    home.panel = panel;
    home.tabsEl = tabs;
    home.tab = makeTab(doc, 'slmh-tab', say('homeTab'));
    home.back = makeTab(doc, 'slmh-back');
    home.tab.addEventListener('click', showHome);
    panel.classList.add('slmh-host');
    // Any other tab leaves the list; the game's click on that tab then does the rest.
    tabs.addEventListener('click', function (e) {
      var tab = e.target.closest(tabClass);

      if (tab && !tab.classList.contains('slmh-tab') && !tab.classList.contains('locked') && !tab.disabled) hideHome();
    }, true);
    // A burst of the game's changes is answered by one pass on the next frame, and the changes that pass makes itself
    // are dropped afterwards, so it does not wake itself again.
    var isPassDue = false;
    var observer = new doc.defaultView.MutationObserver(function (records) {
      if (isPassDue || !records.some(isGameMutation)) return;

      isPassDue = true;
      doc.defaultView.requestAnimationFrame(function () {
        isPassDue = false;

        if (home.observer !== observer) return;

        try {
          addHomeTab();
        } catch (e) {}

        if (home.observer) home.observer.takeRecords();
      });
    });
    home.observer = observer;
    // Classes too: the drone trade's Vue rewrites a tab's class when the chosen tab changes, without a redraw.
    home.observer.observe(tabs, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

    // The same function every time, so a page adopted again does not add a second listener. Capture on the document
    // runs before the trade page's own mouseup listener on its window.
    if (home.station.model === 'trade') doc.addEventListener('mouseup', takeBackOnHomeDrop, true);
  }

  // Our own tabs changing, or only being put in, is no news; anything else, a removal of ours included, is.
  function isGameMutation(record) {
    if (isHomeTabNode(record.target)) return false;
    if (record.type !== 'childList' || record.removedNodes.length || !record.addedNodes.length) return true;

    for (var i = 0; i < record.addedNodes.length; i++) {
      if (!isHomeTabNode(record.addedNodes[i])) return true;
    }

    return false;
  }

  function isHomeTabNode(node) {
    return !!node && (node === home.tab || node === home.back);
  }

  // A drag off the drone let go over the Home list takes that offer back, as a right click on the drone does, and
  // Stacking turns a Shift or Ctrl held then into taking back part of it.
  function takeBackOnHomeDrop(e) {
    var drag = home.isShown && home.ui ? tradeDrag() : null;
    var core;

    if (e.button !== 0 || !drag || !drag.dragging || !drag.moved || drag.fromGrid !== 'drone' || !drag.item) return;
    if (!isOverHomePane(e)) return;

    core = pageCore();

    if (!core) return;

    leaveDragOffGrids();
    core.UnitySendEvent('CLICK_ITEM', { itemKey: String(drag.item.id), fromGrid: 'drone', rightClick: true });
    askStationSoon();
  }

  // The trade page keeps its drag in Vue setup state.
  function tradeDrag() {
    var setup = vueSetup();

    return setup ? setup.dragState : null;
  }

  // The Vue pages keep their state in the mounted app's setup state, reached through its container.
  function vueSetup() {
    return vueSetupIn(home.doc);
  }

  function vueSetupIn(doc) {
    var app = doc && doc.querySelector('#app');
    var instance = app && app._vnode && app._vnode.component;

    return instance && instance.setupState ? instance.setupState : null;
  }

  function isOverHomePane(e) {
    var rect = home.ui.root.getBoundingClientRect();

    return e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
  }

  // The bag grid is only hidden under the list, so the trade page would drop the item on it. A last move far off
  // every grid leaves the drop nowhere, and the page puts the item back where it was and ends the drag itself.
  function leaveDragOffGrids() {
    var win = home.doc.defaultView;

    win.dispatchEvent(new win.MouseEvent('mousemove', { clientX: -100000, clientY: -100000 }));
  }

  function makeTab(doc, marker, text) {
    var node = make(doc, home.station.tag, home.station.tab + ' ' + marker, text);

    if (home.station.tag === 'button') node.type = 'button';

    return node;
  }

  // Named after the panel's own title, which is the bag's name; set only on a change, as setting it is itself a redraw.
  function showBackTab(doc, pinned) {
    var title = doc.getElementById('bagTitleText') || doc.getElementById('bagPanelTitle');
    var name = (title && title.textContent.trim()) || say('homeBag');

    if (home.back.textContent !== name) home.back.textContent = name;
    if (pinned.firstElementChild !== home.back) pinned.insertBefore(home.back, pinned.firstElementChild);
  }

  // While the list shows, the game's chosen tab is only marked, so the game still knows which bag sits underneath.
  function markActiveTab() {
    var tabs = home.panel.querySelectorAll(gameTabSelector());

    home.tab.classList.toggle('active', home.isShown);
    home.back.classList.toggle('active', !home.isShown);
    Array.prototype.forEach.call(tabs, function (tab) {
      if (home.isShown && tab.classList.contains('active')) {
        tab.classList.remove('active');
        tab.classList.add('slmh-was');
      } else if (!home.isShown && tab.classList.contains('slmh-was')) {
        tab.classList.remove('slmh-was');
        tab.classList.add('active');
      }
    });
  }

  // isRowHidden: the page's own tab row is out of sight, so nothing needs its arrows or its size checked. Those checks
  // measure the whole page.
  function removeHomeTab(isRowHidden) {
    if (home.observer) home.observer.disconnect();
    if (home.tab && home.tab.parentNode) home.tab.parentNode.removeChild(home.tab);
    if (home.back && home.back.parentNode) home.back.parentNode.removeChild(home.back);
    if (home.tabsEl) {
      unpinFirstTab(home.tabsEl);
      segBar(home.tabsEl).classList.remove('slmh-seg');

      if (!isRowHidden) {
        recheckPageArrows(home.tabsEl);
        sendResize(home.tabsEl.ownerDocument);
      }
    }

    if (home.panel) {
      home.panel.classList.remove('slmh-host', 'slmh-on', 'slmh-forced');
      Array.prototype.forEach.call(home.panel.querySelectorAll('.slmh-box'), function (box) { box.classList.remove('slmh-box'); });
      Array.prototype.forEach.call(home.panel.querySelectorAll('.slmh-was'), function (tab) {
        tab.classList.remove('slmh-was');
        tab.classList.add('active');
      });
    }

    home.observer = null;
    home.tab = null;
    home.back = null;
    home.panel = null;
    home.tabsEl = null;
    home.barHeight = -1;
  }

  function showHome() {
    if (home.isShown || !home.panel) return;

    home.isShown = true;
    mountPane();
    placePane();
    markActiveTab();
    home.underTab = gameTabIndex('slmh-was');
    askStation();
  }

  function hideHome() {
    if (!home.isShown) return;

    home.isShown = false;
    removeHomeUi();

    if (!home.panel) return;

    home.panel.classList.remove('slmh-on');
    markActiveTab();
  }

  function mountPane() {
    var doc = home.doc;
    var root = make(doc, 'div', 'slmh-pane');

    removeHomeUi();
    buildHomeBody(doc, root, root, make(doc, 'span'));
    home.panel.appendChild(root);
    home.panel.classList.add('slmh-on');
    // Never shrunk, as it stays inside the bag panel at any size: a bigger size shows bigger rows in the same box.
    // Placed again for each new size.
    uiSize(root, { fit: false, onZoom: function () { if (home.ui && home.ui.root === root) placePane(); } });
    renderHome();
  }

  // The pane covers the panel below its tab bar, inside the panel's padding, or fills the inside of the station's own
  // box. Those are the panel's own pixels, and the pane's zoom scales its offsets, so they are written over its zoom to
  // keep the same box at any size.
  function placePane() {
    var root = home.ui.root;
    var tabs = home.tabsEl;
    var view = home.doc.defaultView;
    var style = view.getComputedStyle(home.panel);
    var box = boxOf(home.panel);
    var zoom = uiZoom(root);
    var inset = function (px) { return Math.round((parseFloat(px) || 0) / zoom) + 'px'; };
    var belowTabs = offsetTopIn(tabs, home.panel) + tabs.offsetHeight + PANE_TAB_GAP;
    var place = box ? boxInside(box, view.getComputedStyle(box)) : {
      top: belowTabs,
      left: style.paddingLeft,
      right: style.paddingRight,
      bottom: style.paddingBottom
    };

    // The bag screen's tab bar sits at the top of its box, so the list starts below it.
    if (box && box.contains(tabs)) place.top = belowTabs;

    Object.keys(place).forEach(function (side) {
      var at = inset(place[side]);

      if (root.style[side] !== at) root.style[side] = at;
    });
  }

  // The station's own box among the bag panel's children, or null when the station has none.
  function boxOf(panel) {
    var name = home.station && home.station.box;

    if (!name || !panel) return null;

    for (var i = 0; i < panel.children.length; i++) {
      if (panel.children[i].classList.contains(name)) return panel.children[i];
    }

    return null;
  }

  // The inside of the box (within its border and padding), as distances from the bag panel's edges.
  function boxInside(box, style) {
    var px = function (value) { return parseFloat(value) || 0; };
    var top = offsetTopIn(box, home.panel);
    var left = offsetLeftIn(box, home.panel);

    return {
      top: top + px(style.borderTopWidth) + px(style.paddingTop),
      left: left + px(style.borderLeftWidth) + px(style.paddingLeft),
      right: home.panel.clientWidth - left - box.offsetWidth + px(style.borderRightWidth) + px(style.paddingRight),
      bottom: home.panel.clientHeight - top - box.offsetHeight + px(style.borderBottomWidth) + px(style.paddingBottom)
    };
  }

  function offsetLeftIn(node, panel) {
    var left = 0;

    for (var at = node; at && at !== panel; at = at.offsetParent) left += at.offsetLeft;

    return left;
  }

  // How far below the panel's top a node sits; the basket screen's tab bar sits inside a positioned header.
  function offsetTopIn(node, panel) {
    var top = 0;

    for (var at = node; at && at !== panel; at = at.offsetParent) top += at.offsetTop;

    return top;
  }

  // ---- The inventory's window ----

  function isPopOpen() {
    return home.isShown && isInventory();
  }

  // The game sends the page no keys, so the plugin holds the game's hotkeys back while the window is open, and
  // closes it on Esc itself.
  function holdKeys() {
    send('menu|' + (isPopOpen() ? '1' : '0'));
  }

  function openPop() {
    if (!isInventory() || home.isShown) return;

    home.isShown = true;
    holdKeys();
    mountPop();
    askStation();
    home.ui.input.focus();
  }

  function closePop() {
    if (!isPopOpen()) return;

    home.isShown = false;
    removeHomeUi();
    holdKeys();
  }

  // The user closing the window also stops an Open from putting it back.
  function shutPop() {
    home.reopen = null;
    closePop();
  }

  // Kept up through the window's whole wait, as the screen may still be on its way down when it is first seen.
  function resumePop() {
    var reopen = home.reopen;

    if (Date.now() > reopen.until) {
      home.reopen = null;

      return;
    }

    if (!home.doc.querySelector('.bag-slot .toolbar') || !backpackTabWantsButton(home.doc)) return;
    if (!home.isShown) openPop();

    if (home.openId !== reopen.id) {
      home.openId = reopen.id;
      renderHome();
    }
  }

  // Shown on the bag side's item tab only, where the Mods menu that opens it shows.
  function keepPop() {
    if (!home.isShown) return;

    if (!home.doc.querySelector('.bag-slot .toolbar') || !backpackTabWantsButton(home.doc)) {
      closePop();

      return;
    }

    if (!home.ui || !home.ui.root.isConnected) mountPop();

    placePop();
  }

  function mountPop() {
    var doc = home.doc;
    var root = make(doc, 'div', 'slmh-pop');
    var head = make(doc, 'div', 'slmh-head');
    var sub = make(doc, 'span', 'slmh-sub');
    var shut = make(doc, 'button', 'slmh-x', TIMES);

    removeHomeUi();
    shut.addEventListener('click', shutPop);
    tipFor(shut, say('homeShutTip'));
    head.appendChild(make(doc, 'span', 'slmh-title', say('homeTitle')));
    head.appendChild(sub);
    head.appendChild(shut);
    root.appendChild(head);
    buildHomeBody(doc, root, root, sub);
    doc.body.appendChild(root);
    // Never shrunk, as placePop keeps it inside the window at any size, and placed again for each new size.
    uiSize(root, { fit: false, onZoom: function () { if (home.ui && home.ui.root === root) placePop(); } });
    placePop();
    renderHome();
  }

  // Beside the inventory's panels, the open storage's included: left if there is room, else right, else at the edge.
  // As tall as the panels, so a bigger UI size shows bigger rows rather than a taller window. The panels' box and the
  // window are in screen pixels; the window's own left, top and height are in its zoomed pixels.
  function placePop() {
    var win = home.doc.defaultView;
    var root = home.ui.root;
    var zoom = uiZoom(root);
    var width = POP_WIDTH * zoom;
    var box = panelsBox(home.doc);
    var height = Math.min(win.innerHeight - 2 * POP_EDGE, Math.max(POP_MIN_HEIGHT * zoom, box.bottom - box.top));
    var top = Math.max(POP_EDGE, Math.min(box.top, win.innerHeight - POP_EDGE - height));
    var left = POP_EDGE;

    if (box.left - POP_GAP - width >= POP_EDGE) left = box.left - POP_GAP - width;
    else if (box.right + POP_GAP + width <= win.innerWidth - POP_EDGE) left = box.right + POP_GAP;

    var place = { left: Math.round(left / zoom) + 'px', top: Math.round(top / zoom) + 'px', width: POP_WIDTH + 'px', height: Math.round(height / zoom) + 'px' };

    Object.keys(place).forEach(function (side) {
      if (root.style[side] !== place[side]) root.style[side] = place[side];
    });
  }

  function panelsBox(doc) {
    var win = doc.defaultView;
    var box = { left: win.innerWidth / 2, right: win.innerWidth / 2, top: POP_EDGE, bottom: win.innerHeight - POP_EDGE };
    var isFirst = true;

    Array.prototype.forEach.call(doc.querySelectorAll('.bag-slot .panel'), function (panel) {
      var rect = panel.getBoundingClientRect();

      if (!rect.width) return;

      box.left = isFirst ? rect.left : Math.min(box.left, rect.left);
      box.right = isFirst ? rect.right : Math.max(box.right, rect.right);
      box.top = isFirst ? rect.top : Math.min(box.top, rect.top);
      box.bottom = isFirst ? rect.bottom : Math.max(box.bottom, rect.bottom);
      isFirst = false;
    });

    return box;
  }

  // ---- The list ----

  function renderHome() {
    if (!home.ui) return;

    var ui = home.ui;
    var doc = ui.root.ownerDocument;
    var scrollTop = ui.list.scrollTop;
    var shown = home.data ? homeStorages() : [];

    ui.sub.textContent = home.data ? say('storages', home.data.storages.length) : '';
    var counts = home.data ? scopeCounts() : [0, 0];
    Array.prototype.forEach.call(ui.scope.children, function (node, index) {
      node.className = (index === 1) === home.isAllScope ? 'on' : '';
      node.lastChild.textContent = String(counts[index]);
    });
    ui.list.innerHTML = '';

    if (!shown.length) ui.list.appendChild(make(doc, 'div', 'slmh-empty', homeEmptyLine()));

    shown.forEach(function (entry) { ui.list.appendChild(storageNode(doc, entry)); });
    ui.list.scrollTop = scrollTop;
  }

  function homeEmptyLine() {
    if (!home.data) return say('homeLoading');
    if (home.query.trim()) return say('homeNoMatch');
    if (isUsableScope()) return say('homeNone');

    return say('homeEmpty');
  }

  // How many rows the search leaves usable here, and in all.
  function scopeCounts() {
    var query = homeQuery();
    var counts = [0, 0];

    home.data.storages.forEach(function (storage) {
      storage.items.forEach(function (item) {
        if (!matchesHome(item, query)) return;

        counts[1]++;

        if (item.ok) counts[0]++;
      });
    });

    return counts;
  }

  function homeQuery() {
    return home.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  }

  function matchesHome(item, query) {
    var name = String(item.name).toLowerCase();

    return query.every(function (word) { return name.indexOf(word) >= 0; });
  }

  function isUsableScope() {
    return !isInventory() && !home.isAllScope;
  }

  // Each storage with the rows the scope and the search leave; one with none left is not shown.
  function homeStorages() {
    var query = homeQuery();
    var isUsableOnly = isUsableScope();
    var tabs = isInventory() ? [] : tabOwners();

    return home.data.storages.map(function (storage) {
      var rows = storage.items.filter(function (item) { return (!isUsableOnly || item.ok) && matchesHome(item, query); });

      return { storage: storage, rows: rows, hasTab: tabs.indexOf(storage.id) >= 0 };
    }).filter(function (entry) {
      return entry.rows.length > 0 || (!query.length && !isUsableOnly && isInventory());
    });
  }

  function isFolded(entry) {
    var choice = home.folds[entry.storage.id];

    if (choice !== undefined) return choice;

    return !(home.query.trim() || isUsableScope());
  }

  function storageNode(doc, entry) {
    var box = make(doc, 'div');
    var head = make(doc, 'div', 'slmh-store' + (home.openId === entry.storage.id ? ' on' : ''));
    var isFold = isFolded(entry);
    var isInventoryList = isInventory();

    head.setAttribute('data-fold', entry.storage.id);
    head.appendChild(make(doc, 'span', 'slmh-car', isFold ? '\u25b6' : '\u25bc'));
    head.appendChild(make(doc, 'span', '', entry.storage.name));
    head.appendChild(make(doc, 'span', 'cnt', isUsableScope() ? say('homeUsable', entry.rows.length) : say('homeItems', entry.rows.length)));

    if (isInventoryList || entry.hasTab) head.appendChild(openButton(doc, entry.storage.id));

    box.appendChild(head);

    if (!isFold) entry.rows.forEach(function (item) { box.appendChild(homeRow(doc, entry.storage.id, item)); });

    return box;
  }

  function openButton(doc, id) {
    var isOpenHere = home.openId === id;
    var node = make(doc, 'button', 'slmh-open' + (isOpenHere ? ' on' : ''), say(isOpenHere ? 'homeClose' : 'homeOpen'));

    node.setAttribute('data-open', id);
    tipFor(node, say(isOpenHere ? 'homeCloseTip' : isInventory() ? 'homeOpenTip' : 'homeTabTip'));

    return node;
  }

  function homeRow(doc, storageId, item) {
    var row = make(doc, 'div', 'slmh-row');
    var box = make(doc, 'div', 'slmh-ic');

    row.setAttribute('data-storage', storageId);
    row.setAttribute('data-item', item.item);
    // Info Pack shows its item tooltip over anything carrying the item's config id.
    row.setAttribute('data-slip-item', item.cfg);
    row.setAttribute('data-item-name', item.name);
    row.setAttribute('data-item-tip', say('homeItemTip', item.count, (findHomeStorage(storageId) || { name: '' }).name));

    if (item.icon) {
      var img = make(doc, 'img');
      img.src = new URL(item.icon, location.href).href;
      box.appendChild(img);
    } else {
      box.textContent = String(item.name || '?').charAt(0).toUpperCase();
    }

    row.appendChild(box);
    row.appendChild(make(doc, 'span', 'n', item.name));
    row.appendChild(make(doc, 'span', 'x', TIMES + item.count));

    if (!isInventory()) row.appendChild(rowTag(doc, item));

    return row;
  }

  // What a click does with the row: into the station, or into the bag. At the basket a row she wants says so.
  function rowTag(doc, item) {
    if (item.ok && item.wish) return make(doc, 'span', 'slmh-tag st wish', say('tagWish'));

    return make(doc, 'span', 'slmh-tag ' + (item.ok ? 'st' : 'bag'), say(item.ok ? 'tagUse' : 'tagBag'));
  }

  function onHomeClick(e) {
    var open = e.target.closest('[data-open]');
    var row = e.target.closest('[data-item]');
    var fold = e.target.closest('[data-fold]');

    if (open) {
      e.stopPropagation();
      openStorage(open.getAttribute('data-open'));
    } else if (row) {
      clickHomeItem(row.getAttribute('data-storage'), row.getAttribute('data-item'));
    } else if (fold) {
      var id = fold.getAttribute('data-fold');
      home.folds[id] = !isFolded({ storage: { id: id } });
      renderHome();
    }
  }

  // On the inventory screen the storage opens beside the bag, the way walking up to it does; at a station the list
  // makes way for the storage's own tab.
  function openStorage(id) {
    if (!isInventory()) {
      hideHome();
      switchTab(id);

      return;
    }

    home.openId = home.openId === id ? null : id;
    home.reopen = { id: home.openId, until: Date.now() + REOPEN_MS };
    send('openStorage|' + (home.openId === null ? '-1' : id));
    renderHome();
  }

  function clickHomeItem(storageId, itemId) {
    var storage = findHomeStorage(storageId);
    var item = storage && storage.items.filter(function (it) { return it.item === itemId; })[0];

    if (!item) return;

    var container = stationContainer();

    if (container && item.ok && tabOwners().indexOf(storageId) >= 0) {
      // The shredder's and workbench's own clicks put a whole stack in; a Home click feeds them one unit at a time.
      send('putOne|' + item.cfg + '|' + storageId + '|' + container);
    } else if (!isInventory() && item.ok && tabOwners().indexOf(storageId) >= 0) {
      putInStation(storageId, itemId);
    } else {
      // At a station a click takes one unit, so a stack is not dragged out whole to feed it one at a time.
      send((isInventory() ? 'take|' : 'takeOne|') + item.cfg + '|' + storageId);
    }

    askStationSoon();
  }

  // The station's own container that a Home click feeds one unit at a time, as the page records it: the shredder's
  // hopper, or the workbench's grid in its last bag message. Owner ids stay well inside what a page number holds exactly.
  function stationContainer() {
    var win = home.frame && home.frame.contentWindow;
    var id = null;

    if (!win) return null;
    if (home.station.kind === 'shredder') id = win.State && win.State.hopperOwnerId;
    if (home.station.kind === 'workbench') id = (pageGlobal(win, 'lastBagMsg') || {}).workbenchOwnerId;

    return id ? String(id) : null;
  }

  function findHomeStorage(id) {
    return home.data ? home.data.storages.filter(function (storage) { return storage.id === id; })[0] : null;
  }

  function pageCore() {
    var win = home.frame && home.frame.contentWindow;

    if (!win) return null;

    var core = win.core || pageGlobal(win, 'core');

    if (core && core.UnitySendEvent) return core;

    // The drone trade keeps its sender inside Vue. Root sends a message on to the game for the page it names, and a
    // page's frame is named after it.
    var pageId = home.frame.id;

    return pageId ? { UnitySendEvent: function (type, data) { window.postMessage({ type: type, data: data, sourcePageId: pageId }, '*'); } } : null;
  }

  // A page's top-level let and const are not window properties, so they are read through the page's own scope.
  function pageGlobal(win, name) {
    try {
      return win.eval('typeof ' + name + ' === "undefined" ? null : ' + name);
    } catch (e) {
      return null;
    }
  }

  function switchTab(ownerId) {
    var core = pageCore();
    var model = home.station.model;

    if (!core || activeOwner() === ownerId) return;

    if (model === 'trade') {
      core.UnitySendEvent('SWITCH_BAG', { ownerId: String(ownerId) });
    } else if (model === 'cart') {
      var index = cartTabs().map(function (t) { return String(t.ownerId); }).indexOf(ownerId);

      if (index >= 0) core.UnitySendEvent('TAB_SWITCH', { tab: index });
    } else if (model === 'atab') {
      switchBagSideTab(core, tabOwners().indexOf(ownerId));
    } else if (model === 'tooltable') {
      var cabinet = toolTableTabs().map(function (t) { return String(t.ownerId); }).indexOf(ownerId);
      var switchLeftTab = pageGlobal(home.frame.contentWindow, 'switchLeftTab');

      if (cabinet < 0) return;
      if (typeof switchLeftTab === 'function') switchLeftTab(2 + cabinet);
      else core.UnitySendEvent('TAB_SWITCH', { tab: 2 + cabinet });
    } else {
      core.UnitySendEvent('SWITCH_BAG', { ownerId: Number(ownerId) });
    }
  }

  // The page's own tab click, so Vue marks the tab at once; the event alone if the page cannot be reached.
  function switchBagSideTab(core, index) {
    var setup = vueSetup();

    if (index < 0) return;
    if (setup && typeof setup.onSwitchATab === 'function') setup.onSwitchATab(index);
    else core.UnitySendEvent('SWITCH_A_TAB', { tab: index });
  }

  function putInStation(ownerId, itemId) {
    var startedAt = Date.now();

    home.switchingUntil = startedAt + TAB_WAIT_MS;
    switchTab(ownerId);

    (function clickWhenShown() {
      if (!home.station) return;
      if (activeOwner() === ownerId) return clickInStation(itemId);
      if (Date.now() - startedAt < TAB_WAIT_MS) setTimeout(clickWhenShown, TAB_POLL_MS);
    })();
  }

  // The same events the station's own item click sends, a live mouse going into a free mouse slot included.
  function clickInStation(itemId) {
    var core = pageCore();
    var pageState = home.frame.contentWindow.State;

    if (!core) return;

    if (home.station.kind === 'ratcage' && pageState && pageState.bagItems && pageState.mice) {
      var held = pageState.bagItems.filter(function (it) { return String(it.id) === itemId; })[0];

      if (held && held.isMouse && pageState.mice.length < pageState.mouseSlotCount) {
        core.UnitySendEvent('MOUSE_ADD', { itemId: Number(itemId) });

        return;
      }
    }

    // The drone trade gives an item with a right click on the bag, and the basket takes one with the bag screen's quick
    // transfer from the bag side; the other stations take it as the page's own click.
    if (home.station.model === 'trade') core.UnitySendEvent('CLICK_ITEM', { itemKey: String(itemId), fromGrid: 'bag', rightClick: true });
    else if (home.station.model === 'atab') core.UnitySendEvent('QUICK_TRANSFER_ITEM', { itemId: Number(itemId) });
    else core.UnitySendEvent('ITEM_CLICK', { itemId: Number(itemId), rightClick: !!home.station.quick });

    askStationSoon();
  }

  function toolTableTabs() {
    var win = home.frame && home.frame.contentWindow;

    return (win && (pageGlobal(win, 'lastBagMsg') || {}).cabinetTabs) || [];
  }

  function cartTabs() {
    var win = home.frame && home.frame.contentWindow;

    return (win && win.State && win.State.cartTabs) || [];
  }

  // The rat cage, brewing barrel and dye vat keep their tabs in State, the shredder and ration press keep a cart in
  // State, the stove keeps the owner on each tab element, and the drone trade on each tab's data-owner.
  function activeOwner() {
    var win = home.frame && home.frame.contentWindow;
    var tabClass = '.' + home.station.tab;
    // While the home tab shows, the game's chosen tab is marked slmh-was instead of active.
    var tab = win && win.document.querySelector(tabClass + '.active:not(.slmh-tab):not(.slmh-back):not(.cc-tab), ' + tabClass + '.slmh-was');

    if (!win) return null;
    if (home.station.model === 'trade') return tab && tab.getAttribute('data-owner');
    if (home.station.model === 'cart') return win.State && win.State.cartOwnerId != null ? String(win.State.cartOwnerId) : null;
    if (home.station.model === 'tooltable') return toolTableOwner(pageGlobal(win, 'activeLeftTab'));
    if (home.station.model === 'atab') return bagSideOwner();
    if (win.State && win.State.bagOwnerId != null) return String(win.State.bagOwnerId);

    return tab && tab._ownerId != null ? String(tab._ownerId) : null;
  }

  // The bag side's owner once the game has sent its items, so a put waits for the switched tab to load.
  function bagSideOwner() {
    var setup = vueSetup();
    var owner = setup && setup.bagA ? setup.bagA.ownerId : null;

    return owner ? String(owner) : null;
  }

  // The bag side's tabs in the page's order, which a switch counts by. A storage tab dragged to a new place moves there
  // in the page at once, before the plugin hears of it, so the page's list comes first.
  function bagSideOwners() {
    var setup = vueSetup();

    if (setup && Array.isArray(setup.aTabs)) return setup.aTabs.map(function (t) { return String(t.owner); });

    return (home.data && home.data.tabs) || [];
  }

  function toolTableOwner(leftTab) {
    var cabinet = typeof leftTab === 'number' && leftTab >= 2 ? toolTableTabs()[leftTab - 2] : null;

    return cabinet ? String(cabinet.ownerId) : null;
  }

  function tabOwners() {
    var win = home.frame && home.frame.contentWindow;

    if (!win) return [];

    if (home.station.model === 'trade') {
      return Array.prototype.map.call(win.document.querySelectorAll('.bag-tab[data-owner]'), function (t) { return t.getAttribute('data-owner'); });
    }

    if (home.station.model === 'atab') return bagSideOwners();

    if (home.station.model === 'tooltable') {
      return toolTableTabs().filter(function (t) { return !t.isRack; }).map(function (t) { return String(t.ownerId); });
    }

    if (home.station.model === 'cart') {
      return cartTabs().filter(function (t) { return !t.locked; }).map(function (t) { return String(t.ownerId); });
    }

    if (win.State && win.State.bagTabs) {
      return win.State.bagTabs.filter(function (t) { return !t.locked; }).map(function (t) { return String(t.ownerId); });
    }

    return Array.prototype.filter.call(win.document.querySelectorAll('.bag-tab'), function (t) {
      return t._ownerId != null && !t.classList.contains('locked');
    }).map(function (t) { return String(t._ownerId); });
  }

  // A big rat cage has rows of mouse slots that make the middle panel taller than the screen, and the page then zooms
  // everything down to fit. The slots scroll past three rows instead. Mice are dropped on the slot box as a whole, so
  // a scrolled box takes them the same.
  var CAGE_SLOT_CSS = [
    '#mouseSlots{max-height:' + (3 * 64 + 2 * 8) + 'px;overflow-y:auto;overflow-x:hidden}',
    '#mouseSlots::-webkit-scrollbar{width:6px}',
    '#mouseSlots::-webkit-scrollbar-thumb{background:rgba(164,181,70,.45);border-radius:3px}'
  ].join('');

  var BAG_PAGE = /BackpackUI\.html/;

  // The bag screen pins the bag's panel to the right edge of a space sized for its widest grid. A wider panel grows off
  // the left of that space, where the screen's fit-to-window never looks, so it can end up off the window. The game's
  // browser (Chromium 137) counts every storage tab in the panel's width, so with many home storages the bag's side
  // lands far off screen. These rules stop the storage tabs counting, and lay the panel out inside the space instead of
  // pinning it, so anything else wider than the space (the buttons under a small bag) widens the space and gets fitted
  // to the window. The panel keeps its own width at the right of the space, where the game draws it. Growing it to fill
  // the space would centre the bag's box away from the buttons, and Pack Rat sizes the space from the panel's width.
  var BAG_SLOT_CSS = [
    '.bag-slot.is-anchored{min-width:min-content}',
    '.bag-slot.is-anchored>.bag-panel{position:relative;flex:0 1 auto;margin-left:auto;align-self:flex-start}',
    '.bag-slot.is-anchored .bag-tabs-scroll{contain:inline-size}'
  ].join('');

  // Every bag page gets it as soon as it loads, before findStation and with the Home list on or off, since the storage
  // tabs show either way. findStation stops at the first station it finds, so another open page could hide the bag's.
  function patchBagPages() {
    for (var i = 0; i < allFrames.length; i++) {
      if (!BAG_PAGE.test(addressOf(allFrames[i]))) continue;

      try {
        patchBagPage(allFrames[i]);
      } catch (e) {}
    }
  }

  function patchBagPage(frame) {
    var doc = frame.contentDocument;

    if (!doc || doc.getElementById('slmh-bagslot-style')) return;

    etk.addStyle(doc, 'slmh-bagslot-style', BAG_SLOT_CSS);
    // The page fits itself to the window on resize, so a wider space is fitted at once.
    frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('resize'));
  }

  function patchCageSlots(found) {
    if (!found || found.station.kind !== 'ratcage' || found.doc.getElementById('slmh-cage-style')) return;

    etk.addStyle(found.doc, 'slmh-cage-style', CAGE_SLOT_CSS);
    // The page refits its zoom on resize, so the shorter panel takes effect at once.
    found.frame.contentWindow.dispatchEvent(new found.frame.contentWindow.Event('resize'));
  }

  // Whether a save is loaded, so the HUD button shows, and the panel key its tip names.
  function live(isLive, key) {
    hud.isLive = !!isLive;
    hud.key = key || '';
    updateHud();
  }

  // The chest button in the HUD's tool column, drawn like the game's bag button. Exiled's Toolkit puts it back
  // whenever the HUD page is rebuilt and writes only what changed into it, so the game's hover state on it is kept.
  function addHud() {
    hud.words = words();
    hud.button = etk.addHudButton({
      id: HUD_CLASS,
      order: DOCK_ORDER,
      icon: CHEST_PATH,
      title: 'Storage Hub',
      tip: say('hudTip'),
      key: hud.key,
      shown: hud.isLive,
      onClick: function () { send('toggle'); }
    });
  }

  function updateHud() {
    if (!hud.button) return;

    hud.words = words();
    hud.button.update({ shown: hud.isLive, key: hud.key, tip: say('hudTip') });
  }

  // The station pages come and go, and a bag screen moves between the bag alone, a storage and the basket within one
  // page, so the stations are checked every poll rather than once per page. On the main menu there is nothing to check.
  function pollStations() {
    patchBagPages();

    if (!hud.isLive) return;

    // The plugin's words arrive with its calls, so a new language reaches the button's tip here.
    try {
      if (hud.words !== words()) updateHud();
    } catch (e) {}

    var found = null;

    try {
      found = findStation();
    } catch (e) {
      return;
    }

    try {
      patchCageSlots(found);
    } catch (e) {}

    try {
      patchStations(found);
    } catch (e) {}
  }

  // ---- The bag column ----
  //
  // Cooking Hub and Crafting Hub ask for it through window.__slbagcolumn and hand it an empty element in the stove's or
  // the workbench's page. Down the left it lists Home, the bag and every home storage; beside that it shows the one
  // picked. The plugin sends only what changed (column()). The column draws at most once a frame, only the parts marked
  // dirty, and keeps one node per row or tile by key, so a redraw writes only the values that changed.
  var COLUMN_KINDS = { cooking: true, workbench: true };
  // Rows and tiles built at first; more are built when the marker under them scrolls into view.
  var COL_BATCH = 40;
  var COL_DRAG_PX = 6;
  // Food with this many hours left or fewer shows how long it has, and is in Rotting soon.
  var COL_ROT_HOURS = 720;
  var COL_STYLE_ID = 'slbc-style';
  var COL_NO_ITEM = ['', null, 1, 1, false];
  var COL_HOME = homeIcon('#ffe3a0');
  var COL_BAG = colIcon('M9 3h6v3h3l2 15H4L6 6h3zm2 2v1h2V5z');
  var COL_BOX = colIcon(CHEST_PATH);
  var COL_FLOOR = colIcon('M11 2h2v9h4l-5 6-5-6h4zM3 19h18v3H3z');
  var COL_CSS = [
    '.slbc{position:relative;display:grid;grid-template-columns:134px minmax(0,1fr);grid-template-rows:auto 1fr auto;gap:6px;width:100%;height:100%;min-height:0;box-sizing:border-box;font-family:"Microsoft YaHei","PingFang SC",sans-serif;font-size:12px;color:#f4efe6;user-select:none}',
    '.slbc *{box-sizing:border-box}',
    '.slbc ::-webkit-scrollbar{width:6px}',
    '.slbc ::-webkit-scrollbar-thumb{background:#4a545c;border-radius:3px}',
    '.slbc-top{grid-column:1/3}',
    '.slbc-q{width:100%;height:30px;padding:0 10px;border-radius:6px;border:1px solid #ffffff1c;background:#0000004d;color:#f4efe6;font:inherit;outline:none}',
    '.slbc-q::placeholder{color:#a9a196}',
    '.slbc-q:focus{border-color:#ffc933}',
    '.slbc-rail{grid-row:2/4;display:flex;flex-direction:column;gap:2px;min-height:0;overflow-y:auto;contain:content}',
    '.slbc-rr{position:relative;flex:none;display:flex;align-items:center;gap:6px;height:31px;padding:0 6px;border-radius:5px;background:#ffffff0a;color:#c6cdd2;cursor:pointer}',
    '.slbc-rr:hover{background:#ffffff17}',
    '.slbc-rr img{flex:none;width:20px;height:20px}',
    '.slbc-rr span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slbc-rr b{color:#ffc933;font-size:11px}',
    '.slbc-rr i{flex:none;width:8px;height:8px;border-radius:50%;background:#ffc933}',
    '.slbc-rr.pin{color:#ffe3a0;font-weight:700}',
    '.slbc-rr.nil{opacity:.4}',
    '.slbc-rr.on{background:#dfe8ee;color:#13181c}',
    '.slbc-rr.on img{background:#13181c;border-radius:4px}',
    '.slbc-rr.over{background:#ffc93340}',
    '.slbc-bar{position:absolute;left:5px;right:5px;bottom:2px;height:2px;background:#74d162;transform-origin:0 50%}',
    '.slbc-bar.warn{background:#ffb02e}',
    '.slbc-bar.full{background:#ff6b57}',
    '.slbc-pane{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0}',
    '.slbc-head{flex:none;display:flex;align-items:center;gap:6px;height:30px}',
    '.slbc-head img{flex:none;width:20px;height:20px}',
    '.slbc-head h3{flex:1;min-width:0;margin:0;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slbc-cap{color:#a9a196;font-size:11px;white-space:nowrap}',
    '.slbc-btn{flex:none;padding:3px 8px;border-radius:5px;border:1px solid #ffffff1c;background:#ffffff0a;color:#c6cdd2;font:inherit;font-size:11px;cursor:pointer}',
    '.slbc-btn:hover{color:#ffc933;border-color:#ffc933}',
    '.slbc-btn.nil{opacity:.45}',
    '.slbc-btn.on{background:#ffc933;border-color:#ffc933;color:#13181c}',
    '.slbc-seg{flex:none;display:flex;gap:2px;margin:2px 0 6px}',
    '.slbc-seg button{flex:1;display:flex;align-items:center;justify-content:center;gap:4px;padding:4px 2px;border-radius:5px;border:1px solid #ffffff1c;background:#ffffff0a;color:#c6cdd2;font:inherit;font-size:11px;cursor:pointer}',
    '.slbc-seg button:hover{color:#fff}',
    '.slbc-seg button.on{background:#ffc93326;border-color:#ffc933;color:#ffc933}',
    '.slbc-seg b{font-size:10px;color:#a9a196}',
    '.slbc-body{flex:1;min-height:0;overflow-y:auto;contain:content}',
    '.slbc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));grid-auto-rows:58px;gap:4px}',
    '.slbc-grid.slots{grid-template-columns:repeat(auto-fill,28px);grid-auto-rows:28px;gap:2px;grid-auto-flow:dense}',
    '.slbc-it{position:relative;display:flex;align-items:center;justify-content:center;border-radius:8px;border:2px solid transparent;background:#ffffff0a;contain:content;cursor:pointer}',
    '.slbc-it:hover{background:#ffffff17}',
    '.slbc-it img{width:44px;height:44px}',
    '.slots .slbc-it{border-radius:4px}',
    '.slots .slbc-it img{width:24px;height:24px}',
    '.slbc-it b{position:absolute;top:1px;right:4px;font-size:11px;color:#f4efe6}',
    '.slbc-it em{position:absolute;left:3px;bottom:1px;font-style:normal;font-size:10px;color:#a9a196}',
    '.slbc-it em.bad{color:#ff6b57}',
    '.slbc-it.need{border-color:#ffc933}',
    '.slbc-it.sel{border-color:#fff}',
    '.slbc-more{height:1px}',
    '.slbc-empty{padding:16px 6px;color:#a9a196;text-align:center}',
    '.slbc-hg{display:flex;align-items:center;gap:6px;height:28px;padding:0 4px;color:#c6cdd2;font-weight:700;cursor:pointer;contain:content}',
    '.slbc-hg:hover{color:#fff}',
    '.slbc-hg img{flex:none;width:16px;height:16px}',
    '.slbc-hg span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slbc-hg small{flex:1;color:#a9a196;font-weight:400}',
    '.slbc-hr{display:flex;align-items:center;gap:6px;height:31px;margin-top:2px;padding:0 6px;border-radius:5px;border-left:2px solid transparent;background:#463a2c8c;cursor:pointer;contain:content}',
    '.slbc-hr:hover{background:#5a4a388c}',
    '.slbc-hr img{flex:none;width:24px;height:24px}',
    '.slbc-hr span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slbc-hr b{color:#ffc933}',
    '.slbc-hr i{flex:none;padding:1px 6px;border-radius:8px;background:#ffffff14;color:#a9a196;font-style:normal;font-size:10px}',
    '.slbc-hr i.use{background:#74d16233;color:#74d162}',
    '.slbc-hr i.bad{color:#ff6b57}',
    '.slbc-hr.need{border-left-color:#ffc933}',
    '.slbc-hr.sel{background:#dfe8ee;color:#13181c}',
    '.slbc-foot{grid-column:2;padding-top:6px;border-top:1px solid #ffffff1c}',
    '.slbc-acts{display:flex;flex-wrap:wrap;gap:4px}',
    '.slbc-acts .slbc-btn{padding:3px 5px}',
    '.slbc-note{margin-top:4px;color:#a9a196;font-size:11px}',
    '.slbc-pick{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
    '.slbc-pick img{flex:none;width:42px;height:42px}',
    '.slbc-pick div{flex:1 1 calc(100% - 48px);min-width:0}',
    '.slbc-pick h4{margin:0;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slbc-pick p{margin:0;color:#a9a196;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slbc-menu{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;padding:8px;border-radius:6px;border:1px solid #ffffff1c;background:#1b1712}',
    '.slbc-mh{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:4px}',
    '.slbc-mh h3{flex:1;min-width:0;margin:0;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slbc-amt{width:56px;height:24px;padding:0 6px;border-radius:5px;border:1px solid #ffffff1c;background:#0000004d;color:#f4efe6;font:inherit;outline:none}',
    '.slbc-amt:focus{border-color:#ffc933}',
    '.slbc-pl{flex:1;min-height:0;margin-top:6px;overflow-y:auto;contain:content}',
    '.slbc-pr{display:flex;align-items:center;gap:6px;height:30px;padding:0 6px;border-radius:5px;color:#c6cdd2;cursor:pointer}',
    '.slbc-pr:hover{background:#ffffff17}',
    '.slbc-pr img{flex:none;width:18px;height:18px}',
    '.slbc-pr span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.slbc-pr em{font-style:normal;font-size:11px;color:#a9a196}',
    '.slbc-pr.best{color:#ffc933}',
    '.slbc-pr.off{opacity:.4;cursor:default}',
    '.slbc-ghost{position:fixed;left:0;top:0;z-index:2147483600;width:44px;height:44px;opacity:.85;pointer-events:none}'
  ].join('');
  // The one column up, or null.
  var col = null;
  var isColumnOffered = false;
  // Icon paths turned into addresses, once each.
  var colIcons = {};

  if (window.__slbagcolumn === undefined) window.__slbagcolumn = null;

  function colIcon(path) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#c6cdd2"><path d="' + path + '"/></svg>');
  }

  // The plugin says whether the setting is on. Off takes down any column shown and tells the hubs it is gone.
  function bagColumn(isOn) {
    isOn = !!isOn;

    if (!isOn && col) unmountColumn();
    if (isOn === isColumnOffered) return;

    isColumnOffered = isOn;
    window.__slbagcolumn = isOn ? { v: 1, mount: mountColumn } : null;

    try {
      window.dispatchEvent(new CustomEvent('slbagcolumn'));
    } catch (e) {}
  }

  function mountColumn(host, options) {
    var kind = options && options.kind;
    var station = COLUMN_KINDS[kind] ? STATION_PAGES.filter(function (page) { return page.kind === kind; })[0] : null;
    var doc = host && host.ownerDocument;
    var win = doc && doc.defaultView;

    if (!station || !win || !isColumnOffered) return null;
    if (col) unmountColumn();

    var c = {
      kind: kind, station: station, host: host, doc: doc, win: win, frame: colFrame(doc), options: options,
      data: { storages: {}, json: {}, items: {}, itemJson: {}, lower: {}, order: [], bag: null, floor: null, weight: null, head: '', has: false },
      view: 'home', mode: '', isMerged: true, query: '', homeScope: 'use', need: {}, needKey: '', picked: null, folds: {},
      nodes: {}, limit: COL_BATCH, isReset: false, railNodes: {}, menuNodes: {}, menu: null,
      dirty: {}, raf: 0, wantAsk: false, press: null, drag: null, swallow: false, wantOwner: null, isTyping: false,
      tip: { timer: 0, shown: null }, off: [], io: null, ui: null
    };

    col = c;
    buildColumn(c);

    // While the column is up, the page gets no Home tab of its own.
    if (home.doc === doc) {
      hideHome();
      removeHomeTab(true);
    }

    send('column|' + kind + '|0');
    colDirty(c, 'rail head body foot');

    return {
      need: function (configIds) { if (col === c) colNeed(c, configIds); },
      setOwner: function (ownerId) { if (col === c) colSetOwner(c, String(ownerId)); },
      unmount: function () { if (col === c) unmountColumn(); }
    };
  }

  // The frame the page sits in, which the station's clicks are sent through.
  function colFrame(doc) {
    for (var i = 0; i < allFrames.length; i++) {
      try {
        if (allFrames[i].contentDocument === doc) return allFrames[i];
      } catch (e) {}
    }

    return { contentWindow: doc.defaultView, contentDocument: doc, id: '' };
  }

  function colListen(c, target, type, fn) {
    if (!target || !target.addEventListener) return;

    target.addEventListener(type, fn);
    c.off.push([target, type, fn]);
  }

  function colUnlisten(c, target, type, fn) {
    c.off = c.off.filter(function (entry) {
      if (entry[0] !== target || entry[1] !== type || entry[2] !== fn) return true;

      target.removeEventListener(type, fn);

      return false;
    });
  }

  function buildColumn(c) {
    var doc = c.doc;
    var ui = {};
    var root = ui.root = make(doc, 'div', 'slbc');
    var top = make(doc, 'div', 'slbc-top');
    var pane = make(doc, 'div', 'slbc-pane');
    var head = make(doc, 'div', 'slbc-head');
    var foot = ui.foot = make(doc, 'div', 'slbc-foot');

    colAddStyle(doc);

    // The inventory page passes clicks through to the game unless the element under the pointer is marked interactive.
    root.setAttribute('data-interactive', '1');
    ui.q = make(doc, 'input', 'slbc-q');
    ui.q.setAttribute('data-act', 'search');
    ui.q.placeholder = say('homeSearch');
    top.appendChild(ui.q);
    ui.rail = make(doc, 'div', 'slbc-rail');

    ui.headImg = colImg(doc, head);
    ui.title = head.appendChild(make(doc, 'h3'));
    ui.cap = head.appendChild(make(doc, 'span', 'slbc-cap'));
    ui.merge = colButton(doc, head, 'slbc-btn', 'merge');
    ui.sort = colButton(doc, head, 'slbc-btn', 'sort');
    ui.seg = make(doc, 'div', 'slbc-seg');
    ui.scopes = ['use', 'all', 'rot'].map(function (scope) {
      var node = colButton(doc, ui.seg, '', 'scope');

      node.setAttribute('data-scope', scope);
      node.appendChild(make(doc, 'span'));
      node.appendChild(make(doc, 'b'));

      return node;
    });
    ui.body = make(doc, 'div', 'slbc-body');
    ui.box = ui.body.appendChild(make(doc, 'div'));
    ui.more = ui.body.appendChild(make(doc, 'div', 'slbc-more'));
    ui.empty = ui.body.appendChild(make(doc, 'div', 'slbc-empty'));
    pane.appendChild(head);
    pane.appendChild(ui.seg);
    pane.appendChild(ui.body);
    ui.pane = pane;

    ui.acts = foot.appendChild(make(doc, 'div', 'slbc-acts'));
    ui.goBag = colButton(doc, ui.acts, 'slbc-btn', 'bag');
    ui.goFloor = colButton(doc, ui.acts, 'slbc-btn', 'floor');
    ui.fill = colButton(doc, ui.acts, 'slbc-btn', 'fill');
    ui.note = foot.appendChild(make(doc, 'div', 'slbc-note'));
    ui.pick = foot.appendChild(make(doc, 'div', 'slbc-pick'));
    ui.pickImg = colImg(doc, ui.pick);
    ui.pickText = ui.pick.appendChild(make(doc, 'div'));
    ui.pickName = ui.pickText.appendChild(make(doc, 'h4'));
    ui.pickWhere = ui.pickText.appendChild(make(doc, 'p'));
    ui.use = colButton(doc, ui.pick, 'slbc-btn', 'use');
    ui.moveTo = colButton(doc, ui.pick, 'slbc-btn', 'moveto');
    ui.clear = colButton(doc, ui.pick, 'slbc-btn', 'clear');
    ui.menu = null;

    root.appendChild(top);
    root.appendChild(ui.rail);
    root.appendChild(pane);
    root.appendChild(foot);
    c.ui = ui;
    c.host.appendChild(root);

    ['click', 'dblclick', 'contextmenu', 'pointerdown', 'input', 'keydown', 'focusin', 'focusout', 'mouseover', 'mouseout'].forEach(function (type) {
      colListen(c, root, type, function (e) { if (col === c) colEvent(c, type, e); });
    });
    // The page hears from the game whenever the bag or a storage tab changes, so that is when the column asks.
    colListen(c, c.win, 'message', function (e) {
      var type = e && e.data && e.data.type;

      if (col === c && (type === 'WebUI_Cooking_BagMsg' || type === 'WebUI_ToolTable_BagMsg')) colAsk(c);
    });

    if (typeof c.win.IntersectionObserver === 'function') {
      c.io = new c.win.IntersectionObserver(function (entries) {
        if (col !== c || !entries.some(function (entry) { return entry.isIntersecting; })) return;

        c.limit += COL_BATCH;
        colDirty(c, 'body');
      }, { root: ui.body });
    } else {
      c.limit = Infinity;
    }
  }

  // The Toolkit adds styles when it has loaded; load order between the mods is not fixed, so the column can add its own.
  function colAddStyle(doc) {
    if (etk) {
      etk.addStyle(doc, COL_STYLE_ID, COL_CSS);

      return;
    }

    if (doc.getElementById(COL_STYLE_ID)) return;

    var style = make(doc, 'style', '', COL_CSS);

    style.id = COL_STYLE_ID;
    (doc.head || doc.body).appendChild(style);
  }

  function colImg(doc, parent) {
    var img = make(doc, 'img');

    img.setAttribute('decoding', 'async');
    img.setAttribute('draggable', 'false');
    img.setAttribute('alt', '');

    return parent.appendChild(img);
  }

  function colButton(doc, parent, className, act) {
    var node = make(doc, 'button', className);

    node.setAttribute('data-act', act);

    return parent.appendChild(node);
  }

  // Safe to call twice: the second call finds nothing up.
  function unmountColumn() {
    var c = col;

    if (!c) return;

    col = null;

    if (c.raf && c.win.cancelAnimationFrame) c.win.cancelAnimationFrame(c.raf);

    c.raf = 0;
    colEndDrag(c);
    c.off.forEach(function (entry) { entry[0].removeEventListener(entry[1], entry[2]); });
    c.off = [];

    if (c.io) c.io.disconnect();

    c.io = null;
    clearTimeout(c.tip.timer);
    removeNode(c.doc.getElementById(TIP_ID));

    if (c.isTyping) send('focus|0');

    removeNode(c.ui.root);
    removeNode(c.doc.getElementById(COL_STYLE_ID));
    send('columnClose');
  }

  function removeNode(node) {
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  // ---- What the plugin sends ----

  function column(data) {
    var c = col;

    if (!c || !data || data.kind !== c.kind) return;

    if (!c.host.isConnected) {
      unmountColumn();

      return;
    }

    var d = c.data;
    var isChanged = false;

    (data.storages || []).forEach(function (storage) {
      var json = JSON.stringify(storage);

      if (d.json[storage.id] === json) return;

      d.json[storage.id] = json;
      d.storages[storage.id] = storage;
      isChanged = true;

      if (storage.isFloor) d.floor = String(storage.id);
    });

    Object.keys(data.items || {}).forEach(function (cfg) {
      var json = JSON.stringify(data.items[cfg]);

      if (d.itemJson[cfg] === json) return;

      d.itemJson[cfg] = json;
      d.items[cfg] = data.items[cfg];
      d.lower[cfg] = String(data.items[cfg][0] || '').toLowerCase();
      isChanged = true;
    });

    var head = JSON.stringify([data.order || [], data.bag || null, data.weight || null]);

    if (head !== d.head) {
      d.head = head;
      d.order = (data.order || []).map(String);
      d.bag = data.bag == null ? null : String(data.bag);
      d.weight = data.weight || null;
      isChanged = true;
      Object.keys(d.storages).forEach(function (id) {
        if (id === d.floor || d.order.indexOf(id) >= 0) return;

        delete d.storages[id];
        delete d.json[id];
      });
    }

    d.has = true;

    if (!isChanged && !data.full) return;

    if (c.wantOwner && d.storages[c.wantOwner]) {
      colOpen(c, c.wantOwner);
      c.wantOwner = null;
    }

    if (c.view !== 'home' && !d.storages[c.view]) colOpen(c, 'home');
    if (c.picked && colUnits(c, c.picked.from, c.picked.cfg) === 0) colPick(c, null);

    colDirty(c, 'rail head body foot menu');
  }

  function ranks(data) {
    var c = col;

    if (!c || !c.menu || !data || String(data.cfg) !== c.menu.cfg || String(data.from) !== c.menu.from) return;

    c.menu.list = (data.list || []).map(function (row) { return [String(row[0]), row[1], row[2]]; });
    colDirty(c, 'menu');
  }

  // ---- What the hub calls ----

  function colNeed(c, configIds) {
    var set = {};

    (configIds || []).forEach(function (id) {
      if (isFinite(Number(id))) set[String(Number(id))] = true;
    });

    var key = Object.keys(set).sort().join(',');

    if (key === c.needKey) return;

    c.needKey = key;
    c.need = set;
    colDirty(c, 'rail body');
  }

  function colSetOwner(c, ownerId) {
    if (c.data.storages[ownerId]) colOpen(c, ownerId);
    else c.wantOwner = ownerId;
  }

  // ---- Drawing ----

  // names: the parts to draw at the next frame, among rail, head, body, foot and menu.
  function colDirty(c, names) {
    names.split(' ').forEach(function (name) { c.dirty[name] = true; });
    colSchedule(c);
  }

  function colAsk(c) {
    c.wantAsk = true;
    colSchedule(c);
  }

  function colSchedule(c) {
    if (c.raf || col !== c) return;

    c.raf = c.win.requestAnimationFrame(function () {
      c.raf = 0;

      if (col === c) colDraw(c);
    });
  }

  function colDraw(c) {
    if (!c.host.isConnected) {
      unmountColumn();

      return;
    }

    if (c.wantAsk) {
      c.wantAsk = false;
      send('column|' + c.kind + '|' + (c.data.has ? '1' : '0'));
    }

    var dirty = c.dirty;

    c.dirty = {};

    if (dirty.rail) colDrawRail(c);
    if (dirty.head) colDrawHead(c);
    if (dirty.body) colDrawBody(c);
    if (dirty.foot) colDrawFoot(c);
    if (dirty.menu) colDrawMenu(c);
  }

  // Each write remembers what it wrote on the node, so writing the same value again touches nothing.
  function colMemo(node) {
    return node.__slbc || (node.__slbc = {});
  }

  function colText(node, text) {
    var memo = colMemo(node);

    text = text == null ? '' : String(text);

    if (memo.text === text) return;

    memo.text = text;
    node.textContent = text;
  }

  function colClass(node, className) {
    var memo = colMemo(node);

    if (memo.className === className) return;

    memo.className = className;
    node.className = className;
  }

  // A null value takes the attribute away.
  function colAttr(node, name, value) {
    var memo = colMemo(node);
    var key = 'a:' + name;

    value = value == null ? null : String(value);

    if (memo[key] === value) return;

    memo[key] = value;

    if (value === null) node.removeAttribute(name);
    else node.setAttribute(name, value);
  }

  function colStyle(node, name, value) {
    var memo = colMemo(node);
    var key = 's:' + name;

    if (memo[key] === value) return;

    memo[key] = value;
    node.style[name] = value;
  }

  function colShow(node, isShown) {
    colStyle(node, 'display', isShown ? '' : 'none');
  }

  function colTip(node, text, title) {
    colAttr(node, 'data-tip', text || null);
    colAttr(node, 'data-tip-title', text && title ? title : null);
  }

  function colItemTip(node, cfg, name, body) {
    colAttr(node, 'data-slip-item', cfg);
    colAttr(node, 'data-item-name', name);
    colAttr(node, 'data-item-tip', body);
  }

  // Draws list in box: a node per entry key, built by build and brought up to date by fill, in list order. A built
  // entry that is not on (a search hides it) is hidden; one not built yet is skipped. At most limit entries that are on
  // are built; the rest wait for the marker under the list. Nodes whose key is gone are removed. Returns whether some
  // entries that are on were left unbuilt.
  function drawList(c, box, nodes, list, limit, build, fill) {
    var seen = {};
    var prev = null;
    var shown = 0;
    var hasMore = false;

    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      var node = nodes[entry.key];

      seen[entry.key] = true;

      if (!node) {
        if (!entry.on) continue;

        if (shown >= limit) {
          hasMore = true;
          continue;
        }

        node = nodes[entry.key] = build(c, entry);
      }

      if (entry.on) shown++;

      fill(c, node, entry);
      colShow(node, entry.on);

      var at = prev ? prev.nextElementSibling : box.firstElementChild;

      if (at !== node) box.insertBefore(node, at);

      prev = node;
    }

    Object.keys(nodes).forEach(function (key) {
      if (seen[key]) return;

      removeNode(nodes[key]);
      delete nodes[key];
    });

    return hasMore;
  }

  function colIconUrl(icon) {
    if (!icon) return null;

    var url = colIcons[icon];

    if (url !== undefined) return url;

    try {
      url = new URL(icon, location.href).href;
    } catch (e) {
      url = icon;
    }

    colIcons[icon] = url;

    return url;
  }

  // Every place items lie in: the floor, which nothing can be moved to, then the storages in order. The floor comes
  // first because it is short and a house full of storages would bury it.
  function colPlaces(c) {
    return c.data.floor ? [c.data.floor].concat(c.data.order) : c.data.order;
  }

  function colItem(c, cfg) {
    return c.data.items[cfg] || COL_NO_ITEM;
  }

  function colMatches(c, cfg) {
    return !c.query || (c.data.lower[cfg] || '').indexOf(c.query) >= 0;
  }

  function colName(c, id) {
    var storage = c.data.storages[id];

    if (id === 'home') return say('homeTab');
    if (!storage) return '';

    return storage.isBag ? say('homeBag') : storage.name;
  }

  function colStorageIcon(c, id) {
    var storage = c.data.storages[id];

    if (id === 'home') return COL_HOME;

    if (!storage) return COL_BOX;

    return storage.isBag ? COL_BAG : storage.isFloor ? COL_FLOOR : COL_BOX;
  }

  // Whether a click uses the item at the station. One on the floor goes into the bag first.
  function colIsUsed(c, id, cfg) {
    return !!colItem(c, cfg)[4] && id !== c.data.floor;
  }

  // How many of an item a place holds.
  function colUnits(c, id, cfg) {
    var storage = c.data.storages[id];
    var units = 0;

    if (!storage) return 0;

    storage.stacks.forEach(function (stack) {
      if (String(stack[1]) === cfg) units += stack[2];
    });

    return units;
  }

  // "3d" for food with a month or less left, "5h" under a day, the spoiled word once it has gone bad.
  function colFresh(hours) {
    if (hours == null || hours > COL_ROT_HOURS) return '';
    if (hours < 0) return say('rotSpoiled');
    if (hours < DAY_HOURS) return say('colHours', hours);

    return say('colDays', Math.floor(hours / DAY_HOURS));
  }

  function colIsPicked(c, from, key) {
    return !!c.picked && c.picked.from === from && c.picked.key === key;
  }

  // ---- The storage list ----

  function colDrawRail(c) {
    var list = [{ key: 'home', on: true }].concat(c.data.order.map(function (id) { return { key: id, on: !!c.data.storages[id] }; }));

    drawList(c, c.ui.rail, c.railNodes, list, Infinity, colBuildRail, colFillRail);
  }

  function colBuildRail(c, entry) {
    var doc = c.doc;
    var node = make(doc, 'div', 'slbc-rr');
    var storage = c.data.storages[entry.key];

    node.__img = colImg(doc, node);
    node.__name = node.appendChild(make(doc, 'span'));
    node.__count = node.appendChild(make(doc, 'b'));
    node.__dot = node.appendChild(make(doc, 'i'));
    node.__bar = node.appendChild(make(doc, 'div', 'slbc-bar'));
    node.setAttribute('data-act', 'rail');
    node.setAttribute('data-id', entry.key);

    if (entry.key !== 'home') node.setAttribute('data-drop', '1');
    if (storage && !storage.isBag) node.setAttribute('data-drag', 'rail');

    return node;
  }

  function colFillRail(c, node, entry) {
    var id = entry.key;
    var storage = c.data.storages[id];
    var isPinned = id === 'home' || !!(storage && storage.isBag);
    var units = storage ? colRailUnits(c, storage) : -1;
    var cells = storage && storage.cells ? storage.cells : [0, 0];
    var full = cells[1] > 0 ? Math.min(1, cells[0] / cells[1]) : 0;
    var name = colName(c, id);

    colAttr(node.__img, 'src', colStorageIcon(c, id));
    colText(node.__name, name);
    colText(node.__count, units > 0 ? units : '');
    colShow(node.__dot, units < 0 && !!storage && colHasNeed(c, storage));
    colShow(node.__bar, cells[1] > 0);
    colStyle(node.__bar, 'transform', 'scaleX(' + full.toFixed(3) + ')');
    colClass(node.__bar, 'slbc-bar' + (full > 0.9 ? ' full' : full > 0.7 ? ' warn' : ''));
    colClass(node, 'slbc-rr' + (isPinned ? ' pin' : '') + (units === 0 ? ' nil' : '') + (c.view === id ? ' on' : ''));
    colTip(node, cells[1] > 0 ? say('colRowTip', cells[0], cells[1]) : '', name);
  }

  // While searching, how many matching units a place holds; with an item picked, how many of it; else -1.
  function colRailUnits(c, storage) {
    if (!c.query && !c.picked) return -1;

    var units = 0;

    storage.stacks.forEach(function (stack) {
      var cfg = String(stack[1]);

      if (c.query ? colMatches(c, cfg) : cfg === c.picked.cfg) units += stack[2];
    });

    return units;
  }

  function colHasNeed(c, storage) {
    if (!c.needKey) return false;

    return storage.stacks.some(function (stack) { return c.need[String(stack[1])]; });
  }

  // ---- The header over the open storage ----

  function colDrawHead(c) {
    var ui = c.ui;
    var d = c.data;
    var isHome = c.view === 'home';
    var storage = d.storages[c.view];
    var cap = '';

    if (isHome) cap = say('storages', d.order.filter(function (id) { return id !== d.bag; }).length);
    else if (storage && storage.isBag && d.weight) cap = say('colWeight', Number(d.weight[0]).toFixed(1), Number(d.weight[1]).toFixed(1));
    else if (storage && storage.cells && storage.cells[1] > 0) cap = say('colSlotsUsed', storage.cells[0], storage.cells[1]);

    colAttr(ui.headImg, 'src', colStorageIcon(c, c.view));
    colText(ui.title, colName(c, c.view));
    colText(ui.cap, cap);
    colShow(ui.seg, isHome);
    colShow(ui.merge, !isHome);
    colShow(ui.sort, !isHome && colCanReach(c, c.view));
    colText(ui.merge, say('colSlots'));
    colClass(ui.merge, 'slbc-btn' + (c.isMerged ? '' : ' on'));
    colTip(ui.merge, say(c.isMerged ? 'colMergedTip' : 'colSlotsTip'));
    colText(ui.sort, say('colSort'));
    colTip(ui.sort, say('colSortTip'));

    if (!isHome) return;

    var counts = colScopeCounts(c);
    var labels = [say(c.station.scope), say('scopeAll'), say('rotView')];

    ui.scopes.forEach(function (node, i) {
      var scope = node.getAttribute('data-scope');

      colClass(node, c.homeScope === scope ? 'on' : '');
      colText(node.firstElementChild, labels[i]);
      colText(node.lastElementChild, counts[scope]);
    });
  }

  // Rows in each Home view: kinds per storage for the first two, stacks about to spoil for Rotting soon.
  function colScopeCounts(c) {
    var d = c.data;
    var counts = { use: 0, all: 0, rot: 0 };

    colPlaces(c).forEach(function (id) {
      var storage = d.storages[id];
      var seen = {};

      if (!storage) return;

      storage.stacks.forEach(function (stack) {
        var cfg = String(stack[1]);

        if (stack[3] != null && stack[3] <= COL_ROT_HOURS) counts.rot++;
        if (storage.isBag || seen[cfg]) return;

        seen[cfg] = true;
        counts.all++;

        if (colItem(c, cfg)[4]) counts.use++;
      });
    });

    return counts;
  }

  // Whether the station's page can show this place, so its items can be clicked in or sorted there.
  function colCanReach(c, id) {
    colBind(c);

    return id === c.data.bag || tabOwners().indexOf(id) >= 0;
  }

  // ---- The open storage, or the Home list ----

  function colDrawBody(c) {
    var ui = c.ui;
    var mode = c.view === 'home' ? 'home' : c.isMerged ? 'grid' : 'slots';

    if (mode !== c.mode) {
      c.mode = mode;
      c.isReset = true;
    }

    if (c.isReset) {
      c.isReset = false;

      // Setting the scroll measures the page, so an empty list is left alone.
      if (ui.box.firstChild) ui.body.scrollTop = 0;

      ui.box.textContent = '';
      c.nodes = {};
      c.limit = c.io ? COL_BATCH : Infinity;
    }

    colClass(ui.box, mode === 'home' ? 'slbc-home' : mode === 'grid' ? 'slbc-grid' : 'slbc-grid slots');

    var list = mode === 'home' ? colHomeList(c) : colGridList(c, mode === 'slots');
    var hasMore = drawList(c, ui.box, c.nodes, list, c.limit, mode === 'home' ? colBuildHome : colBuildTile, mode === 'home' ? colFillHome : colFillTile);
    var isEmpty = !list.some(function (entry) { return entry.on; });

    colShow(ui.more, hasMore);
    colShow(ui.empty, isEmpty);
    colText(ui.empty, isEmpty ? colEmptyText(c, mode) : '');

    // Watched again after each draw that left some unbuilt, so a marker still in view builds the next batch.
    if (hasMore && c.io) {
      c.io.unobserve(ui.more);
      c.io.observe(ui.more);
    }
  }

  function colEmptyText(c, mode) {
    if (!c.data.has) return say('homeLoading');
    if (c.query) return say('homeNoMatch');
    if (mode !== 'home') return say('colEmpty');
    if (c.homeScope === 'rot') return say('colNoRot');

    return say(c.homeScope === 'use' ? 'homeNone' : 'homeEmpty');
  }

  // One tile per kind of item, with the stacks' units summed and the soonest spoil time; or one per stack, sized to
  // the cells it takes.
  function colGridList(c, isSlots) {
    var storage = c.data.storages[c.view];
    var list = [];
    var byCfg = {};

    if (!storage) return list;

    storage.stacks.forEach(function (stack) {
      var cfg = String(stack[1]);
      var entry = isSlots ? null : byCfg[cfg];

      if (!entry) {
        var item = colItem(c, cfg);

        entry = { key: (isSlots ? 's' + stack[0] : 'c' + cfg), cfg: cfg, itemId: String(stack[0]), count: 0, hours: null, w: item[2], h: item[3], on: colMatches(c, cfg), isSlot: isSlots };
        list.push(entry);

        if (!isSlots) byCfg[cfg] = entry;
      }

      entry.count += stack[2];

      if (stack[3] != null && (entry.hours == null || stack[3] < entry.hours)) entry.hours = stack[3];
    });

    return list;
  }

  // A tile is four elements: the box, the icon, the count and the spoil tag.
  function colBuildTile(c, entry) {
    var doc = c.doc;
    var node = make(doc, 'div', 'slbc-it');

    node.__img = colImg(doc, node);
    node.__count = node.appendChild(make(doc, 'b'));
    node.__fresh = node.appendChild(make(doc, 'em'));
    node.setAttribute('data-act', 'tile');
    node.setAttribute('data-drag', 'item');
    node.setAttribute('data-key', entry.key);
    node.setAttribute('data-cfg', entry.cfg);

    return node;
  }

  function colFillTile(c, node, entry) {
    var item = colItem(c, entry.cfg);

    colAttr(node, 'data-id', c.view);
    colAttr(node, 'data-item', entry.itemId);
    colAttr(node, 'data-count', entry.isSlot ? entry.count : 0);
    colAttr(node.__img, 'src', colIconUrl(item[1]));
    colText(node.__count, entry.count > 1 ? entry.count : '');
    colText(node.__fresh, colFresh(entry.hours));
    colClass(node.__fresh, entry.hours != null && entry.hours < 0 ? 'bad' : '');
    colClass(node, 'slbc-it' + (c.need[entry.cfg] ? ' need' : '') + (colIsPicked(c, c.view, entry.key) ? ' sel' : ''));
    colStyle(node, 'gridColumn', entry.isSlot ? 'span ' + Math.max(1, entry.w) : '');
    colStyle(node, 'gridRow', entry.isSlot ? 'span ' + Math.max(1, entry.h) : '');
    colItemTip(node, entry.cfg, item[0], say('homeItemTip', entry.count, colName(c, c.view)));
  }

  // The Home list: the floor and each storage but the bag, with their items, for the station or everything; or Rotting soon, every
  // place with food that spoils within a month, soonest first.
  function colHomeList(c) {
    var d = c.data;
    var list = [];

    if (c.homeScope === 'rot') return colRotList(c);

    colPlaces(c).forEach(function (id) {
      var storage = d.storages[id];

      if (!storage || storage.isBag) return;

      var head = { key: 'g' + id, type: 'g', id: id, kinds: 0, on: false };
      var rows = [];
      var byCfg = {};

      storage.stacks.forEach(function (stack) {
        var cfg = String(stack[1]);
        var row = byCfg[cfg];

        if (c.homeScope === 'use' && !colItem(c, cfg)[4]) return;

        if (!row) {
          row = byCfg[cfg] = { key: 'r' + id + '|' + cfg, type: 'r', id: id, cfg: cfg, itemId: String(stack[0]), count: 0, hours: null, on: colMatches(c, cfg) };
          rows.push(row);

          if (row.on) head.kinds++;
        }

        row.count += stack[2];
      });

      head.on = head.kinds > 0;

      if (head.on || rows.length > 0) list.push(head);
      if (!c.folds[id]) Array.prototype.push.apply(list, rows);
    });

    return list;
  }

  function colRotList(c) {
    var d = c.data;
    var rows = [];
    var list = [];
    var heads = {};

    colPlaces(c).forEach(function (id) {
      var storage = d.storages[id];

      if (!storage) return;

      storage.stacks.forEach(function (stack) {
        if (stack[3] == null || stack[3] > COL_ROT_HOURS) return;

        var cfg = String(stack[1]);

        rows.push({ key: 't' + id + '|' + stack[0], type: 't', id: id, cfg: cfg, itemId: String(stack[0]), count: stack[2], hours: stack[3], on: colMatches(c, cfg) });
      });
    });

    rows.sort(function (a, b) { return a.hours - b.hours; });
    rows.forEach(function (row) {
      var label = rotGroup(row.hours);
      var head = heads[label];

      if (!head) {
        head = heads[label] = { key: 'h' + label, type: 'h', label: label, kinds: 0, on: false };
        list.push(head);
      }

      if (row.on) {
        head.on = true;
        head.kinds++;
      }

      list.push(row);
    });

    return list;
  }

  function colBuildHome(c, entry) {
    var doc = c.doc;
    var node;

    if (entry.type === 'g' || entry.type === 'h') {
      node = make(doc, 'div', 'slbc-hg');
      node.__fold = node.appendChild(make(doc, 'span'));
      node.__img = colImg(doc, node);
      node.__name = node.appendChild(make(doc, 'span'));
      node.__count = node.appendChild(make(doc, 'small'));
      node.__open = colButton(doc, node, 'slbc-btn', 'open');

      if (entry.type === 'g') {
        node.setAttribute('data-act', 'fold');
        node.setAttribute('data-id', entry.id);
        node.__open.setAttribute('data-id', entry.id);
      }

      return node;
    }

    node = make(doc, 'div', 'slbc-hr');
    node.__img = colImg(doc, node);
    node.__name = node.appendChild(make(doc, 'span'));
    node.__count = node.appendChild(make(doc, 'b'));
    node.__tag = node.appendChild(make(doc, 'i'));
    node.setAttribute('data-act', 'row');
    node.setAttribute('data-drag', 'item');
    node.setAttribute('data-key', entry.key);
    node.setAttribute('data-id', entry.id);
    node.setAttribute('data-cfg', entry.cfg);

    return node;
  }

  function colFillHome(c, node, entry) {
    if (entry.type === 'g' || entry.type === 'h') {
      var isStorage = entry.type === 'g';

      colShow(node.__fold, isStorage);
      colShow(node.__img, isStorage);
      colShow(node.__open, isStorage && entry.id !== c.data.floor);
      colText(node.__fold, isStorage ? (c.folds[entry.id] ? '\u25b8' : '\u25be') : '');
      colText(node.__name, isStorage ? colName(c, entry.id) : entry.label);
      colText(node.__count, say('homeItems', entry.kinds));

      if (!isStorage) return;

      colAttr(node.__img, 'src', colStorageIcon(c, entry.id));
      colText(node.__open, say('homeOpen'));

      return;
    }

    var item = colItem(c, entry.cfg);
    var isRot = entry.type === 't';
    var isUsed = colIsUsed(c, entry.id, entry.cfg);

    colAttr(node, 'data-item', entry.itemId);
    colAttr(node, 'data-count', 0);
    colAttr(node.__img, 'src', colIconUrl(item[1]));
    colText(node.__name, item[0]);
    colText(node.__count, TIMES + entry.count);
    colText(node.__tag, isRot ? colFresh(entry.hours) + DOT + colName(c, entry.id) : say(isUsed ? 'tagUse' : 'tagBag'));
    colClass(node.__tag, isRot ? (entry.hours < 0 ? 'bad' : '') : isUsed ? 'use' : '');
    colClass(node, 'slbc-hr' + (c.need[entry.cfg] ? ' need' : '') + (colIsPicked(c, entry.id, entry.key) ? ' sel' : ''));
    colItemTip(node, entry.cfg, item[0], say('homeItemTip', entry.count, colName(c, entry.id)));
  }

  // ---- The foot: the put-away buttons, or the picked item ----

  function colDrawFoot(c) {
    var ui = c.ui;
    var floor = c.data.storages[c.data.floor];
    var onFloor = floor ? floor.stacks.length : 0;
    var picked = c.picked;

    colShow(ui.acts, !picked);
    colShow(ui.note, !picked);
    colShow(ui.pick, !!picked);
    colText(ui.goBag, say('goBag'));
    colTip(ui.goBag, say('putAwayBag'));
    colText(ui.goFloor, say('goFloor') + (onFloor ? ' ' + onFloor : ''));
    colClass(ui.goFloor, 'slbc-btn' + (onFloor ? '' : ' nil'));
    colTip(ui.goFloor, say('putAwayFloor'));
    colText(ui.fill, say('colFill'));
    colTip(ui.fill, say('fillTip'));
    colText(ui.note, say('colHint'));

    if (!picked) return;

    var item = colItem(c, picked.cfg);
    var where = colPlaces(c).filter(function (id) { return colUnits(c, id, picked.cfg) > 0; }).map(function (id) {
      return say('homeItemTip', colUnits(c, id, picked.cfg), colName(c, id));
    });

    colAttr(ui.pickImg, 'src', colIconUrl(item[1]));
    colText(ui.pickName, item[0]);
    colText(ui.pickWhere, where.join(' / '));
    colShow(ui.use, !!item[4] || picked.from === c.data.floor);
    colText(ui.use, say(colIsUsed(c, picked.from, picked.cfg) ? 'tagUse' : 'tagBag'));
    colText(ui.moveTo, say('colMoveTo'));
    colText(ui.clear, TIMES);
    colTip(ui.clear, say('colClearTip'));
  }

  // ---- Move to ----

  function colBuildMenu(c) {
    var doc = c.doc;
    var menu = { root: make(doc, 'div', 'slbc-menu') };
    var head = menu.root.appendChild(make(doc, 'div', 'slbc-mh'));

    menu.title = head.appendChild(make(doc, 'h3'));
    menu.one = colButton(doc, head, 'slbc-btn', 'one');
    menu.amount = head.appendChild(make(doc, 'input', 'slbc-amt'));
    menu.amount.setAttribute('data-act', 'amount');
    menu.amount.setAttribute('type', 'number');
    menu.amount.setAttribute('min', '1');
    menu.all = colButton(doc, head, 'slbc-btn', 'all');
    menu.shut = colButton(doc, head, 'slbc-btn', 'shut');
    menu.list = menu.root.appendChild(make(doc, 'div', 'slbc-pl'));
    menu.empty = menu.root.appendChild(make(doc, 'div', 'slbc-empty'));
    c.ui.pane.appendChild(menu.root);

    return menu;
  }

  function colDrawMenu(c) {
    var m = c.menu;
    var ui = c.ui;

    if (!m) {
      if (ui.menu) colShow(ui.menu.root, false);

      return;
    }

    var menu = ui.menu || (ui.menu = colBuildMenu(c));
    var item = colItem(c, m.cfg);
    var rows = (m.list || []).filter(function (row) { return !!c.data.storages[row[0]]; }).map(function (row) {
      return { key: row[0], rank: row[1], number: row[2], on: true };
    });

    // The game picks a floor stack up whole, so there is no amount to choose.
    var isWhole = m.from === c.data.floor;

    colShow(menu.root, true);
    colShow(menu.one, !isWhole);
    colShow(menu.amount, !isWhole);
    colText(menu.title, say('colMoveTo') + DOT + item[0]);
    colText(menu.one, say('colOne'));
    colClass(menu.one, 'slbc-btn' + (m.amount === 'one' ? ' on' : ''));
    colText(menu.all, say('colAll', colUnits(c, m.from, m.cfg)));
    colClass(menu.all, 'slbc-btn' + (m.amount === 'all' ? ' on' : ''));
    colClass(menu.amount, 'slbc-amt' + (m.amount === 'typed' ? ' on' : ''));
    colAttr(menu.amount, 'title', say('colAmountTip'));
    colText(menu.shut, TIMES);
    drawList(c, menu.list, c.menuNodes, rows, Infinity, colBuildPlace, colFillPlace);
    colShow(menu.empty, !m.list);
    colText(menu.empty, say('homeLoading'));
  }

  function colBuildPlace(c, entry) {
    var doc = c.doc;
    var node = make(doc, 'div', 'slbc-pr');

    node.__img = colImg(doc, node);
    node.__name = node.appendChild(make(doc, 'span'));
    node.__note = node.appendChild(make(doc, 'em'));
    node.setAttribute('data-act', 'place');
    node.setAttribute('data-id', entry.key);

    return node;
  }

  function colFillPlace(c, node, entry) {
    var note = entry.rank === 3 ? say('colTagged') : entry.rank === 2 ? say('colHas', entry.number) : entry.rank === 1 ? (entry.number > 0 ? say('colFree', entry.number) : '') : say('colFull');

    colAttr(node.__img, 'src', colStorageIcon(c, entry.key));
    colText(node.__name, colName(c, entry.key));
    colText(node.__note, note);
    colClass(node, 'slbc-pr' + (entry.rank > 1 ? ' best' : '') + (entry.rank === 0 ? ' off' : ''));
  }

  function colMenu(c, cfg, from) {
    c.menu = { cfg: cfg, from: from, amount: 'all', typed: 0, list: null };

    if (c.ui.menu) c.ui.menu.amount.value = '';

    send('ranks|' + cfg + '|' + from);
    colDirty(c, 'menu');
  }

  function colMoveTo(c, to) {
    var m = c.menu;
    var row = m && (m.list || []).filter(function (place) { return place[0] === to; })[0];

    if (!row || row[1] === 0) return;

    var amount = m.amount === 'one' ? 1 : m.amount === 'all' ? 0 : m.typed;

    if (m.amount === 'typed' && !(amount > 0)) return;
    if (amount >= colUnits(c, m.from, m.cfg)) amount = 0;

    sendAction('move|' + m.cfg + '|' + m.from + '|' + to + '|' + amount);
    c.menu = null;
    colDirty(c, 'menu');
  }

  // ---- Choosing ----

  function colOpen(c, id) {
    if (id === c.view || (id !== 'home' && !c.data.storages[id])) return;

    c.view = id;
    c.menu = null;
    c.isReset = true;
    colDirty(c, 'rail head body menu');
  }

  // pick: { from, key, cfg, itemId }, or null to put it down. The hub hears of a change of item, not of place.
  function colPick(c, pick) {
    var old = c.picked;

    if (!pick && !old) return;
    if (pick && old && pick.from === old.from && pick.key === old.key) return;

    c.picked = pick;
    colDirty(c, 'rail body foot');

    if (old && pick && old.cfg === pick.cfg) return;

    try {
      if (c.options.onPick) c.options.onPick(pick ? Number(pick.cfg) : 0, pick ? colItem(c, pick.cfg)[0] : '');
    } catch (e) {}
  }

  function colPickOf(node) {
    return { from: node.getAttribute('data-id'), key: node.getAttribute('data-key'), cfg: node.getAttribute('data-cfg'), itemId: node.getAttribute('data-item'), count: Number(node.getAttribute('data-count')) || 0 };
  }

  // ---- Using an item, the way the Home tab does ----

  // The Home tab's code reads the station from home, so the column's page is made home's.
  function colBind(c) {
    if (home.doc === c.doc && home.station === c.station) return;

    dropHome();
    home.station = c.station;
    home.frame = c.frame;
    home.doc = c.doc;
    home.askedAt = Date.now();
  }

  // A usable item goes into the station one unit at a time, or with the station's own click on the tab that shows it.
  // Anything else, or an item in a storage the page has no tab for, is taken into the bag.
  function colUse(c, owner, cfg, itemId) {
    var isUsable = !!colItem(c, cfg)[4];
    var isBag = owner === c.data.bag;

    colBind(c);

    var isReachable = isBag || tabOwners().indexOf(owner) >= 0;
    var container = isUsable && isReachable ? stationContainer() : null;

    if (container) send('putOne|' + cfg + '|' + owner + '|' + container);
    else if (isUsable && isReachable) colWhenShown(c, owner, function () { clickInStation(itemId); });
    else if (!isBag) send('takeOne|' + cfg + '|' + owner);

    askStationSoon();
  }

  // Shows owner's tab in the page underneath, then runs fn. At the workbench the bag is tab 0, which has no owner.
  function colWhenShown(c, owner, fn) {
    var isBenchBag = c.station.model === 'tooltable' && owner === c.data.bag;
    var startedAt = Date.now();

    function isShown() {
      return isBenchBag ? pageGlobal(c.win, 'activeLeftTab') === 0 : activeOwner() === owner;
    }

    colBind(c);
    home.switchingUntil = startedAt + TAB_WAIT_MS;

    if (!isShown()) {
      if (isBenchBag) {
        var switchLeftTab = pageGlobal(c.win, 'switchLeftTab');
        var core = pageCore();

        if (typeof switchLeftTab === 'function') switchLeftTab(0);
        else if (core) core.UnitySendEvent('TAB_SWITCH', { tab: 0 });
      } else {
        switchTab(owner);
      }
    }

    (function runWhenShown() {
      if (col !== c) return;
      if (isShown()) return fn();
      if (Date.now() - startedAt < TAB_WAIT_MS) setTimeout(runWhenShown, TAB_POLL_MS);
    })();
  }

  // The game's Sort button, which sorts the tab the page shows.
  function colSort(c) {
    var owner = c.view;

    if (owner === 'home' || !colCanReach(c, owner)) return;

    colWhenShown(c, owner, function () {
      var core = pageCore();

      if (core) core.UnitySendEvent('SORT_BAG');
      askStationSoon();
    });
  }

  // Dropping one storage's row on another's puts it in that place, through the page's own reorder event. The game keeps
  // the order and the column shows it once the plugin sends the new one.
  function colReorder(c, moved, onto) {
    var list = c.data.order.filter(function (id) { return id !== c.data.bag; });
    var from = list.indexOf(moved);
    var at = list.indexOf(onto);

    if (from < 0 || at < 0 || from === at) return;

    list.splice(from, 1);
    list.splice(at, 0, moved);
    colBind(c);

    var core = pageCore();

    if (core) core.UnitySendEvent('TAB_REORDER', { moved: moved, prev: list[at - 1] || '0', next: list[at + 1] || '0' });

    askStationSoon();
  }

  // ---- Events: one listener per kind on the column ----

  function colEvent(c, type, e) {
    var target = e.target;
    var node = target && target.closest ? target.closest('[data-act]') : null;
    var act = node && c.ui.root.contains(node) ? node.getAttribute('data-act') : '';

    switch (type) {
      case 'click':
        if (c.swallow) {
          c.swallow = false;

          return;
        }

        colClick(c, act, node);
        break;
      case 'dblclick':
        if (act === 'tile' || act === 'row') {
          var pick = colPickOf(node);

          colUse(c, pick.from, pick.cfg, pick.itemId);
        }
        break;
      case 'contextmenu':
        if (act !== 'tile' && act !== 'row') return;

        if (e.preventDefault) e.preventDefault();

        colPick(c, colPickOf(node));
        colMenu(c, node.getAttribute('data-cfg'), node.getAttribute('data-id'));
        break;
      case 'pointerdown':
        colHideTip(c);
        colPress(c, e);
        break;
      case 'input':
        colInput(c, act, target);
        break;
      case 'keydown':
        if (target && target.tagName === 'INPUT') {
          if (e.key === 'Escape') target.blur();
          if (e.stopPropagation) e.stopPropagation();
        }
        break;
      case 'focusin':
      case 'focusout':
        colTyping(c, type === 'focusin' && !!target && target.tagName === 'INPUT');
        break;
      case 'mouseover':
        colOver(c, target);
        break;
      case 'mouseout':
        if (!e.relatedTarget || !c.ui.root.contains(e.relatedTarget)) colHideTip(c);
        break;
    }
  }

  function colClick(c, act, node) {
    var m = c.menu;

    switch (act) {
      case 'rail':
        colOpen(c, node.getAttribute('data-id'));
        break;
      case 'open':
        colOpen(c, node.getAttribute('data-id'));
        break;
      case 'fold':
        c.folds[node.getAttribute('data-id')] = !c.folds[node.getAttribute('data-id')];
        colDirty(c, 'body');
        break;
      case 'tile':
      case 'row':
        colPick(c, colPickOf(node));
        break;
      case 'merge':
        c.isMerged = !c.isMerged;
        colDirty(c, 'head body');
        break;
      case 'sort':
        colSort(c);
        break;
      case 'scope':
        c.homeScope = node.getAttribute('data-scope');
        c.isReset = true;
        colDirty(c, 'head body');
        break;
      case 'bag':
        sendAction('putAwayBag');
        break;
      case 'floor':
        sendAction('putAwayFloor');
        break;
      case 'fill':
        flushPendingKeeps();
        sendAction('keepFill');
        break;
      case 'use':
        if (c.picked) colUse(c, c.picked.from, c.picked.cfg, c.picked.itemId);
        break;
      case 'moveto':
        if (c.picked) colMenu(c, c.picked.cfg, c.picked.from);
        break;
      case 'clear':
        colPick(c, null);
        break;
      case 'one':
      case 'all':
        if (!m) return;

        m.amount = act;
        colDirty(c, 'menu');
        break;
      case 'place':
        colMoveTo(c, node.getAttribute('data-id'));
        break;
      case 'shut':
        c.menu = null;
        colDirty(c, 'menu');
        break;
    }
  }

  // Search shows and hides what is built; it builds only matches that were never drawn.
  function colInput(c, act, target) {
    if (act === 'search') {
      var query = String(target.value || '').trim().toLowerCase();

      if (query === c.query) return;

      c.query = query;
      colDirty(c, 'rail body');
    } else if (act === 'amount' && c.menu) {
      c.menu.amount = 'typed';
      c.menu.typed = Math.floor(Number(target.value)) || 0;
      colDirty(c, 'menu');
    }
  }

  // The game's hotkeys must not see typing in the column's fields.
  function colTyping(c, isTyping) {
    if (isTyping === c.isTyping) return;

    c.isTyping = isTyping;
    send(isTyping ? 'focus|1' : 'focus|0');
  }

  function colOver(c, node) {
    var target = tipTarget(c.doc, node);

    if (target === c.tip.shown) return;

    colHideTip(c);
    c.tip.shown = target;

    if (target) {
      c.tip.timer = setTimeout(function () {
        c.tip.timer = 0;

        if (col === c) showTip(c.doc, target);
      }, TIP_DELAY_MS);
    }
  }

  function colHideTip(c) {
    clearTimeout(c.tip.timer);
    c.tip.timer = 0;
    c.tip.shown = null;
    hideTip(c.doc);
  }

  // ---- Dragging: listened for on the page only from a press until the button comes up ----

  function colPress(c, e) {
    var node = e.target && e.target.closest ? e.target.closest('[data-drag]') : null;

    c.swallow = false;

    if (e.button || !node || !c.ui.root.contains(node) || c.press) return;

    c.press = { x: e.clientX, y: e.clientY, node: node, kind: node.getAttribute('data-drag'), move: null, up: null };
    c.press.move = function (ev) { colDragMove(c, ev); };
    c.press.up = function (ev) { colDragEnd(c, ev); };
    colListen(c, c.doc, 'pointermove', c.press.move);
    colListen(c, c.doc, 'pointerup', c.press.up);
  }

  function colDragMove(c, e) {
    var press = c.press;

    if (!press) return;

    if (!c.drag) {
      if (Math.abs(e.clientX - press.x) + Math.abs(e.clientY - press.y) < COL_DRAG_PX) return;

      c.drag = { over: null, target: null, ghost: null };

      if (press.kind === 'item') {
        try {
          c.drag.target = c.options.dropTarget ? c.options.dropTarget() : null;
        } catch (err) {}

        var img = press.node.querySelector('img');

        c.drag.ghost = make(c.doc, 'img', 'slbc-ghost');
        c.drag.ghost.setAttribute('src', img ? img.getAttribute('src') || '' : '');
        c.doc.body.appendChild(c.drag.ghost);
      }
    }

    if (c.drag.ghost) c.drag.ghost.style.transform = 'translate(' + (e.clientX - 22) + 'px,' + (e.clientY - 22) + 'px)';

    var drop = colDropAt(c, e);

    if (drop === c.drag.over) return;
    if (c.drag.over) c.drag.over.classList.remove('over');
    if (drop) drop.classList.add('over');

    c.drag.over = drop;
  }

  // The column's storage row under the pointer, if any.
  function colDropAt(c, e) {
    var hit = c.doc.elementFromPoint ? c.doc.elementFromPoint(e.clientX, e.clientY) : null;
    var drop = hit && hit.closest ? hit.closest('[data-drop]') : null;

    return drop && c.ui.root.contains(drop) ? drop : null;
  }

  function colDragEnd(c, e) {
    var press = c.press;
    var drag = c.drag;

    colEndDrag(c);

    if (!press || !drag) return;

    // The click that ends a drag is not a pick.
    c.swallow = true;

    var drop = colDropAt(c, e);
    var hit = c.doc.elementFromPoint ? c.doc.elementFromPoint(e.clientX, e.clientY) : null;
    var to = drop ? drop.getAttribute('data-id') : null;

    if (press.kind === 'rail') {
      if (to) colReorder(c, press.node.getAttribute('data-id'), to);

      return;
    }

    var pick = colPickOf(press.node);

    if (to && to !== pick.from) sendAction('move|' + pick.cfg + '|' + pick.from + '|' + to + '|' + pick.count);
    else if (!to && drag.target && hit && drag.target.contains(hit)) colUse(c, pick.from, pick.cfg, pick.itemId);
  }

  function colEndDrag(c) {
    var press = c.press;
    var drag = c.drag;

    c.press = null;
    c.drag = null;

    if (press) {
      colUnlisten(c, c.doc, 'pointermove', press.move);
      colUnlisten(c, c.doc, 'pointerup', press.up);
    }

    if (!drag) return;
    if (drag.over) drag.over.classList.remove('over');

    removeNode(drag.ghost);
  }

  window.__storagehub = { open: open, setData: setData, close: close, status: status, catalog: catalog, station: station, openPop: openPop, closePop: shutPop, live: live, column: column, ranks: ranks, bagColumn: bagColumn };

  // The station check starts first, so a HUD button that cannot be added costs only the button.
  withToolkit(function (toolkit) {
    etk = toolkit;
    setInterval(pollStations, 400);
    addHud();
  });
  send('ready');
})();
