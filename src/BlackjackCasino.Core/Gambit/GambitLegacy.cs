namespace BlackjackCasino.Core.Gambit;

public sealed record GambitAscension(int Id,string Name,string NameDe,string Description,string DescriptionDe);
public sealed record GambitChallenge(int Id,string Name,string NameDe,string Description,string DescriptionDe,uint Seed);
public sealed record GambitMastery(long Runs=0,long Wins=0,long Xp=0,int Best=-1);
public sealed record GambitHistory(long Id,int Hero,int Starter,int Difficulty,int Challenge,string Outcome,uint Seed,int Act,int Room,int Battles,int Played,int Health,int MaxHealth,int Gold,int[] Deck,int[] Relics,int[] Potions,string[] Path,int[] Guardians,string Cause,long ActiveSeconds)
{
    public int GauntletCleared {get;init;}
    public string GauntletOutcome {get;init;}="";
}
public sealed record GambitCareer
{
    public long Gauntlets {get;init;}
    public long GauntletWins {get;init;}
    public long GauntletBattles {get;init;}
    public int BestGauntlet {get;init;}
    public int[] GauntletClassBest {get;init;}=[0,0,0,0];
    public GambitMastery[] Mastery {get;init;}=Enumerable.Range(0,12).Select(_=>new GambitMastery()).ToArray();
    public GambitMastery[] Challenges {get;init;}=Enumerable.Range(0,6).Select(_=>new GambitMastery()).ToArray();
    public GambitHistory[] History {get;init;}=[];
    public long Defeats {get;init;}
    public long Abandoned {get;init;}
    public long Finished {get;init;}
    public long Elites {get;init;}
    public long Guardians {get;init;}
    public long FlawlessGuardians {get;init;}
    public long OneHpWins {get;init;}
    public long MinimalWins {get;init;}
    public long Potions {get;init;}
    public long Upgrades {get;init;}
    public long GoldSpent {get;init;}
    public long PeakGold {get;init;}
    public long PeakPoison {get;init;}
    public long PeakRelics {get;init;}
    public long ActiveSeconds {get;init;}
    public long Acts {get;init;}
    public int[] SeenRelics {get;init;}=[];
    public int[] SeenGuardians {get;init;}=[];
    public long Runs {get;init;}
    public long Wins {get;init;}
    public long Battles {get;init;}
    public long Cards {get;init;}
    public int BestDifficulty {get;init;}=-1;
    public int BestAscension=>Mastery.Max(m=>m.Best);
    public int WinningArchetypes=>Mastery.Count(m=>m.Wins>0);
    public int WinningClasses=>Enumerable.Range(0,4).Count(h=>Mastery.Skip(h*3).Take(3).Any(m=>m.Wins>0));
    public int ChallengeWins=>Challenges.Count(m=>m.Wins>0);
    public long TotalXp=>Mastery.Sum(m=>m.Xp);
}
public static class GambitLegacy
{
    public static readonly GambitAscension[] Ascensions=[
        new(0,"Initiate","Initiand","Standard rules.","Normale Regeln."),
        new(1,"Challenger","Herausforderer","Elites have +12 encounter HP and +2 attack.","Eliten: +12 Begegnungs-LP und +2 Angriff."),
        new(2,"Veteran","Veteran","Act transition healing reduced to 6 HP.","Aktwechsel heilen nur 6 LP."),
        new(3,"Nightmare","Albtraum","Start with a Cursed Debt.","Beginne mit einer verfluchten Schuld."),
        new(4,"Torment","Qual","Merchant prices increase by 20% (rounded up).","Händlerpreise steigen um 20 % (aufgerundet)."),
        new(5,"Abyss","Abgrund","Enemy Poison and Weak attacks are stronger.","Gift- und Schwächeangriffe sind stärker."),
        new(6,"Damnation","Verdammnis","Guardian signatures grant 2 Power and 4 Block.","Wächter-Spezialzüge gewähren 2 Kraft und 4 Block."),
        new(7,"Midnight","Mitternacht","Start battles with one fewer opening card, earn 25% less battle gold.","Eine Start-Handkarte weniger je Kampf, 25 % weniger Kampfgold.")
    ];
    public static readonly GambitChallenge[] Challenges=[
        new(0,"Glass Cannon","Glaskanone","Half maximum HP; +2 Strength each battle.","Halbe maximale LP; +2 Stärke pro Kampf.",0x474c4153u),
        new(1,"Endless Debt","Endlose Schuld","Three Cursed Debts in the starting deck.","Drei verfluchte Schulden im Startdeck.",0x44454254u),
        new(2,"Collector","Sammler","Ten relic slots; card prices are 25% higher.","Zehn Reliktplätze; Karten sind 25 % teurer.",0x434f4c4cu),
        new(3,"Poverty","Armut","No gold from ordinary battles.","Kein Gold aus gewöhnlichen Kämpfen.",0x504f4f52u),
        new(4,"Purist","Purist","No relics can be acquired.","Keine Relikte können erworben werden.",0x50555245u),
        new(5,"Wild Magic","Wilde Magie","Ten randomly chosen class cards, including one basic attack and defense.","Zehn zufällige Klassenkarten, darunter Grundangriff und Verteidigung.",0x57494c44u)
    ];
    public static bool Tier(GambitRun r,int tier)=>r.LegacyVersion==1&&r.Challenge<0&&r.Difficulty>=tier;
    public static bool IsChallenge(GambitRun r,int id)=>r.LegacyVersion==1&&r.Challenge==id;
    public static int Cap(GambitRun r)=>IsChallenge(r,2)?10:8;
    public static int Price(GambitRun r,int price,bool card=false)
    {
        if(Tier(r,4))price=(price*6+4)/5;
        if(card&&IsChallenge(r,2))price=(price*5+3)/4;
        return price;
    }
    public static void Spend(GambitRun r,int amount)
    {
        if(amount<0||r.Gold<amount)throw new ArgumentException("Insufficient gold.");r.Gold-=amount;r.GoldSpentInRun+=amount;
    }
    public static int Unlocked(GambitCareer c,int hero)=>Math.Clamp(c.Mastery.Skip(hero*3).Take(3).Max(m=>m.Best)+1,0,7);
    public static int Level(long xp)=>(int)Math.Min(100,1+xp/100);
    public static bool Valid(GambitCareer? c)
    {
        if(c is null||c.Gauntlets<0||c.GauntletWins<0||c.GauntletWins>c.Gauntlets||c.GauntletBattles<0||c.BestGauntlet is <0 or >GambitEndgame.MaxStage||c.GauntletClassBest is not {Length:4}||c.GauntletClassBest.Any(n=>n<0||n>GambitEndgame.MaxStage)||c.Mastery is not {Length:12}||c.Challenges is not {Length:6}||c.History is not {Length:<=100})return false;
        if(c.Mastery.Concat(c.Challenges).Any(m=>m is null||m.Runs<0||m.Wins<0||m.Wins>m.Runs||m.Xp<0||m.Xp>1000000000||m.Best is <-1 or >7))return false;
        if(c.SeenRelics is null||c.SeenRelics.Length>73||c.SeenRelics.Any(id=>id is <0 or >=73)||c.SeenRelics.Distinct().Count()!=c.SeenRelics.Length||c.SeenGuardians is null||c.SeenGuardians.Length>6||c.SeenGuardians.Any(id=>id is <24 or >29)||c.SeenGuardians.Distinct().Count()!=c.SeenGuardians.Length)return false;
        if(new[]{c.Runs,c.Wins,c.Battles,c.Cards,c.Defeats,c.Abandoned,c.Finished,c.Elites,c.Guardians,c.FlawlessGuardians,c.OneHpWins,c.MinimalWins,c.Potions,c.Upgrades,c.GoldSpent,c.PeakGold,c.PeakPoison,c.PeakRelics,c.ActiveSeconds,c.Acts}.Any(v=>v<0)||c.BestDifficulty is <-1 or >7)return false;
        return c.History.All(h=>h is not null&&h.Id>=0&&h.Hero is >=0 and <4&&h.Starter is >=0 and <3&&h.Difficulty is >=0 and <8&&h.Challenge is >=-1 and <6&&h.Outcome is "won" or "lost" or "abandoned"&&h.Deck is {Length:>=1 and <=60}&&h.Deck.All(GambitMechanics.DeckCard)&&h.Relics is {Length:<=10}&&h.Relics.All(GambitEquipment.RelicId)&&h.Potions is {Length:<=3}&&h.Potions.All(GambitEquipment.PotionId)&&h.Path is {Length:<=24}&&h.Guardians is {Length:<=3}&&h.Guardians.All(GambitEncounters.IsBoss)&&h.Cause is {Length:<=80}&&h.ActiveSeconds>=0&&h.GauntletCleared is >=0 and <=GambitEndgame.MaxStage&&h.GauntletOutcome is "" or "retired" or "defeated" or "completed")&&c.History.Select(h=>h.Id).Distinct().Count()==c.History.Length;
    }
    public static bool ValidRun(GambitRun r)=>r.GoldSpentInRun>=0&&r.LastWinHp is >=0 and <=200&&r.LegacyVersion is 0 or 1&&r.Challenge is >=-1 and <6&&(r.LegacyVersion==1||r.Challenge==-1)&&(r.Challenge<0||r.Difficulty==0)&&(!IsChallenge(r,4)||r.Relics is {Count:0})&&r.BattleDamage>=0&&r.ActiveSeconds>=0&&r.DeathCause is {Length:<=80}&&r.GuardiansWon is {Count:<=3}&&r.GuardiansWon.All(GambitEncounters.IsBoss)&&r.GuardiansWon.Distinct().Count()==r.GuardiansWon.Count;
    public static void Initialize(GambitRun r,int challenge,bool alternate)
    {
        if(challenge is <-1 or >=6||challenge>=0&&r.Difficulty!=0)throw new ArgumentException("Invalid challenge.");
        r.LegacyVersion=1;r.Challenge=challenge;
        if(Tier(r,3))r.Deck.Add(GambitMechanics.Debt);
        if(alternate&&challenge<0)
        {
            var options=GambitEndgame.Archetype(r).Synergies.Where(id=>!r.Deck.Contains(id)).Take(2).ToArray();
            for(int i=0;i<options.Length;i++)r.Deck[i]=options[i];
        }
        if(IsChallenge(r,0)){r.MaxHealth/=2;r.Health=r.MaxHealth;}
        if(IsChallenge(r,1))r.Deck.AddRange([GambitMechanics.Debt,GambitMechanics.Debt,GambitMechanics.Debt]);
        if(IsChallenge(r,5))
        {
            var pool=GambitCatalog.Cards.Where(c=>c.Hero==r.Hero).Select(c=>c.Id).ToArray();
            r.Deck=[r.Hero*20,r.Hero*20+1];
            for(int i=0;i<8;i++)r.Deck.Add(pool[GambitRandom.Next(r,pool.Length,GambitRandomStream.Shuffle)]);
        }
    }
    // A snapshot, not an increment, is published to the global profile. Existing historical totals are retained without invented class attribution.
    public static GambitCareer Snapshot(GambitProgress p)=>p.Career with {Runs=p.Runs,Wins=p.Wins,Battles=p.Battles,Cards=p.CardsPlayed,BestDifficulty=p.BestDifficulty,Finished=p.Career.Finished+Math.Max(0,p.Wins-p.Career.Mastery.Sum(m=>m.Wins)-p.Career.Challenges.Sum(m=>m.Wins))};
    public static GambitProgress Advance(GambitProgress previous,GambitProgress candidate,string action,int seconds)
    {
        var r=candidate.Run!;
        var old=previous.Run;bool start=action=="start";
        bool ended=r.Phase is "won" or "lost",won=r.Phase=="won",abandoned=action=="abandon";
        var c=previous.Career;
        if(!start&&r.GauntletStage>0)
        {
            int cleared=Math.Max(0,r.GauntletCleared-(old?.GauntletCleared??0));int elapsedGauntlet=Math.Clamp(seconds,0,120);r.ActiveSeconds+=elapsedGauntlet;
            var classBest=c.GauntletClassBest.ToArray();classBest[r.Hero]=Math.Max(classBest[r.Hero],r.GauntletCleared);
            var gauntletHistory=c.History.ToArray();int index=gauntletHistory.Length>0&&gauntletHistory[0].Outcome=="won"&&gauntletHistory[0].Hero==r.Hero&&gauntletHistory[0].Seed==(r.MapSeed??r.Seed)?0:-1;
            if(index>=0)gauntletHistory[index]=gauntletHistory[index] with {GauntletCleared=r.GauntletCleared,GauntletOutcome=r.GauntletOutcome};
            bool complete=r.GauntletOutcome=="completed"&&old?.GauntletOutcome!="completed";
            return candidate with {Career=c with {History=gauntletHistory,Gauntlets=c.Gauntlets+(action=="gauntletStart"?1:0),GauntletWins=c.GauntletWins+(complete?1:0),GauntletBattles=c.GauntletBattles+cleared,BestGauntlet=Math.Max(c.BestGauntlet,r.GauntletCleared),GauntletClassBest=classBest,GoldSpent=c.GoldSpent+Math.Max(0,r.GoldSpentInRun-(old?.GoldSpentInRun??0)),Potions=c.Potions+(action=="potion"?1:0),Upgrades=c.Upgrades+Math.Max(0,r.Deck.Count(GambitCards.Upgraded)-(old?.Deck.Count(GambitCards.Upgraded)??0)),ActiveSeconds=c.ActiveSeconds+elapsedGauntlet,PeakPoison=Math.Max(c.PeakPoison,r.Foes.Select(f=>f.Poison).DefaultIfEmpty().Max()),PeakRelics=Math.Max(c.PeakRelics,r.Relics.Count),SeenRelics=c.SeenRelics.Concat(r.Relics).Distinct().Order().ToArray()}};
        }
        int idx=r.Hero*3+r.Starter;
        var mastery=c.Mastery.ToArray();var challenges=c.Challenges.ToArray();
        int battles=start?0:Math.Max(0,r.Victories-(old?.Victories??0));
        int acts=start?0:Math.Max(0,r.Act-(old?.Act??r.Act))+(won?1:0);
        int elapsed=start?0:Math.Clamp(seconds,0,120);r.ActiveSeconds+=elapsed;
        bool boss=battles>0&&GambitEncounters.IsBoss(r.Enemy);
        bool regular=r.Challenge<0;
        if(regular)
        {
            var m=mastery[idx];
            // Old in-progress saves were never counted as a class start.
            long runs=m.Runs+(!r.CareerTracked?1:0);
            mastery[idx]=m with {Runs=runs,Wins=m.Wins+(won?1:0),Xp=Math.Min(1000000000,m.Xp+(battles*10+acts*30+(won?100:0))*(r.Difficulty+1)),Best=won&&r.LegacyVersion==1?Math.Max(m.Best,r.Difficulty):m.Best};
        }
        else
        {
            var m=challenges[r.Challenge];challenges[r.Challenge]=m with {Runs=m.Runs+(start?1:0),Wins=m.Wins+(won?1:0)};
        }
        r.CareerTracked=true;
        var history=c.History;
        if(ended)
        {
            var entry=new GambitHistory(candidate.Revision,r.Hero,r.Starter,r.Difficulty,r.Challenge,abandoned?"abandoned":r.Phase,r.MapSeed??r.Seed,r.Act,r.Room,r.Victories,r.Played,r.Health,r.MaxHealth,r.Gold,r.Deck.ToArray(),r.Relics.ToArray(),r.Potions.ToArray(),r.Path.ToArray(),r.GuardiansWon.ToArray(),abandoned?"abandoned":won?"victory":r.DeathCause==""?"unknown":r.DeathCause,r.ActiveSeconds);
            history=new[]{entry}.Concat(history).Take(100).ToArray();
        }
        long spent=start?0:Math.Max(0,r.GoldSpentInRun-(old?.GoldSpentInRun??0));
        int upgrades=start?0:Math.Max(0,r.Deck.Count(GambitCards.Upgraded)-(old?.Deck.Count(GambitCards.Upgraded)??0));
        c=c with {Mastery=mastery,Challenges=challenges,History=history,Finished=c.Finished+(ended?1:0),Defeats=c.Defeats+(ended&&!won&&!abandoned?1:0),Abandoned=c.Abandoned+(abandoned?1:0),Elites=c.Elites+(battles>0&&r.Elite?1:0),Guardians=c.Guardians+(boss?1:0),FlawlessGuardians=c.FlawlessGuardians+(boss&&r.BattleDamage==0&&r.LegacyVersion==1?1:0),OneHpWins=c.OneHpWins+(battles>0&&r.LastWinHp==1?1:0),MinimalWins=c.MinimalWins+(won&&regular&&r.Deck.Count<=10?1:0),Potions=c.Potions+(action=="potion"?1:0),Upgrades=c.Upgrades+upgrades,GoldSpent=c.GoldSpent+spent,PeakGold=Math.Max(c.PeakGold,r.Gold),PeakPoison=Math.Max(c.PeakPoison,r.Foes.Select(f=>f.Poison).DefaultIfEmpty().Max()),PeakRelics=Math.Max(c.PeakRelics,r.Relics.Count),ActiveSeconds=c.ActiveSeconds+elapsed,Acts=c.Acts+acts,SeenRelics=c.SeenRelics.Concat(r.Relics).Distinct().Order().ToArray(),SeenGuardians=c.SeenGuardians.Concat(r.GuardiansWon).Distinct().Order().ToArray()};
        return candidate with {Career=c};
    }
}
