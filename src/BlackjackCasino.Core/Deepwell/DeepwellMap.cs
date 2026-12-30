namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellMaterial(string Id, char Tile, int Hardness, int Price);
public sealed record DeepwellRecipe(string Id, string Input, int Quantity, string Output, int Ticks, int Power);

public static class DeepwellMap
{
    // Coordinates in this map are permanent. A new named map can be registered alongside it.
    public const string Id = "lantern-ridge-v1";
    public const int Width = 32;
    public const int OriginalHeight = 56;
    public const int Height = 116;
    public const int WorkshopX = 11;
    public const int RelicX = 21;
    public const int RelicY = 111;
    public const int Surface = -5;
    public const int SpawnX = 15;
    public const int StartY = -1;
    public const int TicksPerSecond = 20;
    public const int PanelSlots = 3;
    public const int PanelPower = 3;
    public const int SolarPrice = 30;
    public const int FurnacePrice = 54;
    public const int ShopX = 6;
    public const int ShopRange = 2;
    public const int FurnaceX = 19;
    public const int MachineRange = 1;
    public static IReadOnlyList<int> SolarX { get; } = Array.AsReadOnly(new[] { 23, 26, 29 });

    public static IReadOnlyList<DeepwellMaterial> Materials { get; } = Array.AsReadOnly(new DeepwellMaterial[]
    {
        new("soil", 'd', 7, 2), new("stone", 's', 13, 3), new("slate", 'h', 23, 4),
        new("coal", 'c', 14, 5), new("copper", 'u', 16, 8), new("iron", 'i', 22, 12),
        new("copperBar", '\0', 0, 27), new("ironBar", '\0', 0, 39),
        new("basalt", 'b', 30, 6), new("granite", 'g', 38, 8), new("obsidian", 'o', 44, 11),
        new("bedrock", 'n', 50, 13), new("jade", 'j', 40, 25), new("violet", 'v', 46, 34),
        new("wire", '\0', 0, 33), new("cell", '\0', 0, 76)
    });

    public static IReadOnlyList<DeepwellRecipe> Recipes { get; } = Array.AsReadOnly(new DeepwellRecipe[]
    {
        new("copper", "copper", 2, "copperBar", 110, 4),
        new("iron", "iron", 2, "ironBar", 160, 5)
    });

    public static IReadOnlyList<DeepwellDepot> Depots { get; } = Array.AsReadOnly<DeepwellDepot>(
    [
        new(10, 53, Cost(new("stone", 8), new("copperBar", 1), new("ironBar", 1))),
        new(27, 83, Cost(new("basalt", 3), new("wire", 1), new("ironBar", 1)))
    ]);

    public static IReadOnlyList<DeepwellWorkshopOrder> Orders { get; } = Array.AsReadOnly<DeepwellWorkshopOrder>(
    [
        new("wire", Cost(new DeepwellCost("copperBar", 1))),
        new("cell", Cost(new("ironBar", 1), new("wire", 1))),
        new("drill", Cost(new("cell", 1), new("wire", 1), new("ironBar", 1))),
        new("heart", Cost()),
        new("range", Cost(new("wire", 1), new("copperBar", 1)), 2),
        new("battery", Cost(new DeepwellCost("cell", 1)), 2),
        new("efficiency", Cost(new("wire", 1), new("jade", 1)), 2),
        new("speed", Cost(new("ironBar", 1), new("jade", 1)), 2),
        new("survey", Cost(new("violet", 2), new("wire", 1)))
    ]);

    private static IReadOnlyList<DeepwellCost> Cost(params DeepwellCost[] parts) => Array.AsReadOnly(parts);
    public static bool IsHard(char tile) => tile is 'b' or 'g' or 'o' or 'n' or 'j' or 'v' or '!';
    public static bool IsProtected(int x, int y) => y == 0 && x != SpawnX;

    public static IReadOnlyList<int> PickPrices { get; } = Array.AsReadOnly(new[] { 24, 78, 162 });
    public static IReadOnlyList<int> PackPrices { get; } = Array.AsReadOnly(new[] { 36, 105, 198 });
    public static IReadOnlyList<int> RopePrices { get; } = Array.AsReadOnly(new[] { 32, 90, 175 });
    public static IReadOnlyList<int> StoragePrices { get; } = Array.AsReadOnly(new[] { 45, 110, 210 });
    public static int StorageCapacity(int level) => 12 + 12 * level;
    public static bool IsProcessed(string item) => item is "copperBar" or "ironBar" or "wire" or "cell";

    // Platforms are independent of rock. A miner can descend from them on a
    // rope if the existing tunnel below is open. They never cross either shaft.
    public static bool HasDepotPlatform(int x, int y) =>
        Depots.Any(depot => y == depot.Y && Math.Abs(x - depot.X) <= 1);

    public static int PickStrength(int level) => 4 + level * 2;
    public static int Capacity(int level) => 10 + 5 * level;
    public static int RopeCapacity(int level) => 17 + 19 * level;
    private static IReadOnlyList<string> LegacyRows { get; } = Array.AsReadOnly(Build(alcoves: false));
    public static IReadOnlyList<string> Rows { get; } = Array.AsReadOnly(Build(alcoves: true));
    internal static char LegacyTile(int x, int y) => y < 0 ? '.' : LegacyRows[y][x];

    public static int Cell(int x, int y) => (y - StartY) * Width + x;
    public static (int X, int Y) Position(int cell) => (cell % Width, cell / Width + StartY);
    public static char Tile(int x, int y) => y < 0 ? '.' : Rows[y][x];
    public static DeepwellMaterial? Material(char tile) => Materials.FirstOrDefault(m => m.Tile == tile);

    private static string[] Build(bool alcoves)
    {
        var rock = new char[Height][];
        for (int y = 0; y < Height; y++)
        {
            rock[y] = new char[Width];
            for (int x = 0; x < Width; x++)
            {
                rock[y][x] = y < OriginalHeight
                    ? y < 5 + (x * 7 % 4) ? 'd' : y < 26 + (x * 3 % 9) ? 's' : 'h'
                    : y < 68 + (x * 5 % 7) ? 'b' : y < 86 + (x * 3 % 7) ? 'g' : y < 101 + (x * 2 % 5) ? 'o' : 'n';
            }
        }

        // Hand-placed lenses follow a shallow seam, then fault east and branch into bedrock.
        Lens(7, 10, 4, 2, 'c'); Lens(16, 5, 3, 2, 'u'); Lens(23, 8, 4, 2, 'u');
        Lens(12, 14, 3, 2, 'u'); Lens(18, 19, 4, 2, 'c'); Lens(28, 17, 3, 3, 'i');
        Lens(4, 23, 3, 2, 'u'); Lens(13, 26, 4, 3, 'i'); Lens(24, 28, 4, 2, 'u');
        Lens(5, 35, 4, 3, 'c'); Lens(20, 36, 4, 2, 'i'); Lens(27, 44, 4, 3, 'i');
        Lens(10, 46, 5, 2, 'u'); Lens(21, 49, 3, 3, 'c');
        Lens(5, 15, 3, 2, '.'); Lens(24, 23, 4, 2, '.'); Lens(9, 33, 4, 3, '.');
        Lens(25, 38, 4, 3, '.'); Lens(16, 52, 5, 2, '.');

        // The abandoned starter cut is accessible from the station on day one.
        for (int y = 0; y < 3; y++) rock[y][SpawnX] = '.';
        rock[52][16] = '*';

        // The deep fault, galleries and baffles use stable authored coordinates.
        Lens(10, 63, 4, 2, 'j'); Lens(22, 71, 4, 3, 'j'); Lens(25, 77, 4, 2, 'i');
        Lens(7, 91, 5, 3, 'j'); Lens(24, 92, 5, 4, 'v'); Lens(12, 103, 4, 3, 'v');
        Lens(24, 110, 4, 2, 'v'); Lens(11, 111, 4, 2, '.');
        Lens(13, 62, 3, 2, '.'); Lens(19, 73, 3, 2, '.');
        for (int y = 56; y <= 83; y++)
            rock[y][16] = y is 56 or 65 or 72 or 77 ? (y < 72 ? 'b' : 'g') : '.';
        for (int y = 80; y <= 83; y++)
            for (int x = 14; x <= 27; x++) rock[y][x] = '.';
        for (int y = 84; y <= 111; y++)
            rock[y][20] = y is 84 or 95 or 105 ? (y < 95 ? 'g' : y < 105 ? 'o' : 'n') : '.';
        for (int y = 97; y <= 101; y++)
            for (int x = 19; x <= 23; x++) rock[y][x] = x == 23 && y == 101 ? 'v' : '.';
        for (int x = 19; x <= 23; x++) rock[110][x] = '.';
        if (alcoves)
        {
            for (int y = 51; y <= 53; y++)
                for (int x = 7; x <= 15; x++) rock[y][x] = '.';
            for (int y = 80; y <= 83; y++)
                for (int x = 24; x <= 30; x++) rock[y][x] = '.';
        }
        rock[RelicY][RelicX] = '!';
        return rock.Select(row => new string(row)).ToArray();

        void Lens(int cx, int cy, int rx, int ry, char tile)
        {
            for (int dy = -ry; dy <= ry; dy++)
                for (int dx = -rx; dx <= rx; dx++)
                    if (cx + dx >= 0 && cx + dx < Width && cy + dy >= 0 && cy + dy < Height
                        && dx * dx * ry * ry + dy * dy * rx * rx <= rx * rx * ry * ry)
                        rock[cy + dy][cx + dx] = tile;
        }
    }
}
