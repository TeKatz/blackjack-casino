namespace BlackjackCasino.Core.Valley;

public sealed record ValleyScenery(string Slot,int X,int Y);
public sealed record ValleyPortal(string Id,int X,int Z,string To,double ArrivalX,double ArrivalZ,string En,string De,int Opens=0,int Closes=1440)
{
    public bool IsOpen(int minute)=>minute>=Opens&&minute<Closes;
}
public sealed record ValleyMap(string Id,string En,string De,int Width,int Height,bool Indoor,string[] Tiles,ValleyScenery[] Scenery,ValleyPortal[] Portals)
{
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
        new("farm","Moonbrook Farm","Mondbach-Farm",18,18,false,
            Grid(18,18,(x,z)=>ValleyFarm.Terrain(x,z) switch{"water"=>'w',"path"=>'p',"house" or "fence"=>'b',_=>'g'}),
            [new("house",48,103),Prop("prop-shipping-bin",ValleyFarm.ShippingX,ValleyFarm.ShippingZ),..Enumerable.Range(8,5).Select(x=>new ValleyScenery("fence",x*16,8*16+3))],
            [new("farm-village",17,7,"village",1.5,12.5,"Village","Dorf"),new("farm-woods",8,17,"woods",3.5,2.5,"Moonwood","Mondwald"),new("farm-home",5,6,"home",6.5,10.5,"Farmhouse","Farmhaus")]),
        Town(),
        new("woods","Moonwood Trail","Mondwald",36,28,false,
            Grid(36,28,(x,z)=>{
                if(Within(x,z,22,15,29,21)||Within(x,z,20,17,21,19))return 'w';
                if(z==2||((x==3||x==4)&&z<=12)||((x==31||x==32)&&z<=12)||((z==11||z==12)&&x>=3&&x<=31)||((x==15||x==16)&&z>=12&&z<=25))return 'p';
                return 'g';
            }),
            [Prop("prop-signpost",5,3),Prop("prop-signpost",30,3),Prop("prop-lantern",15,24),Prop("prop-interior-bench",19,15)],
            [new("woods-farm",3,0,"farm",8.5,16.5,"Farm","Farm"),new("woods-village",31,0,"village",16.5,34.5,"Village","Dorf")]),
        new("home","Farmhouse","Farmhaus",14,12,true,
            Grid(14,12,(x,z)=>x==0||x==13||z==0||z==1||(z==11&&x!=6&&x!=7)?'s':'f'),
            [Prop("prop-interior-bed",3,3),Prop("prop-interior-table",8,5),Prop("prop-interior-shelf",11,2),Prop("prop-lantern",2,2),Prop("prop-interior-bench",9,7),Prop("prop-interior-rug",6,7)],
            [new("home-farm",6,11,"farm",5.5,7.5,"Outside","Nach draußen")]),
        new("shop","General Store","Dorfladen",14,12,true,
            Grid(14,12,(x,z)=>x==0||x==13||z==0||z==1||(z==11&&x!=6&&x!=7)?'s':'f'),
            [Prop("prop-interior-counter",6,4),Prop("prop-interior-shelf",3,2),Prop("prop-interior-shelf",10,2),Prop("prop-lantern",2,2),Prop("prop-interior-table",10,7),Prop("prop-interior-rug",6,8)],
            [new("shop-village",6,11,"village",10.5,9.5,"Outside","Nach draußen")])
    });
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
            if(Within(x,z,8,4,11,7)||Within(x,z,19,4,22,7)||homes.Any(b=>Within(x,z,b.X,b.Z-b.H+1,b.X+b.W-1,b.Z)))return 'b';
            if(z is 12 or 13||z is 27 or 28||x is 15 or 16||x is 45 or 46||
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
            Prop("prop-town-hedge",39,20),Prop("prop-town-hedge",44,32),Prop("prop-town-hedge",51,24)
        };
        scenery.AddRange(homes.Select(b=>new ValleyScenery(b.Slot,b.X*16,(b.Z+1)*16)));
        // Static trees supplement (not replace or reset) existing saved harvestable resources.
        foreach(var (x,z) in new (int,int)[]{(3,29),(6,34),(13,23),(18,31),(28,34),(31,4),(30,17),(39,3),(50,3),(48,16),(40,25),(50,32),(38,33)})
            if(Tile(x,z)=='g')scenery.Add(new("tree",x*16+8,z*16+11));
        return new("village","Moonbrook Village","Mondbach",width,height,false,Grid(width,height,Tile),scenery.ToArray(),
            [new("village-farm",0,12,"farm",16.5,7.5,"Farm","Farm"),new("village-woods",16,35,"woods",31.5,2.5,"Moonwood","Mondwald"),new("village-shop",10,8,"shop",6.5,10.5,"General store","Dorfladen",480,1080)]);
    }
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
