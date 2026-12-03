namespace BlackjackCasino.Core.Gambit;

public sealed record GambitStoryCareer
{
    public long Starts { get; init; }
    public long Opened { get; init; }
    public long Recorded { get; init; }
    public long Retries { get; init; }
    public long ActiveSeconds { get; init; }
    public int[] BestVictories { get; init; } = new int[4];
}

public sealed record GambitStorySave
{
    public long Revision { get; init; }
    public GambitRun? Run { get; init; }
    public GambitRun? BattleStart { get; init; }
    public string Page { get; init; } = "";
    public int Witness { get; init; } = -1;
    public int Opening { get; init; } = -1;
    public int Dealer { get; init; } = -1;
    public int Ending { get; init; } = -1;
    public GambitStoryCareer Career { get; init; } = new();
}

public static class GambitStory
{
    internal static string[] Route(int step) => step switch
    {
        0 or 2 or 4 or 6 or 9 => ["battle"],
        1 => ["shop", "shrine"],
        5 => ["forge", "rest"],
        8 => ["rest", "elite"],
        3 or 7 or 10 => ["boss"],
        _ => throw new ArgumentOutOfRangeException(nameof(step))
    };

    public static bool ValidCareer(GambitStoryCareer? career) =>
        career is { Starts: >= 0, Opened: >= 0, Recorded: >= 0, Retries: >= 0, ActiveSeconds: >= 0, BestVictories.Length: 4 } &&
        career.Opened <= career.Starts && career.Recorded <= career.Starts - career.Opened &&
        career.BestVictories.All(v => v is >= 0 and <= 11);

    public static bool Valid(GambitStorySave? s) =>
        s is { Revision: >= 0 and < long.MaxValue, Witness: >= -1 and <= 1, Opening: >= -1 and <= 1,
            Dealer: >= -1 and <= 1, Ending: >= -1 and <= 1 } && ValidCareer(s.Career) &&
        (s.Page == "" || s.Page == "complete" || LedgerDialogue.Pages.ContainsKey(s.Page)) &&
        (s.Run is null ? s.Page == "" : ValidRun(s.Run)) &&
        (s.BattleStart is null || s.BattleStart.Phase == "battle" && ValidRun(s.BattleStart));

    private static bool ValidRun(GambitRun r) => r.Story && r.Difficulty == 0 && r.Challenge == -1 &&
        r.GauntletStage == 0 && Gambit.Valid(new GambitProgress { Run = r, Runs = 1 });

    public static GambitStorySave Apply(GambitStorySave s, string action, int value, int hero, int starter,
        int target, uint seed, int seconds)
    {
        if (!Valid(s)) throw new ArgumentException("Invalid story save.");
        GambitStorySave next;
        if (action == "start" && (s.Run is null || s.Page == "complete"))
        {
            var run = Gambit.Start(hero, 0, starter, seed, legacy: true);
            run.Story = true;
            run.Routes = Route(0).ToList();
            next = new() { Run = run, Page = "S00.chairs", Career = s.Career with { Starts = s.Career.Starts + 1 } };
        }
        else if (action == "retry" && s.Run?.Phase == "lost" && s.BattleStart is { } saved)
            next = s with { Run = saved.Copy(), Career = s.Career with { Retries = s.Career.Retries + 1 } };
        else if (action == "skip" && s.Page is "S00.chairs" or "S00.mara" or "S00.who" or "S00.paper" or "S00.brother" or "S00.forget")
            next = s with { Page = "S00.note" };
        else if (s.Run is { } r && LedgerDialogue.Pages.TryGetValue(s.Page, out var page) && action == "line")
        {
            if (value < 0 || value >= page.Options.Length) throw new ArgumentException("Invalid story response.");
            next = s.Page switch
            {
                "S00.choice" => s with { Opening = value },
                "S03.choice" => s with { Dealer = value },
                "S04.choice" => s with { Witness = value },
                _ => s
            };
            next = Follow(next, page.Options[value].Next);
        }
        else if (s.Run is not null && s.Page == "" && action is not ("start" or "abandon" or "route" or "routeNode") &&
                 !action.StartsWith("gauntlet", StringComparison.Ordinal))
            next = Play(s, action, value, target, seconds);
        else throw new ArgumentException("Story action unavailable.");
        next = next with { Revision = checked(s.Revision + 1) };
        if (!Valid(next)) throw new ArgumentException("Invalid story transition.");
        return next;
    }

    private static GambitStorySave Follow(GambitStorySave s, string destination)
    {
        var run = s.Run!;
        switch (destination)
        {
            case "@first": return Play(s with { Page = "" }, "route", 0, -1, 0);
            case "@second": return Play(s with { Page = "" }, "route", 1, -1, 0);
            case "@reward": return s with { Page = "" };
            case "@class": return s with { Page = "S04.class" + run.Hero };
            case "@witness": return s with { Page = s.Witness == 0 ? "S08.read" : "S08.door" };
            case "@morning": return s with { Page = s.Ending == 0 ? "S08.jacket" : "S08.cups" };
            case "@open":
            case "@record":
                bool open = destination == "@open";
                return s with { Ending = open ? 0 : 1, Page = open ? "S07.fade" : "S07.redraw",
                    Career = s.Career with { Opened = s.Career.Opened + (open ? 1 : 0),
                        Recorded = s.Career.Recorded + (open ? 0 : 1) } };
            default: return s with { Page = destination };
        }
    }

    private static GambitStorySave Play(GambitStorySave s, string action, int value, int target, int seconds)
    {
        var before = s.Run!;
        var progress = new GambitProgress { Run = before, Runs = 1 };
        var run = Gambit.Apply(progress, action, value, 0, 0, 0, 0, target).Run!;
        bool entering = before.Phase != "battle" && run.Phase == "battle";
        var best = (int[])s.Career.BestVictories.Clone();
        best[run.Hero] = Math.Max(best[run.Hero], run.Victories);
        var next = s with { Run = run, BattleStart = entering ? run.Copy() :
                run.Phase is "battle" or "lost" ? s.BattleStart : null,
            Career = s.Career with { BestVictories = best, ActiveSeconds = s.Career.ActiveSeconds +
                (before.Phase == "battle" ? Math.Clamp(seconds, 0, 120) : 0) } };
        if (before.Phase == "battle" && run.Phase == "reward" && GambitWorld.Room(run) == "boss")
            return next with { Page = run.Act switch { 1 => "S03.receipt", 2 => "S05.drop", _ => "S07.air" } };
        if (run.Phase == "won") return next with { Page = "S07.choice" };
        if (run.Phase != "route") return next;
        return GambitMap.Step(run) switch
        {
            1 => next with { Page = "S02.choice" },
            3 => next with { Page = "S03.offer" },
            4 => next with { Page = "S04.chapter" },
            5 => next with { Page = "S04.route" },
            7 => next with { Page = "S05.late" },
            8 => next with { Page = "S06.chapter" },
            10 => next with { Page = "S07.people" },
            _ => Follow(next, "@first")
        };
    }
}
