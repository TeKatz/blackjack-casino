namespace BlackjackCasino.Core.Gambit;

/// <summary>A deterministic journey, independent of the mutable combat RNG.</summary>
public sealed record GambitMapNode(int Id,int Act,int Room,int Lane,string Kind,int[] Next);
public sealed record GambitMapView(GambitMapNode[] Nodes,int[] Trail,int[] Reachable,int Start);
public static class GambitMap
{
    private static readonly string[] Kinds=["battle","elite","event","shop","rest"];
    public static int Step(GambitRun r)=>(r.Act-1)*6+r.Room;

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

    private static string[] Row(uint seed,int step)
    {
        int room=step%6;
        if(room==5)return ["boss"];
        string[] kinds=room switch
        {
            0=>["battle","battle","elite"],
            1=>["battle","event","shop"],
            2=>["battle","elite","battle"],
            3=>(Mix(seed^((uint)step*193u))&1u)==0?["battle","event","rest"]:["elite","event","rest"],
            _=>["rest","shop","battle"]
        };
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
        if(!r.MapSeed.HasValue||r.MapStart is <0 or >18)return [];
        var nodes=new List<GambitMapNode>();
        for(int step=r.MapStart;step<18;step++)
        {
            string[] kinds=step==r.MapStart&&r.MapInitialRoutes.Count>0?[..r.MapInitialRoutes]:Row(r.MapSeed.Value,step);
            for(int i=0;i<kinds.Length;i++)
            {
                int lane=kinds.Length==1?1:kinds.Length==2?i*2:i;
                nodes.Add(new(step*3+lane,step/6+1,step%6+1,lane,kinds[i],[]));
            }
        }
        return nodes.Select(n=>n with {Next=nodes.Where(m=>m.Id/3==n.Id/3+1&&(n.Room==6||m.Room==6||Math.Abs(n.Lane-m.Lane)<=1)).Select(m=>m.Id).ToArray()}).ToArray();
    }

    public static GambitMapNode[] Choices(GambitRun r,GambitMapNode[]? graph=null)
    {
        var nodes=graph??Nodes(r);int step=Step(r);
        if(step>=18)return [];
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
        if(r.MapStart<0||r.MapStart>step||r.MapStart>18||r.MapTrail.Count!=step-r.MapStart||r.Path.Count!=step||r.MapInitialRoutes.Count>2)return false;
        if(r.MapInitialRoutes.Count>0)
        {
            if(r.MapStart==18)return false;
            if(r.MapStart%6==5){if(!r.MapInitialRoutes.SequenceEqual(new[]{"boss"}))return false;}
            else if(r.MapInitialRoutes.Any(k=>!Kinds.Contains(k)))return false;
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
