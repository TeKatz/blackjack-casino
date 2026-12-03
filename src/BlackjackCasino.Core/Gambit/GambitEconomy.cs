namespace BlackjackCasino.Core.Gambit;

public sealed record GambitMerchantView(string Name,string NameDe,string Description,string DescriptionDe,int SaleCard,int RefreshPrice,bool CanRefresh,int HealPrice,int HealAmount,bool CanHeal,int UpgradePrice,bool CanUpgrade);
/// <summary>Versioned world economy. Prices, one-use services and stock are persisted by the native run.</summary>
public static class GambitEconomy
{
    public static bool Active(GambitRun r)=>r.WorldVersion>=2;
    public static bool Valid(GambitRun r)
    {
        if(r.SeenEvents is null||r.SeenEvents.Count>20||r.SeenEvents.Distinct().Count()!=r.SeenEvents.Count||r.SeenEvents.Any(x=>x is <0 or >=20))return false;
        if(r.MerchantKind is <-1 or >2||r.ShopSaleCard< -1)return false;
        if(!Active(r)&&r.SeenEvents.Count>0)return false;
        if(!Active(r)||r.Phase!="shop")return r.MerchantKind==-1&&r.ShopSaleCard==-1&&!r.ShopRefreshed&&!r.ShopHealed&&!r.ShopUpgraded;
        // Manually imported legacy shop states may have no specialty; their prices remain valid.
        return r.ShopSaleCard==-1||r.Offers.Contains(r.ShopSaleCard)&&GambitMechanics.Upgradeable(r.ShopSaleCard);
    }
    public static void ClearShop(GambitRun r)
    {
        r.MerchantKind=-1;r.ShopSaleCard=-1;r.ShopRefreshed=false;r.ShopHealed=false;r.ShopUpgraded=false;
    }
    public static int NextEvent(GambitRun r,Func<int,int> next)
    {
        if(!Active(r))return next(20);
        if(r.SeenEvents.Count>=20)r.SeenEvents.Clear();
        var pool=Enumerable.Range(0,20).Where(i=>!r.SeenEvents.Contains(i)).ToArray();
        int id=pool[next(pool.Length)];r.SeenEvents.Add(id);return id;
    }
    public static void Open(GambitRun r,Func<int,int> next)
    {
        ClearShop(r);if(Active(r))r.MerchantKind=next(3);
    }
    public static bool FitsSpecialty(GambitRun r,GambitCard c)=>r.MerchantKind switch
    {
        1=>c.Block>0||c.Strength>0,
        2=>c.Heal>0||c.Draw>0||c.Energy>0,
        _=>GambitArchetypes.Get(r.Hero,r.Starter).Synergies.Contains(c.Id)
    };
    public static void SetSale(GambitRun r)
    {
        if(!Active(r)||r.Phase!="shop"||r.Offers.Count==0){r.ShopSaleCard=-1;return;}
        r.ShopSaleCard=r.Offers.OrderByDescending(id=>{
            var c=GambitCards.Get(id);
            return (FitsSpecialty(r,c)?1000:0)+(r.MerchantKind switch{1=>c.Block*2+c.Strength,2=>c.Heal*2+c.Draw*4+c.Energy*3,_=>GambitCards.Price(id)});
        }).ThenBy(id=>id).First();
    }
    public static int RefreshPrice(GambitRun r)=>GambitLegacy.Price(r,12+3*(r.Act-1));
    public static int HealPrice(GambitRun r)=>GambitLegacy.Price(r,18+4*(r.Act-1));
    public static int HealAmount(GambitRun r)=>14+3*(r.Act-1);
    public static int UpgradePrice(GambitRun r)=>GambitLegacy.Price(r,30+5*(r.Act-1));
    public static int CampHeal(GambitRun r)=>Active(r)?18+2*(r.Act-1):20;
    public static int VictoryGold(GambitRun r)=>Active(r)?12+4*(r.Act-1)+(r.Elite?14:0):15+(r.Elite?12:0);
    public static bool CanRefresh(GambitRun r)=>Active(r)&&r.Phase=="shop"&&!r.ShopRefreshed&&r.Gold>=RefreshPrice(r);
    public static bool CanHeal(GambitRun r)=>Active(r)&&r.Phase=="shop"&&!r.ShopHealed&&r.Health<r.MaxHealth&&r.Gold>=HealPrice(r);
    public static bool CanUpgrade(GambitRun r)=>Active(r)&&r.Phase=="shop"&&!r.ShopUpgraded&&r.Gold>=UpgradePrice(r)&&r.Deck.Any(GambitMechanics.Upgradeable);
    public static GambitMerchantView? View(GambitRun r)
    {
        if(!Active(r)||r.Phase!="shop")return null;
        var (name,de,desc,descDe)=r.MerchantKind switch
        {
            1=>("Armorer","Rüstmeister","Defensive card on sale; relics cost 5 less gold.","Verteidigungskarte im Angebot; Relikte kosten 5 Gold weniger."),
            2=>("Apothecary","Apotheker","Utility card on sale; potions cost 4 less gold.","Hilfskarte im Angebot; Tränke kosten 4 Gold weniger."),
            _=>("Card Curator","Kartensammler","Build synergy on sale; fourth card is rare or legendary.","Build-Synergie im Angebot; vierte Karte selten oder legendär.")
        };
        return new(name,de,desc,descDe,r.ShopSaleCard,RefreshPrice(r),CanRefresh(r),HealPrice(r),Math.Min(HealAmount(r),r.MaxHealth-r.Health),CanHeal(r),UpgradePrice(r),CanUpgrade(r));
    }
}
