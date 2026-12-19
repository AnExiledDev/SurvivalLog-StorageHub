using Jint;
using Xunit;

namespace StorageHub.Tests;

/// <summary>With many home storages the bag screen's tab row made the bag's panel wider than its space, and the panel
/// grew off the left of the window, taking the bag's grid with it. Every bag screen gets a style that keeps the panel in
/// its space and stops the storage tabs widening it, whether the Home list is on or off.</summary>
public class BagSlotTests
{
    private readonly Engine _engine = new();

    public BagSlotTests()
    {
        _engine.Execute(Resource("StorageHub.Tests.PageFake.js"));
        _engine.Execute(Resource("ExiledToolkit.api.js"));
        _engine.Execute(Resource("StorageHub.page.js"));
        _engine.Execute("window.__storagehub.live(true, '')");
        _engine.Execute("gameWindow.MutationObserver = function () { this.observe = function () {}; this.disconnect = function () {}; };");
    }

    [Fact]
    public void The_bag_screen_keeps_the_bags_panel_in_its_space()
    {
        OpenStorage();

        _engine.Execute("poll();");

        var css = Css();
        Assert.Matches(@"\.bag-slot\.is-anchored>\.bag-panel\{[^}]*position:relative", css);
        Assert.Matches(@"\.bag-slot\.is-anchored\{[^}]*min-width:min-content", css);
    }

    [Fact]
    public void The_storage_tabs_add_nothing_to_the_panels_width_and_get_the_whole_space()
    {
        OpenStorage();

        _engine.Execute("poll();");

        var css = Css();
        Assert.Matches(@"\.bag-slot\.is-anchored \.bag-tabs-scroll\{[^}]*contain:inline-size", css);
        Assert.Matches(@"\.bag-panel:has\(\.bag-tabs-scroll\)\{[^}]*flex-grow:1", css);
    }

    [Fact]
    public void The_screen_refits_to_the_window_once_the_style_is_in()
    {
        OpenStorage();

        _engine.Execute("poll();");

        Assert.Contains("resize", _engine.Evaluate("gameWindow.sent.join(',')").AsString());
    }

    [Fact]
    public void The_style_goes_in_with_the_home_list_turned_off()
    {
        OpenStorage();

        _engine.Execute("window.__storagehub.station(null); poll();");

        Assert.Matches(@"contain:inline-size", Css());
    }

    [Fact]
    public void Other_station_screens_are_left_alone()
    {
        _engine.Execute(
            "var host = gameEl(gameDoc.body, 'div', 'cooking-system');" +
            "var panel = gameEl(host, 'div', 'panel');" +
            "var bar = gameEl(panel, 'div', 'bag-tabs'); bar.id = 'bagTabs';" +
            "var pinned = gameEl(bar, 'div', 'bag-tab-pinned-slot'); pinned.id = 'bagTabPinned';" +
            "gameEl(pinned, 'div', 'bag-tab active').textContent = 'Inventory';" +
            "gameEl(bar, 'div', 'bag-tabs-scroll');" +
            "document.frames.push({ src: 'file:///D:/Game/WebUI/Cooking/Cooking.html', contentDocument: gameDoc, contentWindow: gameWindow });" +
            "poll();");

        Assert.False(_engine.Evaluate("!!gameDoc.getElementById('slmh-bagslot-style')").AsBoolean());
    }

    /// <summary>The bag screen with a storage open beside the bag: the bag's panel in its anchored space, with the bag's
    /// tab pinned and storage tabs in the scrolling row.</summary>
    private void OpenStorage() => _engine.Execute(
        "var app = gameEl(gameDoc.body, 'div', ''); app.id = 'app';" +
        "app._vnode = { component: { setupState: { curATab: 0, aTabScrollable: false, aTabs: [{ owner: '1' }, { owner: '100' }] } } };" +
        "var slot = gameEl(app, 'div', 'bag-slot is-anchored');" +
        "var box = gameEl(gameEl(slot, 'div', 'bag-panel'), 'div', 'panel');" +
        "var bar = gameEl(box, 'div', 'bag-tabs a-tabs unity-interactive');" +
        "gameEl(gameEl(bar, 'div', 'a-tab-pinned'), 'div', 'bag-tab active').textContent = 'Bag';" +
        "gameEl(gameEl(bar, 'div', 'bag-tabs-scroll'), 'div', 'bag-tab').textContent = 'Box';" +
        "gameEl(gameEl(app, 'div', 'bag-slot'), 'div', 'bag-panel is-storage');" +
        "document.frames.push({ src: 'file:///D:/Game/WebUI/BackpackUI.html', contentDocument: gameDoc, contentWindow: gameWindow });");

    private string Css() => _engine.Evaluate("(gameDoc.getElementById('slmh-bagslot-style') || { textContent: '' }).textContent").AsString();

    private static string Resource(string name)
    {
        using var stream = typeof(BagSlotTests).Assembly.GetManifestResourceStream(name) ?? throw new InvalidOperationException(name + " is not embedded in the test assembly");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }
}
