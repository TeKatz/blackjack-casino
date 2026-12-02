namespace BlackjackCasino.Core.Gambit;

/// <summary>Stable legacy card IDs: 0–79 base, 80–159 upgraded; expansion 160–239 base, 240–319 upgraded.</summary>
public static class GambitCards
{
    public const int Count=160;
    public static bool Valid(int id)=>id is >=0 and <320;
    public static bool Upgraded(int id)=>id is >=80 and <160 or >=240 and <320;
    public static int BaseId(int id)=>Upgraded(id)?id-80:id;
    public static int Index(int id)=>BaseId(id)<80?BaseId(id):BaseId(id)-80;
    public static GambitCard Get(int id)=>GambitCatalog.Cards[Index(id)];
    // Get() remains the stable catalog record. Only Effective() resolves an upgrade.
    public static GambitCard Effective(int id)
    {
        var c=Get(id);if(!Upgraded(id))return c;
        var u=c with {Damage=c.Damage>0?c.Damage+3:0,Block=c.Block>0?c.Block+3:0,Heal=c.Heal>0?c.Heal+2:0,Poison=c.Poison>0?c.Poison+1:0,Strength=c.Strength>0?c.Strength+1:0};
        return c.Id switch
        {
            37=>u with {Cost=0},
            44 or 55 or 65 or 184 or 203 or 211 or 215 or 231 or 233 or 235=>u with {Draw=c.Draw+1},
            45=>u with {Energy=c.Energy+1},
            75=>u with {Vulnerable=c.Vulnerable+1},
            _ when u==c&&c.Draw>0=>u with {Draw=c.Draw+1},
            _ when u==c&&c.Energy>0=>u with {Energy=c.Energy+1},
            _ when u==c&&c.Weak>0=>u with {Weak=c.Weak+1},
            _ when u==c&&c.Vulnerable>0=>u with {Vulnerable=c.Vulnerable+1},
            _=>u
        };
    }
    public static int Hits(int id)=>BaseId(id) is 26 or 191?2:1;
    public static bool Retains(int id)=>BaseId(id) is 13 or 31 or 44 or 67;
    public static bool IsPower(int id)=>BaseId(id) is 17 or 38 or 51 or 77;
    public static string Kind(int id)=>IsPower(id)?"power":Get(id).Damage>0?"attack":"skill";
    public static string PowerEffect(int id)=>BaseId(id) switch{17=>"block",38=>"resource",51=>"resource",77=>"block",_=>""};
    public static void StartTurnPowers(GambitRun r)
    {
        foreach(int id in r.Powers)
        {
            if(Get(id).Hero!=r.Hero)continue;
            if(PowerEffect(id)=="block")r.Block=Math.Min(10000,r.Block+2);
            else if(PowerEffect(id)=="resource")r.ClassResource=Math.Min(GambitClass.Cap(r.Hero),r.ClassResource+1);
        }
    }
    public static int Price(int id)=>Get(id).Rarity switch{"uncommon"=>35,"rare"=>50,"legendary"=>70,_=>25};
    public static int Weight(GambitCard card,bool elite,bool boss)=>card.Rarity switch
    {
        "legendary"=>boss?10:elite?5:2,"rare"=>boss?25:elite?18:8,"uncommon"=>30,_=>50
    };
    public static int Bonus(GambitRun r,GambitCard c,GambitFoe f)=>c.Special switch
    {
        "blockstrike"=>Math.Min(12,r.Block/2),
        "venomstrike"=>Math.Min(12,f.Poison),
        "execute"=>f.Health*2<=f.MaxHealth?8:0,
        _=>0
    };
    public static void Finish(GambitRun r,GambitCard c)
    {
        if(c.Special=="cleanse"){r.PlayerPoison=0;r.Frost=0;}
        if(c.Special=="retain")r.RetainBlock=true;
    }
}

public static class GambitExpansion
{
    public static readonly GambitCard[] Cards=[
        new(160,0,"Shield Tap","Schildklopfer",1,4,5,0,0,0,0,0,0,0,0,"common",""),
        new(161,0,"Watchful Guard","Wachsame Parade",1,0,9,0,0,0,0,0,0,0,0,"common",""),
        new(162,0,"Pike Thrust","Pikenstoß",1,9,0,0,0,0,0,0,0,0,0,"common",""),
        new(163,0,"Steel Breath","Stahlatem",0,0,4,0,0,0,0,0,0,0,0,"common",""),
        new(164,0,"Stand Firm","Standhalten",1,0,8,0,0,0,0,0,1,0,0,"common",""),
        new(165,0,"Vanguard","Vorhut",1,7,4,0,0,0,0,0,0,0,0,"common",""),
        new(166,0,"Shield Drill","Schildübung",1,0,5,1,0,0,0,0,0,0,0,"common",""),
        new(167,0,"Guard Break","Wachbruch",1,6,0,0,0,0,0,0,0,1,0,"common",""),
        new(168,0,"Iron Riposte","Eiserne Riposte",1,6,5,0,0,0,0,0,0,0,0,"uncommon","blockstrike"),
        new(169,0,"March","Marsch",1,0,6,2,0,0,0,0,0,0,0,"uncommon",""),
        new(170,0,"Bastion Sweep","Bastionschwung",2,11,6,0,0,0,0,0,0,0,0,"uncommon","",true),
        new(171,0,"Cleanse Armor","Rüstung reinigen",1,0,8,0,0,0,0,0,0,0,0,"uncommon","cleanse"),
        new(172,0,"War Standard","Kriegsstandarte",1,0,4,0,0,0,2,0,0,0,1,"uncommon",""),
        new(173,0,"Shieldbreaker","Schildbrecher",2,18,0,0,0,0,0,0,0,0,0,"uncommon","mirrorbreak"),
        new(174,0,"Aegis Slam","Ägisschlag",2,14,5,0,0,0,0,0,0,0,0,"rare","blockstrike"),
        new(175,0,"Hold the Line","Linie halten",2,0,22,0,0,0,0,0,0,0,0,"rare","retain"),
        new(176,0,"Executioner's Oath","Henkerseid",2,18,0,0,0,0,0,0,0,0,0,"rare","execute"),
        new(177,0,"Guardian Circle","Wächterkreis",2,0,14,1,0,0,0,0,0,0,0,"rare","retain"),
        new(178,0,"Unbroken","Ungebrochen",3,0,30,0,6,0,0,0,0,0,1,"legendary","cleanse"),
        new(179,0,"Citadel's Wrath","Zorn der Zitadelle",3,22,12,0,0,0,0,0,0,0,0,"legendary","blockstrike",true),
        new(180,1,"Needle","Nadel",0,3,0,0,0,0,0,0,0,0,0,"common",""),
        new(181,1,"Slip Away","Entgleiten",1,0,8,0,0,0,0,0,0,0,0,"common",""),
        new(182,1,"Viper Cut","Vipernschnitt",1,5,0,0,0,3,0,0,0,0,0,"common",""),
        new(183,1,"Marked Edge","Markierte Klinge",1,5,0,0,0,0,0,0,0,1,0,"common",""),
        new(184,1,"Quick Hands","Schnelle Hände",0,0,0,1,0,0,0,0,0,0,1,"common",""),
        new(185,1,"Low Blow","Tiefschlag",1,6,0,0,0,0,0,0,1,0,0,"common",""),
        new(186,1,"Silent Step","Leiser Schritt",1,0,5,1,0,0,0,0,0,0,0,"common",""),
        new(187,1,"Hidden Blade","Versteckte Klinge",1,10,0,0,0,0,0,0,0,0,0,"common",""),
        new(188,1,"Venom Lash","Giftpeitsche",1,7,0,0,0,2,0,0,0,0,0,"uncommon","venomstrike"),
        new(189,1,"Fan of Knives","Messerfächer",1,5,0,0,0,0,0,0,0,0,0,"uncommon","",true),
        new(190,1,"Shadow Remedy","Schattenheilmittel",1,0,5,0,3,0,0,0,0,0,1,"uncommon","cleanse"),
        new(191,1,"Razor Dance","Klingentanz",2,12,6,0,0,0,0,0,0,0,0,"uncommon","",true),
        new(192,1,"Expose Weakness","Schwachstelle",1,4,0,0,0,0,0,0,0,2,0,"uncommon",""),
        new(193,1,"Shadow Sever","Schattenschnitt",2,16,0,0,0,0,0,0,0,0,0,"uncommon","mirrorbreak"),
        new(194,1,"Night Execution","Nachthinrichtung",2,17,0,0,0,0,0,0,0,0,0,"rare","execute"),
        new(195,1,"Toxic Spiral","Giftspirale",2,9,0,0,0,5,0,0,0,0,0,"rare","venomstrike",true),
        new(196,1,"Phantom Step","Phantomschritt",1,0,11,2,0,0,0,0,0,0,0,"rare","retain"),
        new(197,1,"Bloodletting","Aderlass",2,14,0,0,5,0,0,0,0,0,0,"rare","execute"),
        new(198,1,"Midnight Ambush","Mitternachtshinterhalt",3,32,0,0,0,0,0,0,0,0,1,"legendary","execute"),
        new(199,1,"Serpent's Kiss","Schlangenkuss",2,10,0,0,0,8,0,0,0,0,0,"legendary","venomstrike"),
        new(200,2,"Ember","Glut",1,8,0,0,0,0,0,0,0,0,0,"common",""),
        new(201,2,"Arcane Shelter","Arkaner Schutz",1,0,8,0,0,0,0,0,0,0,0,"common",""),
        new(202,2,"Frost Needle","Frostnadel",1,5,0,0,0,0,0,0,1,0,0,"common",""),
        new(203,2,"Study","Studium",0,0,0,1,0,0,0,0,0,0,1,"common",""),
        new(204,2,"Lesser Channel","Kleine Kanalisierung",1,0,4,1,0,0,0,0,0,0,0,"common",""),
        new(205,2,"Starshot","Sternenschuss",1,10,0,0,0,0,0,0,0,0,0,"common",""),
        new(206,2,"Pulse","Puls",1,4,5,0,0,0,0,0,0,0,0,"common",""),
        new(207,2,"Dispelling Light","Bannlicht",1,0,6,0,0,0,0,0,0,0,0,"common","cleanse"),
        new(208,2,"Arcane Wave","Arkanwelle",2,12,0,0,0,0,0,0,0,0,0,"uncommon","",true),
        new(209,2,"Ice Bastion","Eisbastion",2,0,18,0,0,0,0,0,0,0,0,"uncommon","retain"),
        new(210,2,"Shatter Mirror","Spiegelbruch",1,11,0,0,0,0,0,0,0,0,0,"uncommon","mirrorbreak"),
        new(211,2,"Leyline","Leylinie",1,0,0,2,0,0,0,0,0,0,0,"uncommon",""),
        new(212,2,"Starfall","Sternenfall",2,19,0,0,0,0,0,0,0,0,0,"uncommon","execute"),
        new(213,2,"Arcane Siphon","Arkansog",1,7,0,0,3,0,0,0,0,0,0,"uncommon",""),
        new(214,2,"Gravity Well","Gravitationsbrunnen",2,12,0,0,0,0,0,0,1,1,0,"rare","",true),
        new(215,2,"Astral Battery","Astralbatterie",1,0,0,2,0,0,0,1,0,0,1,"rare",""),
        new(216,2,"Frozen Citadel","Frostzitadelle",2,0,20,0,3,0,0,0,0,0,0,"rare","retain"),
        new(217,2,"Void Lance","Leerenspeer",2,22,0,0,0,0,0,0,0,0,0,"rare","mirrorbreak"),
        new(218,2,"Supernova","Supernova",3,28,0,0,0,0,0,0,0,0,1,"legendary","execute",true),
        new(219,2,"Celestial Renewal","Himmlische Erneuerung",2,0,10,0,12,0,0,0,0,0,1,"legendary","cleanse"),
        new(220,3,"Acid Drop","Säuretropfen",1,4,0,0,0,4,0,0,0,0,0,"common",""),
        new(221,3,"Bitter Tonic","Bittertonikum",1,0,3,0,4,0,0,0,0,0,1,"common",""),
        new(222,3,"Mixing Spoon","Mischlöffel",0,0,3,0,0,0,0,0,0,0,0,"common",""),
        new(223,3,"Copper Flask","Kupferkolben",1,8,0,0,0,0,0,0,0,0,0,"common",""),
        new(224,3,"Quick Solvent","Schnelllöser",1,0,4,1,0,0,0,0,0,0,0,"common",""),
        new(225,3,"Herbal Ward","Kräuterschutz",1,0,8,0,0,0,0,0,0,0,0,"common",""),
        new(226,3,"Irritant","Reizstoff",1,0,0,0,0,6,0,0,1,0,0,"common",""),
        new(227,3,"Filtered Water","Gefiltertes Wasser",1,0,5,0,3,0,0,0,0,0,0,"common","cleanse"),
        new(228,3,"Caustic Burst","Ätzender Ausbruch",1,6,0,0,0,3,0,0,0,0,0,"uncommon","venomstrike"),
        new(229,3,"Fume Cloud","Dampfwolke",2,0,0,0,0,7,0,0,0,0,0,"uncommon","",true),
        new(230,3,"Stabilizer","Stabilisator",1,0,9,0,0,0,0,0,0,0,0,"uncommon","retain"),
        new(231,3,"Clarifying Salts","Klärsalze",0,0,0,1,0,0,0,0,0,0,1,"uncommon","cleanse"),
        new(232,3,"Crystalline Acid","Kristallsäure",2,16,0,0,0,4,0,0,0,0,0,"uncommon","mirrorbreak"),
        new(233,3,"Accelerant","Beschleuniger",1,0,0,2,0,0,0,0,0,0,0,"uncommon",""),
        new(234,3,"Corrosive Storm","Korrosionssturm",2,10,0,0,0,5,0,0,0,0,0,"rare","venomstrike",true),
        new(235,3,"Aether Distillate","Ätherdestillat",1,0,0,1,0,0,0,1,0,0,1,"rare",""),
        new(236,3,"Stone Salve","Steinsalbe",2,0,16,0,5,0,0,0,0,0,0,"rare","retain"),
        new(237,3,"Virulent Blade","Virulente Klinge",2,15,0,0,0,5,0,0,0,0,0,"rare","venomstrike"),
        new(238,3,"Panacea","Allheilmittel",2,0,8,0,14,0,0,0,0,0,1,"legendary","cleanse"),
        new(239,3,"Great Work","Großes Werk",3,23,0,0,0,8,0,0,0,0,0,"legendary","venomstrike",true)
    ];
    public static readonly GambitClassCard[] ClassCards=[
        new(160,"gain",1),
        new(161,"gain",1),
        new(162,"spend",2),
        new(163,"gain",1),
        new(164,"gain",1),
        new(165,"gain",1),
        new(166,"gain",2),
        new(167,"spend",2),
        new(168,"spend",2),
        new(169,"gain",2),
        new(170,"spend",2),
        new(171,"gain",1),
        new(172,"gain",2),
        new(173,"spend",2),
        new(174,"spend",2),
        new(175,"gain",2),
        new(176,"spend",2),
        new(177,"gain",2),
        new(178,"gain",2),
        new(179,"spend",2),
        new(180,"gain",1),
        new(181,"gain",1),
        new(182,"gain",1),
        new(183,"gain",1),
        new(184,"gain",2),
        new(185,"gain",1),
        new(186,"gain",2),
        new(187,"spend",3),
        new(188,"spend",3),
        new(189,"gain",1),
        new(190,"gain",1),
        new(191,"spend",3),
        new(192,"gain",2),
        new(193,"spend",3),
        new(194,"spend",3),
        new(195,"spend",3),
        new(196,"gain",2),
        new(197,"spend",3),
        new(198,"spend",3),
        new(199,"spend",3),
        new(200,"gain",1),
        new(201,"gain",1),
        new(202,"gain",1),
        new(203,"gain",2),
        new(204,"gain",2),
        new(205,"spend",2),
        new(206,"gain",1),
        new(207,"gain",1),
        new(208,"spend",2),
        new(209,"gain",2),
        new(210,"spend",2),
        new(211,"gain",2),
        new(212,"spend",2),
        new(213,"gain",1),
        new(214,"spend",2),
        new(215,"gain",2),
        new(216,"gain",2),
        new(217,"spend",2),
        new(218,"spend",2),
        new(219,"gain",2),
        new(220,"toxin",0),
        new(221,"essence",0),
        new(222,"catalyst",0),
        new(223,"toxin",0),
        new(224,"catalyst",0),
        new(225,"essence",0),
        new(226,"toxin",0),
        new(227,"essence",0),
        new(228,"toxin",0),
        new(229,"toxin",0),
        new(230,"catalyst",0),
        new(231,"essence",0),
        new(232,"toxin",0),
        new(233,"catalyst",0),
        new(234,"toxin",0),
        new(235,"catalyst",0),
        new(236,"essence",0),
        new(237,"toxin",0),
        new(238,"essence",0),
        new(239,"toxin",0)
    ];
}
