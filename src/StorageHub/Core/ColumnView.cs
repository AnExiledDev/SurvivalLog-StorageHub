using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using ExiledToolkit.Web;

namespace StorageHub.Core;

/// <summary>What the bag column shows for one kind of item: its name, icon, size in cells and whether the station uses it.</summary>
public sealed record ColumnItem(string Name, string? Icon, int Width, int Height, bool IsUsable)
{
    public int Area => Math.Max(1, Width) * Math.Max(1, Height);
}

/// <summary>
/// Everything one bag column answer is built from. CellsOf is a storage's grid size in cells (0 when unknown),
/// ItemOf the row for a kind of item, and Weight the bag's load and limit in kg, null when the game could not say.
/// TabOrder is the home storages in the order the game draws their tabs, which a drag in the column changes; storages
/// it leaves out follow in the inventory's order. Floor is what lies on the floor at home.
/// </summary>
public sealed record ColumnInput(
    Inventory Inventory,
    StationKind Kind,
    IReadOnlyDictionary<long, float> DaysLeft,
    Func<long, int> CellsOf,
    Func<int, ColumnItem> ItemOf,
    (float Kg, float MaxKg)? Weight,
    bool HasIcons,
    IReadOnlyList<long> TabOrder,
    IReadOnlyList<ItemStack> Floor);

/// <summary>What a page's copy of the column was built for. When any of it changes, the page gets everything again.</summary>
public readonly record struct ColumnKey(StationKind Kind, bool IsChinese, bool HasIcons);

/// <summary>One answer for the page and what it carries, kept until the page has taken it.</summary>
public sealed record ColumnDelta(string Json, bool IsFull, string Head, IReadOnlyDictionary<long, string> Storages, IReadOnlyList<int> Items, ColumnKey Key, long Print);

/// <summary>
/// The bag column's data for the stove, the workbench and the brewing barrel: the bag, every home storage and the floor with their stacks,
/// how full each is, the bag's weight and the hours left on food. Only what changed since the last answer the page took is
/// sent: storages whose stacks moved, and the names and icons of kinds it has not had yet. A page that lost its copy
/// says so, and gets everything again. While the fingerprint stays the same nothing is built at all.
/// </summary>
public sealed class ColumnAnswers
{
    private readonly Dictionary<long, string> _storages = new();
    private readonly HashSet<int> _items = new();
    private string? _head;
    private ColumnKey? _key;
    private long? _print;

    /// <summary>Only these stations have a bag column.</summary>
    public static bool HasColumn(StationKind kind) => kind is StationKind.Cooking or StationKind.Workbench or StationKind.Brew;

    /// <summary>The bag and the home furniture, but never a drone, whose bag holds goods it is about to trade away.</summary>
    public static bool IsListed(Storage storage) =>
        storage.Kind == StorageKind.Bag || (storage.Kind == StorageKind.Furniture && storage.Bay != DroneBay.Drone);

    public void Forget()
    {
        _storages.Clear();
        _items.Clear();
        _head = null;
        _key = null;
        _print = null;
    }

    /// <summary>The bag first, then the storages in the game's tab order, then any the order leaves out.</summary>
    public static IReadOnlyList<Storage> Ordered(IEnumerable<Storage> storages, IReadOnlyList<long> tabOrder)
    {
        var place = new Dictionary<long, int>();

        for (var i = 0; i < tabOrder.Count; i++) place.TryAdd(tabOrder[i], i);

        return storages
            .Select((storage, index) => (Storage: storage, Index: index))
            .OrderBy(entry => entry.Storage.Kind == StorageKind.Bag ? 0 : 1)
            .ThenBy(entry => place.TryGetValue(entry.Storage.OwnerId, out var at) ? at : int.MaxValue)
            .ThenBy(entry => entry.Index)
            .Select(entry => entry.Storage)
            .ToList();
    }

    /// <summary>What the page does not have yet, or null when it has all of it.</summary>
    public ColumnDelta? Diff(ColumnInput input, bool pageHasList)
    {
        var inventory = input.Inventory;
        var key = new ColumnKey(input.Kind, inventory.IsChinese, input.HasIcons);
        var isFull = !pageHasList || _key != key;
        var print = ViewPrint.OfColumn(inventory, input.Floor, input.Kind, input.DaysLeft, input.CellsOf, input.Weight, input.HasIcons, input.TabOrder);

        if (!isFull && _print == print) return null;

        var listed = Ordered(inventory.Storages.Where(IsListed), input.TabOrder);
        var stacksByOwner = inventory.Stacks.ToLookup(stack => stack.OwnerId);
        var items = new Dictionary<int, ColumnItem>();
        var changed = new Dictionary<long, string>();

        ColumnItem ItemOf(int configId)
        {
            if (!items.TryGetValue(configId, out var item)) items[configId] = item = input.ItemOf(configId);

            return item;
        }

        void Compare(long ownerId, string json)
        {
            if (isFull || !_storages.TryGetValue(ownerId, out var sent) || sent != json) changed[ownerId] = json;
        }

        foreach (var storage in listed) Compare(storage.OwnerId, StorageJson(storage, stacksByOwner[storage.OwnerId].ToList(), input, ItemOf));

        // The floor goes along with the storages but not in their order, so the page never offers it as a place to put things.
        var floor = new Storage(Inventory.FloorOwnerId, inventory.StorageName(Inventory.FloorOwnerId), StorageKind.Furniture);
        Compare(floor.OwnerId, StorageJson(floor, input.Floor, input, ItemOf));

        var newItems = items.Keys.Where(configId => isFull || !_items.Contains(configId)).OrderBy(configId => configId).ToList();
        var head = HeadJson(input, listed);

        if (!isFull && changed.Count == 0 && newItems.Count == 0 && head == _head)
        {
            // Something the column does not show moved, such as the workbench drawer.
            _print = print;

            return null;
        }

        var answer = new StringBuilder(1024)
            .Append("{\"kind\":").Append(JsText.Literal(StationView.KindName(input.Kind)))
            .Append(",\"full\":").Append(isFull ? "true" : "false")
            .Append(',').Append(head)
            .Append(",\"storages\":[").AppendJoin(',', listed.Append(floor).Where(storage => changed.ContainsKey(storage.OwnerId)).Select(storage => changed[storage.OwnerId]))
            .Append("],\"items\":{").AppendJoin(',', newItems.Select(configId => ItemJson(configId, items[configId])))
            .Append("}}");

        return new ColumnDelta(answer.ToString(), isFull, head, changed, newItems, key, print);
    }

    /// <summary>The page took the answer, so the next one leaves out what it carried.</summary>
    public void Sent(ColumnDelta delta)
    {
        if (delta.IsFull) Forget();

        foreach (var entry in delta.Storages) _storages[entry.Key] = entry.Value;
        foreach (var configId in delta.Items) _items.Add(configId);

        _head = delta.Head;
        _key = delta.Key;
        _print = delta.Print;
    }

    /// <summary>The storages in order, which is the bag and the weight line.</summary>
    private static string HeadJson(ColumnInput input, IReadOnlyList<Storage> listed)
    {
        var bag = listed.FirstOrDefault(storage => storage.Kind == StorageKind.Bag);
        var weight = input.Weight is { } load ? $"[{Number(load.Kg)},{Number(load.MaxKg)}]" : "null";

        return $"\"order\":[{string.Join(",", listed.Select(storage => Id(storage.OwnerId)))}],\"bag\":{(bag == null ? "null" : Id(bag.OwnerId))},\"weight\":{weight}";
    }

    /// <summary>
    /// One storage: its name, the cells its stacks take and its grid has, and each stack as [id, kind, count, hours
    /// left]. Hours left is null for an item that never spoils and -1 for one already spoiled.
    /// </summary>
    private static string StorageJson(Storage storage, IReadOnlyList<ItemStack> stacks, ColumnInput input, Func<int, ColumnItem> itemOf)
    {
        var used = 0;
        var json = new StringBuilder(64 + stacks.Count * 32)
            .Append("{\"id\":").Append(Id(storage.OwnerId))
            .Append(",\"name\":").Append(JsText.Literal(storage.Name));

        if (storage.Kind == StorageKind.Bag) json.Append(",\"isBag\":true");
        if (storage.OwnerId == Inventory.FloorOwnerId) json.Append(",\"isFloor\":true");

        json.Append(",\"stacks\":[");

        for (var i = 0; i < stacks.Count; i++)
        {
            var stack = stacks[i];
            var hours = input.DaysLeft.TryGetValue(stack.ItemId, out var days) ? RottingSoon.HourKey(days) : int.MinValue;

            used += itemOf(stack.ConfigId).Area;

            if (i > 0) json.Append(',');

            json.Append('[').Append(Id(stack.ItemId))
                .Append(',').Append(stack.ConfigId.ToString(CultureInfo.InvariantCulture))
                .Append(',').Append(stack.Count.ToString(CultureInfo.InvariantCulture))
                .Append(',').Append(hours == int.MinValue ? "null" : hours.ToString(CultureInfo.InvariantCulture))
                .Append(']');
        }

        var total = storage.OwnerId == Inventory.FloorOwnerId ? 0 : Math.Max(0, input.CellsOf(storage.OwnerId));

        return json.Append("],\"cells\":[").Append(used.ToString(CultureInfo.InvariantCulture)).Append(',').Append(total.ToString(CultureInfo.InvariantCulture)).Append("]}").ToString();
    }

    /// <summary>"cfg":[name, icon, width, height, usable].</summary>
    private static string ItemJson(int configId, ColumnItem item) =>
        $"{JsText.Literal(configId.ToString(CultureInfo.InvariantCulture))}:[{JsText.Literal(item.Name)},{(item.Icon is null ? "null" : JsText.Literal(item.Icon))},{Math.Max(1, item.Width)},{Math.Max(1, item.Height)},{(item.IsUsable ? "true" : "false")}]";

    private static string Number(float value) => (Math.Round(value * 100f) / 100f).ToString("0.##", CultureInfo.InvariantCulture);

    private static string Id(long id) => JsText.Literal(id.ToString(CultureInfo.InvariantCulture));
}

/// <summary>
/// Moving an item between two places in the bag column: which stacks to move and how many units of each, and which
/// storages are the best places to move it to.
/// </summary>
public static class ColumnMove
{
    /// <summary>
    /// Up to amount units (0 for all of them) of one kind of item from one listed storage to another. Locked stacks
    /// stay where they are, as the game keeps them. The smallest stacks go first and whole, so big stacks stay whole.
    /// Empty when either place is not in the column or both are the same.
    /// </summary>
    public static IReadOnlyList<UnitStep> Plan(Inventory inventory, int configId, long fromId, long toId, int amount, Func<ItemStack, bool> isLocked)
    {
        if (fromId == toId || amount < 0 || !IsColumnStorage(inventory, fromId) || !IsColumnStorage(inventory, toId)) return Array.Empty<UnitStep>();

        var steps = new List<UnitStep>();
        var left = amount == 0 ? int.MaxValue : amount;

        foreach (var stack in inventory.Stacks.Where(stack => stack.OwnerId == fromId && stack.ConfigId == configId && stack.Count > 0).OrderBy(stack => stack.Count).ThenBy(stack => stack.ItemId))
        {
            if (left <= 0) break;
            if (isLocked(stack)) continue;

            var units = Math.Min(left, stack.Count);
            steps.Add(new UnitStep(stack, units, toId));
            left -= units;
        }

        return steps;
    }

    /// <summary>
    /// Which floor stacks to pick up for amount units (0 for all of them) of one kind of item. The game picks a stack up
    /// whole, so the smallest go first until the amount is covered. Empty when the target is not in the column.
    /// </summary>
    public static IReadOnlyList<UnitStep> PickUps(Inventory inventory, IReadOnlyList<ItemStack> floor, int configId, long toId, int amount)
    {
        if (amount < 0 || !IsColumnStorage(inventory, toId)) return Array.Empty<UnitStep>();

        var steps = new List<UnitStep>();
        var left = amount == 0 ? int.MaxValue : amount;

        foreach (var stack in floor.Where(stack => stack.ConfigId == configId && stack.Count > 0).OrderBy(stack => stack.Count).ThenBy(stack => stack.ItemId))
        {
            if (left <= 0) break;

            steps.Add(new UnitStep(stack, stack.Count, toId));
            left -= stack.Count;
        }

        return steps;
    }

    /// <summary>"Moved 3 Rope to Shelf." with a note when the place ran out of room before all of it went.</summary>
    public static string Describe(Inventory inventory, IReadOnlyList<UnitStep> steps, IReadOnlyDictionary<int, int> moved, long toId)
    {
        var isChinese = inventory.IsChinese;
        var where = inventory.StorageName(toId);
        var planned = steps.Sum(step => step.Units);
        var done = moved.Values.Sum();

        if (planned == 0 || done == 0) return planned == 0 ? Texts.NothingToMove.Pick(isChinese) : Texts.NoRoom.Say(isChinese, where);

        var configId = steps[0].Stack.ConfigId;
        var line = Texts.MovedTo.Say(isChinese, Texts.UnitsTo.Say(isChinese, done, inventory.ItemName(configId), where));

        return done < planned ? Texts.Sentences(isChinese, line, Texts.NoRoomRest.Say(isChinese, where)) : line;
    }

    /// <summary>
    /// Every other place in the column, best first, as [id, rank, number]. Rank 3 is a storage whose tags want the
    /// item, 2 one that already holds some (number is how many), 1 one with free cells for it (number is how many
    /// cells, 0 when the game gave no size), and 0 one that is full. Among tagged storages the more specific rule
    /// wins, as in put away. Floor is only looked at for an item that lies on it.
    /// </summary>
    public static string Ranks(Inventory inventory, IReadOnlyList<ItemStack> floor, int configId, long fromId, PutFacts facts, Func<long, int> cellsOf, Func<int, ColumnItem> itemOf)
    {
        var area = itemOf(configId).Area;
        var sample = inventory.Stacks.Concat(floor).FirstOrDefault(stack => stack.ConfigId == configId && stack.OwnerId == fromId)
            ?? inventory.Stacks.FirstOrDefault(stack => stack.ConfigId == configId);
        var rows = new List<(long Id, int Rank, int Number, PutRank? Tag, int Order)>();
        var order = 0;

        foreach (var storage in inventory.Storages.Where(ColumnAnswers.IsListed))
        {
            order++;

            if (storage.OwnerId == fromId) continue;

            var tag = sample == null || storage.Kind == StorageKind.Bag ? null : facts.RankOf(sample, storage);
            var held = inventory.Stacks.Where(stack => stack.OwnerId == storage.OwnerId && stack.ConfigId == configId).Sum(stack => stack.Count);
            var total = cellsOf(storage.OwnerId);
            var free = total - inventory.Stacks.Where(stack => stack.OwnerId == storage.OwnerId).Sum(stack => itemOf(stack.ConfigId).Area);

            if (tag.HasValue) rows.Add((storage.OwnerId, 3, held, tag, order));
            else if (held > 0) rows.Add((storage.OwnerId, 2, held, null, order));
            else if (total <= 0) rows.Add((storage.OwnerId, 1, 0, null, order));
            else if (free >= area) rows.Add((storage.OwnerId, 1, free, null, order));
            else rows.Add((storage.OwnerId, 0, 0, null, order));
        }

        var sorted = rows
            .OrderByDescending(row => row.Rank)
            .ThenByDescending(row => row.Tag?.Specificity ?? 0)
            .ThenBy(row => row.Tag?.Level ?? 0)
            .ThenByDescending(row => row.Rank == 1 ? row.Number : 0)
            .ThenBy(row => row.Order)
            .Select(row => $"[{JsText.Literal(row.Id.ToString(CultureInfo.InvariantCulture))},{row.Rank},{row.Number.ToString(CultureInfo.InvariantCulture)}]");

        return $"{{\"cfg\":{configId.ToString(CultureInfo.InvariantCulture)},\"from\":{JsText.Literal(fromId.ToString(CultureInfo.InvariantCulture))},\"list\":[{string.Join(",", sorted)}]}}";
    }

    private static bool IsColumnStorage(Inventory inventory, long ownerId) =>
        inventory.Storages.Any(storage => storage.OwnerId == ownerId && ColumnAnswers.IsListed(storage));
}
