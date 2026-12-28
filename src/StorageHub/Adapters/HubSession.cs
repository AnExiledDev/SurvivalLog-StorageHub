using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading.Tasks;
using ExiledToolkit;
using ExiledToolkit.Game;
using ExiledToolkit.Kit;
using ExiledToolkit.Web;
using StorageHub.Core;
using UnityEngine;

namespace StorageHub.Adapters;

/// <summary>
/// The panel's game side: its open state, the item view it sends to page.js, and the moves the page asks for. Page
/// messages arrive on the web view's thread, so they wait in the Toolkit's mailbox and are handled here, one frame at a time.
/// </summary>
internal sealed class HubSession
{
    private const double RefreshSeconds = 1;
    private const double LiveCheckSeconds = 1;

    // The names the panel, the inventory's home storage window and a focused text field hold the game's keys under.
    private const string PanelHolder = "StorageHub.panel";
    private const string MenuHolder = "StorageHub.menu";
    private const string TypingHolder = "StorageHub.typing";

    /// <summary>How long the catalog build may run in one frame.</summary>
    private static readonly long SliceTicks = (long)(2.0 * Stopwatch.Frequency / 1000.0);

    private readonly GameStorages _game;
    private readonly WebPage _page;
    private readonly WebKeyboard _keyboard;
    private readonly PageMailbox _inbox;
    private readonly Action<string> _log;
    private readonly KeepListKeeper _keep;
    private readonly Dictionary<int, string?> _iconPaths = new();
    private readonly StatusLine _status = new();
    private readonly Built<HubParts> _built = new();
    private readonly Built<string> _builtStation = new();
    private readonly StationAnswers _stationAnswers = new();
    private readonly ColumnAnswers _columnAnswers = new();
    private readonly Func<bool> _isSliceSpent;

    // The read's names with the floor's and the keep list's added, kept while the read hands back the same names.
    private IReadOnlyDictionary<int, string>? _namesCopiedFrom;
    private Dictionary<int, string>? _namesCopy;

    private IconIndex? _icons;
    private Task<(IconIndex Icons, string Note)>? _iconScan;
    private SlicedJob? _catalogJob;
    private CatalogKey _catalogJobKey;
    private CatalogKey _catalogKey;
    private string? _catalogJson;
    private long _sliceEndsAt;
    private BesideBagStep _besideBag = new BesideBagStep.Idle();
    private Inventory _inventory = Inventory.Empty;
    // What the page holds; null once a send failed or the page was reloaded, and it then gets everything again.
    private HubParts? _shownView;
    private readonly Dictionary<int, string?> _storageIcons = new();
    private double _nextRefreshAt;
    private bool _isOpen;
    private bool _isMenuOpen;
    private bool _hasLoggedIcons;
    private KeyCode _toggleKey = KeyCode.None;
    private string _toggleKeyName = "";
    private bool _isVerbose;
    private bool _isKeepOn;
    private bool _isHomeListOn;
    private bool _isBagColumnOn;
    private bool? _sentBagColumn;

    // The station whose bag column last asked, while it is up; a move or a put-away sends it what changed, once per frame.
    private StationKind? _columnKind;
    private bool _isColumnStale;
    private bool? _sentLive;
    private string _sentLiveKey = "";
    private readonly Func<bool> _isToggleKeyDown;
    private readonly Func<bool> _isTyping;
    private double _nextLiveCheckAt;

    /// <summary>What a built catalog was built from: the item table, the world (whose load drops the names) and the language.</summary>
    private readonly record struct CatalogKey(long Table, long World, bool IsChinese);

    public HubSession(GameStorages game, WebPage page, WebKeyboard keyboard, PageMailbox inbox, Action<string> log, KeepListKeeper keep)
    {
        _game = game;
        _page = page;
        _keyboard = keyboard;
        _inbox = inbox;
        _log = log;
        _keep = keep;
        _isSliceSpent = () => Stopwatch.GetTimestamp() >= _sliceEndsAt;
        _isToggleKeyDown = () => Input.GetKeyDown(_toggleKey);
        _isTyping = () => _keyboard.IsClaimed || ExiledToolkit.Typing.IsActive;
    }

    /// <summary>
    /// Called on the main thread at start and after each change. The page names the new key from its next call, an open panel
    /// shows the keep list's state at its next refresh, and a station asks for its home list after every click.
    /// </summary>
    public void Use(KeyCode toggleKey, bool isVerbose, bool isKeepOn, bool isHomeListOn, bool isBagColumnOn)
    {
        _toggleKey = toggleKey;
        // "" for an unbound key, so the page names no key instead of "None".
        _toggleKeyName = toggleKey == KeyCode.None ? "" : toggleKey.ToString();
        _isVerbose = isVerbose;
        _isKeepOn = isKeepOn;
        _isHomeListOn = isHomeListOn;
        _isBagColumnOn = isBagColumnOn;
        _page.UseToggleKey(_toggleKeyName);
    }

    /// <summary>
    /// The rows in the Mods menu that Exiled's Toolkit draws: the home storage window on the inventory while the home
    /// list is on, and the two put-aways on the inventory and the station screens. Clicks arrive on the main thread.
    /// </summary>
    public void AddMenuRows()
    {
        ModsMenu.Add(MenuRows.Home(() => _page.OpenPop(), () => _isHomeListOn));
        ModsMenu.Add(MenuRows.PutAwayBag(() => HandleSafely(new PageCommand.PutAwayBag())));
        ModsMenu.Add(MenuRows.PutAwayFloor(() => HandleSafely(new PageCommand.PutAwayFloor())));
    }

    /// <summary>Whether the Storage Hub panel is on screen, so a result line goes to its footer instead of a toast.</summary>
    public bool IsOpen => _isOpen;

    public void Update()
    {
        var now = Clock.Now;
        _page.KeepInstalled(now);

        // The icon folder is walked on a worker thread from the first frame, long before anyone opens the panel.
        if (_icons == null) AreIconsIn();

        if (_inbox.HasWaiting)
        {
            foreach (var command in CommandBatch.WithoutRepeatedMoves(TakeQueuedCommands())) HandleSafely(command);
        }

        // A run of moves in one frame sends the column one answer, after the last of them.
        if (_isColumnStale) SendColumnSafely();

        AdvanceCatalog();
        AdvanceBesideBag();
        SendLive(now);
        SendBagColumn();

        // One call says whether any key went down this frame; most frames none did, and each key check is a call into the game.
        var isAnyKeyDown = Input.anyKeyDown;

        // A key typed into a text box (this panel's search, another mod's field) is the player's text, not the toggle key.
        if (isAnyKeyDown && Hotkey.Fires(_toggleKey != KeyCode.None, _isToggleKeyDown, _isTyping))
        {
            ToggleOpen();

            return;
        }

        // The home storage window sits over the inventory, so Esc closes it before the panel or the inventory.
        if (isAnyKeyDown && _isMenuOpen && Input.GetKeyDown(KeyCode.Escape))
        {
            _page.ClosePop();
            MenuClosed();

            return;
        }

        if (!_isOpen) return;

        // While a page field holds the keyboard, Esc is the page's: it puts a typed amount back before it closes.
        if (isAnyKeyDown && !_keyboard.IsClaimed && Input.GetKeyDown(KeyCode.Escape))
        {
            Close();

            return;
        }

        if (now >= _nextRefreshAt) PushView();
    }

    private void ToggleOpen()
    {
        if (_isOpen) Close();
        else Open();
    }

    /// <summary>The HUD button shows lit once a save is loaded; it is told only when that or the key changes.</summary>
    private void SendLive(double now)
    {
        if (now < _nextLiveCheckAt) return;

        _nextLiveCheckAt = now + LiveCheckSeconds;
        var isLive = _game.IsWorldLoaded();
        var key = _toggleKeyName;

        if (_sentLive == isLive && _sentLiveKey == key) return;

        if (_page.Live(isLive, key))
        {
            _sentLive = isLive;
            _sentLiveKey = key;
        }
    }

    private List<PageCommand> TakeQueuedCommands()
    {
        var commands = new List<PageCommand>();

        while (_inbox.TryTake(out var message)) commands.Add(PageCommand.Parse(message));

        return commands;
    }

    /// <summary>One command that throws must not cost the rest of the frame its commands or the F8 and Esc checks.</summary>
    private void HandleSafely(PageCommand command)
    {
        try
        {
            Handle(command);
        }
        catch (Exception ex)
        {
            _log($"page command {command} failed: {ex}");
        }
    }

    /// <summary>The view is read before anything is captured, so a failed read leaves the game's input alone.</summary>
    private void Open()
    {
        _keep.TryRead();

        if (!TryReadView("open", out var view, out var notReady))
        {
            GiveUpOnFailedRead();

            return;
        }

        _isOpen = true;
        InputGate.Opened(PanelHolder);
        _shownView = view;
        _page.Open(view.Full());
        ShowFreshPanelStatus(notReady);
        _log($"panel opened: {_inventory.Storages.Count} storages, {_inventory.Stacks.Count} stacks");
    }

    private void Close()
    {
        if (!_isOpen) return;

        _isOpen = false;
        ReleaseKeyboard();
        InputGate.Closed(PanelHolder);
        _page.Close();
        _game.Forget();
    }

    /// <summary>
    /// The inventory's home storage window gets no keys of its own, so the game's hotkeys are held while it is open and
    /// through the frame after it shuts, so the Esc that closed it does not also close the inventory.
    /// </summary>
    private void MenuOpened()
    {
        _isMenuOpen = true;
        HotkeyGate.Hold(MenuHolder);
    }

    /// <summary>A window that was already shut changes nothing.</summary>
    private void MenuClosed()
    {
        _isMenuOpen = false;
        HotkeyGate.Release(MenuHolder);
    }

    /// <summary>
    /// A page text field holds the game's hotkeys while it has focus, so A and D typed in the Home tab's search do not
    /// switch the game's inventory tabs, and through the frame after it lets go, for the Esc or Enter that left it.
    /// </summary>
    private void ClaimKeyboard()
    {
        HotkeyGate.Hold(TypingHolder);
        _keyboard.Claim();
    }

    private void ReleaseKeyboard()
    {
        HotkeyGate.Release(TypingHolder);
        _keyboard.Release();
    }

    /// <summary>
    /// Sends the view only when it changed, so an idle panel costs one inventory read a second and nothing more. A read
    /// that throws shuts the panel, so the game gets its input back instead of a panel that can no longer update.
    /// </summary>
    private void PushView()
    {
        if (!TryReadView("refresh", out var view, out var notReady))
        {
            GiveUpOnFailedRead();

            return;
        }

        ShowReadiness(notReady);

        if (ReferenceEquals(view, _shownView)) return;

        var changes = _shownView == null ? view.Full() : view.Since(_shownView);

        if (changes == null || _page.Show(changes)) _shownView = view;
    }

    /// <summary>A panel that cannot read the inventory is shut rather than left holding the game's input.</summary>
    private void GiveUpOnFailedRead()
    {
        Close();
        _page.Status(_status.Result(Texts.Failed.Pick(IsChinese)));
    }

    private bool TryReadView(string reason, out HubParts view, out string? notReady)
    {
        try
        {
            view = ReadView(out notReady);

            return true;
        }
        catch (Exception ex)
        {
            _log($"reading the inventory for {reason} failed: {ex}");
            view = HubParts.Empty;
            notReady = null;

            return false;
        }
    }

    /// <summary>The page empties its status line whenever it draws the panel.</summary>
    private void ShowFreshPanelStatus(string? notReady)
    {
        _status.Cleared();
        ShowReadiness(notReady);
    }

    private void ShowReadiness(string? notReady)
    {
        if (_status.Refreshed(notReady) is { } status) _page.Status(status);
    }

    /// <summary>
    /// The view, and why the inventory could not be read when it could not (the view is then empty). The game is
    /// read every time, but the view is built only when its print moved: an idle panel's view comes out the same
    /// second after second, and building it means sorting and writing out every item.
    /// </summary>
    private HubParts ReadView(out string? notReady)
    {
        _nextRefreshAt = Clock.Now + RefreshSeconds;
        notReady = RefreshInventory(out var reason) ? null : NotAvailable(reason);

        // The floor counts in the "Rotting soon" list; floor kinds no storage holds get their names added first.
        var floor = notReady == null ? _game.ReadFloor() : Array.Empty<ItemStack>();
        AddNames(floor);
        AddNames(_keep.List);

        var weight = _inventory.Bag is { } bag ? GameStorages.BagWeight(bag.OwnerId) : null;
        var print = ViewPrint.Of(_inventory, floor, _game.DaysLeft, _keep.List, _isKeepOn, StackingUnits.IsAvailable, _icons != null, _game.CellsOf, weight);

        if (_built.TryGet(print, out var view)) return view;

        var rot = notReady == null ? RottingSoon.Rows(_inventory, floor, _game.DaysLeft) : Array.Empty<RotRow>();
        var isChinese = _inventory.IsChinese;
        var extras = new HubExtras(floor, _game.DaysLeft, _game.CellsOf, AreaOf, configId => GameStorages.CategoryOf(configId, isChinese), StorageIcon, weight);
        view = _built.Keep(print, HubView.Read(_inventory, IconPath, rot, new KeepView(_isKeepOn, BagKeep.Rows(_inventory, _keep.List)), StackingUnits.IsAvailable, extras));
        LogIconsOnce();

        return view;
    }

    /// <summary>Names for floor items the storage read did not see.</summary>
    private void AddNames(IReadOnlyList<ItemStack> stacks)
    {
        Dictionary<int, string>? names = null;

        foreach (var stack in stacks) AddName(ref names, stack.ConfigId);

        if (names != null) _inventory = _inventory with { ItemNames = names };
    }

    /// <summary>Names for kept items the player does not hold.</summary>
    private void AddNames(KeepList keep)
    {
        Dictionary<int, string>? names = null;

        foreach (var configId in keep.Amounts.Keys) AddName(ref names, configId);

        if (names != null) _inventory = _inventory with { ItemNames = names };
    }

    /// <summary>
    /// The read's names are copied only once one is missing, which most seconds none is. While the read hands back the
    /// same names as before, the copy made then already holds the added ones, so a kept item the player does not hold
    /// costs no copy every second.
    /// </summary>
    private void AddName(ref Dictionary<int, string>? names, int configId)
    {
        if (names?.ContainsKey(configId) ?? _inventory.ItemNames.ContainsKey(configId)) return;

        if (names == null)
        {
            if (_namesCopy != null && (ReferenceEquals(_inventory.ItemNames, _namesCopy) || ReferenceEquals(_inventory.ItemNames, _namesCopiedFrom)))
            {
                names = _namesCopy;
            }
            else
            {
                names = new Dictionary<int, string>(_inventory.ItemNames);
                _namesCopiedFrom = _inventory.ItemNames;
                _namesCopy = names;
            }

            if (names.ContainsKey(configId)) return;
        }

        names[configId] = _game.NameOf(configId);
    }

    private bool RefreshInventory(out string reason, bool withClocks = true)
    {
        switch (_game.Read(withClocks))
        {
            case InventoryRead.Ready ready:
                _inventory = ready.Inventory;
                reason = "";

                return true;
            case InventoryRead.NotReady notReady:
                _inventory = Inventory.Empty;
                reason = notReady.Reason;

                return false;
            default:
                throw new InvalidOperationException("unknown inventory read");
        }
    }

    private void Handle(PageCommand command)
    {
        switch (command)
        {
            case PageCommand.Take take:
                Act("take", () => Take(stack => stack.ConfigId == take.ConfigId && stack.OwnerId == take.OwnerId));
                break;
            case PageCommand.TakeOne takeOne:
                Act("take one", () => TakeOne(takeOne.ConfigId, takeOne.OwnerId));
                break;
            case PageCommand.TakeSome takeSome:
                Act($"take {takeSome.Count}", () => TakeSome(takeSome.ConfigId, takeSome.OwnerId, takeSome.Count));
                break;
            case PageCommand.KeepFill:
                Act("fill the bag from the keep list", KeepFill);
                break;
            case PageCommand.Toggle:
                ToggleOpen();
                break;
            case PageCommand.PutOne putOne:
                Act("put one", () => PutOne(putOne.ConfigId, putOne.OwnerId, putOne.TargetOwnerId));
                break;
            case PageCommand.TakeAll takeAll:
                Act("take all", () => Take(stack => stack.ConfigId == takeAll.ConfigId));
                break;
            case PageCommand.PutAway putAway:
                Act("put away", () => PutAway(stack => stack.ConfigId == putAway.ConfigId));
                break;
            case PageCommand.PutAwayBag:
                Act("put away whole bag", () => PutAway(_ => true));
                break;
            case PageCommand.PutAwayFloor:
                Act("put away floor items", PutAwayFloor);
                break;
            case PageCommand.SetKeep setKeep:
                Act($"keep {setKeep.Amount} of item {setKeep.ConfigId}", () => ChangeKeep(list => list.With(setKeep.ConfigId, setKeep.Amount), setKeep.ConfigId));
                break;
            case PageCommand.RemoveKeep removeKeep:
                Act($"stop keeping item {removeKeep.ConfigId}", () => ChangeKeep(list => list.Without(removeKeep.ConfigId), removeKeep.ConfigId));
                break;
            case PageCommand.SendCatalog:
                SendCatalog();
                break;
            case PageCommand.StationList stationList:
                SendStation(stationList.Kind, stationList.HasList);
                break;
            case PageCommand.Column column:
                _columnKind = column.Kind;
                SendColumn(column.Kind, column.HasList);
                break;
            case PageCommand.ColumnClose:
                _columnKind = null;
                _isColumnStale = false;
                _columnAnswers.Forget();
                break;
            case PageCommand.MoveItems move:
                Act($"move {(move.Amount == 0 ? "all" : move.Amount.ToString())} of item {move.ConfigId}", () => MoveItems(move.ConfigId, move.FromId, move.ToId, move.Amount));
                break;
            case PageCommand.MoveRanks ranks:
                SendRanks(ranks.ConfigId, ranks.FromId);
                break;
            case PageCommand.OpenStorage openStorage:
                OpenBesideBag(openStorage.OwnerId);
                break;
            case PageCommand.Close:
                Close();
                break;
            case PageCommand.Focus { IsFocused: true }:
                ClaimKeyboard();
                break;
            case PageCommand.Focus:
                ReleaseKeyboard();
                break;
            case PageCommand.Menu { IsOpen: true }:
                MenuOpened();
                break;
            case PageCommand.Menu:
                MenuClosed();
                break;
            case PageCommand.Ready:
                _log("page script ready");
                // A reloaded page has no home window, and one left marked open would hold the game's hotkeys for good.
                MenuClosed();
                // Nor does it have a focused field, and a claim left behind would keep Esc from closing the panel.
                ReleaseKeyboard();
                // A reloaded page has lost the HUD button's state, so the next check sends it again; the same for its station list.
                _sentLive = null;
                _stationAnswers.Forget();
                // The same for the bag column: the page has none up, and needs telling whether it may offer one.
                _sentBagColumn = null;
                _columnKind = null;
                _isColumnStale = false;
                _columnAnswers.Forget();
                ReopenAfterReload();
                break;
            case PageCommand.NoScript:
                MenuClosed();
                _page.Install();
                break;
            case PageCommand.Unknown unknown:
                _log("page said: " + unknown.Text);
                break;
            default:
                throw new InvalidOperationException("unhandled page command " + command);
        }
    }

    /// <summary>A reloaded web view starts with the panel shut, so a panel the game thinks is open is drawn again.</summary>
    private void ReopenAfterReload()
    {
        if (!_isOpen) return;

        if (!TryReadView("reopen", out var view, out var notReady))
        {
            GiveUpOnFailedRead();

            return;
        }

        _shownView = view;
        _page.Open(view.Full());
        ShowFreshPanelStatus(notReady);
    }

    /// <summary>
    /// Puts the basket's contents away, for Neighbor Basket's button through <see cref="BasketApi"/>. Main thread only.
    /// Returns the result line, which also shows on this mod's status line.
    /// </summary>
    public string PutAwayBasketNow() => Act("put away basket", PutAwayBasket);

    private string PutAwayBasket()
    {
        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        if (StoragePlan.PutAwayBasket(_inventory, LoggedFacts) is not { } steps) return Texts.NoBasket.Pick(IsChinese);

        if (steps.Count == 0) return Texts.BasketEmpty.Pick(IsChinese);

        return Execute(steps, MoveAndLog);
    }

    private string Act(string name, Func<string> action)
    {
        _log(name);
        string status;

        try
        {
            status = action();
        }
        catch (Exception ex)
        {
            status = Texts.Failed.Pick(IsChinese);
            _log(name + " failed: " + ex);
        }
        finally
        {
            _game.Forget();
        }

        _log("  " + status);
        _page.Status(_status.Result(status));

        if (_isOpen) PushView();

        if (_columnKind != null) _isColumnStale = true;

        return status;
    }

    /// <summary>The inventory is read again first: the bag button works with the panel shut, when nothing here is fresh.</summary>
    private string Take(Func<ItemStack, bool> wanted)
    {
        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        return Execute(StoragePlan.Take(_inventory, _inventory.Stacks.Where(wanted)), MoveAndLog);
    }

    private string TakeOne(int configId, long ownerId)
    {
        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        // The floor gives up whole stacks, so one unit takes the smallest stack.
        if (ownerId == Inventory.FloorOwnerId) return PickUpItems(configId, _inventory.Bag?.OwnerId ?? ownerId, 1);

        return Execute(StoragePlan.TakeOne(_inventory, configId, ownerId), MoveOneAndLog);
    }

    private string TakeSome(int configId, long ownerId, int count)
    {
        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        var steps = UnitTake.Plan(_inventory, _inventory.Stacks.Where(stack => stack.ConfigId == configId && stack.OwnerId == ownerId), count);

        return UnitTake.Describe(new UnitReport(RunUnits(steps), Array.Empty<int>()), _inventory);
    }

    /// <summary>Kept items short in the bag come out of the home storages; the ones none of them hold are named.</summary>
    private string KeepFill()
    {
        if (!_keep.TryRead()) return Texts.KeepNotRead.Pick(IsChinese);

        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        AddNames(_keep.List);
        var steps = UnitTake.Fill(_inventory, _keep.List);
        var none = UnitTake.NoneStored(_inventory, _keep.List);

        if (steps.Count == 0 && none.Count == 0) return Texts.KeepFilled.Pick(IsChinese);

        return UnitTake.Describe(new UnitReport(RunUnits(steps), none), _inventory);
    }

    private IReadOnlyDictionary<int, int> RunUnits(IReadOnlyList<UnitStep> steps)
    {
        if (_isVerbose)
        {
            foreach (var step in steps) _log($"  plan {step.Units} of {Describe(step.Stack)} -> bag");
        }

        return UnitTake.Run(steps, MoveAndLog, MoveUnitAndLog, RestOf);
    }

    /// <summary>One unit off a stack, or the whole stack's count when the game could only move all of it.</summary>
    private int MoveUnitAndLog(ItemStack stack, long targetOwnerId)
    {
        switch (_game.MoveOne(stack, targetOwnerId))
        {
            case UnitMove.One:
                return 1;
            case UnitMove.WholeStack:
                _log($"  {Describe(stack)} moved whole (Stacking is not installed or could not split it)");

                return stack.Count;
            default:
                _log($"  move one {Describe(stack)} -> {_inventory.StorageName(targetOwnerId)}: refused");

                return 0;
        }
    }

    /// <summary>What stayed in the storage after one unit of the stack left: same item, one fewer, under a new id.</summary>
    private ItemStack? RestOf(ItemStack moved)
    {
        var rest = _game.ReadOwner(moved.OwnerId).FirstOrDefault(stack => stack.ConfigId == moved.ConfigId && stack.Count == moved.Count - 1 && stack.ItemId != moved.ItemId);

        if (rest == null) _log($"  the rest of {Describe(moved)} could not be found, so the take stops there");

        return rest;
    }

    private string PutOne(int configId, long ownerId, long targetOwnerId)
    {
        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        return Execute(StoragePlan.PutOne(_inventory, configId, ownerId, targetOwnerId, stack => _game.IsLocked(stack.ItemId)), MoveOneAndLog);
    }

    /// <summary>
    /// The keep list holds back its stacks first; what it kept is named after the result of the moves. A keep list that
    /// is there but unread puts nothing away, or the stacks it keeps would go to storage.
    /// </summary>
    private string PutAway(Func<ItemStack, bool> wanted)
    {
        if (_isKeepOn && !_keep.TryRead()) return Texts.Sentences(IsChinese, Texts.KeepNotRead.Pick(IsChinese), Texts.NothingPutAway.Pick(IsChinese));

        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        var bag = _inventory.Bag;

        if (bag == null) return Texts.NoBag.Pick(IsChinese);

        var split = BagKeep.Split(_inventory.Stacks.Where(stack => stack.OwnerId == bag.OwnerId && wanted(stack)), _isKeepOn ? _keep.List : KeepList.Empty, _game.DaysLeft, stack => _game.IsLocked(stack.ItemId));
        var kept = BagKeep.Describe(split, _inventory);

        if (_isVerbose) LogKept(split.Kept);

        var moved = Execute(StoragePlan.PutAway(_inventory, split.PutAway, LoggedFacts), MoveAndLog);

        return Texts.Sentences(IsChinese, moved, kept);
    }

    private void LogKept(IEnumerable<ItemStack> kept)
    {
        foreach (var stack in kept) _log($"  keep {Describe(stack)}");
    }

    private string ChangeKeep(Func<KeepList, KeepList> edit, int configId)
    {
        switch (_keep.Change(edit))
        {
            case KeepEdit.Saved:
                return KeptStatus(configId);
            case KeepEdit.NotRead:
                return Texts.KeepNotRead.Pick(IsChinese);
            case KeepEdit.NotSaved:
                return Texts.KeepNotSaved.Pick(IsChinese);
            default:
                throw new InvalidOperationException("unknown keep edit");
        }
    }

    private string KeptStatus(int configId)
    {
        var name = _game.NameOf(configId);

        if (!_keep.List.Has(configId)) return Texts.OffKeepList.Say(IsChinese, name);

        var amount = _keep.List.AmountOf(configId);

        return amount == 0 ? Texts.KeepingNone.Say(IsChinese, name) : Texts.Keeping.Say(IsChinese, amount, name);
    }

    private static bool IsChinese => GameLanguage.IsChinese();

    private static string NotAvailable(string reason) => Texts.NotAvailable.Say(IsChinese, reason);

    /// <summary>
    /// The keep list's catalog. A few thousand items once went out in one frame; now the build takes a slice of each
    /// frame (<see cref="AdvanceCatalog"/>) and the result is kept, so asking again for the same tables, world and
    /// language sends the kept one at once. A failed catalog is answered with an empty one, which the page takes as
    /// "ask again later".
    /// </summary>
    private void SendCatalog()
    {
        try
        {
            var isChinese = IsChinese;

            if (GameStorages.CatalogNow(isChinese) is not { } source)
            {
                _log("the item table is not loaded yet, the page will ask for the catalog again");
                _page.Catalog("[]");

                return;
            }

            var key = new CatalogKey(source.Table, source.World, isChinese);

            if (_catalogJson != null && _catalogKey == key)
            {
                _page.Catalog(_catalogJson);

                return;
            }

            // The build already running sends its catalog when it ends.
            if (_catalogJob != null && _catalogJobKey == key) return;

            _catalogJobKey = key;
            _catalogJob = new SlicedJob(CatalogBuild.Steps(AreIconsIn, source.Ids, source.EntryOf, IconPath, (items, json) =>
            {
                // An empty catalog (a table not filled in yet) is not kept, so the page's next ask builds it again.
                if (items.Count > 0)
                {
                    _catalogKey = key;
                    _catalogJson = json;
                }

                _page.Catalog(json);
                _log($"keep list catalog sent: {items.Count} items");
            }));
        }
        catch (Exception ex)
        {
            FailCatalog(ex);
        }
    }

    /// <summary>Runs the catalog build for up to 2 ms of this frame.</summary>
    private void AdvanceCatalog()
    {
        if (_catalogJob == null) return;

        try
        {
            _sliceEndsAt = Stopwatch.GetTimestamp() + SliceTicks;

            if (_catalogJob.Advance(_isSliceSpent)) _catalogJob = null;
        }
        catch (Exception ex)
        {
            FailCatalog(ex);
        }
    }

    private void FailCatalog(Exception ex)
    {
        _catalogJob = null;
        _log($"reading the item catalog failed, the page will ask again: {ex}");
        _page.Catalog("[]");
    }

    /// <summary>
    /// The home storage list beside a station, read fresh since the page asks after every click and every few seconds.
    /// An answer the page already holds is not sent again; an inventory that cannot be read yet sends nothing, and the
    /// page asks again.
    /// </summary>
    private void SendStation(StationKind kind, bool pageHasList)
    {
        if (!_isHomeListOn)
        {
            _stationAnswers.Forget();
            _page.Station("null");

            return;
        }

        try
        {
            // The list shows no spoilage, so the spoil clocks are not read.
            if (!RefreshInventory(out _, withClocks: false)) return;

            var answer = StationAnswer(kind);

            if (!_stationAnswers.IsNew(answer, pageHasList)) return;

            if (_page.Station(answer)) _stationAnswers.Sent(answer);
        }
        finally
        {
            _game.Forget();
        }
    }

    /// <summary>
    /// The list is built only when its print moved: the page asks every few seconds while a station is open, and an
    /// unchanged home answers the very same string without grouping and writing out every item again.
    /// </summary>
    private string StationAnswer(StationKind kind)
    {
        List<long>? tabs = null;
        BasketWish? wish = null;
        var isAway = false;

        if (kind == StationKind.Basket)
        {
            (tabs, wish) = _game.ReadBasketScreen();
        }
        else if (kind == StationKind.Storage)
        {
            isAway = GameStorages.IsExploring();
            tabs = _game.ReadLootScreen();
        }

        var print = ViewPrint.OfStation(_inventory, kind, GameStorages.ItemTable(), tabs, wish, isAway, _icons != null);

        if (print is { } unchanged && _builtStation.TryGet(unchanged, out var kept)) return kept;

        var answer = BuildStation(kind, tabs, wish, isAway);

        return print is { } fresh ? _builtStation.Keep(fresh, answer) : answer;
    }

    private string BuildStation(StationKind kind, List<long>? tabs, BasketWish? wish, bool isAway)
    {
        if (kind == StationKind.Basket) return StationView.Build(_inventory, kind, _game.Usable(kind), IconPath, GameStorages.IsWished(wish!), tabs);

        if (kind == StationKind.Storage) return StationView.Build(_inventory, kind, isAway ? _ => false : _game.Usable(kind), IconPath, tabs: tabs, isAway: isAway);

        return StationView.Build(_inventory, kind, _game.Usable(kind), IconPath);
    }

    /// <summary>The page offers the bag column only while the setting is on; it is told once per change and after each reload.</summary>
    private void SendBagColumn()
    {
        if (_sentBagColumn == _isBagColumnOn) return;

        if (!_page.BagColumn(_isBagColumnOn)) return;

        _sentBagColumn = _isBagColumnOn;

        if (_isBagColumnOn) return;

        _columnKind = null;
        _isColumnStale = false;
        _columnAnswers.Forget();
    }

    private void SendColumnSafely()
    {
        _isColumnStale = false;

        if (_columnKind is not { } kind) return;

        try
        {
            SendColumn(kind, pageHasList: true);
        }
        catch (Exception ex)
        {
            _log($"sending the bag column failed: {ex}");
        }
    }

    /// <summary>
    /// What changed in the bag column since the page last took an answer. Nothing is built or sent while the column
    /// is off, and an inventory that cannot be read yet sends nothing: the page asks again at the game's next change.
    /// </summary>
    private void SendColumn(StationKind kind, bool pageHasList)
    {
        if (!_isBagColumnOn) return;

        try
        {
            if (!RefreshInventory(out _)) return;

            var floor = _game.ReadFloor();
            AddNames(floor);
            var bag = _inventory.Bag;
            var input = new ColumnInput(_inventory, kind, _game.DaysLeft, _game.CellsOf, ColumnItemOf(kind), bag == null ? null : GameStorages.BagWeight(bag.OwnerId), _icons != null, _game.TabOrder(), floor);

            if (_columnAnswers.Diff(input, pageHasList) is not { } delta) return;

            if (_page.Column(delta.Json)) _columnAnswers.Sent(delta);
        }
        finally
        {
            _game.Forget();
        }
    }

    private Func<int, ColumnItem> ColumnItemOf(StationKind kind)
    {
        var usable = _game.Usable(kind);

        return configId =>
        {
            var (width, height) = GameStorages.ItemSize(configId);

            return new ColumnItem(_inventory.ItemName(configId), IconPath(configId), width, height, usable(new ItemStack(0, configId, 1, 0)));
        };
    }

    /// <summary>
    /// The page's move, checked again here on a fresh read: both places must be in the column, and locked items stay
    /// put. Moves go one unit at a time when only part of a stack goes, as the bag button's take does.
    /// </summary>
    private string MoveItems(int configId, long fromId, long toId, int amount)
    {
        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        if (fromId == Inventory.FloorOwnerId) return PickUpItems(configId, toId, amount);

        var steps = ColumnMove.Plan(_inventory, configId, fromId, toId, amount, stack => _game.IsLocked(stack.ItemId));

        if (_isVerbose)
        {
            foreach (var step in steps) _log($"  plan {step.Units} of {Describe(step.Stack)} -> {_inventory.StorageName(toId)}");
        }

        return ColumnMove.Describe(_inventory, steps, UnitTake.Run(steps, MoveAndLog, MoveUnitAndLog, RestOf), toId);
    }

    /// <summary>One kind of item from the floor into a storage. Call on a fresh read.</summary>
    private string PickUpItems(int configId, long toId, int amount)
    {
        var floor = _game.ReadFloor();
        AddNames(floor);

        var steps = ColumnMove.PickUps(_inventory, floor, configId, toId, amount);
        var moved = steps.Sum(step => PickUpAndLog(step.Stack, step.Target));

        return ColumnMove.Describe(_inventory, steps, new Dictionary<int, int> { [configId] = moved }, toId);
    }

    /// <summary>The Move to menu's places, best first. Tags are judged on a read with the spoil clocks, as put away judges them.</summary>
    private void SendRanks(int configId, long fromId)
    {
        try
        {
            if (!RefreshInventory(out _)) return;

            var answer = ColumnMove.Ranks(_inventory, fromId == Inventory.FloorOwnerId ? _game.ReadFloor() : Array.Empty<ItemStack>(), configId, fromId, LoggedFacts, _game.CellsOf, ColumnItemOf(_columnKind ?? StationKind.Cooking));
            _page.Ranks(answer);
        }
        finally
        {
            _game.Forget();
        }
    }

    private void OpenBesideBag(long ownerId)
    {
        _log(ownerId == -1 ? "close the storage beside the bag" : $"open {_inventory.StorageName(ownerId)} beside the bag");
        Run(BesideBag.Start(ownerId, _game.IsBackpackShowing()));
    }

    /// <summary>Run once a frame after the frame's commands, so a close sent on one frame is seen on the next.</summary>
    private void AdvanceBesideBag()
    {
        if (_besideBag is BesideBagStep.Idle) return;

        try
        {
            Run(BesideBag.Advance(_besideBag, _game.IsBackpackShowing()));
        }
        catch (Exception ex)
        {
            _besideBag = new BesideBagStep.Idle();
            _log($"showing a storage beside the bag failed: {ex}");
        }
    }

    private void Run(BesideBagTick tick)
    {
        _besideBag = tick.Next;

        switch (tick.Command)
        {
            case BesideBagCommand.CloseBackpack:
                _game.CloseBackpack();
                break;
            case BesideBagCommand.AskForBags:
                if (!_game.AskForBags(tick.OwnerId)) _page.Status(_status.Result(NotAvailable(Texts.NoWorld.Pick(IsChinese))));
                break;
            case BesideBagCommand.ReportStuck:
                _log($"the bag screen did not close within {BesideBag.CloseFrameLimit} frames, so the storage was not shown");
                break;
            case BesideBagCommand.None:
                break;
            default:
                throw new InvalidOperationException("unhandled beside-bag command " + tick.Command);
        }
    }

    /// <summary>Floor items are not in the storage read, so their names are added before anything is logged.</summary>
    private string PutAwayFloor()
    {
        if (!RefreshInventory(out var reason)) return NotAvailable(reason);

        var floor = _game.ReadFloor();

        if (floor.Count == 0) return Texts.NothingOnFloor.Pick(IsChinese);

        AddNames(floor);

        return Execute(StoragePlan.PutAwayFloor(_inventory, floor, LoggedFacts), (stack, targetOwnerId) => PickUpAndLog(stack, targetOwnerId) == stack.Count);
    }

    private string Execute(IReadOnlyList<MoveStep> steps, Func<ItemStack, long, bool> tryMove)
    {
        if (_isVerbose) LogPlan(steps);

        return MoveRunner.Describe(MoveRunner.Run(steps, tryMove), _inventory);
    }

    private void LogPlan(IReadOnlyList<MoveStep> steps)
    {
        foreach (var step in steps) _log($"  plan {Describe(step.Stack)} -> {(step.Targets.Count == 0 ? "no storage wants it" : string.Join(", ", step.Targets.Select(_inventory.StorageName)))}");
    }

    private bool MoveAndLog(ItemStack stack, long targetOwnerId)
    {
        var isMoved = _game.Move(stack, targetOwnerId);
        _log($"  move {Describe(stack)} -> {_inventory.StorageName(targetOwnerId)}: {(isMoved ? "ok" : "refused")}");

        return isMoved;
    }

    private bool MoveOneAndLog(ItemStack stack, long targetOwnerId)
    {
        var moved = _game.MoveOne(stack, targetOwnerId);
        var how = moved switch
        {
            UnitMove.One => "ok",
            UnitMove.WholeStack => "ok, whole stack (Stacking is not installed or could not split it)",
            _ => "refused",
        };

        _log($"  move one {Describe(stack)} -> {_inventory.StorageName(targetOwnerId)}: {how}");

        return moved != UnitMove.Refused;
    }

    /// <summary>How many units left the floor.</summary>
    private int PickUpAndLog(ItemStack stack, long targetOwnerId)
    {
        var taken = _game.PickUp(stack, targetOwnerId);
        _log($"  pick up {Describe(stack)} -> {_inventory.StorageName(targetOwnerId)}: {(taken == stack.Count ? "ok" : taken > 0 ? $"only {taken}" : "refused")}");

        return taken;
    }

    private PutFacts LoggedFacts => new(Logged(_game.Rank), Logged(_game.RackRank));

    private Func<ItemStack, Storage, PutRank?> Logged(Func<ItemStack, Storage, PutRank?> rankOf) => (stack, storage) =>
    {
        var rank = rankOf(stack, storage);

        if (_isVerbose && rank.HasValue) _log($"  rank {Describe(stack)} in {storage.Name}: level {rank.Value.Level}, specificity {rank.Value.Specificity}");

        return rank;
    };

    private string Describe(ItemStack stack) => $"{_inventory.ItemName(stack.ConfigId)} x{stack.Count} (item {stack.ItemId}) from {_inventory.StorageName(stack.OwnerId)}";

    /// <summary>How many slots one of the item takes.</summary>
    private static int AreaOf(int configId)
    {
        var (width, height) = GameStorages.ItemSize(configId);

        return width * height;
    }

    /// <summary>The game's picture of the furniture a storage is; null for the bag, the drawer and the floor.</summary>
    private string? StorageIcon(long ownerId)
    {
        if (_icons == null || _game.StorageKindOf(ownerId) is not { } kind) return null;

        if (_storageIcons.TryGetValue(kind, out var cached)) return cached;

        return _storageIcons[kind] = _icons.Resolve(GameStorages.FurnitureIconName(kind));
    }

    /// <summary>
    /// The item's web icon, or null (a letter) while the icon folder is still being read; the view's print counts the
    /// icons arriving, so the panel is drawn again with them. A path, once found, is kept: neither the files nor the
    /// item table change while the game runs.
    /// </summary>
    private string? IconPath(int configId)
    {
        if (_icons == null) return null;

        if (_iconPaths.TryGetValue(configId, out var cached)) return cached;

        return _iconPaths[configId] = _icons.Resolve(_game.IconName(configId));
    }

    /// <summary>
    /// Whether the icon folder has been read, starting the read (on a worker thread) the first time it is asked. The
    /// result is taken in here, on the main thread, so the panel never sees a half-built index.
    /// </summary>
    private bool AreIconsIn()
    {
        if (_icons != null) return true;

        _iconScan ??= WebIcons.StartScan();

        if (!_iconScan.IsCompleted) return false;

        var (icons, note) = _iconScan.Status == TaskStatus.RanToCompletion
            ? _iconScan.Result
            : (IconIndex.Empty, "no web icons, items will show letters instead: " + (_iconScan.Exception?.GetBaseException().Message ?? "the read was cancelled"));

        _icons = icons;
        _iconScan = null;
        _log(note);

        return true;
    }

    /// <summary>The icon name format is a guess from the file names, so the first view logs how well it matched.</summary>
    private void LogIconsOnce()
    {
        if (_hasLoggedIcons || _iconPaths.Count == 0) return;

        _hasLoggedIcons = true;
        var missing = _iconPaths.Where(entry => entry.Value == null).Select(entry => entry.Key).ToList();
        var sample = _iconPaths.Keys.Take(3).Select(configId => $"{configId}: \"{_game.IconName(configId)}\" -> {_iconPaths[configId] ?? "none"}");

        _log($"icons: {_iconPaths.Count - missing.Count} of {_iconPaths.Count} items matched a web icon; samples {string.Join("; ", sample)}");

        if (missing.Count > 0) _log($"  first unmatched: {string.Join("; ", missing.Take(3).Select(configId => $"{configId}: \"{_game.IconName(configId)}\""))}");
    }
}
