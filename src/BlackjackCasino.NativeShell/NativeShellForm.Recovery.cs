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
    private void ScheduleFailure(string message)
    {
        if (closing || browserFailed || IsDisposed || !IsHandleCreated) return;
        var source = browser;
        BeginInvoke(new Action(() => { if (browser == source) FailBrowser(message); }));
    }

    private void FailBrowser(string message)
    {
        if (closing || browserFailed) return;
        // Keep the failing phase for the real Windows smoke-test diagnostics.
        string failure = message + " [" + BrowserStartupDiagnostic + "]";
        browserStartupPhase = "failed: " + failure;
        initializationWatchdog.Stop();
        watchdog.Stop();
        routeSwitchPending = false;
        routeTransition.Dismiss(); // Recovery controls must never be hidden.
        empireRefresh.Stop();
        loungeRefresh.Stop();
        loungeTowerRefresh.Stop();
        if (activeMode is null)
        {
            // The native WinForms home remains the emergency route when React
            // or WebView2 is unavailable. Do not spin in a reload/failure loop.
            lobbyBrowserDisabled = true;
            DisposeBrowser();
            ShowHome();
            status.Text = failure;
            if (managedRelease && !unattendedSmoke)
                System.Windows.Forms.MessageBox.Show(this, message,
                    "NativeShell browser recovery", MessageBoxButtons.OK,
                    MessageBoxIcon.Warning);
            return;
        }
        browserFailed = true;
        watchdog.Stop();
        string mode = activeMode;
        DisposeBrowser();
        ShowRecovery(mode, message,
            File.Exists(Path.Combine(frontendFolder, PageFor(mode))));
    }

    private void ShowRecovery(string mode, string problem, bool assetsAvailable)
    {
        routeSwitchPending = false;
        routeTransition.Dismiss();
        activeMode = mode;
        DisposeBrowser();
        content.Controls.Clear();

        var choices = new BrowserRecoverySession(assetsAvailable, legacyGamesAvailable: false);
        var recovery = new TableLayoutPanel
        {
            Dock = DockStyle.Fill, RowCount = 3, ColumnCount = 1,
            BackColor = Color.FromArgb(7, 23, 20),
            Padding = new Padding(35),
        };
        recovery.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        recovery.RowStyles.Add(new RowStyle(SizeType.Percent, 40));
        recovery.RowStyles.Add(new RowStyle(SizeType.Absolute, 55));
        recovery.RowStyles.Add(new RowStyle(SizeType.Percent, 60));
        recovery.Controls.Add(new Label
        {
            Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter,
            ForeColor = Color.WhiteSmoke,
            Font = new Font("Segoe UI", 15),
            Text = "Browserwiederherstellung — " + mode + "\n" + problem
                + "\nKeine Einsätze werden automatisch wiederholt.",
        }, 0, 0);

        var actions = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.LeftToRight,
            WrapContents = false,
        };
        var retry = MakeButton("Erneut versuchen", () =>
        {
            if (choices.TryChoose(BrowserRecoveryAction.RetryModern))
                _ = OpenModeAsync(mode);
        });
        retry.Enabled = assetsAvailable;
        actions.Controls.Add(retry);
        actions.Controls.Add(MakeButton("Zur Lobby", () =>
        {
            if (choices.TryChoose(BrowserRecoveryAction.ReturnToLobby))
                ReturnToHome();
        }));
        recovery.Controls.Add(actions, 0, 1);
        content.Controls.Add(recovery);
        status.Text = problem;
    }

    private void DisposeBrowser()
    {
        localTable = null;
        tableRequest = Guid.Empty;
        valleySession = null;
        CloseValleyAssetWindow();
        lobbyEmpireRefresh.Stop();
        lastLobbyEmpireCredits = null;
        initializationWatchdog.Stop();
        watchdog.Stop();
        listening = ready = false;
        WebView2? old = browser;
        browser = null;
        if (old is null) return;
        content.Controls.Remove(old);
        old.Dispose();
    }

}
