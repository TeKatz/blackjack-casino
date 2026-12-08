using BlackjackCasino.Core.Gambit;
using System.Globalization;

// Run with a seed count (default 10). All decisions call the actual native engine.
int samples=args.Length==0?10:int.Parse(args[0],CultureInfo.InvariantCulture);
if(samples<1||samples>10000)throw new ArgumentOutOfRangeException(nameof(samples));
int errors=0;
string mode=args.Length>2?args[2]:"campaign";
if(mode is not ("campaign" or "gauntlet" or "trials"))throw new ArgumentException("Unknown simulation mode.");
string policy=args.Length>1?args[1]:"balanced";
if(policy is not ("balanced" or "aggressive" or "defensive"))throw new ArgumentException("Unknown policy.");
if(mode!="campaign")return Extras(samples,policy,mode);
Console.WriteLine("policy,hero,starter,difficulty,samples,wins,losses,capped,errors,averageBattles,averageCards,averageRemainingHp");
for(int hero=0;hero<4;hero++)
for(int starter=0;starter<3;starter++)
for(int difficulty=0;difficulty<8;difficulty++)
{
    int wins=0,losses=0,capped=0,failed=0;long battles=0,cards=0,hp=0;
    for(uint seed=0;seed<(uint)samples;seed++)
    {
        try
        {
            var p=Gambit.Apply(new(),"start",-1,hero,difficulty,starter,seed,legacy:true,enforceUnlocks:false);
            int steps=0;
            while(p.Run is {Phase:not ("won" or "lost")}&&steps++<3000)p=Decide(p,policy);
            var r=p.Run!;
            if(r.Phase=="won")wins++;else if(r.Phase=="lost")losses++;else capped++;
            battles+=r.Victories;cards+=r.Played;hp+=r.Health;
        }
        catch(ArgumentException e){failed++;Console.Error.WriteLine($"hero={hero}, starter={starter}, difficulty={difficulty}, seed={seed}: {e.Message}");}
        catch(InvalidOperationException e){failed++;Console.Error.WriteLine($"hero={hero}, starter={starter}, difficulty={difficulty}, seed={seed}: {e.Message}");}
    }
    errors+=failed;
    int completed=Math.Max(1,samples-failed);
    Console.WriteLine(FormattableString.Invariant( $"{policy},{hero},{starter},{difficulty+1},{samples},{wins},{losses},{capped},{failed},{(double)battles/completed:F2},{(double)cards/completed:F2},{(double)hp/completed:F2}"));
}
return errors==0?0:1;

static int Extras(int samples,string policy,string mode)
{
    Console.WriteLine("mode,policy,hero,starter,trial,sample,campaignWon,gauntletCleared,gauntletWon,capped,errors");int errors=0;
    for(int hero=0;hero<4;hero++)for(int starter=0;starter<3;starter++)for(int trial=0;trial<(mode=="trials"?6:1);trial++)for(uint seed=0;seed<(uint)(mode=="trials"?1:samples);seed++)
    {
        try
        {
            var p=Gambit.Apply(new(),"start",-1,hero,0,starter,seed,legacy:true,challenge:mode=="trials"?trial:-1,enforceUnlocks:false);int steps=0;
            while(p.Run is {Phase:not ("won" or "lost")}&&steps++<3000)p=Decide(p,policy);
            bool won=p.Run!.Phase=="won";if(mode=="gauntlet"&&won){p=Act(p,"gauntletStart",0);while(p.Run is {Phase:not ("won" or "lost")}&&steps++<6000)p=Decide(p,policy);}
            var r=p.Run!;int capped=r.Phase is "won" or "lost"?0:1;errors+=capped;
            Console.WriteLine($"{mode},{policy},{hero},{starter},{trial},{seed},{(won?1:0)},{r.GauntletCleared},{(r.GauntletOutcome=="completed"?1:0)},{capped},0");
        }
        catch(Exception ex) when(ex is ArgumentException or InvalidOperationException){errors++;Console.Error.WriteLine($"{mode}: {hero}/{starter}/{trial}/{seed}: {ex.Message}");Console.WriteLine($"{mode},{policy},{hero},{starter},{trial},{seed},0,0,0,0,1");}
    }
    return errors==0?0:1;
}

static GambitProgress Act(GambitProgress p,string action,int value=-1,int target=-1)=>Gambit.Apply(p,action,value,0,0,0,0,target);
static double Quality(GambitCard c)=>(c.Damage+(c.Area?c.Damage*.5:0)+c.Block*.8+c.Draw*5+c.Heal*1.6+c.Poison*2+c.Strength*5+c.Energy*7+c.Weak*2+c.Vulnerable*3)/(c.Cost+1.0);
static GambitProgress Decide(GambitProgress p,string policy)
{
    var r=p.Run!;
    if(r.PendingRelic>=0){var info=GambitEquipment.Relics[r.PendingRelic];if(info.Rarity=="cursed")return Act(p,"relicChoice",-1);if(r.Relics.Count<GambitLegacy.Cap(r))return Act(p,"relicChoice",GambitLegacy.Cap(r));int worst=r.Relics.FindIndex(id=>GambitEquipment.Relics[id].Rarity=="common");return Act(p,"relicChoice",worst);}
    if(r.PendingPotion>=0)return Act(p,"potionChoice",r.PendingPotion==0?r.Potions.FindIndex(id=>id!=0):-1);
    switch(r.Phase)
    {
        case "route":
        {
            double ratio=(double)r.Health/r.MaxHealth;
            var node=GambitMap.Choices(r).OrderByDescending(n=>n.Kind switch
            {
                "boss"=>100,"rest"=>ratio<.65?9:4,"shrine"=>ratio<.8?10:4,"cache"=>8,
                "elite"=>ratio>.85&&r.Relics.Count<8?7:1,"rift"=>ratio>.85?6:2,
                "shop" or "blackmarket"=>r.Gold>=45?8:1,"forge"=>r.Gold>=30?6:2,
                "battle"=>5,"event"=>4,_=>0
            }).ThenBy(n=>n.Id).First();
            return Act(p,"routeNode",node.Id);
        }
        case "battle":
        {
            if(r.PendingKind=="scry")return Act(p,"choice",r.PendingCards.FindIndex(id=>GambitMechanics.Negative(id)||Quality(GambitEndgame.Card(r,id))<4));
            if(r.PendingKind=="discover")return Act(p,"choice",r.PendingCards.Select((id,i)=>(Id:id,Index:i)).OrderByDescending(x=>Quality(GambitEndgame.Card(r,x.Id))).First().Index);
            if(r.PendingKind=="transform")return Act(p,"choice",r.Hand.FindIndex(id=>!GambitMechanics.Negative(id)&&Quality(GambitEndgame.Card(r,id))<4));
            if(r.CardsThisTurn>=40)return Act(p,"end");
            int potion=r.Potions.FindIndex(id=>id==0&&r.MaxHealth-r.Health>=14);if(potion>=0)return Act(p,"potion",potion);
            potion=r.Potions.FindIndex(id=>id==5&&(r.PlayerPoison>=4||r.Weak>0&&r.Frost>0));if(potion>=0)return Act(p,"potion",potion);
            var living=GambitCombat.View(r).Where(f=>f.Health>0).ToArray();
            int threat=living.Where(f=>GambitEnemyBrain.IsAttack(f.Intent)&&f.Poison<f.Health).Sum(f=>f.IntentAmount*f.IntentHits);
            potion=r.Potions.FindIndex(id=>id==1&&threat-r.Block>=10||id==7&&threat-r.Block>=10||id==2&&r.Energy==0||id==6&&r.Hand.Count<=2);if(potion>=0)return Act(p,"potion",potion);
            var kill=living.FirstOrDefault(x=>x.Health+x.Block<=14);potion=r.Potions.IndexOf(4);if(kill is not null&&potion>=0)return Act(p,"potion",potion,kill.Slot);
            potion=r.Potions.IndexOf(3);var tough=living.Where(x=>x.Health>=35&&x.Poison<8).OrderByDescending(x=>x.Health).FirstOrDefault();if(potion>=0&&tough is not null)return Act(p,"potion",potion,tough.Slot);
            var best=Gambit.Preview(r).Where(v=>v.Playable&&v.Cost<=r.Energy).Select(v=>
            {
                var c=GambitEndgame.Card(r,r.Hand[v.HandIndex]);
                var target=v.Targets.OrderByDescending(t=>{var foe=living.First(f=>f.Slot==t.Slot);return t.HealthLoss+(t.HealthLoss>0&&foe.Health==t.HealthLoss?15+(GambitEnemyBrain.IsAttack(foe.Intent)?foe.IntentAmount*foe.IntentHits:5):0)+(t.HealthLoss>0&&foe.Intent is "heal" or "rally" or "fortify"?3:0)+t.PoisonDelta*.5;}).ThenBy(t=>t.Slot).First();
                double damage=c.Area?v.Targets.Sum(t=>t.HealthLoss):target.HealthLoss;
                double offense=policy=="aggressive"?1.5:policy=="defensive"?.75:1,defense=policy=="defensive"?1.6:policy=="aggressive"?.65:1;
                double score=(damage*offense+c.Poison*2+c.Draw*5+c.Energy*7+c.Strength*5+Math.Min(c.Block,Math.Max(0,threat-r.Block))*1.1*defense+Math.Min(c.Heal,r.MaxHealth-r.Health)*1.5+c.Weak*2+c.Vulnerable*2+(GambitCards.IsPower(c.Id)?7:0)+(GambitMechanics.Rule(c.Id).Echo?7:0)+(GambitMechanics.Rule(c.Id).Evasion>0&&threat>0?6:0)+(GambitMechanics.Rule(c.Id).Channel*4)+(GambitMechanics.Rule(c.Id).Discover?5:0))/(v.Cost+1.0);
                return (Index:v.HandIndex,Target:target.Slot,Score:score);
            }).OrderByDescending(v=>v.Score).ThenBy(v=>v.Index).FirstOrDefault((-1,-1,0.0));
            return best.Item1>=0&&best.Item3>0?Act(p,"play",best.Item1,best.Item2):Act(p,"end");
        }
        case "reward":
        {
            if(GambitEndgame.CanHeal(r)&&r.MaxHealth-r.Health>=10)return Act(p,"gauntletHeal");
            var choices=r.Offers.Select((id,i)=>(Id:id,Index:i)).OrderByDescending(x=>Quality(GambitEndgame.Card(r,x.Id))).ToArray();
            return Act(p,"reward",choices.Length>0&&r.Deck.Count<24&&Quality(GambitEndgame.Card(r,choices[0].Id))>=5?choices[0].Index:-1);
        }
        case "shop":
        {
            if(GambitEconomy.CanHeal(r)&&r.MaxHealth-r.Health>=GambitEconomy.HealAmount(r)&&r.Health<r.MaxHealth*.55)return Act(p,"shopHeal");
            if(r.ShopRelic>=0&&r.Relics.Count<GambitLegacy.Cap(r)&&GambitEquipment.Relics[r.ShopRelic].Rarity!="cursed"&&r.Gold>=GambitEquipment.RelicPrice(r,r.ShopRelic))return Act(p,"buyRelic",r.ShopRelic);
            int tonic=r.ShopPotions.FindIndex(id=>id==0&&r.Potions.Count<3&&r.Gold>=GambitEquipment.PotionPrice(r,id));if(tonic>=0)return Act(p,"buyPotion",r.ShopPotions[tonic]);
            int basic=r.Deck.FindIndex(id=>id==GambitMechanics.Debt);
            if(basic<0)basic=r.Deck.FindIndex(id=>GambitCards.BaseId(id)==r.Hero*20);
            if(r.Deck.Count>8&&basic>=0&&r.Gold>=GambitWorld.RemovePrice(r))return Act(p,"remove",basic);
            var buy=r.Offers.Select((id,i)=>(Id:id,Index:i)).Where(x=>GambitWorld.Price(r,x.Id)<=r.Gold).OrderByDescending(x=>Quality(GambitEndgame.Card(r,x.Id))).ToArray();
            if(r.Deck.Count<24&&buy.Length>0&&Quality(GambitEndgame.Card(r,buy[0].Id))>=8)return Act(p,"buy",buy[0].Index);
            if(GambitEconomy.CanUpgrade(r)&&r.Gold>=GambitEconomy.UpgradePrice(r)+10){var up=r.Deck.Select((id,i)=>(Id:id,Index:i)).Where(x=>GambitMechanics.Upgradeable(x.Id)).OrderByDescending(x=>Quality(GambitEndgame.Card(r,x.Id+80))-Quality(GambitEndgame.Card(r,x.Id))).First();return Act(p,"shopUpgrade",up.Index);}
            if(GambitEconomy.CanRefresh(r)&&r.Gold>=GambitEconomy.RefreshPrice(r)+50&&r.Offers.Count>0)return Act(p,"refreshShop");
            return Act(p,"leave");
        }
        case "rest":
        {
            if(r.MaxHealth-r.Health>=GambitEconomy.CampHeal(r)-6)return Act(p,"heal");
            int upgrade=r.Deck.FindIndex(GambitMechanics.Upgradeable);
            return upgrade>=0?Act(p,"upgrade",upgrade):Act(p,"leave");
        }
        case "event":
        {
            var world=GambitWorld.View(r);
            if(world is null)return Act(p,"event",0);
            var enabled=world.Choices.Where(c=>c.Enabled).ToArray();
            if(enabled.Length==0)return Act(p,"leave");
            var choice=enabled.OrderByDescending(c=>c.Detail.Contains("Elite",StringComparison.Ordinal)&&r.Health<r.MaxHealth*.8?-10:c.Detail.Contains("HP",StringComparison.Ordinal)&&r.Health<r.MaxHealth*.7?5:c.Detail.Contains("relic",StringComparison.OrdinalIgnoreCase)?4:1).ThenBy(c=>c.Id).First();
            return Act(p,"event",choice.Id);
        }
        default:throw new InvalidOperationException("Unhandled phase: "+r.Phase);
    }
}
