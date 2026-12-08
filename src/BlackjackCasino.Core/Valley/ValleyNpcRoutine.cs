namespace BlackjackCasino.Core.Valley;

/// <summary>Deterministic daily positions, independent of the player's current map.
/// Each game minute is one walking step. No NPC save-state or real-time clock is required.</summary>
public sealed record ValleyNpcPosition(string Area,int X,int Z,string Facing="down");
public sealed record ValleyNpcStep(int X,int Z,string Facing);

public static class ValleyNpcRoutine
{
    private static readonly Lazy<ValleyNpcPosition?[]> MaraDay=new(BuildMaraDay);
    public static bool Scheduled(string actor)=>actor=="mara";
    public static ValleyNpcPosition? At(string actor,int minute)
        =>Scheduled(actor)&&minute>=0&&minute<1440?MaraDay.Value[minute]:null;

    // The host clock advances in ten-minute ticks. A bounded lookahead lets the renderer
    // show actual walking between ticks and lets talk validate the tile shown on screen.
    public const int Window=10;
    public static ValleyNpcPosition?[] WindowAt(string actor,int minute)
        =>Enumerable.Range(0,Window+1).Select(offset=>At(actor,minute+offset)).ToArray();

    private static ValleyNpcPosition?[] BuildMaraDay()
    {
        var day=new ValleyNpcPosition?[1440];
        var blocked=new Dictionary<string,HashSet<(int X,int Z)>>(StringComparer.Ordinal);
        // Keep routes off static furniture and original harvestable obstacles, even after harvest.
        foreach(var map in ValleyMaps.All)
        {
            var set=new HashSet<(int,int)>();
            foreach(var s in map.Scenery)
            {
                if(s.Slot=="house"||s.Slot=="fence"||s.Slot.StartsWith("prop-building-",StringComparison.Ordinal)
                    ||s.Slot is "prop-farm-grass" or "prop-farm-wildflowers" or "prop-farm-lilies" or "prop-interior-rug" or "prop-town-flowers" or "prop-poi-flowerbed" or "prop-poi-reeds" or "prop-poi-mushrooms" or "prop-poi-dock")continue;
                int x=s.X/16,z=(s.Y-1)/16;
                set.Add((x,z));
                if(s.Slot is "prop-poi-fountain" or "prop-poi-picnic" or "prop-poi-camp" or "prop-poi-rocks" or "prop-poi-shrine" or "prop-poi-hearth" or "prop-poi-workbench" or "prop-poi-crates" or "prop-poi-planter" or "prop-poi-board" or "prop-poi-well" or "prop-poi-anvil")
                {set.Add((x-1,z));set.Add((x+1,z));}
            }
            blocked.Add(map.Id,set);
        }
        foreach(var (x,z) in new (int,int)[]{(1,2),(1,6),(1,10),(2,15),(4,16),(7,16),(10,16),(15,15),(16,12),(16,8),(12,1),(9,1),(7,1),(16,1),(2,8),(4,11),(14,9),(15,13),(11,14),(10,3)})
            blocked["farm"].Add((x,z));
        foreach(var o in ValleyMaps.ExpansionResources().Where(o=>o.Kind is "tree" or "rock"))blocked[o.Area].Add((o.X,o.Z));

        int time=420;
        ValleyNpcPosition current=new("village",21,9);
        bool Clear(string area,int x,int z)=>ValleyMaps.Find(area)!.Tile(x,z) is not ('w' or 'b' or 's')&&!blocked[area].Contains((x,z));
        void Write(){if(time>=1440)throw new InvalidDataException("Mara route exceeds one day.");day[time++]=current;}
        void Hold(int until){if(time>until)throw new InvalidDataException("Mara schedule has overlapping stops.");while(time<until)Write();}
        void Walk(int x,int z)
        {
            if(!Clear(current.Area,current.X,current.Z)||!Clear(current.Area,x,z))throw new InvalidDataException("Mara route endpoint is obstructed.");
            var start=(X:current.X,Z:current.Z);var end=(X:x,Z:z);
            var queue=new PriorityQueue<(int X,int Z),(int Cost,int Order)>();
            int order=0;queue.Enqueue(start,(0,order++));
            var costs=new Dictionary<(int X,int Z),int>{{start,0}};
            var parents=new Dictionary<(int X,int Z),(int X,int Z)>{{start,start}};
            while(queue.TryDequeue(out var p,out var priority))
            {
                if(priority.Cost!=costs[p])continue;
                if(p==end)break;
                // Prefer roads, bridges and floors; allow short grass approaches without cutting corners.
                foreach(var (dx,dz) in new (int,int)[]{(0,-1),(-1,0),(1,0),(0,1)})
                {
                    var n=(X:p.X+dx,Z:p.Z+dz);
                    if(!Clear(current.Area,n.X,n.Z))continue;
                    int cost=costs[p]+(ValleyMaps.Find(current.Area)!.Tile(n.X,n.Z) is 'p' or 'c' or 'h' or 'k' or 'f'?1:2);
                    if(costs.TryGetValue(n,out int existing)&&existing<=cost)continue;
                    costs[n]=cost;parents[n]=p;queue.Enqueue(n,(cost,order++));
                }
            }
            if(!parents.ContainsKey(end))throw new InvalidDataException("Unreachable Mara routine stop: "+current.Area);
            var route=new Stack<(int X,int Z)>();for(var p=end;p!=start;p=parents[p])route.Push(p);
            while(route.TryPop(out var next))
            {
                string facing=next.X>current.X?"right":next.X<current.X?"left":next.Z>current.Z?"down":"up";
                current=new(current.Area,next.X,next.Z,facing);Write();
            }
        }
        void Portal(string id)
        {
            var portal=ValleyMaps.Find(current.Area)!.Portals.Single(p=>p.Id==id);
            Walk(portal.X,portal.Z);
            if(!portal.IsOpen(time))throw new InvalidDataException("Mara route uses a closed portal.");
            current=new(portal.To,(int)portal.ArrivalX,(int)portal.ArrivalZ);Write();
        }
        Write();Portal("village-farm");Walk(7,7);Hold(630);
        Portal("farm-village");Walk(17,14);Hold(720);
        Portal("village-shop");Walk(7,7);Hold(795);
        Portal("shop-village");Portal("village-lake");Walk(12,13);Hold(1005);
        Portal("lake-village");Portal("village-inn");Walk(8,6);Hold(1260);
        Portal("inn-village");Walk(21,9);Write();
        // Cottage interior is not a public map yet. Mara stays indoors until 07:00.
        return day;
    }
}
