namespace BlackjackCasino.Core.Jewels;

public sealed record JewelRank(int Stars,string Name,string NameDe);
public sealed record JewelShopItem(string Id,string Kind,int Color,string Style,int Stars,string Name,string NameDe);
public static class JewelPrestige
{
    public static readonly JewelRank[] Ranks=[
        new(0,"Novice","Novize"),new(10,"Apprentice","Lehrling"),new(25,"Gem Collector","Edelsteinsammler"),
        new(50,"Jewelsmith","Juwelier"),new(75,"Royal Artisan","Hofjuwelier"),new(100,"Master Jeweler","Meisterjuwelier"),
        new(150,"Crown Keeper","Kronenwächter"),new(200,"Grandmaster","Großmeister"),
        new(250,"Royal Sovereign","Souverän"),new(300,"Midnight Legend","Midnight-Legende")
    ];
    // Thresholds are lifetime stars, not a balance. No currency is deducted.
    private static JewelShopItem[] Build(){
        var items=new List<JewelShopItem>();
        for(int color=0;color<6;color++){
            items.Add(new($"gem-{color}-classic","gem",color,"classic",0,"Royal Classic","Royal Classic"));
            items.Add(new($"gem-{color}-silver","gem",color,"silver",10+color*5,"Imperial Silver","Imperiales Silber"));
            items.Add(new($"gem-{color}-obsidian","gem",color,"obsidian",50+color*10,"Obsidian Luxury","Obsidian-Luxus"));
            items.Add(new($"gem-{color}-celestial","gem",color,"celestial",150+color*30,"Celestial Radiance","Himmelsglanz"));
        }
        items.AddRange([
            new("frame-classic","frame",-1,"classic",0,"Royal Gold","Königsgold"),
            new("frame-silver","frame",-1,"silver",25,"Imperial Silver","Imperiales Silber"),
            new("frame-obsidian","frame",-1,"obsidian",100,"Obsidian Atelier","Obsidian-Atelier"),
            new("frame-celestial","frame",-1,"celestial",250,"Celestial Crown","Himmelskrone"),
            new("effect-classic","effect",-1,"classic",0,"Royal Sparks","Königliche Funken"),
            new("effect-aurora","effect",-1,"aurora",40,"Aurora Veil","Polarlicht"),
            new("effect-stardust","effect",-1,"stardust",90,"Stardust","Sternenstaub"),
            new("effect-prism","effect",-1,"prism",200,"Prismatic Fire","Prismenfeuer"),
            new("sound-classic","sound",-1,"classic",0,"Royal Chimes","Königliche Klänge"),
            new("sound-velvet","sound",-1,"velvet",30,"Velvet Harp","Samtharfe"),
            new("sound-crystal","sound",-1,"crystal",80,"Crystal Bells","Kristallglocken"),
            new("sound-celestial","sound",-1,"celestial",160,"Celestial Choir","Himmelschor")
        ]);
        return items.ToArray();
    }
    public static readonly JewelShopItem[] Items=Build();
    public static JewelRank Rank(int stars)=>Ranks.Last(r=>r.Stars<=Math.Max(0,stars));
}
public sealed class JewelCosmetics
{
    public string[] Gems {get;set;}=Enumerable.Repeat("classic",6).ToArray();
    public string Frame {get;set;}="classic";
    public string Effect {get;set;}="classic";
    public string Sound {get;set;}="classic";
    public void Normalize(int stars){
        var old=Gems;Gems=Enumerable.Repeat("classic",6).ToArray();
        for(int i=0;i<6;i++)if(old is not null&&i<old.Length&&Allowed("gem",i,old[i],stars))Gems[i]=old[i];
        if(!Allowed("frame",-1,Frame,stars))Frame="classic";
        if(!Allowed("effect",-1,Effect,stars))Effect="classic";
        if(!Allowed("sound",-1,Sound,stars))Sound="classic";
    }
    private static bool Allowed(string kind,int color,string? style,int stars)=>JewelPrestige.Items.Any(i=>i.Kind==kind&&i.Color==color&&i.Style==style&&i.Stars<=stars);
    public bool Equip(string? id,int stars){
        var item=JewelPrestige.Items.FirstOrDefault(i=>i.Id==id&&i.Stars<=stars);
        if(item is null)return false;
        Normalize(stars);
        if(item.Kind=="gem")Gems[item.Color]=item.Style;
        else if(item.Kind=="frame")Frame=item.Style;
        else if(item.Kind=="effect")Effect=item.Style;
        else if(item.Kind=="sound")Sound=item.Style;
        else return false;
        return true;
    }
}
