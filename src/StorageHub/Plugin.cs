using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Threading.Tasks;
using BepInEx;
using BepInEx.Configuration;
using BepInEx.Unity.IL2CPP;
using ExiledToolkit;
using ExiledToolkit.Game;
using ExiledToolkit.Kit;
using HarmonyLib;
using StorageHub.Adapters;
using StorageHub.Core;
using UnityEngine;

namespace StorageHub;

[BepInPlugin(Guid, "Storage Hub", Version)]
[BepInDependency(ToolkitGuid, ToolkitVersion)]
[BepInDependency(StackingGuid, BepInDependency.DependencyFlags.SoftDependency)]
public sealed class Plugin : BasePlugin
{
    private const string Guid = "com.dev.survivallog.storagehub";
    private const string Version = "0.18.0";

    /// <summary>The oldest Exiled's Toolkit the mod loads with: its shared helpers, toasts, live settings, UI size and typing check all come from it.</summary>
    private const string ToolkitGuid = "com.dev.survivallog.exiledtoolkit";
    private const string ToolkitVersion = ">=0.38.0";

    /// <summary>Stacking moves one unit of a stack when the Home tab sends an item to the bag; without it the whole stack moves.</summary>
    private const string StackingGuid = "com.dev.survivallog.stacking";

    public override void Load()
    {
        ModUiSize.Bind(Config, "StorageHub");

        var toggleKey = Config.Bind("Panel", "ToggleKey", Enum.Parse<KeyCode>(Hotkey.DefaultKey),
            "The key that opens and closes the Storage Hub panel. It is unbound by default, since the chest button in the HUD opens the panel. Set a key here to open it from the keyboard too.\n" +
            "打开和关闭 Storage Hub 面板的按键。默认不绑定，因为 HUD 里的箱子按钮就能打开面板。在这里设置按键后，也可以用键盘打开。");
        var isVerbose = Config.Bind("Diagnostics", "Verbose", false,
            new ConfigDescription("Write extra detail to BepInEx/storage-hub.log: every planned move, what the keep list left in your bag, and how well each storage's tags matched an item. Turn it on to find out why an item went where it did. Default: off.\n" +
            "在 BepInEx/storage-hub.log 日志里写入更多细节：每一步计划的移动、「留在背包」清单留在背包里的物品，以及每个储物家具的标签和物品有多匹配。想弄清某件物品为什么被放到那里时再打开。默认关闭。", null, "ModManager.Advanced"));
        var isKeepOn = Config.Bind("Keep", "Enabled", true,
            "When you put your bag away, the items on the panel's \"Keep in bag\" list stay in your bag, as many as the list says. This works when you put away the whole bag and when you put away one item. When off, putting away moves everything, and the list stays saved for when you turn this back on. Default: on.\n" +
            "收纳背包时，面板上「留在背包」清单里的物品会按清单上的数量留在背包里。收纳整个背包和收纳单件物品时都有效。关闭后，收纳会把所有物品都放进储物家具，清单仍会保存，重新开启后照常生效。默认开启。");
        var isHomeListOn = Config.Bind("Stations", "HomeStorageList", true,
            "Adds a searchable list of everything in your home storages. It shows as a \"Home\" tab on the bag panel at the stove, rat cage, brewing barrel, dye vat, shredder, ration press, drone trade and workbench, and at home when you open a storage, the neighbor's basket or the car trunk. On the inventory screen it is the \"Home storage\" window in the Mods menu. At a station, clicking an item the station can use puts it into the station (at the drone trade, onto your side of the trade), and anything else goes to your bag. At an open storage, the basket or the trunk, clicking an item puts it in there. Default: on.\n" +
            "加入一个可搜索的列表，列出家中储物家具里的所有物品。它是灶台、鼠笼、酿酒桶、染料桶、粉碎机、口粮压制机、无人机交易和工作台背包面板上的「家中」标签，在家里打开储物家具、邻居的篮子或小汽车后备箱时也有。在物品栏界面，它是 Mods 菜单里的「家中储物」窗口。在设施旁，点击设施能用的物品会直接放进去（无人机交易时放进你这一方的交易栏），其他物品放进背包。打开储物家具、篮子或后备箱时，点击物品会放进里面。默认开启。");
        var isStorageTabsOn = Config.Bind("Stations", "StorageTabs", true,
            "At the stove, rat cage, brewing barrel, dye vat, shredder, ration press, drone trade and workbench, add a bag tab for every home storage holding something the station can use, next to the game's storage tabs. At home, opening a storage, the neighbor's basket or the car trunk also gives every home storage a tab above your bag, empty or not. Default: on.\n" +
            "在灶台、鼠笼、酿酒桶、染料桶、粉碎机、口粮压制机、无人机交易和工作台的背包标签旁，为每个放着这里能用的物品的家中储物家具加一个标签，和游戏原本的储物标签并列。在家里打开储物家具、邻居的篮子或小汽车后备箱时，每个家中储物家具也都会在背包上方有一个标签，空的也有。默认开启。");
        var isBagColumnOn = Config.Bind("Stations", "BagColumn", true,
            "Lets the new Cooking Hub and Crafting Hub screens show your bag and every home storage in one column beside the stove and the workbench, where you can search, sort and move items. It does nothing until one of those screens is turned on. Default: on.\n" +
            "让 Cooking Hub 和 Crafting Hub 的新界面在灶台和工作台旁显示一栏，里面有背包和所有家中储物家具，可以搜索、整理和移动物品。只有打开其中一个新界面时才会生效。默认开启。");
        var log = new ModLog(Log, "storage-hub.log");
        var hooks = new PatchKit(new Harmony(Guid), log.Write);

        HubSession? session = null;
        var page = new WebPage(log.Write, () => session?.IsOpen == true);
        var keep = new KeepListKeeper(new KeepListFile(Path.Combine(Paths.ConfigPath, Guid + ".keep.json")), () => DateTime.Now, log.Write);
        var inbox = ExiledToolkit.Web.PageInbox.Listen(PageCommand.Prefix);
        session = new HubSession(new GameStorages(log.Write), page, new ExiledToolkit.Web.WebKeyboard(), inbox, log.Write, keep);

        log.Write($"===== Storage Hub {Version} started");
        StationRules.UseLog(log.Write);
        GameStorages.ForgetNamesOnStart(hooks);
        session.AddMenuRows();

        LiveSettings.Watch(() =>
        {
            session.Use(toggleKey.Value, isVerbose.Value, isKeepOn.Value, isHomeListOn.Value, isBagColumnOn.Value);
            log.Write($"toggle key {toggleKey.Value}, verbose {isVerbose.Value}, keep list {isKeepOn.Value}, home storage list {isHomeListOn.Value}, bag column {isBagColumnOn.Value}");
        }, toggleKey, isVerbose, isKeepOn, isHomeListOn, isBagColumnOn);

        LiveSettings.Watch(isStorageTabsOn, isOn =>
        {
            log.Write($"storage tabs {isOn}");
            StationHooks.Use(hooks, isOn);
        });

        StoragePanel.Session = session;
        StoragePanel.Log = log.Write;
        AddComponent<StoragePanel>();
        StartOrganizer(hooks, log);
        StartDeliveryPutAway(hooks, page, log);
        WarmUpInBackground(log);
    }

    /// <summary>
    /// The first panel, station list, page message and drone delivery of a session would otherwise compile the mod's code
    /// on the game's frame. WarmUp is pure .NET on objects of its own, so it runs on a worker, and then the rest of the
    /// code is compiled without being run, so nothing here touches the game. A failure only costs those firsts their head
    /// start, and is noted in the mod's file only (the BepInEx console is left to the game's thread).
    /// </summary>
    private static void WarmUpInBackground(ModLog log) =>
        Task.Run(() =>
        {
            try
            {
                WarmUp.Run();

                foreach (var type in typeof(WarmUp).Assembly.GetTypes())
                {
                    if (type.Namespace is CoreNamespace or AdaptersNamespace && !typeof(MonoBehaviour).IsAssignableFrom(type)) Prepare(type);
                }
            }
            catch (Exception ex)
            {
                log.WriteFileOnly("warm-up failed, the first panel may take a moment longer: " + ex.Message);
            }
        });

    private const string CoreNamespace = "StorageHub.Core";
    private const string AdaptersNamespace = "StorageHub.Adapters";
    private const BindingFlags Declared = BindingFlags.DeclaredOnly | BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;

    /// <summary>
    /// Compiles every method the type declares without running any. GetTypes lists nested types on their own, so the
    /// lambdas and records inside a type get theirs too. The game's components are left to the game.
    /// </summary>
    private static void Prepare(Type type)
    {
        if (type.ContainsGenericParameters) return;

        foreach (var method in type.GetMethods(Declared))
        {
            if (!method.IsAbstract && !method.ContainsGenericParameters) RuntimeHelpers.PrepareMethod(method.MethodHandle);
        }
    }

    private void StartDeliveryPutAway(PatchKit hooks, WebPage page, ModLog log)
    {
        var autoPutAway = Config.Bind("Delivery", "AutoPutAway", false,
            "When a drone comes home, put what it brought into the storages tagged for it, the same way the \"Put bag away\" button does. Anything no storage takes stays where the game put it. The delivery also counts as retrieving the supplies, so events that ask you to trade with a drone and retrieve the supplies can finish. With this off, those events can't finish when the drone hub unloads the drone for you. Default: off, since it moves your things without a click.\n" +
            "无人机回家时，把它带回的物资按标签放进对应的储物家具，和面板上「收纳背包」按钮的做法一样。没有储物家具接收的物品留在游戏原本放的地方。这次送货也算作取回物资，所以要求你与无人机交易并取回物资的事件可以完成。关闭后，如果无人机中控台替你卸货，这类事件就无法完成。默认关闭，因为它会在你没有点击时移动你的物品。");

        var skipRobotPutOff = Config.Bind("Delivery", "SkipRacksWithRobotPutOff", false,
            "When on, drone deliveries leave out any material rack whose robot put switch is off, the way the game's robots do. When off, deliveries fill every rack that has a slot for the item. Default: off.\n" +
            "开启后，无人机送货不会放进关闭了机器人放入开关的材料架，和游戏里机器人的做法一样。关闭时，送货会放进任何有对应格子的材料架。默认关闭。");

        var deliveries = new DeliveryPutAway(DeliveryHooks.TakeNext, new GameStorages(log.Write), new DroneRetrieves(log.Write, log.WriteFileOnly), page, log.Write, log.WriteFileOnly);

        LiveSettings.Watch(() =>
        {
            log.Write($"auto put-away of drone deliveries {autoPutAway.Value}, skip racks with robot put off {skipRobotPutOff.Value}");
            deliveries.Use(skipRobotPutOff.Value);
            DeliveryHooks.Use(hooks, autoPutAway.Value);
        }, autoPutAway, skipRobotPutOff);

        DeliveryTicker.Deliveries = deliveries;
        DeliveryTicker.Log = log.Write;
        AddComponent<DeliveryTicker>();
    }

    private void StartOrganizer(PatchKit hooks, ModLog log)
    {
        var organizeOnOpen = Config.Bind("Organize", "OrganizeOnOpen", false,
            "Tidy a storage each time you open it. Your own bag is never tidied when you open a storage. Default: off, since it moves your things without a click.\n" +
            "每次打开储物家具时整理里面的物品。打开储物家具时不会整理你自己的背包。默认关闭，因为它会在你没有点击时移动你的物品。");
        var compactSmallItems = Config.Bind("Organize", "CompactSmallItems", true,
            "Pack big items toward the bottom-right and small items toward the top-left, leaving as few gaps and as much room for big items as possible. Items of the same kind stay together when that costs no room. The game's Sort button packs this way too. When off, storages are tidied the same way the game's Sort button does it, and the Sort button works as normal. Default: on.\n" +
            "大件物品靠右下角摆，小件物品靠左上角摆，尽量少留零散空格，给大件留出尽量多的空间。同类物品在不多占空间时会放在一起。游戏的「一键整理」按钮也会这样摆。关闭后，储物家具按游戏「一键整理」的方式整理，「一键整理」按钮保持原样。默认开启。");
        var smallItemMaxArea = Config.Bind("Organize", "SmallItemMaxArea", 2,
            new ConfigDescription("Items that take up this many cells or fewer count as small when CompactSmallItems packs a storage. 0 means no item counts as small. Default: 2.\n" +
            "占用格子数不超过这个数的物品，在 CompactSmallItems 摆放时算作小件。设为 0 表示没有物品算作小件。默认 2。", null, "ModManager.ShowWhen=CompactSmallItems"));
        var mergeStacks = Config.Bind("Organize", "MergeStacks", true,
            "When a storage is tidied, first top up part-full stacks of the same item from each other. Food only merges when the stacks spoil within an hour of each other. Stacks on moldy cells are left alone. Waterlogged and dry stacks stay apart. Default: on.\n" +
            "整理储物家具时，先把同一种物品没堆满的几堆互相补满。食物只有在剩余保质期相差不超过 1 小时时才会合并。压在霉格上的物品不会合并。泡水的和没泡水的不会合并。默认开启。");

        var bags = new BagOrganizer(OrganizeHooks.TakeDue, log.Write);

        LiveSettings.Watch(() =>
        {
            var smallMaxArea = Math.Max(0, smallItemMaxArea.Value);

            log.Write($"organize on open {organizeOnOpen.Value}, compact small items {compactSmallItems.Value}, small means up to {smallMaxArea} cells, merge stacks {mergeStacks.Value}");
            bags.Use(new PackOptions(smallMaxArea, compactSmallItems.Value), mergeStacks.Value);
            OrganizeHooks.Use(hooks, organizeOnOpen.Value, compactSmallItems.Value, log.Write);
        }, organizeOnOpen, compactSmallItems, smallItemMaxArea, mergeStacks);

        OrganizeTicker.Bags = bags;
        OrganizeTicker.Log = log.Write;
        AddComponent<OrganizeTicker>();
    }
}
