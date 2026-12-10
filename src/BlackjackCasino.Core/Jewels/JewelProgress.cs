namespace BlackjackCasino.Core.Jewels;

/// <summary>Lifetime facts derived exclusively from committed normal-mode best results.
/// Cozy wins, unlocked levels and repeated clears cannot manufacture stars or points.</summary>
public static class JewelProgress
{
    private static int At(JewelCareer career, int level)
    {
        int i = level - 1;
        return i >= 0 && i < JewelCampaign.Count && career.Stars is { } stars && i < stars.Length
            ? Math.Clamp(stars[i], 0, 3) : 0;
    }
    private static int ScoreAt(JewelCareer career, int level) =>
        At(career, level) > 0 && career.BestScores is { } scores && level <= scores.Length
            ? Math.Max(0, scores[level - 1]) : 0;

    public static int Stars(JewelCareer career) => JewelCampaign.Levels.Sum(l => At(career, l.Number));
    public static int Cleared(JewelCareer career) => JewelCampaign.Levels.Count(l => At(career, l.Number) > 0);
    public static int Perfect(JewelCareer career) => JewelCampaign.Levels.Count(l => At(career, l.Number) == 3);
    public static int Chapter(JewelCareer career, int chapter) =>
        JewelCampaign.Levels.Count(l => l.Chapter == chapter && At(career, l.Number) > 0);
    public static int Rooms(JewelCareer career) => JewelCampaign.Levels.GroupBy(l => l.Room)
        .Count(room => room.All(l => At(career, l.Number) > 0));
    public static int BestScore(JewelCareer career) => JewelCampaign.Levels.Max(l => ScoreAt(career, l.Number));
    public static long TotalBestScore(JewelCareer career) => JewelCampaign.Levels.Sum(l => (long)ScoreAt(career, l.Number));
}
