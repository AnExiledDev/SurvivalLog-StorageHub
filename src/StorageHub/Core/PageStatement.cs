using ExiledToolkit.Web;

namespace StorageHub.Core;

/// <summary>
/// The panel's words in the game's language, and the name of the key that opens it, as the statement that hands them
/// to page.js. It is built again only when the words or the key change, and Exiled's Toolkit sends it only when the
/// page lacks it.
/// </summary>
public static class PageStatement
{
    private static Built? _last;

    public static string Script(bool isChinese, string toggleKey)
    {
        var words = Texts.Words.Script(isChinese);
        var last = _last;

        if (last != null && ReferenceEquals(last.Words, words) && last.ToggleKey == toggleKey) return last.Script;

        var built = new Built(words, toggleKey, words + "window.__storagehubToggleKey=" + JsText.Literal(toggleKey) + ";");
        _last = built;

        return built.Script;
    }

    /// <summary>Swapped whole, so a reader on another thread sees the old statement or the new one, never half of each.</summary>
    private sealed record Built(string Words, string ToggleKey, string Script);
}
