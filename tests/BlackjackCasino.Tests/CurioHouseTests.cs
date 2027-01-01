using System.Text.Json;
using BlackjackCasino.Core.CurioHouse;
using Xunit;

namespace BlackjackCasino.Tests;

public sealed class CurioHouseTests
{
    [Fact]
    public void TutorialUsesMaterialsAndMakesTheSealChoicePersistent()
    {
        var starting = CurioHouseRun.Start(21);
        Assert.Equal(60, starting.Money);
        Assert.Same(starting, starting.Apply("buy", 10, null, null));
        var stamped = starting.Apply("intro", -1, null, null)
            .Apply("buy", 10, null, null)
            .Apply("inspect", 10, null, null)
            .Apply("brush", 10, null, null)
            .Apply("stamp", 10, null, null);
        Assert.Equal(41, stamped.Money);
        Assert.Equal(345, stamped.Minutes);
        Assert.Equal(61, Assert.Single(stamped.Stock).Condition);
        Assert.Equal("marked", stamped.Story);
        var trade = stamped.Apply("read", -1, null, null).Apply("buyers", -1, null, null);
        var kept = trade.Apply("keep", 10, null, null);
        Assert.Equal("kept", kept.Story);
        Assert.Equal(75, kept.Rent);
        Assert.Equal(89, (kept with { Day = 8 }).Rent);
        Assert.Empty(kept.Stock);
        var negotiated = trade.Apply("haggle", 10, null, null);
        Assert.Same(negotiated, negotiated.Apply("haggle", 10, null, null));
        var sold = negotiated.Apply("sell", 10, null, null);
        Assert.Equal("sold", sold.Story);
        Assert.Equal(41 + negotiated.Buyer().Bids.Single().Counter, sold.Money);
        Assert.Empty(sold.Stock);
        Assert.Equal(2, sold.Phase);
    }

    [Fact]
    public void MatchedGenuinePiecesCommandPremiumAndRespectBudget()
    {
        var shop = CurioHouseRun.Start(15) with
        {
            Day = 3, Lesson = 7, Phase = 1,
            Stock = [new(20, 2, 20, 69, true, true), new(30, 4, 17, 72, true, true)]
        };
        var courier = shop.Buyer();
        Assert.Equal(0, courier.Kind);
        var set = Assert.Single(courier.Bids, bid => bid.Partner.HasValue);
        Assert.InRange(set.Amount, courier.Bids.First().Amount + 1, courier.Budget);
        Assert.InRange(set.Counter, set.Amount, courier.Budget);
        Assert.Empty(shop.Apply("sell", set.Item, set.Partner, null).Stock);
        var copy = shop with { Stock = [shop.Stock[0], shop.Stock[1] with { Genuine = false }] };
        Assert.DoesNotContain(copy.Buyer().Bids, bid => bid.Partner.HasValue);
    }

    [Fact]
    public void RentFailureAndSpecializationAreDifferentTransitions()
    {
        var week = CurioHouseRun.Start(12) with { Day = 7, Lesson = 7, Money = 75 };
        Assert.Equal(4, (week with { Money = 74 }).Apply("night", -1, null, null).Phase);
        var paid = week.Apply("night", -1, null, null);
        Assert.Equal(3, paid.Phase);
        Assert.Equal(0, paid.Money);
        Assert.Same(paid, paid.Apply("night", -1, null, null));
        var next = paid.Apply("specialize", -1, null, "scholar");
        Assert.Equal(8, next.Day);
        Assert.Equal(97, next.Rent);
        Assert.Equal(20, next.RepairMinutes);
        Assert.Equal(360, next.Minutes);
        Assert.NotEmpty(next.Market);
    }

    [Fact]
    public void SessionCommitsOnceAndContinuesOnlyWithinItsOwnProfile()
    {
        string profile = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        try
        {
            var game = new CurioHouseSession(profile);
            var open = Message(game, new { version = 1, command = "open" });
            string session = open.GetProperty("session").GetString()!;
            var newGame = Intent("new", session, 0);
            Assert.Equal(60, Message(game, newGame).GetProperty("run").GetProperty("money").GetInt32());
            Assert.Equal(1, Message(game, newGame).GetProperty("revision").GetInt32());
            Message(game, Intent("intro", session, 1));
            Assert.Equal(44, Message(game, Intent("buy", session, 2, 10)).GetProperty("run").GetProperty("money").GetInt32());

            var reopened = new CurioHouseSession(profile);
            var saved = Message(reopened, new { version = 1, command = "open" });
            Assert.Equal("valid", saved.GetProperty("status").GetString());
            string token = saved.GetProperty("session").GetString()!;
            var resumed = Message(reopened, Intent("continue", token, 0));
            Assert.Equal(44, resumed.GetProperty("run").GetProperty("money").GetInt32());
            Assert.Null(reopened.Handle(JsonSerializer.SerializeToElement(Intent("buy", session, 1, 10))));
            var other = Message(new CurioHouseSession(Path.Combine(profile, "other")), new { version = 1, command = "open" });
            Assert.Equal("empty", other.GetProperty("status").GetString());

            string path = Path.Combine(profile, "curio-house-v1.json");
            File.WriteAllText(path, "{invalid");
            var corrupt = Message(reopened, new { version = 1, command = "open" });
            Assert.Equal("invalid", corrupt.GetProperty("status").GetString());
            Message(reopened, Intent("new", corrupt.GetProperty("session").GetString()!, 0));
            Assert.Equal("{invalid", File.ReadAllText(path));
        }
        finally
        {
            if (Directory.Exists(profile)) Directory.Delete(profile, recursive: true);
        }
    }

    [Fact]
    public void HandlingIsFreeAndAnAfternoonCanAccommodateSeveralRepairs()
    {
        var shop = CurioHouseRun.Start(12) with
        {
            Lesson = 7, Phase = 2, Money = 60,
            Stock = [new(10, 0, 16, 43, true, false), new(11, 1, 13, 50, true, false)]
        };
        shop = shop.Apply("place", 10, null, null, 340, 680).Apply("place-tool", -1, null, "brush", 420, 300);
        Assert.Equal(340, shop.Stock[0].BenchU);
        Assert.Equal(new CurioPlacement(420, 300), shop.Tools["brush"]);
        Assert.Same(shop, shop.Apply("place", 10, null, null, -1, 530));
        shop = shop.Apply("inspect", 10, null, null).Apply("inspect", 11, null, null);
        Assert.Equal(360, shop.Minutes);
        Assert.Equal(60, shop.Money);
        shop = shop.Apply("brush", 10, null, null).Apply("brush", 11, null, null);
        Assert.Same(shop, shop.Apply("brush", 10, null, null));
        shop = shop.Apply("cloth", 10, null, null).Apply("cloth", 11, null, null);
        Assert.Equal(270, shop.Minutes);
        Assert.Equal(44, shop.Money);
        Assert.Equal(91, shop.Stock[0].Condition);
        var shortDay = shop with { Minutes = 29 };
        Assert.Same(shortDay, shortDay.Apply("cloth", 10, null, null));
        var tomorrow = shop.Apply("night", -1, null, null);
        Assert.Equal(2, tomorrow.Day);
        Assert.Equal(360, tomorrow.Minutes);
        Assert.Equal(shop.Stock, tomorrow.Stock);
    }

    [Fact]
    public void LegacyProfileRetainsItsPiecesFinancesAndStoryWhenUpgraded()
    {
        string profile = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(profile);
        try
        {
            string path = Path.Combine(profile, "curio-house-v1.json");
            File.WriteAllText(path, """
                {"version":1,"seed":21,"day":5,"money":47,"steps":1,"lesson":6,"phase":1,"visits":0,
                "negotiated":true,"haggleItem":10,"story":"marked","specialty":"restorer","market":[],
                "stock":[{"id":10,"kind":0,"cost":16,"condition":61,"genuine":true,"examined":true}]}
                """);
            var session = new CurioHouseSession(profile);
            var opened = Message(session, new { version = 1, command = "open" });
            var token = opened.GetProperty("session").GetString()!;
            var resumed = Message(session, Intent("continue", token, 0)).GetProperty("run");
            Assert.Equal(300, resumed.GetProperty("minutes").GetInt32());
            Assert.Equal(47, resumed.GetProperty("money").GetInt32());
            Assert.Equal(5, resumed.GetProperty("day").GetInt32());
            Assert.True(resumed.GetProperty("negotiated").GetBoolean());
            Assert.Equal("marked", resumed.GetProperty("story").GetString());
            Assert.Equal(61, resumed.GetProperty("stock")[0].GetProperty("condition").GetInt32());
            Message(session, Intent("save", token, 1));
            using var saved = JsonDocument.Parse(File.ReadAllText(path));
            Assert.Equal(3, saved.RootElement.GetProperty("version").GetInt32());
        }
        finally
        {
            Directory.Delete(profile, recursive: true);
        }
    }

    [Fact]
    public void SellerCanBeDeclinedAndBuyerCanTakeUnexaminedGoods()
    {
        var morning = CurioHouseRun.Start(10).Apply("intro", -1, null, null);
        var declined = morning.Apply("decline", 10, null, null);
        Assert.Empty(declined.Market);
        Assert.Equal(60, declined.Money);
        Assert.NotEmpty(declined.Apply("night", -1, null, null).Market);

        var bought = morning.Apply("buy", 10, null, null).Apply("buyers", -1, null, null);
        var bid = Assert.Single(bought.Buyer().Bids);
        Assert.Equal(16, bid.CostBasis);
        Assert.True(bid.Interested);
        Assert.Empty(bought.Apply("sell", 10, null, null).Stock);
    }

    [Fact]
    public void TreatmentQuoteAndCommitAgreeAndTrackCostsForProfit()
    {
        var shop = CurioHouseRun.Start(10).Apply("intro", -1, null, null).Apply("buy", 10, null, null);
        Assert.Equal("unexamined", shop.Treatment("brush", shop.Stock[0]).Block);
        shop = shop.Apply("inspect", 10, null, null);
        Assert.Equal("dirty", shop.Treatment("cloth", shop.Stock[0]).Block);
        var quote = shop.Treatment("brush", shop.Stock[0]);
        Assert.Null(quote.Block);
        var cleaned = shop.Apply("brush", 10, null, null);
        var piece = Assert.Single(cleaned.Stock);
        Assert.Equal(quote.Condition, piece.Condition);
        Assert.Equal(quote.Wear, piece.Wear);
        Assert.Equal(quote.Value, CurioHouseRun.Value(piece));
        Assert.Equal(quote.Cost, piece.RestorationCost);
        Assert.Equal(shop.Minutes - quote.Minutes, cleaned.Minutes);
        Assert.Equal("finished", cleaned.Treatment("brush", piece).Block);
        Assert.Equal("time", (cleaned with { Minutes = 0 }).Treatment("cloth", piece).Block);
        Assert.Equal("money", (cleaned with { Money = 0 }).Treatment("cloth", piece).Block);
        Assert.Equal(piece.Cost + quote.Cost, Assert.Single(cleaned.Buyer().Bids).CostBasis);
    }

    private static object Intent(string command, string session, int expectedRevision, int? item = null) =>
        new { version = 1, command, session, expectedRevision, requestId = Guid.NewGuid(), item, confirmed = true };

    private static JsonElement Message(CurioHouseSession session, object message) =>
        JsonSerializer.SerializeToElement(session.Handle(JsonSerializer.SerializeToElement(message)),
            new JsonSerializerOptions(JsonSerializerDefaults.Web));
}
