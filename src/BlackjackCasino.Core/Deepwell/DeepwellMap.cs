namespace BlackjackCasino.Core.Deepwell;

public sealed record DeepwellMaterial(string Id, char Tile, int Hardness, int Price);
public sealed record DeepwellRecipe(string Id, string Input, int Quantity, string Output, int Ticks, int Power);

public static class DeepwellMap
{
    // Coordinates in this map are permanent. A new named map can be registered alongside it.
    public const string Id = "lantern-ridge-v1";
    public const int Width = 32;
    public const int Height = 56;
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
        new("copperBar", '\0', 0, 27), new("ironBar", '\0', 0, 39)
    });

    public static IReadOnlyList<DeepwellRecipe> Recipes { get; } = Array.AsReadOnly(new DeepwellRecipe[]
    {
        new("copper", "copper", 2, "copperBar", 110, 4),
        new("iron", "iron", 2, "ironBar", 160, 5)
    });

    public static IReadOnlyList<int> PickPrices { get; } = Array.AsReadOnly(new[] { 24, 78, 162 });
    public static IReadOnlyList<int> PackPrices { get; } = Array.AsReadOnly(new[] { 36, 105, 198 });
    public static IReadOnlyList<int> RopePrices { get; } = Array.AsReadOnly(new[] { 32, 90, 175 });
    public static int Capacity(int level) => 10 + 5 * level;
    public static int RopeCapacity(int level) => 17 + 19 * level;
    public static IReadOnlyList<string> Rows { get; } = Array.AsReadOnly(Build());

    public static int Cell(int x, int y) => (y - StartY) * Width + x;
    public static (int X, int Y) Position(int cell) => (cell % Width, cell / Width + StartY);
    public static char Tile(int x, int y) => y < 0 ? '.' : Rows[y][x];
    public static DeepwellMaterial? Material(char tile) => Materials.FirstOrDefault(m => m.Tile == tile);

    private static string[] Build()
    {
        var rock = new char[Height][];
        for (int y = 0; y < Height; y++)
        {
            rock[y] = new char[Width];
            for (int x = 0; x < Width; x++)
            {
                rock[y][x] = y < 5 + (x * 7 % 4) ? 'd' : y < 26 + (x * 3 % 9) ? 's' : 'h';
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
