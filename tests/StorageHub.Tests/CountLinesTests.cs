using Jint;
using StorageHub.Core;
using Xunit;
using static StorageHub.Tests.Fixtures;

namespace StorageHub.Tests;

/// <summary>A line with a count says "1 storage" for one and "2 storages" for more, picked by the Toolkit's text.js.</summary>
public class CountLinesTests
{
    private static readonly Dictionary<int, string> Names = new() { [Apple] = "Red Apple", [Rope] = "Rope" };

    private readonly Engine _engine = new();

    public CountLinesTests()
    {
        _engine.Execute(Resource("StorageHub.Tests.PageFake.js"));
        _engine.Execute(Resource("ExiledToolkit.api.js"));
        // The plugin puts the Toolkit's text.js and look.js in front of page.js.
        _engine.Execute(Resource("ExiledToolkit.text.js"));
        _engine.Execute(Resource("ExiledToolkit.look.js"));
        _engine.Execute(Resource("StorageHub.page.js"));
    }

    [Fact]
    public void The_header_says_one_kind_of_item_in_one_storage()
    {
        Open(new Inventory(new[] { Bag, Fridge }, new[] { Stack(1, Apple, 3, Fridge) }, Names), PageStatement.Script(isChinese: false, "F8"));

        Assert.Equal("1 kind of item across 1 storage and your bag", Header());
    }

    [Fact]
    public void The_header_says_two_kinds_of_item_in_two_storages()
    {
        Open(new Inventory(new[] { Bag, Fridge, Box }, new[] { Stack(1, Apple, 3, Fridge), Stack(2, Rope, 1, Box) }, Names), PageStatement.Script(isChinese: false, "F8"));

        Assert.Equal("2 kinds of item across 2 storages and your bag", Header());
    }

    [Fact]
    public void The_header_reads_the_same_in_chinese_for_one_and_for_more()
    {
        Open(new Inventory(new[] { Bag, Fridge }, new[] { Stack(1, Apple, 3, Fridge) }, Names), PageStatement.Script(isChinese: true, "F8"));

        Assert.Equal("1 个储物家具和背包里共有 1 种物品", Header());
    }

    [Fact]
    public void Before_the_plugins_words_arrive_the_pages_english_still_counts_one()
    {
        Open(new Inventory(new[] { Bag, Fridge }, new[] { Stack(1, Apple, 3, Fridge) }, Names), words: null);

        Assert.Equal("1 kind of item across 1 storage and your bag", Header());
    }

    [Theory]
    [InlineData(false, "3 in total, in one place")]
    [InlineData(true, "共 3 个，都在一处")]
    public void An_item_in_one_place_says_one_place(bool isChinese, string line)
    {
        Open(new Inventory(new[] { Bag, Fridge }, new[] { Stack(1, Apple, 3, Fridge) }, Names), PageStatement.Script(isChinese, "F8"));
        PickFirstItem();

        Assert.Contains(line, _engine.Evaluate("document.body.textContent").AsString());
    }

    [Fact]
    public void An_item_in_two_places_names_the_count_of_places()
    {
        Open(new Inventory(new[] { Bag, Fridge, Box }, new[] { Stack(1, Apple, 3, Fridge), Stack(2, Apple, 2, Box) }, Names), PageStatement.Script(isChinese: false, "F8"));
        PickFirstItem();

        Assert.Contains("5 in total, in 2 places", _engine.Evaluate("document.body.textContent").AsString());
    }

    private void Open(Inventory home, string? words)
    {
        if (words != null) _engine.Execute(words);

        _engine.Execute("window.__storagehub.open(" + HubView.Build(home, _ => null) + ")");
    }

    private string Header() => _engine.Evaluate("document.querySelector('.ex-sub').textContent").AsString();

    // The fake page runs a listener only on the element it is added to, so the click goes to the panel root.
    private void PickFirstItem() => _engine.Execute(
        "var row = document.querySelectorAll('[data-act=\"item\"]')[0];" +
        "var root = row; while (root.parentElement && root.parentElement !== document.body) root = root.parentElement;" +
        "root.fire('click', { type: 'click', target: row, stopPropagation: function () {}, preventDefault: function () {} });");

    private static string Resource(string name)
    {
        using var stream = typeof(CountLinesTests).Assembly.GetManifestResourceStream(name) ?? throw new InvalidOperationException(name + " is not embedded in the test assembly");
        using var reader = new StreamReader(stream);

        return reader.ReadToEnd();
    }
}
