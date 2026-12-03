namespace BlackjackCasino.Core.Gambit;

public sealed record GambitEnemyProfile(int Id,string Role,string RoleDe,string Description,string DescriptionDe);
public sealed record GambitEnemyIntent(string Kind,int Amount,int Extra=0,int Hits=1);

/// <summary>Deterministic encounter AI. Preview and resolution use the same immutable plan.</summary>
public static class GambitEnemyBrain
{
    public static readonly GambitEnemyProfile[] Profiles=[
        new(0,"Summoner","Beschwörer","Calls one thief as reinforcement if a slot is free.","Ruft einmal einen Dieb, wenn ein Platz frei ist."),
        new(1,"Trickster","Trickser","Alternates quick attacks, weakness and defense.","Wechselt schnelle Angriffe, Schwäche und Verteidigung."),
        new(2,"Tank","Tank","Fortifies the party and builds attack strength.","Schützt die Gruppe und steigert seine Angriffskraft."),
        new(3,"Assassin","Assassine","Telegraphs double strikes and weakening attacks.","Kündigt Doppelangriffe und schwächende Angriffe an."),
        new(4,"Support","Unterstützer","Rallies surviving allies or itself.","Stärkt überlebende Verbündete oder sich selbst."),
        new(5,"Protector","Beschützer","Alternates party armor and heavy attacks.","Wechselt Gruppenschutz und schwere Angriffe."),
        new(6,"Venom","Giftwirker","Applies player poison and follows with heavy strikes.","Vergiftet den Spieler und setzt mit schweren Angriffen nach."),
        new(7,"Brute","Brecher","Chains heavy and double attacks with recovery turns.","Verbindet schwere und doppelte Angriffe mit Schutzphasen."),
        new(8,"Reflector","Reflektor","Raises a mirror ward that returns damage from the next damaging card.","Errichtet einen Spiegelwall, der beim nächsten Schadenszauber Schaden zurückwirft."),
        new(9,"Support","Unterstützer","Heals surviving allies and increases their strength.","Heilt überlebende Verbündete und erhöht ihre Stärke."),
        new(10,"Venom","Giftwirker","Repeatedly poisons the player.","Vergiftet den Spieler wiederholt."),
        new(11,"Tank","Tank","Alternates thick armor, party protection and heavy attacks.","Wechselt starke Rüstung, Gruppenschutz und schwere Angriffe."),
        new(12,"Hexer","Fluchwirker","Weakens and freezes the next card.","Schwächt und verteuert die nächste Karte durch Frost."),
        new(13,"Duelist","Duellant","Uses double strikes and prepares stronger attacks.","Nutzt Doppelangriffe und bereitet stärkere Schläge vor."),
        new(14,"Brute","Brecher","Charges strength before a crushing blow.","Sammelt Stärke vor einem vernichtenden Schlag."),
        new(15,"Punisher","Vollstrecker","Judgment grows by up to 8 damage as cards are played this turn.","Das Urteil wächst um bis zu 8 Schaden mit den ausgespielten Karten."),
        new(16,"Protector","Beschützer","Protects every living member of the group.","Schützt alle lebenden Gruppenmitglieder."),
        new(17,"Support","Unterstützer","Heals and rallies other enemies, or itself when alone.","Heilt und stärkt andere Gegner, allein sich selbst."),
        new(18,"Frost mage","Frostmagier","Frost makes the next card cost one extra energy.","Frost verteuert die nächste Karte um eine Energie."),
        new(19,"Trickster","Trickser","Alternates frost, mirror wards and volatile strikes.","Wechselt Frost, Spiegelwälle und heftige Angriffe."),
        new(20,"Venom","Giftwirker","Poison and escalating strength pressure long fights.","Gift und wachsende Stärke erschweren lange Kämpfe."),
        new(21,"Brute","Brecher","Charges power before double and heavy attacks.","Sammelt Kraft vor Doppel- und schweren Angriffen."),
        new(22,"Tank","Tank","Protects allies, reflects and prepares heavy hits.","Schützt Verbündete, reflektiert und bereitet schwere Schläge vor."),
        new(23,"Duelist","Duellant","Judgment and double strikes punish long combos.","Urteil und Doppelangriffe bestrafen lange Kombos."),
        new(24,"Guardian","Wächter","Deals a guard in phase one; on entering phase two gains Power for each living ally.","Ruft in Phase eins eine Wache; in Phase zwei erhält er Kraft für lebende Verbündete."),
        new(25,"Guardian","Wächter","Ash rituals poison you, cleanse 3 of her Poison and grant 5 Block once per phase.","Ascherituale vergiften dich, entfernen 3 ihres Gifts und geben einmal je Phase 5 Block."),
        new(26,"Guardian","Wächter","Locks away next-turn Energy once per phase, adding Dazed in the final phase.","Sperrt einmal je Phase Energie für den nächsten Zug; in der letzten Phase zusätzlich Benommen."),
        new(27,"Guardian","Wächter","Creates a prism that halves the next direct hit, adds Block and reflects damage once per phase.","Erzeugt einmal je Phase ein Prisma, das den nächsten direkten Treffer halbiert, Block und Reflexion gibt."),
        new(28,"Guardian","Wächter","Royal edicts build Power and add Wounds, plus Weak in phase three.","Königliche Erlasse steigern Kraft und fügen Wunden hinzu, in Phase drei auch Schwäche."),
        new(29,"Guardian","Wächter","Marks the next turn once per phase: playing four or more cards incurs direct HP loss at turn end.","Markiert einmal je Phase den nächsten Zug: Ab vier Karten entsteht am Zugende direkter LP-Verlust."),
        new(30,"Collector","Eintreiber","Taxes long card chains with Judgment; reinforces allies when accompanied.","Bestraft lange Kartenketten mit Urteil; schützt Verbündete."),
        new(31,"Executioner","Henker","Alternates a dangerous wind-up and double strikes; inflicts Weak.","Wechselt gefährliche Vorbereitung und Doppelangriffe; verursacht Schwäche."),
        new(32,"Alchemist","Alchemist","Poisons, heals injured allies and raises a mirror ward.","Vergiftet, heilt verwundete Verbündete und errichtet Spiegelwälle."),
        new(33,"Timekeeper","Zeitwächter","Alternates frost and judgment with party armor.","Wechselt Frost und Urteil mit Gruppenschutz."),
        new(34,"Inquisitor","Inquisitor","Escalating judgment, weakness and party rally.","Steigert Urteil, Schwäche und Gruppenstärkung."),
        new(35,"Devourer","Verschlinger","Heavy blows, poison and recovery armor.","Schwere Schläge, Gift und schützende Erholungsphasen.")
    ];
    // Each ordinary enemy has its own sequence; order starts at turn one.
    private static readonly string[][] Patterns=[
        ["summon","weaken","attack","attack"],["weaken","guard","attack","double"],
        ["fortify","rally","heavy","guard"],["double","weaken","attack","double"],
        ["rally","attack","heal","attack"],["fortify","heavy","guard","attack"],
        ["poison","attack","heavy","poison"],["heavy","double","guard","attack"],
        ["mirror","attack","heavy","mirror"],["heal","rally","attack","heal"],
        ["poison","double","attack","poison"],["guard","fortify","heavy","guard"],
        ["weaken","freeze","attack","weaken"],["double","rally","attack","double"],
        ["rally","heavy","attack","guard"],["judgment","freeze","attack","judgment"],
        ["fortify","guard","heavy","fortify"],["heal","rally","double","heal"],
        ["freeze","attack","freeze","heavy"],["freeze","mirror","double","judgment"],
        ["poison","rally","heavy","poison"],["rally","double","heavy","attack"],
        ["fortify","mirror","heavy","guard"],["judgment","double","weaken","double"]
    ];
    private static readonly string[][][] BossPatterns=[
        [["summon","guard","attack"],["heavy","judgment","double"]],
        [["poison","guard","heavy"],["poison","double","heavy"]],
        [["judgment","guard","attack"],["freeze","judgment","heavy"],["double","judgment","freeze"]],
        [["guard","heavy","fortify"],["mirror","heavy","mirror"],["double","heavy","judgment"]],
        [["rally","heavy","guard"],["poison","rally","heavy"],["freeze","double","poison"]],
        [["judgment","guard","double"],["freeze","mirror","heavy"],["double","judgment","double"]]
    ];
    public static int PhaseCount(int enemy)=>!GambitEncounters.IsBoss(enemy)?1:enemy<26?2:3;
    public static int Phase(GambitFoe f)
    {
        int count=PhaseCount(f.Enemy);
        if(count==1)return 1;
        if(count==2)return f.Health*2<=f.MaxHealth?2:1;
        return f.Health*3<=f.MaxHealth?3:f.Health*3<=f.MaxHealth*2?2:1;
    }
    public static bool IsAttack(string kind)=>kind is "attack" or "heavy" or "weaken" or "poison" or "freeze" or "double" or "judgment";
    public static int CardCost(GambitRun r,GambitCard card)=>GambitRelics.Cost(r,card);
    public static void Reset(GambitRun r){r.PlayerPoison=0;r.Frost=0;r.CardsThisTurn=0;}
    public static bool Valid(GambitRun r)=>r.PlayerPoison is >=0 and <=10000&&r.Frost is 0 or 1&&r.CardsThisTurn is >=0 and <=100;

    public static GambitEnemyIntent Plan(GambitRun r,GambitFoe f)
    {
        if(r.Phase!="battle"||f.Health<=0||f.Enemy<0||f.Enemy>=GambitCatalog.Enemies.Length)return new("none",0);
        int phase=Phase(f);
        if(GambitEncounters.Signature(r,f) is { } signature)return signature;
        var sequence=GambitEncounters.IsElite(f.Enemy)?GambitEncounters.ElitePatterns[f.Enemy-30]:GambitEncounters.IsBoss(f.Enemy)?BossPatterns[f.Enemy-24][phase-1]:Patterns[f.Enemy];
        string kind=GambitEncounters.AdaptiveKind(r,f,sequence[(Math.Max(0,r.Turn-1)+f.IntentOffset)%sequence.Length]);
        // Reinforcement has a hard one-use limit, including after reload; defeated slots are never reused.
        if(kind=="summon"&&(f.HasSummoned||r.Foes.Count>=3))kind="attack";
        int n=GambitCatalog.Enemies[f.Enemy].Attack+r.Difficulty+(r.Elite&&f.Rules==0?3:0)+r.Turn/4+f.Power+GambitEndgame.AttackBonus(r)+(r.Elite&&GambitLegacy.Tier(r,1)?2:0);
        if(GambitEncounters.IsBoss(f.Enemy))n+=(phase-1)*2;
        int amount=kind switch
        {
            "guard"=>8+r.Act*3+(f.Enemy is 2 or 11 or 27?4:0),
            "fortify"=>5+r.Act*2,
            "heal"=>5+r.Act*2,
            "rally"=>2,
            "mirror"=>GambitEncounters.IsBoss(f.Enemy)?6:4,
            "summon"=>f.Enemy==24?14:10,
            "heavy"=>n+4,
            "weaken"=>Math.Max(1,n-3),
            "poison"=>Math.Max(1,n-3),
            "freeze"=>Math.Max(1,n-3),
            "double"=>Math.Max(1,(n+2)/2),
            "judgment"=>n+Math.Min(4,r.CardsThisTurn)*2,
            _=>n
        };
        int scale=f.IntentScale>0?f.IntentScale:r.Foes.Count<=1?100:r.Foes.Count==2?65:48;
        if(scale<100&&(IsAttack(kind)||kind is "guard" or "fortify" or "heal"))
            amount=Math.Max(1,(amount*scale+99)/100);
        if(IsAttack(kind))amount=GambitMechanics.Incoming(r,GambitStatusRules.AttackDamage(amount,f.Weak,0));
        int extra=kind switch{"poison"=>(GambitEncounters.IsBoss(f.Enemy)?2+phase:2)+(GambitLegacy.Tier(r,5)?2:0),"freeze"=>1,"weaken"=>GambitLegacy.Tier(r,5)?2:1,"mirror"=>8+r.Act*2,_=>0};
        return new(kind,amount,extra,kind=="double"?2:1);
    }
    private static GambitFoe[] Allies(GambitRun r,GambitFoe f)
    {
        var others=GambitCombat.Living(r).Where(x=>x.Slot!=f.Slot).ToArray();
        return others.Length==0?[f]:others;
    }
    public static void Support(GambitRun r,GambitFoe f,GambitEnemyIntent plan)
    {
        if(GambitEncounters.ResolveSignature(r,f,plan))return;
        switch(plan.Kind)
        {
            case "guard":f.Block=Math.Min(10000,f.Block+plan.Amount);break;
            case "fortify":
                foreach(var ally in GambitCombat.Living(r))ally.Block=Math.Min(10000,ally.Block+plan.Amount);
                break;
            case "heal":
                foreach(var ally in Allies(r,f))ally.Health=Math.Min(ally.MaxHealth,ally.Health+plan.Amount);
                break;
            case "rally":
                foreach(var ally in Allies(r,f))ally.Power=Math.Min(20,ally.Power+plan.Amount);
                break;
            case "mirror":
                f.Reflect=plan.Amount;f.Block=Math.Min(10000,f.Block+plan.Extra);break;
            case "summon":
                if(f.HasSummoned||r.Foes.Count>=3)break;
                f.HasSummoned=true;
                int id=f.Enemy==24?5:1;
                if(r.Foes.Any(x=>x.Enemy==id))id=f.Enemy==24?2:3;
                int originalScale=r.Foes.Count==1?100:65;
                foreach(var existing in r.Foes.Where(x=>x.IntentScale==0))existing.IntentScale=originalScale;
                r.Foes.Add(new(){Slot=r.Foes.Count,Enemy=id,Health=plan.Amount,MaxHealth=plan.Amount,Rules=f.Rules,IntentOffset=r.Foes.Count,IntentScale=r.Foes.Count==1?65:48});
                break;
        }
    }
    public static void ApplyDebuff(GambitRun r,GambitEnemyIntent plan)
    {
        GambitStatusRules.ApplyPlayer(r,plan.Kind,plan.Extra);
    }
    public static int ConsumeReflection(GambitFoe f)
    {
        int amount=f.Reflect;f.Reflect=0;return amount;
    }
}
