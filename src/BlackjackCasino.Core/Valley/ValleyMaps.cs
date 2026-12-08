namespace BlackjackCasino.Core.Valley;

public sealed record ValleyScenery(string Slot,int X,int Y);
public sealed record ValleyPortal(string Id,int X,int Z,string To,double ArrivalX,double ArrivalZ,string En,string De,int Opens=0,int Closes=1440)
{
    public bool IsOpen(int minute)=>minute>=Opens&&minute<Closes;
}
public sealed record ValleyLandmark(string Id,int X,int Z,string En,string De);
public sealed record ValleyMap(string Id,string En,string De,int Width,int Height,bool Indoor,string[] Tiles,ValleyScenery[] Scenery,ValleyPortal[] Portals)
{
    public ValleyLandmark[] Landmarks {get;init;}=[];
    public bool Contains(int x,int z)=>x>=0&&z>=0&&x<Width&&z<Height;
    public char Tile(int x,int z)=>Contains(x,z)?Tiles[z][x]:'b';
}
public static class ValleyMaps
{
    private static string[] Grid(int w,int h,Func<int,int,char> tile)=>Enumerable.Range(0,h).Select(z=>new string(Enumerable.Range(0,w).Select(x=>tile(x,z)).ToArray())).ToArray();
    private static ValleyScenery Prop(string slot,int x,int z)=>new(slot,x*16+8,(z+1)*16);
    private static ValleyScenery Building(string slot,int x,int z)=>new(slot,x*16,z*16+7);
    private static bool Within(int x,int z,int l,int t,int r,int b)=>x>=l&&x<=r&&z>=t&&z<=b;
    public static IReadOnlyList<ValleyMap> All {get;}=Array.AsReadOnly(new ValleyMap[]{
        Farm(),
        Town(),
        new("woods","Moonwood Trail","Mondwald",36,28,false,
            Grid(36,28,(x,z)=>{
                if(Within(x,z,22,15,29,21)||Within(x,z,20,17,21,19))return 'w';
                if(z==2||((x==3||x==4)&&z<=12)||((x==31||x==32)&&z<=12)||((z==11||z==12)&&x>=3&&x<=31)||((x==15||x==16)&&z>=12))return 'p';
                return 'g';
            }),
            [Prop("prop-signpost",5,3),Prop("prop-signpost",30,3),Prop("prop-lantern",15,24),Prop("prop-interior-bench",19,15),Prop("prop-poi-shrine",12,23),Prop("prop-poi-mushrooms",17,24),Prop("prop-poi-reeds",22,14),Prop("prop-poi-reeds",29,22)],
            [new("woods-farm",3,0,"farm",8.5,28.5,"Farm","Farm"),new("woods-village",31,0,"village",16.5,34.5,"Village","Dorf"),new("woods-highlands",16,27,"highlands",4.5,1.5,"Fernridge","Farnhöhe")]) {Landmarks=[new("wood-shrine",12,23,"Woodland shrine","Waldschrein"),new("wood-pool",25,14,"Quiet pool","Stiller Waldteich")]},
        new("home","Farmhouse","Farmhaus",14,12,true,
            Grid(14,12,(x,z)=>x==0||x==13||z==0||z==1||(z==11&&x!=6&&x!=7)?'s':'f'),
            [Prop("prop-interior-bed",3,3),Prop("prop-interior-table",8,5),Prop("prop-interior-shelf",11,2),Prop("prop-lantern",2,2),Prop("prop-interior-bench",9,7),Prop("prop-interior-rug",6,7)],
            [new("home-farm",6,11,"farm",5.5,7.5,"Outside","Nach draußen")]),
        new("shop","General Store","Dorfladen",14,12,true,
            Grid(14,12,(x,z)=>x==0||x==13||z==0||z==1||(z==11&&x!=6&&x!=7)?'s':'f'),
            [Prop("prop-interior-counter",6,4),Prop("prop-interior-shelf",3,2),Prop("prop-interior-shelf",10,2),Prop("prop-lantern",2,2),Prop("prop-interior-table",10,7),Prop("prop-interior-rug",6,8)],
            [new("shop-village",6,11,"village",10.5,9.5,"Outside","Nach draußen")]),
        Lakeside(), Orchard(), Highlands(), Inn(), Workshop()
    });
    private static ValleyMap Farm()
    {
        const int w=ValleyFarmLandscape.Width,h=ValleyFarmLandscape.Height;
        var scenery=new List<ValleyScenery>{new("house",48,103),Prop("prop-shipping-bin",ValleyFarm.ShippingX,ValleyFarm.ShippingZ)};
        scenery.AddRange(Enumerable.Range(8,5).Select(x=>new ValleyScenery("fence",x*16,8*16+3)));
        scenery.AddRange(new[]{Prop("prop-farm-wildflowers",3,6),Prop("prop-farm-wildflowers",6,6),Prop("prop-farm-grass",4,6)});
        scenery.AddRange(ValleyFarmLandscape.Decorations.Select(d=>d.Slot=="tree"?new ValleyScenery(d.Slot,d.X*16+8,d.Z*16+11):Prop(d.Slot,d.X,d.Z)));
        return new("farm","Moonbrook Farm","Mondbach-Farm",w,h,false,
            Grid(w,h,(x,z)=>ValleyFarm.Terrain(x,z) switch{"water"=>'w',"path"=>'p',"house" or "fence" or "decoration"=>'b',"sand"=>'a',"meadow"=>'m',"cobble"=>'c',_=>'g'}),
            scenery.ToArray(),
            [new("farm-village",w-1,7,"village",1.5,12.5,"Village","Dorf"),new("farm-woods",8,h-1,"woods",3.5,2.5,"Moonwood","Mondwald"),new("farm-home",5,6,"home",6.5,10.5,"Farmhouse","Farmhaus")])
            {Landmarks=[new("farm-yard",21,5,"Work yard","Werkhof"),new("farm-fields",26,11,"East fields","Ostfelder"),new("farm-pond",23,16,"Willow pond","Weidenteich"),new("farm-meadow",4,25,"Wildflower meadow","Wildblumenwiese")]};
    }
    // The original west-side coordinates remain valid, including shop, existing resources and farm entrance.
    private static ValleyMap Town()
    {
        const int width=52,height=36;
        var homes=new (string Slot,int X,int Z,int W,int H)[]{
            ("prop-building-rose",23,18,4,4),
            ("prop-building-timber",3,23,4,5),
            ("prop-building-slate",10,33,3,4),
            ("prop-building-manor",21,33,6,5),
            ("prop-building-workshop",40,8,5,4),
            ("prop-building-stone",48,8,3,3),
            ("prop-building-inn",40,21,5,5),
            ("prop-building-riverhouse",47,23,5,4),
            ("prop-building-garden",40,34,4,4)
        };
        // Four-tile wide river, stepping gently between the two straight bridge crossings.
        int RiverLeft(int z)=>z<5?33:z<10?34:z<16?35:z<21?34:z<25?33:z<31?32:33;
        char Tile(int x,int z)
        {
            int bank=RiverLeft(z);
            if(x>=bank&&x<bank+4)return z is 12 or 13?'h':z is 27 or 28?'k':'w';
            if(Within(x,z,13,10,18,15)||Within(x,z,18,26,20,29))return 'c';
            if(Within(x,z,8,4,11,7)||Within(x,z,19,4,22,7)||homes.Any(b=>Within(x,z,b.X,b.Z-b.H+1,b.X+b.W-1,b.Z)))return 'b';
            if(z is 12 or 13||z is 27 or 28||x is 15 or 16||x is 45 or 46||
               (x>=42&&x<=44&&z>=22&&z<=27)||(x==42&&z>=9&&z<=12)||
               Within(x,z,12,10,19,15)||Within(x,z,17,25,20,29)||
               (x==10&&z>=8&&z<=12)||(x==21&&z>=8&&z<=12)||
               (x==25&&z>=13&&z<=14)||(x==25&&z>=19&&z<=27)||
               (x==5&&z>=24&&z<=27)||(x==11&&z>=28&&z<=29)||
               (x==24&&z==34)||(z==34&&x>=16&&x<=24)||
               (z==9&&x>=42&&x<=49)||(x==42&&z>=9&&z<=12)||
               (z==22&&x>=42&&x<=45)||(x==49&&z>=24&&z<=27)||
               (z==35&&x>=42&&x<=45))return 'p';
            return 'g';
        }
        var scenery=new List<ValleyScenery>{
            Building("prop-building-shop",8,8),Building("prop-building-cottage",19,8),
            Prop("prop-lantern",7,11),Prop("prop-lantern",20,11),Prop("prop-lantern",14,16),
            Prop("prop-signpost",2,11),Prop("prop-interior-bench",18,14),
            Prop("prop-lantern",34,11),Prop("prop-lantern",39,14),Prop("prop-lantern",31,26),Prop("prop-lantern",37,29),
            Prop("prop-lantern",46,15),Prop("prop-lantern",46,30),Prop("prop-signpost",14,34),
            Prop("prop-interior-bench",30,10),Prop("prop-interior-bench",40,15),Prop("prop-interior-bench",29,29),
            Prop("prop-town-flowers",7,8),Prop("prop-town-flowers",12,8),Prop("prop-town-flowers",20,9),Prop("prop-town-flowers",27,19),
            Prop("prop-town-flowers",4,24),Prop("prop-town-flowers",9,34),Prop("prop-town-flowers",41,9),Prop("prop-town-flowers",50,9),
            Prop("prop-town-flowers",40,22),Prop("prop-town-flowers",48,24),Prop("prop-town-flowers",41,35),
            Prop("prop-town-hedge",2,23),Prop("prop-town-hedge",7,23),Prop("prop-town-hedge",20,31),Prop("prop-town-hedge",27,31),
            Prop("prop-poi-fountain",16,11),Prop("prop-poi-board",13,10),Prop("prop-poi-planter",18,10),Prop("prop-poi-planter",13,15),Prop("prop-poi-planter",18,15),Prop("prop-poi-picnic",19,27),Prop("prop-poi-reeds",30,22),Prop("prop-poi-reeds",38,24),Prop("prop-poi-crates",39,9),Prop("prop-poi-anvil",41,9),Prop("prop-town-hedge",39,20),Prop("prop-town-hedge",44,32),Prop("prop-town-hedge",51,24)
        };
        scenery.AddRange(homes.Select(b=>new ValleyScenery(b.Slot,b.X*16,(b.Z+1)*16)));
        // Static trees supplement (not replace or reset) existing saved harvestable resources.
        foreach(var (x,z) in new (int,int)[]{(3,29),(6,34),(13,23),(18,31),(28,34),(31,4),(30,17),(39,3),(50,3),(48,16),(40,25),(50,32),(38,33)})
            if(Tile(x,z)=='g')scenery.Add(new("tree",x*16+8,z*16+11));
        return new("village","Moonbrook Village","Mondbach",width,height,false,Grid(width,height,Tile),scenery.ToArray(),
            [new("village-farm",0,12,"farm",30.5,7.5,"Farm","Farm"),new("village-woods",16,35,"woods",31.5,2.5,"Moonwood","Mondwald"),new("village-shop",10,8,"shop",6.5,10.5,"General store","Dorfladen",480,1080),new("village-lake",51,27,"lakeside",1.5,12.5,"Silvermere","Silbersee"),new("village-orchard",16,0,"orchard",15.5,26.5,"Applecross","Apfelhain"),new("village-inn",42,22,"inn",8.5,12.5,"Lantern Inn","Zum Laternenwirt"),new("village-workshop",42,9,"workshop",7.5,10.5,"Workshop","Werkstatt")]) {Landmarks=[new("town-square",16,11,"Moonbrook square","Mondbach-Dorfplatz"),new("notice-board",13,10,"Notice board","Anschlagbrett"),new("town-green",19,27,"Village green","Dorfwiese"),new("inn-front",42,22,"Lantern Inn","Zum Laternenwirt"),new("workshop-front",42,9,"Workshop","Werkstatt")]};
    }
    // New zones use fixed, editable scenery rather than modifying saved resource lists.
    private static ValleyMap Lakeside()
    {
        const int w=40,h=30;
        char Tile(int x,int z)
        {
            double q=Math.Pow((x-26)/11.5,2)+Math.Pow((z-13)/9.5,2);
            if(z==13&&x>=14&&x<=17)return 'h';
            if(q<1.0)return 'w';
            if((z==12||z==13)&&x<=13||(x==11||x==12)&&z>=12||z==25&&x<=22||(x==21||x==22)&&z>=24)return 'p';
            if(q<1.36)return 'a';
            return 'g';
        }
        var art=new List<ValleyScenery>{
            Prop("prop-poi-dock",17,13),
            Prop("prop-poi-boat",18,15),Prop("prop-poi-picnic",9,18),Prop("prop-poi-camp",9,21),
            Prop("prop-poi-reeds",16,8),Prop("prop-poi-reeds",32,5),Prop("prop-poi-reeds",35,19),Prop("prop-poi-reeds",23,23),
            Prop("prop-signpost",2,11),Prop("prop-signpost",20,27),Prop("prop-interior-bench",13,10),
            Prop("prop-poi-rocks",36,24),Prop("prop-poi-rocks",8,5),Prop("prop-poi-crates",13,15)};
        foreach(var (x,z) in new (int,int)[]{(3,5),(6,3),(10,6),(4,18),(6,26),(15,26),(27,27),(35,27),(38,8),(36,3),(20,2)})
            art.Add(new("tree",x*16+8,z*16+11));
        return new("lakeside","Silvermere Lake","Silbersee",w,h,false,Grid(w,h,Tile),art.ToArray(),
            [new("lake-village",0,12,"village",50.5,27.5,"Village","Dorf"),new("lake-highlands",22,29,"highlands",38.5,17.5,"Fernridge","Farnhöhe")])
            {Landmarks=[new("lake-dock",16,13,"Fishing pier","Angelsteg"),new("lake-camp",9,21,"Lakeside camp","Lagerplatz am See"),new("lake-picnic",9,18,"Picnic meadow","Picknickwiese")]};
    }
    private static ValleyMap Orchard()
    {
        const int w=32,h=28;
        char Tile(int x,int z)
        {
            if(Within(x,z,4,3,7,6))return 'b';
            if(x is 15 or 16||z is 8 or 9||z is 20 or 21||(x==6&&z>=7&&z<=9))return 'p';
            if(Within(x,z,20,4,28,17)||Within(x,z,3,12,11,18))return 'm';
            return 'g';
        }
        var art=new List<ValleyScenery>{
            new ValleyScenery("prop-building-garden",4*16,7*16),Prop("prop-poi-crates",8,7),Prop("prop-poi-well",13,6),
            Prop("prop-poi-beehive",24,23),Prop("prop-poi-beehive",27,23),Prop("prop-poi-planter",14,21),
            Prop("prop-poi-planter",17,21),Prop("prop-poi-picnic",9,23),Prop("prop-signpost",14,26),
            Prop("prop-poi-board",17,8),Prop("prop-poi-flowerbed",22,19),Prop("prop-poi-flowerbed",26,19)};
        for(int z=5;z<=17;z+=4)for(int x=21;x<=27;x+=3)art.Add(Prop("prop-poi-appletree",x,z));
        for(int z=13;z<=17;z+=4)for(int x=4;x<=10;x+=3)art.Add(Prop("prop-poi-appletree",x,z));
        foreach(var (x,z) in new (int,int)[]{(2,2),(11,3),(29,3),(2,23),(30,25),(19,25)})art.Add(new("tree",x*16+8,z*16+11));
        return new("orchard","Applecross Orchard","Apfelhain",w,h,false,Grid(w,h,Tile),art.ToArray(),
            [new("orchard-village",15,27,"village",16.5,1.5,"Village","Dorf")])
            {Landmarks=[new("orchard-house",6,7,"Gardener's cottage","Gärtnerhaus"),new("orchard-well",13,6,"Old well","Alter Brunnen"),new("orchard-apiary",25,23,"Apiary","Bienenstand"),new("orchard-grove",24,11,"Fruit grove","Obstgarten")]};
    }
    private static ValleyMap Highlands()
    {
        const int w=40,h=30;
        char Tile(int x,int z)
        {
            if((x==3||x==4)&&z<=18||z is 17 or 18||(x==20||x==21)&&z>=8&&z<=18||z==8&&x>=20&&x<=34)return 'p';
            if(Within(x,z,25,4,35,10))return 'c';
            if(Within(x,z,7,22,17,28)||Within(x,z,28,23,37,29))return 'm';
            return 'g';
        }
        var art=new List<ValleyScenery>{
            Prop("prop-poi-shrine",30,6),Prop("prop-poi-standingstone",27,6),Prop("prop-poi-standingstone",33,6),
            Prop("prop-interior-bench",29,10),Prop("prop-interior-bench",32,10),Prop("prop-poi-camp",12,24),
            Prop("prop-poi-picnic",14,26),Prop("prop-poi-rocks",8,13),Prop("prop-poi-rocks",24,22),
            Prop("prop-poi-rocks",34,25),Prop("prop-poi-mushrooms",18,14),Prop("prop-poi-mushrooms",10,21),
            Prop("prop-poi-flowerbed",25,11),Prop("prop-poi-flowerbed",35,11),Prop("prop-signpost",5,2),Prop("prop-signpost",37,16)};
        foreach(var (x,z) in new (int,int)[]{(1,6),(8,4),(12,7),(15,2),(19,4),(23,3),(37,3),(10,15),(2,24),(20,26),(37,26),(35,13)})
            art.Add(new("tree",x*16+8,z*16+11));
        return new("highlands","Fernridge Heights","Farnhöhe",w,h,false,Grid(w,h,Tile),art.ToArray(),
            [new("highlands-woods",4,0,"woods",16.5,26.5,"Moonwood","Mondwald"),new("highlands-lake",39,17,"lakeside",22.5,28.5,"Silvermere","Silbersee")])
            {Landmarks=[new("ridge-shrine",30,6,"Old stones","Alte Steine"),new("ridge-view",30,10,"Fernridge lookout","Aussichtspunkt Farnhöhe"),new("ridge-camp",12,24,"Ridge camp","Höhenlager")]};
    }
    private static string[] Room(int w,int h,int door)=>Grid(w,h,(x,z)=>x==0||x==w-1||z<=1||(z==h-1&&x!=door&&x!=door+1)?'s':'f');
    private static ValleyMap Inn()=>new("inn","Lantern Inn","Zum Laternenwirt",18,14,true,Room(18,14,8),
        [Prop("prop-poi-hearth",3,3),Prop("prop-interior-counter",8,3),Prop("prop-interior-counter",9,3),Prop("prop-interior-shelf",11,2),Prop("prop-interior-shelf",12,2),
         Prop("prop-interior-table",4,6),Prop("prop-interior-bench",4,8),Prop("prop-interior-table",12,6),Prop("prop-interior-bench",12,8),Prop("prop-interior-table",4,10),Prop("prop-interior-table",14,10),
         Prop("prop-interior-rug",8,9),Prop("prop-lantern",2,4),Prop("prop-lantern",15,4),Prop("prop-poi-planter",15,11)],
        [new("inn-village",8,13,"village",42.5,23.5,"Outside","Nach draußen")])
        {Landmarks=[new("inn-hearth",3,3,"Hearth","Kamin"),new("inn-counter",8,3,"Inn counter","Tresen")]};
    private static ValleyMap Workshop()=>new("workshop","Timber & Iron","Holz und Eisen",16,12,true,Room(16,12,7),
        [Prop("prop-poi-anvil",4,4),Prop("prop-poi-hearth",2,3),Prop("prop-poi-workbench",10,3),Prop("prop-poi-crates",12,3),Prop("prop-interior-shelf",13,2),
         Prop("prop-poi-workbench",11,7),Prop("prop-poi-crates",3,8),Prop("prop-lantern",2,5),Prop("prop-lantern",13,8),Prop("prop-interior-rug",7,8)],
        [new("workshop-village",7,11,"village",42.5,10.5,"Outside","Nach draußen")])
        {Landmarks=[new("workshop-forge",4,4,"Forge","Schmiede"),new("workshop-bench",10,3,"Carpenter's bench","Schreinerbank")]};

    public static ValleyMap? Find(string? id)=>All.FirstOrDefault(m=>m.Id==id);
    public static IEnumerable<ValleyObject> ExpansionResources()
    {
        foreach(var (x,z) in new (int,int)[]{(3,4),(5,7),(2,19),(8,20),(12,4),(29,13),(28,21),(18,20),(30,3)})
            yield return new ValleyObject(x,z,"tree",3){Area="village"};
        foreach(var (x,z,k) in new (int,int,string)[]{(6,15,"apple"),(11,18,"branch"),(27,10,"apple")})
            yield return new ValleyObject(x,z,k,1){Area="village"};
        var map=Find("woods")!;
        for(int z=4;z<27;z+=4)for(int x=2;x<35;x+=4)
        {
            if(map.Tile(x,z)!='g'||map.Scenery.Any(s=>s.X/16==x&&s.Y/16-1==z))continue;
            string kind=(x+z)%3==0?"rock":(x+z)%5==0?"apple":"tree";
            yield return new ValleyObject(x,z,kind,kind=="tree"?3:kind=="rock"?2:1){Area="woods"};
        }
        foreach(var (x,z,k) in new (int,int,string)[]{(6,6,"branch"),(13,9,"apple"),(19,23,"branch"),(32,21,"apple"),(10,25,"rock")})
            yield return new ValleyObject(x,z,k,k=="rock"?2:1){Area="woods"};
    }
}
