namespace BlackjackCasino.Core.Jewels;

// The original three room IDs, seeds, goals and rules remain compatible with prototype saves.
// All following levels have explicitly authored layouts, objectives and fixed seeds.
public sealed record JewelLevel(int Number,string Name,int Moves,int Score,int Emeralds,int Rubies,int Sapphires,uint Seed,
    int Room=1,string Shape="classic",string Frost="",string Chains="",string Marble="",string Seals="",string Treasures="",string Layout="",string Palette="012345",string LayoutName="",int Diamonds=0,int Topaz=0,int Garnets=0,string OpeningPowers="")
{
    public int ColorGoal(int color)=>color switch {0=>Diamonds,1=>Emeralds,2=>Rubies,3=>Sapphires,4=>Topaz,5=>Garnets,_=>0};
    public int Chapter=>(Room-1)/5+1;
    public string ChapterName=>JewelCampaign.Chapters[Chapter-1];
    public int[] Colors=>Palette.Select(c=>c-'0').ToArray();
    public bool[] Mask => Layout.Length==64?Layout.Select(c=>c=='1').ToArray():Enumerable.Range(0,64).Select(i=>{
        int x=i%8,y=i/8;
        return Shape switch {
            "cross"=>x is >=2 and <=5||y is >=2 and <=5,
            "twin"=>x is not (3 or 4)||y is 3 or 4,
            "diamond"=>Math.Abs(x-3.5)+Math.Abs(y-3.5)<=4,
            "vault"=>!(x is >=2 and <=5&&y is >=2 and <=5),
            "hourglass"=>Math.Abs(x-3.5)<=Math.Abs(y-3.5)+.5,
            _=>true
        };
    }).ToArray();
    private int[] Layers(string source){
        var result=new int[64];var mask=Mask;
        foreach(var token in source.Split(' ',StringSplitOptions.RemoveEmptyEntries)){
            var parts=token.Split(':');int i=int.Parse(parts[0]),n=parts.Length==2?int.Parse(parts[1]):1;
            if(i<0||i>=64||!mask[i]||n is <1 or >3||result[i]!=0)throw new InvalidOperationException("Invalid jewel level terrain: "+Number+" "+token);
            result[i]=n;
        }
        return result;
    }
    public JewelTerrain InitialTerrain()=>new(){Frost=Layers(Frost),Chains=Layers(Chains),Marble=Layers(Marble),Seals=Layers(Seals)};
    public int[] TreasureCells=>Treasures.Split(' ',StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();
    public int FrostGoal=>Layers(Frost).Sum();
    public int ChainGoal=>Layers(Chains).Sum();
    public int MarbleGoal=>Layers(Marble).Sum();
    public int SealGoal=>Layers(Seals).Sum();
    public int TreasureGoal=>TreasureCells.Length;
    public string RoomName=>JewelCampaign.Rooms[Room-1];
}
public static class JewelCampaign
{
    public static int Count=>Levels.Length;
    public static readonly string[] Chapters=["Royal Collection","The Lost Dynasty"];
    public static readonly string[] Rooms=["The Emerald Room","The Ruby Chamber","The Sapphire Suite","The Amethyst Gallery","The Royal Vault","The Sandstone Court","The Obsidian Archive","The Sunstone Sanctuary","The Forgotten Treasury","The Pharaoh’s Hall"];
    public static readonly JewelLevel[] LegacyLevels=[
        new(1,"First Light",20,1800,0,0,0,0xF137AEu),
        new(2,"Ruby Trial",23,0,18,18,0,0xA925B1u),
        new(3,"Sapphire Trial",26,3500,0,20,20,0x72A991u),
        new(4,"A Royal Beam",22,2600,0,0,0,0x104A01u),
        new(5,"Crown of Light",24,3100,0,0,0,0x105B02u),
        new(6,"The Nova",24,2900,14,0,0,0x106C03u),
        new(7,"Seal of Fortune",24,2800,0,14,0,0x107D04u),
        new(8,"Double Brilliance",25,3800,0,0,0,0x108E05u),
        new(9,"Emerald Reverie",26,3000,22,0,12,0x109F06u),
        new(10,"The Emerald Test",26,5200,18,18,0,0x110A07u),
        new(11,"Gilded Locks",25,2000,0,0,0,0x211A11u,2,Chains:"18 21 42 45"),
        new(12,"The Cross",28,2400,0,12,0,0x212B12u,2,"cross",Chains:"19 28 35 44"),
        new(13,"Scarlet Gallery",30,0,0,22,0,0x213C13u,2,Chains:"10 13 27 36 50 53"),
        new(14,"Twin Chambers",27,2700,12,0,0,0x214D14u,2,"twin",Chains:"17 22 41 46"),
        new(15,"Golden Lattice",26,2700,0,0,0,0x215E15u,2,Chains:"9 14 26 29 34 37 49 54"),
        new(16,"Heart of Ruby",27,2600,0,18,0,0x216F16u,2,"diamond",Chains:"19 20 26 29 34 37 43 44"),
        new(17,"The Open Vault",32,3000,0,0,12,0x217A17u,2,"vault",Chains:"10 13 25 30 33 38 50 53"),
        new(18,"Gilded Hourglass",28,2800,0,16,0,0x218B18u,2,"hourglass",Chains:"10 13 27 36 50 53"),
        new(19,"Scarlet Crown",28,4200,0,20,0,0x219C19u,2,Chains:"9 14 18 21 42 45 49 54"),
        new(20,"The Ruby Test",29,4600,14,18,0,0x220D20u,2,"cross",Chains:"10 13 19 20 26 29 34 37 43 44 50 53"),
        new(21,"First Frost",25,2000,0,0,0,0x321A21u,3,Frost:"18 19 20 21 42 43 44 45"),
        new(22,"Winter Glass",27,2600,0,0,14,0x322B22u,3,Frost:"19:2 20:2 27 28 35 36 43:2 44:2"),
        new(23,"Crystal Cross",27,2500,0,0,0,0x323C23u,3,"cross",Frost:"10 13 19:2 20:2 26 29 34 37 43:2 44:2 50 53"),
        new(24,"Cold Embrace",27,0,12,0,18,0x324D24u,3,Frost:"9:2 14:2 26 29 34 37 49:2 54:2",Chains:"18 21 42 45"),
        new(25,"Frozen Diamond",28,2800,0,0,14,0x325E25u,3,"diamond",Frost:"11 12 19:2 20:2 26 29 34 37 43:2 44:2 51 52"),
        new(26,"Blue Passage",28,2900,0,0,0,0x326F26u,3,"twin",Frost:"9:2 14:2 17 22 25 30 33 38 41 46 49:2 54:2"),
        new(27,"Icebound Vault",28,3100,0,0,12,0x327A27u,3,"vault",Frost:"10:2 13:2 17 22 25:2 30:2 33:2 38:2 41 46 50:2 53:2"),
        new(28,"Falling Snow",29,2800,0,0,16,0x328B28u,3,"hourglass",Frost:"2 5 10:2 13:2 19:2 20:2 43:2 44:2 50:2 53:2 58 61"),
        new(29,"Sapphire Mosaic",29,4000,0,14,14,0x329C29u,3,Frost:"10:2 13:2 18 21 27:2 28:2 35:2 36:2 42 45 50:2 53:2",Chains:"9 14 49 54"),
        new(30,"The Sapphire Test",30,4600,0,0,18,0x330D30u,3,"cross",Frost:"10:2 13:2 19:2 20:2 26:2 29:2 34:2 37:2 43:2 44:2 50:2 53:2",Chains:"18 21 42 45"),
        new(31,"Marble and Gold",26,2000,0,0,0,0x431A31u,4,Marble:"27 28 35 36"),
        new(32,"Velvet Imprint",26,2400,0,0,0,0x432B32u,4,Seals:"18 19 20 21 26 29 34 37 42 43 44 45"),
        new(33,"The Pillars",28,2800,0,0,0,0x433C33u,4,"cross",Marble:"19:2 20:2 43:2 44:2",Seals:"26 29 34 37"),
        new(34,"Purple Salon",28,0,14,12,0,0x434D34u,4,Marble:"10 13 50 53",Seals:"18:2 21:2 42:2 45:2"),
        new(35,"Twin Relics",28,2600,0,0,12,0x435E35u,4,"twin",Marble:"17:2 22:2 41:2 46:2",Seals:"25 26 29 30 33 34 37 38"),
        new(36,"Mosaic of Stone",29,2900,0,0,0,0x436F36u,4,"diamond",Marble:"27:2 28:2 35:2 36:2",Seals:"19:2 20:2 26 29 34 37 43:2 44:2"),
        new(37,"Velvet Vault",29,3100,0,0,0,0x437A37u,4,"vault",Marble:"10:2 13:2 50:2 53:2",Seals:"17 22 25:2 30:2 33:2 38:2 41 46"),
        new(38,"The Purple Hour",30,3200,0,14,0,0x438B38u,4,"hourglass",Marble:"10 13 50 53",Seals:"19:2 20:2 27:2 36:2 43:2 44:2"),
        new(39,"Crown and Marble",30,3600,12,0,0,0x439C39u,4,Frost:"9 14 49 54",Marble:"19:2 20:2 43:2 44:2",Seals:"26:2 29:2 34:2 37:2"),
        new(40,"The Amethyst Test",32,4300,0,14,14,0x440D40u,4,"cross",Frost:"10 13 50 53",Chains:"18 21 42 45",Marble:"27:2 28:2 35:2 36:2",Seals:"19:2 20:2 26 29 34 37 43:2 44:2"),
        new(41,"The First Relic",27,2100,0,0,0,0x541A41u,5,Treasures:"19 20"),
        new(42,"Treasures Below",29,2600,0,0,0,0x542B42u,5,Treasures:"10 13 27",Marble:"43 46"),
        new(43,"The Cross Treasury",30,2800,0,0,0,0x543C43u,5,"cross",Treasures:"19 20 25",Frost:"43 44 50 53"),
        new(44,"Twin Treasures",30,3000,0,0,0,0x544D44u,5,"twin",Treasures:"9 14 17 22",Marble:"41 46"),
        new(45,"Diamond Relic",36,3000,0,0,0,0x545E45u,5,"diamond",Treasures:"35 36 42",Seals:"34:2 37:2 43 44"),
        new(46,"Frosted Fortune",31,3200,0,0,0,0x546F46u,5,Treasures:"10 13 26",Frost:"34:2 37:2 42:2 45:2",Chains:"50 53"),
        new(47,"Gates of Marble",36,3500,0,0,0,0x547A47u,5,"vault",Treasures:"17 22 2 5",Marble:"41:2 46:2",Seals:"25 30 33 38"),
        new(48,"The Golden Hour",32,3600,0,12,0,0x548B48u,5,"hourglass",Treasures:"3 4",Frost:"43:2 44:2",Marble:"51 52",Seals:"59 60"),
        new(49,"The Grand Collection",40,4500,14,0,14,0x549C49u,5,Treasures:"26 29 35",Frost:"34 37",Chains:"18 21",Marble:"43:2 44",Seals:"42 45"),
        new(50,"The Royal Test",44,5500,14,14,14,0x550D50u,5,"cross",Treasures:"19 20 25 30",Frost:"11 12 43 44",Chains:"18 21 42 45",Marble:"27:2 28 35 36:2",Seals:"26 29:2 34:2 37")
    ];
    // Explicit, independently authored cell masks; the engine's logical coordinate system stays 8×8.
    // The old definitions remain solely for finishing already saved version-zero attempts.
    public const int CurrentRulesVersion=1;
    public static readonly JewelLevel[] Levels=[
        LegacyLevels[0] with {Layout="0000000001111110011111100111111001111110011111100111111000000000",LayoutName="Pocket salon",Palette="0123",Moves=16,Score=1400,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[1] with {Layout="0000000011111111111111111111111111111111111111111111111100000000",LayoutName="Ruby ribbon",Palette="12345",Moves=23,Score=0,Emeralds=16,Rubies=16,Sapphires=0},
        LegacyLevels[2] with {Layout="0111111001111110011111100111111001111110011111100111111000000000",LayoutName="Sapphire alcove",Palette="0123",Moves=26,Score=2800,Emeralds=0,Rubies=16,Sapphires=16},
        LegacyLevels[3] with {Layout="0000000001111110111111111111111111111111111111110111111000000000",LayoutName="Beam gallery",Palette="0123",Moves=22,Score=2600,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[4] with {Layout="0011110001111110111111111111111101111110011111100011110000000000",LayoutName="Crown arch",Palette="01234",Moves=24,Score=3100,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[5] with {Layout="0110011011111111111111110111111000111100011111101111111101100110",LayoutName="Nova wings",Palette="0123",Moves=25,Score=2900,Emeralds=14,Rubies=0,Sapphires=0},
        LegacyLevels[6] with {Layout="0011110000111100001111000111111001111110011111100011110000000000",LayoutName="Seal garden",Palette="0123",Moves=24,Score=2800,Emeralds=0,Rubies=14,Sapphires=0},
        LegacyLevels[7] with {Layout="1110011111111111111111111111111111111111111111111111111111100111",LayoutName="Fireworks hall",Palette="0123",Moves=21,Score=4500,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[8] with {Layout="1111100011111100111111101111111101111111001111110001111100001111",LayoutName="Emerald staircase",Palette="01235",Moves=28,Score=3000,Emeralds=22,Rubies=0,Sapphires=12},
        LegacyLevels[9] with {Layout="1001100111011011111111111111111101111110011111100011110000111100",LayoutName="Emerald crown",Palette="012345",Moves=32,Score=5000,Emeralds=18,Rubies=18,Sapphires=0},
        LegacyLevels[10] with {Layout="0111111011111111111111111111111111111111111111111111111101111110",LayoutName="Gilded corners",Palette="012345",Moves=27,Score=2000,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[11] with {Layout="0011110000111100111111111111111111111111111111110011110000111100",LayoutName="Cross",Palette="012345",Moves=28,Score=2400,Emeralds=0,Rubies=12,Sapphires=0},
        LegacyLevels[12] with {Layout="0011110011111111111111111111111111111111111111111111111100111100",LayoutName="Scarlet alcoves",Palette="01235",Moves=32,Score=0,Emeralds=0,Rubies=22,Sapphires=0},
        LegacyLevels[13] with {Layout="1110011111100111111001111111111111111111111001111110011111100111",LayoutName="Twin chambers",Palette="012345",Moves=30,Score=2700,Emeralds=12,Rubies=0,Sapphires=0},
        LegacyLevels[14] with {Layout="0110011011111111111111111111111111111111111111111111111101100110",LayoutName="Golden lattice",Palette="012345",Moves=29,Score=2700,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[15] with {Layout="0000000000111100011111101111111111111111011111100011110000011000",LayoutName="Ruby heart",Palette="012345",Moves=31,Score=2600,Emeralds=0,Rubies=18,Sapphires=0},
        LegacyLevels[16] with {Layout="1111111111111111110000111100001111000011110000111111111111111111",LayoutName="Open vault",Palette="012345",Moves=36,Score=3000,Emeralds=0,Rubies=0,Sapphires=12},
        LegacyLevels[17] with {Layout="1111111101111110001111000001100000011000001111000111111011111111",LayoutName="Gilded hourglass",Palette="012345",Moves=31,Score=2800,Emeralds=0,Rubies=16,Sapphires=0},
        LegacyLevels[18] with {Layout="0111111001111110111111111111111111111111111111111111111101011010",LayoutName="Scarlet shield",Palette="01235",Moves=32,Score=4200,Emeralds=0,Rubies=20,Sapphires=0},
        LegacyLevels[19] with {Layout="0001100000111100111111111111111111111111111111110011110000011000",LayoutName="Ruby gates",Palette="012345",Moves=34,Score=4600,Emeralds=14,Rubies=18,Sapphires=0},
        LegacyLevels[20] with {Layout="0011110011111111111111111111111111111111111111111111111101111110",LayoutName="Frosted window",Palette="012345",Moves=28,Score=2000,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[21] with {Layout="0111111001111110111111111111111111111111111111110111111001111110",LayoutName="Winter glass",Palette="01235",Moves=30,Score=2600,Emeralds=0,Rubies=0,Sapphires=14},
        LegacyLevels[22] with {Layout="0010010000111100111111111111111111111111111111110011110000100100",LayoutName="Crystal cross",Palette="012345",Moves=30,Score=2500,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[23] with {Layout="0110011011111111111111111111111111111111111111111111111101111110",LayoutName="Cold embrace",Palette="01235",Moves=31,Score=0,Emeralds=12,Rubies=0,Sapphires=18},
        LegacyLevels[24] with {Layout="0001100000111100011111101111111111111111011111100011110000011000",LayoutName="Frozen diamond",Palette="012345",Moves=32,Score=2800,Emeralds=0,Rubies=0,Sapphires=14},
        LegacyLevels[25] with {Layout="0110011011100111111001111111111111111111111001111110011101100110",LayoutName="Blue passage",Palette="012345",Moves=32,Score=2900,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[26] with {Layout="0111111011111111110000111100001111000011110000111111111101111110",LayoutName="Icebound vault",Palette="012345",Moves=34,Score=3100,Emeralds=0,Rubies=0,Sapphires=12},
        LegacyLevels[27] with {Layout="1111111101111110001111000001100000011000001111000111111011111111",LayoutName="Falling snow",Palette="012345",Moves=33,Score=2800,Emeralds=0,Rubies=0,Sapphires=16},
        LegacyLevels[28] with {Layout="0111111011111111111111110111111001111110111111111111111101111110",LayoutName="Sapphire mosaic",Palette="012345",Moves=34,Score=4000,Emeralds=0,Rubies=14,Sapphires=14},
        LegacyLevels[29] with {Layout="0001100000111100111111111111111111111111111111110011110000111100",LayoutName="Sapphire test",Palette="012345",Moves=35,Score=4600,Emeralds=0,Rubies=0,Sapphires=18},
        LegacyLevels[30] with {Layout="0111111001111110111111111111111111111111111111111111111101111110",LayoutName="Marble salon",Palette="012345",Moves=29,Score=2000,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[31] with {Layout="0111111011111111111111111111111111111111111111110111111001111110",LayoutName="Velvet imprint",Palette="012345",Moves=30,Score=2400,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[32] with {Layout="0001100000111100111111111111111111111111111111110011110000100100",LayoutName="Pillared cross",Palette="012345",Moves=32,Score=2800,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[33] with {Layout="0110011011111111111111111111111111111111111111111111111101100110",LayoutName="Purple salon",Palette="012345",Moves=32,Score=0,Emeralds=14,Rubies=12,Sapphires=0},
        LegacyLevels[34] with {Layout="0110011011100111111001111111111111111111111001111110011111100111",LayoutName="Twin relics",Palette="012345",Moves=33,Score=2600,Emeralds=0,Rubies=0,Sapphires=12},
        LegacyLevels[35] with {Layout="0001100000111100011111101111111111111111011111100011110000000000",LayoutName="Mosaic of stone",Palette="012345",Moves=33,Score=2900,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[36] with {Layout="0111111011111111110000111100001111000011110000111111111111111111",LayoutName="Velvet vault",Palette="012345",Moves=35,Score=3100,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[37] with {Layout="1110011101111110001111000001100000011000001111000111111011111111",LayoutName="Purple hour",Palette="012345",Moves=34,Score=3200,Emeralds=0,Rubies=14,Sapphires=0},
        LegacyLevels[38] with {Layout="0111111011111111011111101111111111111111111111111111111101111110",LayoutName="Crown and marble",Palette="012345",Moves=35,Score=3600,Emeralds=12,Rubies=0,Sapphires=0},
        LegacyLevels[39] with {Layout="0010010000111100111111111111111111111111111111110011110000111100",LayoutName="Amethyst test",Palette="012345",Moves=37,Score=4300,Emeralds=0,Rubies=14,Sapphires=14},
        LegacyLevels[40] with {Layout="0111111011111111111111111111111111111111111111111111111101111110",LayoutName="First relic",Palette="012345",Moves=31,Score=2100,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[41] with {Layout="0111111001111110111111111111111111111111111111111111111101111110",LayoutName="Treasures below",Palette="012345",Moves=33,Score=2600,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[42] with {Layout="0011110000111100111111111111111111111111111111110011110000111100",LayoutName="Cross treasury",Palette="012345",Moves=35,Score=2800,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[43] with {Layout="0110011011100111111001111111111111111111111001111110011101100110",LayoutName="Twin treasures",Palette="012345",Moves=35,Score=3000,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[44] with {Layout="0001100000111100011111101111111111111111011111100011110000011000",LayoutName="Diamond relic",Palette="012345",Moves=40,Score=3000,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[45] with {Layout="0111111011111111111111110111111011111111111111111111111101111110",LayoutName="Frosted fortune",Palette="012345",Moves=36,Score=3200,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[46] with {Layout="1111111111111111110000111100001111000011110000111111111111111111",LayoutName="Gates of marble",Palette="012345",Moves=40,Score=3500,Emeralds=0,Rubies=0,Sapphires=0},
        LegacyLevels[47] with {Layout="0111111001111110001111000001100000011000001111000111111011111111",LayoutName="Golden hour",Palette="012345",Moves=37,Score=3600,Emeralds=0,Rubies=12,Sapphires=0},
        LegacyLevels[48] with {Layout="0011110011111111111111111111111111111111111111111111111101111110",LayoutName="Grand collection",Palette="012345",Moves=44,Score=4500,Emeralds=14,Rubies=0,Sapphires=14},
        LegacyLevels[49] with {Layout="0011110000111100111111111111111111111111111111110011110000111100",LayoutName="Royal test",Palette="012345",Moves=48,Score=5500,Emeralds=14,Rubies=14,Sapphires=14}
,
        ..JewelDynasty.Levels
    ];
    public static JewelLevel Get(int level,int version=CurrentRulesVersion)=>version==0?LegacyLevels[level-1]:Levels[level-1];
}
public sealed class JewelTerrain
{
    public int[] Frost {get;set;}=new int[64];
    public int[] Chains {get;set;}=new int[64];
    public int[] Marble {get;set;}=new int[64];
    public int[] Seals {get;set;}=new int[64];
    public JewelTerrain Copy()=>new(){Frost=(int[])Frost.Clone(),Chains=(int[])Chains.Clone(),Marble=(int[])Marble.Clone(),Seals=(int[])Seals.Clone()};
    public int Remaining=>Frost.Sum()+Chains.Sum()+Marble.Sum()+Seals.Sum();
    public bool Valid(JewelLevel spec){
        var initial=spec.InitialTerrain();
        bool Check(int[]? a,int[] b)=>a is {Length:64}&&a.Select((n,i)=>n>=0&&n<=b[i]).All(x=>x);
        return Check(Frost,initial.Frost)&&Check(Chains,initial.Chains)&&Check(Marble,initial.Marble)&&Check(Seals,initial.Seals);
    }
}
