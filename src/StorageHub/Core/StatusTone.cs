using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using ExiledToolkit.Kit;

namespace StorageHub.Core;

/// <summary>
/// The colour of a status line: "bad" for a failure, "warn" when some of a move was left behind, "ok" when something
/// moved or was saved, "" for a plain line. Worked out from the mod's own phrases in every language they can show in, so
/// every caller keeps sending just the text.
/// </summary>
public static class StatusTone
{
    private static readonly Phrase[] BadPhrases = { Texts.Failed, Texts.KeepNotRead, Texts.KeepNotSaved, Texts.NotAvailable, Texts.NoBag, Texts.DeliveryUnread };
    private static readonly Phrase[] WarnPhrases = { Texts.Nowhere, Texts.Stayed, Texts.StayedIn, Texts.DeliveryNoTaker };
    private static readonly Phrase[] OkPhrases = { Texts.Moved.One, Texts.Moved.Many, Texts.DeliveryMoved, Texts.Keeping, Texts.KeepingNone, Texts.OffKeepList };

    private static Tones? _tones;

    public static string Of(string text)
    {
        if (string.IsNullOrEmpty(text)) return "";

        // A new translation has its own words, so the patterns are made again when it changes.
        var tones = _tones;
        if (tones is null || tones.Version != Translation.Version)
            _tones = tones = new Tones(Translation.Version, Patterns(BadPhrases), Patterns(WarnPhrases), Patterns(OkPhrases));

        if (tones.Bad.Any(pattern => pattern.IsMatch(text))) return "bad";
        if (tones.Warn.Any(pattern => pattern.IsMatch(text))) return "warn";

        return tones.Ok.Any(pattern => pattern.IsMatch(text)) ? "ok" : "";
    }

    // Each phrase in English, Chinese and the translation in use with all its count forms, with the {0} holes matching anything.
    private static Regex[] Patterns(Phrase[] phrases) =>
        phrases.SelectMany(phrase => new[] { phrase.En, phrase.Zh, phrase.Pick(false) }.Concat(CountForms(phrase))).Distinct().Select(Pattern).ToArray();

    private static IEnumerable<string> CountForms(Phrase phrase) => Translation.CountForms(phrase.En)?.Values ?? Enumerable.Empty<string>();

    private static Regex Pattern(string format) =>
        new(string.Join(".*?", Regex.Split(format, @"\{\d\}").Select(Regex.Escape)), RegexOptions.Singleline);

    private sealed record Tones(int Version, Regex[] Bad, Regex[] Warn, Regex[] Ok);
}
