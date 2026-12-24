using System.Collections.Generic;
using ExiledToolkit.Kit;
using StorageHub.Core;
using Xunit;

namespace StorageHub.Tests;

public class StatusToneTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void A_move_that_left_items_behind_reads_as_a_warning_not_a_success(bool isChinese)
    {
        var line = Texts.Sentences(isChinese, Texts.Moved.Say(isChinese, 4), Texts.Nowhere.Say(isChinese, 2, "Red Apple"));

        Assert.Equal("warn", StatusTone.Of(line));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void A_move_with_nothing_left_behind_reads_as_a_success(bool isChinese)
    {
        Assert.Equal("ok", StatusTone.Of(Texts.Moved.Say(isChinese, 1)));
        Assert.Equal("ok", StatusTone.Of(Texts.Moved.Say(isChinese, 7)));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void A_failure_reads_as_bad_even_beside_a_success(bool isChinese)
    {
        Assert.Equal("bad", StatusTone.Of(Texts.Failed.Pick(isChinese)));
        Assert.Equal("bad", StatusTone.Of(Texts.Sentences(isChinese, Texts.KeepNotRead.Pick(isChinese), Texts.NothingPutAway.Pick(isChinese))));
        Assert.Equal("bad", StatusTone.Of(Texts.NotAvailable.Say(isChinese, Texts.NoWorld.Pick(isChinese))));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void A_line_that_reports_nothing_done_stays_plain(bool isChinese)
    {
        Assert.Equal("", StatusTone.Of(Texts.NothingToMove.Pick(isChinese)));
        Assert.Equal("", StatusTone.Of(Texts.NothingOnFloor.Pick(isChinese)));
        Assert.Equal("", StatusTone.Of(""));
    }

    [Fact]
    public void A_translated_line_keeps_its_tone_and_loses_it_with_the_translation()
    {
        try
        {
            Translation.Use("ru-RU", new Dictionary<string, TranslatedText>
            {
                [Texts.Failed.En] = new("Zzz failed"),
                [Texts.Moved.Many.En] = new("Zzz moved {0} other", new Dictionary<string, string> { ["few"] = "Zzz moved {0} few", ["other"] = "Zzz moved {0} other" }),
            });

            Assert.Equal("bad", StatusTone.Of("Zzz failed"));
            Assert.Equal("ok", StatusTone.Of("Zzz moved 3 few"));
            Assert.Equal("ok", StatusTone.Of("Zzz moved 8 other"));
        }
        finally
        {
            Translation.Use("", new Dictionary<string, TranslatedText>());
        }

        Assert.Equal("", StatusTone.Of("Zzz failed"));
    }
}
