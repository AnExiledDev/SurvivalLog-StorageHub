using Jint;
using StorageHub.Core;
using Xunit;
using static StorageHub.Tests.Fixtures;

namespace StorageHub.Tests;

/// <summary>
/// The Storage Hub window as the plugin ships it, with the Toolkit's text.js and look.js in front, run on the fake
/// page. Each test gives it the view the plugin builds and reads what it draws and what it asks the plugin for.
/// </summary>
public class HubWindowTests
{
    private static readonly HubExtras Extras = HubExtras.None with
    {
        CategoryOf = configId => configId == Rope ? (2, "Material") : (1, "Food"),
        DaysLeft = new Dictionary<long, float> { [1] = 5f, [2] = 1f, [4] = 3f },
        CellsOf = _ => 24,
    };

    private readonly Engine _engine = new();

    public HubWindowTests()
    {
        foreach (var name in new[] { "StorageHub.Tests.PageFake.js", "ExiledToolkit.api.js", "ExiledToolkit.text.js", "ExiledToolkit.look.js", "StorageHub.page.js" }) _engine.Execute(Resource(name));

        _engine.Execute(PageStatement.Script(isChinese: false, "F8"));
        _engine.Execute("window.__storagehub.live(true, '')");
    }

    [Fact]
    public void Every_item_gets_a_tile_with_its_total()
    {
        Open(Full());

        Assert.Equal("Red Apple 4,Red Berry 2,Rope 9", Tiles());
    }

    [Fact]
    public void Sorting_by_amount_puts_the_most_first()
    {
        Open(Full());
        Click("sort", "count");

        Assert.Equal("Rope 9,Red Apple 4,Red Berry 2", Tiles());
    }

    [Fact]
    public void Sorting_by_spoiling_puts_the_soonest_first_and_what_never_spoils_last()
    {
        Open(Full());
        Click("sort", "soon");

        Assert.Equal("Red Apple 4,Red Berry 2,Rope 9", Tiles());
    }

    /// <summary>The apples in the fridge keep for five days and only the bag's one spoils tomorrow, so in the fridge the berries come first.</summary>
    [Fact]
    public void Picking_a_place_shows_what_is_there_with_that_places_amounts_and_times()
    {
        Open(Full());
        Click("sort", "soon");
        Click("place", "200");

        Assert.Equal("Red Berry 2,Red Apple 3", Tiles());
    }

    [Fact]
    public void Picking_a_kind_shows_only_that_kind()
    {
        Open(Full());
        Click("cat", "2");

        Assert.Equal("Rope 9", Tiles());
    }

    [Fact]
    public void A_change_redraws_the_item_it_names_and_leaves_the_others()
    {
        var before = Parts(Home(Stack(1, Apple, 3, Fridge), Stack(3, Rope, 9, Box)));

        Open(before.Full());
        _engine.Execute("var ropeTile = " + Tile(Rope) + "; var appleTile = " + Tile(Apple) + ";");
        _engine.Execute("window.__storagehub.setData(" + Parts(Home(Stack(1, Apple, 8, Fridge), Stack(3, Rope, 9, Box))).Since(before) + ")");

        Assert.Equal("Red Apple 8,Rope 9", Tiles());
        Assert.True(Is(Tile(Rope) + " === ropeTile && " + Tile(Apple) + " === appleTile"));
    }

    [Fact]
    public void An_item_that_is_gone_leaves_the_list()
    {
        var before = Parts(Home(Stack(1, Apple, 3, Fridge), Stack(3, Rope, 9, Box)));

        Open(before.Full());
        _engine.Execute("window.__storagehub.setData(" + Parts(Home(Stack(1, Apple, 3, Fridge))).Since(before) + ")");

        Assert.Equal("Red Apple 3", Tiles());
    }

    [Fact]
    public void Take_all_on_a_storage_asks_for_that_storages_stacks()
    {
        Open(Full());
        Click("item", "1");
        Click("take", "1|200");

        Assert.Equal("slmod|storagehub|take|1|200", LastPosted());
    }

    [Fact]
    public void An_item_on_the_floor_can_be_picked_up_into_the_bag()
    {
        Open(HubView.Build(Home(Stack(1, Apple, 3, Fridge)), _ => null, extras: Extras with { Floor = new[] { Stack(9, Apple, 2, Floor) } }));
        Click("item", "1");
        Click("move", $"1|{Inventory.FloorOwnerId}|100|0");

        Assert.Equal($"slmod|storagehub|move|1|{Inventory.FloorOwnerId}|100|0", LastPosted());
    }

    [Fact]
    public void Opening_a_place_lists_where_its_items_can_go()
    {
        Open(Full());
        Click("item", "2");
        Click("loc", "300");

        Assert.Equal("slmod|storagehub|ranks|2|300", LastPosted());

        _engine.Execute("window.__storagehub.ranks({ cfg: 2, from: '300', list: [['200', 3, 0], ['400', 0, 0]] })");

        Assert.Equal("2|300|200|1,2|300|400|1", Text("shown('move').map(function (b) { return b.getAttribute('data-args'); }).join(',')"));
        Assert.True(Is("shown('move')[1].disabled && !shown('move')[0].disabled"));

        Click("move", "2|300|200|1");

        Assert.Equal("slmod|storagehub|move|2|300|200|1", LastPosted());
    }

    [Fact]
    public void An_item_added_to_the_keep_list_is_saved_once_the_clicks_stop()
    {
        Open(Full());
        Click("quickKeep", "2");

        Assert.False(Is("posted.some(function (m) { return m.indexOf('keepSet') >= 0; })"));

        _engine.Execute("Object.keys(timers).forEach(function (id) { if (timers[id]) runTimers(timers[id].delay); })");

        Assert.StartsWith("slmod|storagehub|keepSet|2|", Text("posted.filter(function (m) { return m.indexOf('keepSet') >= 0; }).join()"));
    }

    private static string Full() => Parts(Home(Stack(1, Apple, 3, Fridge), Stack(2, Apple, 1, Bag), Stack(3, Rope, 9, Box), Stack(4, RedBerry, 2, Fridge))).Full();

    private static HubParts Parts(Inventory home) => HubView.Read(home, _ => null, extras: Extras);

    private void Open(string view)
    {
        _engine.Execute("window.__storagehub.open(" + view + ")");
        _engine.Execute(@"function shown(action) {
            return document.querySelectorAll('#sh-root [data-act=""' + action + '""]').filter(function (node) {
              for (var at = node; at; at = at.parentElement) if (at.style.display === 'none') return false;
              return true;
            });
          }");
    }

    private string Tiles() => Text("document.querySelectorAll('.sh-tile').filter(function (t) { return t.style.display !== 'none'; }).map(function (t) { return t.shName.textContent + ' ' + t.shCount.textContent; }).join(',')");

    private static string Tile(int configId) => $"document.querySelector('.sh-tile[data-args=\"{configId}\"]')";

    /// <summary>Clicks the button on screen with this action, as the window's one click listener gets it.</summary>
    private void Click(string action, string args)
    {
        Assert.True(Is($"shown('{action}').some(function (b) {{ return b.getAttribute('data-args') === '{args}'; }})"), $"no button for {action} {args}");
        _engine.Execute($"document.getElementById('sh-root').fire('click', {{ type: 'click', target: shown('{action}').filter(function (b) {{ return b.getAttribute('data-args') === '{args}'; }})[0], stopPropagation: function () {{}}, preventDefault: function () {{}} }})");
    }

    private string LastPosted() => Text("posted[posted.length - 1]");

    private string Text(string expression) => _engine.Evaluate($"String({expression})").AsString();

    private bool Is(string expression) => _engine.Evaluate($"!!({expression})").AsBoolean();

    private static string Resource(string name)
    {
        using var stream = typeof(HubWindowTests).Assembly.GetManifestResourceStream(name) ?? throw new InvalidOperationException(name + " is not embedded in the test assembly");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }
}
