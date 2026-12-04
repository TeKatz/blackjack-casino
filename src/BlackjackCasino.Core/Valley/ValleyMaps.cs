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
        new("village","Moonbrook Village","Mondbach",32,24,false,
            Grid(32,24,(x,z)=>{
                if(Within(x,z,24,3,28,8))return 'w';
                if(Within(x,z,8,4,11,7)||Within(x,z,19,4,22,7)||Within(x,z,23,15,26,18))return 'b';
                if(z==12||z==13||x==15||x==16||((x==10||x==21)&&z>=8&&z<=12)||(x==25&&z>=12&&z<=15)||Within(x,z,12,10,19,15))return 'p';
                return 'g';
            }),
            [Building("prop-building-shop",8,8),Building("prop-building-cottage",19,8),Building("prop-building-cottage",23,19),Prop("prop-lantern",7,11),Prop("prop-lantern",20,11),Prop("prop-lantern",14,16),Prop("prop-signpost",2,11),Prop("prop-interior-bench",18,14)],
            [new("village-farm",0,12,"farm",16.5,7.5,"Farm","Farm"),new("village-woods",16,23,"woods",31.5,2.5,"Moonwood","Mondwald"),new("village-shop",10,8,"shop",6.5,10.5,"General store","Dorfladen",480,1080)]),
        new("woods","Moonwood Trail","Mondwald",36,28,false,
            Grid(36,28,(x,z)=>{
                if(Within(x,z,22,15,29,21)||Within(x,z,20,17,21,19))return 'w';
                if(z==2||((x==3||x==4)&&z<=12)||((x==31||x==32)&&z<=12)||((z==11||z==12)&&x>=3&&x<=31)||((x==15||x==16)&&z>=12&&z<=25))return 'p';
                return 'g';
            }),
            [Prop("prop-signpost",5,3),Prop("prop-signpost",30,3),Prop("prop-lantern",15,24),Prop("prop-interior-bench",19,15)],
            [new("woods-farm",3,0,"farm",8.5,16.5,"Farm","Farm"),new("woods-village",31,0,"village",16.5,22.5,"Village","Dorf")]),
        new("home","Farmhouse","Farmhaus",14,12,true,
            Grid(14,12,(x,z)=>x==0||x==13||z==0||z==1||(z==11&&x!=6&&x!=7)?'s':'f'),
            [Prop("prop-interior-bed",3,3),Prop("prop-interior-table",8,5),Prop("prop-interior-shelf",11,2),Prop("prop-lantern",2,2),Prop("prop-interior-bench",9,7),Prop("prop-interior-rug",6,7)],
            [new("home-farm",6,11,"farm",5.5,7.5,"Outside","Nach draußen")]),
        new("shop","General Store","Dorfladen",14,12,true,
            Grid(14,12,(x,z)=>x==0||x==13||z==0||z==1||(z==11&&x!=6&&x!=7)?'s':'f'),
            [Prop("prop-interior-counter",6,4),Prop("prop-interior-shelf",3,2),Prop("prop-interior-shelf",10,2),Prop("prop-lantern",2,2),Prop("prop-interior-table",10,7),Prop("prop-interior-rug",6,8)],
            [new("shop-village",6,11,"village",10.5,9.5,"Outside","Nach draußen")])
    });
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
