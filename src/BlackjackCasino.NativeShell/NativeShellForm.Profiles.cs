using BlackjackCasino.Core.Coop;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private bool profileManagerOpen, switchingProfile;

    private bool CanChangeCareer => !checkingUpdates && detachedEmpire is not { IsDisposed: false }
        && valleySession is null && runtime.CanSwitchProfile && activeMode is null;

    private void RequestProfileSwitch(CasinoProfileSwitch change)
    {
        if (closing || switchingProfile || routeSwitchPending || profileManager is null) return;
        switchingProfile = true;
        // Never dispose WebView2 inside its own message callback.
        BeginInvoke(new Action(() => _ = ChangeCareerAsync(change)));
    }

    private async Task ChangeCareerAsync(CasinoProfileSwitch change)
    {
        if (closing || profileManager is not { } manager) return;
        var previous = runtime;
        try
        {
            if (!CanChangeCareer || routeSwitchPending || !File.Exists(Path.Combine(frontendFolder, "lobby.html")))
                throw new InvalidOperationException();
            routeSwitchPending = true;
            var target = manager.TargetDirectory(change);
            var nextEnvironment = target == previous.ProfileDirectory ? environment : BrowserEnvironment(target);
            // Start the isolated browser while fading over the still-live lobby.
            var cover = routeTransition.CoverAsync(null, !previous.Preferences.AnimationsEnabled);
            await Task.WhenAll(cover, nextEnvironment.Value).WaitAsync(TimeSpan.FromMilliseconds(BrowserInitializationTimeoutMs));
            if (closing) return;
            if (!CanChangeCareer) throw new InvalidOperationException();
            runtime = manager.SwitchCareer(previous, change, out var team);
            environment = nextEnvironment;
            lobbyController = new NativeLobbyController(runtime);
            partnership = team;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDataException
            or InvalidOperationException or ArgumentException or System.Text.Json.JsonException or TimeoutException
            or OperationCanceledException or System.Runtime.InteropServices.COMException or System.ComponentModel.Win32Exception or OverflowException)
        {
            if (closing) return;
            switchingProfile = routeSwitchPending = false;
            routeTransition.Dismiss();
            if (change.Second.HasValue) Post("coop.switch-blocked", new { Success = false });
            else MessageBox.Show(this, runtime.Preferences.Language == UiLanguagePreference.German
                ? "Profilwechsel fehlgeschlagen. Bitte prüfe den Spielstand und versuche es erneut."
                : "Profile switch failed. Check the save and try again.",
                "The Midnight Club", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        // The window, audio and message loop survive. Drop all career-specific
        // views and let the normal lobby UI-ready handshake reveal the new one.
        switchingProfile = false;
        valleyState = null;
        valleyProfile = 1;
        valleyClock = 0;
        resolutionResize.Stop();
        resolutionTarget = null;
        resolutionAppliedBrowser = null;
        empireLastPersist = DateTimeOffset.UtcNow;
        lobbyBrowserDisabled = false;
        seatDestination = change.Second.HasValue ? (shopOpen ? "shop" : recordsPage) : null;
        StartLobby();
        if (!ReferenceEquals(previous, runtime))
        {
            try { previous.Dispose(); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDataException
                or InvalidOperationException or ArgumentException or System.Text.Json.JsonException)
            {
                MessageBox.Show(this, ex.Message, "The Midnight Club", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }
    }

    private ProfilePresentation CapturePresentation()
    {
        var bounds = RestoreBounds;
        return ProfilePresentation.Capture(runtime.Preferences,
            bounds.Width > 0 ? bounds.Width : ClientSize.Width, bounds.Height > 0 ? bounds.Height : ClientSize.Height,
            WindowState == FormWindowState.Maximized, FormBorderStyle == FormBorderStyle.None);
    }

    private void OpenPlayerProfiles()
    {
        var manager = profileManager;
        if (manager is null || profileManagerOpen || switchingProfile || routeSwitchPending || closing || activeMode is not null) return;
        bool de = runtime.Preferences.Language == UiLanguagePreference.German;
        string T(string en, string german) => de ? german : en;
        if (!CanChangeCareer)
        {
            MessageBox.Show(this, T("Finish the current operation and close detached game windows before switching profiles.",
                "Schließe laufende Vorgänge und separate Spielfenster ab, bevor du das Profil wechselst."),
                "The Midnight Club", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }
        profileManagerOpen = true;
        var culture = CultureInfo.GetCultureInfo(de ? "de-DE" : "en-US");
        var colors = (Background: Color.FromArgb(10, 23, 21), Panel: Color.FromArgb(25, 45, 37),
            Gold: Color.FromArgb(234, 205, 143), Text: Color.FromArgb(225, 233, 221),
            Muted: Color.FromArgb(164, 186, 173), Border: Color.FromArgb(95, 119, 96));
        using var dialog = new Form
        {
            Text = "The Midnight Club · " + T("Player Profiles", "Spielerprofile"),
            StartPosition = FormStartPosition.CenterParent, FormBorderStyle = FormBorderStyle.FixedDialog,
            MaximizeBox = false, MinimizeBox = false, ShowInTaskbar = false, ClientSize = new Size(960, 620),
            AutoScaleMode = AutoScaleMode.Dpi, AutoScaleDimensions = new SizeF(96, 96), BackColor = colors.Background, ForeColor = colors.Text,
            Font = new Font("Segoe UI", 10)
        };
        using var headingFont = new Font("Georgia", 24, FontStyle.Bold);
        using var nameFont = new Font("Georgia", 17, FontStyle.Bold);
        using var cardFont = new Font("Segoe UI", 10, FontStyle.Bold);
        using var smallFont = new Font("Segoe UI", 9);
        using var valueFont = new Font("Georgia", 18, FontStyle.Bold);
        string Num(long v) => v.ToString("N0", culture);
        string Cash(decimal v) => "$" + v.ToString("N2", culture);
        string Duration(long seconds) => (seconds / 3600).ToString("N0", culture) + "h " + (seconds % 3600 / 60).ToString("00") + "m";
        string Status(CasinoProfileEntry p) => (p.Id == manager.Active.Id ? T("ACTIVE", "AKTIV") + "  ·  " : "")
            + (p.Cooperative ? T("LOCAL CO-OP", "LOKALER KOOP") : p.Developer ? "DEV" : "STANDARD");

        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(20), ColumnCount = 1, RowCount = 4 };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 112));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 72));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 54));
        dialog.Controls.Add(layout);
        var header = new ProfileSurface { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 12), Padding = new Padding(18, 8, 18, 8) };
        var headerContent = new TableLayoutPanel { Dock = DockStyle.Fill, BackColor = Color.Transparent, ColumnCount = 1, RowCount = 3 };
        headerContent.RowStyles.Add(new RowStyle(SizeType.Absolute, 18));
        headerContent.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        headerContent.RowStyles.Add(new RowStyle(SizeType.Absolute, 23));
        header.Controls.Add(headerContent);
        Label LabelFor(string value, Font font, Color color) => new()
        { Text = value, Font = font, ForeColor = color, BackColor = Color.Transparent, Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true, Margin = new Padding(0) };
        headerContent.Controls.Add(LabelFor("THE MIDNIGHT CLUB  /  " + T("PRIVATE CAREERS", "PRIVATE KARRIEREN"), smallFont, colors.Gold));
        headerContent.Controls.Add(LabelFor(T("Player Profiles", "Spielerprofile"), headingFont, colors.Gold));
        headerContent.Controls.Add(LabelFor(T("Independent careers. One club. Your existing progress stays safe.",
            "Unabhängige Karrieren. Ein Club. Dein bisheriger Fortschritt bleibt erhalten."), smallFont, colors.Muted));
        layout.Controls.Add(header);

        var body = new TableLayoutPanel { Dock = DockStyle.Fill, Margin = new Padding(0), ColumnCount = 2, RowCount = 1 };
        body.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 44));
        body.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 56));
        layout.Controls.Add(body);
        var left = new TableLayoutPanel { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 10, 0),
            ColumnCount = 1, RowCount = 2 };
        left.RowStyles.Add(new RowStyle(SizeType.Absolute, 27));
        left.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        left.Controls.Add(LabelFor(T("YOUR PROFILES", "DEINE PROFILE"), cardFont, colors.Gold));
        var list = new ListBox { Dock = DockStyle.Fill, BackColor = colors.Background, ForeColor = colors.Text,
            BorderStyle = BorderStyle.None, IntegralHeight = false, DisplayMember = "Label",
            DrawMode = DrawMode.OwnerDrawFixed, ItemHeight = 91, AccessibleName = T("Player profiles", "Spielerprofile") };
        left.Controls.Add(list);
        body.Controls.Add(left, 0, 0);
        var portraits = new Dictionary<string, Bitmap>();
        void DrawPortrait(Graphics g, string id, Rectangle target)
        {
            if (!portraits.TryGetValue(id, out var portrait))
            {
                if (id.Length > 40 || !id.All(c => char.IsAsciiLetterOrDigit(c) || c == '-')) return;
                string path = Path.Combine(frontendFolder, "shop", "portraits", id + (id == "house-guest" ? ".jpg" : ".png"));
                try
                {
                    using var original = Image.FromFile(path);
                    portrait = new Bitmap(original, 80, 80);
                    portraits.Add(id, portrait);
                }
                catch (Exception ex) when (ex is IOException or ArgumentException or UnauthorizedAccessException or OutOfMemoryException) { return; }
            }
            g.DrawImage(portrait, target);
        }
        list.DrawItem += (_, e) =>
        {
            if (e.Index < 0 || e.Index >= list.Items.Count) return;
            var row = (ProfileRow)list.Items[e.Index];
            int U(int n) => (int)Math.Round(n * list.DeviceDpi / 96d);
            bool selected = (e.State & DrawItemState.Selected) != 0;
            using var backdrop = new SolidBrush(colors.Background);
            e.Graphics.FillRectangle(backdrop, e.Bounds);
            var rect = Rectangle.Inflate(e.Bounds, -U(2), -U(4));
            if (rect.Width < U(80) || rect.Height < U(30)) return;
            using var fill = new LinearGradientBrush(rect, selected ? Color.FromArgb(54, 75, 52) : colors.Panel,
                selected ? Color.FromArgb(23, 46, 36) : Color.FromArgb(16, 31, 28), 35f);
            using var line = new Pen(selected ? colors.Gold : colors.Border);
            e.Graphics.FillRectangle(fill, rect);
            e.Graphics.DrawRectangle(line, rect.X, rect.Y, rect.Width - 1, rect.Height - 1);
            using var emblem = new SolidBrush(Color.FromArgb(14, 33, 27));
            var icon = new Rectangle(rect.X + U(10), rect.Y + U(15), U(46), U(46));
            e.Graphics.FillEllipse(emblem, icon);
            e.Graphics.DrawEllipse(line, icon);
            TextRenderer.DrawText(e.Graphics, row.Team?.Emblem ?? "◆", nameFont, icon, colors.Gold,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
            if (row.Team is { } team)
            {
                DrawPortrait(e.Graphics, team.First.Look.Portrait, new Rectangle(icon.X, icon.Y, U(31), U(31)));
                DrawPortrait(e.Graphics, team.Second.Look.Portrait, new Rectangle(icon.X + U(16), icon.Y + U(16), U(31), U(31)));
            }
            int x = rect.X + U(66), width = Math.Max(1, rect.Right - x - U(10));
            void Draw(string value, Font font, Color color, int y, int h) =>
                TextRenderer.DrawText(e.Graphics, value, font, new Rectangle(x, rect.Y + U(y), width, U(h)),
                    color, TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix | TextFormatFlags.VerticalCenter);
            Draw(row.Entry.Name, cardFont, colors.Text, 6, 24);
            Draw(Status(row.Entry), smallFont, row.Entry.Developer ? Color.FromArgb(139, 195, 220) : colors.Gold, 30, 18);
            Draw(row.Team is { } duo ? duo.First.Look.Name + " + " + duo.Second.Look.Name : row.Overview is { } stat ? T("Level ", "Level ") + stat.Level + "  ·  " + Cash(stat.Bankroll)
                : T("Saved data unavailable", "Speicherdaten nicht verfügbar"), smallFont, colors.Muted, 50, 20);
            if ((e.State & DrawItemState.Focus) != 0)
                ControlPaint.DrawFocusRectangle(e.Graphics, Rectangle.Inflate(rect, -2, -2), colors.Gold, colors.Panel);
        };
        void ScaleCards() => list.ItemHeight = (int)Math.Round(91 * list.DeviceDpi / 96d);
        dialog.Shown += (_, _) => ScaleCards();
        dialog.DpiChanged += (_, _) => ScaleCards();

        var detail = new ProfileSurface { Dock = DockStyle.Fill, Padding = new Padding(15), Margin = new Padding(0, 0, 0, 0) };
        var detailLayout = new TableLayoutPanel { Dock = DockStyle.Fill, BackColor = Color.Transparent, ColumnCount = 1, RowCount = 4 };
        detailLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 24));
        detailLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
        detailLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        detailLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 43));
        detail.Controls.Add(detailLayout);
        var selectedStatus = LabelFor("", smallFont, colors.Gold);
        var selectedName = LabelFor("", nameFont, colors.Text);
        detailLayout.Controls.Add(selectedStatus);
        detailLayout.Controls.Add(selectedName);
        var stats = new TableLayoutPanel { Dock = DockStyle.Fill, Margin = new Padding(0, 4, 0, 4),
            BackColor = Color.Transparent, ColumnCount = 2, RowCount = 3 };
        stats.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        stats.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        for (int i = 0; i < 3; i++) stats.RowStyles.Add(new RowStyle(SizeType.Percent, 100f / 3));
        detailLayout.Controls.Add(stats);
        var captions = new List<Label>();
        Label Metric(string title, int col, int row)
        {
            var tile = new ProfileSurface { Dock = DockStyle.Fill, Margin = new Padding(3), Padding = new Padding(9, 3, 9, 3) };
            var metric = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, BackColor = Color.Transparent };
            metric.RowStyles.Add(new RowStyle(SizeType.Absolute, 21));
            metric.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
            var caption = LabelFor(title, smallFont, colors.Muted);
            captions.Add(caption);
            metric.Controls.Add(caption);
            var value = LabelFor("—", valueFont, colors.Gold);
            metric.Controls.Add(value);
            tile.Controls.Add(metric);
            stats.Controls.Add(tile, col, row);
            return value;
        }
        var levelValue = Metric("LEVEL", 0, 0);
        var bankrollValue = Metric("BANKROLL", 1, 0);
        var prestigeValue = Metric("PRESTIGE", 0, 1);
        var coinsValue = Metric(T("SHOP COINS", "SHOP-PUNKTE"), 1, 1);
        var masteryValue = Metric("LIFETIME MASTERY", 0, 2);
        var timeValue = Metric(T("PLAYTIME", "SPIELZEIT"), 1, 2);
        string[] soloTitles = captions.Select(c => c.Text).ToArray();
        var note = LabelFor("", smallFont, colors.Muted);
        detailLayout.Controls.Add(note);
        body.Controls.Add(detail, 1, 0);

        var inputPanel = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3, Margin = new Padding(0, 8, 0, 0) };
        inputPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 18));
        inputPanel.RowStyles.Add(new RowStyle(SizeType.Absolute, 27));
        inputPanel.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        inputPanel.Controls.Add(LabelFor(T("PROFILE NAME", "PROFILNAME"), smallFont, colors.Gold));
        var name = new TextBox { Dock = DockStyle.Fill, MaxLength = 48, BackColor = colors.Panel, ForeColor = colors.Text,
            PlaceholderText = T("Name for a new career or rename", "Name für eine neue Karriere oder Umbenennung"),
            Margin = new Padding(0), AccessibleName = T("Profile name", "Profilname") };
        inputPanel.Controls.Add(name);
        inputPanel.Controls.Add(LabelFor(manager.Active.Developer
            ? T("Enter a team name and choose + Co-op to set up two local players.",
                "Teamnamen eingeben und mit + Koop zwei lokale Spieler einrichten.")
            : T("Create a fresh career or rename the selected profile. No existing save is replaced.",
                "Erstelle eine frische Karriere oder benenne das gewählte Profil um. Kein Spielstand wird ersetzt."), smallFont, colors.Muted));
        layout.Controls.Add(inputPanel);
        var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.LeftToRight, WrapContents = false, Margin = new Padding(0, 8, 0, 0) };
        layout.Controls.Add(actions);
        Button Button(string label, EventHandler click, int emphasis = 0)
        {
            var button = new ProfileActionButton(emphasis) { Text = label, AutoSize = true, Height = 38,
                MinimumSize = new Size(104, 38), FlatStyle = FlatStyle.Flat, UseMnemonic = false,
                Padding = new Padding(10, 0, 10, 0), Margin = new Padding(0, 0, 8, 0) };
            button.Click += click; actions.Controls.Add(button); return button;
        }
        CasinoProfileEntry? Selected() => (list.SelectedItem as ProfileRow)?.Entry;
        void Populate(Guid selected)
        {
            list.BeginUpdate();
            try
            {
                list.Items.Clear();
                foreach (var p in manager.Profiles)
                {
                    var team = manager.ReadPartnership(p, runtime);
                    var overview = p.Cooperative ? null : p.Id == manager.Active.Id ? NativeProfileOverview.FromLive(runtime) : manager.ReadOverview(p);
                    list.Items.Add(new ProfileRow(p, overview, team, p.Name + " · " + Status(p) +
                        (overview is { } stat ? " · Level " + stat.Level + " · " + Cash(stat.Bankroll) : "")));
                }
                for (int i = 0; i < list.Items.Count; i++)
                    if (((ProfileRow)list.Items[i]).Entry.Id == selected) { list.SelectedIndex = i; break; }
            }
            finally { list.EndUpdate(); }
        }
        void RefreshDetails()
        {
            var row = list.SelectedItem as ProfileRow;
            var stat = row?.Overview;
            selectedName.Text = row?.Entry.Name ?? "—";
            selectedStatus.Text = row is null ? "" : Status(row.Entry);
            selectedStatus.ForeColor = row?.Entry.Developer == true ? Color.FromArgb(139, 195, 220) : colors.Gold;
            for (int i = 0; i < captions.Count; i++) captions[i].Text = soloTitles[i];
            if (row?.Entry.Cooperative == true)
            {
                captions[0].Text = T("PLAYER 1", "SPIELER 1");
                captions[1].Text = T("PLAYER 2", "SPIELER 2");
                captions[2].Text = captions[3].Text = "LEVEL  /  PRESTIGE";
                captions[4].Text = captions[5].Text = "BANKROLL";
                var team = row.Team;
                string Rank(Partner seat) => Num(seat.Level) + "  /  " + Num(seat.Prestige);
                string NameOf(Partner seat) => seat.Look.Name.Length > 13 ? seat.Look.Name[..12] + "…" : seat.Look.Name;
                levelValue.Text = team is null ? "—" : NameOf(team.First);
                bankrollValue.Text = team is null ? "—" : NameOf(team.Second);
                prestigeValue.Text = team is null ? "—" : Rank(team.First);
                coinsValue.Text = team is null ? "—" : Rank(team.Second);
                masteryValue.Text = team is null ? "—" : Cash(team.First.Bankroll);
                timeValue.Text = team is null ? "—" : Cash(team.Second.Bankroll);
                note.Text = team is null ? T("Team data unavailable.", "Teamdaten nicht verfügbar.") :
                    team.Configured ? T("Local partnership · separate careers", "Lokale Partnerschaft · getrennte Karrieren") :
                    T("Load to finish setup.", "Zum Einrichten laden.");
                return;
            }
            levelValue.Text = stat is null ? "—" : Num(stat.Level);
            bankrollValue.Text = stat is null ? "—" : Cash(stat.Bankroll);
            prestigeValue.Text = stat is null ? "—" : Num(stat.Prestige);
            coinsValue.Text = stat is null ? "—" : Num(stat.Coins);
            masteryValue.Text = stat is null ? "—" : Num(stat.Mastery) + " MP";
            timeValue.Text = stat is null ? "—" : Duration(stat.PlaytimeSeconds);
            string source = row?.Entry.Id == manager.Active.Id ? T("Live career", "Aktuelle Karriere") :
                row?.Entry.Initialized == false && stat is not null ? T("New career", "Neue Karriere") : T("Last saved values", "Zuletzt gespeicherte Werte");
            note.Text = stat is null ? T("Saved statistics unavailable. Loading still uses normal save protection.",
                "Speicherwerte nicht verfügbar. Beim Laden greift der normale Spielstandschutz.") :
                source + (stat.LastPlayed is { } last ? " · " + T("Last played: ", "Zuletzt gespielt: ") + last.ToLocalTime().ToString("g", culture) : "") +
                "\n" + (row?.Entry.Developer == true ? T("Developer tools and unfinished games enabled.", "Entwicklerwerkzeuge und unfertige Spiele freigeschaltet.") :
                    T("Standard career · Developer tools disabled.", "Standardkarriere · Entwicklerwerkzeuge deaktiviert."));
        }
        void Report(Exception error) => MessageBox.Show(dialog,
            T("Profile operation failed. Existing saves were not reset.", "Profilvorgang fehlgeschlagen. Bestehende Spielstände wurden nicht zurückgesetzt.")
                + "\n\n" + error.Message, "The Midnight Club", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        CasinoProfileSwitch? requested = null;
        void Request(Guid id, bool? developer = null)
        {
            if (!runtime.CanSwitchProfile || checkingUpdates)
                throw new InvalidOperationException(T("Finish the current operation first.", "Schließe zuerst den laufenden Vorgang ab."));
            requested = new(id, CapturePresentation(), developer);
            dialog.DialogResult = DialogResult.OK;
        }
        void Run(Action operation)
        {
            try { operation(); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDataException or InvalidOperationException or ArgumentException or System.Text.Json.JsonException)
            { Report(ex); }
        }
        var load = Button(T("Load", "Laden"), (_, _) => Run(() =>
        {
            if (Selected() is { } p && p.Id != manager.Active.Id) Request(p.Id);
        }), 1);
        var create = Button(T("Create & load", "Erstellen & laden"), (_, _) => Run(() =>
        {
            string value = name.Text.Trim();
            if (value.Length == 0) value = T("New Profile", "Neues Profil") + " " + manager.Profiles.Count;
            var created = manager.Create(value);
            Populate(created.Id);
            Request(created.Id);
        }), 1);
        Button? coop = manager.Active.Developer ? Button(T("+ Co-op", "+ Koop"), (_, _) => Run(() =>
        {
            string value = name.Text.Trim();
            var created = manager.Create(value.Length == 0 ? "Team " + manager.Profiles.Count : value, cooperative: true);
            Populate(created.Id);
            Request(created.Id);
        }), 1) : null;
        var rename = Button(T("Rename", "Umbenennen"), (_, _) => Run(() =>
        {
            if (Selected() is { } p && !string.IsNullOrWhiteSpace(name.Text))
            { manager.Rename(p.Id, name.Text); Populate(p.Id); name.Clear(); }
        }));
        var developerButton = Button(T("Developer profile", "Dev-Profil"), (_, _) => Run(() =>
        {
            var active = manager.Active;
            if (active.Developer)
            {
                if (MessageBox.Show(dialog, T("Disable developer tools for this profile?", "Entwicklerwerkzeuge für dieses Profil deaktivieren?"),
                    "The Midnight Club", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes) Request(active.Id, false);
            }
            else if (PromptDeveloperAccess(dialog, de)) Request(active.Id, true);
        }), 2);
        var close = Button(T("Close", "Schließen"), (_, _) => dialog.DialogResult = DialogResult.Cancel);
        dialog.CancelButton = close;
        void RefreshActions()
        {
            var selected = Selected();
            load.Enabled = selected is not null && selected.Id != manager.Active.Id;
            rename.Enabled = selected is not null && !string.IsNullOrWhiteSpace(name.Text);
            create.Enabled = manager.Profiles.Count < 100;
            if (coop is not null) coop.Enabled = create.Enabled;
            developerButton.Visible = !manager.Active.Cooperative;
            developerButton.Enabled = !manager.Active.Cooperative && selected?.Id == manager.Active.Id;
            developerButton.Text = manager.Active.Developer ? T("Disable DEV", "DEV deaktivieren") : T("Enable DEV", "DEV aktivieren");
            RefreshDetails();
        }
        list.SelectedIndexChanged += (_, _) => RefreshActions();
        name.TextChanged += (_, _) => RefreshActions();
        list.DoubleClick += (_, _) => { if (load.Enabled) load.PerformClick(); };
        Populate(manager.Active.Id);
        RefreshActions();
        try
        {
            if (dialog.ShowDialog(this) == DialogResult.OK && requested is not null)
                RequestProfileSwitch(requested);
        }
        finally
        {
            foreach (var image in portraits.Values) image.Dispose();
            profileManagerOpen = false;
            if (IsCooperative && !switchingProfile) RefreshLobbySnapshot();
        }
    }

    private sealed record ProfileRow(CasinoProfileEntry Entry, NativeProfileOverview? Overview, Partnership? Team, string Label);

    private sealed class ProfileSurface : Panel
    {
        public ProfileSurface() { DoubleBuffered = true; ResizeRedraw = true; }
        protected override void OnPaintBackground(PaintEventArgs e)
        {
            if (ClientSize.Width < 2 || ClientSize.Height < 2) { base.OnPaintBackground(e); return; }
            using var fill = new LinearGradientBrush(ClientRectangle, Color.FromArgb(38, 57, 43), Color.FromArgb(14, 30, 26), 38f);
            using var edge = new Pen(Color.FromArgb(112, 115, 77));
            e.Graphics.FillRectangle(fill, ClientRectangle);
            e.Graphics.DrawRectangle(edge, 0, 0, ClientSize.Width - 1, ClientSize.Height - 1);
        }
    }

    private sealed class ProfileActionButton : Button
    {
        // Runtime-only styling is immutable and is not a designer-serialized property.
        private readonly int emphasis;
        internal ProfileActionButton(int emphasis) { this.emphasis = emphasis; }
        protected override void OnPaint(PaintEventArgs e)
        {
            if (Width < 2 || Height < 2) return;
            var gold = Color.FromArgb(232, 201, 130);
            var ink = Color.FromArgb(12, 30, 24);
            Color top = !Enabled ? Color.FromArgb(28, 40, 35) : emphasis == 1 ? gold :
                emphasis == 2 ? Color.FromArgb(40, 71, 79) : Color.FromArgb(35, 57, 45);
            Color bottom = !Enabled ? top : emphasis == 1 ? Color.FromArgb(168, 129, 64) : ink;
            if (Enabled && ClientRectangle.Contains(PointToClient(System.Windows.Forms.Cursor.Position))) top = ControlPaint.Light(top, .18f);
            using var fill = new LinearGradientBrush(ClientRectangle, top, bottom, 90f);
            using var edge = new Pen(!Enabled ? Color.FromArgb(65, 80, 68) : emphasis == 2 ? Color.FromArgb(132, 188, 212) : gold);
            e.Graphics.FillRectangle(fill, ClientRectangle);
            e.Graphics.DrawRectangle(edge, 0, 0, Width - 1, Height - 1);
            TextRenderer.DrawText(e.Graphics, Text, Font, ClientRectangle,
                !Enabled ? Color.FromArgb(140, 157, 145) : emphasis == 1 ? ink : gold,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPrefix);
            if (Focused && ShowFocusCues) ControlPaint.DrawFocusRectangle(e.Graphics, Rectangle.Inflate(ClientRectangle, -4, -4));
        }
    }

    private static bool PromptDeveloperAccess(IWin32Window owner, bool de)
    {
        using var dialog = new Form { Text = de ? "Dev-Profil aktivieren" : "Enable developer profile",
            StartPosition = FormStartPosition.CenterParent, FormBorderStyle = FormBorderStyle.FixedDialog,
            MaximizeBox = false, MinimizeBox = false, ShowInTaskbar = false, ClientSize = new Size(365, 150),
            BackColor = Color.FromArgb(12, 27, 24), ForeColor = Color.FromArgb(234, 205, 143), Font = new Font("Segoe UI", 10) };
        var label = new Label { Text = de ? "Entwicklerpasswort eingeben:" : "Enter developer password:", Left = 18, Top = 14, Width = 330, Height = 25 };
        var input = new TextBox { Left = 18, Top = 42, Width = 329, MaxLength = 4, UseSystemPasswordChar = true };
        var status = new Label { Left = 18, Top = 73, Width = 330, Height = 24, ForeColor = Color.Salmon };
        var accept = new Button { Text = de ? "Aktivieren" : "Enable", Left = 177, Top = 104, Width = 85, Height = 32 };
        var cancel = new Button { Text = de ? "Abbrechen" : "Cancel", Left = 267, Top = 104, Width = 80, Height = 32, DialogResult = DialogResult.Cancel };
        accept.Click += (_, _) =>
        {
            bool valid = DeveloperProfileAccess.Verify(input.Text);
            input.Clear();
            if (valid) dialog.DialogResult = DialogResult.OK;
            else { status.Text = de ? "Falsches Passwort." : "Incorrect password."; input.Focus(); }
        };
        dialog.Controls.AddRange([label, input, status, accept, cancel]);
        dialog.AcceptButton = accept; dialog.CancelButton = cancel;
        return dialog.ShowDialog(owner) == DialogResult.OK;
    }
}
