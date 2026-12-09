using System.Drawing;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private Form? valleyAssetWindow;

    private void CloseValleyAssetWindow()
    {
        Form? window = valleyAssetWindow;
        valleyAssetWindow = null;
        if (window is { IsDisposed: false }) window.Close();
    }

    private async void OpenValleyAssetWindow(object? sender, CoreWebView2NewWindowRequestedEventArgs args)
    {
        args.Handled = true;
        string page = "https://" + VirtualHost + "/valley-lab-window.html";
        // Only a user gesture in the trusted lobby may open this one local editor page.
        // Every other popup remains blocked. The editor has no native message bridge.
        if (closing || !runtime.DeveloperProfile || activeMode is not null || !args.IsUserInitiated
            || !string.Equals(args.Uri, page, StringComparison.Ordinal)
            || browser?.CoreWebView2 is not CoreWebView2 opener
            || !ReferenceEquals(sender, opener)
            || !IsTrusted(null, opener.Source)
            || valleyAssetWindow is { IsDisposed: false }) return;
        var deferral = args.GetDeferral();
        Form? window = null;
        try
        {
            var childWindow = new Form
            {
                Text = "Midnight Valley · Asset Lab",
                ClientSize = new Size(1120, 850),
                MinimumSize = new Size(520, 440),
                StartPosition = FormStartPosition.CenterScreen,
                BackColor = Color.FromArgb(38, 62, 55),
                ShowInTaskbar = true,
            };
            window = childWindow;
            var web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = childWindow.BackColor };
            childWindow.Controls.Add(web);
            valleyAssetWindow = childWindow;
            childWindow.FormClosed += (_, _) =>
            {
                if (ReferenceEquals(valleyAssetWindow, childWindow)) valleyAssetWindow = null;
            };
            childWindow.Show(this);
            await web.EnsureCoreWebView2Async(await environment.Value);
            if (closing || childWindow.IsDisposed || !ReferenceEquals(browser?.CoreWebView2, opener))
            {
                if (!childWindow.IsDisposed) childWindow.Close();
                return;
            }
            CoreWebView2 core = web.CoreWebView2
                ?? throw new InvalidOperationException("Asset Lab WebView2 initialization failed.");
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.SetVirtualHostNameToFolderMapping(VirtualHost, frontendFolder, CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += (_, navigation) =>
            {
                if (!string.Equals(navigation.Uri, page, StringComparison.Ordinal)
                    && !string.Equals(navigation.Uri, "about:blank", StringComparison.Ordinal))
                    navigation.Cancel = true;
            };
            core.NewWindowRequested += (_, popup) => popup.Handled = true;
            core.PermissionRequested += (_, permission) => permission.State = CoreWebView2PermissionState.Deny;
            core.WindowCloseRequested += (_, _) => { if (!childWindow.IsDisposed) childWindow.Close(); };
            args.NewWindow = core;
        }
        catch (Exception ex) when (ex is InvalidOperationException or System.Runtime.InteropServices.COMException
            or IOException or UnauthorizedAccessException)
        {
            if (window is { IsDisposed: false }) window.Close();
        }
        finally { deferral.Complete(); }
    }
}
