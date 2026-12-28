using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using ExiledToolkit.Web;

namespace StorageHub.Core;

/// <summary>One item from the game's item table, for the keep list's search.</summary>
public sealed record CatalogItem(int ConfigId, string Name);

/// <summary>The keep list as the panel shows it, and whether the config has it turned on.</summary>
public sealed record KeepView(bool IsOn, IReadOnlyList<KeepRow> Rows);

/// <summary>
/// What the window shows beyond the items themselves: what lies on the floor at home, the days left on each stack, each
/// storage's grid size and picture, the cells one item takes, its category and the bag's load and limit in kg.
/// </summary>
public sealed record HubExtras(
    IReadOnlyList<ItemStack> Floor,
    IReadOnlyDictionary<long, float> DaysLeft,
    Func<long, int> CellsOf,
    Func<int, int> AreaOf,
    Func<int, (int Id, string Name)?> CategoryOf,
    Func<long, string?> StorageIconOf,
    (float Kg, float MaxKg)? Weight)
{
    public static readonly HubExtras None = new(Array.Empty<ItemStack>(), new Dictionary<long, float>(), _ => 0, _ => 1, _ => null, _ => null, null);
}

/// <summary>
/// The view as separate pieces of JSON: the named sections and one row per kind of item. Comparing them with the
/// pieces sent before gives the page only what is new.
/// </summary>
public sealed record HubParts(IReadOnlyDictionary<string, string> Sections, IReadOnlyDictionary<int, string> Items)
{
    public static readonly HubParts Empty = new(new Dictionary<string, string>(), new Dictionary<int, string>());

    /// <summary>Everything, for a page that has nothing yet.</summary>
    public string Full() => Write(Sections, Items.Values, Array.Empty<int>(), isFull: true);

    /// <summary>What changed since sent, or null when nothing did. Items that are gone are named by id.</summary>
    public string? Since(HubParts sent)
    {
        var sections = Sections.Where(section => !sent.Sections.TryGetValue(section.Key, out var old) || old != section.Value).ToList();
        var items = Items.Where(item => !sent.Items.TryGetValue(item.Key, out var old) || old != item.Value).Select(item => item.Value).ToList();
        var gone = sent.Items.Keys.Where(configId => !Items.ContainsKey(configId)).ToList();

        return sections.Count == 0 && items.Count == 0 && gone.Count == 0 ? null : Write(sections, items, gone, isFull: false);
    }

    private static string Write(IEnumerable<KeyValuePair<string, string>> sections, IEnumerable<string> items, IReadOnlyList<int> gone, bool isFull)
    {
        var json = new StringBuilder(4096).Append("{\"full\":").Append(isFull ? "true" : "false");

        foreach (var section in sections) json.Append(",\"").Append(section.Key).Append("\":").Append(section.Value);

        json.Append(",\"items\":[").AppendJoin(',', items).Append(']');

        if (gone.Count > 0) json.Append(",\"gone\":[").AppendJoin(',', gone.Select(configId => configId.ToString(CultureInfo.InvariantCulture))).Append(']');

        return json.Append('}').ToString();
    }
}

/// <summary>
/// The JSON the web panel draws from: every storage, and every item kind with its total and where it sits. Ids are
/// sent as strings because a JavaScript number cannot hold every long.
/// </summary>
public static class HubView
{
    /// <summary>
    /// The whole view as the page takes it when the window opens. rot is the "Rotting soon" list, soonest first, and keep
    /// is the keep list. Each is sent empty when not given, the keep list as turned on. canSplit says whether part of a
    /// stack can be taken (Stacking is installed).
    /// </summary>
    public static string Build(Inventory inventory, Func<int, string?> iconOf, IReadOnlyList<RotRow>? rot = null, KeepView? keep = null, bool canSplit = true, HubExtras? extras = null) =>
        Read(inventory, iconOf, rot, keep, canSplit, extras).Full();

    /// <summary>The view in the pieces that are compared and sent one by one.</summary>
    public static HubParts Read(Inventory inventory, Func<int, string?> iconOf, IReadOnlyList<RotRow>? rot = null, KeepView? keep = null, bool canSplit = true, HubExtras? extras = null)
    {
        extras ??= HubExtras.None;

        var rotting = (rot ?? Array.Empty<RotRow>()).Select(row => RotJson(row, iconOf(row.ConfigId)));
        var keeping = keep ?? new KeepView(true, Array.Empty<KeepRow>());
        var kept = keeping.Rows.Select(row => KeepJson(row, iconOf(row.ConfigId)));
        var items = new Dictionary<int, string>();
        var categories = new SortedDictionary<int, string>();
        var hours = SoonestHours(inventory.Stacks.Concat(extras.Floor), extras.DaysLeft);
        var onFloor = extras.Floor.GroupBy(stack => stack.ConfigId).ToDictionary(kind => kind.Key, kind => kind.Sum(stack => stack.Count));

        void AddItem(int configId, string name, int total, IEnumerable<(long OwnerId, int Count)> at)
        {
            var category = extras.CategoryOf(configId);

            if (category is { } shown) categories[shown.Id] = shown.Name;

            items[configId] = ItemJson(configId, name, iconOf(configId), total, category?.Id, at, hours);
        }

        foreach (var row in ItemSearch.Find(inventory, ""))
        {
            var at = row.Locations.Select(location => (location.Storage.OwnerId, location.Count));

            if (onFloor.TryGetValue(row.ConfigId, out var count)) at = at.Append((Inventory.FloorOwnerId, count));

            AddItem(row.ConfigId, row.Name, row.Total, at);
        }

        foreach (var kind in onFloor)
        {
            if (!items.ContainsKey(kind.Key)) AddItem(kind.Key, inventory.ItemName(kind.Key), 0, new[] { (Inventory.FloorOwnerId, kind.Value) });
        }

        var sections = new Dictionary<string, string>
        {
            ["storages"] = $"[{string.Join(",", StoragesJson(inventory, extras))}]",
            ["rot"] = $"[{string.Join(",", rotting)}]",
            ["keep"] = $"{{\"on\":{Flag(keeping.IsOn)},\"rows\":[{string.Join(",", kept)}]}}",
            ["cats"] = $"{{{string.Join(",", categories.Select(entry => $"\"{Num(entry.Key)}\":{JsText.Literal(entry.Value)}"))}}}",
            ["weight"] = extras.Weight is { } load ? $"[{Decimal(load.Kg)},{Decimal(load.MaxKg)}]" : "null",
            ["canSplit"] = Flag(canSplit),
        };

        return new HubParts(sections, items);
    }

    /// <summary>Every storage with the cells its stacks take and its grid has, then the floor when something lies on it.</summary>
    private static IEnumerable<string> StoragesJson(Inventory inventory, HubExtras extras)
    {
        var used = new Dictionary<long, int>();

        foreach (var stack in inventory.Stacks) used[stack.OwnerId] = (used.TryGetValue(stack.OwnerId, out var cells) ? cells : 0) + Math.Max(1, extras.AreaOf(stack.ConfigId));

        foreach (var storage in inventory.Storages)
        {
            var icon = storage.Kind is StorageKind.Furniture or StorageKind.Basket ? extras.StorageIconOf(storage.OwnerId) : null;
            var total = Math.Max(0, extras.CellsOf(storage.OwnerId));

            yield return $"{{\"id\":{Id(storage.OwnerId)},\"name\":{JsText.Literal(storage.Name)},\"kind\":{JsText.Literal(KindName(storage.Kind))},\"icon\":{Icon(icon)}{(storage.Bay == DroneBay.Drone ? ",\"drone\":true" : "")},\"cells\":[{Num(used.TryGetValue(storage.OwnerId, out var taken) ? taken : 0)},{Num(total)}]}}";
        }

        if (extras.Floor.Count > 0) yield return $"{{\"id\":{Id(Inventory.FloorOwnerId)},\"name\":{JsText.Literal(inventory.StorageName(Inventory.FloorOwnerId))},\"kind\":\"floor\",\"icon\":null,\"cells\":[0,0]}}";
    }

    /// <summary>The fewest hours left among one kind's stacks in one place, for the ones that spoil.</summary>
    private static Dictionary<(int ConfigId, long OwnerId), int> SoonestHours(IEnumerable<ItemStack> stacks, IReadOnlyDictionary<long, float> daysLeft)
    {
        var soonest = new Dictionary<(int ConfigId, long OwnerId), int>();

        foreach (var stack in stacks)
        {
            if (!daysLeft.TryGetValue(stack.ItemId, out var days)) continue;

            var hours = RottingSoon.HourKey(days);

            if (hours == int.MinValue) continue;

            var key = (stack.ConfigId, stack.OwnerId);

            if (!soonest.TryGetValue(key, out var known) || hours < known) soonest[key] = hours;
        }

        return soonest;
    }

    /// <summary>Every catalog item as [{id, name, icon}], sorted by name, for the keep list's search.</summary>
    public static string Catalog(IEnumerable<CatalogItem> items, Func<int, string?> iconOf) =>
        "[" + string.Join(",", CatalogOrder(items).Select(item => CatalogRow(item, iconOf(item.ConfigId)))) + "]";

    /// <summary>The catalog's order: by name, then by id.</summary>
    public static List<CatalogItem> CatalogOrder(IEnumerable<CatalogItem> items) =>
        items.OrderBy(item => item.Name, StringComparer.OrdinalIgnoreCase).ThenBy(item => item.ConfigId).ToList();

    /// <summary>One catalog item as the page reads it.</summary>
    public static string CatalogRow(CatalogItem item, string? icon) => $"{{\"id\":{Num(item.ConfigId)},\"name\":{JsText.Literal(item.Name)},\"icon\":{Icon(icon)}}}";

    /// <summary>One kind of item; each place is [id, count, fewest hours left], the hours null for an item that never spoils.</summary>
    private static string ItemJson(int configId, string name, string? icon, int total, int? category, IEnumerable<(long OwnerId, int Count)> places, IReadOnlyDictionary<(int ConfigId, long OwnerId), int> hours)
    {
        var at = places.Select(place => $"[{Id(place.OwnerId)},{Num(place.Count)},{(hours.TryGetValue((configId, place.OwnerId), out var left) ? Num(left) : "null")}]");

        return $"{{\"id\":{Num(configId)},\"name\":{JsText.Literal(name)},\"icon\":{Icon(icon)},\"cat\":{(category is { } known ? Num(known) : "null")},\"total\":{Num(total)},\"at\":[{string.Join(",", at)}]}}";
    }

    private static string Flag(bool value) => value ? "true" : "false";

    private static string Decimal(float value) => (Math.Round(value * 100f) / 100f).ToString("0.##", CultureInfo.InvariantCulture);

    private static string KeepJson(KeepRow row, string? icon) =>
        $"{{\"id\":{Num(row.ConfigId)},\"name\":{JsText.Literal(row.Name)},\"icon\":{Icon(icon)},\"amount\":{Num(row.Amount)},\"held\":{Num(row.Held)}}}";

    private static string Num(int value) => value.ToString(CultureInfo.InvariantCulture);

    private static string Icon(string? icon) => icon is null ? "null" : JsText.Literal(icon);

    private static string RotJson(RotRow row, string? icon) =>
        $"{{\"id\":{row.ConfigId.ToString(CultureInfo.InvariantCulture)},\"name\":{JsText.Literal(row.Name)},\"icon\":{(icon is null ? "null" : JsText.Literal(icon))},\"count\":{row.Count.ToString(CultureInfo.InvariantCulture)},\"at\":{Id(row.OwnerId)},\"where\":{JsText.Literal(row.Where)},\"left\":{JsText.Literal(row.Label)},\"urgent\":{(row.IsUrgent ? "true" : "false")},\"hours\":{Num(row.HoursLeft)}}}";

    private static string Id(long ownerId) => JsText.Literal(ownerId.ToString(CultureInfo.InvariantCulture));

    private static string KindName(StorageKind kind) => kind switch
    {
        StorageKind.Bag => "bag",
        StorageKind.Furniture => "storage",
        StorageKind.Drawer => "drawer",
        StorageKind.Basket => "basket",
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "unknown storage kind"),
    };
}
