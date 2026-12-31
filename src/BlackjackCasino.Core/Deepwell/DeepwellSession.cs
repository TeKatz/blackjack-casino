using System.Text.Json;

namespace BlackjackCasino.Core.Deepwell;

public sealed class DeepwellSession(string profileDirectory, TimeProvider? timeProvider = null)
{
    private readonly DeepwellStore store = new(profileDirectory);
    private readonly TimeProvider clock = timeProvider ?? TimeProvider.System;
    private const int TickMilliseconds = 1000 / DeepwellMap.TicksPerSecond;
    private string token = "";
    private int sequence;
    private long timestamp;
    private double tickBudget;
    private double saveBudget;
    private DeepwellMine? mine;
    private DeepwellLoadStatus status;
    private bool muted;
    private bool saveFailed;
    private bool paused;
    private bool jumpPending;
    private int sentTerrain = -1;
    private Dictionary<string, string> controls = DeepwellControls.Defaults();
    private string? controlsNotice;
    private object? saveSummary;
    private int protocol = 2;
    private int activeSlot;
    private DeepwellSlotFile? activeFile;
    private DeepwellSlotCard[] slots = [];
    private bool intro;
    private bool tutorialHidden;
    private bool chartRequested;
    private bool overviewRequested;

    public object? Handle(JsonElement message)
    {
        if (message.ValueKind != JsonValueKind.Object || Number(message,"version") is not (1 or 2)) return null;
        string? command = String(message, "command", 24);
        if (command == "open")
        {
            if (Flush())
            {
                protocol = Number(message,"version")!.Value;
                Persist(store.AdoptLegacy);
                LeaveMine();
            }
            controls = store.ReadControls();
            tutorialHidden = store.HideTutorial();
            controlsNotice = null;
            token = Guid.NewGuid().ToString("N");
            sequence = 0;
            sentTerrain = -1;
            return Snapshot(includeMap: true);
        }
        var incoming = Number(message, "sequence");
        if (Number(message,"version") != protocol || token.Length == 0 || String(message, "session", 32) != token || incoming is null
            || incoming < 1 || incoming > sequence + 1) return null;
        if (incoming <= sequence) return Snapshot();
        sequence = incoming.Value;

        switch (command)
        {
            case "new" or "continue" or "slot-rename" or "slot-delete":
                if (mine is null) ManageSlot(command,message);
                break;
            case "intro-end":
                intro = false;
                timestamp = clock.GetTimestamp();
                break;
            case "menu":
                if (Flush()) LeaveMine();
                break;
            case "save":
                Flush(force: true);
                break;
            case "tutorial":
                Persist(() => { store.WriteTutorial(!tutorialHidden); tutorialHidden = !tutorialHidden; });
                break;
            case "mute" when mine is null:
                int preferred = slots.FirstOrDefault(slot=>slot.LastActive)?.Id ?? 1;
                if (store.ReadSlot(preferred).File is { Save: { } saved } existing)
                {
                    saved.Muted = !muted;
                    Persist(() => { store.WriteSlot(preferred,existing); muted = saved.Muted; });
                }
                else muted = !muted;
                break;
            case "bind":
            case "reset-controls":
                ChangeControls(command, String(message, "item", 24), String(message, "key", 12));
                break;
            case "tick":
                chartRequested = Flag(message,"chart");
                overviewRequested = Flag(message,"overview");
                if (mine is not null) Update(message);
                break;
            case "rope" or "rescue" or "rescue-surface" or "mute" or "store" or "withdraw" or "sell" or "sell-stock" or "sell-all" or "buy" or "solar" or "smelt"
                or "tool" or "repair" or "workshop" or "supply" or "ride" or "plant-build" or "plant-toggle"
                or "plant-load" or "plant-unload" or "plant-queue" or "plant-cancel" or "pump-collect" or "fuel-load" or "fuel-feed"
                or "map-pin" or "map-clear" or "core-module" or "core-start" or "finale-seen" or "unlock-open" or "unlock-notified"
                or "rope-mode" or "rope-place" or "rope-remove" or "furnace-mode" or "furnace-load" or "furnace-unload" or "shaft-guide" or "plant-start":
                if (mine is not null && !intro) Transaction(command, String(message, "item", 24), Number(message, "slot") ?? -1, Math.Clamp(Number(message, "amount") ?? 1, 0, 4096), String(message,"part",command == "map-pin" ? DeepwellStore.NameLimit : 24), Number(message,"targetX"), Number(message,"targetY"));
                break;
        }
        return Snapshot();
    }

    private bool Persist(Action save)
    {
        try { save(); saveFailed = false; return true; }
        catch (Exception failure) when (failure is IOException or UnauthorizedAccessException)
        { saveFailed = true; return false; }
    }

    private void ManageSlot(string action, JsonElement message)
    {
        int? requested = Number(message,"slot") ?? (protocol == 1 ? 1 : null);
        if (requested is not (>= 1 and <= DeepwellStore.SlotCount)) return;
        int id = requested.Value;
        var current = store.ReadSlot(id);
        if (current.Status == DeepwellLoadStatus.Unavailable) { saveFailed = true; return; }
        var now = clock.GetUtcNow();
        string? label = DeepwellStore.SlotName(String(message,"name",DeepwellStore.NameLimit));
        switch (action)
        {
            case "new":
                if (current.Status != DeepwellLoadStatus.Empty && !Flag(message,"confirmed")) return;
                if (protocol == 2 && label is null) return;
                var fresh = DeepwellSave.New();
                fresh.Muted = muted;
                var created = new DeepwellSlotFile(1,label ?? $"Expedition {id}",now,now,fresh);
                if (Persist(()=>store.WriteSlot(id,created))) Enter(id,created,starting:protocol == 2);
                break;
            case "continue" when current.File is { Save: not null } file:
                var opened = file with { OpenedAt = now };
                if (Persist(()=>store.WriteSlot(id,opened))) Enter(id,opened,starting:false);
                break;
            case "slot-rename" when current.File is { Save: not null } file && label is not null:
                Persist(()=>store.WriteSlot(id,file with { Name = label }));
                ReadMenu();
                break;
            case "slot-delete" when current.Status != DeepwellLoadStatus.Empty && Flag(message,"confirmed"):
                if (String(message,"expected",DeepwellStore.NameLimit) != (current.File?.Name ?? $"Expedition {id}")) return;
                Persist(()=>store.DeleteSlot(id,current.File,now));
                ReadMenu();
                break;
        }
    }

    private void Enter(int id, DeepwellSlotFile file, bool starting)
    {
        activeSlot = id;
        activeFile = file;
        intro = starting;
        var save = file.Save!;
        mine = new(save);
        muted = save.Muted;
        status = DeepwellLoadStatus.Valid;
        saveFailed = false;
        timestamp = clock.GetTimestamp();
        tickBudget = saveBudget = 0;
        paused = jumpPending = false;
        sentTerrain = -1;
    }

    private void LeaveMine()
    {
        mine = null;
        activeFile = null;
        activeSlot = 0;
        intro = chartRequested = overviewRequested = false;
        ReadMenu();
    }

    private void ReadMenu()
    {
        slots = store.SlotCards();
        var result = store.ReadSlot(protocol == 1 ? 1 : slots.FirstOrDefault(slot=>slot.LastActive)?.Id ?? 1);
        status = result.Status;
        if (result.File?.Save is { } saved) muted = saved.Muted;
        saveSummary = result.File?.Save is { } stored ? new
        {
            stored.MaxDepth, stored.Credits, Goal = new DeepwellMine(stored).Goal,
            Milestones = new DeepwellMine(stored).Milestones.Length, Activated = stored.Depths?.Activated == true
        } : null;
    }

    private void Update(JsonElement message)
    {
        long now = clock.GetTimestamp();
        double elapsed = Math.Clamp(clock.GetElapsedTime(timestamp, now).TotalMilliseconds, 0, 4 * TickMilliseconds);
        timestamp = now;
        if (intro) return;
        if (Flag(message, "paused") || chartRequested)
        {
            tickBudget = 0;
            jumpPending = false;
            if (!paused) Flush();
            paused = true;
            return;
        }
        paused = false;
        tickBudget += elapsed;
        saveBudget += elapsed;
        bool jump = Flag(message, "jump");
        jumpPending |= jump;
        int? x = Number(message, "targetX"), y = Number(message, "targetY");
        var input = new DeepwellInput(Math.Clamp(Number(message, "horizontal") ?? 0, -1, 1),
            Math.Clamp(Number(message, "vertical") ?? 0, -1, 1), jump, Flag(message, "dig"),
            x is >= 0 and < DeepwellMap.Width && y is >= DeepwellMap.StartY and < DeepwellMap.Height ? x : null,
            x is >= 0 and < DeepwellMap.Width && y is >= DeepwellMap.StartY and < DeepwellMap.Height ? y : null,Flag(message,"aimOnly"));
        bool station = Flag(message, "station");
        while (tickBudget >= TickMilliseconds)
        {
            mine!.Tick(input with { Jump = jump || jumpPending }, station, overviewRequested);
            jumpPending = false;
            tickBudget -= TickMilliseconds;
        }
        if (saveBudget >= 2500 || mine!.Checkpoint && !saveFailed) Flush();
    }

    private void ChangeControls(string command, string? action, string? key)
    {
        var updated = DeepwellControls.Defaults();
        if (command == "bind")
        {
            if (action is null || !controls.ContainsKey(action) || key is null || !DeepwellControls.IsKey(key))
            { controlsNotice = "invalid-key"; return; }
            if (controls.Any(pair => pair.Key != action && pair.Value == key))
            { controlsNotice = "key-conflict"; return; }
            updated = new(controls) { [action] = key };
        }

        try
        {
            store.WriteControls(updated);
            controls = updated;
            controlsNotice = "keys-saved";
        }
        catch (IOException) { controlsNotice = "keys-write-failed"; }
        catch (UnauthorizedAccessException) { controlsNotice = "keys-write-failed"; }
    }

    private void Transaction(string action, string? item, int slot, int amount, string? part, int? targetX, int? targetY)
    {
        var active = mine!;
        if (!Flush()) return;
        var prior = active.State.Copy();
        int revision = active.TerrainRevision;
        active.Apply(action, item, slot, amount, part, targetX, targetY);
        if (active.Changed && !Flush())
        {
            active.Restore(prior, revision, changed: false, checkpoint: false);
            active.Report("save-failed");
        }
        muted = active.State.Muted;
    }

    public bool Flush(bool force = false)
    {
        saveBudget = 0;
        if (mine is null || (!mine.Changed && !force && !saveFailed)) return true;
        if (!Write(mine.State)) return false;
        mine.MarkSaved();
        return true;
    }

    private bool Write(DeepwellSave save)
    {
        if (activeFile is null || activeSlot == 0) return false;
        var updated = activeFile with { Save = save, SavedAt = clock.GetUtcNow() };
        if (!Persist(()=>store.WriteSlot(activeSlot,updated))) return false;
        activeFile = updated;
        return true;
    }

    private object Snapshot(bool includeMap = false)
    {
        var state = mine?.State;
        object? run = null;
        object? terrain = null;
        if (mine is { } active && state is not null)
        {
            if (active.TerrainRevision != sentTerrain)
            {
                terrain = new { state.Removed, state.Ropes };
                sentTerrain = active.TerrainRevision;
            }
            run = new
            {
                state.X, state.Y, state.MaxDepth, state.Credits, state.Pick, state.PackLevel,
                state.Winch, state.StorageLevel, active.StorageUsed, active.StorageCapacity, active.SmelterStorageBlocked, state.Pack, state.Warehouse, state.Solar, state.Furnace, state.Job,
                state.Discovery, state.AutoRope, active.AtStation, active.Power, active.Facing,
                active.DigX, active.DigY, active.DigProgress, active.Notice,
                active.Grounded, active.OnRope, active.NearShop, active.NearFurnace, active.NearbySolar,
                active.SolarUnlocked, active.FurnaceUnlocked, active.Goal, active.Milestones, RopesUsed = state.Ropes.Count,
                active.Expedition, active.NearbyDepot, active.NearWorkshop, active.WorkshopUnlocked,
                active.Drilling, active.Charging, active.CanCharge, active.BeamX, active.BeamY, active.RescueDepot,
                PackUsed = active.PackCount, PackCapacity = DeepwellMap.Capacity(state.PackLevel),
                active.RopeCapacity, active.GoalNeeds, active.GoalLocation, active.GoalMaterials, active.PendingUnlock, active.UnseenUnlocks,
                active.Depths, active.NearCore, active.CorePowered, active.EstimatedSurplus, active.GeothermalPower,
                active.RopeMode, active.RopeAim, active.RopeEffect, Excavated = state.Removed.Count,
                RestoredStations = Enumerable.Range(0,DeepwellMap.Depots.Count).Count(active.Expedition.HasRestored),
                Relics = (state.Discovery ? 1 : 0) + (active.Expedition.Relic ? 1 : 0) + (active.Depths.Lens ? 1 : 0), active.NearbyPlant, active.NearbyLift, active.ReachableLiftStops, active.LiftBlocks, active.UnlockedLiftStops,
                active.Qol, active.Pin, active.ToolAim,
                Chart = chartRequested ? active.SurveyChart : null,
                Operations = overviewRequested ? new
                {
                    active.PowerAllocated, active.GridAvailable, active.RemainingGrid, active.GridDemand,
                    Requested = active.PowerRequested, Production = active.ProductionReport()
                } : null, active.RelicHints, active.CanBuyFurnaceUpgrade,
                PanelPower = Enumerable.Range(0,DeepwellMap.PanelSlots).Select(active.PanelPower).ToArray(),
                Industry = new
                {
                    active.Industry.Installed, active.Industry.Machines, active.Industry.PumpRunning, active.Industry.PumpTicks,
                    active.Industry.PumpOutput, active.Industry.PumpReserve, active.Industry.GeneratorOn, active.Industry.Fuel,
                    active.Industry.FuelTicks, active.Industry.RefineryFeed, active.Industry.Buffer, Riding = active.Industry.Ride is not null,
                    active.Load, active.GeneratedPower, active.BufferFlow, active.PlantStatus, active.MissingPower,
                    Plants = DeepwellIndustrial.Plants.Where(plant => active.IndustryRevealed(plant.Id)).Select(plant => plant.Id).ToArray(),
                    Recipes = DeepwellMap.Recipes.Where(recipe => active.KnowsRecipe(recipe.Id)).Select(recipe => recipe.Id).ToArray(),
                    Insurance = DeepwellIndustrial.Insurance.Where(entry => active.InsuranceAvailable(entry.Key)).ToDictionary(),
                    Works = active.Industry.Has("works")
                },
                UpgradeStats = new
                {
                    Pick = Preview(state.Pick, DeepwellMap.PickPrices.Count, DeepwellMap.PickStrength),
                    Pack = Preview(state.PackLevel, active.LabRestored ? DeepwellMap.PackPrices.Count : active.Industry.Has("works") ? 5 : 3, DeepwellMap.Capacity),
                    Winch = Preview(state.Winch, DeepwellMap.RopePrices.Count,
                        level => DeepwellMap.RopeCapacity(level) + active.Expedition.RopeBonus + (active.Industry.Has("works") ? 48 : 0) + (active.Depths.Focus ? 48 : 0)),
                    Storage = Preview(state.StorageLevel, active.LabRestored ? DeepwellMap.StoragePrices.Count : active.Industry.Has("works") ? 5 : 3, DeepwellMap.StorageCapacity),
                    Range = ToolPreview(active.Expedition, "range"),
                    Battery = ToolPreview(active.Expedition, "battery"),
                    Efficiency = ToolPreview(active.Expedition, "efficiency"),
                    Speed = ToolPreview(active.Expedition, "speed")
                }
            };
        }
        return new
        {
            Version = protocol, Slots = mine is null ? slots : null, ActiveSlot = activeSlot, Intro = intro, TutorialHidden = tutorialHidden, Session = token, Sequence = sequence, Status = status.ToString().ToLowerInvariant(),
            Muted = muted, SaveFailed = saveFailed, Controls = controls, ControlsNotice = controlsNotice, SaveSummary = mine is null ? saveSummary : null, Run = run, Terrain = terrain,
            Catalog = includeMap ? new
            {
                DeepwellMap.Id, DeepwellMap.Rows, DeepwellMap.Width, DeepwellMap.Height, DeepwellMap.Surface,
                DeepwellMap.Materials, DeepwellMap.Recipes, DeepwellMap.PickPrices, DeepwellMap.PackPrices,
                DeepwellMap.RopePrices, DeepwellMap.StoragePrices, DeepwellMap.SolarPrice, DeepwellMap.FurnacePrice, DeepwellMap.PanelPower,
                DeepwellMap.TicksPerSecond, DeepwellMap.ShopX, DeepwellMap.FurnaceX, DeepwellMap.SolarX,
                DeepwellMine.LowerCavernDepth, DeepwellMap.WorkshopX, DeepwellMap.Depots, DeepwellMap.Orders, DeepwellMap.PreviousHeight,
                DeepwellIndustrial.Plants, DeepwellIndustrial.LiftStops, DeepwellIndustrial.QueueLimit,
                DeepwellIndustrial.ShaftX, DeepwellMine.FurnaceUpgradePrice, DeepwellMine.SolarUpgradePrice, DeepwellMine.ScannerPrice,
                DeepwellIndustrial.InputLimit, DeepwellIndustrial.PumpTray, DeepwellIndustrial.PumpDuration,
                DeepwellIndustrial.GeneratorPower, DeepwellIndustrial.FuelDuration, DeepwellIndustrial.TankSize,
                DeepwellIndustrial.BufferLimit, DeepwellIndustrial.BufferPower,
                CrystalStart = DeepwellMap.IndustrialHeight, DeepwellFinale.ThermalStart, DeepwellFinale.CoreX, DeepwellFinale.CoreY,
                CoreModules = DeepwellFinale.Modules, CoreDuration = DeepwellFinale.Duration, CorePower = DeepwellFinale.Power
            } : null
        };
    }

    private static int[] Preview(int level, int max, Func<int, int> measure) =>
        [measure(level), measure(Math.Min(level + 1, max))];

    private static int[] ToolPreview(DeepwellExpedition state, string order) =>
        [state.Measure(order), (state.Level(order) < 2 ? state.Upgrade(order) : state).Measure(order)];

    private static int? Number(JsonElement source, string key) =>
        source.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.Number &&
        value.TryGetInt32(out int number) ? number : null;
    private static bool Flag(JsonElement source, string key) =>
        source.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.True;
    private static string? String(JsonElement source, string key, int max) =>
        source.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String &&
        value.GetString() is { } text && text.Length <= max ? text : null;
}
