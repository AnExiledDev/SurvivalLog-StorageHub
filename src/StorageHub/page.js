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
  var TIP_STYLE = 'position:fixed;z-index:2147483600;display:none;max-width:320px;padding:8px 12px;border-radius:8px;border:1px solid #5a4d3e;background:#0f0c0a;font-family:"Microsoft YaHei","PingFang SC",sans-serif;font-size:13px;line-height:1.45;color:#f4efe6;white-space:pre-line;text-align:left;pointer-events:none';
  var TIP_TITLE_STYLE = 'display:block;margin-bottom:2px;font-size:14px;font-weight:700;color:#ffc933';
  var KIND_WORD = { storage: 'kindStorage', basket: 'kindBasket' };
  var BUSY_TIMEOUT_MS = 5000;

  var TIMES = '\u00d7';
  var MINUS = '\u2212';
  var MAX_KEEP = 9999;
  // A run of +/- clicks is saved once, this long after the last one.
  var KEEP_SAVE_DELAY_MS = 350;

  // view is 'items', 'rot' (Rotting soon) or 'keep' (Keep in bag).
  // data is what the plugin last sent, apart from the items, which are kept by id. visible is the list being shown,
  // found how long it is and drawn how much of it has rows. at is the place open under "Where it is", and moves where
  // the picked item can go from there.
  var state = {
    data: { storages: [], rot: [], keep: { on: true, rows: [] }, cats: {}, weight: null, canSplit: true },
    items: {}, places: {}, sorted: null, visible: [], found: 0, drawn: 48,
    isOpen: false, view: 'items', query: '', place: null, cat: null, sort: 'name', selected: null, at: null, moves: null,
    catalog: [], isCatalogAsked: false, addQuery: '', addsDrawn: 48, addsFound: 0
  };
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
    hintBag: 'These are in your bag now. Type a name above to search every item in the game.',
    hintAll: 'Every item in the game',
    hintLoading: 'Items you own (the full item list is still loading)',
    inBag: '{0} in bag',
    keeping: 'Keeping {0}',
    addKeep: '+ Keep',
    addKeepTip: 'Add to the keep list and keep {0} in your bag',
    nothingSpoils: 'Nothing here spoils.',
    weight: 'Bag weight',
    sortName: 'Name',
    sortCount: 'Amount',
    sortSoon: 'Spoils first',
    pickUp: 'Pick up',
    pickUpTip: 'Pick all of this item up off the floor and put it in your bag',
    spoilsIn: 'Spoils in {0}',
    amountOf: '{0} of {1}',
    nowhereToMove: 'You have no other storage at home to move this to.',
    pickItem: 'Pick an item on the left.',
    itemsView: 'Items',
    goBag: 'Put bag away',
    goFloor: 'Put floor away',
    allPlaces: 'All places',
    totalPlaces: '{1} in total, in {0} places',
    'totalPlaces.one': '{1} in total, in one place',
    whereIs: 'Where it is',
    rotSpoiled: 'Spoiled',
    rotDay: 'Under a day',
    rotWeek: 'This week',
    rotLater: 'Later',
    takeAll: 'Take all into bag',
    putAwayTag: 'Put away by tag',
    putAway: 'Put away',
    take: 'Take',
    kindStorage: 'Storage',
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
    amountTip: 'Drag to pick how many',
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

  var DOT = ' \u00b7 ';
  var DAY_HOURS = 24;
  var WEEK_HOURS = 168;

  // ---- The window ----

  // The shared look is Exiled's Toolkit's (ExiledLook); these are only the parts Storage Hub adds to it.
  var CSS = [
    '#sh-root{z-index:2147483000}',
    '.sh-win{width:min(1400px,96vw);height:min(800px,92vh)}',
    '.sh-win .ex-tabs{align-self:stretch;align-items:center;background:transparent}',
    '.sh-win .ex-head .ex-tab{flex:none;padding:0 14px;border-radius:8px 8px 0 0}',
    '.sh-win .ex-side{width:236px}',
    '.sh-win .ex-det{width:372px}',
    '.sh-win .ex-row.on{background:#51442f}',
    '.sh-win .ex-row.on:hover{background:#5a4b34}',
    '.sh-pic{position:relative;display:flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;color:#a9a196;font-size:16px;font-weight:700}',
    '.sh-pic img{width:100%;height:100%;object-fit:contain}',
    '.sh-pic svg{width:22px;height:22px}',
    '.sh-pic.s28{width:28px;height:28px}',
    '.sh-pic.s60{width:60px;height:60px;font-size:28px}',
    '.sh-win .ex-find svg{flex:none;width:16px;height:16px;color:#a9a196}',
    '.sh-place{margin-bottom:4px}',
    '.sh-place .ex-two>*{white-space:normal;overflow-wrap:anywhere}',
    '.sh-place .ex-bar{margin-top:3px}',
    '.sh-load{padding:0 8px 4px 0}',
    '.sh-load .ex-bar{height:6px}',
    '.sh-top{display:flex;align-items:center;gap:8px;padding-right:8px}',
    '.sh-top .ex-find{flex:1;margin:0}',
    '.sh-top .ex-chips{padding:0;flex-wrap:nowrap}',
    '.sh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(136px,1fr));gap:8px;padding-bottom:10px}',
    '.sh-tile{position:relative;display:flex;flex-direction:column;align-items:center;min-height:138px;padding:8px 6px 6px;text-align:center}',
    '.sh-tile .sh-pic{width:60px;height:60px;font-size:26px}',
    '.sh-tname{width:100%;margin-top:4px;font-weight:700;line-height:1.2;overflow-wrap:anywhere}',
    '.sh-twhere{width:100%;margin-top:auto;padding-top:3px;color:#a9a196;font-size:12px;line-height:1.25;overflow-wrap:anywhere}',
    '.sh-count{position:absolute;right:6px;top:50px;padding:0 6px;border-radius:7px;background:#0f0c0a;font-size:14px;font-weight:700;line-height:20px}',
    '.sh-left{position:absolute;left:6px;top:6px;padding:0 6px;border-radius:7px;background:#0f0c0a;color:#a9a196;font-size:11px;font-weight:700;line-height:17px}',
    '.sh-left:empty{display:none}',
    '.sh-bell{position:absolute;right:4px;top:4px;display:flex;align-items:center;gap:3px;height:22px;padding:0 5px;border:0;border-radius:7px;background:#40372d;color:#d9cfc0;font:inherit;font-size:11px;font-weight:700;cursor:pointer;visibility:hidden}',
    '.sh-bell svg{width:13px;height:13px}',
    '.sh-bell b:empty{display:none}',
    '.sh-tile:hover .sh-bell,.sh-bell.on{visibility:visible}',
    '.sh-bell:hover{background:#5a4d3e}',
    '.sh-bell.on{background:#51442f;color:#ffc933}',
    '.sh-group{padding:8px 0 6px}',
    '.sh-rows{display:flex;flex-direction:column;gap:4px;padding-bottom:6px}',
    '.sh-rows .ex-two>*,.sh-body .ex-two>*{white-space:normal;overflow-wrap:anywhere}',
    '.sh-num{min-width:34px;flex:none;font-size:15px;text-align:right}',
    '.sh-time{min-width:78px;flex:none;color:#a9a196;font-weight:700;text-align:right}',
    '.sh-held{max-width:260px;margin-top:4px}',
    '.sh-stored{flex:none;max-width:130px;color:#a9a196;font-size:12px;text-align:right}',
    '.sh-body{display:flex;flex-direction:column;gap:10px;padding:12px 8px 12px 12px}',
    '.sh-pad{display:flex;flex-direction:column;flex:none;gap:6px;padding:12px 12px 0}',
    '.sh-pad .ex-find{margin:0}',
    '.sh-acts{display:flex;flex-wrap:wrap;gap:8px}',
    '.sh-acts .ex-go{flex:1 1 auto}',
    '.sh-box{padding:8px 10px;border-radius:10px;background:#211b16}',
    '.sh-box .ex-line{min-height:28px}',
    '.ex-main .sh-box{margin-right:8px}',
    '.sh-amount{width:58px;text-align:center}',
    '.sh-amount::-webkit-inner-spin-button{display:none}',
    '.sh-loc{margin-bottom:4px;border-radius:8px;background:#1b1612}',
    '.sh-loc .ex-row{background:transparent}',
    '.sh-loc .ex-row.act:hover{background:#352d25}',
    '.sh-fold{padding:4px 8px 8px}',
    '.sh-slide{display:flex;align-items:center;gap:8px;padding-bottom:8px}',
    '.sh-slide input{flex:1;min-width:0;height:18px;margin:0;accent-color:#ffc933;cursor:pointer}',
    '.sh-slide b{flex:none;color:#d9cfc0}',
    '.sh-to{display:flex;align-items:center;gap:8px;width:100%;min-height:34px;margin-top:4px;padding:3px 8px;border:0;border-radius:8px;background:#2c251e;color:#f4efe6;font:inherit;text-align:left;cursor:pointer}',
    '.sh-to:hover{background:#40372d}',
    '.sh-to span{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.sh-to small{flex:none;color:#a9a196;font-size:12px}'
  ].join('\n');

  var UI_SIZE_NAME = 'StorageHub';
  // How many tiles or rows a list starts with, and how many more each time its end comes near.
  var LIST_STEP = 48;
  var VIEWS = ['items', 'rot', 'keep'];
  var SORTS = [['name', 'sortName'], ['count', 'sortCount'], ['soon', 'sortSoon']];
  var ALMOST_FULL = 0.85;
  var BELL_PATH = 'M12 2a6 6 0 0 0-6 6v4l-2 3v1h16v-1l-2-3V8a6 6 0 0 0-6-6zm-2 16a2 2 0 0 0 4 0z';
  var FIND_PATH = 'M10.5 3a7.5 7.5 0 1 0 4.7 13.3l4.3 4.2 1.4-1.4-4.2-4.3A7.5 7.5 0 0 0 10.5 3zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z';
  var PLACE_PATHS = {
    all: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
    bag: 'M9 6V5a3 3 0 0 1 6 0v1h1a3 3 0 0 1 3 3v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9a3 3 0 0 1 3-3zm2 0h2V5a1 1 0 0 0-2 0zm-3 7v5h8v-5z',
    storage: CHEST_PATH,
    drawer: 'M4 4h16v7H4zm0 9h16v7H4zm6-6v2h4V7zm0 9v2h4v-2z',
    basket: 'M7 9 11 3l1.6 1L9.300 9h5.4L11.400 4 13 3l4 6h4v2h-1l-2 10H6L4 11H3V9z',
    drone: 'M3 5h7v2H7.500v2H10l1-1h2l1 1h2.500V7H14V5h7v2h-2.500v3L16 13v4h-2v-3h-4v3H8v-4l-2.500-3V7H3z',
    floor: 'M3 17h18v3H3zm5-9h8v7H8z'
  };
  var compareNames = new Intl.Collator().compare;
  // Pictures that did not load, by path, so the letter is shown from then on.
  var brokenPictures = {};

  function look() {
    return window.ExiledLook;
  }

  function put(parent) {
    for (var i = 1; i < arguments.length; i++) parent.appendChild(arguments[i]);

    return parent;
  }

  function act(node, action, args) {
    look().attr(node, 'data-act', action);
    look().attr(node, 'data-args', args);

    return node;
  }

  function svg(path) {
    var holder = el('div');

    holder.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="' + path + '"/></svg>';

    return holder.firstChild;
  }

  function pic(className) {
    var node = el('div', 'sh-pic' + (className ? ' ' + className : ''));

    node.shImg = el('img');
    node.shLetter = el('span');

    return put(node, node.shImg, node.shLetter);
  }

  // An item's picture, or the first letter of its name without one.
  function drawPic(node, item) {
    var src = item.icon && !brokenPictures[item.icon] ? item.icon : '';

    look().img(node.shImg, src);
    look().text(node.shLetter, src ? '' : String(item.name || '?').charAt(0).toUpperCase());
  }

  // A place's picture: the furniture's picture, or a drawn sign for its kind.
  function placePic(className) {
    var node = el('div', 'sh-pic' + (className ? ' ' + className : ''));

    node.shImg = el('img');
    node.shSign = el('span');

    return put(node, node.shImg, node.shSign);
  }

  function drawPlacePic(node, place) {
    var src = place.icon && !brokenPictures[place.icon] ? place.icon : '';
    var sign = src ? '' : place.drone ? 'drone' : PLACE_PATHS[place.kind] ? place.kind : 'storage';

    look().img(node.shImg, src);

    if (node.shSignName === sign) return;

    node.shSignName = sign;
    node.shSign.textContent = '';

    if (sign) node.shSign.appendChild(svg(PLACE_PATHS[sign]));
  }

  function find(key) {
    var box = el('div', 'ex-find');
    var field = el('input');

    field.type = 'text';
    field.setAttribute('data-find', key);
    box.shField = field;

    return put(box, svg(FIND_PATH), field);
  }

  function build() {
    if (ui && document.body.contains(ui.root)) return;

    var made = { root: el('div', 'ex-mask ex-ui'), win: el('div', 'ex-win sh-win unity-interactive') };

    made.root.id = 'sh-root';
    made.root.style.display = 'none';
    put(made.root, made.win);
    ui = made;
    buildHead();
    buildSide();
    buildMain();
    buildDetail();
    buildFoot();
    put(ui.win, ui.head, put(el('div', 'ex-cols'), ui.side, ui.main, ui.det), ui.foot);
    document.body.appendChild(ui.root);
    look().dress(document);
    addPanelStyle();
    // The mask fills the screen at any size, so the window on it is what follows the UI size and has to fit.
    uiSize(ui.root, { mod: UI_SIZE_NAME, fit: ui.win });
    listen(ui.root);
    watchTips(document, ui.root);
  }

  function buildHead() {
    ui.sub = el('div', 'ex-sub');
    ui.tabs = el('div', 'ex-tabs');
    ui.x = act(el('button', 'ex-x', TIMES), 'close');
    ui.head = put(el('div', 'ex-head'), put(el('div', 'ex-logo'), svg(CHEST_PATH)), put(el('div'), el('div', 'ex-title', 'Storage Hub'), ui.sub), el('div', 'ex-gap'), ui.tabs, ui.x);
  }

  function buildSide() {
    ui.loadName = el('span');
    ui.loadText = el('b');
    ui.loadBar = put(el('div', 'ex-bar'), el('i'));
    ui.load = put(el('div', 'sh-load'), put(el('div', 'ex-line'), ui.loadName, ui.loadText), ui.loadBar);
    ui.places = el('div', 'ex-scroll');
    ui.side = put(el('div', 'ex-side'), ui.load, ui.places);
  }

  function buildMain() {
    var box = find('items');

    ui.search = box.shField;
    ui.sorts = el('div', 'ex-chips');
    ui.top = put(el('div', 'sh-top'), box, ui.sorts);
    ui.cats = el('div', 'ex-chips');
    ui.banner = el('div', 'sh-box ex-warn');
    ui.fillText = el('span');
    ui.fillGo = act(el('button', 'ex-go'), 'keepFill');
    ui.fill = put(el('div', 'sh-box'), put(el('div', 'ex-line'), ui.fillText, ui.fillGo));
    ui.note = el('div', 'ex-note');
    ui.grid = el('div', 'sh-grid');
    ui.rot = el('div');
    ui.kept = el('div', 'sh-rows');
    ui.list = put(el('div', 'ex-scroll'), ui.note, ui.grid, ui.rot, ui.kept);
    ui.main = put(el('div', 'ex-main'), ui.top, ui.cats, ui.banner, ui.fill, ui.list);
    ui.listGrow = look().grow(ui.list, function () {
      if (!state.isOpen || state.drawn >= state.found) return;

      state.drawn += LIST_STEP;
      renderList();
      ui.listGrow.again();
    });
  }

  function buildDetail() {
    ui.det = el('div', 'ex-det');
    buildItemDetail();
    buildKeepAdd();
    put(ui.det, ui.item, ui.addTop, ui.adds);
  }

  function buildItemDetail() {
    ui.plate = pic('s60');
    ui.name = el('div', 'ex-name');
    ui.total = el('div', 'ex-soft');
    ui.spoils = el('span', 'ex-pill');
    ui.takeAll = el('button', 'ex-go');
    ui.putAway = el('button', 'ex-go alt');
    ui.keepLabel = el('span');
    ui.keepAdd = el('button', 'ex-btn');
    ui.keepStep = stepper();
    ui.keepDrop = act(el('button', 'ex-btn danger', TIMES), 'keepRemove');
    ui.whereIs = el('div', 'ex-h');
    ui.noSplit = el('div', 'ex-soft');
    ui.locs = el('div');
    ui.pick = el('div', 'ex-note');
    ui.itemParts = put(el('div', 'sh-body'),
      put(el('div', 'ex-dtop'), put(el('div', 'ex-plate'), ui.plate), put(el('div', 'ex-two'), ui.name, ui.total, ui.spoils)),
      put(el('div', 'sh-acts'), ui.takeAll, ui.putAway),
      put(el('div', 'sh-box'), put(el('div', 'ex-line'), ui.keepLabel, ui.keepAdd, ui.keepStep, ui.keepDrop)),
      ui.whereIs, ui.noSplit, ui.locs);
    ui.item = put(el('div', 'ex-scroll'), ui.pick, ui.itemParts);
    ui.movesGrow = look().grow(ui.item, function () {
      if (!state.isOpen || !state.moves || state.moves.drawn >= (state.moves.list || []).length) return;

      state.moves.drawn += LIST_STEP;
      renderDetail();
      ui.movesGrow.again();
    });
  }

  function buildKeepAdd() {
    var box = find('adds');

    ui.addSearch = box.shField;
    ui.addTitle = el('div', 'ex-h');
    ui.addHint = el('div', 'ex-soft');
    ui.addTop = put(el('div', 'sh-pad'), ui.addTitle, box, ui.addHint);
    ui.addNote = el('div', 'ex-note');
    ui.addRows = el('div', 'sh-rows');
    ui.adds = put(el('div', 'ex-scroll'), put(el('div', 'sh-body'), ui.addNote, ui.addRows));
    ui.addsGrow = look().grow(ui.adds, function () {
      if (!state.isOpen || state.addsDrawn >= state.addsFound) return;

      state.addsDrawn += LIST_STEP;
      renderKeepAdd();
      ui.addsGrow.again();
    });
  }

  function buildFoot() {
    ui.status = el('div', 'ex-say');
    ui.closeKeys = el('span');
    ui.floorButton = act(el('button', 'ex-btn'), 'putAwayFloor');
    ui.bagButton = act(el('button', 'ex-go'), 'putAwayBag');
    ui.foot = put(el('div', 'ex-foot'), ui.status, ui.closeKeys, ui.floorButton, ui.bagButton);
  }

  function addPanelStyle() {
    withToolkit(function (toolkit) { toolkit.addStyle(document, 'sh-style', CSS); });
  }

  function listen(root) {
    root.addEventListener('click', onClick);
    // Clicks inside the window must not reach the game pages underneath; the mask itself closes nothing on purpose.
    root.addEventListener('mousedown', function (e) {
      isPointerDown = true;
      e.stopPropagation();
    });
    // The same function every build, so a rebuilt window does not add a second listener.
    document.addEventListener('mouseup', releasePointer, true);
    root.addEventListener('input', onInput);
    root.addEventListener('focusin', function (e) {
      if (!isTextBox(e.target)) return;

      send('focus|1');

      if (e.target.hasAttribute('data-keep')) e.target.select();
    });
    root.addEventListener('focusout', onLeave);
    root.addEventListener('keydown', onKey);
    // The arrow keys step a typed number like - and +; the mouse wheel does not, so scrolling the list cannot change it.
    root.addEventListener('wheel', function (e) {
      if (e.target === document.activeElement && e.target.hasAttribute('data-keep')) e.preventDefault();
    }, { passive: false });
    // Error events do not bubble, so they are caught on the way down.
    root.addEventListener('error', function (e) {
      var src = e.target && e.target.tagName === 'IMG' ? e.target.getAttribute('src') : null;

      if (!src || brokenPictures[src]) return;

      brokenPictures[src] = true;
      render();
    }, true);
  }

  function isTextBox(node) {
    return node.tagName === 'INPUT' && node.type !== 'range';
  }

  function onInput(e) {
    var field = e.target;
    var list = field.getAttribute('data-find');

    if (field.type === 'range') {
      takeAmounts[field.getAttribute('data-args')] = Number(field.value);
      renderDetail();
    } else if (list === 'items') {
      state.query = field.value;
      restart();
    } else if (list === 'adds') {
      state.addQuery = field.value;
      state.addsDrawn = LIST_STEP;
      ui.adds.scrollTop = 0;
      renderKeepAdd();
    }
  }

  // An amount is saved when its box is left rather than on every change. A button clicked to leave the box acts on top
  // of the typed amount, since the redraw waits for that click.
  function onLeave(e) {
    var field = e.target;

    if (!isTextBox(field)) return;

    send('focus|0');

    var id = field.getAttribute('data-keep');

    if (id == null) return;
    if (field.value !== '' && field.value !== field.shShown) recordKeep(id, Number(field.value));

    field.shShown = null;
    render();
  }

  // Enter saves an amount. Esc puts it back and closes the window, as Esc in a search box does.
  function onKey(e) {
    if (!isTextBox(e.target)) return;

    e.stopPropagation();

    if (e.key === 'Enter' && e.target.hasAttribute('data-keep')) e.target.blur();
    if (e.key !== 'Escape') return;

    putBackTypedAmount();
    send('close');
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

  // What a click does without asking the game for anything but a list; every other button is a move.
  var PAGE_ACTIONS = {
    close: function () { send('close'); },
    view: function (view) { showView(view); },
    item: function (id) {
      state.selected = id;
      openPlace(null);
      ui.item.scrollTop = 0;
      renderList();
      renderDetail();
    },
    place: function (id) {
      state.place = id || null;
      state.sorted = null;

      if (state.view === 'keep') showView('items');
      else restart();
    },
    cat: function (id) {
      state.cat = id || null;
      restart();
    },
    sort: function (sort) {
      state.sort = sort;
      state.sorted = null;
      restart();
    },
    loc: function (id) {
      openPlace(state.at === id ? null : id);
      renderDetail();
    }
  };

  function onClick(e) {
    var target = e.target.closest('[data-act]');

    if (!target || !ui.root.contains(target)) return;

    e.stopPropagation();

    var action = target.getAttribute('data-act');
    var args = target.getAttribute('data-args');
    var own = Object.prototype.hasOwnProperty.call(PAGE_ACTIONS, action) ? PAGE_ACTIONS[action] : Object.prototype.hasOwnProperty.call(KEEP_ACTIONS, action) ? KEEP_ACTIONS[action] : null;

    if (own) {
      own(args);

      return;
    }

    if (action === 'keepFill') flushPendingKeeps();

    // The item acted on stays the one shown, whatever the move does to the list.
    var item = state.view === 'keep' ? null : shownItem();

    if (item) state.selected = item.id;

    sendAction(args ? action + '|' + args : action);
  }

  function showView(view) {
    state.view = view;

    if (view === 'keep') askForCatalog();

    restart();
  }

  // The list from its top, with nothing picked, so the first item found is the one shown beside it.
  function restart() {
    state.drawn = LIST_STEP;
    state.selected = null;
    openPlace(null);
    ui.list.scrollTop = 0;
    ui.item.scrollTop = 0;
    render();
  }

  // Opens one place under "Where it is", with the amount to move and where it can go. The game answers with ranks().
  function openPlace(ownerId) {
    var item = ownerId == null ? null : shownItem();

    state.at = ownerId;
    state.moves = null;

    if (item) state.selected = item.id;
    if (!item || !canMoveFrom(storageOf(ownerId))) return;

    state.moves = { cfg: item.id, from: ownerId, list: null, drawn: LIST_STEP };
    askMoves();
  }

  function askMoves() {
    if (state.moves) send('ranks|' + state.moves.cfg + '|' + state.moves.from);
  }

  // The answer to askMoves. False when this window did not ask, so the bag column can have it.
  function takeMoves(data) {
    var moves = state.moves;

    if (!state.isOpen || !moves || !data || String(data.cfg) !== moves.cfg || String(data.from) !== moves.from) return false;

    moves.list = (data.list || []).map(function (row) { return { id: String(row[0]), rank: row[1], number: row[2] }; });
    renderDetail();

    return true;
  }

  function canMoveFrom(storage) {
    return storage.kind === 'bag' || storage.kind === 'floor' || (storage.kind === 'storage' && !storage.drone);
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
    var name = item.low || String(item.name).toLowerCase();

    for (var i = 0; i < words.length; i++) {
      if (name.indexOf(words[i]) < 0) return false;
    }

    return true;
  }

  function wordsOf(query) {
    return query.toLowerCase().split(/\s+/).filter(Boolean);
  }

  function findItem(id) {
    return state.items[id] || null;
  }

  function storageOf(id) {
    return state.places[id] || { id: id, name: 'Storage ' + id, kind: 'storage' };
  }

  // ---- What the plugin sends ----

  // Everything when data.full is set, and otherwise only what changed: whole sections, the items that differ and the
  // ids of those that are gone.
  function take(data) {
    if (!data) return;
    if (data.full) state.items = {};

    ['rot', 'keep', 'cats', 'weight', 'canSplit'].forEach(function (part) { if (data[part] !== undefined) state.data[part] = data[part]; });

    if (data.storages) takeStorages(data.storages);

    var items = data.items || [];
    var gone = data.gone || [];

    items.forEach(function (item) {
      item.id = String(item.id);
      item.low = String(item.name).toLowerCase();
      item.soon = soonest(item);
      item.places = null;
      state.items[item.id] = item;
    });
    gone.forEach(function (id) { delete state.items[id]; });

    if (data.full || items.length > 0 || gone.length > 0) state.sorted = null;
  }

  function takeStorages(storages) {
    state.data.storages = storages;
    state.places = {};
    storages.forEach(function (storage) { state.places[storage.id] = storage; });

    // A place that went away since it was picked shows everything again.
    if (state.place == null || state.places[state.place]) return;

    state.place = null;
    state.sorted = null;
  }

  // The fewest hours left on any of them, null when it never spoils.
  function soonest(item) {
    return item.at.reduce(function (least, at) { return at[2] == null || (least != null && least <= at[2]) ? least : at[2]; }, null);
  }

  function sortedItems() {
    if (state.sorted) return state.sorted;

    var sort = state.sort;

    state.sorted = Object.keys(state.items).map(function (id) { return countHere(state.items[id]); }).sort(function (a, b) {
      if (sort === 'count' && a.count !== b.count) return b.count - a.count;
      if (sort === 'soon' && a.left !== b.left) return a.left == null ? 1 : b.left == null ? -1 : a.left - b.left;

      return compareNames(a.name, b.name);
    });

    return state.sorted;
  }

  // How many there are and how long they have left in the picked place, or everywhere when none is.
  function countHere(item) {
    var at = state.place == null ? null : item.at.filter(function (row) { return row[0] === state.place; })[0];

    item.count = state.place == null ? countOf(item) : at ? at[1] : 0;
    item.left = state.place == null ? item.soon : at ? at[2] : null;

    return item;
  }

  // The bag first, then the places holding the most.
  function placesOf(item) {
    if (item.places) return item.places;

    item.places = item.at.slice().sort(function (a, b) {
      var bagFirst = (storageOf(b[0]).kind === 'bag') - (storageOf(a[0]).kind === 'bag');

      return bagFirst || b[1] - a[1];
    });

    return item.places;
  }

  function countOf(item) {
    return item.at.reduce(function (sum, at) { return sum + at[1]; }, 0);
  }

  function timeLeft(hours) {
    if (hours == null) return '';
    if (hours < 0) return say('rotSpoiled');

    return hours < DAY_HOURS ? say('colHours', hours < 1 ? '<1' : Math.floor(hours)) : say('colDays', Math.floor(hours / DAY_HOURS));
  }

  function timeTone(hours) {
    return hours == null ? '' : hours < 1 ? 'bad' : hours < DAY_HOURS ? 'warn' : '';
  }

  // ---- Drawing ----

  function render() {
    if (isPointerDown) {
      isRedrawHeld = true;

      return;
    }

    renderHead();
    renderSide();
    renderList();
    renderDetail();
    renderFoot();
  }

  function renderHead() {
    var homes = state.data.storages.filter(function (s) { return s.kind !== 'bag' && s.kind !== 'floor'; }).length;
    var kinds = Object.keys(state.items).length;
    var rot = state.data.rot;
    var isUrgent = rot.some(function (row) { return row.urgent; });
    var counts = { items: kinds, rot: rot.length, keep: keepRows().length };
    var tips = { items: 'itemsTip', rot: 'rotTip', keep: 'keepTip' };

    look().text(ui.sub, state.view === 'items' ? say('subItems', kinds, say('storages', homes)) : state.view === 'rot' ? say('subRot', homes) : say('subKeep'));
    look().list(ui.tabs, VIEWS, String, function (view) {
      var tab = act(el('button'), 'view', view);

      tab.shName = el('span');
      tab.shCount = el('b');

      return put(tab, tab.shName, tab.shCount);
    }, function (tab, view) {
      look().cls(tab, 'ex-tab' + (state.view === view ? ' on' : ''));
      look().text(tab.shName, say(view + 'View'));
      look().text(tab.shCount, counts[view]);
      look().cls(tab.shCount, view === 'rot' && isUrgent ? 'bad' : '');
      tipFor(tab, say(tips[view]));
    });
    tipFor(ui.x, say('closeTip'));
  }

  function renderFoot() {
    look().text(ui.bagButton, say('goBag'));
    tipFor(ui.bagButton, say('putAwayBag'));
    look().text(ui.floorButton, say('goFloor'));
    tipFor(ui.floorButton, say('putAwayFloor'));
    look().text(ui.closeKeys, window.__storagehubToggleKey ? say('closeKeys', window.__storagehubToggleKey) : say('escClose'));
  }

  function renderSide() {
    var load = state.data.weight;

    look().show(ui.load, !!load);

    if (load) {
      var part = load[1] > 0 ? load[0] / load[1] : 0;

      look().text(ui.loadName, say('weight'));
      look().text(ui.loadText, say('colWeight', Math.round(load[0] * 10) / 10, Math.round(load[1] * 10) / 10));
      look().bar(ui.loadBar, part);
      look().cls(ui.loadBar, 'ex-bar' + (part >= 1 ? ' bad' : part >= ALMOST_FULL ? ' warn' : ''));
    }

    look().list(ui.places, [{ id: '', kind: 'all', name: say('allPlaces') }].concat(state.data.storages), function (place) { return place.id; }, makePlace, drawPlace);
  }

  function makePlace(place) {
    var node = act(el('div'), 'place', place.id);

    node.shPic = placePic('s28');
    node.shName = el('span');
    node.shCells = el('small');
    node.shBar = put(el('div', 'ex-bar'), el('i'));

    return put(node, node.shPic, put(el('div', 'ex-two'), node.shName, node.shCells, node.shBar));
  }

  function drawPlace(node, place) {
    var cells = place.cells || [0, 0];
    var part = cells[1] > 0 ? cells[0] / cells[1] : 0;

    look().cls(node, 'ex-row act sh-place' + (state.view !== 'keep' && (state.place || '') === place.id ? ' on' : ''));
    drawPlacePic(node.shPic, place);
    look().text(node.shName, place.name);
    look().show(node.shCells, cells[1] > 0);
    look().text(node.shCells, say('colSlotsUsed', cells[0], cells[1]));
    look().show(node.shBar, cells[1] > 0);
    look().bar(node.shBar, part);
    look().cls(node.shBar, 'ex-bar' + (part >= 1 ? ' bad' : part >= ALMOST_FULL ? ' warn' : ''));
  }

  function renderList() {
    var view = state.view;

    look().show(ui.top, view !== 'keep');
    look().show(ui.sorts, view === 'items');
    look().show(ui.cats, view === 'items');
    look().show(ui.grid, view === 'items');
    look().show(ui.rot, view === 'rot');
    look().show(ui.kept, view === 'keep');
    look().attr(ui.search, 'placeholder', say('search'));

    if (view === 'items') renderItems();
    else if (view === 'rot') renderRot();

    if (view === 'keep') {
      renderKeep();
    } else {
      look().show(ui.banner, false);
      look().show(ui.fill, false);
    }
  }

  function note(text) {
    look().show(ui.note, !!text);
    look().text(ui.note, text);
  }

  function renderItems() {
    var words = wordsOf(state.query);
    var perCat = {};
    var all = 0;
    var here = sortedItems().filter(function (item) {
      if (item.count === 0 || !matches(item, words)) return false;

      all++;

      if (item.cat != null) perCat[item.cat] = (perCat[item.cat] || 0) + 1;

      return true;
    });
    var names = state.data.cats;
    var cats = Object.keys(names).filter(function (id) { return perCat[id] || id === state.cat; });

    if (state.cat != null && !names[state.cat]) state.cat = null;

    var shown = state.cat == null ? here : here.filter(function (item) { return String(item.cat) === state.cat; });

    state.visible = shown;
    state.found = shown.length;
    look().list(ui.sorts, SORTS, function (sort) { return sort[0]; }, function (sort) { return act(el('button'), 'sort', sort[0]); }, function (node, sort) {
      look().cls(node, 'ex-chip' + (state.sort === sort[0] ? ' on' : ''));
      look().text(node, say(sort[1]));
    });
    look().list(ui.cats, [''].concat(cats), String, function (id) {
      var chip = act(el('button'), 'cat', id);

      chip.shName = el('span');
      chip.shCount = el('b');

      return put(chip, chip.shName, chip.shCount);
    }, function (chip, id) {
      look().cls(chip, 'ex-chip' + ((state.cat || '') === id ? ' on' : ''));
      look().text(chip.shName, id ? names[id] : say('scopeAll'));
      look().text(chip.shCount, id ? perCat[id] || 0 : all);
    });
    note(shown.length > 0 ? '' : say(state.query ? 'noMatch' : state.place != null ? 'colEmpty' : 'noItems'));
    look().list(ui.grid, shown.slice(0, state.drawn), function (item) { return item.id; }, makeTile, drawTile);
  }

  function makeTile(item) {
    var node = act(el('div'), 'item', item.id);

    node.shPic = pic();
    node.shName = el('div', 'sh-tname');
    node.shWhere = el('div', 'sh-twhere');
    node.shCount = el('div', 'sh-count');
    node.shLeft = el('div');
    node.shBell = act(el('button'), 'quickKeep', item.id);
    node.shKept = el('b');
    put(node.shBell, svg(BELL_PATH), node.shKept);

    return put(node, node.shPic, node.shName, node.shWhere, node.shCount, node.shLeft, node.shBell);
  }

  function drawTile(node, item) {
    var places = placesOf(item);
    var first = state.place != null ? state.place : places.length > 0 ? places[0][0] : null;
    var isOnList = isKept(item.id);
    var shown = shownItem();
    var tone = timeTone(item.left);

    look().cls(node, 'ex-card act sh-tile' + (shown && shown.id === item.id ? ' on' : ''));
    itemTip(node, item.id, item.name, itemTipBody(item));
    drawPic(node.shPic, item);
    look().text(node.shName, item.name);
    look().text(node.shWhere, first == null ? '' : storageOf(first).name + (places.length > 1 ? ' +' + (places.length - 1) : ''));
    look().text(node.shCount, item.count);
    look().text(node.shLeft, timeLeft(item.left));
    look().cls(node.shLeft, 'sh-left' + (tone ? ' ex-' + tone : ''));
    look().cls(node.shBell, 'sh-bell' + (isOnList ? ' on' : ''));
    look().text(node.shKept, isOnList ? keptAmount(item.id) : '');
    tipFor(node.shBell, say(isOnList ? 'keepOnTip' : 'keepAddTip'));
  }

  // Food grouped by how long it has left, soonest first; clicking a row shows that item beside the list.
  function renderRot() {
    var words = wordsOf(state.query);
    var rows = state.data.rot.filter(function (row) { return matches(row, words) && (state.place == null || row.at === state.place); });
    var groups = [];

    state.visible = rows;
    state.found = rows.length;
    note(rows.length > 0 ? '' : say(state.query ? 'noMatch' : 'nothingSpoils'));
    rows.forEach(function (rot, i) {
      var name = rotGroup(rot.hours);
      var group = groups[groups.length - 1];

      if (!group || group.name !== name) {
        if (i >= state.drawn) return;

        group = { name: name, count: 0, rows: [] };
        groups.push(group);
      }

      group.count++;

      if (i < state.drawn) group.rows.push(rot);
    });
    look().list(ui.rot, groups, function (group) { return group.name; }, function () {
      var node = el('div');

      node.shName = el('span');
      node.shCount = el('em');
      node.shRows = el('div', 'sh-rows');

      return put(node, put(el('div', 'ex-h sh-group'), node.shName, node.shCount), node.shRows);
    }, function (node, group) {
      look().text(node.shName, group.name);
      look().text(node.shCount, group.count);
      look().list(node.shRows, group.rows, function (rot) { return rot.id + '|' + rot.at + '|' + rot.hours; }, makeRot, drawRot);
    });
  }

  function rotGroup(hours) {
    if (hours < 0) return say('rotSpoiled');
    if (hours < DAY_HOURS) return say('rotDay');
    if (hours < WEEK_HOURS) return say('rotWeek');

    return say('rotLater');
  }

  function makeRot(rot) {
    var node = act(el('div'), 'item', String(rot.id));

    node.shPic = pic();
    node.shName = el('b');
    node.shWhere = el('small');
    node.shTime = el('span');
    node.shCount = el('b', 'sh-num');

    return put(node, node.shPic, put(el('div', 'ex-two'), node.shName, node.shWhere), node.shTime, node.shCount);
  }

  function drawRot(node, rot) {
    var shown = shownItem();
    var tone = timeTone(rot.hours);

    look().cls(node, 'ex-row act' + (shown && shown.id === String(rot.id) ? ' on' : ''));
    itemTip(node, rot.id, rot.name, rot.where + DOT + rot.left);
    drawPic(node.shPic, rot);
    look().text(node.shName, rot.name);
    look().text(node.shWhere, rot.where);
    look().text(node.shTime, rot.left);
    look().cls(node.shTime, 'sh-time' + (tone ? ' ex-' + tone : ''));
    look().text(node.shCount, rot.count);
  }

  // The keep list, by name: how many to keep, with - and + and a number box, and how many the bag holds now.
  function renderKeep() {
    var rows = keepRows();
    var short = 0;
    var pullable = 0;

    rows.forEach(function (kept) {
      if (kept.held >= keptAmount(kept.id)) return;

      short++;

      if (storedCount(kept.id) > 0) pullable++;
    });

    state.found = rows.length;
    look().show(ui.banner, !state.data.keep.on);
    look().text(ui.banner, say('keepOff'));
    look().show(ui.fill, rows.length > 0);
    look().text(ui.fillText, short === 0 ? say('fillDone') : say('fillShort', short, pullable));
    look().text(ui.fillGo, say('fill'));
    look().off(ui.fillGo, pullable === 0);
    tipFor(ui.fillGo, say('fillTip'));
    note(rows.length > 0 ? '' : say('keepEmpty'));
    look().list(ui.kept, rows.slice(0, state.drawn), function (kept) { return kept.id; }, makeKept, drawKept);
  }

  function makeKept(kept) {
    var node = el('div', 'ex-row');

    node.shPic = pic();
    node.shName = el('b');
    node.shHeld = el('small');
    node.shBar = put(el('div', 'ex-bar'), el('i'));
    node.shStored = el('div');
    node.shStep = stepper();
    node.shDrop = act(el('button', 'ex-btn danger', TIMES), 'keepRemove', kept.id);

    return put(node, node.shPic, put(el('div', 'ex-two'), node.shName, node.shHeld, put(el('div', 'sh-held'), node.shBar)), node.shStored, node.shStep, node.shDrop);
  }

  function drawKept(node, kept) {
    var amount = keptAmount(kept.id);
    var stored = storedCount(kept.id);
    var isShort = kept.held < amount;

    itemTip(node, kept.id, kept.name, say('held', kept.held));
    drawPic(node.shPic, kept);
    look().text(node.shName, kept.name);
    look().text(node.shHeld, amount === 0 ? say('heldNone', kept.held) : isShort ? say('heldShort', kept.held, amount - kept.held) : say('held', kept.held));
    look().cls(node.shHeld, isShort ? 'ex-warn' : '');
    look().bar(node.shBar, amount === 0 ? 0 : kept.held / amount);
    look().cls(node.shBar, 'ex-bar' + (isShort ? ' warn' : ''));
    look().text(node.shStored, stored > 0 ? say('stored', stored) : say('storedNone'));
    look().cls(node.shStored, 'sh-stored' + (stored === 0 && isShort ? ' ex-bad' : ''));
    tipFor(node.shStored, say(stored > 0 ? 'storedTip' : 'storedNoneTip'));
    drawStepper(node.shStep, kept.id, amount);
    tipFor(node.shDrop, say('keepRemoveTip'));
  }

  // Units in home storages, which is where Fill takes from: not the bag or the floor, never a drone, and never the
  // neighbor's basket.
  function storedCount(id) {
    var item = findItem(id);

    if (!item) return 0;

    return item.at.reduce(function (sum, at) {
      var storage = storageOf(at[0]);

      return storage.kind === 'bag' || storage.kind === 'basket' || storage.kind === 'floor' || storage.drone ? sum : sum + at[1];
    }, 0);
  }

  function stepper() {
    var node = el('div', 'ex-step');

    node.shLess = act(el('button', 'ex-btn', MINUS), 'keepStep');
    node.shField = el('input', 'ex-in sh-amount');
    node.shField.type = 'number';
    node.shField.min = '0';
    node.shField.max = String(MAX_KEEP);
    node.shMore = act(el('button', 'ex-btn', '+'), 'keepStep');

    return put(node, node.shLess, node.shField, node.shMore);
  }

  // A box being typed into is left alone, so a refresh cannot wipe what the player is typing.
  function drawStepper(node, id, amount) {
    var field = node.shField;

    act(node.shLess, 'keepStep', id + '|-1');
    act(node.shMore, 'keepStep', id + '|1');
    tipFor(node.shLess, say('keepLess'));
    tipFor(node.shMore, say('keepMore'));
    tipFor(field, say('keepAmountTip'));

    if (document.activeElement === field && field.getAttribute('data-keep') === String(id)) return;

    look().attr(field, 'data-keep', id);

    if (field.shShown === String(amount)) return;

    field.shShown = String(amount);
    field.value = field.shShown;
  }

  // The item beside the list: the one picked, or the first one found. A picked item that is gone shows nothing, so the
  // buttons never change to another item under the mouse.
  function shownItem() {
    if (state.selected != null) return findItem(state.selected);

    return state.visible.length > 0 ? findItem(state.visible[0].id) : null;
  }

  function renderDetail() {
    var isKeep = state.view === 'keep';

    look().show(ui.item, !isKeep);
    look().show(ui.addTop, isKeep);
    look().show(ui.adds, isKeep);

    if (isKeep) renderKeepAdd();
    else renderItem(shownItem());
  }

  function renderItem(item) {
    look().show(ui.pick, !item);
    look().text(ui.pick, say('pickItem'));
    look().show(ui.itemParts, !!item);

    if (!item) return;

    var places = placesOf(item);
    var hasBag = places.some(function (at) { return storageOf(at[0]).kind === 'bag'; });
    var hasElsewhere = places.some(function (at) { return isStored(at[0]); });
    var isOnList = isKept(item.id);
    var tone = timeTone(item.soon);

    itemTip(ui.plate, item.id, item.name, itemTipBody(item));
    drawPic(ui.plate, item);
    look().text(ui.name, item.name);
    look().text(ui.total, say('totalPlaces', places.length, countOf(item)));
    look().show(ui.spoils, item.soon != null);
    look().text(ui.spoils, item.soon == null ? '' : item.soon < 0 ? say('rotSpoiled') : say('spoilsIn', timeLeft(item.soon)));
    look().cls(ui.spoils, 'ex-pill' + (tone ? ' ' + tone : ''));
    look().show(ui.takeAll, hasElsewhere);
    look().text(ui.takeAll, say('takeAll'));
    tipFor(act(ui.takeAll, 'takeAll', item.id), say('takeAllTip'));
    look().show(ui.putAway, hasBag);
    look().text(ui.putAway, say('putAwayTag'));
    tipFor(act(ui.putAway, 'putAway', item.id), say('putAwayTagTip'));
    look().text(ui.keepLabel, say('keepView'));
    look().show(ui.keepAdd, !isOnList);
    look().text(ui.keepAdd, say('keep'));
    tipFor(act(ui.keepAdd, 'keepAdd', item.id), say('addKeepTip', suggestedKeep(item.id)));
    look().show(ui.keepStep, isOnList);
    drawStepper(ui.keepStep, item.id, keptAmount(item.id));
    look().show(ui.keepDrop, isOnList);
    tipFor(act(ui.keepDrop, 'keepRemove', item.id), say('keepRemoveTip'));
    look().text(ui.whereIs, say('whereIs'));
    look().show(ui.noSplit, !canSplit() && places.some(function (at) { return isStored(at[0]) && at[1] > 1; }));
    look().text(ui.noSplit, say('noSplit'));
    look().list(ui.locs, places, function (at) { return at[0]; }, makeLoc, function (node, at) { drawLoc(node, item, at); });
  }

  // Anywhere "Take" takes from: not the bag, and not the floor, which is picked up instead.
  function isStored(ownerId) {
    var kind = storageOf(ownerId).kind;

    return kind !== 'bag' && kind !== 'floor';
  }

  // Without Stacking the game moves stacks whole, so part of one cannot be taken.
  function canSplit() {
    return state.data.canSplit !== false;
  }

  function makeLoc() {
    var node = el('div', 'sh-loc');

    node.shRow = el('div');
    node.shPic = placePic();
    node.shName = el('b');
    node.shKind = el('small');
    node.shLeft = el('small');
    node.shCount = el('b', 'sh-num');
    node.shGo = el('button', 'ex-btn');
    node.shFold = el('div', 'sh-fold');
    node.shSlide = el('div', 'sh-slide');
    node.shRange = el('input');
    node.shRange.type = 'range';
    node.shRange.min = '1';
    node.shPart = el('b');
    node.shTake = el('button', 'ex-btn on');
    node.shMoveTo = el('div', 'ex-soft');
    node.shMoves = el('div');
    put(node.shRow, node.shPic, put(el('div', 'ex-two'), node.shName, node.shKind, node.shLeft), node.shCount, node.shGo);
    put(node.shSlide, node.shRange, node.shPart, node.shTake);
    put(node.shFold, node.shSlide, node.shMoveTo, node.shMoves);

    return put(node, node.shRow, node.shFold);
  }

  function drawLoc(node, item, at) {
    var storage = storageOf(at[0]);
    var count = at[1];
    var isPartial = canSplit() && count > 1 && storage.kind !== 'floor';
    var canOpen = isPartial || canMoveFrom(storage);
    var isOpen = canOpen && state.at === storage.id;
    var tone = timeTone(at[2]);

    look().cls(node.shRow, 'ex-row' + (canOpen ? ' act' : '') + (isOpen ? ' on' : ''));
    act(node.shRow, canOpen ? 'loc' : null, canOpen ? storage.id : null);
    drawPlacePic(node.shPic, storage);
    look().text(node.shName, storage.name);
    // The bag, the drawer and the floor are named after what they are, so only the others say it.
    look().show(node.shKind, storage.kind === 'storage' || storage.kind === 'basket');
    look().text(node.shKind, KIND_WORD[storage.kind] ? say(KIND_WORD[storage.kind]) : '');
    look().show(node.shLeft, at[2] != null);
    look().text(node.shLeft, at[2] == null ? '' : at[2] < 0 ? say('rotSpoiled') : say('spoilsIn', timeLeft(at[2])));
    look().cls(node.shLeft, tone ? 'ex-' + tone : '');
    look().text(node.shCount, count);
    drawLocButton(node.shGo, item, storage, isPartial);
    look().show(node.shFold, isOpen);

    if (isOpen) drawFold(node, item, storage, count, isPartial);
  }

  function drawLocButton(node, item, storage, isPartial) {
    if (storage.kind === 'bag') {
      look().text(node, say('putAway'));
      tipFor(act(node, 'putAway', item.id), say('putAwayTagTip'));

      return;
    }

    if (storage.kind === 'floor') {
      var bag = state.data.storages.filter(function (place) { return place.kind === 'bag'; })[0];

      look().text(node, say('pickUp'));
      look().show(node, !!bag);
      tipFor(act(node, 'move', item.id + '|' + storage.id + '|' + (bag ? bag.id : '') + '|0'), say('pickUpTip'));

      return;
    }

    look().text(node, say(isPartial ? 'takeHere' : 'take'));
    tipFor(act(node, 'take', item.id + '|' + storage.id), say('takeHereTip', storage.name));
  }

  function drawFold(node, item, storage, count, isPartial) {
    var key = item.id + '|' + storage.id;
    var amount = isPartial ? Math.max(1, Math.min(count, takeAmounts[key] || (storage.kind === 'bag' ? count : 1))) : 0;
    var isAll = amount >= count;
    var moves = canMoveFrom(storage) ? state.moves : null;

    look().show(node.shSlide, isPartial);

    if (isPartial) {
      look().attr(node.shRange, 'data-args', key);
      look().attr(node.shRange, 'max', count);

      if (node.shRange.value !== String(amount)) node.shRange.value = String(amount);

      tipFor(node.shRange, say('amountTip'));
      look().text(node.shPart, say('amountOf', amount, count));
      look().show(node.shTake, storage.kind !== 'bag');
      look().text(node.shTake, say('takeN', amount));
      act(node.shTake, isAll ? 'take' : 'takeSome', key + (isAll ? '' : '|' + amount));
      tipFor(node.shTake, say('takeSomeTip', amount, storage.name));
    }

    look().show(node.shMoveTo, !!moves);
    look().text(node.shMoveTo, moves && moves.list && moves.list.length === 0 ? say('nowhereToMove') : say('colMoveTo'));
    look().list(node.shMoves, moves && moves.list ? moves.list.slice(0, moves.drawn) : [], function (move) { return move.id; }, function () {
      var button = el('button', 'sh-to');

      button.shPic = placePic('s28');
      button.shName = el('span');
      button.shNote = el('small');

      return put(button, button.shPic, button.shName, button.shNote);
    }, function (button, move) {
      var place = storageOf(move.id);

      act(button, 'move', item.id + '|' + storage.id + '|' + move.id + '|' + (isAll ? 0 : amount));
      drawPlacePic(button.shPic, place);
      look().text(button.shName, place.name);
      look().text(button.shNote, move.rank === 3 ? say('colTagged') : move.rank === 2 ? say('colHas', move.number) : move.rank === 0 ? say('colFull') : move.number > 0 ? say('colFree', move.number) : '');
      look().cls(button.shNote, move.rank === 3 ? 'ex-good' : move.rank === 0 ? 'ex-bad' : '');
      look().off(button, move.rank === 0);
    });
  }

  // The right side of the keep view: its search finds any item in the game; with no search, what the bag holds.
  function renderKeepAdd() {
    var words = wordsOf(state.addQuery);
    var isSearching = words.length > 0;
    var source = isSearching && state.catalog.length > 0 ? state.catalog : sortedItems();
    var found = source.filter(function (item) { return isSearching ? matches(item, words) : bagCount(item.id) > 0; });

    state.addsFound = found.length;
    look().attr(ui.addSearch, 'placeholder', say('searchKeep'));
    look().text(ui.addTitle, say('keepAddTitle'));
    look().text(ui.addHint, say(!isSearching ? 'hintBag' : state.catalog.length > 0 ? 'hintAll' : 'hintLoading'));
    look().show(ui.addNote, found.length === 0);
    look().text(ui.addNote, say(isSearching ? 'noName' : 'bagEmpty'));
    look().list(ui.addRows, found.slice(0, state.addsDrawn), function (item) { return item.id; }, makeAdd, drawAdd);
  }

  function makeAdd(item) {
    var node = el('div', 'ex-row');

    node.shPic = pic();
    node.shName = el('b');
    node.shHeld = el('small');
    node.shKept = el('span', 'ex-warn');
    node.shAdd = act(el('button', 'ex-btn'), 'keepAdd', item.id);

    return put(node, node.shPic, put(el('div', 'ex-two'), node.shName, node.shHeld), node.shKept, node.shAdd);
  }

  function drawAdd(node, item) {
    var held = bagCount(item.id);
    var isOnList = isKept(item.id);

    itemTip(node, item.id, item.name, say('held', held));
    drawPic(node.shPic, item);
    look().text(node.shName, item.name);
    look().show(node.shHeld, held > 0);
    look().text(node.shHeld, say('inBag', held));
    look().show(node.shKept, isOnList);
    look().text(node.shKept, isOnList ? say('keeping', keptAmount(item.id)) : '');
    look().show(node.shAdd, !isOnList);
    look().text(node.shAdd, say('addKeep'));
    tipFor(node.shAdd, say('addKeepTip', suggestedKeep(item.id)));
  }

  // A button's hover tip, drawn by the page itself (see watchTips); an empty text takes it away.
  function tipFor(node, text, title) {
    if (node.shTip === text && node.shTipTitle === title) return node;

    node.shTip = text;
    node.shTipTitle = title;

    if (text) node.setAttribute('data-tip', text);
    else node.removeAttribute('data-tip');

    if (title) node.setAttribute('data-tip-title', title);

    return node;
  }

  // An item's hover tip. Info Pack shows its own over anything carrying the config id once it watches the page; the
  // name and body here are the tip drawn when it does not.
  function itemTip(node, configId, name, body) {
    var key = configId + '|' + name + '|' + body;

    if (node.shItemTip === key) return node;

    node.shItemTip = key;
    node.setAttribute('data-slip-item', String(configId));
    node.setAttribute('data-item-name', name);
    node.setAttribute('data-item-tip', body);

    return node;
  }

  // "12 in total, in 2 places" and where they are, for an item's own tip.
  function itemTipBody(item) {
    var places = placesOf(item);
    var line = say('totalPlaces', places.length, countOf(item));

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

    if (!target) return null;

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

  // ---- What the plugin calls ----

  function open(data) {
    build();
    take(data);
    state.isOpen = true;
    isPointerDown = false;
    openPlace(null);
    drawStatus('', '');
    ui.root.style.display = 'flex';
    render();
    ui.search.focus();
    ui.search.select();
  }

  function setData(data) {
    take(data);

    if (!state.isOpen) return;

    // The open place has gone once its last item left, and its list of places to move to is out of date either way.
    var item = state.at == null ? null : shownItem();

    if (item && item.at.some(function (at) { return at[0] === state.at; })) askMoves();
    else if (state.at != null) openPlace(null);

    render();
  }

  // Every named item in the game, for the keep view's search. An empty answer means the game had not loaded its item
  // table yet, so the next visit to the keep view asks again.
  function catalog(items) {
    state.catalog = (items || []).map(function (item) {
      item.low = String(item.name).toLowerCase();

      return item;
    });

    if (state.catalog.length === 0) state.isCatalogAsked = false;

    if (state.isOpen && state.view === 'keep') renderDetail();
  }

  function close() {
    state.isOpen = false;
    isPointerDown = false;
    isRedrawHeld = false;

    if (!ui) return;

    putBackTypedAmount();
    hideTip(document);
    ui.root.style.display = 'none';

    if (ui.root.contains(document.activeElement)) document.activeElement.blur();
  }

  // Closing is a cancel: a number half typed into an amount box is put back before leaving the box would save it.
  function putBackTypedAmount() {
    var active = document.activeElement;

    if (!active || !ui.root.contains(active) || !active.hasAttribute('data-keep')) return;

    active.value = active.shShown;
    active.blur();
  }

  // tone is "ok", "warn", "bad" or "", worked out by the plugin from what happened.
  function status(text, tone) {
    build();
    clearBusy();
    settleSentKeeps();

    // With the window closed the plugin shows the line as an Exiled's Toolkit toast instead.
    if (state.isOpen) drawStatus(text, tone);
  }

  function drawStatus(text, tone) {
    look().text(ui.status, text);
    look().cls(ui.status, 'ex-say' + (tone === 'bad' ? ' bad' : tone === 'ok' ? ' ex-good' : tone === 'warn' ? ' ex-warn' : ''));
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
    '.slmh-pane,.slmh-pop{color:#f4efe6;font-family:"Microsoft YaHei","PingFang SC",sans-serif;font-size:13px}',
    '.slmh-pane{position:absolute;z-index:5;display:flex;flex-direction:column;min-height:0}',
    '.slmh-pop{position:fixed;z-index:50;box-sizing:border-box;display:flex;flex-direction:column;padding:12px;border:1px solid #5a4d3e;border-radius:14px;background:#17130f}',
    '.slmh-head{display:flex;align-items:center;margin-bottom:10px}',
    '.slmh-title{font-size:17px;font-weight:700}',
    '.slmh-sub{margin-left:10px;color:#a9a196}',
    '.slmh-x{margin-left:auto;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:none;color:#a9a196;font-size:18px;line-height:1;cursor:pointer;font-family:inherit}',
    '.slmh-x:hover{background:#40372d;color:#fff}',
    '.slmh-search{position:relative}',
    '.slmh-search input{width:100%;box-sizing:border-box;height:32px;padding:0 10px 0 30px;border:1px solid #ffffff1c;border-radius:8px;outline:none;background:#0e0b09;color:#f4efe6;font:inherit}',
    '.slmh-search input::placeholder{color:#a9a196}',
    '.slmh-search input:focus{border-color:#ffc933}',
    '.slmh-search svg{position:absolute;left:9px;top:50%;transform:translateY(-50%);opacity:.6}',
    '.slmh-scope{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
    '.slmh-scope button{display:flex;align-items:center;gap:6px;min-height:30px;padding:0 12px;border:0;border-radius:15px;background:#2c251e;color:#d9cfc0;font:inherit;cursor:pointer}',
    '.slmh-scope button:hover{background:#40372d}',
    '.slmh-scope button.on{background:#ffc933;color:#1d1608}',
    '.slmh-list{flex:1;min-height:0;overflow-y:auto;margin-top:8px;padding-right:4px}',
    '.slmh-list::-webkit-scrollbar{width:6px}',
    '.slmh-list::-webkit-scrollbar-thumb{background:#5a4d3e;border-radius:3px}',
    '.slmh-store{display:flex;align-items:center;gap:7px;min-height:30px;margin-top:4px;padding:0 4px;border-radius:8px;font-weight:700;cursor:pointer;user-select:none}',
    '.slmh-store:hover{background:#2c251e}',
    '.slmh-store.on{color:#ffc933}',
    '.slmh-car{width:9px;color:#a9a196;font-size:8px}',
    '.slmh-store .cnt{color:#a9a196;font-weight:400}',
    '.slmh-open{margin-left:auto;height:26px;padding:0 10px;border:0;border-radius:8px;background:#40372d;color:#f4efe6;font:inherit;font-weight:700;cursor:pointer}',
    '.slmh-open:hover{background:#5a4d3e}',
    '.slmh-open.on{background:#ffc933;color:#1d1608}',
    '.slmh-row{display:flex;align-items:center;gap:8px;min-height:40px;box-sizing:border-box;margin-top:4px;padding:2px 10px 2px 6px;border-radius:8px;background:#211b16;cursor:pointer}',
    '.slmh-row:hover{background:#352d25}',
    '.slmh-ic{width:34px;height:34px;flex:none;display:flex;align-items:center;justify-content:center;color:#a9a196;font-weight:700}',
    '.slmh-ic img{max-width:34px;max-height:34px}',
    '.slmh-row .n{min-width:0;overflow-wrap:anywhere;line-height:1.2}',
    '.slmh-row .x{flex:none;color:#ffc933;font-weight:700}',
    '.slmh-tag{flex:none;margin-left:auto;padding:0 8px;border-radius:9px;background:#40372d;color:#d9cfc0;font-size:12px;font-weight:700;line-height:18px}',
    '.slmh-tag.st{background:#74d162;color:#10210b}',
    '.slmh-tag.wish{background:#ffc933;color:#1d1608}',
    '.slmh-empty{padding:16px 6px;color:#a9a196;text-align:center}',
    '.slmh-hint{margin-top:8px;color:#a9a196;font-size:12px}'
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
  // Cooking Hub, Crafting Hub and Brewing Hub ask for it through window.__slbagcolumn and hand it an empty element in
  // the page of the stove, the workbench or the brewing barrel. Down the left it lists Home, the bag and every home storage; beside that it shows the one
  // picked. The plugin sends only what changed (column()). The column draws at most once a frame, only the parts marked
  // dirty, and keeps one node per row or tile by key, so a redraw writes only the values that changed.
  var COLUMN_KINDS = { cooking: true, workbench: true, brew: true };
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
    if (takeMoves(data)) return;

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
