namespace BlackjackCasino.Core.Gambit;

public sealed class GambitRun
{
    public bool Story {get;set;}
    public int BalanceVersion {get;set;}
    public int GauntletStage {get;set;}
    public int GauntletCleared {get;set;}
    public int GauntletCards {get;set;}
    public bool GauntletHealed {get;set;}
    public string GauntletOutcome {get;set;}="";
    public long GoldSpentInRun {get;set;}
    public bool CareerTracked {get;set;}
    public int LastWinHp {get;set;}
    public int LegacyVersion {get;set;}
    public int Challenge {get;set;}=-1;
    public int BattleDamage {get;set;}
    public List<int> GuardiansWon {get;set;}=[];
    public string DeathCause {get;set;}="";
    public long ActiveSeconds {get;set;}
    public int Hero {get;set;}
    public int Difficulty {get;set;}
    public int Starter {get;set;}
    public int ClassVersion {get;set;}
    public int ArchetypeTriggers {get;set;}
    public int ArchetypeTarget {get;set;}=-1;
    public uint Seed {get;set;}
    public int RngVersion {get;set;}
    public uint ShuffleState {get;set;}
    public uint LootState {get;set;}
    public uint EncounterState {get;set;}
    public uint EventState {get;set;}
    public int Removals {get;set;}
    public int WorldVersion {get;set;}
    public List<int> SeenEvents {get;set;}=[];
    public int MerchantKind {get;set;}=-1;
    public int ShopSaleCard {get;set;}=-1;
    public bool ShopRefreshed {get;set;}
    public bool ShopHealed {get;set;}
    public bool ShopUpgraded {get;set;}
    public int ShopRelic {get;set;}=-1;
    public int EquipmentVersion {get;set;}
    public int EncounterVersion {get;set;}
    public int FormationId {get;set;}=-1;
    public int TimeDebt {get;set;}
    public int GambitPenalty {get;set;}
    public List<int> Potions {get;set;}=[];
    public List<int> ShopPotions {get;set;}=[];
    public int PendingRelic {get;set;}=-1;
    public int PendingRelicCost {get;set;}
    public int PendingPotion {get;set;}=-1;
    public int PendingPotionCost {get;set;}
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
    public string PendingKind {get;set;}="";
    public List<int> PendingCards {get;set;}=[];
    public List<GambitCombatEvent> CombatEvents {get;set;}=[];
    public int JournalOmitted {get;set;}
    public int Generated {get;set;}
    public int ChannelEnergy {get;set;}
    public int Echo {get;set;}
    public int Evasion {get;set;}
    public string Stance {get;set;}="neutral";
    public List<int> Relics {get;set;}=[];
    public List<int> Offers {get;set;}=[];
    public uint? MapSeed {get;set;}
    public int MapStart {get;set;}
    public List<string> MapInitialRoutes {get;set;}=[];
    public List<int> MapTrail {get;set;}=[];
    public List<string> Routes {get;set;}=[];
    public List<string> Path {get;set;}=[];
    public List<string> Log {get;set;}=[];
    public GambitRun Copy()=>new(){Story=Story,BalanceVersion=BalanceVersion,GauntletStage=GauntletStage,GauntletCleared=GauntletCleared,GauntletCards=GauntletCards,GauntletHealed=GauntletHealed,GauntletOutcome=GauntletOutcome,GoldSpentInRun=GoldSpentInRun,CareerTracked=CareerTracked,LastWinHp=LastWinHp,LegacyVersion=LegacyVersion,Challenge=Challenge,BattleDamage=BattleDamage,GuardiansWon=[..GuardiansWon],DeathCause=DeathCause,ActiveSeconds=ActiveSeconds,Hero=Hero,Difficulty=Difficulty,Starter=Starter,ClassVersion=ClassVersion,ArchetypeTriggers=ArchetypeTriggers,ArchetypeTarget=ArchetypeTarget,Seed=Seed,RngVersion=RngVersion,ShuffleState=ShuffleState,LootState=LootState,EncounterState=EncounterState,EventState=EventState,Removals=Removals,WorldVersion=WorldVersion,SeenEvents=[..SeenEvents],MerchantKind=MerchantKind,ShopSaleCard=ShopSaleCard,ShopRefreshed=ShopRefreshed,ShopHealed=ShopHealed,ShopUpgraded=ShopUpgraded,ShopRelic=ShopRelic,EquipmentVersion=EquipmentVersion,EncounterVersion=EncounterVersion,FormationId=FormationId,TimeDebt=TimeDebt,GambitPenalty=GambitPenalty,Potions=[..Potions],ShopPotions=[..ShopPotions],PendingRelic=PendingRelic,PendingRelicCost=PendingRelicCost,PendingPotion=PendingPotion,PendingPotionCost=PendingPotionCost,Act=Act,Room=Room,Phase=Phase,Health=Health,MaxHealth=MaxHealth,Gold=Gold,Energy=Energy,Block=Block,Strength=Strength,Weak=Weak,PlayerPoison=PlayerPoison,Frost=Frost,CardsThisTurn=CardsThisTurn,FirstAttackUsed=FirstAttackUsed,PhantomUsed=PhantomUsed,PhoenixUsed=PhoenixUsed,RetainBlock=RetainBlock,RelicCards=RelicCards,ClassResource=ClassResource,Reagent=Reagent,ClassEvent=ClassEvent,ClassEventAmount=ClassEventAmount,Turn=Turn,Enemy=Enemy,EnemyHealth=EnemyHealth,EnemyMaxHealth=EnemyMaxHealth,EnemyBlock=EnemyBlock,EnemyPoison=EnemyPoison,EnemyWeak=EnemyWeak,EnemyVulnerable=EnemyVulnerable,Foes=Foes.Select(f=>f.Copy()).ToList(),Event=Event,Elite=Elite,Victories=Victories,Played=Played,Deck=[..Deck],Hand=[..Hand],Draw=[..Draw],Discard=[..Discard],Exhausted=[..Exhausted],Powers=[..Powers],PendingKind=PendingKind,PendingCards=[..PendingCards],CombatEvents=[..CombatEvents],JournalOmitted=JournalOmitted,Generated=Generated,ChannelEnergy=ChannelEnergy,Echo=Echo,Evasion=Evasion,Stance=Stance,Relics=[..Relics],Offers=[..Offers],MapSeed=MapSeed,MapStart=MapStart,MapInitialRoutes=[..MapInitialRoutes],MapTrail=[..MapTrail],Routes=[..Routes],Path=[..Path],Log=[..Log]};
}
public sealed record GambitProgress
{
    public GambitCareer Career {get;init;}=new();
    public long Revision {get;init;}
    public GambitRun? Run {get;init;}
    public long Runs {get;init;}
    public long Wins {get;init;}
    public int BestDifficulty {get;init;}=-1;
    public long Battles {get;init;}
    public long CardsPlayed {get;init;}
}
public sealed record GambitPlayerForecast(int Health,int Block,int Energy,int Strength,int Weak,int PlayerPoison,int Frost,int ChannelEnergy,int Echo,int Evasion,int ClassResource,string Reagent,string Stance,int ArchetypeTriggers,int DrawCount,int DiscardCount,int ExhaustedCount,int PowersCount,string Phase);
public sealed record GambitFoeForecast(int Slot,int Health,int Block,int Poison,int Weak,int Vulnerable,int Power,int Reflect,int Ward,string Intent="",int IntentAmount=0,int IntentExtra=0,int IntentHits=1);
public sealed record GambitDamagePreview(int Slot,int HealthLoss,int BlockLoss,int PoisonDelta=0,int WeakDelta=0,int VulnerableDelta=0,int PlayerHealthDelta=0,int PlayerBlockDelta=0,int PlayerEnergyDelta=0,GambitPlayerForecast? Player=null,GambitFoeForecast[]? Foes=null);
public sealed record GambitEndPreview(int Health,int HealthLoss,string Phase);
public sealed record GambitCardPreview(int HandIndex,int Cost,GambitDamagePreview[] Targets,bool Playable=true,string Reason="");
public static class Gambit
{
    private static readonly string[] Rooms=["battle","elite","event","shop","rest","cache","shrine","forge","blackmarket","rift"];
    private static readonly string[] Phases=["route","battle","event","shop","rest","reward","won","lost"];
    private static int Next(GambitRun r,int n,GambitRandomStream stream=GambitRandomStream.Loot)=>GambitRandom.Next(r,n,stream);
    private static int Relic(GambitRun r,int kind)=>r.Relics.Where(i=>GambitCatalog.Relics[i].Effect==kind).Sum(i=>GambitCatalog.Relics[i].Value);
    private static void Log(GambitRun r,string value){r.Log.Add(value);if(r.Log.Count>12)r.Log.RemoveAt(0);}
    private static void Shuffle(GambitRun r,List<int> list){for(int i=list.Count-1;i>0;i--){int j=Next(r,i+1,GambitRandomStream.Shuffle);(list[i],list[j])=(list[j],list[i]);}}
    private static bool CardId(int i)=>GambitCards.Valid(i);
    private static void Refill(GambitRun r){if(r.Draw.Count==0){r.Draw=[..r.Discard];r.Discard.Clear();Shuffle(r,r.Draw);}}
    private static void DrawCards(GambitRun r,int amount)
    {
        while(amount-->0&&r.Hand.Count<12)
        {
            Refill(r);
            if(r.Draw.Count==0)break;
            int last=r.Draw[^1];r.Draw.RemoveAt(r.Draw.Count-1);r.Hand.Add(last);GambitMechanics.Record(r,"draw",card:last);
        }
    }
    public static bool Valid(GambitProgress? p)
    {
        if(p is null||!GambitLegacy.Valid(p.Career)||p.Revision<0||p.Revision>=long.MaxValue-1||p.Runs<0||p.Wins<0||p.Wins>p.Runs||p.Battles<0||p.CardsPlayed<0||p.BestDifficulty is < -1 or >7)return false;
        if(p.Run is not { } r)return true;
        return GambitEndgame.Valid(r)&&GambitLegacy.ValidRun(r)&&GambitArchetypes.Valid(r)&&r.ArchetypeTarget is >=-1 and <=2&&GambitMechanics.Valid(r)&&r.RngVersion is 0 or 1&&r.Removals is >=0 and <=60&&r.Exhausted is {Count:<=GambitMechanics.MaxPile}&&r.Exhausted.All(CardId)&&r.Powers is {Count:<=GambitMechanics.MaxPile}&&r.Powers.All(GambitCards.IsPower)&&r.Hero is >=0 and <4&&r.Difficulty is >=0 and <=7&&r.Starter is >=0 and <3&&r.Act is >=1 and <=3&&r.Room>=0&&r.Room<=GambitWorld.Depth(r)&&Phases.Contains(r.Phase)&&r.MaxHealth is >0 and <=200&&r.Health>=0&&r.Health<=r.MaxHealth&&r.Gold is >=0 and <=100000&&r.Energy is >=0 and <=100&&r.Block is >=0 and <=10000&&r.Strength is >=0 and <=10000&&r.Weak is >=0 and <=100&&r.Turn is >=0 and <=10000&&r.Enemy>=-1&&r.Enemy<GambitCatalog.Enemies.Length&&r.EnemyHealth>=0&&r.EnemyHealth<=r.EnemyMaxHealth&&r.EnemyMaxHealth<=10000&&r.EnemyBlock is >=0 and <=10000&&r.EnemyPoison is >=0 and <=10000&&r.EnemyWeak is >=0 and <=100&&r.EnemyVulnerable is >=0 and <=100&&r.Event is >=-1 and <20&&r.Deck is {Count:>=1 and <=60}&&r.Deck.All(GambitMechanics.DeckCard)&&r.Hand is {Count:<=12}&&r.Hand.All(CardId)&&r.Draw is {Count:<=GambitMechanics.MaxPile}&&r.Draw.All(CardId)&&r.Discard is {Count:<=GambitMechanics.MaxPile}&&r.Discard.All(CardId)&&r.Relics is not null&&r.Relics.Count<=GambitLegacy.Cap(r)&&r.Relics.All(x=>x>=0&&x<GambitCatalog.Relics.Length)&&r.Relics.Distinct().Count()==r.Relics.Count&&r.Offers is {Count:<=4}&&r.Offers.All(GambitMechanics.Upgradeable)&&r.Routes is {Count:<=3}&&r.Routes.All(x=>Rooms.Contains(x)||x=="boss")&&r.Path is {Count:<=24}&&r.Path.All(x=>Rooms.Contains(x)||x=="boss")&&r.Log is {Count:<=12}&&r.Log.All(x=>x is not null&&x.Length<=100)&&r.Victories>=0&&r.Victories<=GambitWorld.Total(r)&&r.Played>=0&&GambitMap.Valid(r)&&GambitCombat.Valid(r)&&GambitClass.Valid(r)&&GambitEnemyBrain.Valid(r)&&r.RelicCards is >=0 and <5&&GambitWorld.Valid(r)&&GambitEquipment.Valid(r)&&GambitEncounters.Valid(r);
    }
    public static GambitRun Start(int hero,int difficulty,int starter,uint seed,bool legacy=false,int challenge=-1,bool alternate=false)
    {
        if(hero<0||hero>=4||difficulty<0||difficulty>7||starter<0||starter>2)throw new ArgumentException("Invalid hero, difficulty or deck.");
        var r=new GambitRun{Hero=hero,Difficulty=difficulty,Starter=starter,Seed=seed,MapSeed=seed,WorldVersion=GambitWorld.CurrentVersion,Health=GambitCatalog.Heroes[hero].Health,MaxHealth=GambitCatalog.Heroes[hero].Health};
        GambitRandom.Initialize(r,seed);r.ClassVersion=GambitArchetypes.CurrentVersion;r.EquipmentVersion=GambitEquipment.Version;r.EncounterVersion=GambitEncounters.Version;r.BalanceVersion=legacy?GambitEndgame.Version:0;r.Deck=[..GambitEndgame.Archetype(r).Deck];if(legacy)GambitLegacy.Initialize(r,challenge,alternate);ChooseRoute(r);return r;
    }
    private static void ChooseRoute(GambitRun r)
    {
        r.Foes.Clear();GambitEncounters.Reset(r);r.Exhausted.Clear();r.Powers.Clear();GambitMechanics.ClearChoice(r);GambitArchetypes.StartTurn(r);r.ArchetypeTarget=-1;r.ShopRelic=-1;r.ShopPotions.Clear();GambitEconomy.ClearShop(r);GambitClass.Reset(r);GambitEnemyBrain.Reset(r);GambitRelics.ResetBattle(r);
        if(r.Room==GambitWorld.Depth(r)){if(r.Act==3){r.Phase="won";r.Routes.Clear();return;}r.Act++;r.Room=0;r.Health=Math.Min(r.MaxHealth,r.Health+(GambitLegacy.Tier(r,2)?6:12));}
        r.Phase="route";r.Offers.Clear();r.Routes=GambitMap.Choices(r).Select(n=>n.Kind).ToList();
    }
    private static void Enter(GambitRun r,int i)
    {
        var choices=GambitMap.Choices(r);
        if(i<0||i>=choices.Length)throw new ArgumentException("Invalid route.");
        var node=choices[i];string room=node.Kind;r.MapTrail.Add(node.Id);r.Room++;r.Path.Add(room);r.Routes.Clear();
        if(room is "battle" or "elite" or "boss")StartBattle(r,room);
        else if(room is "event" or "cache" or "shrine" or "forge" or "rift"){r.Phase="event";r.Event=room=="event"?GambitEconomy.NextEvent(r,n=>Next(r,n,GambitRandomStream.Event)):-1;}
        else if(room is "shop" or "blackmarket")
        {
            r.Phase="shop";GambitEconomy.Open(r,n=>Next(r,n,GambitRandomStream.Event));MakeOffers(r);GambitEconomy.SetSale(r);
            if(GambitEquipment.Active(r))GambitEquipment.Stock(r,n=>Next(r,n));
            else if(GambitWorld.BlackMarket(r))
            {
                var relics=GambitCatalog.Relics.Where(x=>x.Id>=50&&x.Id<58&&!r.Relics.Contains(x.Id)&&(x.Id!=55||r.Hero==3)).ToArray();
                r.ShopRelic=relics.Length>0?relics[Next(r,relics.Length)].Id:-1;
            }
        }
        else r.Phase="rest";
    }
    private static void StartBattle(GambitRun r,string room)
    {
            r.Phase="battle";r.Elite=room=="elite";GambitEncounters.Reset(r);if(r.EncounterVersion==0)r.Enemy=room=="boss"?24+(r.Act-1)*2+Next(r,2,GambitRandomStream.Encounter):(r.Act-1)*8+Next(r,8,GambitRandomStream.Encounter);
            // Opening encounters and bosses remain duels. Later encounters can form packs.
            int count=room=="boss"||r.Room==1?1:room=="elite"?2:r.Act==3&&r.Room>=3?3:2;
            GambitClass.Reset(r);GambitEnemyBrain.Reset(r);GambitRelics.ResetBattle(r);if(r.EncounterVersion==GambitEncounters.Version)GambitEncounters.Spawn(r,room,n=>Next(r,n,GambitRandomStream.Encounter));else GambitCombat.Spawn(r,r.Enemy,count,count>1?Next(r,8,GambitRandomStream.Encounter):0);r.Strength=Relic(r,7);r.Weak=0;r.Turn=1;r.Energy=3+Relic(r,6);r.Block=Relic(r,1);r.Hand.Clear();r.Discard.Clear();r.Exhausted.Clear();r.Powers.Clear();GambitMechanics.Reset(r);GambitArchetypes.StartBattle(r);r.BattleDamage=0;GambitEquipment.StartBattle(r);if(GambitLegacy.IsChallenge(r,0))r.Strength+=2;r.Draw=[..r.Deck];Shuffle(r,r.Draw);
            int opening=Math.Min(12,5+Relic(r,4)-(GambitLegacy.Tier(r,7)?1:0));
            foreach(int id in r.Draw.Where(id=>GambitMechanics.Rule(id).Innate).Take(opening).ToArray()){r.Draw.Remove(id);r.Hand.Add(id);GambitMechanics.Record(r,"innate",card:id);}
            DrawCards(r,opening-r.Hand.Count);r.Log.Clear();GambitMechanics.Record(r,"encounter",amount:r.Foes.Count);
    }
    private static void MakeOffers(GambitRun r,int[]? excluded=null)
    {
        r.Offers.Clear();
        bool shop=r.Phase=="shop",boss=!shop&&(GambitEndgame.Active(r)?GambitEndgame.Kind(r.GauntletStage)=="boss":r.Room==GambitWorld.Depth(r)),elite=!shop&&r.Elite;
        int count=shop&&(GambitEconomy.Active(r)||GambitRelics.Has(r,53)||GambitWorld.BlackMarket(r))?4:3;
        for(int i=0;i<count;i++)
        {
            bool rare=(boss&&i==0)||(shop&&i==3&&(!GambitEconomy.Active(r)||r.MerchantKind==0||GambitRelics.Has(r,53)||GambitWorld.BlackMarket(r)))||(GambitWorld.BlackMarket(r)&&i<2);
            var pool=GambitCatalog.Cards.Where(c=>c.Hero==r.Hero&&!r.Offers.Contains(c.Id)&&(excluded==null||!excluded.Contains(c.Id))&&(!rare||c.Rarity is "rare" or "legendary")).ToArray();
            if(shop&&GambitEconomy.Active(r)&&i==0){var specialty=pool.Where(c=>GambitEconomy.FitsSpecialty(r,c)).ToArray();if(specialty.Length>0)pool=specialty;}
            int roll=Next(r,pool.Sum(c=>GambitArchetypes.RewardWeight(r,c,GambitCards.Weight(c,elite,boss))));
            foreach(var c in pool){roll-=GambitArchetypes.RewardWeight(r,c,GambitCards.Weight(c,elite,boss));if(roll<0){r.Offers.Add(c.Id);break;}}
        }
    }
    private static void AwardRelic(GambitRun r)
    {
        if(GambitEquipment.Active(r)){GambitEquipment.OfferRelic(r,GambitEquipment.RollRelic(r,n=>Next(r,n),r.Elite||r.Room==GambitWorld.Depth(r)));return;}
        if(r.Relics.Count>=8)return;
        var available=Enumerable.Range(0,58).Where(i=>!r.Relics.Contains(i)&&(i!=55||r.Hero==3)).ToArray();
        int roll=Next(r,available.Sum(GambitRelicsWeight));
        foreach(int id in available){roll-=GambitRelicsWeight(id);if(roll<0){r.Relics.Add(id);return;}}
    }
    private static int GambitRelicsWeight(int id)=>id>=50?5:12-(id%5)*2;
    private static int BattleGold(GambitRun r,int bonus)
    {
        if(GambitLegacy.IsChallenge(r,3)&&!r.Elite&&!GambitEncounters.IsBoss(r.Enemy))return 0;
        int gold=GambitEconomy.VictoryGold(r)+bonus+Relic(r,3);return GambitLegacy.Tier(r,7)?gold*3/4:gold;
    }
    private static void WinBattle(GambitRun r)
    {
        r.LastWinHp=r.Health;if(GambitEndgame.Active(r)){r.GauntletCleared++;GambitMechanics.ClearChoice(r);GambitMechanics.Record(r,"victory");r.Phase="reward";r.Offers.Clear();r.Hand.Clear();r.Draw.Clear();r.Discard.Clear();r.Health=Math.Min(r.MaxHealth,r.Health+4);if(r.GauntletStage<GambitEndgame.MaxStage){MakeOffers(r);if(r.GauntletStage%3==0)AwardRelic(r);}Log(r,"victory");return;}r.Victories++;if(GambitEncounters.IsBoss(r.Enemy)&&!r.GuardiansWon.Contains(r.Enemy)&&r.GuardiansWon.Count<3)r.GuardiansWon.Add(r.Enemy);GambitMechanics.ClearChoice(r);GambitMechanics.Record(r,"victory");
        if(r.Act==3&&r.Room==GambitWorld.Depth(r)){r.Phase="reward";r.Offers.Clear();if(GambitEndgame.Balanced(r)&&r.Challenge<0){MakeOffers(r);AwardRelic(r);}r.Hand.Clear();r.Draw.Clear();r.Discard.Clear();Log(r,"victory");return;}
        r.Health=Math.Min(r.MaxHealth,r.Health+Relic(r,2));r.Gold=Math.Min(100000,r.Gold+BattleGold(r,Next(r,9)));
        if(r.Elite||r.Room==GambitWorld.Depth(r)||Next(r,4)==0)AwardRelic(r);
        r.Phase="reward";if(GambitEquipment.Active(r)&&Next(r,r.Elite?2:3)==0)GambitEquipment.OfferPotion(r,Next(r,GambitEquipment.Potions.Length));MakeOffers(r);r.Hand.Clear();r.Draw.Clear();r.Discard.Clear();Log(r,"victory");
    }
    public static (string Kind,int Amount) Intent(GambitRun r)
    {
        var f=GambitCombat.View(r).FirstOrDefault(x=>x.Health>0);
        return f is null?("none",0):(f.Intent,f.IntentAmount);
    }
    private static int[] AttackAmounts(GambitRun r,GambitCard c,GambitFoe f,int spent,int x=1)
    {
        if(c.Damage<=0)return [];
        int hits=GambitCards.Hits(c.Id)*x,baseDamage=(GambitMechanics.Rule(c.Id).XCost?(c.Damage*x+2)/3:c.Damage)+GambitClass.BonusDamage(r,c,spent)+GambitCards.Bonus(r,c,f)+GambitArchetypes.AttackBonus(r,c,spent);
        int perHit=r.Strength+Relic(r,0);
        return Enumerable.Range(0,hits).Select(i=>GambitStatusRules.AttackDamage(GambitMechanics.StanceDamage(r,baseDamage/hits+(i<baseDamage%hits?1:0)+perHit),r.Weak,f.Vulnerable)).ToArray();
    }
    private static void ResolveHits(GambitRun r,GambitFoe f,int id,int[] amounts,int repeats)
    {
        for(int repeat=0;repeat<repeats;repeat++)
        foreach(int amount in amounts)
        {
            if(f.Health<=0)break;
            int hp=f.Health,block=f.Block,ward=f.Ward;GambitCombat.Damage(f,amount);
            if(ward>f.Ward)GambitMechanics.Record(r,"ward",f.Slot,id,ward-f.Ward);
            GambitMechanics.Record(r,"hit",f.Slot,id,hp-f.Health,block-f.Block);
        }
    }
    // A copy is used for a full end-turn forecast; the saved RNG and deck are never advanced.
    public static GambitEndPreview? PreviewEnd(GambitRun r)
    {
        if(r.Phase!="battle"||r.PendingKind!="")return null;
        var copy=r.Copy();copy.CombatEvents.Clear();GambitCombat.Prepare(copy);End(copy);
        return new(copy.Health,Math.Max(0,r.Health-copy.Health),copy.Phase);
    }
    public static GambitCardPreview[] Preview(GambitRun r)
    {
        if(r.Phase!="battle"||r.PendingKind!="")return [];
        if(r.Foes.Count==0){r=r.Copy();GambitCombat.Prepare(r);}
        return r.Hand.Select((id,i)=>{
            var c=GambitEndgame.Card(r,id);int cost=GambitMechanics.Cost(r,id,c);
            bool playable=cost<=r.Energy&&!GambitMechanics.Negative(id)&&r.CardsThisTurn<100;
            var targets=GambitCombat.Living(r).Select(f=>{
                if(!playable)return new GambitDamagePreview(f.Slot,0,0);
                var copy=r.Copy();copy.CombatEvents.Clear();Play(copy,i,f.Slot);var after=copy.Foes[f.Slot];
                return new GambitDamagePreview(f.Slot,f.Health-after.Health,f.Block-after.Block,after.Poison-f.Poison,after.Weak-f.Weak,after.Vulnerable-f.Vulnerable,copy.Health-r.Health,copy.Block-r.Block,copy.Energy-r.Energy,
                    new(copy.Health,copy.Block,copy.Energy,copy.Strength,copy.Weak,copy.PlayerPoison,copy.Frost,copy.ChannelEnergy,copy.Echo,copy.Evasion,copy.ClassResource,copy.Reagent,copy.Stance,copy.ArchetypeTriggers,copy.Draw.Count,copy.Discard.Count,copy.Exhausted.Count,copy.Powers.Count,copy.Phase),
                    GambitCombat.View(copy).Select(x=>new GambitFoeForecast(x.Slot,x.Health,x.Block,x.Poison,x.Weak,x.Vulnerable,x.Power,x.Reflect,x.Ward,x.Intent,x.IntentAmount,x.IntentExtra,x.IntentHits)).ToArray());
            }).ToArray();
            return new GambitCardPreview(i,cost,targets,playable,GambitMechanics.Negative(id)?"unplayable":r.CardsThisTurn>=100?"turnLimit":playable?"":"energy");
        }).ToArray();
    }
    private static void Play(GambitRun r,int i,int target)
    {
        if(i<0||i>=r.Hand.Count||r.PendingKind!=""||r.CardsThisTurn>=100)throw new ArgumentException("Invalid card or turn limit.");
        int id=r.Hand[i];if(GambitMechanics.Negative(id))throw new ArgumentException("Unplayable card.");
        var c=GambitEndgame.Card(r,id);int cost=GambitMechanics.Cost(r,id,c),x=GambitMechanics.X(r,id);
        var rule=GambitMechanics.Rule(id);bool echo=r.Echo>0&&!rule.Echo&&!GambitCards.IsPower(id);int multiplier=echo?2:1;
        if(echo){r.Echo=0;GambitMechanics.Record(r,"echo",card:id);}
        int hpBefore=r.Health,blockBefore=r.Block,energyBefore=r.Energy;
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
        r.Energy-=cost;r.Frost=0;r.Hand.RemoveAt(i);GambitMechanics.Record(r,"play",card:id,amount:cost);
        int reflected=0;
        foreach(var f in targets)
        {
            if(c.Damage>0){int[] amounts=AttackAmounts(r,c,f,spent,x);if(c.Special=="mirrorbreak"){f.Reflect=0;f.Block=0;f.Ward=0;GambitMechanics.Record(r,"shatter",f.Slot,id);}ResolveHits(r,f,id,amounts,multiplier+(phantom?1:0));if(amounts.Any(n=>n>0))reflected+=GambitEnemyBrain.ConsumeReflection(f);}
            if(f.Health==0)continue;
            int poison=c.Poison>0?(c.Poison+Relic(r,5)+GambitArchetypes.PoisonBonus(r,c))*multiplier:0;
            if(rule.XCost)poison=poison*x/3;
            GambitStatusRules.ApplyFoe(f,poison,c.Weak*multiplier,c.Vulnerable*multiplier);
            if(poison>0)GambitMechanics.Record(r,"poisonApplied",f.Slot,id,poison);
            if(c.Weak>0)GambitMechanics.Record(r,"weakApplied",f.Slot,id,c.Weak*multiplier);
            if(c.Vulnerable>0)GambitMechanics.Record(r,"vulnerableApplied",f.Slot,id,c.Vulnerable*multiplier);
        }
        if(c.Block>0)r.Block=Math.Min(10000,r.Block+GambitMechanics.BlockGain(r,c.Block*multiplier));
        if(c.Heal>0)r.Health=Math.Min(r.MaxHealth,r.Health+c.Heal*multiplier);
        r.Strength=Math.Min(10000,r.Strength+c.Strength*multiplier);r.Energy=Math.Min(100,r.Energy+c.Energy*multiplier);
        r.ArchetypeTarget=target;GambitClass.FinishCard(r,c,target,spent);GambitCards.Finish(r,c);
        // Resolve draws before moving the currently resolving card to its destination.
        DrawCards(r,c.Draw*multiplier);
        GambitArchetypes.Finish(r,c,spent,n=>DrawCards(r,n));
        if(GambitCards.IsPower(id)){r.Powers.Add(id);GambitMechanics.Record(r,"power",card:id);}else if(c.Exhaust>0){r.Exhausted.Add(id);GambitMechanics.Record(r,"exhaust",card:id);}else r.Discard.Add(id);
        GambitMechanics.ApplyCard(r,id);
        r.Played++;r.CardsThisTurn=Math.Min(100,r.CardsThisTurn+1);
        if(reflected>0){int absorbed=Math.Min(r.Block,reflected);r.Block-=absorbed;GambitRelics.DamagePlayer(r,reflected-absorbed,"reflection");Log(r,"reflection:"+reflected);GambitMechanics.Record(r,"reflection",amount:reflected-absorbed,secondary:absorbed);}
        if(r.Health>0)GambitRelics.CardPlayed(r,c,blood,phantom);
        Log(r,"targets:"+string.Join(",",targets.Select(f=>f.Slot)));Log(r,"card:"+id);
        if(r.Health!=hpBefore)GambitMechanics.Record(r,"health",card:id,amount:r.Health-hpBefore);
        if(r.Block!=blockBefore)GambitMechanics.Record(r,"block",card:id,amount:r.Block-blockBefore);
        if(r.Energy!=energyBefore)GambitMechanics.Record(r,"energy",card:id,amount:r.Energy-energyBefore);
        GambitCombat.Sync(r);if(r.Health==0){r.Phase="lost";GambitMechanics.Record(r,"defeat");return;}if(r.EnemyHealth==0){WinBattle(r);return;}
        GambitMechanics.BeginChoice(r,id,n=>Next(r,n,GambitRandomStream.Shuffle),()=>Refill(r));
    }
    private static void End(GambitRun r)
    {
        if(r.PendingKind!="")throw new ArgumentException("Resolve the combat choice first.");
        GambitClass.ClearEvent(r);GambitMechanics.Record(r,"endTurn");
        var actors=new List<int>();
        Log(r,"actors:");
        // Freeze the exact displayed plans before poison, support or summons change the board.
        var plans=GambitCombat.Living(r).Select(f=>(Foe:f,Plan:GambitEnemyBrain.Plan(r,f))).ToArray();
        r.Frost=0;
        foreach(var f in GambitCombat.Living(r))
        {
            int hp=f.Health;GambitStatusRules.TickPoison(f);if(f.Health<hp)GambitMechanics.Record(r,"poisonTick",f.Slot,amount:hp-f.Health);
        }
        GambitCombat.Sync(r);if(r.EnemyHealth==0){WinBattle(r);return;}
        int beforePoison=r.Health;GambitStatusRules.TickPlayerPoison(r);if(r.Health!=beforePoison)GambitMechanics.Record(r,"poisonTick",amount:beforePoison-r.Health);
        GambitEquipment.BeforeEnemy(r);GambitEncounters.BeforeEnemy(r);
        int debts=r.Hand.Count(id=>id==GambitMechanics.Debt);if(debts>0){GambitRelics.DamagePlayer(r,2*debts,"curse");GambitMechanics.Record(r,"curseDamage",card:GambitMechanics.Debt,amount:2*debts);}
        if(r.Health==0){r.Phase="lost";GambitMechanics.Record(r,"defeat");return;}
        // Expire old defense together so protection from an earlier ally is not erased by a later action.
        foreach(var f in GambitCombat.Living(r)){f.Block=0;f.Reflect=0;}
        foreach(var (f,plan) in plans)
        {
            if(f.Health<=0)continue;
            if(!GambitEnemyBrain.IsAttack(plan.Kind)){GambitEnemyBrain.Support(r,f,plan);GambitMechanics.Record(r,"support",f.Slot,amount:plan.Amount,detail:plan.Kind);continue;}
            actors.Add(f.Slot);Log(r,"actors:"+string.Join(",",actors));
            bool connected=false;
            for(int hit=0;hit<plan.Hits&&f.Health>0;hit++)
            {
                int n=plan.Amount;if(r.Evasion>0){r.Evasion--;GambitMechanics.Record(r,"evade",f.Slot,amount:n);continue;}
                connected=true;int absorbed=Math.Min(r.Block,n);r.Block-=absorbed;GambitClass.Absorbed(r,absorbed);int damage=n-absorbed;
                GambitRelics.DamagePlayer(r,damage,"enemy:"+f.Enemy);GambitMechanics.Record(r,"enemyHit",f.Slot,amount:damage,secondary:absorbed,detail:plan.Kind);
                if(damage>0&&Relic(r,8)>0)GambitCombat.Damage(f,Relic(r,8));
                if(r.Health==0){GambitCombat.Sync(r);r.Phase="lost";GambitMechanics.Record(r,"defeat");return;}
            }
            if(!connected)continue;
            GambitEnemyBrain.ApplyDebuff(r,plan);
            if(r.Difficulty>=2){if(plan.Kind=="freeze")GambitMechanics.AddStatus(r,GambitMechanics.Dazed);else if(plan.Kind=="weaken"&&r.Act>=2)GambitMechanics.AddStatus(r,GambitMechanics.Wound);}
        }
        GambitRelics.EndTurn(r);GambitEquipment.EndTurn(r);
        // The fixed end-turn relic strikes the first surviving foe, not every member.
        var first=GambitCombat.Living(r).FirstOrDefault();
        if(first is not null)first.Health=Math.Max(0,first.Health-Relic(r,9));
        GambitCombat.Sync(r);if(r.EnemyHealth==0){WinBattle(r);return;}
        GambitStatusRules.Expire(r);
        GambitCombat.Sync(r);
        foreach(int id in r.Hand.Where(id=>!GambitCards.Retains(id)).ToArray())
        {
            if(GambitMechanics.Rule(id).Ethereal){r.Exhausted.Add(id);GambitMechanics.Record(r,"ethereal",card:id);}else r.Discard.Add(id);
        }
        r.Hand.RemoveAll(id=>!GambitCards.Retains(id));r.Turn++;if(r.Turn>9999){r.Phase="lost";return;}r.Energy=3;r.Block=GambitRelics.NextBlock(r);r.RetainBlock=false;r.FirstAttackUsed=false;r.CardsThisTurn=0;GambitCards.StartTurnPowers(r);GambitMechanics.StartTurn(r);GambitArchetypes.StartTurn(r);GambitEquipment.StartTurn(r);GambitEncounters.StartTurn(r);GambitMechanics.Record(r,"startTurn");DrawCards(r,5);
    }
    private static void Upgrade(GambitRun r,int i)
    {
        if(i<0||i>=r.Deck.Count||!GambitMechanics.Upgradeable(r.Deck[i]))throw new ArgumentException("Invalid upgrade.");r.Deck[i]+=80;
    }
    public static GambitProgress Apply(GambitProgress p,string action,int value,int hero,int difficulty,int starter,uint seed,int target=-1,bool legacy=false,int challenge=-1,bool alternate=false,int activeSeconds=0,bool enforceUnlocks=true)
    {
        if(!Valid(p))throw new ArgumentException("Invalid save.");
        if(action=="start")
        {
            if(p.Run is {Phase:not ("won" or "lost")})throw new ArgumentException("Finish or abandon the current run first.");
            if(legacy&&(hero<0||hero>=4||starter<0||starter>2||challenge is <-1 or >=6||challenge>=0&&difficulty!=0))throw new ArgumentException("Invalid campaign rules.");
            if(legacy&&enforceUnlocks&&challenge<0&&difficulty>GambitLegacy.Unlocked(p.Career,hero))throw new ArgumentException("Ascension locked.");
            if(legacy&&alternate&&(challenge>=0||GambitLegacy.Level(p.Career.Mastery[hero*3+starter].Xp)<3))throw new ArgumentException("Alternate deck locked.");
            if(legacy&&challenge>=0)seed=GambitLegacy.Challenges[challenge].Seed;
            var started=p with {Revision=p.Revision+1,Run=Start(hero,difficulty,starter,seed,legacy,challenge,alternate),Runs=p.Runs+1};
            return GambitLegacy.Advance(p,started,action,0);
        }
        var r=p.Run?.Copy()??throw new ArgumentException("No run.");
        if(action=="gauntletStart")
        {
            GambitEndgame.Begin(r,value);StartBattle(r,GambitEndgame.Kind(r.GauntletStage));
            var opened=GambitLegacy.Advance(p,p with {Revision=p.Revision+1,Run=r},action,activeSeconds);
            if(!Valid(opened))throw new ArgumentException("Invalid gauntlet state.");return opened;
        }
        if(r.Phase is "won" or "lost")throw new ArgumentException("Run ended.");
        GambitMap.Prepare(r);GambitCombat.Prepare(r);
        int beforeBattles=r.Victories,beforeCards=r.Played;
        if(GambitEquipment.Pending(r)&&action is not ("relicChoice" or "potionChoice" or "abandon"))throw new ArgumentException("Resolve equipment offer first.");
        switch(action)
        {
            case "gauntletHeal" when GambitEndgame.CanHeal(r):
                GambitLegacy.Spend(r,GambitEndgame.HealPrice(r));r.Health=Math.Min(r.MaxHealth,r.Health+12);r.GauntletHealed=true;break;
            case "gauntletRetire" when GambitEndgame.Active(r)&&r.Phase=="reward":
                r.GauntletOutcome=r.GauntletCleared==GambitEndgame.MaxStage?"completed":"retired";r.Phase="won";r.Offers.Clear();break;
            case "abandon":GambitEconomy.ClearShop(r);GambitEquipment.ClearPending(r);r.ShopPotions.Clear();GambitMechanics.ClearChoice(r);r.Phase="lost";r.ShopRelic=-1;r.Routes.Clear();break;
            case "route" when r.Phase=="route":Enter(r,value);break;
            case "routeNode" when r.Phase=="route":Enter(r,Array.FindIndex(GambitMap.Choices(r),n=>n.Id==value));break;
            case "play" when r.Phase=="battle"&&r.PendingKind=="":Play(r,value,target);break;
            case "choice" when r.Phase=="battle":GambitMechanics.Choose(r,value,n=>Next(r,n,GambitRandomStream.Shuffle));break;
            case "end" when r.Phase=="battle"&&r.PendingKind=="":End(r);break;
            case "reward" when r.Phase=="reward":
                if(value>=0){if(value>=r.Offers.Count||r.Deck.Count>=60)throw new ArgumentException("Invalid reward.");r.Deck.Add(r.Offers[value]);}
                if(GambitEndgame.Active(r))
                {
                    if(r.GauntletCleared==GambitEndgame.MaxStage){r.GauntletOutcome="completed";r.Phase="won";r.Offers.Clear();}
                    else {r.GauntletStage++;r.GauntletHealed=false;r.Offers.Clear();StartBattle(r,GambitEndgame.Kind(r.GauntletStage));}
                }
                else ChooseRoute(r);break;
            case "leave" when r.Phase is "shop" or "rest" or "event":ChooseRoute(r);break;
            case "buy" when r.Phase=="shop":
                if(value<0||value>=r.Offers.Count||r.Gold<GambitWorld.Price(r,r.Offers[value])||r.Deck.Count>=60)throw new ArgumentException("Invalid purchase.");GambitLegacy.Spend(r,GambitWorld.Price(r,r.Offers[value]));r.Deck.Add(r.Offers[value]);if(r.ShopSaleCard==r.Offers[value])r.ShopSaleCard=-1;r.Offers.RemoveAt(value);break;
            case "refreshShop" when GambitEconomy.CanRefresh(r):
                GambitLegacy.Spend(r,GambitEconomy.RefreshPrice(r));r.ShopRefreshed=true;var excluded=r.Offers.ToArray();MakeOffers(r,excluded);GambitEconomy.SetSale(r);break;
            case "shopHeal" when GambitEconomy.CanHeal(r):
                GambitLegacy.Spend(r,GambitEconomy.HealPrice(r));r.Health=Math.Min(r.MaxHealth,r.Health+GambitEconomy.HealAmount(r));r.ShopHealed=true;break;
            case "shopUpgrade" when GambitEconomy.CanUpgrade(r):
                Upgrade(r,value);GambitLegacy.Spend(r,GambitEconomy.UpgradePrice(r));r.ShopUpgraded=true;break;
            case "relicChoice":GambitEquipment.ChooseRelic(r,value);break;
            case "potionChoice":GambitEquipment.ChoosePotion(r,value);break;
            case "potion" when r.Phase=="battle":
                int usedPotion=value>=0&&value<r.Potions.Count?r.Potions[value]:-1;
                GambitEquipment.UsePotion(r,value,target,n=>DrawCards(r,n));Log(r,"potion:"+usedPotion);Log(r,"targets:"+target);GambitCombat.Sync(r);if(r.EnemyHealth==0)WinBattle(r);break;
            case "buyPotion" when r.Phase=="shop"&&GambitEquipment.Active(r):
                if(!r.ShopPotions.Contains(value)||r.Gold<GambitEquipment.PotionPrice(r,value))throw new ArgumentException("Invalid potion purchase.");GambitEquipment.OfferPotion(r,value,GambitEquipment.PotionPrice(r,value));break;
            case "discardPotion" when r.Phase is "battle" or "route" or "shop" or "rest" or "event" or "reward":
                if(r.PendingKind!=""||value<0||value>=r.Potions.Count)throw new ArgumentException("Invalid potion discard.");r.Potions.RemoveAt(value);break;
            case "buyRelic" when r.Phase=="shop"&&GambitEquipment.Active(r):
                if(value!=r.ShopRelic||!GambitEquipment.Eligible(r,value)||r.Gold<GambitEquipment.RelicPrice(r,value))throw new ArgumentException("Invalid relic purchase.");GambitEquipment.OfferRelic(r,value,GambitEquipment.RelicPrice(r,value));break;
            case "buyRelic" when GambitWorld.BlackMarket(r):
                if(r.ShopRelic<50||value!=r.ShopRelic||r.Gold<GambitWorld.RelicPrice||r.Relics.Count>=8)throw new ArgumentException("Invalid relic purchase.");
                GambitLegacy.Spend(r,GambitWorld.RelicPrice);r.Relics.Add(r.ShopRelic);r.ShopRelic=-1;break;
            case "remove" when r.Phase=="shop":
                if(value<0||value>=r.Deck.Count||r.Gold<GambitWorld.RemovePrice(r)||r.Deck.Count<=5)throw new ArgumentException("Invalid removal.");GambitLegacy.Spend(r,GambitWorld.RemovePrice(r));r.Deck.RemoveAt(value);r.Removals=Math.Min(60,r.Removals+1);break;
            case "heal" when r.Phase=="rest":r.Health=Math.Min(r.MaxHealth,r.Health+GambitEconomy.CampHeal(r));ChooseRoute(r);break;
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
        bool gauntlet=GambitEndgame.Active(p.Run!);if(gauntlet){r.GauntletCards+=r.Played-beforeCards;if(r.Phase=="lost")r.GauntletOutcome=action=="abandon"?(r.GauntletCleared==GambitEndgame.MaxStage?"completed":"retired"):"defeated";if(r.GauntletOutcome is "retired" or "completed")r.Phase="won";}
        bool won=r.Phase=="won"&&!gauntlet;var candidate=p with {Revision=p.Revision+1,Run=r,Battles=p.Battles+r.Victories-beforeBattles+Math.Max(0,r.GauntletCleared-p.Run!.GauntletCleared),CardsPlayed=p.CardsPlayed+r.Played-beforeCards,Wins=p.Wins+(won?1:0),BestDifficulty=won&&r.Challenge<0?Math.Max(p.BestDifficulty,r.Difficulty):p.BestDifficulty};
        if(!r.Story)candidate=GambitLegacy.Advance(p,candidate,action,activeSeconds);if(!Valid(candidate))throw new ArgumentException("Run limit reached.");return candidate;
    }
}