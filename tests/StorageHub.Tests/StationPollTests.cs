using Jint;
using Xunit;

namespace StorageHub.Tests;

/// <summary>The station screens are looked for only while a save is loaded; on the main menu there are none.</summary>
public class StationPollTests
{
    private readonly Engine _engine = new();

    public StationPollTests()
    {
        _engine.Execute(Resource("StorageHub.Tests.PageFake.js"));
        _engine.Execute(Resource("ExiledToolkit.api.js"));
        _engine.Execute(Resource("StorageHub.page.js"));
        // The stove's page, the same as in StationTabBarTests.
        _engine.Execute(
            "gameWindow.MutationObserver = function () { this.observe = function () {}; this.disconnect = function () {}; };" +
            "var host = gameEl(gameDoc.body, 'div', 'cooking-system');" +
            "var panel = gameEl(host, 'div', 'panel');" +
            "var bar = gameEl(panel, 'div', 'bag-tabs'); bar.id = 'bagTabs';" +
            "var pinned = gameEl(bar, 'div', 'bag-tab-pinned-slot'); pinned.id = 'bagTabPinned';" +
            "gameEl(pinned, 'div', 'bag-tab active').textContent = 'Inventory';" +
            "gameEl(bar, 'div', 'bag-tabs-scroll');" +
            "document.frames.push({ src: 'file:///D:/Game/WebUI/Cooking/Cooking.html', contentDocument: gameDoc, contentWindow: gameWindow });");
    }

    [Fact]
    public void Before_a_save_is_loaded_no_station_gets_a_home_tab()
    {
        _engine.Execute("poll(); window.__storagehub.station({ kind: 'cooking', storages: [] });");

        Assert.False(Is("gameDoc.querySelector('#bagTabs .slmh-tab')"));
    }

    [Fact]
    public void Once_a_save_is_loaded_the_station_gets_its_home_tab()
    {
        _engine.Execute("window.__storagehub.live(true, ''); poll(); window.__storagehub.station({ kind: 'cooking', storages: [] });");

        Assert.True(Is("gameDoc.querySelector('#bagTabs .slmh-tab')"));
    }

    /// <summary>These stations take an item on the game's right click; a left click opens the item's popup.</summary>
    [Theory]
    [InlineData("cooking", "Cooking", "cooking-system")]
    [InlineData("ratcage", "RatCage", "generator-system")]
    public void Clicking_a_usable_item_in_the_home_list_puts_it_in_the_station(string kind, string page, string host)
    {
        _engine.Execute(
            $"document.frames[document.frames.length - 1].src = 'file:///D:/Game/WebUI/{page}/{page}.html'; host.className = '{host}';" +
            "gameWindow.getComputedStyle = function (e) { return e.style; }; var sent = []; gameWindow.core = { UnitySendEvent: function (name, data) { sent.push([name, data]); } };" +
            "gameWindow.State = { bagOwnerId: 200, bagTabs: [{ ownerId: 100 }, { ownerId: 200 }] };" +
            "window.__storagehub.live(true, ''); poll();" +
            $"window.__storagehub.station({{ kind: '{kind}', storages: [{{ id: '200', name: 'Fridge', items: [{{ item: '9002', cfg: 900, name: 'Apple', count: 1, ok: true }}] }}] }});" +
            "gameDoc.querySelector('#bagTabs .slmh-tab').fire('click', {});" +
            "var row = gameDoc.querySelector('.slmh-row'); sent = [];" +
            "for (var n = row; n; n = n.parentNode) if (n.fire) n.fire('click', { target: row });");

        Assert.Equal("[\"ITEM_CLICK\",{\"itemId\":9002,\"rightClick\":true}]", _engine.Evaluate("JSON.stringify(sent.filter(function (m) { return m[0] === 'ITEM_CLICK'; })[0] || sent)").AsString());
    }

    /// <summary>
    /// A right click on a mouse puts it in the cage's food once every mouse slot is taken. A left click only says the
    /// slots are full, so that is what the list sends.
    /// </summary>
    [Theory]
    [InlineData(1, true, "[\"MOUSE_ADD\",{\"itemId\":9002}]")]
    [InlineData(2, true, "[\"ITEM_CLICK\",{\"itemId\":9002,\"rightClick\":false}]")]
    [InlineData(2, false, "[\"ITEM_CLICK\",{\"itemId\":9002,\"rightClick\":true}]")]
    public void A_mouse_picked_at_the_rat_cage_never_goes_in_as_food(int miceInCage, bool isMouse, string sent)
    {
        _engine.Execute(
            "document.frames[document.frames.length - 1].src = 'file:///D:/Game/WebUI/RatCage/RatCage.html'; host.className = 'generator-system';" +
            "gameWindow.getComputedStyle = function (e) { return e.style; }; var sent = []; gameWindow.core = { UnitySendEvent: function (name, data) { sent.push([name, data]); } };" +
            $"gameWindow.State = {{ bagOwnerId: 200, bagTabs: [{{ ownerId: 100 }}, {{ ownerId: 200 }}], mouseSlotCount: 2, mice: new Array({miceInCage}), bagItems: [{{ id: 9002, isMouse: {(isMouse ? "true" : "false")} }}] }};" +
            "window.__storagehub.live(true, ''); poll();" +
            "window.__storagehub.station({ kind: 'ratcage', storages: [{ id: '200', name: 'Fridge', items: [{ item: '9002', cfg: 900, name: 'Rat', count: 1, ok: true }] }] });" +
            "gameDoc.querySelector('#bagTabs .slmh-tab').fire('click', {});" +
            "var row = gameDoc.querySelector('.slmh-row'); sent = [];" +
            "for (var n = row; n; n = n.parentNode) if (n.fire) n.fire('click', { target: row });");

        Assert.Equal(sent, _engine.Evaluate("JSON.stringify(sent.filter(function (m) { return m[0] === 'ITEM_CLICK' || m[0] === 'MOUSE_ADD'; })[0] || sent)").AsString());
    }

    private bool Is(string expression) => _engine.Evaluate($"!!({expression})").AsBoolean();

    private static string Resource(string name)
    {
        using var stream = typeof(StationPollTests).Assembly.GetManifestResourceStream(name) ?? throw new InvalidOperationException(name + " is not embedded in the test assembly");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }
}
