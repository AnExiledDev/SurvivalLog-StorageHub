using Jint;
using Xunit;

namespace StorageHub.Tests;

/// <summary>On the bag screen with a storage beside the bag, Home sits right after the bag's tab, and the storage tabs
/// scroll in the bag screen's row with its arrows. Storage Hub draws no second row or arrows; it makes those
/// arrows page by whole tabs and the wheel move one tab, as its README says.</summary>
public class BagScreenTabsTests
{
    private readonly Engine _engine = new();

    public BagScreenTabsTests()
    {
        _engine.Execute(Resource("StorageHub.Tests.PageFake.js"));
        _engine.Execute(Resource("ExiledToolkit.api.js"));
        _engine.Execute(Resource("StorageHub.page.js"));
        _engine.Execute("window.__storagehub.live(true, '')");
        // The bag screen as the game draws it with a storage open beside the bag. The tab bar sits in the bag side's box:
        // the bag's tab and a carton pinned at the front, then the left arrow, a row of 12 storage tabs and the right arrow.
        _engine.Execute(
            "gameWindow.MutationObserver = function () { this.observe = function () {}; this.disconnect = function () {}; };" +
            "var app = gameEl(gameDoc.body, 'div', ''); app.id = 'app';" +
            "var setup = { curATab: 0, aTabScrollable: false, aTabs: [{ owner: '1' }, { owner: '2' }] };" +
            "app._vnode = { component: { setupState: setup } };" +
            "var slot = gameEl(app, 'div', 'bag-slot is-anchored');" +
            "var bagPanel = gameEl(slot, 'div', 'bag-panel');" +
            "var box = gameEl(bagPanel, 'div', 'panel');" +
            "var bar = gameEl(box, 'div', 'bag-tabs a-tabs unity-interactive');" +
            "var pinned = gameEl(bar, 'div', 'a-tab-pinned has-sep');" +
            "var bagTab = gameEl(pinned, 'div', 'bag-tab active'); bagTab.textContent = 'Bag';" +
            "var carton = gameEl(pinned, 'div', 'bag-tab'); carton.textContent = 'Carton';" +
            "var back = gameEl(bar, 'button', 'tab-scroll-btn on');" +
            "var row = gameEl(bar, 'div', 'bag-tabs-scroll');" +
            "var on = gameEl(bar, 'button', 'tab-scroll-btn on');" +
            "for (var i = 0; i < 12; i++) {" +
            "  var tab = gameEl(row, 'div', 'bag-tab'); tab.textContent = 'Box ' + i;" +
            "  tab.offsetLeft = i * 94; tab.offsetWidth = 90;" +
            "  setup.aTabs.push({ owner: String(100 + i) });" +
            "}" +
            "row.clientWidth = 300; row.scrollWidth = 12 * 94 - 4; row.scrollLeft = 0;" +
            "gameEl(box, 'div', 'weight-section');" +
            "gameEl(gameEl(app, 'div', 'bag-slot'), 'div', 'bag-panel is-storage');" +
            "document.frames.push({ src: 'file:///D:/Game/WebUI/BackpackUI.html', contentDocument: gameDoc, contentWindow: gameWindow });" +
            "poll();" +
            "window.__storagehub.station({ kind: 'storage', storages: [] });");
    }

    [Fact]
    public void Home_sits_right_after_the_bags_tab_before_the_other_pinned_tabs()
    {
        Assert.True(Is("pinned.children[0] === bagTab"));
        Assert.True(Is("pinned.children[1].classList.contains('slmh-tab')"));
        Assert.True(Is("pinned.children[2] === carton"));
    }

    [Fact]
    public void Storage_hub_draws_no_second_row_or_arrows()
    {
        Assert.Equal(2, _engine.Evaluate("gameDoc.querySelectorAll('.tab-scroll-btn').length").AsNumber());
        Assert.Equal(1, _engine.Evaluate("gameDoc.querySelectorAll('.bag-tabs-scroll').length").AsNumber());
        Assert.False(Is("gameDoc.querySelector('.slmh-arrow')"));
        Assert.False(Is("gameDoc.querySelector('.slmh-scroll')"));
        Assert.True(Is("bar.classList.contains('slmh-seg')"));
    }

    [Fact]
    public void The_right_arrow_pages_to_the_first_tab_cut_off()
    {
        // The row shows 300px: tabs 0 to 2 whole, tab 3 cut at 282.
        var stopped = Click("on");

        Assert.True(stopped);
        Assert.Equal(282, _engine.Evaluate("row.scrollLeft").AsNumber());
    }

    [Fact]
    public void The_left_arrow_pages_back_as_far_as_keeps_the_first_tab_in_view()
    {
        Click("on");
        Click("back");

        // Tab 3 started the view; from 94 it is still whole at the right end.
        Assert.Equal(94, _engine.Evaluate("row.scrollLeft").AsNumber());
    }

    [Fact]
    public void A_wheel_notch_moves_one_tab()
    {
        _engine.Execute("bar.fire('wheel', { deltaY: 100, preventDefault: function () {} })");

        Assert.Equal(94, _engine.Evaluate("row.scrollLeft").AsNumber());
    }

    [Fact]
    public void A_row_that_runs_past_the_box_with_home_in_turns_the_arrows_on()
    {
        // The game measures its row only when its tabs change, so Home taking room is measured here.
        Assert.True(Is("setup.aTabScrollable === true"));
    }

    [Fact]
    public void The_tab_bar_stays_in_view_over_the_home_list()
    {
        var source = Resource("StorageHub.page.js");
        var hider = System.Text.RegularExpressions.Regex.Match(source, @"'(\.slmh-on>\.slmh-box>[^{]*)\{visibility:hidden\}'").Groups[1].Value;

        Assert.NotEqual("", hider);
        // The fake page reads a child step only with spaces around it.
        _engine.SetValue("hider", hider.Replace(">", " > "));
        _engine.Execute("bagPanel.classList.add('slmh-on'); box.classList.add('slmh-box');");
        Assert.False(Is("bar.matches(hider)"));
        Assert.True(Is("gameDoc.querySelector('.weight-section').matches(hider)"));
    }

    // Clicks an arrow the way the browser runs it here: the bar's capture listener sees it first. True when the click
    // was stopped before the game's arrow could move the row too.
    private bool Click(string arrow)
    {
        _engine.Execute("var stopped = false; bar.fire('click', { target: " + arrow + ", stopPropagation: function () { stopped = true; }, preventDefault: function () {} })");

        return Is("stopped");
    }

    private bool Is(string expression) => _engine.Evaluate($"!!({expression})").AsBoolean();

    private static string Resource(string name)
    {
        using var stream = typeof(BagScreenTabsTests).Assembly.GetManifestResourceStream(name) ?? throw new InvalidOperationException(name + " is not embedded in the test assembly");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }
}
