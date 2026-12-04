namespace BlackjackCasino.Core.Valley;

public sealed record ValleyItem(string Id, string En, string De, int MaxStack, int Energy = 0, int BuyPrice = 0, int SellPrice = 0, int GrowthDays = 0);
public sealed record ValleyStack(string Id, int Count) { public int Slot { get; init; } = -1; }
public sealed record ValleyPlot(int X, int Z, string? Kind, int Stage, bool Wet, int Growth = 0);
public sealed record ValleyObject(int X, int Z, string Kind, int Health, int ReturnDay = 0) { public string Area { get; init; } = "farm"; }
public sealed record ValleyChest(int X, int Z, List<ValleyStack> Items);
public sealed record ValleyState
{
    public int SchemaVersion { get; init; } = 1;
    public int WorldVersion { get; init; }
    public int EconomyVersion { get; init; }
    public ValleyStoryState Story { get; init; } = new();
    public long Coins { get; set; } = 250;
    public long LifetimeSales { get; set; }
    public long LastShipment { get; set; }
    public int LastShipmentDay { get; set; }
    public List<ValleyStack> Shipping { get; set; } = [];
    public long PendingShipment => ValleyFarm.ShippingValue(Shipping);
    public string Area { get; set; } = "farm";
    public long Revision { get; set; }
    public int Day { get; set; } = 1;
    public int Minute { get; set; } = 480;
    public int Energy { get; set; } = 100;
    public int Hp { get; set; } = 100;
    public int Capacity { get; set; } = 12;
    public double X { get; set; } = 6.5;
    public double Z { get; set; } = 8.5;
    public double Direction { get; set; } = Math.PI / 2;
    public int Harvest { get; set; }
    public List<ValleyStack> Inventory { get; set; } = [];
    public List<ValleyPlot> Plots { get; set; } = [];
    public List<ValleyObject> Objects { get; set; } = [];
    public List<ValleyChest> Chests { get; set; } = [];
    public bool Rain => Day % 5 == 0;
    public ValleyState Copy() => this with
    {
        Story = Story.Copy(), Shipping = [..Shipping], Inventory = [..Inventory], Plots = [..Plots], Objects = [..Objects],
        Chests = Chests.Select(c => c with { Items = [..c.Items] }).ToList(),
    };
}
public sealed record ValleyIntent(string Action, int X = 0, int Z = 0, string Item = "", int Count = 1,
    double PlayerX = 6.5, double PlayerZ = 8.5, double Direction = Math.PI / 2, int SourceSlot = -1, string DialogueScene = "", string DialogueNode = "");
public sealed record ValleyResult(bool Success, string Code, ValleyState State);

/// <summary>Independent cozy farm rules. No casino balance, payouts or global rewards.</summary>
public static class ValleyFarm
{
    public const int Size = 18;
    public const int MaxEnergy = 100;
    public const int MaxHp = 100;
    public const int ChestCapacity = 24;
    public const long MaxCoins = 1_000_000_000_000L;
    public const int ShippingCapacity = 24;
    public const int ShippingX=5, ShippingZ=10, CounterX=6, CounterZ=4;
    public static bool StoreOpen(int minute)=>minute>=480&&minute<1080;
    public static readonly string[] CropKinds = ["carrot", "tomato", "pumpkin", "sunflower", "cabbage"];
    private static readonly int[] GrowthDays = [4, 6, 8, 5, 7];
    private static readonly string[] CropEn = ["Carrot", "Tomato", "Pumpkin", "Sunflower", "Cabbage"];
    private static readonly string[] CropDe = ["Karotte", "Tomate", "Kürbis", "Sonnenblume", "Kohl"];
    public static IReadOnlyList<ValleyItem> Catalog { get; } = BuildCatalog();
    private static IReadOnlyList<ValleyItem> BuildCatalog()
    {
        List<ValleyItem> items = [
            new("hand","Hands","Hände",1), new("hoe","Hoe","Hacke",1), new("water","Watering can","Gießkanne",1),
            new("axe","Axe","Axt",1), new("pick","Pickaxe","Spitzhacke",1),
            new("apple","Apple","Apfel",999,15,20,8), new("wood","Wood","Holz",999,0,8,2),
            new("stone","Stone","Stein",999,0,10,3), new("chest","Chest","Truhe",999,0,80,0)];
        int[] seedPrices=[12,24,40,18,30], cropPrices=[22,48,90,35,65];
        for(int i=0;i<CropKinds.Length;i++)
        {
            items.Add(new("seed-"+CropKinds[i],CropEn[i]+" seeds",CropDe[i]+"samen",999,0,seedPrices[i],0,GrowthDays[i]));
            items.Add(new(CropKinds[i],CropEn[i],CropDe[i],999,10+i*3,0,cropPrices[i],GrowthDays[i]));
        }
        return items.AsReadOnly();
    }
    private static ValleyItem? Item(string id) => Catalog.FirstOrDefault(i=>i.Id==id);
    private static bool Tile(int x,int z)=>x>=0&&z>=0&&x<Size&&z<Size;
    public static string Terrain(int x,int z)
    {
        if(x>=13&&x<=16&&z>=2&&z<=5)return "water";
        if((x==5&&z>=6&&z<=12)||(z==7&&x>=5&&x<=13)||(x==13&&z>=6&&z<=9))return "path";
        if(x>=3&&x<=6&&z>=2&&z<=6)return "house";
        if(x>=8&&x<13&&z==8)return "fence";
        return "grass";
    }
    public static ValleyState New()
    {
        var s=new ValleyState { Inventory=[new("hand",1),new("hoe",1),new("water",1),new("axe",1),new("pick",1),
            new("seed-carrot",12),new("seed-tomato",6),new("apple",3),new("chest",1)] };
        foreach(var (x,z) in new (int,int)[]{(1,2),(1,6),(1,10),(2,15),(4,16),(7,16),(10,16),(15,15),(16,12),(16,8),(12,1),(9,1),(7,1),(16,1)})
            s.Objects.Add(new(x,z,"tree",3));
        foreach(var (x,z) in new (int,int)[]{(2,8),(4,11),(14,9),(15,13),(11,14),(10,3)})
            s.Objects.Add(new(x,z,"rock",2));
        foreach(var (x,z,k) in new (int,int,string)[]{(2,4,"apple"),(3,10,"branch"),(7,13,"apple"),(14,15,"branch"),(11,5,"apple")})
            s.Objects.Add(new(x,z,k,1));
        // A small starter bed demonstrates growth; all other grass is available for tilling.
        for(int i=0;i<5;i++)s.Plots.Add(new(8+i,9,null,0,false));
        return UpgradeInventorySlots(UpgradeEconomy(UpgradeWorld(s)));
    }
    public static ValleyState UpgradeWorld(ValleyState s)
    {
        if(s.WorldVersion==1)return s;
        if(s.WorldVersion!=0||!Valid(s))throw new InvalidDataException("Invalid legacy farm state.");
        var next=s.Copy() with {WorldVersion=1};
        next.Objects.AddRange(ValleyMaps.ExpansionResources());
        return next;
    }
    public static ValleyState UpgradeEconomy(ValleyState s)
    {
        if(s.EconomyVersion==1)return s;
        if(s.EconomyVersion!=0||!Valid(s))throw new InvalidDataException("Invalid legacy economy state.");
        return s.Copy() with {EconomyVersion=1,Coins=250};
    }
    // Legacy compact stacks are assigned their original order once. Existing explicit slots are never shifted.
    public static ValleyState UpgradeInventorySlots(ValleyState s)
    {
        if(s.Inventory.All(i=>i.Slot>=0))return s;
        if(!Valid(s))throw new InvalidDataException("Invalid inventory layout.");
        var copy=s.Copy();AssignSlots(copy);return copy;
    }
    private static void AssignSlots(ValleyState s)
    {
        var used=s.Inventory.Where(i=>i.Slot>=0).Select(i=>i.Slot).ToHashSet();
        for(int i=0;i<s.Inventory.Count;i++)
        {
            if(s.Inventory[i].Slot>=0)continue;
            int slot=Enumerable.Range(0,s.Capacity).First(n=>!used.Contains(n));
            used.Add(slot);s.Inventory[i]=s.Inventory[i] with {Slot=slot};
        }
        s.Inventory=s.Inventory.OrderBy(i=>i.Slot).ToList();
    }
    public static long ShippingValue(List<ValleyStack>? items)=>items?.Sum(i=>i is null?0L:(long)(Item(i.Id)?.SellPrice??0)*i.Count)??0;
    private static void Earn(ValleyState s,long value)
    {
        s.Coins+=value;s.LifetimeSales=Math.Min(MaxCoins,s.LifetimeSales+value);
    }
    private static int Amount(List<ValleyStack> list,string id)=>list.Where(i=>i.Id==id).Sum(i=>i.Count);
    private static bool Add(List<ValleyStack> list,int capacity,string id,int count)
    {
        var item=Item(id);
        if(item is null||count<=0)return false;
        int free=list.Where(s=>s.Id==id).Sum(s=>item.MaxStack-s.Count)+(capacity-list.Count)*item.MaxStack;
        if(free<count)return false;
        for(int i=0;i<list.Count&&count>0;i++)
        {
            var s=list[i];if(s.Id!=id)continue;
            int n=Math.Min(count,item.MaxStack-s.Count);list[i]=s with {Count=s.Count+n};count-=n;
        }
        while(count>0){int n=Math.Min(count,item.MaxStack);list.Add(new(id,n));count-=n;}
        return true;
    }
    private static bool Take(List<ValleyStack> list,string id,int count,int slot=-1)
    {
        if(slot>=0)
        {
            int index=list.FindIndex(i=>i.Slot==slot&&i.Id==id);
            if(index<0||count<=0||list[index].Count<count)return false;
            var stack=list[index];
            if(stack.Count==count)list.RemoveAt(index);else list[index]=stack with {Count=stack.Count-count};
            return true;
        }
        if(count<=0||Amount(list,id)<count)return false;
        for(int i=list.Count-1;i>=0&&count>0;i--)
        {
            var s=list[i];if(s.Id!=id)continue;
            int n=Math.Min(count,s.Count);count-=n;
            if(s.Count==n)list.RemoveAt(i);else list[i]=s with {Count=s.Count-n};
        }
        return true;
    }
    private static bool Position(string area,double x,double z,double direction)=>ValleyMaps.Find(area) is {} map&&double.IsFinite(x)&&double.IsFinite(z)&&double.IsFinite(direction)
        &&x>=.35&&z>=.35&&x<=map.Width-.35&&z<=map.Height-.35&&Math.Abs(direction)<=Math.PI+.001;
    private static bool Near(ValleyState s,int x,int z)=>ValleyMaps.Find(s.Area)?.Contains(x,z)==true&&Math.Sqrt(Math.Pow(s.X-x-.5,2)+Math.Pow(s.Z-z-.5,2))<=2.25;
    private static bool Home(ValleyState s)=>s.Area=="home"&&Near(s,3,3);
    private static bool Occupied(ValleyState s,int x,int z)=>s.Objects.Any(o=>o.Area==s.Area&&o.X==x&&o.Z==z&&o.Health>0)||(s.Area=="farm"&&s.Chests.Any(c=>c.X==x&&c.Z==z));
    private static void Advance(ValleyState s,int minutes)
    {
        int next=s.Minute+minutes;
        while(next>=1440&&s.Day<1_000_000)
        {
            next-=1440;bool rain=s.Rain;s.Day++;
            if(s.Shipping.Count>0)
            {
                long value=ShippingValue(s.Shipping);Earn(s,value);s.LastShipment=value;s.LastShipmentDay=s.Day;s.Shipping.Clear();
            }
            for(int i=0;i<s.Plots.Count;i++)
            {
                var p=s.Plots[i];int kind=p.Kind is null?-1:Array.IndexOf(CropKinds,p.Kind);
                int growth=kind>=0&&p.Stage<4&&(p.Wet||rain)?Math.Min(GrowthDays[kind],p.Growth+1):p.Growth;
                s.Plots[i]=p with { Growth=growth, Stage=kind>=0?Math.Min(4,growth*4/GrowthDays[kind]):0, Wet=s.Rain&&kind>=0 };
            }
            for(int i=0;i<s.Objects.Count;i++)
            {
                var o=s.Objects[i];
                if(o.Health==0&&o.ReturnDay<=s.Day&&(o.Area!="farm"||(!s.Plots.Any(p=>p.X==o.X&&p.Z==o.Z)&&!s.Chests.Any(c=>c.X==o.X&&c.Z==o.Z))))
                    s.Objects[i]=o with {Health=o.Kind=="tree"?3:o.Kind=="rock"?2:1,ReturnDay=0};
            }
        }
        s.Minute=Math.Min(1439,next);
    }
    public static ValleyResult Apply(ValleyState original,ValleyIntent intent)
    {
        ValleyResult Fail(string code)=>new(false,code,original);
        if(original.Revision>=9_007_199_254_740_990L||!Position(original.Area,intent.PlayerX,intent.PlayerZ,intent.Direction))return Fail("invalid");
        if(original.Story.Active is not null&&intent.Action is not ("checkpoint" or "dialogue-next" or "dialogue-choice" or "dialogue-leave"))return Fail("dialogue-active");
        var s=original.Copy();AssignSlots(s);
        if(original.Story.Active is null){s.X=intent.PlayerX;s.Z=intent.PlayerZ;s.Direction=intent.Direction;}
        string code="ok"; int x=intent.X,z=intent.Z;string item=intent.Item;
        int pi=s.Area=="farm"?s.Plots.FindIndex(p=>p.X==x&&p.Z==z):-1,oi=s.Objects.FindIndex(o=>o.Area==s.Area&&o.X==x&&o.Z==z&&o.Health>0),ci=s.Area=="farm"?s.Chests.FindIndex(c=>c.X==x&&c.Z==z):-1;
        var plot=pi>=0?s.Plots[pi]:null;
        var resource=oi>=0?s.Objects[oi]:null;
        bool Spend(int n){if(s.Energy<n)return false;s.Energy-=n;return true;}
        switch(intent.Action)
        {
            case "checkpoint":break;
            case "talk":case "dialogue-next":case "dialogue-choice":case "dialogue-leave":
                code=ValleyDialogueEngine.Default.Apply(s,intent);
                if(code is not ("dialogue-open" or "dialogue-closed"))return Fail(code);
                if(!ValleyDialogueEngine.Default.Valid(s.Story,s.Day))return Fail("invalid");
                break;
            case "travel":
                if(s.WorldVersion!=1)return Fail("invalid");
                var portal=ValleyMaps.Find(s.Area)?.Portals.FirstOrDefault(p=>p.Id==item&&p.X==x&&p.Z==z);
                if(portal is null||!Near(s,x,z))return Fail("reach");
                if(!portal.IsOpen(s.Minute))return Fail("closed");
                s.Area=portal.To;s.X=portal.ArrivalX;s.Z=portal.ArrivalZ;s.Direction=Math.PI/2;code="travel";break;
            case "tick":Advance(s,10);break;
            case "rest":s.Energy=Math.Min(MaxEnergy,s.Energy+25);Advance(s,30);code="rest";break;
            case "sleep":
                if(!Home(s))return Fail("home");
                Advance(s,s.Minute<480?480-s.Minute:1440-s.Minute+480);
                s.Energy=MaxEnergy;s.Hp=MaxHp;code="sleep";break;
            case "eat":
                var food=Item(item);
                if(food is null||food.Energy<=0||!Take(s.Inventory,item,1,intent.SourceSlot))return Fail("missing");
                s.Energy=Math.Min(MaxEnergy,s.Energy+food.Energy);code="eat";break;
            case "buy":case "sell":
                if(s.EconomyVersion!=1)return Fail("invalid");
                if(s.Area!="shop"||!Near(s,CounterX,CounterZ))return Fail("reach");
                if(!StoreOpen(s.Minute))return Fail("closed");
                if(intent.Count<1||intent.Count>999)return Fail("invalid");
                var offer=Item(item);
                if(offer is null)return Fail("invalid");
                if(intent.Action=="buy")
                {
                    if(offer.BuyPrice<=0)return Fail("not-traded");
                    long price=(long)offer.BuyPrice*intent.Count;
                    if(s.Coins<price)return Fail("coins");
                    if(!Add(s.Inventory,s.Capacity,item,intent.Count))return Fail("full");
                    s.Coins-=price;code="bought";
                }
                else
                {
                    if(offer.SellPrice<=0)return Fail("not-traded");
                    long value=(long)offer.SellPrice*intent.Count;
                    if(s.Coins+ShippingValue(s.Shipping)+value>MaxCoins)return Fail("wallet-full");
                    if(!Take(s.Inventory,item,intent.Count))return Fail("missing");
                    Earn(s,value);code="sold";
                }
                break;
            case "ship":case "unship":
                if(s.EconomyVersion!=1)return Fail("invalid");
                if(s.Area!="farm"||!Near(s,ShippingX,ShippingZ))return Fail("reach");
                var shippable=Item(item);
                if(intent.Count<1||intent.Count>999||shippable is null||shippable.SellPrice<=0)return Fail("not-traded");
                if(intent.Action=="ship")
                {
                    if(s.Coins+ShippingValue(s.Shipping)+(long)shippable.SellPrice*intent.Count>MaxCoins)return Fail("wallet-full");
                    if(!Take(s.Inventory,item,intent.Count))return Fail("missing");
                    if(!Add(s.Shipping,ShippingCapacity,item,intent.Count))return Fail("full");
                    code="shipped";
                }
                else
                {
                    if(!Take(s.Shipping,item,intent.Count))return Fail("missing");
                    if(!Add(s.Inventory,s.Capacity,item,intent.Count))return Fail("full");
                    code="unshipped";
                }
                break;
            case "buy-upgrade":
                if(s.EconomyVersion!=1)return Fail("invalid");
                if(s.Area!="shop"||!Near(s,CounterX,CounterZ))return Fail("reach");
                if(!StoreOpen(s.Minute))return Fail("closed");
                if(s.Capacity>=48)return Fail("max");
                long upgradePrice=300L*(s.Capacity/12);
                if(s.Coins<upgradePrice)return Fail("coins");
                s.Coins-=upgradePrice;s.Capacity+=12;code="upgrade";break;
            case "move-slot":
                if(x<0||x>=s.Capacity||z<0||z>=s.Capacity||x==z)return Fail("invalid");
                int source=s.Inventory.FindIndex(i=>i.Slot==x),destination=s.Inventory.FindIndex(i=>i.Slot==z);
                if(source<0||s.Inventory[source].Id!=item)return Fail("missing");
                var moving=s.Inventory[source];
                if(destination<0)s.Inventory[source]=moving with {Slot=z};
                else
                {
                    var existing=s.Inventory[destination];
                    if(existing.Id==moving.Id)
                    {
                        int merged=Math.Min(moving.Count,Item(item)!.MaxStack-existing.Count);
                        if(merged<=0)return Fail("full");
                        s.Inventory[destination]=existing with {Count=existing.Count+merged};
                        if(merged==moving.Count)s.Inventory.RemoveAt(source);
                        else s.Inventory[source]=moving with {Count=moving.Count-merged};
                    }
                    else
                    {
                        s.Inventory[source]=moving with {Slot=z};
                        s.Inventory[destination]=existing with {Slot=x};
                    }
                }
                code="moved-slot";break;
            case "sort":
                s.Inventory=s.Inventory.OrderBy(a=>Array.FindIndex(Catalog.ToArray(),i=>i.Id==a.Id))
                    .Select((a,i)=>a with {Slot=i}).ToList();break;
            case "craft":
                if(item=="chest")
                {
                    if(!Take(s.Inventory,"wood",8))return Fail("materials");
                    if(!Add(s.Inventory,s.Capacity,item,1))return Fail("full");
                }
                else if(item.StartsWith("seed-",StringComparison.Ordinal)&&CropKinds.Contains(item[5..]))
                {
                    // A low-cost barter fallback remains available at all hours.
                    if(!Take(s.Inventory,"wood",2))return Fail("materials");
                    if(!Add(s.Inventory,s.Capacity,item,3))return Fail("full");
                }
                else return Fail("invalid");
                code="craft";break;
            case "upgrade":
                if(s.Capacity>=48)return Fail("max");
                int cost=s.Capacity/12;
                if(!Take(s.Inventory,"wood",12*cost)||!Take(s.Inventory,"stone",6*cost))return Fail("materials");
                s.Capacity+=12;code="upgrade";break;
            case "pack-chest":
                if(!Near(s,x,z)||ci<0)return Fail("reach");
                if(s.Chests[ci].Items.Count!=0)return Fail("not-empty");
                if(!Add(s.Inventory,s.Capacity,"chest",1))return Fail("full");
                s.Chests.RemoveAt(ci);code="packed";break;
            case "deposit":case "withdraw":
                if(!Near(s,x,z)||ci<0||intent.Count<1||intent.Count>999)return Fail("reach");
                if(Item(item) is not {MaxStack:>1})return Fail("tool");
                var chest=s.Chests[ci];
                var from=intent.Action=="deposit"?s.Inventory:chest.Items;
                var to=intent.Action=="deposit"?chest.Items:s.Inventory;
                if(!Take(from,item,intent.Count,intent.Action=="deposit"?intent.SourceSlot:-1))return Fail("missing");
                if(!Add(to,intent.Action=="deposit"?ChestCapacity:s.Capacity,item,intent.Count))return Fail("full");
                code="transfer";break;
            case "use":
                if(!Near(s,x,z))return Fail("reach");
                if(Amount(s.Inventory,item)<1||intent.SourceSlot>=0&&!s.Inventory.Any(i=>i.Slot==intent.SourceSlot&&i.Id==item))return Fail("missing");
                if(resource is not null)
                {
                    if((resource.Kind=="tree"&&item=="axe")||(resource.Kind=="rock"&&item=="pick"))
                    {
                        if(!Spend(3))return Fail("energy");
                        int hp=resource.Health-1;
                        if(hp==0&&!Add(s.Inventory,s.Capacity,resource.Kind=="tree"?"wood":"stone",resource.Kind=="tree"?5:3))return Fail("full");
                        s.Objects[oi]=resource with {Health=hp,ReturnDay=hp==0?s.Day+3:0};code=hp==0?"collected":"hit";break;
                    }
                    if(item=="hand"&&(resource.Kind is "apple" or "branch"))
                    {
                        if(!Add(s.Inventory,s.Capacity,resource.Kind=="apple"?"apple":"wood",1))return Fail("full");
                        s.Objects[oi]=resource with {Health=0,ReturnDay=s.Day+1};code="collected";break;
                    }
                    return Fail("tool");
                }
                if(ci>=0)return Fail("chest");
                if(s.Area=="farm"&&item=="hoe"&&plot is null&&Terrain(x,z)=="grass"&&!ValleyMaps.Find("farm")!.Portals.Any(p=>p.X==x&&p.Z==z))
                {
                    if(!Spend(2))return Fail("energy");
                    s.Plots.Add(new(x,z,null,0,s.Rain));code="tilled";break;
                }
                if(item=="hoe"&&plot is {Kind:null}){s.Plots.RemoveAt(pi);code="cleared";break;}
                if(item.StartsWith("seed-",StringComparison.Ordinal)&&plot is {Kind:null}&&CropKinds.Contains(item[5..]))
                {
                    if(!Take(s.Inventory,item,1,intent.SourceSlot))return Fail("missing");
                    s.Plots[pi]=plot with {Kind=item[5..],Stage=0,Growth=0,Wet=plot.Wet||s.Rain};code="planted";break;
                }
                if(item=="water"&&plot is {Wet:false})
                {
                    if(!Spend(1))return Fail("energy");
                    s.Plots[pi]=plot with {Wet=true};code="watered";break;
                }
                if(item=="hand"&&plot is {Kind:not null,Stage:4})
                {
                    if(!Add(s.Inventory,s.Capacity,plot.Kind!,1)||!Add(s.Inventory,s.Capacity,"seed-"+plot.Kind,1))return Fail("full");
                    s.Plots[pi]=plot with {Kind=null,Stage=0,Growth=0};if(s.Harvest<int.MaxValue)s.Harvest++;code="harvest";break;
                }
                if(s.Area=="farm"&&item=="chest"&&plot is null&&Terrain(x,z)=="grass"&&!Occupied(s,x,z)&&s.Chests.Count<32&&!ValleyMaps.Find("farm")!.Portals.Any(p=>p.X==x&&p.Z==z))
                {
                    if(!Take(s.Inventory,item,1,intent.SourceSlot))return Fail("missing");
                    s.Chests.Add(new(x,z,[]));code="placed";break;
                }
                return Fail("target");
            default:return Fail("invalid");
        }
        AssignSlots(s);
        s.Revision++;
        return new(true,code,s);
    }
    public static bool Valid(ValleyState s)
    {
        if(!ValleyDialogueEngine.Default.Valid(s.Story,s.Day)||s.SchemaVersion!=1||s.EconomyVersion is not (0 or 1)||s.Coins<0||s.Coins>MaxCoins||s.LifetimeSales<0||s.LifetimeSales>MaxCoins||s.LastShipment<0||s.LastShipment>MaxCoins||s.LastShipmentDay<0||s.LastShipmentDay>s.Day||s.Shipping is null||s.WorldVersion is not (0 or 1)||(s.WorldVersion==0&&s.Area!="farm")||s.Revision<0||s.Revision>=9_007_199_254_740_991L||s.Day<1||s.Day>1_000_000||s.Minute<0||s.Minute>=1440||
            s.Energy<0||s.Energy>MaxEnergy||s.Hp<0||s.Hp>MaxHp||s.Capacity is not (12 or 24 or 36 or 48)||s.Harvest<0||!Position(s.Area,s.X,s.Z,s.Direction)
            ||s.Inventory is null||s.Plots is null||s.Objects is null||s.Chests is null)return false;
        bool Stacks(List<ValleyStack> a,int capacity)=>a.Count<=capacity&&a.All(i=>i is not null&&Item(i.Id) is {} def&&i.Count>0&&i.Count<=def.MaxStack);
        if(!Stacks(s.Shipping,ShippingCapacity)||s.Shipping.Any(i=>Item(i.Id)?.SellPrice is not >0)||s.Coins+ShippingValue(s.Shipping)>MaxCoins||(s.EconomyVersion==0&&(s.Coins!=250||s.Shipping.Count!=0||s.LifetimeSales!=0||s.LastShipment!=0||s.LastShipmentDay!=0)))return false;
        if(!Stacks(s.Inventory,s.Capacity)||s.Inventory.Any(i=>i.Slot< -1||i.Slot>=s.Capacity)
            ||s.Inventory.Where(i=>i.Slot>=0).Select(i=>i.Slot).Distinct().Count()!=s.Inventory.Count(i=>i.Slot>=0)||Catalog.Where(i=>i.MaxStack==1).Any(i=>Amount(s.Inventory,i.Id)!=1))return false;
        if(s.Plots.Count>Size*Size||s.Objects.Count>2048||s.Chests.Count>32)return false;
        if(s.Plots.Any(p=>p is null||!Tile(p.X,p.Z)||Terrain(p.X,p.Z)!="grass"||p.Stage<0||p.Stage>4||p.Growth<0||p.Growth>8||
            (p.Kind is null?p.Stage!=0||p.Growth!=0:!CropKinds.Contains(p.Kind)))||
            s.Objects.Any(o=>o is null||(s.WorldVersion==0&&o.Area!="farm")||ValleyMaps.Find(o.Area)?.Contains(o.X,o.Z)!=true||o.Kind is not ("tree" or "rock" or "apple" or "branch")||o.Health<0||o.Health>(o.Kind=="tree"?3:o.Kind=="rock"?2:1)||o.ReturnDay<0||o.ReturnDay>1_000_003)||
            s.Chests.Any(c=>c is null||!Tile(c.X,c.Z)||Terrain(c.X,c.Z)!="grass"||c.Items is null||!Stacks(c.Items,ChestCapacity)||c.Items.Any(i=>Item(i.Id)?.MaxStack==1)))return false;
        return s.Plots.Select(p=>(p.X,p.Z)).Distinct().Count()==s.Plots.Count&&
            s.Objects.Select(o=>(o.Area,o.X,o.Z)).Distinct().Count()==s.Objects.Count&&
            s.Chests.Select(c=>(c.X,c.Z)).Distinct().Count()==s.Chests.Count&&
            !s.Plots.Any(p=>s.Objects.Any(o=>o.Area=="farm"&&o.X==p.X&&o.Z==p.Z&&o.Health>0))&&
            !s.Chests.Any(c=>s.Plots.Any(p=>p.X==c.X&&p.Z==c.Z)||s.Objects.Any(o=>o.Area=="farm"&&o.X==c.X&&o.Z==c.Z&&o.Health>0));
    }
}
