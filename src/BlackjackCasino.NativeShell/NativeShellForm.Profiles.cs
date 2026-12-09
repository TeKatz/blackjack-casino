using System.Drawing;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

internal sealed partial class NativeShellForm
{
    private bool profileManagerOpen;

    private void OpenPlayerProfiles()
    {
        var manager = profileManager;
        if (manager is null || profileManagerOpen || closing || activeMode is not null) return;
        bool de = runtime.Preferences.Language == UiLanguagePreference.German;
        string T(string en, string german) => de ? german : en;
        if (checkingUpdates || detachedEmpire is { IsDisposed: false } || valleySession is not null || !runtime.CanSwitchProfile)
        {
            MessageBox.Show(this, T("Finish the current operation and close detached game windows before switching profiles.",
                "Schließe laufende Vorgänge und separate Spielfenster ab, bevor du das Profil wechselst."),
                "The Midnight Club", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }
        profileManagerOpen = true;
        var colors = (Background: Color.FromArgb(12, 27, 24), Panel: Color.FromArgb(26, 47, 39),
            Gold: Color.FromArgb(234, 205, 143), Text: Color.FromArgb(225, 233, 221));
        using var dialog = new Form
        {
            Text = "The Midnight Club · " + T("Player Profiles", "Spielerprofile"),
            StartPosition = FormStartPosition.CenterParent, FormBorderStyle = FormBorderStyle.FixedDialog,
            MaximizeBox = false, MinimizeBox = false, ShowInTaskbar = false, ClientSize = new Size(660, 430),
            BackColor = colors.Background, ForeColor = colors.Text, Font = new Font("Segoe UI", 10)
        };
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(18), ColumnCount = 1, RowCount = 6 };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 46));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 30));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));
        dialog.Controls.Add(layout);
        var heading = new Label { Text = T("Player Profiles", "Spielerprofile"), Dock = DockStyle.Fill,
            ForeColor = colors.Gold, Font = new Font("Georgia", 23, FontStyle.Bold), TextAlign = ContentAlignment.MiddleLeft };
        layout.Controls.Add(heading);
        layout.Controls.Add(new Label { Text = T("Every career has its own wallet, saves and progress. Your existing profile stays untouched.",
            "Jede Karriere hat eigenes Guthaben, Spielstände und Fortschritt. Dein bisheriges Profil bleibt erhalten."),
            Dock = DockStyle.Fill, ForeColor = colors.Text });
        var list = new ListBox { Dock = DockStyle.Fill, BackColor = colors.Panel, ForeColor = colors.Text,
            BorderStyle = BorderStyle.FixedSingle, IntegralHeight = false, DisplayMember = "Label" };
        layout.Controls.Add(list);
        var note = new Label { Text = T("Developer profiles unlock F8 and unfinished game modes.", "Dev-Profile schalten F8 und unfertige Spielmodi frei."),
            Dock = DockStyle.Fill, ForeColor = colors.Gold, TextAlign = ContentAlignment.MiddleLeft };
        layout.Controls.Add(note);
        var name = new TextBox { Dock = DockStyle.Fill, MaxLength = 48, BackColor = colors.Panel, ForeColor = colors.Text,
            PlaceholderText = T("New profile name", "Name des neuen Profils"), Margin = new Padding(0, 7, 0, 6) };
        layout.Controls.Add(name);
        var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.LeftToRight, WrapContents = false };
        layout.Controls.Add(actions);
        Button Button(string label, EventHandler click)
        {
            var button = new Button { Text = label, AutoSize = true, Height = 36, FlatStyle = FlatStyle.Flat,
                BackColor = colors.Panel, ForeColor = colors.Gold, Padding = new Padding(6, 0, 6, 0) };
            button.FlatAppearance.BorderColor = colors.Gold;
            button.Click += click; actions.Controls.Add(button); return button;
        }
        CasinoProfileEntry? Selected() => (list.SelectedItem as ProfileRow)?.Entry;
        void Populate(Guid selected)
        {
            list.Items.Clear();
            foreach (var p in manager.Profiles)
                list.Items.Add(new ProfileRow(p, p.Name + (p.Developer ? "  ·  DEV" : "") +
                    (p.Id == manager.Active.Id ? T("  ·  Active", "  ·  Aktiv") : "")));
            for (int i = 0; i < list.Items.Count; i++)
                if (((ProfileRow)list.Items[i]).Entry.Id == selected) { list.SelectedIndex = i; break; }
        }
        void Report(Exception error) => MessageBox.Show(dialog,
            T("Profile operation failed. Existing saves were not reset.", "Profilvorgang fehlgeschlagen. Bestehende Spielstände wurden nicht zurückgesetzt.")
                + "\n\n" + error.Message, "The Midnight Club", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        void Request(Guid id, bool? developer = null)
        {
            if (!runtime.CanSwitchProfile || checkingUpdates)
                throw new InvalidOperationException(T("Finish the current operation first.", "Schließe zuerst den laufenden Vorgang ab."));
            // A failed save must leave the current runtime and registry selection intact.
            runtime.Persist();
            Rectangle bounds = RestoreBounds;
            PendingProfileSwitch = new(id, ProfilePresentation.Capture(runtime.Preferences,
                bounds.Width > 0 ? bounds.Width : ClientSize.Width, bounds.Height > 0 ? bounds.Height : ClientSize.Height,
                WindowState == FormWindowState.Maximized, FormBorderStyle == FormBorderStyle.None), developer);
            dialog.DialogResult = DialogResult.OK;
        }
        void Run(Action operation)
        {
            try { operation(); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidOperationException or ArgumentException or System.Text.Json.JsonException)
            { Report(ex); }
        }
        var load = Button(T("Load", "Laden"), (_, _) => Run(() =>
        {
            if (Selected() is { } p && p.Id != manager.Active.Id) Request(p.Id);
        }));
        var create = Button(T("Create & load", "Erstellen & laden"), (_, _) => Run(() =>
        {
            string value = name.Text.Trim();
            if (value.Length == 0) value = T("New Profile", "Neues Profil") + " " + manager.Profiles.Count;
            var created = manager.Create(value);
            Populate(created.Id);
            Request(created.Id);
        }));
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
        }));
        var close = Button(T("Close", "Schließen"), (_, _) => dialog.DialogResult = DialogResult.Cancel);
        dialog.CancelButton = close;
        void RefreshActions()
        {
            var selected = Selected();
            load.Enabled = selected is not null && selected.Id != manager.Active.Id;
            rename.Enabled = selected is not null && !string.IsNullOrWhiteSpace(name.Text);
            create.Enabled = manager.Profiles.Count < 100;
            developerButton.Enabled = selected?.Id == manager.Active.Id;
            developerButton.Text = manager.Active.Developer ? T("Disable DEV", "DEV deaktivieren") : T("Enable DEV", "DEV aktivieren");
        }
        list.SelectedIndexChanged += (_, _) => RefreshActions();
        name.TextChanged += (_, _) => RefreshActions();
        list.DoubleClick += (_, _) => { if (load.Enabled) load.PerformClick(); };
        Populate(manager.Active.Id);
        RefreshActions();
        try
        {
            if (dialog.ShowDialog(this) == DialogResult.OK && PendingProfileSwitch is not null)
                BeginInvoke(new Action(Close));
        }
        finally { profileManagerOpen = false; }
    }

    private sealed record ProfileRow(CasinoProfileEntry Entry, string Label);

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
