namespace BlackjackCasino.Core.Gambit;

public sealed class GambitRun
{
    public int Hero {get;set;}
    public int Difficulty {get;set;}
    public int Starter {get;set;}
    public uint Seed {get;set;}
    public int RngVersion {get;set;}
    public uint ShuffleState {get;set;}
    public uint LootState {get;set;}
    public uint EncounterState {get;set;}
    public uint EventState {get;set;}
    public int Removals {get;set;}
    public int WorldVersion {get;set;}
    public int ShopRelic {get;set;}=-1;
    public int Act {get;set;}=1;
    public int Room {get;set;}
    public string Phase {get;set;}="route";
    public int Health {get;set;}
    public int MaxHealth {get;set;}
    public int Gold {get;set;}=35;
    public int Energy {get;set;}
    public int Block {get;set;}
    public int Strength {get;set;}
    public int Weak {get;set;}
    public int PlayerPoison {get;set;}
    public int Frost {get;set;}
    public int CardsThisTurn {get;set;}
    public bool FirstAttackUsed {get;set;}
    public bool PhantomUsed {get;set;}
    public bool PhoenixUsed {get;set;}
    public bool RetainBlock {get;set;}
    public int RelicCards {get;set;}
    public int ClassResource {get;set;}
    public string Reagent {get;set;}="none";
    public string ClassEvent {get;set;}="";
    public int ClassEventAmount {get;set;}
    public int Turn {get;set;}
    public int Enemy {get;set;}=-1;
    public int EnemyHealth {get;set;}
    public int EnemyMaxHealth {get;set;}
    public int EnemyBlock {get;set;}
    public int EnemyPoison {get;set;}
    public int EnemyWeak {get;set;}
    public int EnemyVulnerable {get;set;}
    public List<GambitFoe> Foes {get;set;}=[];
    public int Event {get;set;}=-1;
    public bool Elite {get;set;}
    public int Victories {get;set;}
    public int Played {get;set;}
    public List<int> Deck {get;set;}=[];
    public List<int> Hand {get;set;}=[];
    public List<int> Draw {get;set;}=[];
    public List<int> Discard {get;set;}=[];
    public List<int> Exhausted {get;set;}=[];
    public List<int> Powers {get;set;}=[];
    public List<int> Relics {get;set;}=[];
    public List<int> Offers {get;set;}=[];
    public uint? MapSeed {get;set;}
    public int MapStart {get;set;}
    public List<string> MapInitialRoutes {get;set;}=[];
    public List<int> MapTrail {get;set;}=[];
    public List<string> Routes {get;set;}=[];
    public List<string> Path {get;set;}=[];
    public List<string> Log {get;set;}=[];
    public GambitRun Copy()=>new(){Hero=Hero,Difficulty=Difficulty,Starter=Starter,Seed=Seed,RngVersion=RngVersion,ShuffleState=ShuffleState,LootState=LootState,EncounterState=EncounterState,EventState=EventState,Removals=Removals,WorldVersion=WorldVersion,ShopRelic=ShopRelic,Act=Act,Room=Room,Phase=Phase,Health=Health,MaxHealth=MaxHealth,Gold=Gold,Energy=Energy,Block=Block,Strength=Strength,Weak=Weak,PlayerPoison=PlayerPoison,Frost=Frost,CardsThisTurn=CardsThisTurn,FirstAttackUsed=FirstAttackUsed,PhantomUsed=PhantomUsed,PhoenixUsed=PhoenixUsed,RetainBlock=RetainBlock,RelicCards=RelicCards,ClassResource=ClassResource,Reagent=Reagent,ClassEvent=ClassEvent,ClassEventAmount=ClassEventAmount,Turn=Turn,Enemy=Enemy,EnemyHealth=EnemyHealth,EnemyMaxHealth=EnemyMaxHealth,EnemyBlock=EnemyBlock,EnemyPoison=EnemyPoison,EnemyWeak=EnemyWeak,EnemyVulnerable=EnemyVulnerable,Foes=Foes.Select(f=>f.Copy()).ToList(),Event=Event,Elite=Elite,Victories=Victories,Played=Played,Deck=[..Deck],Hand=[..Hand],Draw=[..Draw],Discard=[..Discard],Exhausted=[..Exhausted],Powers=[..Powers],Relics=[..Relics],Offers=[..Offers],MapSeed=MapSeed,MapStart=MapStart,MapInitialRoutes=[..MapInitialRoutes],MapTrail=[..MapTrail],Routes=[..Routes],Path=[..Path],Log=[..Log]};
}
public sealed record GambitProgress
{
    public long Revision {get;init;}
    public GambitRun? Run {get;init;}
    public long Runs {get;init;}
    public long Wins {get;init;}
    public int BestDifficulty {get;init;}=-1;
    public long Battles {get;init;}
    public long CardsPlayed {get;init;}
}
public sealed record GambitDamagePreview(int Slot,int HealthLoss,int BlockLoss);
public sealed record GambitEndPreview(int Health,int HealthLoss,string Phase);
public sealed record GambitCardPreview(int HandIndex,int Cost,GambitDamagePreview[] Targets);
public static class Gambit
{
    private static readonly string[] Rooms=["battle","elite","event","shop","rest","cache","shrine","forge","blackmarket","rift"];
    private static readonly string[] Phases=["route","battle","event","shop","rest","reward","won","lost"];
    private static int Next(GambitRun r,int n,GambitRandomStream stream=GambitRandomStream.Loot)=>GambitRandom.Next(r,n,stream);
    private static int Relic(GambitRun r,int kind)=>r.Relics.Where(i=>GambitCatalog.Relics[i].Effect==kind).Sum(i=>GambitCatalog.Relics[i].Value);
    private static void Log(GambitRun r,string value){r.Log.Add(value);if(r.Log.Count>12)r.Log.RemoveAt(0);}
    private static void Shuffle(GambitRun r,List<int> list){for(int i=list.Count-1;i>0;i--){int j=Next(r,i+1,GambitRandomStream.Shuffle);(list[i],list[j])=(list[j],list[i]);}}
    private static bool CardId(int i)=>GambitCards.Valid(i);
    private static void DrawCards(GambitRun r,int amount)
    {
        while(amount-->0&&r.Hand.Count<12)
        {
            if(r.Draw.Count==0){r.Draw=[..r.Discard];r.Discard.Clear();Shuffle(r,r.Draw);}
            if(r.Draw.Count==0)break;
            int last=r.Draw[^1];r.Draw.RemoveAt(r.Draw.Count-1);r.Hand.Add(last);
        }
    }
    public static bool Valid(GambitProgress? p)
    {
        if(p is null||p.Revision<0||p.Revision>=long.MaxValue-1||p.Runs<0||p.Wins<0||p.Wins>p.Runs||p.Battles<0||p.CardsPlayed<0||p.BestDifficulty is < -1 or >7)return false;
        if(p.Run is not { } r)return true;
        return r.RngVersion is 0 or 1&&r.Removals is >=0 and <=60&&r.Exhausted is {Count:<=60}&&r.Exhausted.All(CardId)&&r.Powers is {Count:<=60}&&r.Powers.All(GambitCards.IsPower)&&r.Hero is >=0 and <4&&r.Difficulty is >=0 and <=7&&r.Starter is >=0 and <3&&r.Act is >=1 and <=3&&r.Room>=0&&r.Room<=GambitWorld.Depth(r)&&Phases.Contains(r.Phase)&&r.MaxHealth is >0 and <=200&&r.Health>=0&&r.Health<=r.MaxHealth&&r.Gold is >=0 and <=100000&&r.Energy is >=0 and <=100&&r.Block is >=0 and <=10000&&r.Strength is >=0 and <=10000&&r.Weak is >=0 and <=100&&r.Turn is >=0 and <=10000&&r.Enemy is >=-1 and <30&&r.EnemyHealth>=0&&r.EnemyHealth<=r.EnemyMaxHealth&&r.EnemyMaxHealth<=10000&&r.EnemyBlock is >=0 and <=10000&&r.EnemyPoison is >=0 and <=10000&&r.EnemyWeak is >=0 and <=100&&r.EnemyVulnerable is >=0 and <=100&&r.Event is >=-1 and <20&&r.Deck is {Count:>=1 and <=60}&&r.Deck.All(CardId)&&r.Hand is {Count:<=12}&&r.Hand.All(CardId)&&r.Draw is {Count:<=60}&&r.Draw.All(CardId)&&r.Discard is {Count:<=60}&&r.Discard.All(CardId)&&r.Relics is {Count:<=8}&&r.Relics.All(x=>x>=0&&x<GambitCatalog.Relics.Length)&&r.Relics.Distinct().Count()==r.Relics.Count&&r.Offers is {Count:<=4}&&r.Offers.All(x=>GambitCards.Valid(x)&&!GambitCards.Upgraded(x))&&r.Routes is {Count:<=3}&&r.Routes.All(x=>Rooms.Contains(x)||x=="boss")&&r.Path is {Count:<=24}&&r.Path.All(x=>Rooms.Contains(x)||x=="boss")&&r.Log is {Count:<=12}&&r.Log.All(x=>x is not null&&x.Length<=100)&&r.Victories>=0&&r.Victories<=GambitWorld.Total(r)&&r.Played>=0&&GambitMap.Valid(r)&&GambitCombat.Valid(r)&&GambitClass.Valid(r)&&GambitEnemyBrain.Valid(r)&&r.RelicCards is >=0 and <5&&GambitWorld.Valid(r);
    }
    public static GambitRun Start(int hero,int difficulty,int starter,uint seed)
    {
        if(hero<0||hero>=4||difficulty<0||difficulty>7||starter<0||starter>2)throw new ArgumentException("Invalid hero, difficulty or deck.");
        var r=new GambitRun{Hero=hero,Difficulty=difficulty,Starter=starter,Seed=seed,MapSeed=seed,WorldVersion=GambitWorld.CurrentVersion,Health=GambitCatalog.Heroes[hero].Health,MaxHealth=GambitCatalog.Heroes[hero].Health};
        GambitRandom.Initialize(r,seed);int b=hero*20;r.Deck=[b,b,b,b+1,b+1,b+1,b+2,b+3,b+4+starter*2,b+5+starter*2];ChooseRoute(r);return r;
    }
    private static void ChooseRoute(GambitRun r)
    {
        r.Foes.Clear();r.Exhausted.Clear();r.Powers.Clear();r.ShopRelic=-1;GambitClass.Reset(r);GambitEnemyBrain.Reset(r);GambitRelics.ResetBattle(r);
        if(r.Room==GambitWorld.Depth(r)){if(r.Act==3){r.Phase="won";r.Routes.Clear();return;}r.Act++;r.Room=0;r.Health=Math.Min(r.MaxHealth,r.Health+12);}
        r.Phase="route";r.Offers.Clear();r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();
    }
    private static void Enter(GambitRun r,int i)
    {
        var choices=GambitMap.Choices(r);
        if(i<0||i>=choices.Length)throw new ArgumentException("Invalid route.");
        var node=choices[i];string room=node.Kind;r.MapTrail.Add(node.Id);r.Room++;r.Path.Add(room);r.Routes.Clear();
        if(room is "battle" or "elite" or "boss")StartBattle(r,room);
        else if(room is "event" or "cache" or "shrine" or "forge" or "rift"){r.Phase="event";r.Event=room=="event"?Next(r,20,GambitRandomStream.Event):-1;}
        else if(room is "shop" or "blackmarket")
        {
            r.Phase="shop";MakeOffers(r);
            if(GambitWorld.BlackMarket(r))
            {
                var relics=GambitCatalog.Relics.Where(x=>x.Id>=50&&!r.Relics.Contains(x.Id)&&(x.Id!=55||r.Hero==3)).ToArray();
                r.ShopRelic=relics.Length>0?relics[Next(r,relics.Length)].Id:-1;
            }
        }
        else r.Phase="rest";
    }
    private static void StartBattle(GambitRun r,string room)
    {
            r.Phase="battle";r.Elite=room=="elite";r.Enemy=room=="boss"?24+(r.Act-1)*2+Next(r,2,GambitRandomStream.Encounter):(r.Act-1)*8+Next(r,8,GambitRandomStream.Encounter);
            // Opening encounters and bosses remain duels. Later encounters can form packs.
            int count=room=="boss"||r.Room==1?1:room=="elite"?2:r.Act==3&&r.Room>=3?3:2;
            GambitClass.Reset(r);GambitEnemyBrain.Reset(r);GambitRelics.ResetBattle(r);GambitCombat.Spawn(r,r.Enemy,count,count>1?Next(r,8,GambitRandomStream.Encounter):0);r.Strength=Relic(r,7);r.Weak=0;r.Turn=1;r.Energy=3+Relic(r,6);r.Block=Relic(r,1);r.Hand.Clear();r.Discard.Clear();r.Exhausted.Clear();r.Powers.Clear();r.Draw=[..r.Deck];Shuffle(r,r.Draw);DrawCards(r,5+Relic(r,4));r.Log.Clear();
    }
    private static void MakeOffers(GambitRun r)
    {
        r.Offers.Clear();
        bool shop=r.Phase=="shop",boss=!shop&&r.Room==GambitWorld.Depth(r),elite=!shop&&r.Elite;
        int count=shop&&(GambitRelics.Has(r,53)||GambitWorld.BlackMarket(r))?4:3;
        for(int i=0;i<count;i++)
        {
            bool rare=(boss&&i==0)||(shop&&i==3)||(GambitWorld.BlackMarket(r)&&i<2);
            var pool=GambitCatalog.Cards.Where(c=>c.Hero==r.Hero&&!r.Offers.Contains(c.Id)&&(!rare||c.Rarity is "rare" or "legendary")).ToArray();
            int roll=Next(r,pool.Sum(c=>GambitCards.Weight(c,elite,boss)));
            foreach(var c in pool){roll-=GambitCards.Weight(c,elite,boss);if(roll<0){r.Offers.Add(c.Id);break;}}
        }
    }
    private static void AwardRelic(GambitRun r)
    {
        if(r.Relics.Count>=8)return;
        var available=Enumerable.Range(0,GambitCatalog.Relics.Length).Where(i=>!r.Relics.Contains(i)&&(i!=55||r.Hero==3)).ToArray();
        int roll=Next(r,available.Sum(GambitRelicsWeight));
        foreach(int id in available){roll-=GambitRelicsWeight(id);if(roll<0){r.Relics.Add(id);return;}}
    }
    private static int GambitRelicsWeight(int id)=>id>=50?5:12-(id%5)*2;
    private static void WinBattle(GambitRun r)
    {
        r.Victories++;
        if(r.Act==3&&r.Room==GambitWorld.Depth(r)){r.Phase="reward";r.Offers.Clear();r.Hand.Clear();r.Draw.Clear();r.Discard.Clear();Log(r,"victory");return;}
        r.Health=Math.Min(r.MaxHealth,r.Health+Relic(r,2));r.Gold=Math.Min(100000,r.Gold+15+Next(r,9)+Relic(r,3)+(r.Elite?12:0));
        if(r.Elite||r.Room==GambitWorld.Depth(r)||Next(r,4)==0)AwardRelic(r);
        r.Phase="reward";MakeOffers(r);r.Hand.Clear();r.Draw.Clear();r.Discard.Clear();Log(r,"victory");
    }
    public static (string Kind,int Amount) Intent(GambitRun r)
    {
        var f=GambitCombat.View(r).FirstOrDefault(x=>x.Health>0);
        return f is null?("none",0):(f.Intent,f.IntentAmount);
    }
    private static int[] AttackAmounts(GambitRun r,GambitCard c,GambitFoe f,int spent)
    {
        if(c.Damage<=0)return [];
        int hits=GambitCards.Hits(c.Id),baseDamage=c.Damage+GambitClass.BonusDamage(r,c,spent)+GambitCards.Bonus(r,c,f);
        int perHit=r.Strength+Relic(r,0);
        return Enumerable.Range(0,hits).Select(i=>GambitStatusRules.AttackDamage(baseDamage/hits+(i<baseDamage%hits?1:0)+perHit,r.Weak,f.Vulnerable)).ToArray();
    }
    private static void ResolveHits(GambitFoe f,int[] amounts,bool phantom)
    {
        foreach(int amount in amounts)GambitCombat.Damage(f,amount);
        if(phantom)foreach(int amount in amounts)GambitCombat.Damage(f,amount);
    }
    // A copy is used for a full end-turn forecast; the saved RNG and deck are never advanced.
    public static GambitEndPreview? PreviewEnd(GambitRun r)
    {
        if(r.Phase!="battle")return null;
        var copy=r.Copy();GambitCombat.Prepare(copy);End(copy);
        return new(copy.Health,Math.Max(0,r.Health-copy.Health),copy.Phase);
    }
    public static GambitCardPreview[] Preview(GambitRun r)
    {
        if(r.Phase!="battle")return [];
        if(r.Foes.Count==0){r=r.Copy();GambitCombat.Prepare(r);}
        return r.Hand.Select((id,i)=>{
            var c=GambitCards.Effective(id);int spent=GambitClass.Cards[GambitCards.Index(id)].Kind=="spend"&&c.Hero==r.Hero?r.ClassResource:0;
            var targets=GambitCombat.Living(r).Select(f=>{
                var copy=f.Copy();int[] amounts=AttackAmounts(r,c,f,spent);
                if(c.Damage>0&&c.Special=="mirrorbreak")copy.Block=0;
                ResolveHits(copy,amounts,GambitRelics.Phantom(r,c));
                return new GambitDamagePreview(f.Slot,f.Health-copy.Health,f.Block-copy.Block);
            }).ToArray();
            return new GambitCardPreview(i,GambitRelics.Cost(r,c),targets);
        }).ToArray();
    }
    private static void Play(GambitRun r,int i,int target)
    {
        if(i<0||i>=r.Hand.Count)throw new ArgumentException("Invalid card.");
        int id=r.Hand[i];var c=GambitCards.Effective(id);int cost=GambitRelics.Cost(r,c);
        if(r.Energy<cost)throw new ArgumentException("Not enough energy.");
        var living=GambitCombat.Living(r);
        var targets=Array.Empty<GambitFoe>();
        if(GambitCombat.Offensive(c))
        {
            if(GambitCombat.AllTargets(id))targets=living;
            else
            {
                var selected=target==-1?living.FirstOrDefault():living.FirstOrDefault(f=>f.Slot==target);
                if(selected is null)throw new ArgumentException("Invalid target.");
                targets=[selected];
            }
        }
        bool blood=GambitRelics.BloodAttack(r,c),phantom=GambitRelics.Phantom(r,c);
        int spent=GambitClass.BeginCard(r,c);
        r.Energy-=cost;r.Frost=0;r.Hand.RemoveAt(i);
        int reflected=0;
        foreach(var f in targets)
        {
            if(c.Damage>0){int[] amounts=AttackAmounts(r,c,f,spent);if(c.Special=="mirrorbreak"){f.Reflect=0;f.Block=0;}ResolveHits(f,amounts,phantom);if(amounts.Any(n=>n>0))reflected+=GambitEnemyBrain.ConsumeReflection(f);}
            if(f.Health==0)continue;
            GambitStatusRules.ApplyFoe(f,c.Poison>0?c.Poison+Relic(r,5):0,c.Weak,c.Vulnerable);
        }
        if(c.Block>0)r.Block=Math.Min(10000,r.Block+c.Block);
        if(c.Heal>0)r.Health=Math.Min(r.MaxHealth,r.Health+c.Heal);
        r.Strength=Math.Min(10000,r.Strength+c.Strength);r.Energy=Math.Min(100,r.Energy+c.Energy);
        GambitClass.FinishCard(r,c,target,spent);GambitCards.Finish(r,c);
        // Resolve draws before moving the currently resolving card to its destination.
        DrawCards(r,c.Draw);
        if(GambitCards.IsPower(id))r.Powers.Add(id);else if(c.Exhaust>0)r.Exhausted.Add(id);else r.Discard.Add(id);
        r.Played++;r.CardsThisTurn=Math.Min(100,r.CardsThisTurn+1);
        if(reflected>0){int absorbed=Math.Min(r.Block,reflected);r.Block-=absorbed;GambitRelics.DamagePlayer(r,reflected-absorbed);Log(r,"reflection:"+reflected);}
        if(r.Health>0)GambitRelics.CardPlayed(r,c,blood,phantom);
        Log(r,"targets:"+string.Join(",",targets.Select(f=>f.Slot)));Log(r,"card:"+id);
        GambitCombat.Sync(r);if(r.Health==0){r.Phase="lost";return;}if(r.EnemyHealth==0)WinBattle(r);
    }
    private static void End(GambitRun r)
    {
        GambitClass.ClearEvent(r);
        var actors=new List<int>();
        Log(r,"actors:");
        // Freeze the exact displayed plans before poison, support or summons change the board.
        var plans=GambitCombat.Living(r).Select(f=>(Foe:f,Plan:GambitEnemyBrain.Plan(r,f))).ToArray();
        r.Frost=0;
        foreach(var f in GambitCombat.Living(r))
        {
            GambitStatusRules.TickPoison(f);
        }
        GambitCombat.Sync(r);if(r.EnemyHealth==0){WinBattle(r);return;}
        GambitStatusRules.TickPlayerPoison(r);if(r.Health==0){r.Phase="lost";return;}
        // Expire old defense together so protection from an earlier ally is not erased by a later action.
        foreach(var f in GambitCombat.Living(r)){f.Block=0;f.Reflect=0;}
        foreach(var (f,plan) in plans)
        {
            if(f.Health<=0)continue;
            if(!GambitEnemyBrain.IsAttack(plan.Kind)){GambitEnemyBrain.Support(r,f,plan);continue;}
            actors.Add(f.Slot);Log(r,"actors:"+string.Join(",",actors));
            for(int hit=0;hit<plan.Hits&&f.Health>0;hit++)
            {
                int n=plan.Amount,absorbed=Math.Min(r.Block,n);r.Block-=absorbed;GambitClass.Absorbed(r,absorbed);int damage=n-absorbed;
                GambitRelics.DamagePlayer(r,damage);
                if(damage>0&&Relic(r,8)>0)GambitCombat.Damage(f,Relic(r,8));
                if(r.Health==0){GambitCombat.Sync(r);r.Phase="lost";return;}
            }
            GambitEnemyBrain.ApplyDebuff(r,plan);
        }
        GambitRelics.EndTurn(r);
        // The fixed end-turn relic strikes the first surviving foe, not every member.
        var first=GambitCombat.Living(r).FirstOrDefault();
        if(first is not null)first.Health=Math.Max(0,first.Health-Relic(r,9));
        GambitCombat.Sync(r);if(r.EnemyHealth==0){WinBattle(r);return;}
        GambitStatusRules.Expire(r);
        GambitCombat.Sync(r);
        r.Discard.AddRange(r.Hand.Where(id=>!GambitCards.Retains(id)));r.Hand.RemoveAll(id=>!GambitCards.Retains(id));r.Turn++;if(r.Turn>9999){r.Phase="lost";return;}r.Energy=3;r.Block=GambitRelics.NextBlock(r);r.RetainBlock=false;r.FirstAttackUsed=false;r.CardsThisTurn=0;GambitCards.StartTurnPowers(r);DrawCards(r,5);
    }
    private static void Upgrade(GambitRun r,int i)
    {
        if(i<0||i>=r.Deck.Count||GambitCards.Upgraded(r.Deck[i]))throw new ArgumentException("Invalid upgrade.");r.Deck[i]+=80;
    }
    public static GambitProgress Apply(GambitProgress p,string action,int value,int hero,int difficulty,int starter,uint seed,int target=-1)
    {
        if(!Valid(p))throw new ArgumentException("Invalid save.");
        if(action=="start")
        {
            if(p.Run is {Phase:not ("won" or "lost")})throw new ArgumentException("Finish or abandon the current run first.");
            return p with {Revision=p.Revision+1,Run=Start(hero,difficulty,starter,seed),Runs=p.Runs+1};
        }
        var r=p.Run?.Copy()??throw new ArgumentException("No run.");
        if(r.Phase is "won" or "lost")throw new ArgumentException("Run ended.");
        GambitMap.Prepare(r);GambitCombat.Prepare(r);
        int beforeBattles=r.Victories,beforeCards=r.Played;
        switch(action)
        {
            case "abandon":r.Phase="lost";r.ShopRelic=-1;r.Routes.Clear();break;
            case "route" when r.Phase=="route":Enter(r,value);break;
            case "routeNode" when r.Phase=="route":Enter(r,Array.FindIndex(GambitMap.Choices(r),n=>n.Id==value));break;
            case "play" when r.Phase=="battle":Play(r,value,target);break;
            case "end" when r.Phase=="battle":End(r);break;
            case "reward" when r.Phase=="reward":
                if(value>=0){if(value>=r.Offers.Count||r.Deck.Count>=60)throw new ArgumentException("Invalid reward.");r.Deck.Add(r.Offers[value]);}
                ChooseRoute(r);break;
            case "leave" when r.Phase is "shop" or "rest" or "event":ChooseRoute(r);break;
            case "buy" when r.Phase=="shop":
                if(value<0||value>=r.Offers.Count||r.Gold<GambitWorld.Price(r,r.Offers[value])||r.Deck.Count>=60)throw new ArgumentException("Invalid purchase.");r.Gold-=GambitWorld.Price(r,r.Offers[value]);r.Deck.Add(r.Offers[value]);r.Offers.RemoveAt(value);break;
            case "buyRelic" when GambitWorld.BlackMarket(r):
                if(r.ShopRelic<50||value!=r.ShopRelic||r.Gold<GambitWorld.RelicPrice||r.Relics.Count>=8)throw new ArgumentException("Invalid relic purchase.");
                r.Gold-=GambitWorld.RelicPrice;r.Relics.Add(r.ShopRelic);r.ShopRelic=-1;break;
            case "remove" when r.Phase=="shop":
                if(value<0||value>=r.Deck.Count||r.Gold<GambitWorld.RemovePrice(r)||r.Deck.Count<=5)throw new ArgumentException("Invalid removal.");r.Gold-=GambitWorld.RemovePrice(r);r.Deck.RemoveAt(value);r.Removals=Math.Min(60,r.Removals+1);break;
            case "heal" when r.Phase=="rest":r.Health=Math.Min(r.MaxHealth,r.Health+20);ChooseRoute(r);break;
            case "upgrade" when r.Phase=="rest":Upgrade(r,value);ChooseRoute(r);break;
            case "event" when r.Phase=="event":
                if(GambitWorld.IsExpandedEvent(r)){if(GambitWorld.Resolve(r,value,n=>Next(r,n,GambitRandomStream.Event),()=>AwardRelic(r)))StartBattle(r,"elite");else ChooseRoute(r);break;}
                if(r.Event<0)throw new ArgumentException("Invalid event.");
                if(value is <0 or >1)throw new ArgumentException("Invalid event choice.");
                if(value==0){r.Health=Math.Min(r.MaxHealth,r.Health+10+(r.Event%5));}
                else {if(r.Health<=8)throw new ArgumentException("Not enough health.");r.Health-=8;switch(GambitCatalog.Events[r.Event].Kind){case 0:r.MaxHealth=Math.Min(200,r.MaxHealth+6);r.Health=Math.Min(r.MaxHealth,r.Health+6);break;case 1:r.Gold+=30+r.Event;break;case 2:AwardRelic(r);break;default:if(r.Deck.Count<60){var pool=GambitCatalog.Cards.Where(c=>c.Hero==r.Hero&&c.Rarity!="common").ToArray();r.Deck.Add(pool[Next(r,pool.Length)].Id);}break;}}
                ChooseRoute(r);break;
            default:throw new ArgumentException("Action unavailable.");
        }
        bool won=r.Phase=="won";var candidate=p with {Revision=p.Revision+1,Run=r,Battles=p.Battles+r.Victories-beforeBattles,CardsPlayed=p.CardsPlayed+r.Played-beforeCards,Wins=p.Wins+(won?1:0),BestDifficulty=won?Math.Max(p.BestDifficulty,r.Difficulty):p.BestDifficulty};
        if(!Valid(candidate))throw new ArgumentException("Run limit reached.");return candidate;
    }
}