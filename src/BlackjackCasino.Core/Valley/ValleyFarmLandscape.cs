namespace BlackjackCasino.Core.Valley;

/// <summary>Expanded farm layout. The original 18x18 terrain is immutable for existing saves.</summary>
public static class ValleyFarmLandscape
{
    public const int Width=32, Height=30;
    public sealed record Decoration(string Slot,int X,int Z,bool Solid=false);
    public static IReadOnlyList<Decoration> Decorations {get;}=Array.AsReadOnly(new Decoration[]{
        new("prop-farm-barrel",19,4,true),new("prop-farm-barrel",20,4,true),
        new("prop-farm-logstack",22,3,true),new("prop-farm-toolrack",23,4,true),
        new("prop-farm-sacks",19,5,true),new("prop-farm-trough",25,5,true),
        new("prop-farm-haybale",27,3,true),new("prop-farm-haybale",29,4,true),
        new("prop-farm-fence-post",25,2,true),new("prop-farm-fence-post",26,2,true),new("prop-farm-fence-post",27,2,true),
        new("prop-farm-fence-post",28,2,true),new("prop-farm-fence-post",29,2,true),new("prop-farm-fence-post",30,2,true),
        new("prop-farm-scarecrow",27,10,true),new("prop-farm-flowerpot",22,6,true),new("prop-farm-flowerpot",24,6,true),
        new("prop-farm-bench",19,19,true),new("prop-farm-stump",3,24,true),new("prop-farm-stump",12,27,true),
        new("prop-farm-bush",1,19,true),new("prop-farm-bush",2,28,true),new("prop-farm-bush",6,28,true),
        new("prop-farm-bush",14,29,true),new("prop-farm-bush",18,28,true),new("prop-farm-bush",30,25,true),
        new("prop-farm-stones",16,23,true),new("prop-farm-stones",29,27,true),
        new("prop-farm-birdhouse",4,21,true),new("prop-farm-birdhouse",30,13,true),
        new("prop-farm-lantern",18,6,true),new("prop-farm-lantern",28,8,true),new("prop-farm-lantern",7,24,true),
        new("prop-farm-grass",2,20),new("prop-farm-grass",5,26),new("prop-farm-grass",12,20),
        new("prop-farm-grass",17,27),new("prop-farm-grass",30,18),new("prop-farm-grass",30,29),
        new("prop-farm-wildflowers",3,19),new("prop-farm-wildflowers",5,23),new("prop-farm-wildflowers",9,26),
        new("prop-farm-wildflowers",14,21),new("prop-farm-wildflowers",18,24),new("prop-farm-wildflowers",30,20),
        new("prop-farm-lilies",25,17),new("prop-farm-lilies",27,19),new("prop-farm-lilies",24,20),
        new("prop-farm-grass",22,16),new("prop-farm-grass",28,21),new("prop-farm-wildflowers",22,21),
        new("tree",1,22,true),new("tree",5,28,true),new("tree",11,24,true),new("tree",15,19,true),
        new("tree",17,29,true),new("tree",23,27,true),new("tree",30,28,true),new("tree",30,1,true)
    });
    private static readonly HashSet<(int,int)> Reserved=Decorations.Where(d=>d.Solid).Select(d=>(d.X,d.Z)).ToHashSet();
    public static string Terrain(int x,int z)
    {
        if(x<18&&z<18)
        {
            if(x>=13&&x<=16&&z>=2&&z<=5)return "water";
            if((x==5&&z>=6&&z<=12)||(z==7&&x>=5&&x<=13)||(x==13&&z>=6&&z<=9))return "path";
            if(x>=3&&x<=6&&z>=2&&z<=6)return "house";
            if(x>=8&&x<13&&z==8)return "fence";
            return "grass";
        }
        // A natural second pond, outside the legacy save footprint.
        double pond=Math.Pow((x-25)/4.3,2)+Math.Pow((z-18)/3.4,2);
        if(pond<1)return "water";
        if(Reserved.Contains((x,z)))return "decoration";
        if((x>=18&&z is 7 or 8)||(x is 8 or 9&&z>=18)||
           (x==20&&z>=8&&z<=24)||(z==24&&x>=8&&x<=27)||
           (z==12&&x>=20&&x<=30)||(x==21&&z>=3&&z<=7))return "path";
        if(pond<1.6)return "sand";
        if(z>=18&&(x<=6||x>=28||z>=27))return "meadow";
        if(x>=18&&z>=2&&z<=6)return "cobble";
        return "grass";
    }
}
