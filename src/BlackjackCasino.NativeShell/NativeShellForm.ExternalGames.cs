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
    private async Task OpenDescentAsync()
    {
        if (closing || descentProcess is not null || runtime.HandInProgress) return;

        FormWindowState previousState = WindowState;
        hostAudio.Suspend();
        Process? process = null;
        try
        {
            bool german = runtime.Preferences.Language == UiLanguagePreference.German;
            ProcessStartInfo start = NativeDescentLaunch.CreateStartInfo(
                AppContext.BaseDirectory, german);
            process = Process.Start(start)
                ?? throw new InvalidOperationException("Godot could not be started.");
            descentProcess = process;
            Enabled = false;
            WindowState = FormWindowState.Minimized;
            status.Text = "Midnight Descent is running.";
            await process.WaitForExitAsync();
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidOperationException or System.ComponentModel.Win32Exception)
        {
            if (!closing && !IsDisposed)
                status.Text = "Midnight Descent: " + ex.Message;
        }
        finally
        {
            if (ReferenceEquals(descentProcess, process)) descentProcess = null;
            process?.Dispose();
            if (!closing && !IsDisposed)
            {
                Enabled = true;
                WindowState = previousState == FormWindowState.Minimized
                    ? FormWindowState.Normal : previousState;
                Activate();
                RefreshLobbySnapshot();
                hostAudio.Update(activeMode, runtime.Preferences);
            }
        }
    }

    private async Task OpenIndustriesAsync()
    {
        if (closing || industriesProcess is not null || runtime.HandInProgress) return;

        FormWindowState previousState = WindowState;
        hostAudio.Suspend();
        Process? process = null;
        try
        {
            bool german = runtime.Preferences.Language == UiLanguagePreference.German;
            ProcessStartInfo start = NativeIndustriesLaunch.CreateStartInfo(
                AppContext.BaseDirectory, german);
            process = Process.Start(start)
                ?? throw new InvalidOperationException("Godot could not be started.");
            industriesProcess = process;
            Enabled = false;
            WindowState = FormWindowState.Minimized;
            status.Text = "Midnight Industries is running.";
            await process.WaitForExitAsync();
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException
            or InvalidOperationException or System.ComponentModel.Win32Exception)
        {
            if (!closing && !IsDisposed)
                status.Text = "Midnight Industries: " + ex.Message;
        }
        finally
        {
            if (ReferenceEquals(industriesProcess, process)) industriesProcess = null;
            process?.Dispose();
            if (!closing && !IsDisposed)
            {
                Enabled = true;
                WindowState = previousState == FormWindowState.Minimized
                    ? FormWindowState.Normal : previousState;
                Activate();
                RefreshLobbySnapshot();
                hostAudio.Update(activeMode, runtime.Preferences);
            }
        }
    }

}
