using System.Drawing;
using System.Runtime.InteropServices;
using System.Text.Json;
using BlackjackCasino.Update;
using Microsoft.Web.WebView2.WinForms;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    // Session-local development tool. No settings, saves or monitor display modes are modified.
    private readonly System.Windows.Forms.Timer resolutionResize = new() { Interval = 120 };
    private ContextMenuStrip? resolutionMenu;
    private Size? resolutionTarget;
    private string? resolutionBaseTitle;
    private WebView2? resolutionAppliedBrowser;
    private readonly SemaphoreSlim resolutionGate = new(1, 1);
    private bool ResolutionToolsEnabled => unattendedSmoke || !managedRelease
        || NativeInstallChannel == UpdateChannel.Development;

    private void InitializeResolutionPreview()
    {
        resolutionBaseTitle = Text;
        resolutionResize.Tick += async (_, _) =>
        {
            resolutionResize.Stop();
            if (!closing && browser is { } web) await ApplyResolutionPreviewAsync(web);
        };
        content.SizeChanged += (_, _) => QueueResolutionResize();
        DpiChanged += (_, _) => QueueResolutionResize();
    }

    private void QueueResolutionResize()
    {
        if (closing || resolutionTarget is null) return;
        resolutionResize.Stop();
        resolutionResize.Start();
    }

    internal static Rectangle FitResolutionPreview(Size available, Size target)
    {
        if (available.Width <= 0 || available.Height <= 0
            || target.Width <= 0 || target.Height <= 0) return Rectangle.Empty;
        double scale = Math.Min((double)available.Width / target.Width,
            (double)available.Height / target.Height);
        int width = Math.Max(1, (int)Math.Floor(target.Width * scale));
        int height = Math.Max(1, (int)Math.Floor(target.Height * scale));
        return new Rectangle((available.Width - width) / 2,
            (available.Height - height) / 2, width, height);
    }

    private void ShowResolutionMenu()
    {
        if (!ResolutionToolsEnabled || closing || resolutionMenu is { Visible: true }) return;
        resolutionMenu?.Dispose();
        var menu = new ContextMenuStrip { ShowImageMargin = false };
        resolutionMenu = menu;
        menu.Items.Add(new ToolStripLabel("Development · Resolution preview"));
        menu.Items.Add(new ToolStripSeparator());
        AddPreset(menu, "Native / actual window (reset)", null);
        AddPreset(menu, "Full HD · 1920 × 1080", new Size(1920, 1080));
        AddPreset(menu, "QHD / 2K · 2560 × 1440", new Size(2560, 1440));
        AddPreset(menu, "UHD / 4K · 3840 × 2160", new Size(3840, 2160));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(new ToolStripLabel("F8 to change or reset · F11 fullscreen"));
        menu.Items.Add(new ToolStripLabel("WebView2 only · external game windows unchanged"));
        if (resolutionTarget is { } target && browser is { } web)
        {
            double fit = Math.Min((double)web.Width / target.Width,
                (double)web.Height / target.Height);
            menu.Items.Add(new ToolStripLabel($"Target {target.Width} × {target.Height} · fit {fit:P0}"));
        }
        menu.Show(content, new Point(Math.Max(0, content.ClientSize.Width - menu.PreferredSize.Width - 12), 12));
    }

    private void AddPreset(ContextMenuStrip menu, string label, Size? target)
    {
        var item = new ToolStripMenuItem(label) { Checked = resolutionTarget == target };
        item.Click += async (_, _) => await SetResolutionPreviewAsync(target);
        menu.Items.Add(item);
    }

    internal async Task SetResolutionPreviewAsync(Size? target)
    {
        if (!ResolutionToolsEnabled || closing) return;
        if (target is { } size && size != new Size(1920, 1080)
            && size != new Size(2560, 1440) && size != new Size(3840, 2160))
            throw new ArgumentOutOfRangeException(nameof(target));
        resolutionTarget = target;
        resolutionResize.Stop();
        if (browser is { } web) await ApplyResolutionPreviewAsync(web);
    }

    private async Task ApplyResolutionPreviewAsync(WebView2 web)
    {
        if (closing || web != browser || web.CoreWebView2 is null) return;
        // A resize and a preset change may arrive while CDP is completing.
        // Serialize them, read the latest target inside the gate, and do not
        // report completion to a reset caller while an override is still active.
        await resolutionGate.WaitAsync();
        try
        {
            if (closing || web != browser || web.CoreWebView2 is not { } core) return;
            if (resolutionTarget is not { } target)
            {
                if (resolutionAppliedBrowser == web)
                    await RestoreNativeResolutionAsync(web);
                if (closing || web != browser) return;
                web.Dock = DockStyle.Fill;
                Text = resolutionBaseTitle ?? "Blackjack Casino";
                return;
            }

            Rectangle bounds = FitResolutionPreview(content.ClientSize, target);
            if (bounds.IsEmpty) return;
            web.Dock = DockStyle.None;
            web.Bounds = bounds;
            double dpi = Math.Max(1, web.DeviceDpi) / 96.0;
            double fit = Math.Min(1, Math.Min(bounds.Width / (target.Width * dpi),
                bounds.Height / (target.Height * dpi)));
            if (fit <= 0) return;
            // Width and height are actual emulated CSS viewport metrics, not
            // a CSS transform of the existing page. Chromium handles input.
            string metrics = JsonSerializer.Serialize(new
            {
                width = target.Width, height = target.Height,
                deviceScaleFactor = 1, mobile = false,
                screenWidth = target.Width, screenHeight = target.Height,
                scale = fit,
            });
            resolutionAppliedBrowser = web;
            await core.CallDevToolsProtocolMethodAsync("Emulation.setDeviceMetricsOverride", metrics);
            if (closing || web != browser) return;
            Text = $"{resolutionBaseTitle} — DEV {target.Width} × {target.Height} ({fit:P0}) · F8";
        }
        catch (Exception ex) when (ex is COMException or InvalidOperationException or ArgumentException)
        {
            if (closing || web != browser) return;
            resolutionTarget = null;
            try
            {
                await RestoreNativeResolutionAsync(web);
            }
            catch (Exception resetError) when (resetError is COMException or InvalidOperationException) { }
            if (closing || web != browser) return;
            resolutionAppliedBrowser = null;
            web.Dock = DockStyle.Fill;
            Text = resolutionBaseTitle ?? "Blackjack Casino";
            if (!unattendedSmoke)
                MessageBox.Show(this, "Resolution preview could not be applied. Native size restored.\n\n" + ex.Message,
                    "Resolution preview", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        finally
        {
            resolutionGate.Release();
        }
    }

    private async Task RestoreNativeResolutionAsync(WebView2 web)
    {
        if (closing || web != browser || web.CoreWebView2 is not { } core) return;

        // Explicitly remove the emulated viewport, DPR and compositor scale
        // before clearing the override. A CDP acknowledgement alone is not a
        // native controller resize, especially when QHD and UHD have the same fit.
        await core.CallDevToolsProtocolMethodAsync("Emulation.setDeviceMetricsOverride",
            "{\"width\":0,\"height\":0,\"deviceScaleFactor\":0,\"mobile\":false,\"scale\":1}");
        if (closing || web != browser) return;
        await core.CallDevToolsProtocolMethodAsync("Emulation.clearDeviceMetricsOverride", "{}");
        if (closing || web != browser) return;

        // Force a real child-window bounds change even when letterboxing did
        // not change the host size, so WebView2 publishes its native viewport.
        web.Dock = DockStyle.None;
        Size nativeSize = content.ClientSize;
        if (nativeSize.Width > 1 && nativeSize.Height > 0)
        {
            web.Bounds = new Rectangle(0, 0, nativeSize.Width - 1, nativeSize.Height);
            await Task.Yield();
            if (closing || web != browser) return;
        }
        web.Dock = DockStyle.Fill;
        content.PerformLayout();
        resolutionAppliedBrowser = null;
    }

    private void DisposeResolutionPreview()
    {
        resolutionResize.Stop();
        resolutionResize.Dispose();
        resolutionMenu?.Dispose();
        resolutionMenu = null;
        resolutionAppliedBrowser = null;
    }
}
