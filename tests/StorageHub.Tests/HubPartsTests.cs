using System.Text.Json;
using StorageHub.Core;
using Xunit;
using static StorageHub.Tests.Fixtures;

namespace StorageHub.Tests;

/// <summary>What the window is sent: everything when it opens, then only the rows and sections that changed.</summary>
public class HubPartsTests
{
    [Fact]
    public void Nothing_is_sent_when_nothing_changed()
    {
        var before = Read(Home(Stack(1, Apple, 3, Fridge)));
        var after = Read(Home(Stack(1, Apple, 3, Fridge)));

        Assert.Null(after.Since(before));
    }

    [Fact]
    public void Only_the_item_that_changed_is_sent()
    {
        var before = Read(Home(Stack(1, Apple, 3, Fridge), Stack(2, Rope, 1, Box)));
        using var change = Change(before, Read(Home(Stack(1, Apple, 5, Fridge), Stack(2, Rope, 1, Box))));

        Assert.False(change.RootElement.GetProperty("full").GetBoolean());
        Assert.Equal(new[] { "1" }, Ids(change));
        Assert.Equal(5, change.RootElement.GetProperty("items")[0].GetProperty("total").GetInt32());
        Assert.False(change.RootElement.TryGetProperty("storages", out _));
        Assert.False(change.RootElement.TryGetProperty("gone", out _));
    }

    [Fact]
    public void An_item_that_ran_out_is_named_as_gone_and_its_storage_is_sent_with_the_cells_it_freed()
    {
        var before = Read(Home(Stack(1, Apple, 3, Fridge), Stack(2, Rope, 1, Box)));
        using var change = Change(before, Read(Home(Stack(1, Apple, 3, Fridge))));

        Assert.Empty(Ids(change));
        Assert.Equal(new[] { Rope }, change.RootElement.GetProperty("gone").EnumerateArray().Select(id => id.GetInt32()));
        Assert.Equal(0, StorageOf(change, Box).GetProperty("cells")[0].GetInt32());
    }

    [Fact]
    public void A_new_item_is_sent_with_the_storage_it_went_into()
    {
        using var change = Change(Read(Home(Stack(1, Apple, 3, Fridge))), Read(Home(Stack(1, Apple, 3, Fridge), Stack(2, Rope, 1, Box))));

        Assert.Equal(new[] { "2" }, Ids(change));
        Assert.Equal(1, StorageOf(change, Box).GetProperty("cells")[0].GetInt32());
    }

    [Fact]
    public void A_storage_says_how_many_of_its_cells_are_taken_by_the_size_of_what_is_in_it()
    {
        var extras = HubExtras.None with { CellsOf = _ => 24, AreaOf = configId => configId == Rope ? 4 : 1 };
        using var view = Full(Home(Stack(1, Apple, 3, Fridge), Stack(2, Rope, 1, Fridge)), extras);

        Assert.Equal(new[] { 5, 24 }, StorageOf(view, Fridge).GetProperty("cells").EnumerateArray().Select(cell => cell.GetInt32()));
    }

    [Fact]
    public void What_lies_on_the_floor_is_a_place_of_its_own_and_stays_out_of_the_total()
    {
        var extras = HubExtras.None with { Floor = new[] { Stack(9, Apple, 2, Floor), Stack(10, Rope, 1, Floor) } };
        using var view = Full(Home(Stack(1, Apple, 3, Fridge)), extras);
        var apple = Item(view, Apple);
        var rope = Item(view, Rope);

        Assert.Equal("floor", view.RootElement.GetProperty("storages").EnumerateArray().Last().GetProperty("kind").GetString());
        Assert.Equal(3, apple.GetProperty("total").GetInt32());
        Assert.Equal(new[] { (Fridge.OwnerId, 3), (Inventory.FloorOwnerId, 2) }, Places(apple));
        Assert.Equal(0, rope.GetProperty("total").GetInt32());
        Assert.Equal(new[] { (Inventory.FloorOwnerId, 1) }, Places(rope));
    }

    [Fact]
    public void An_empty_floor_is_not_listed()
    {
        using var view = Full(Home(Stack(1, Apple, 3, Fridge)), HubExtras.None);

        Assert.DoesNotContain(view.RootElement.GetProperty("storages").EnumerateArray(), storage => storage.GetProperty("kind").GetString() == "floor");
    }

    [Fact]
    public void Each_place_says_when_its_first_stack_spoils()
    {
        var extras = HubExtras.None with { DaysLeft = new Dictionary<long, float> { [1] = 3f, [2] = 1f, [3] = 2f } };
        using var view = Full(Home(Stack(1, Apple, 3, Fridge), Stack(2, Apple, 1, Fridge), Stack(3, Apple, 1, Bag), Stack(4, Rope, 1, Box)), extras);
        var hours = Item(view, Apple).GetProperty("at").EnumerateArray().ToDictionary(at => at[0].GetString()!, at => at[2].GetInt32());

        Assert.Equal(24, hours["200"]);
        Assert.Equal(48, hours["100"]);
        Assert.Equal(JsonValueKind.Null, Item(view, Rope).GetProperty("at")[0][2].ValueKind);
    }

    [Fact]
    public void The_kinds_of_item_at_home_are_named_once()
    {
        var extras = HubExtras.None with { CategoryOf = configId => configId == Wood ? null : (configId == Rope ? 2 : 1, configId == Rope ? "Material" : "Food") };
        using var view = Full(Home(Stack(1, Apple, 3, Fridge), Stack(2, RedBerry, 1, Box), Stack(3, Rope, 1, Box)), extras);

        Assert.Equal("{\"1\":\"Food\",\"2\":\"Material\"}", view.RootElement.GetProperty("cats").GetRawText());
        Assert.Equal(1, Item(view, RedBerry).GetProperty("cat").GetInt32());
    }

    [Fact]
    public void The_bags_load_is_sent_when_the_game_tells_it()
    {
        using var known = Full(Home(), HubExtras.None with { Weight = (12.5f, 30f) });
        using var unknown = Full(Home(), HubExtras.None);

        Assert.Equal(new[] { 12.5, 30.0 }, known.RootElement.GetProperty("weight").EnumerateArray().Select(kg => kg.GetDouble()));
        Assert.Equal(JsonValueKind.Null, unknown.RootElement.GetProperty("weight").ValueKind);
    }

    private static HubParts Read(Inventory home) => HubView.Read(home, _ => null, extras: HubExtras.None);

    private static JsonDocument Full(Inventory home, HubExtras extras) => JsonDocument.Parse(HubView.Build(home, _ => null, extras: extras));

    private static JsonDocument Change(HubParts before, HubParts after) => JsonDocument.Parse(after.Since(before)!);

    private static IEnumerable<string> Ids(JsonDocument view) => view.RootElement.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").ToString());

    private static JsonElement Item(JsonDocument view, int configId) =>
        view.RootElement.GetProperty("items").EnumerateArray().Single(item => item.GetProperty("id").ToString() == configId.ToString());

    private static JsonElement StorageOf(JsonDocument view, Storage storage) =>
        view.RootElement.GetProperty("storages").EnumerateArray().Single(row => row.GetProperty("id").GetString() == storage.OwnerId.ToString());

    private static IEnumerable<(long, int)> Places(JsonElement item) =>
        item.GetProperty("at").EnumerateArray().Select(at => (long.Parse(at[0].GetString()!), at[1].GetInt32()));
}
