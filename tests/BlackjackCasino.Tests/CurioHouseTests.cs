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
        Assert.Equal(39, stamped.Money);
        Assert.Equal(1, stamped.Steps);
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
        Assert.Equal(39 + negotiated.Buyer().Bids.Single().Counter, sold.Money);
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
        Assert.Equal(0, next.CheckCost);
        Assert.Equal(3, next.Steps);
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

    private static object Intent(string command, string session, int expectedRevision, int? item = null) =>
        new { version = 1, command, session, expectedRevision, requestId = Guid.NewGuid(), item, confirmed = true };

    private static JsonElement Message(CurioHouseSession session, object message) =>
        JsonSerializer.SerializeToElement(session.Handle(JsonSerializer.SerializeToElement(message)),
            new JsonSerializerOptions(JsonSerializerDefaults.Web));
}
