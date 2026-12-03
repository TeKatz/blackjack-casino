using System.Text.Json;
using BlackjackCasino.Core.Gambit;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Adventure;

namespace BlackjackCasino.HostShared;
internal sealed partial class NativeCasinoRuntime
{
    private long gambitLastCommandTick;
    internal void ResetGambitClock()=>gambitLastCommandTick=0;
    internal void SyncGambitChallenges()
    {
        if(Gambit.Valid(Preferences.Gambit))Profile.GambitRecords=GambitLegacy.Snapshot(Preferences.Gambit) with {History=[]};
    }
    internal object GambitSnapshot(string message="")
    {
        var p=Preferences.Gambit;bool valid=Gambit.Valid(p);SyncGambitChallenges();
        var r=valid?p.Run:null;var intent=r is null?("none",0):Gambit.Intent(r);
        return new {Valid=valid,Message=message,Revision=valid?p.Revision:0,Run=r,Map=r is null?null:GambitMap.View(r),World=r is null?null:GambitWorld.View(r),RoomsPerAct=r is null?8:GambitWorld.Depth(r),Formation=r is {FormationId:>=0}?GambitEncounters.Formations[r.FormationId]:null,Foes=r is null?Array.Empty<GambitFoeView>():GambitCombat.View(r),Intent=intent.Item1,IntentAmount=intent.Item2,
            Achievements=ChallengeRegistry.All.Where(c=>c.Category==ChallengeCategory.MidnightGambit).Select(c=>{var localized=ExpandedChallengeCatalog.Localize(c,Preferences.Language==UiLanguagePreference.German);return new {c.Id,Name=localized.Name,Description=localized.Description,Progress=ChallengeRegistry.Progress(Profile,c),c.Goal,Claimed=ChallengeRegistry.IsClaimed(Profile,c)};}).ToArray(),Career=valid?GambitLegacy.Snapshot(p):new GambitCareer(),WildDecks=Enumerable.Range(0,4).Select(h=>Gambit.Start(h,0,0,GambitLegacy.Challenges[5].Seed,true,5).Deck).ToArray(),Ascensions=GambitLegacy.Ascensions,Challenges=GambitLegacy.Challenges,UnlockedAscensions=Enumerable.Range(0,4).Select(h=>valid?GambitLegacy.Unlocked(p.Career,h):0).ToArray(),RelicCapacity=r is null?8:GambitLegacy.Cap(r),CanEnterGauntlet=r is not null&&GambitEndgame.CanEnter(r),GauntletMax=GambitEndgame.MaxStage,GauntletHealPrice=r is null?25:GambitEndgame.HealPrice(r),CanGauntletHeal=r is not null&&GambitEndgame.CanHeal(r),
            Runs=valid?p.Runs:0,Wins=valid?p.Wins:0,BestDifficulty=valid?p.BestDifficulty:-1,Battles=valid?p.Battles:0,CardsPlayed=valid?p.CardsPlayed:0,
            Merchant=r is null?null:GambitEconomy.View(r),CardPrices=r is null?Array.Empty<int>():r.Offers.Select(id=>GambitWorld.Price(r,id)).ToArray(),CampHeal=r is null?20:GambitEconomy.CampHeal(r),RemovePrice=r is null?35:GambitWorld.RemovePrice(r),Previews=r is null?Array.Empty<GambitCardPreview>():Gambit.Preview(r),EndPreview=r is null?null:Gambit.PreviewEnd(r),
            RelicInfo=GambitEquipment.Relics,Potions=GambitEquipment.Potions,ShopRelicPrice=r is {ShopRelic:>=0}?GambitEquipment.RelicPrice(r,r.ShopRelic):0,ShopPotionPrices=r is null?Array.Empty<int>():GambitEquipment.Potions.Select(potion=>GambitEquipment.PotionPrice(r,potion.Id)).ToArray(),Archetypes=GambitEndgame.Catalog(true),ActiveArchetypes=GambitEndgame.Catalog(r?.BalanceVersion??GambitEndgame.Version),Heroes=GambitCatalog.Heroes,Cards=GambitCatalog.Cards.Select(c=>GambitEndgame.Card(c.Id,r?.BalanceVersion??GambitEndgame.Version)).ToArray(),NegativeCards=GambitMechanics.NegativeCards,UpgradedCards=GambitCatalog.Cards.Select(c=>GambitEndgame.Card(c.Id+80,r?.BalanceVersion??GambitEndgame.Version)).ToArray(),CardRules=GambitCatalog.Cards.Concat(GambitMechanics.NegativeCards).Select(c=>new {c.Id,Kind=GambitCards.Kind(c.Id),Retain=GambitCards.Retains(c.Id),Power=GambitCards.PowerEffect(c.Id),Hits=GambitCards.Hits(c.Id),Mechanic=GambitMechanics.Rule(c.Id)}).ToArray(),ClassCards=GambitClass.Catalog(r?.BalanceVersion??GambitEndgame.Version),Enemies=GambitCatalog.Enemies,EnemyProfiles=GambitEnemyBrain.Profiles,Relics=GambitCatalog.Relics,Events=GambitCatalog.Events};
    }
    internal object ApplyGambit(JsonElement root)
    {
        if(disposed||HandInProgress||ManorRequiresRestart||rouletteRequiresRestart||loungeRequiresRestart||scratchcardRequiresRestart)return GambitSnapshot("Save recovery required.");
        var p=Preferences.Gambit;
        if(!Gambit.Valid(p)||!root.TryGetProperty("version",out var version)||version.ValueKind!=JsonValueKind.Number||!version.TryGetInt32(out int v)||v!=1||
           !root.TryGetProperty("revision",out var revision)||revision.ValueKind!=JsonValueKind.Number||!revision.TryGetInt64(out long rev)||rev!=p.Revision||
           !root.TryGetProperty("requestId",out var request)||request.ValueKind!=JsonValueKind.String||!Guid.TryParse(request.GetString(),out Guid id)||id==Guid.Empty||
           !root.TryGetProperty("action",out var action)||action.ValueKind!=JsonValueKind.String)return GambitSnapshot("Run changed. Refreshing.");
        int N(string key)=>root.TryGetProperty(key,out var x)&&x.ValueKind==JsonValueKind.Number&&x.TryGetInt32(out int n)?n:-1;
        try
        {
            uint seed=(uint)Random.Shared.NextInt64(0,1L<<32);
            long now=Environment.TickCount64;
            int seconds=gambitLastCommandTick==0?0:(int)Math.Clamp((now-gambitLastCommandTick)/1000,0,120);
            var candidate=Gambit.Apply(p,action.GetString()!,N("value"),N("hero"),N("difficulty"),N("starter"),seed,N("target"),legacy:true,challenge:N("challenge"),alternate:root.TryGetProperty("alternate",out var alt)&&alt.ValueKind==JsonValueKind.True,activeSeconds:seconds);
            var profile=PlayerProfileTransactionSnapshot.Create(Profile,RoutineProfileTransactionArea.Gambit);
            profile.GambitRecords=GambitLegacy.Snapshot(candidate) with {History=[]};
            CommitLobbyAggregate(Preferences with {Gambit=candidate,Bankroll=Bankroll},profile);
            gambitLastCommandTick=now;
            return GambitSnapshot();
        }
        catch(ArgumentException ex){return GambitSnapshot(ex.Message);}
        catch(Exception ex) when(ex is IOException or UnauthorizedAccessException or InvalidDataException or InvalidOperationException){return GambitSnapshot("Save interrupted. Restart before continuing.");}
    }
}