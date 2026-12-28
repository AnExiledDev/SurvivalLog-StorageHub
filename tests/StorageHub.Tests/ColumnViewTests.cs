using StorageHub.Core;
using Xunit;
using static StorageHub.Tests.Fixtures;

namespace StorageHub.Tests;

/// <summary>What the bag column gets from the plugin, and the moves it asks for.</summary>
public class ColumnViewTests
{
    private static readonly Storage Drone = new(800, "Drone", StorageKind.Furniture, DroneBay.Drone);

    private static ColumnInput Input(Inventory inventory, IReadOnlyDictionary<long, float>? daysLeft = null, IReadOnlyList<long>? tabOrder = null, params ItemStack[] floor) =>
        new(inventory, StationKind.Cooking, daysLeft ?? new Dictionary<long, float>(), _ => 40, configId => new ColumnItem("Item " + configId, null, 1, 1, configId == Apple), (4.5f, 30f), HasIcons: false, tabOrder ?? Array.Empty<long>(), floor);

    private static Inventory House(params ItemStack[] stacks) =>
        new(new[] { Bag, Fridge, Box, Drawer, Drone }, stacks, new Dictionary<int, string> { [Apple] = "Red Apple", [Rope] = "Rope" });

    // ---- The answer ----

    [Fact]
    public void The_first_answer_has_the_bag_and_every_home_storage_but_not_the_drawer_or_a_drone()
    {
        var delta = new ColumnAnswers().Diff(Input(House(Stack(1, Apple, 2, Fridge))), pageHasList: false);

        Assert.NotNull(delta);
        Assert.True(delta.IsFull);
        Assert.Contains("\"order\":[\"100\",\"200\",\"300\"]", delta.Json);
        Assert.Contains("\"bag\":\"100\"", delta.Json);
        Assert.Contains("\"weight\":[4.5,30]", delta.Json);
        Assert.DoesNotContain("\"400\"", delta.Json);
        Assert.DoesNotContain("\"800\"", delta.Json);
    }

    [Fact]
    public void Each_storage_says_how_full_it_is_and_food_says_its_hours_left()
    {
        var delta = new ColumnAnswers().Diff(Input(House(Stack(1, Apple, 2, Fridge), Stack(2, Rope, 1, Fridge)), new Dictionary<long, float> { [1] = 1.5f }), pageHasList: false);

        Assert.NotNull(delta);
        Assert.Contains("\"stacks\":[[\"1\",1,2,36],[\"2\",2,1,null]],\"cells\":[2,40]", delta.Json);
        Assert.Contains("\"1\":[\"Item 1\",null,1,1,true]", delta.Json);
    }

    [Fact]
    public void Nothing_is_sent_again_while_nothing_changed()
    {
        var answers = new ColumnAnswers();
        var input = Input(House(Stack(1, Apple, 2, Fridge)));

        answers.Sent(answers.Diff(input, pageHasList: false)!);

        Assert.Null(answers.Diff(input, pageHasList: true));
    }

    [Fact]
    public void A_change_sends_only_the_storage_that_changed()
    {
        var answers = new ColumnAnswers();

        answers.Sent(answers.Diff(Input(House(Stack(1, Apple, 2, Fridge), Stack(2, Rope, 1, Box))), pageHasList: false)!);

        var delta = answers.Diff(Input(House(Stack(1, Apple, 3, Fridge), Stack(2, Rope, 1, Box))), pageHasList: true);

        Assert.NotNull(delta);
        Assert.False(delta.IsFull);
        Assert.Contains("\"id\":\"200\"", delta.Json);
        Assert.DoesNotContain("\"id\":\"300\"", delta.Json);
        Assert.DoesNotContain("\"id\":\"100\"", delta.Json);
        Assert.Contains("\"items\":{}", delta.Json);
    }

    [Fact]
    public void A_page_that_lost_its_copy_gets_everything_again()
    {
        var answers = new ColumnAnswers();
        var input = Input(House(Stack(1, Apple, 2, Fridge)));

        answers.Sent(answers.Diff(input, pageHasList: false)!);

        var delta = answers.Diff(input, pageHasList: false);

        Assert.NotNull(delta);
        Assert.True(delta.IsFull);
        Assert.Contains("\"id\":\"200\"", delta.Json);
    }

    [Fact]
    public void Storages_follow_the_game_tab_order_after_the_bag()
    {
        var ordered = ColumnAnswers.Ordered(new[] { Fridge, Box, Bag }, new long[] { Box.OwnerId });

        Assert.Equal(new[] { Bag.OwnerId, Box.OwnerId, Fridge.OwnerId }, ordered.Select(storage => storage.OwnerId));
    }

    // ---- Moving ----

    [Fact]
    public void A_move_takes_the_smallest_stacks_first_and_leaves_locked_ones()
    {
        var home = House(Stack(1, Rope, 5, Fridge), Stack(2, Rope, 2, Fridge), Stack(3, Rope, 1, Fridge));

        var steps = ColumnMove.Plan(home, Rope, Fridge.OwnerId, Box.OwnerId, 4, stack => stack.ItemId == 3);

        Assert.Equal(new[] { (2L, 2), (1L, 2) }, steps.Select(step => (step.Stack.ItemId, step.Units)));
        Assert.All(steps, step => Assert.Equal(Box.OwnerId, step.Target));
    }

    [Fact]
    public void A_move_of_zero_moves_everything_not_locked()
    {
        var home = House(Stack(1, Rope, 5, Fridge), Stack(2, Rope, 2, Fridge));

        Assert.Equal(7, ColumnMove.Plan(home, Rope, Fridge.OwnerId, Bag.OwnerId, 0, _ => false).Sum(step => step.Units));
    }

    [Theory]
    [InlineData(200L, 200L, 1)]
    [InlineData(200L, 400L, 1)]
    [InlineData(800L, 200L, 1)]
    [InlineData(200L, 300L, -1)]
    public void A_move_to_the_same_place_or_outside_the_column_does_nothing(long from, long to, int amount)
    {
        var home = House(Stack(1, Rope, 5, Fridge), Stack(2, Rope, 5, Drone));

        Assert.Empty(ColumnMove.Plan(home, Rope, from, to, amount, _ => false));
    }

    [Fact]
    public void Move_to_lists_tagged_storages_then_ones_holding_some_then_free_ones_then_full_ones()
    {
        var home = House(Stack(1, Rope, 3, Box), Stack(2, Apple, 1, Bag));
        var fridgeWants = Tags((_, storage) => storage.OwnerId == Fridge.OwnerId ? new PutRank(1, 1) : null);
        Func<long, int> cellsOf = owner => owner == Bag.OwnerId ? 1 : 40;

        var json = ColumnMove.Ranks(home, Array.Empty<ItemStack>(), Rope, Drawer.OwnerId, fridgeWants, cellsOf, _ => new ColumnItem("Rope", null, 1, 1, false));

        Assert.Equal("{\"cfg\":2,\"from\":\"400\",\"list\":[[\"200\",3,0],[\"300\",2,3],[\"100\",0,0]]}", json);
    }

    // ---- The floor ----

    private static ItemStack OnFloor(long id, int configId, int count) => new(id, configId, count, Inventory.FloorOwnerId);

    [Fact]
    public void Floor_items_are_sent_as_their_own_place_that_is_not_among_the_storages()
    {
        var delta = new ColumnAnswers().Diff(Input(House(), new Dictionary<long, float> { [7] = 1.5f }, null, OnFloor(7, Apple, 2)), pageHasList: false);

        Assert.NotNull(delta);
        Assert.Contains("\"name\":\"Floor\",\"isFloor\":true,\"stacks\":[[\"7\",1,2,36]],\"cells\":[1,0]", delta.Json);
        Assert.Contains("\"order\":[\"100\",\"200\",\"300\"]", delta.Json);
        Assert.Contains("\"1\":[\"Item 1\",null,1,1,true]", delta.Json);
    }

    [Fact]
    public void Picking_the_last_item_up_sends_an_empty_floor_and_no_storage()
    {
        var answers = new ColumnAnswers();
        var home = House(Stack(1, Rope, 1, Box));

        answers.Sent(answers.Diff(Input(home, floor: OnFloor(7, Rope, 2)), pageHasList: false)!);

        var delta = answers.Diff(Input(home), pageHasList: true);

        Assert.NotNull(delta);
        Assert.Equal(new[] { Inventory.FloorOwnerId }, delta.Storages.Keys);
        Assert.Contains("\"isFloor\":true,\"stacks\":[]", delta.Json);
    }

    [Fact]
    public void Picking_up_an_amount_takes_whole_stacks_smallest_first_until_it_is_covered()
    {
        var floor = new[] { OnFloor(7, Rope, 5), OnFloor(8, Rope, 2), OnFloor(9, Apple, 1), OnFloor(10, Rope, 9) };

        Assert.Equal(new[] { (8L, 2), (7L, 5) }, ColumnMove.PickUps(House(), floor, Rope, Box.OwnerId, 3).Select(step => (step.Stack.ItemId, step.Units)));
        Assert.Equal(16, ColumnMove.PickUps(House(), floor, Rope, Box.OwnerId, 0).Sum(step => step.Units));
    }

    [Theory]
    [InlineData(400L)]
    [InlineData(800L)]
    [InlineData(Inventory.FloorOwnerId)]
    public void Floor_items_only_go_to_places_in_the_column(long to)
    {
        Assert.Empty(ColumnMove.PickUps(House(), new[] { OnFloor(7, Rope, 5) }, Rope, to, 0));
    }

    [Fact]
    public void Nothing_is_ever_moved_onto_the_floor()
    {
        Assert.Empty(ColumnMove.Plan(House(Stack(1, Rope, 5, Fridge)), Rope, Fridge.OwnerId, Inventory.FloorOwnerId, 0, _ => false));
    }

    [Fact]
    public void Move_to_judges_a_floor_item_by_the_tags_and_never_lists_the_floor()
    {
        var wantsFloorRope = Tags((stack, storage) => stack.ItemId == 7 && storage.OwnerId == Fridge.OwnerId ? new PutRank(1, 1) : null);

        var json = ColumnMove.Ranks(House(), new[] { OnFloor(7, Rope, 5) }, Rope, Inventory.FloorOwnerId, wantsFloorRope, _ => 40, _ => new ColumnItem("Rope", null, 1, 1, false));

        Assert.EndsWith("\"list\":[[\"200\",3,0],[\"100\",1,40],[\"300\",1,40]]}", json);
    }

    // ---- The page's verbs ----

    [Fact]
    public void The_column_asks_for_its_station_and_says_whether_it_still_has_its_copy()
    {
        Assert.Equal(new PageCommand.Column(StationKind.Cooking, true), PageCommand.Parse("slmod|storagehub|column|cooking|1"));
        Assert.Equal(new PageCommand.Column(StationKind.Workbench, false), PageCommand.Parse("slmod|storagehub|column|workbench|0"));
        Assert.Equal(new PageCommand.Column(StationKind.Brew, false), PageCommand.Parse("slmod|storagehub|column|brew|0"));
        Assert.IsType<PageCommand.Unknown>(PageCommand.Parse("slmod|storagehub|column|dye|0"));
        Assert.Equal(new PageCommand.ColumnClose(), PageCommand.Parse("slmod|storagehub|columnClose"));
    }

    [Fact]
    public void A_move_names_the_item_both_places_and_the_amount()
    {
        Assert.Equal(new PageCommand.MoveItems(Rope, 200, 9_007_199_254_740_993, 0), PageCommand.Parse("slmod|storagehub|move|2|200|9007199254740993|0"));
        Assert.Equal(new PageCommand.MoveRanks(Rope, 200), PageCommand.Parse("slmod|storagehub|ranks|2|200"));
        Assert.IsType<PageCommand.Unknown>(PageCommand.Parse("slmod|storagehub|move|2|200|300"));
        Assert.IsType<PageCommand.Unknown>(PageCommand.Parse("slmod|storagehub|move|rope|200|300|1"));
    }
}
