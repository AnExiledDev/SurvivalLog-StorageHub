using Jint;
using Xunit;

namespace StorageHub.Tests;

/// <summary>
/// The bag column beside the stove, run on the fake page. The fake counts every write to an element (text, class,
/// attribute, style, children), every element made, every frame asked for and every listener still attached, so the
/// tests can say how much work a change caused.
/// </summary>
public class ColumnPageTests
{
    // Frames, an IntersectionObserver, listeners that really come off, and counters for writes and new elements.
    private const string Fakes = """
        var writes = [];
        var created = 0;
        var frameAsks = 0;
        var frames = {};
        var nextFrame = 1;
        var observers = [];
        var liveListeners = [];
        var columnEvents = [];
        var coreSent = [];
        var picks = [];
        var pointAt = null;
        var proto = FakeElement.prototype;

        ['setAttribute', 'removeAttribute', 'appendChild', 'insertBefore', 'removeChild'].forEach(function (name) {
          var original = proto[name];

          proto[name] = function () {
            writes.push(this);

            return original.apply(this, arguments);
          };
        });
        ['textContent', 'className'].forEach(function (name) {
          var described = Object.getOwnPropertyDescriptor(proto, name);

          Object.defineProperty(proto, name, {
            configurable: true,
            get: described.get,
            set: function (value) {
              writes.push(this);
              described.set.call(this, value);
            }
          });
        });

        proto.addEventListener = function (type, fn) {
          (this.listeners[type] = this.listeners[type] || []).push(fn);
          liveListeners.push([this, type, fn]);
        };
        proto.removeEventListener = function (type, fn) {
          var target = this;

          this.listeners[type] = (this.listeners[type] || []).filter(function (f) { return f !== fn; });
          liveListeners = liveListeners.filter(function (l) { return !(l[0] === target && l[1] === type && l[2] === fn); });
        };

        function track(target) {
          target.addEventListener = function (type, fn) { liveListeners.push([target, type, fn]); };
          target.removeEventListener = function (type, fn) {
            liveListeners = liveListeners.filter(function (l) { return !(l[0] === target && l[1] === type && l[2] === fn); });
          };
        }

        function fireOn(target, type, event) {
          liveListeners.filter(function (l) { return l[0] === target && l[1] === type; }).forEach(function (l) { l[2](event); });
        }

        track(gameDoc);
        track(gameWindow);

        var makeElement = gameDoc.createElement.bind(gameDoc);

        gameDoc.createElement = function (tag) {
          var element = makeElement(tag);
          var style = element.style;

          created++;
          element.style = new Proxy(style, { set: function (t, k, v) { writes.push(element); t[k] = v; return true; } });

          return element;
        };
        gameDoc.elementFromPoint = function () { return pointAt; };

        gameWindow.requestAnimationFrame = function (fn) {
          frameAsks++;
          frames[nextFrame] = fn;

          return nextFrame++;
        };
        gameWindow.cancelAnimationFrame = function (id) { delete frames[id]; };

        function runFrames() {
          var due = frames;

          frames = {};
          Object.keys(due).forEach(function (id) { due[id](); });
        }

        function pendingFrames() { return Object.keys(frames).length; }

        gameWindow.IntersectionObserver = function (callback) {
          var observer = this;

          observer.watched = [];
          observer.isOff = false;
          observer.observe = function (node) { if (observer.watched.indexOf(node) < 0) observer.watched.push(node); };
          observer.unobserve = function (node) { observer.watched = observer.watched.filter(function (n) { return n !== node; }); };
          observer.disconnect = function () { observer.watched = []; observer.isOff = true; };
          observer.callback = callback;
          observers.push(observer);
        };

        function scrollToMore() {
          observers.forEach(function (o) {
            if (o.watched.length) o.callback(o.watched.map(function (n) { return { isIntersecting: true, target: n }; }));
          });
        }

        gameWindow.core = { UnitySendEvent: function (name, data) { coreSent.push([name, data]); } };
        window.CustomEvent = function (type) { this.type = type; };
        window.dispatchEvent = function (event) { columnEvents.push(event.type); return true; };

        // n kinds of item in the box, three of each; kind i is config 500 + i, held as item 1000 + i.
        function cards(n, nameOf) {
          var stacks = [];
          var items = {};

          for (var i = 0; i < n; i++) {
            stacks.push([String(1000 + i), 500 + i, 3, null]);
            items[String(500 + i)] = [nameOf ? nameOf(i) : 'Item ' + i, 'icons/' + i + '.png', 1, 1, i % 2 === 0];
          }

          return { stacks: stacks, items: items };
        }

        function answer(box, isFull) {
          return {
            kind: 'cooking', full: !!isFull, order: ['100', '300', '200'], bag: '100', weight: [4.5, 30],
            storages: [
              { id: '100', name: 'Bag', isBag: true, stacks: [['9001', 900, 2, 50]], cells: [1, 24] },
              { id: '300', name: 'Wooden Box', stacks: box.stacks, cells: [box.stacks.length, 240] },
              { id: '200', name: 'Fridge', stacks: [['9002', 901, 1, null]], cells: [1, 40] }
            ],
            items: Object.assign({ '900': ['Apple', 'icons/a.png', 1, 1, true], '901': ['Rope', 'icons/r.png', 1, 1, false] }, box.items)
          };
        }

        var columnHost = gameEl(gameDoc.body, 'div', 'hub-host');
        var pot = gameEl(gameDoc.body, 'div', 'pot');
        var handle = null;

        function mount() {
          window.__storagehub.bagColumn(true);
          handle = window.__slbagcolumn.mount(columnHost, {
            kind: 'cooking',
            onPick: function (id, name) { picks.push([id, name]); },
            dropTarget: function () { return pot; }
          });

          return handle;
        }

        // Mounts, takes the box's data, shows the box and settles; the counters start from zero after.
        function showBox(box) {
          mount();
          window.__storagehub.column(answer(box, true));
          handle.setOwner('300');
          runFrames();
          writes = [];
          created = 0;
          frameAsks = 0;
        }

        function root() { return gameDoc.querySelector('.slbc'); }

        function button(act) { return gameDoc.querySelectorAll('button').filter(function (b) { return b.getAttribute('data-act') === act; })[0] || null; }

        function newListeners(before) { return liveListeners.filter(function (l) { return before.indexOf(l) < 0; }).length; }

        function tiles() { return gameDoc.querySelectorAll('.slbc-it'); }

        function shownTiles() { return tiles().filter(function (t) { return t.style.display !== 'none'; }); }

        function tile(cfg) { return tiles().filter(function (t) { return t.getAttribute('data-cfg') === String(cfg); })[0] || null; }

        function railRow(id) { return gameDoc.querySelectorAll('.slbc-rr').filter(function (r) { return r.getAttribute('data-id') === id; })[0] || null; }

        function touchedTiles() {
          var seen = [];

          writes.forEach(function (node) {
            var t = node.closest ? node.closest('.slbc-it') : null;

            if (t && seen.indexOf(t) < 0) seen.push(t);
          });

          return seen;
        }

        function click(node) { root().fire('click', { target: node }); }

        function lastPosted(prefix) {
          return posted.filter(function (m) { return m.indexOf('slmod|storagehub|' + prefix) === 0; }).pop() || '';
        }
        """;

    private readonly Engine _engine = new();

    public ColumnPageTests()
    {
        _engine.Execute(Resource("StorageHub.Tests.PageFake.js"));
        _engine.Execute(Resource("ExiledToolkit.api.js"));
        _engine.Execute(Resource("StorageHub.page.js"));
        // The stove's page, the same as in StationPollTests.
        _engine.Execute(
            "gameWindow.MutationObserver = function () { this.observe = function () {}; this.disconnect = function () {}; };" +
            "var host = gameEl(gameDoc.body, 'div', 'cooking-system');" +
            "var panel = gameEl(host, 'div', 'panel');" +
            "var bar = gameEl(panel, 'div', 'bag-tabs'); bar.id = 'bagTabs';" +
            "var pinned = gameEl(bar, 'div', 'bag-tab-pinned-slot'); pinned.id = 'bagTabPinned';" +
            "gameEl(pinned, 'div', 'bag-tab active').textContent = 'Inventory';" +
            "gameEl(bar, 'div', 'bag-tabs-scroll');" +
            "document.frames.push({ src: 'file:///D:/Game/WebUI/Cooking/Cooking.html', contentDocument: gameDoc, contentWindow: gameWindow });");
        _engine.Execute(Fakes);
        _engine.Execute("window.__storagehub.live(true, ''); poll();");
    }

    // ---- How much work a change costs ----

    [Fact]
    public void A_storage_with_200_kinds_builds_one_batch_of_tiles_until_the_list_is_scrolled()
    {
        _engine.Execute("showBox(cards(200));");

        var built = Number("tiles().length");

        Assert.InRange(built, 1, 48);

        _engine.Execute("scrollToMore(); runFrames();");

        Assert.Equal(built * 2, Number("tiles().length"));
    }

    [Fact]
    public void The_same_data_twice_writes_nothing()
    {
        _engine.Execute("showBox(cards(30)); window.__storagehub.column(answer(cards(30), false));");

        Assert.Equal(0, Number("pendingFrames()"));

        _engine.Execute("window.__storagehub.column(answer(cards(30), true)); runFrames();");

        Assert.Equal(0, Number("writes.length"));
        Assert.Equal(0, Number("created"));
    }

    [Fact]
    public void One_changed_count_touches_one_tile()
    {
        _engine.Execute("showBox(cards(30)); var box = cards(30); box.stacks[5][2] = 7; window.__storagehub.column(answer(box, false)); runFrames();");

        Assert.Equal(1, Number("touchedTiles().length"));
        Assert.True(Is("touchedTiles()[0] === tile(505)"));
        Assert.Equal("7", Text("tile(505).querySelector('b').textContent"));
        Assert.Equal(0, Number("created"));
    }

    [Fact]
    public void Picking_another_item_touches_two_tiles()
    {
        _engine.Execute("showBox(cards(30)); click(tile(503)); runFrames(); writes = []; click(tile(507)); runFrames();");

        Assert.Equal(2, Number("touchedTiles().length"));
        Assert.True(Is("tile(507).classList.contains('sel') && !tile(503).classList.contains('sel')"));
        Assert.Equal(0, Number("created"));
    }

    [Fact]
    public void Search_only_shows_and_hides_tiles()
    {
        // The first batch is all Apples, the rest Rope, so a search for some Apples has every match built already.
        _engine.Execute(
            "showBox(cards(200, function (i) { return (i < 40 ? 'Apple ' : 'Rope ') + i; }));" +
            "var q = gameDoc.querySelector('.slbc-q'); q.value = 'apple 1'; root().fire('input', { target: q }); runFrames();");

        Assert.Equal(0, Number("created"));
        // Apple 1 and Apple 10 to 19.
        Assert.Equal(11, Number("shownTiles().length"));
    }

    [Fact]
    public void Twenty_changes_in_one_frame_draw_once()
    {
        _engine.Execute(
            "showBox(cards(30));" +
            "for (var i = 1; i <= 20; i++) { var box = cards(30); box.stacks[0][2] = 10 + i; window.__storagehub.column(answer(box, false)); }");

        Assert.Equal(1, Number("frameAsks"));

        _engine.Execute("runFrames();");

        Assert.Equal("30", Text("tile(500).querySelector('b').textContent"));
        Assert.Equal(0, Number("pendingFrames()"));
    }

    [Fact]
    public void An_idle_column_leaves_no_timer_or_frame_waiting()
    {
        _engine.Execute("var timersBefore = Object.keys(timers).length; var intervalsBefore = intervals.length; showBox(cards(30));");

        Assert.Equal(0, Number("pendingFrames()"));
        Assert.Equal(Number("timersBefore"), Number("Object.keys(timers).length"));
        Assert.Equal(Number("intervalsBefore"), Number("intervals.length"));
    }

    [Fact]
    public void Closing_the_column_leaves_no_listener_node_or_observer()
    {
        _engine.Execute(
            "var listenersBefore = liveListeners.slice();" +
            "showBox(cards(60));" +
            // A press that is still down when the column closes has its page listeners on.
            "root().fire('pointerdown', { target: tile(502), clientX: 10, clientY: 10 });" +
            "handle.unmount(); handle.unmount();");

        Assert.Equal(0, Number("newListeners(listenersBefore)"));
        Assert.False(Is("root()"));
        Assert.False(Is("gameDoc.getElementById('slbc-style')"));
        Assert.True(Is("observers.every(function (o) { return o.isOff; })"));
        Assert.Equal(0, Number("pendingFrames()"));
        Assert.Equal("slmod|storagehub|columnClose", Text("lastPosted('columnClose')"));
        Assert.Equal(1, Number("posted.filter(function (m) { return m === 'slmod|storagehub|columnClose'; }).length"));
    }

    // ---- The contract with the hubs ----

    [Fact]
    public void The_setting_offers_the_column_and_tells_the_hubs_each_time_it_changes()
    {
        _engine.Execute("window.__storagehub.bagColumn(true);");

        Assert.Equal(1, Number("window.__slbagcolumn.v"));
        Assert.True(Is("typeof window.__slbagcolumn.mount === 'function'"));

        _engine.Execute("window.__storagehub.bagColumn(false);");

        Assert.True(Is("window.__slbagcolumn === null"));
        Assert.Equal("slbagcolumn,slbagcolumn", Text("columnEvents.join(',')"));
    }

    [Fact]
    public void A_kind_without_a_column_gets_no_handle()
    {
        _engine.Execute("window.__storagehub.bagColumn(true);");

        Assert.True(Is("window.__slbagcolumn.mount(columnHost, { kind: 'dye' }) === null"));
        Assert.False(Is("root()"));
    }

    [Fact]
    public void Turning_the_setting_off_takes_the_column_down()
    {
        _engine.Execute("showBox(cards(3)); window.__storagehub.bagColumn(false);");

        Assert.False(Is("root()"));
        Assert.Equal("slmod|storagehub|columnClose", Text("lastPosted('columnClose')"));
    }

    [Fact]
    public void Mounting_asks_the_plugin_for_everything()
    {
        _engine.Execute("mount();");

        Assert.Equal("slmod|storagehub|column|cooking|0", Text("lastPosted('column|')"));
    }

    [Fact]
    public void Needed_items_light_their_tiles_and_dot_the_storages_that_hold_them()
    {
        _engine.Execute("showBox(cards(10)); handle.need([504, 901]); runFrames();");

        Assert.True(Is("tile(504).classList.contains('need')"));
        Assert.False(Is("tile(505).classList.contains('need')"));
        Assert.Equal("", Text("railRow('200').querySelector('i').style.display"));
        Assert.Equal("", Text("railRow('300').querySelector('i').style.display"));
        Assert.Equal("none", Text("railRow('100').querySelector('i').style.display"));

        // The same list again is not a change.
        _engine.Execute("frameAsks = 0; handle.need([901, 504]);");

        Assert.Equal(0, Number("frameAsks"));
    }

    [Fact]
    public void Picking_an_item_tells_the_hub_once_and_clearing_it_says_nothing_is_picked()
    {
        _engine.Execute("showBox(cards(10)); click(tile(503)); click(tile(503)); runFrames(); click(button('clear'));");

        Assert.Equal("503,Item 3|0,", Text("picks.map(function (p) { return p.join(','); }).join('|')"));
    }

    [Fact]
    public void Move_to_asks_for_the_best_places_and_moves_all_of_them_to_the_one_clicked()
    {
        _engine.Execute(
            "showBox(cards(10));" +
            "root().fire('contextmenu', { target: tile(504), preventDefault: function () {} }); runFrames();");

        Assert.Equal("slmod|storagehub|ranks|504|300", Text("lastPosted('ranks|')"));

        _engine.Execute(
            "window.__storagehub.ranks({ cfg: 504, from: '300', list: [['200', 3, 0], ['100', 1, 20]] }); runFrames();" +
            "click(gameDoc.querySelectorAll('.slbc-pr')[1]);");

        Assert.Equal("slmod|storagehub|move|504|300|100|0", Text("lastPosted('move|')"));
    }

    [Fact]
    public void Dragging_a_tile_onto_a_storage_moves_it_there()
    {
        _engine.Execute(
            "showBox(cards(10));" +
            "var listenersBefore = liveListeners.slice();" +
            "root().fire('pointerdown', { target: tile(506), clientX: 10, clientY: 10 });" +
            "pointAt = railRow('200');" +
            "fireOn(gameDoc, 'pointermove', { clientX: 40, clientY: 40 });" +
            "fireOn(gameDoc, 'pointerup', { clientX: 40, clientY: 40 });");

        Assert.Equal("slmod|storagehub|move|506|300|200|0", Text("lastPosted('move|')"));
        // The page listens for the pointer only while a press is down.
        Assert.Equal(0, Number("newListeners(listenersBefore)"));
    }

    /// <summary>The game's cooking page puts food in the pot on a right click; a left click opens the item's popup.</summary>
    [Fact]
    public void Dragging_food_onto_the_pot_puts_it_in()
    {
        _engine.Execute(
            "showBox(cards(1)); gameWindow.State = { bagOwnerId: 100 }; handle.setOwner('100'); runFrames();" +
            "root().fire('pointerdown', { target: tile(900), clientX: 10, clientY: 10 });" +
            "pointAt = pot;" +
            "fireOn(gameDoc, 'pointermove', { clientX: 40, clientY: 40 });" +
            "fireOn(gameDoc, 'pointerup', { clientX: 40, clientY: 40 });");

        Assert.Equal("[[\"ITEM_CLICK\",{\"itemId\":9001,\"rightClick\":true}]]", Text("JSON.stringify(coreSent)"));
    }

    // ---- The floor ----

    private const string FloorId = "-9223372036854775808";

    // The box, with an apple that spoils in two days and two piles of rope on the floor, and Home open on Everything.
    private void ShowFloor(string stacks = "[['7', 900, 3, 48], ['8', 901, 4, null], ['9', 901, 1, null]]")
    {
        _engine.Execute(
            "function floorOf(stacks) { return { id: '" + FloorId + "', name: 'Floor', isFloor: true, stacks: stacks, cells: [0, 0] }; }" +
            "function shownHome(cls) { return gameDoc.querySelectorAll(cls).filter(function (n) { return n.style.display !== 'none'; }); }" +
            "function floorRow(cfg) { return shownHome('.slbc-hr').filter(function (r) { return r.getAttribute('data-id') === '" + FloorId + "' && r.getAttribute('data-cfg') === String(cfg); })[0] || null; }" +
            "function scope(name) { return gameDoc.querySelectorAll('button').filter(function (b) { return b.getAttribute('data-scope') === name; })[0]; }" +
            "mount(); var full = answer(cards(3), true); full.storages.push(floorOf(" + stacks + ")); window.__storagehub.column(full); runFrames();" +
            "click(scope('all')); runFrames();");
    }

    [Fact]
    public void Home_starts_with_the_floor_which_has_no_open_button_and_is_not_in_the_storage_list()
    {
        ShowFloor();

        Assert.Equal("Floor,Wooden Box,Fridge", Text("shownHome('.slbc-hg').map(function (h) { return h.__name.textContent; }).join(',')"));
        Assert.Equal("none", Text("shownHome('.slbc-hg')[0].__open.style.display"));
        Assert.EndsWith("5", Text("floorRow(901).__count.textContent"));
        Assert.True(Is("railRow('" + FloorId + "') === null"));
    }

    [Fact]
    public void Food_on_the_floor_is_in_rotting_soon()
    {
        ShowFloor();
        _engine.Execute("click(scope('rot')); runFrames();");

        Assert.Contains("Floor", Text("floorRow(900).__tag.textContent"));
    }

    [Fact]
    public void Put_floor_away_counts_the_piles_and_dims_when_the_floor_is_empty()
    {
        ShowFloor();

        Assert.Equal("Put floor away 3", Text("button('floor').textContent"));
        Assert.False(Is("button('floor').classList.contains('nil')"));

        _engine.Execute("var part = answer(cards(3), false); part.storages = [floorOf([])]; window.__storagehub.column(part); runFrames();");

        Assert.Equal("Put floor away", Text("button('floor').textContent"));
        Assert.True(Is("button('floor').classList.contains('nil')"));
        Assert.Equal("Wooden Box,Fridge", Text("shownHome('.slbc-hg').map(function (h) { return h.__name.textContent; }).join(',')"));
    }

    [Fact]
    public void A_floor_item_goes_to_the_bag_even_when_the_stove_could_use_it()
    {
        ShowFloor();

        Assert.Equal("To bag", Text("floorRow(900).__tag.textContent"));

        _engine.Execute("root().fire('dblclick', { target: floorRow(900) });");

        Assert.Equal("slmod|storagehub|takeOne|900|" + FloorId, Text("lastPosted('takeOne|')"));
    }

    [Fact]
    public void Moving_a_floor_item_offers_no_amount_and_takes_all_of_it()
    {
        ShowFloor();
        _engine.Execute(
            "root().fire('contextmenu', { target: floorRow(901), preventDefault: function () {} }); runFrames();" +
            "window.__storagehub.ranks({ cfg: 901, from: '" + FloorId + "', list: [['200', 2, 1], ['100', 1, 20]] }); runFrames();");

        Assert.Equal("none", Text("button('one').style.display"));
        Assert.False(Is("button('all').style.display === 'none'"));

        _engine.Execute("click(gameDoc.querySelectorAll('.slbc-pr')[0]);");

        Assert.Equal("slmod|storagehub|move|901|" + FloorId + "|200|0", Text("lastPosted('move|')"));
    }

    [Fact]
    public void Dragging_a_storage_row_reorders_the_tabs_through_the_game()
    {
        _engine.Execute(
            "showBox(cards(3));" +
            "root().fire('pointerdown', { target: railRow('200'), clientX: 10, clientY: 10 });" +
            "pointAt = railRow('300');" +
            "fireOn(gameDoc, 'pointermove', { clientX: 10, clientY: 40 });" +
            "fireOn(gameDoc, 'pointerup', { clientX: 10, clientY: 40 });");

        Assert.Equal("TAB_REORDER 200 0 300", Text("coreSent.filter(function (s) { return s[0] === 'TAB_REORDER'; }).map(function (s) { return s[0] + ' ' + s[1].moved + ' ' + s[1].prev + ' ' + s[1].next; }).join('|')"));
    }

    [Fact]
    public void While_the_column_is_up_the_stove_gets_no_home_tab_and_gets_it_back_after()
    {
        _engine.Execute("mount(); poll(); window.__storagehub.station({ kind: 'cooking', storages: [] });");

        Assert.False(Is("gameDoc.querySelector('#bagTabs .slmh-tab')"));

        _engine.Execute("handle.unmount(); poll(); window.__storagehub.station({ kind: 'cooking', storages: [] });");

        Assert.True(Is("gameDoc.querySelector('#bagTabs .slmh-tab')"));
    }

    // Either event makes the stove's page measure and lay itself out again, and the tab row it is for is hidden.
    [Fact]
    public void Taking_the_home_tab_off_for_the_column_sends_the_page_no_resize_or_scroll()
    {
        _engine.Execute("window.__storagehub.station({ kind: 'cooking', storages: [] }); poll();");

        Assert.True(Is("gameDoc.querySelector('#bagTabs .slmh-tab')"));

        _engine.Execute("""
            var pageScrolls = 0;
            gameDoc.querySelector('#bagTabs').addEventListener('scroll', function () { pageScrolls++; });
            gameWindow.sent = [];
            mount();
            """);

        Assert.False(Is("gameDoc.querySelector('#bagTabs .slmh-tab')"));
        Assert.Equal("", Text("gameWindow.sent.join()"));
        Assert.Equal(0, Number("pageScrolls"));
    }

    private bool Is(string expression) => _engine.Evaluate($"!!({expression})").AsBoolean();

    private int Number(string expression) => (int)_engine.Evaluate(expression).AsNumber();

    private string Text(string expression) => _engine.Evaluate($"String({expression})").AsString();

    private static string Resource(string name)
    {
        using var stream = typeof(ColumnPageTests).Assembly.GetManifestResourceStream(name) ?? throw new InvalidOperationException(name + " is not embedded in the test assembly");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }
}
