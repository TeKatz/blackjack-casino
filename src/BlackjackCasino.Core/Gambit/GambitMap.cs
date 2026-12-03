namespace BlackjackCasino.Core.Gambit;

/// <summary>A deterministic journey, independent of the mutable combat RNG.</summary>
public sealed record GambitMapNode(int Id,int Act,int Room,int Lane,string Kind,int[] Next);
public sealed record GambitMapView(GambitMapNode[] Nodes,int[] Trail,int[] Reachable,int Start);
public static class GambitMap
{
    private static readonly string[] Kinds=["battle","elite","event","shop","rest","cache","shrine","forge","blackmarket","rift"];
    public static int Step(GambitRun r)=>(r.Act-1)*(r.Story?4:GambitWorld.Depth(r))+r.Room;

    // Legacy runs retain completed rooms and any already presented choices.
    public static void Prepare(GambitRun r)
    {
        if(r.MapSeed.HasValue)return;
        r.MapSeed=r.Seed;
        r.MapStart=Step(r);
        r.MapInitialRoutes=r.Phase=="route"?[..r.Routes]:[];
        r.MapTrail=[];
    }

    private static uint Mix(uint x)
    {
        unchecked {x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
    }

    private static string[] Row(uint seed,int step,int depth,int version)
    {
        int room=step%depth;
        if(room==depth-1)return ["boss"];
        string[] kinds=depth==8?room switch
        {
            0=>["battle","battle","elite"],
            1=>["battle","event","shop"],
            2=>["battle","elite","battle"],
            3=>["cache","shrine","event"],
            4=>["battle","rift","elite"],
            5=>["forge","blackmarket","event"],
            _=>["rest","shop","rest"]
        }:room switch
        {
            0=>["battle","battle","elite"],
            1=>["battle","event","shop"],
            2=>["battle","elite","battle"],
            3=>(Mix(seed^((uint)step*193u))&1u)==0?["battle","event","rest"]:["elite","event","rest"],
            _=>["rest","shop","battle"]
        };
        if(version>=2)
        {
            uint variant=Mix(seed^unchecked((uint)(step/depth+1)*0xa511e9b3u));
            // Vary corridor widths and room order without losing any special room type.
            if(room==2)kinds=(variant&1u)==0?["battle","elite"]:["battle","elite","event"];
            if(room==3&&(variant&2u)!=0)kinds=["forge","blackmarket","event"];
            if(room==5&&(variant&2u)!=0)kinds=["cache","shrine","event"];
            if(room==4&&(variant&4u)!=0)kinds=["rift","elite"];
            if(room==6)kinds=(variant&8u)==0?["rest","shop"]:["rest","shop","rest"];
        }
        // Keep the first opening choice a regular battle for the existing route API.
        if(room==0)return kinds;
        uint state=Mix(seed^unchecked((uint)(step+1)*0x9e3779b9u));
        for(int i=kinds.Length-1;i>0;i--)
        {
            int j=(int)(state%(uint)(i+1));(kinds[i],kinds[j])=(kinds[j],kinds[i]);state=Mix(state+1u);
        }
        return kinds;
    }

    public static GambitMapNode[] Nodes(GambitRun r)
    {
        int depth=r.Story?4:GambitWorld.Depth(r),total=GambitWorld.Total(r);
        if(!r.MapSeed.HasValue||r.MapStart<0||r.MapStart>total)return [];
        var nodes=new List<GambitMapNode>();
        for(int step=r.MapStart;step<total;step++)
        {
            string[] kinds=r.Story?GambitStory.Route(step):step==r.MapStart&&r.MapInitialRoutes.Count>0?[..r.MapInitialRoutes]:Row(r.MapSeed.Value,step,depth,r.WorldVersion);
            for(int i=0;i<kinds.Length;i++)
            {
                int lane=kinds.Length==1?1:kinds.Length==2?i*2:i;
                nodes.Add(new(step*3+lane,step/depth+1,step%depth+1,lane,kinds[i],[]));
            }
        }
        return nodes.Select(n=>n with {Next=nodes.Where(m=>m.Id/3==n.Id/3+1&&(n.Room==depth||m.Room==depth||Math.Abs(n.Lane-m.Lane)<=1)).Select(m=>m.Id).ToArray()}).ToArray();
    }

    public static GambitMapNode[] Choices(GambitRun r,GambitMapNode[]? graph=null)
    {
        var nodes=graph??Nodes(r);int step=Step(r);
        if(step>=GambitWorld.Total(r))return [];
        if(r.MapTrail.Count==0)return nodes.Where(n=>n.Id/3==step).ToArray();
        var last=nodes.FirstOrDefault(n=>n.Id==r.MapTrail[^1]);
        return last is null?[]:nodes.Where(n=>n.Id/3==step&&last.Next.Contains(n.Id)).ToArray();
    }

    public static GambitMapView View(GambitRun r)
    {
        if(!r.MapSeed.HasValue){r=r.Copy();Prepare(r);}
        var nodes=Nodes(r);
        return new(nodes,[..r.MapTrail],r.Phase=="route"?Choices(r,nodes).Select(n=>n.Id).ToArray():[],r.MapStart);
    }

    public static bool Valid(GambitRun r)
    {
        if(r.MapTrail is null||r.MapInitialRoutes is null)return false;
        if(!r.MapSeed.HasValue)return r.MapStart==0&&r.MapTrail.Count==0&&r.MapInitialRoutes.Count==0;
        int step=Step(r);
        if(r.MapStart<0||r.MapStart>step||r.MapStart>GambitWorld.Total(r)||r.MapTrail.Count!=step-r.MapStart||r.Path.Count!=step||r.MapInitialRoutes.Count>3)return false;
        if(r.MapInitialRoutes.Count>0)
        {
            if(r.MapStart==GambitWorld.Total(r))return false;
            if(r.MapStart%GambitWorld.Depth(r)==GambitWorld.Depth(r)-1){if(!r.MapInitialRoutes.SequenceEqual(new[]{"boss"}))return false;}
            else if(r.MapInitialRoutes.Any(k=>!Kinds.Contains(k)||(r.WorldVersion==0&&Array.IndexOf(Kinds,k)>=5)))return false;
        }
        var nodes=Nodes(r);GambitMapNode? previous=null;
        for(int i=0;i<r.MapTrail.Count;i++)
        {
            var n=nodes.FirstOrDefault(x=>x.Id==r.MapTrail[i]);
            if(n is null||n.Id/3!=r.MapStart+i||n.Kind!=r.Path[r.MapStart+i]||(previous is not null&&!previous.Next.Contains(n.Id)))return false;
            previous=n;
        }
        return r.Phase!="route"||r.Routes.SequenceEqual(Choices(r,nodes).Select(n=>n.Kind));
    }
}
