using System.Drawing;
using System.Diagnostics;
using System.Text.Json;
using BlackjackCasino.HostShared;
using BlackjackCasino.Core.Hosting;
using BlackjackCasino.Update;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private void RefreshNativeUpdates()
    {
        if (!updatesOpen || activeMode is not null || !listening) return;
        string? version = FileVersionInfo.GetVersionInfo(Application.ExecutablePath).ProductVersion;
        Post("lobby.updates.snapshot", new
        {
            InstalledVersion = string.IsNullOrWhiteSpace(version) ? "NativeShell" : version,
            Channel = (runtime.Preferences.UpdateChannel ?? NativeInstallChannel).ToManifestValue(),
            Status = updateStatus,
            Busy = checkingUpdates,
            CanCheck = !checkingUpdates,
            CanInstall = managedRelease && !checkingUpdates
                && availableUpdates && pendingUpdate is not null
                && UpdaterLauncher.IsAvailable,
            UpdateAvailable = availableUpdates,
        });
    }

    private async Task CheckNativeUpdatesAsync()
    {
        if (closing || checkingUpdates) return;
        checkingUpdates = true;
        availableUpdates = false;
        pendingUpdate = null;
        updateStatus = managedRelease
            ? "Checking casino updates…"
            : "Checking the published release manifest (read-only)…";
        RefreshNativeUpdates();
        try
        {
            UpdateChannel channel = runtime.Preferences.UpdateChannel ?? NativeInstallChannel;
            string? version = FileVersionInfo.GetVersionInfo(Application.ExecutablePath).ProductVersion;
            if (!SemanticVersion.TryParse(version ?? "", out SemanticVersion current))
                current = SemanticVersion.Parse("0.1.0");
            UpdateCheckResult result = await updateService.CheckAsync(
                channel, current, updateCancellation.Token);
            if (closing || IsDisposed) return;
            availableUpdates = result.UpdateAvailable;
            pendingUpdate = managedRelease && result.UpdateAvailable
                && NativeReleaseChannelPolicy.MayInstall(current, channel)
                ? result.Manifest : null;
            updateStatus = result.UpdateAvailable
                ? "A published " + channel.ToManifestValue() + " build is available ("
                    + result.LatestVersion + "). "
                    + (pendingUpdate is not null ? "Ready to install." : "Installation is restricted.")
                : "Published " + channel.ToManifestValue() + " releases checked. "
                    + (managedRelease ? "No newer build detected." : "Test candidate installation is disabled.");
        }
        catch (OperationCanceledException) when (closing || updateCancellation.IsCancellationRequested)
        {
            return;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException
            or InvalidDataException or JsonException or FormatException)
        {
            if (closing || IsDisposed) return;
            updateStatus = ("Cannot check published releases: " + ex.Message)
                .Substring(0, Math.Min(2048, ("Cannot check published releases: " + ex.Message).Length));
        }
        finally
        {
            checkingUpdates = false;
            if (!closing && !IsDisposed) RefreshNativeUpdates();
        }
    }

    private async Task InstallManagedReleaseUpdateAsync()
    {
        if (!managedRelease || checkingUpdates || pendingUpdate is null || closing
            || activeMode is not null || !UpdaterLauncher.IsAvailable)
            return;
        checkingUpdates = true;
        updateStatus = "Revalidating casino update…";
        RefreshNativeUpdates();
        try
        {
            string? productVersion = FileVersionInfo.GetVersionInfo(
                Application.ExecutablePath).ProductVersion;
            if (!SemanticVersion.TryParse(productVersion ?? "", out SemanticVersion installed))
                throw new InvalidDataException("NativeShell version could not be verified.");
            UpdateChannel selectedChannel = runtime.Preferences.UpdateChannel ??
                (installed.PreRelease is null ? UpdateChannel.Stable : UpdateChannel.Development);
            if (!NativeReleaseChannelPolicy.MayInstall(installed, selectedChannel))
                throw new InvalidOperationException(
                    "Updates from a different channel are blocked until the native release transition is verified.");
            UpdateCheckResult latest = await updateService.CheckAsync(
                selectedChannel, installed, updateCancellation.Token);
            if (!latest.UpdateAvailable)
            {
                updateStatus = "This release is already up to date.";
                pendingUpdate = null;
                availableUpdates = false;
                return;
            }
            SemanticVersion updaterVersion = UpdaterLauncher.CurrentVersion ?? installed;
            if (CasinoUpdateService.MinimumUpdaterVersion(latest.Manifest) > updaterVersion)
                throw new InvalidOperationException("The installed updater is too old for this release.");
            pendingUpdate = latest.Manifest;
            updateStatus = "Downloading and verifying casino update…";
            RefreshNativeUpdates();
            string path = await updateService.DownloadAsync(
                latest.Manifest.Package, cancellationToken: updateCancellation.Token);
            // Mutable Development manifests can change during the download.
            UpdateCheckResult check = await updateService.CheckAsync(
                selectedChannel, installed, updateCancellation.Token);
            if (!check.UpdateAvailable
                || !Equals(check.Manifest.Package, latest.Manifest.Package))
                throw new InvalidDataException(
                    "The Development release changed while downloading. Check for updates again.");

            updateStatus = "Update verified. Closing NativeShell for installation…";
            RefreshNativeUpdates();
            UpdaterLauncher.Launch(path, latest.Manifest.Package.Sha256);
            // The updater waits for this process and restarts NativeShell directly.
            Close();
        }
        catch (OperationCanceledException) when (closing || updateCancellation.IsCancellationRequested)
        {
            // The main form is already shutting down.
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException
            or HttpRequestException or InvalidDataException or InvalidOperationException
            or System.ComponentModel.Win32Exception)
        {
            updateStatus = "NativeShell update failed: " + error.Message;
        }
        finally
        {
            checkingUpdates = false;
            if (!closing && !IsDisposed) RefreshNativeUpdates();
        }
    }

}
