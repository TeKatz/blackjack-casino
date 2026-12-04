using System.Text.Json;

namespace BlackjackCasino.Core.Valley;

public sealed record ValleyProfileSummary(int Slot,string Status,int Day=0,int Minute=0,long Coins=0,string Area="",int Hp=100);

public static class ValleyProfiles
{
    public const int Count=5;
    public static string PathFor(string directory,int slot)
    {
        if(slot<1||slot>Count)throw new ArgumentOutOfRangeException(nameof(slot));
        return Path.Combine(directory,slot==1?"midnight-valley.json":$"midnight-valley-{slot}.json");
    }
    public static ValleyProfileSummary Describe(string path,int slot,JsonSerializerOptions options)
    {
        try
        {
            if(!File.Exists(path))return new(slot,"empty");
            if(new FileInfo(path).Length>1_000_000)return new(slot,"unreadable");
            var s=JsonSerializer.Deserialize<ValleyState>(File.ReadAllText(path),options);
            if(s is null)return new(slot,"unreadable");
            if(!ValleyFarm.Valid(s))
            {
                if(s.Story?.Active is null||!ValleyFarm.Valid(s with {Story=s.Story with {Active=null}}))return new(slot,"unreadable");
            }
            return new(slot,"saved",s.Day,s.Minute,s.Coins,s.Area,s.Hp);
        }
        catch(Exception ex) when(ex is IOException or UnauthorizedAccessException or JsonException or InvalidDataException or InvalidOperationException or ArgumentException or OverflowException)
        {return new(slot,"unreadable");}
    }
}
