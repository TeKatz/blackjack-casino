using System.Text.Json;
using BlackjackCasino.Core.CurioHouse;

namespace BlackjackCasino.HostShared;

internal sealed partial class NativeCasinoRuntime
{
    private CurioHouseSession? curioHouse;

    internal object? ApplyCurioHouse(JsonElement message) =>
        (curioHouse ??= new CurioHouseSession(ProfileDirectory)).Handle(message);
}
