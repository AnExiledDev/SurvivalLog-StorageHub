using System;
using System.Collections.Generic;
using System.Linq;
using ExiledToolkit.Kit;

namespace StorageHub.Core;

/// <summary>The words the mod puts on screen: results on the status line, place names, time left, and the panel's own labels.</summary>
public static class Texts
{
    private const string Log = "BepInEx/storage-hub.log";

    // Results on the status line.
    /// <summary>Who a toast is from, on its first line.</summary>
    public static readonly Phrase Source = new("Storage Hub", "储物中心");

    public static readonly Phrase Failed = new($"Something went wrong. See {Log}.", $"出了点问题，详情见 {Log}。");
    public static readonly Phrase KeepNotRead = new($"Could not read the keep list, see {Log}.", $"无法读取「留在背包」清单，详情见 {Log}。");
    public static readonly Phrase KeepNotSaved = new($"Could not save the keep list, see {Log}.", $"无法保存「留在背包」清单，详情见 {Log}。");
    public static readonly Phrase NothingPutAway = new("Nothing was put away.", "没有收纳任何物品。");
    public static readonly Phrase NotAvailable = new("Not available right now: {0}", "暂时无法使用：{0}");
    public static readonly Phrase NoItemData = new("load a save first", "请先载入存档");
    public static readonly Phrase NoWorld = new("the game world is not loaded", "游戏世界还没有载入");
    public static readonly Phrase NoBag = new("No bag found.", "找不到背包。");
    public static readonly Phrase OffKeepList = new("{0} is off the keep list.", "{0}已移出「留在背包」清单。");
    public static readonly Phrase KeepingNone = new("Keeping no {0} in your bag for now.", "暂时不在背包里留{0}。");
    public static readonly Phrase Keeping = new("Keeping {0} {1} in your bag.", "背包里会留 {0} 个{1}。");
    public static readonly Phrase NothingOnFloor = new("Nothing on the floor at home.", "家里地面上没有物品。");
    public static readonly Phrase NothingToMove = new("Nothing to move.", "没有需要移动的物品。");
    public static readonly Phrase NoBasket = new("The basket is not at home.", "篮子不在家。");
    public static readonly Phrase BasketEmpty = new("The basket is empty.", "篮子是空的。");
    public static readonly Counted Moved = new(new("Moved 1 stack.", "移动了 1 堆。"), new("Moved {0} stacks.", "移动了 {0} 堆。"));
    public static readonly Phrase Nowhere = new("{0} had nowhere to go: {1}.", "{0} 堆无处可放：{1}。");
    public static readonly Phrase Took = new("Took {0} into your bag.", "已收进背包：{0}。");
    public static readonly Phrase NoneStored = new("None in storage: {0}.", "储物家具里没有：{0}。");
    public static readonly Phrase KeepFilled = new("Your bag already holds everything on the keep list.", "背包里已经有「留在背包」清单上的全部物品。");
    public static readonly Phrase KeptInBag = new("Kept in your bag: {0}.", "留在背包里：{0}。");

    /// <summary>{0} is the start of a list cut short, {1} how many entries were left out.</summary>
    public static readonly Phrase ListMore = new("{0} and {1} more", "{0}，另外还有 {1} 项");

    /// <summary>{0} is a number of units, {1} the item.</summary>
    public static readonly Phrase Units = new("{0} {1}", "{1} ×{0}");

    public static readonly Phrase UnitsTo = new("{0} {1} to {2}", "{1} ×{0} 放进{2}");
    public static readonly Phrase UnitsIn = new("{0} {1} in {2}", "{1} ×{0} 在{2}");

    // Moves from the bag column. {0} of MovedTo is a UnitsTo line, {0} of the others a storage.
    public static readonly Phrase MovedTo = new("Moved {0}.", "已移动：{0}。");
    public static readonly Phrase NoRoom = new("No room in {0}.", "{0}放不下了。");
    public static readonly Phrase NoRoomRest = new("{0} is full, so the rest stayed.", "{0}满了，剩下的留在原处。");

    // Drone deliveries.
    public static readonly Phrase DeliveryNothing = new("Drone delivery: nothing new arrived.", "无人机送货：没有新到的物资。");
    public static readonly Phrase DeliveryNoTaker = new("Drone delivery: no storage takes any of it.", "无人机送货：没有储物家具接收这些物资。");
    public static readonly Phrase DeliveryMoved = new("Drone delivery: {0}.", "无人机送货：{0}。");
    public static readonly Phrase DeliveryUnread = new("Drone delivery: your storages could not be read, so everything stayed where it landed.", "无人机送货：无法读取储物家具，所以所有物资都留在原地。");
    public static readonly Phrase StayedIn = new("Stayed in {0}: {1}.", "留在{0}：{1}。");
    public static readonly Phrase Stayed = new("Stayed: {0}.", "留下：{0}。");

    // Places and items without a name of their own.
    public static readonly Phrase Floor = new("Floor", "地面");
    public static readonly Phrase Bag = new("Bag", "背包");
    public static readonly Phrase WorkbenchDrawer = new("Workbench drawer", "工作台抽屉");
    public static readonly Phrase DroneHub = new("Drone hub", "无人机中控台");
    public static readonly Phrase Drone = new("Drone", "无人机");
    public static readonly Phrase UnnamedItem = new("Item {0}", "物品 {0}");
    public static readonly Phrase UnnamedStorage = new("Storage {0}", "储物家具 {0}");

    // Time left before food spoils.
    public static readonly Phrase Spoiled = new("spoiled", "已腐败");
    public static readonly Phrase UnderAnHour = new("under 1h", "不到 1 小时");
    public static readonly Phrase HoursLeft = new("{0}h", "{0} 小时");
    public static readonly Phrase DaysLeft = new("{0}d {1}h", "{0} 天 {1} 小时");

    /// <summary>The panel's labels, by the key page.js asks for them with.</summary>
    public static readonly IReadOnlyList<(string Key, Phrase Phrase)> Page = new (string, Phrase)[]
    {
        ("search", new("Search items...", "搜索物品…")),
        ("searchKeep", new("Search every item to add it to the keep list...", "搜索任意物品，加入「留在背包」清单…")),
        ("rotView", new("Rotting soon", "即将腐败")),
        ("rotTip", new("Food in your bag, your storages and on the floor at home, soonest to spoil first", "背包、储物家具和家里地面上的食物，最快腐败的排在前面")),
        ("keepView", new("Keep in bag", "留在背包")),
        ("keepTip", new("Items that stay in your bag when you put your bag away, and how many of each", "收纳背包时总会留在背包里的物品，以及每种留多少")),
        ("putAwayBag", new("Put each item in your bag into the storages tagged for it", "把背包里的每件物品放进标签对应的储物家具")),
        ("putAwayFloor", new("Put each item on the floor at home into the storages tagged for it, and the rest into your bag", "把家里地面上的每件物品放进标签对应的储物家具，其余的放进背包")),
        ("closeKeys", new("{0} / Esc to close", "按 {0} / Esc 关闭")),
        ("escClose", new("Esc to close", "按 Esc 关闭")),
        ("subKeep", new("Putting your bag away leaves these in your bag", "收纳背包时，这些物品会留在背包里")),
        ("noMatch", new("Nothing matches that search.", "没有符合搜索的物品。")),
        ("noItems", new("No items found.", "没有找到物品。")),
        ("keep", new("Keep", "留")),
        ("keepOnTip", new("On the keep list. Click to open the list and change the amount.", "已在「留在背包」清单里。点击打开清单修改数量。")),
        ("keepAddTip", new("Add to the keep list. Putting your bag away will then leave it in your bag.", "加入「留在背包」清单。之后收纳背包时会把它留在背包里。")),
        ("keepOff", new("The keep list is turned off in the settings (Enabled under Keep), so putting your bag away moves everything.", "「留在背包」清单已在设置中关闭（Keep 下的 Enabled），所以收纳背包会移走所有物品。")),
        ("keepEmpty", new("Nothing on the keep list yet. Find an item on the right, or press the bell on an item in the Items list.", "「留在背包」清单还是空的。在右边找到物品，或在「物品」列表里点物品的铃铛。")),
        ("keepRemoveTip", new("Remove from the keep list", "移出「留在背包」清单")),
        ("heldNone", new("{0} in your bag, none kept", "背包里有 {0} 个，不保留")),
        ("held", new("{0} in your bag", "背包里有 {0} 个")),
        ("heldShort", new("{0} in your bag, {1} short", "背包里有 {0} 个，还差 {1} 个")),
        ("keepLess", new("Keep one fewer", "少留一个")),
        ("keepMore", new("Keep one more", "多留一个")),
        ("keepAmountTip", new("How many to keep in your bag", "在背包里留多少")),
        ("keepAddTitle", new("Add to the keep list", "加入「留在背包」清单")),
        ("noName", new("No item has that name.", "没有叫这个名字的物品。")),
        ("bagEmpty", new("Your bag is empty. Type a name above to find any item.", "背包是空的。在上方输入名称可以查找任意物品。")),
        ("hintBag", new("These are in your bag now. Type a name above to search every item in the game.", "这些是背包里现有的物品。在上方输入名称可以搜索游戏里的所有物品。")),
        ("hintAll", new("Every item in the game", "游戏里的所有物品")),
        ("hintLoading", new("Items you own (the full item list is still loading)", "你拥有的物品（完整物品列表还在载入）")),
        ("inBag", new("{0} in bag", "背包 {0}")),
        ("keeping", new("Keeping {0}", "留 {0}")),
        ("addKeep", new("+ Keep", "+ 留")),
        ("addKeepTip", new("Add to the keep list and keep {0} in your bag", "加入「留在背包」清单，在背包里留 {0} 个")),
        ("nothingSpoils", new("Nothing here spoils.", "这里没有会腐败的东西。")),
        ("weight", new("Bag weight", "背包重量")),
        ("sortName", new("Name", "名称")),
        ("sortCount", new("Amount", "数量")),
        ("sortSoon", new("Spoils first", "最快变质")),
        ("pickUp", new("Pick up", "拿起")),
        ("pickUpTip", new("Pick all of this item up off the floor and put it in your bag", "把地面上的这种物品全部捡进背包")),
        ("spoilsIn", new("Spoils in {0}", "{0}后腐败")),
        ("amountOf", new("{0} of {1}", "{0} / {1}")),
        ("nowhereToMove", new("You have no other storage at home to move this to.", "家里没有别的储物家具可以放它。")),
        ("pickItem", new("Pick an item on the left.", "在左边选一个物品。")),
        ("itemsView", new("Items", "物品")),
        ("goBag", new("Put bag away", "收纳背包")),
        ("goFloor", new("Put floor away", "收纳地面物品")),
        ("allPlaces", new("All places", "所有地方")),
        ("whereIs", new("Where it is", "存放位置")),
        ("rotSpoiled", new("Spoiled", "已腐败")),
        ("rotDay", new("Under a day", "不到一天")),
        ("rotWeek", new("This week", "一周内")),
        ("rotLater", new("Later", "更久以后")),
        ("takeAll", new("Take all into bag", "全部收进背包")),
        ("putAwayTag", new("Put away by tag", "按标签收纳")),
        ("putAway", new("Put away", "收纳")),
        ("take", new("Take", "取出")),
        ("kindStorage", new("Storage", "储物家具")),
        ("kindBasket", new("Basket", "篮子")),
        ("menuPutAwayTip", new("Put each item in your bag into the storages tagged for it", "把背包里的每件物品放进标签对应的储物家具")),
        ("menuFloor", new("Put floor away", "收纳地面物品")),
        ("menuFloorTip", new("Put each item on the floor at home into the storages tagged for it, and the rest into your bag", "把家里地面上的每件物品放进标签对应的储物家具，其余的放进背包")),
        ("menuHomeTip", new("Search the storages at home and take items from them", "搜索家中的储物家具并从中取出物品")),
        ("homeBag", new("Bag", "背包")),
        ("homeTab", new("Home", "家中")),
        ("homeTitle", new("Home storage", "家中储物")),
        ("homeSearch", new("Search every storage...", "搜索所有储物家具…")),
        ("scopeCooking", new("For cooking", "烹饪可用")),
        ("scopeRatCage", new("For the rat cage", "鼠笼可用")),
        ("scopeBrew", new("For brewing", "酿造可用")),
        ("scopeDye", new("For dyeing", "染色可用")),
        ("scopeShredder", new("For the shredder", "粉碎机可用")),
        ("scopeCompressor", new("For the ration press", "口粮压制机可用")),
        ("scopeTrade", new("For trading", "可交易")),
        ("scopeWorkbench", new("For the workbench", "工作台可用")),
        ("scopeBasket", new("For the basket", "可放进篮子")),
        ("scopeStorage", new("For this storage", "可放进这里")),
        ("scopeAll", new("Everything", "全部")),
        ("homeOpen", new("Open", "打开")),
        ("homeClose", new("Close", "关闭")),
        ("homeUsable", new("{0} usable", "可用 {0}")),
        ("tagUse", new("Use", "使用")),
        ("tagBag", new("To bag", "放进背包")),
        ("tagWish", new("Wanted", "她想要")),
        ("hintStation", new("Items marked \"Use\" go into the station. Items marked \"To bag\" go into your bag.", "标着「使用」的物品放进这里，标着「放进背包」的放进背包。")),
        ("hintBasket", new("Items marked \"Use\" or \"Wanted\" go into the basket. \"Wanted\" is what the neighbor wants right now. Items marked \"To bag\" go into your bag.", "标着「使用」或「她想要」的物品放进篮子，「她想要」是邻居现在想要的。标着「放进背包」的放进背包。")),
        ("hintStorage", new("Click an item to put it in the open storage. The open storage also has its own tab next to Home.", "点击物品直接放进打开的储物家具。打开的储物家具在「家中」旁边也有自己的标签。")),
        ("hintInv", new("Click an item to take it into your bag, or press \"Open\" to show a storage beside your bag.", "点击物品收进背包，或点「打开」把储物家具显示在背包旁边。")),
        ("homeNoMatch", new("Nothing in your storages matches that search.", "储物家具里没有符合搜索的物品。")),
        ("homeNone", new("No storage holds anything for this station.", "没有储物家具放着这里能用的物品。")),
        ("homeEmpty", new("Your home storages are empty.", "家中储物家具都是空的。")),
        ("homeLoading", new("Reading your storages...", "正在读取储物家具…")),
        ("hudTip", new("Search every storage at home, take items out, and keep what you need in your bag", "搜索家中所有储物家具，取出物品，并把需要的东西留在背包里")),
        ("itemsTip", new("Everything in your bag and your home storages", "背包和家中储物家具里的所有物品")),
        ("closeTip", new("Close the panel", "关闭面板")),
        ("takeAllTip", new("Take all of this item from every storage into your bag", "把所有储物家具里的这种物品全部收进背包")),
        ("putAwayTagTip", new("Put this item from your bag into the storages tagged for it", "把背包里的这种物品放进标签对应的储物家具")),
        ("takeN", new("Take {0}", "取出 {0}")),
        ("takeSomeTip", new("Take {0} from {1} into your bag", "从{1}取出 {0} 个收进背包")),
        ("takeHere", new("Take all", "全部取出")),
        ("takeHereTip", new("Take all of this item from {0} into your bag", "把{0}里的这种物品全部收进背包")),
        ("amountTip", new("Drag to pick how many", "拖动选择数量")),
        ("noSplit", new("Taking part of a stack needs the Stacking mod, so you can only take all of it from each place.", "取出一堆中的一部分需要 Stacking 模组，所以每处只能全部取出。")),
        ("fill", new("Fill bag from storage", "从储物家具补满背包")),
        ("fillTip", new("Take what your bag is short of from your home storages (never from a drone)", "从家中储物家具取出背包还缺的物品（不会从无人机取）")),
        ("fillDone", new("Your bag holds everything on the list.", "背包里已有清单上的全部物品。")),
        ("stored", new("{0} in storage", "储物 {0}")),
        ("storedTip", new("How many your home storages hold. \"Fill bag from storage\" can take these.", "家中储物家具里有多少。「从储物家具补满背包」可以取用这些。")),
        ("storedNone", new("None in storage", "储物家具里没有")),
        ("storedNoneTip", new("None of your home storages hold any, so \"Fill bag from storage\" cannot bring it.", "家中储物家具里一个都没有，「从储物家具补满背包」补不上。")),
        ("homeOpenTip", new("Show this storage beside your bag", "把这个储物家具显示在背包旁边")),
        ("homeTabTip", new("Show the tab for this storage", "显示这个储物家具的标签页")),
        ("homeCloseTip", new("Close this storage", "关闭这个储物家具")),
        ("homeShutTip", new("Close the home storage list", "关闭家中储物列表")),
        ("scopeUsableTip", new("Show only what this station can use", "只显示这里能用的物品")),
        ("scopeAllTip", new("Show everything in your storages", "显示储物家具里的所有物品")),
        ("homeItemTip", new("{0} in {1}", "{1}里有 {0} 个")),
        ("colSlots", new("Slots", "格子")),
        ("colMergedTip", new("Same items share one tile. Click to show each slot.", "同样的物品合在一格。点击后按真实格子显示。")),
        ("colSlotsTip", new("Each stack shows in its own slot. Click to put the same items on one tile.", "每堆物品按真实格子显示。点击后同样的物品合在一格。")),
        ("colSort", new("Sort", "一键整理")),
        ("colSortTip", new("Sort the items here", "整理这里的物品")),
        ("colWeight", new("{0} / {1} kg", "{0} / {1} 公斤")),
        ("colSlotsUsed", new("{0} / {1} slots", "{0} / {1} 格")),
        ("colRowTip", new("{0} of {1} slots used", "已用 {1} 格中的 {0} 格")),
        ("colDays", new("{0}d", "{0} 天")),
        ("colHours", new("{0}h", "{0} 小时")),
        ("colHint", new("Drag or right click to move items.", "拖动或右键点击物品来移动。")),
        ("colFill", new("Fill bag", "补满背包")),
        ("colMoveTo", new("Move to", "移到")),
        ("colOne", new("One", "一个")),
        ("colAll", new("All {0}", "全部 {0}")),
        ("colAmountTip", new("How many to move", "要移动几个")),
        ("colFull", new("Full", "已满")),
        ("colHas", new("Has {0}", "有 {0} 个")),
        ("colTagged", new("Tagged", "已标记")),
        ("colFree", new("{0} free", "空 {0} 格")),
        ("colEmpty", new("Nothing in here.", "这里什么都没有。")),
        ("colNoRot", new("Nothing is about to spoil.", "没有快坏的东西。")),
        ("colClearTip", new("Unselect this item", "取消选择")),
    };

    /// <summary>The panel's lines that change with a count. page.js passes the count first, as {0}.</summary>
    public static readonly (string Name, Counted Counted)[] PageCounts =
    {
        ("storages", new(new("{0} storage", "{0} 个储物家具"), new("{0} storages", "{0} 个储物家具"))),
        // {1} is the "storages" count.
        ("subItems", new(new("{0} kind of item across {1} and your bag", "{1}和背包里共有 {0} 种物品"), new("{0} kinds of item across {1} and your bag", "{1}和背包里共有 {0} 种物品"))),
        ("subRot", new(new("Food that spoils, soonest first, across {0} storage, your bag and the floor at home", "{0} 个储物家具、背包和家里地面上会腐败的食物，最快腐败的排在前面"), new("Food that spoils, soonest first, across {0} storages, your bag and the floor at home", "{0} 个储物家具、背包和家里地面上会腐败的食物，最快腐败的排在前面"))),
        // {0} is how many places hold the item, {1} how many there are in all.
        ("totalPlaces", new(new("{1} in total, in one place", "共 {1} 个，都在一处"), new("{1} in total, in {0} places", "共 {1} 个，分布在 {0} 处"))),
        ("homeItems", new(new("{0} item", "{0} 种物品"), new("{0} items", "{0} 种物品"))),
        ("fillShort", new(new("Short of {0} item, {1} in storage", "缺 {0} 种，可从储物家具补 {1} 种"), new("Short of {0} items, {1} of them in storage", "缺 {0} 种，可从储物家具补 {1} 种"))),
    };

    /// <summary>The words page.js reads by name, sent in the game's language and again when the translation changes.</summary>
    public static readonly ExiledToolkit.Web.PageWords Words = new("window.__storagehubWords", Page, PageCounts);

    public static IReadOnlyList<Phrase> All { get; } = Collect();

    /// <summary>Sentences in a row: English puts a space between them, Chinese runs them together after the full stop.</summary>
    public static string Sentences(bool isChinese, params string[] sentences) => JoinTexts.Sentences(isChinese, sentences);

    /// <summary>A list of names or amounts, at most shown entries long, with how many more there were.</summary>
    public static string List(bool isChinese, IReadOnlyList<string> entries, int shown)
    {
        var listed = JoinTexts.List(isChinese, entries.Take(shown));

        return entries.Count > shown ? ListMore.Say(isChinese, listed, entries.Count - shown) : listed;
    }

    /// <summary>A word the page uses, by its key; for the Mods menu rows, which share the page's wording.</summary>
    public static Phrase PageWord(string key)
    {
        foreach (var (wordKey, phrase) in Page)
        {
            if (wordKey == key) return phrase;
        }

        throw new ArgumentException("no page word " + key, nameof(key));
    }

    private static List<Phrase> Collect()
    {
        var all = new List<Phrase>
        {
            Failed, KeepNotRead, KeepNotSaved, NothingPutAway, NotAvailable, NoItemData, NoWorld, NoBag, OffKeepList, KeepingNone,
            Keeping, NothingOnFloor, NothingToMove, NoBasket, BasketEmpty, Moved.One, Moved.Many, Nowhere, KeptInBag, ListMore, Units, UnitsTo, UnitsIn,
            MovedTo, NoRoom, NoRoomRest,
            DeliveryNothing, DeliveryNoTaker, DeliveryMoved, DeliveryUnread, StayedIn, Stayed,
            Floor, Bag, WorkbenchDrawer, DroneHub, Drone, UnnamedItem, UnnamedStorage,
            Spoiled, UnderAnHour, HoursLeft, DaysLeft,
        };

        foreach (var (_, phrase) in Page) all.Add(phrase);

        foreach (var (_, counted) in PageCounts)
        {
            all.Add(counted.One);
            all.Add(counted.Many);
        }

        return all;
    }
}
