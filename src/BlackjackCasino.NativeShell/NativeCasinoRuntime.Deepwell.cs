using System.Text.Json;
using BlackjackCasino.Core.Deepwell;

namespace BlackjackCasino.HostShared;

internal sealed partial class NativeCasinoRuntime
{
    private DeepwellSession? deepwell;

    internal object? ApplyDeepwell(JsonElement message)
    {
        deepwell ??= new DeepwellSession(ProfileDirectory);
        var snapshot = deepwell.Handle(message);
        return snapshot is null ? null : new { Snapshot = snapshot, SoundEnabled = Preferences.SoundEnabled };
    }
}
