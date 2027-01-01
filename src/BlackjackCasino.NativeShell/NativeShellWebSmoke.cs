using System.Windows.Forms;
using System.Text.Json;
using BlackjackCasino.Core;
using BlackjackCasino.Core.Hosting;
using BlackjackCasino.HostShared;

namespace BlackjackCasino.NativeShell;

/// <summary>
/// True Windows STA/WebView2 integration check. Unlike the protocol smoke,
/// this navigates each bundled page and waits for React's UI-ready handshake.
/// Uses a unique temporary save and browser profile, never installed player data.
/// </summary>
internal static class NativeShellWebSmoke
{
    // WebView2's cold environment/controller initialization can be substantially
    // slower on a clean GitHub Actions Windows runner than on a developer PC.
    // The UI acknowledgement has a separate bounded deadline in NativeShellForm.
    private const int StartupPollAttempts =
        (NativeShellForm.BrowserInitializationTimeoutMs +
         NativeShellForm.BrowserUiReadyTimeoutMs + 5000) / 100;

    internal static int Run()
    {
        string root = Path.Combine(Path.GetTempPath(),
            "blackjack-native-web-smoke-" + Guid.NewGuid().ToString("N"));
        int result = 1;
        bool fullRegression = Environment.GetEnvironmentVariable("CASINO_WEB_SMOKE_FAST") != "1";
        var areas = (Environment.GetEnvironmentVariable("CASINO_WEB_SMOKE_AREAS") ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToHashSet(StringComparer.Ordinal);
        var routeAreas = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["blackjack"] = "blackjack", ["roulette"] = "roulette", ["texas-holdem"] = "poker",
            ["reels"] = "reels", ["indian-ruby"] = "ruby", ["frankenstein"] = "slots", ["neon-vault"] = "neonvault",
            ["nine-lives"] = "ninelives", ["casino-empire"] = "empire", ["chill-lounge"] = "lounge",
            ["midnight-merge"] = "merge", ["midnight-dice"] = "dice", ["midnight-manor"] = "manor"
        };
        var knownAreas = routeAreas.Values.Concat(new[]
        {
            "slots", "tables", "lounge-shared", "asset-compliance", "gambit", "district", "arcade", "valley", "hotline", "jewels", "deepwell", "curio-house",
            "chess", "sudoku", "solitaire", "wordsearch", "memory", "jigsaw", "minesweeper",
            "puzzles", "adventure", "towerdefense", "singularity", "billiards", "pinball", "scratchcards"
        }).ToHashSet(StringComparer.Ordinal);
        // Missing/unknown scope or a newly registered route preserves the old
        // all-route smoke rather than silently skipping an unmapped game.
        bool scoped = !fullRegression && areas.Count > 0 && areas.All(knownAreas.Contains)
            && NativeRouteCatalog.WebRoutes.All(route => routeAreas.ContainsKey(route.WebModeId!));
        bool SelectedRoute(string mode) => routeAreas.TryGetValue(mode, out string? area) && areas.Contains(area);
        bool SelectedLounge(string area) => fullRegression || areas.Contains("lounge-shared") || areas.Contains(area);
        bool testGambit = !scoped || areas.Contains("gambit");
        bool testValley = fullRegression || (scoped && areas.Contains("valley"));
        Console.WriteLine(fullRegression ? "WebView2 full regression" :
            scoped ? "WebView2 impact smoke: " + string.Join(", ", areas.OrderBy(x => x)) : "WebView2 fast packaged smoke");
        // Exercise the complete read-only legacy-import route before opening a
        // real Windows WebView2 session. All files are synthetic and temporary.
        string legacy = Path.Combine(root, "legacy");
        Directory.CreateDirectory(legacy);
        File.WriteAllText(Path.Combine(legacy, "player-state.json"),
            JsonSerializer.Serialize(new AppPreferences { Bankroll = 1975.25m }));
        File.WriteAllText(Path.Combine(legacy, "profile.json"),
            JsonSerializer.Serialize(new PlayerProfileState { DisplayName = "Cutover Web Smoke", Jewels = new BlackjackCasino.Core.Jewels.JewelCareer { Unlocked = 50, Stars = [3,3,3,1] } }));
        var importedRound = new RoundHistoryEntry(
            Guid.NewGuid(), DateTimeOffset.UtcNow.AddSeconds(-20), DateTimeOffset.UtcNow,
            1975.25m, 1975.25m, 10m, 0m, 0m, 0m, new GameRules(), [], [], [], []);
        File.WriteAllText(Path.Combine(legacy, "hand-history.json"),
            JsonSerializer.Serialize(new[] { importedRound }));
        byte[] originalHistory = File.ReadAllBytes(Path.Combine(legacy, "hand-history.json"));
        string candidate = NativeHostMigration.Stage(legacy, "web-smoke",
            checkRunningHost: false);
        if (NativeHostMigration.OpenCandidate(legacy, "web-smoke") != candidate)
            throw new InvalidDataException("Staged WebView2 candidate was not verified.");
        // Run the real managed Development presentation: the React lobby must
        // occupy the entire native window, without the migration tab strip or
        // preview diagnostic footer.
        using var form = new NativeShellForm(candidate,
            migrationCandidate: true, managedRelease: true, unattendedSmoke: true);
        if (form.Controls.Count != 1 || form.Controls[0] is not Panel host
            || host.Dock != DockStyle.Fill)
            throw new InvalidOperationException(
                "Managed NativeShell still exposes migration navigation or diagnostic footer.");

        form.Shown += async (_, _) =>
        {
            try
            {
                // Exercise the actual startup path and avoid racing a second
                // WebView2 initialization against the initial React lobby.
                bool startupLobbyReady = false;
                for (int attempt = 0; attempt < StartupPollAttempts; attempt++)
                {
                    if (form.BrowserMode is null && form.BrowserReady
                        && form.BrowserCore is not null)
                    {
                        startupLobbyReady = true;
                        break;
                    }
                    if (form.BrowserStartupDiagnostic.Contains("phase=failed:", StringComparison.Ordinal))
                        break;
                    await Task.Delay(100);
                }
                if (!startupLobbyReady)
                    throw new InvalidOperationException(
                        "Native React startup lobby did not acknowledge its UI. " +
                        form.BrowserStartupDiagnostic);
                string imported = await form.BrowserCore!.ExecuteScriptAsync(
                    "(()=>{const p=document.querySelector('.profile-widget');"
                    + "const b=document.querySelector('.lobby-finances');"
                    + "return Boolean(p?.textContent?.includes('Cutover Web Smoke')"
                    + "&&b?.textContent?.includes('1,975.25'))})()");
                if (imported != "true")
                    throw new InvalidOperationException(
                        "The imported profile/wallet was not restored in the real React lobby.");
                // News is a one-time startup dialog, not a preview-only mock.
                // It must contain editorial copy from the installed offline feed.
                string newsOpened = await form.BrowserCore.ExecuteScriptAsync(
                    "(()=>{const dialog=document.querySelector('dialog.casino-news-editorial');"
                    + "return !!dialog?.open&&dialog.querySelectorAll('.news-editorial-item').length>0"
                    + "&&!!dialog.querySelector('.news-editorial-enter')"
                    + "&&dialog.querySelector('.news-editorial-body').getBoundingClientRect().height>0"
                    + "&&dialog.querySelector('.news-editorial-item').getBoundingClientRect().height>0;})()");
                if (newsOpened != "true")
                    throw new InvalidOperationException(
                        "NativeShell first launch did not open its editorial News dialog.");
                if (Environment.GetEnvironmentVariable("CASINO_EXPECT_RELEASE_NEWS") == "1")
                {
                    if (!NativePlayerNews.Current.ReleaseSpecific)
                        throw new InvalidOperationException("The generated local patchnotes were not loaded for this release.");
                    string actualNews = await form.BrowserCore.ExecuteScriptAsync(
                        "document.querySelector('.news-editorial-shell')?.dataset.releaseSpecific==='true'"
                        + " && document.querySelectorAll('.news-editorial-item').length=== "
                        + NativePlayerNews.Current.Entries.Length);
                    if (actualNews != "true")
                        throw new InvalidOperationException("Release-specific patchnotes did not reach the lobby.");
                }
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('dialog.casino-news-editorial .news-editorial-enter')?.click()");
                await Task.Delay(100);
                string newsClosed = await form.BrowserCore.ExecuteScriptAsync(
                    "!document.querySelector('dialog.casino-news-editorial')");
                if (newsClosed != "true")
                    throw new InvalidOperationException("News could not be dismissed.");

                // The same native preview used by F8 must produce real responsive
                // viewport metrics, even on a runner without a 4K monitor.
                const string viewportMetrics = "JSON.stringify([window.innerWidth,window.innerHeight,window.devicePixelRatio])";
                string originalMetrics = await form.BrowserCore!.ExecuteScriptAsync(viewportMetrics);
                foreach (var target in fullRegression
                    ? new[] { new Size(1920, 1080), new Size(2560, 1440), new Size(3840, 2160) }
                    : new[] { new Size(1920, 1080), new Size(2560, 1440) })
                {
                    await form.SetResolutionPreviewAsync(target);
                    bool matched = false;
                    for (int attempt = 0; attempt < 30; attempt++)
                    {
                        string metrics = await form.BrowserCore!.ExecuteScriptAsync(
                            $"window.innerWidth==={target.Width} && window.innerHeight==={target.Height} && window.devicePixelRatio===1");
                        if (metrics == "true") { matched = true; break; }
                        await Task.Delay(100);
                    }
                    if (!matched)
                        throw new InvalidOperationException($"Resolution preview did not expose {target.Width} × {target.Height} CSS pixels.");
                    if (target.Width is 1920 or 2560)
                    {
                        const string measure = """
                            (()=>{const header=document.querySelector('.lobby-topbar'),
                              rail=document.querySelector('.editorial-nav'),
                              avatar=document.querySelector('.editorial-profile .cosmetic-frame'),
                              label=document.querySelector('.editorial-nav .lobby-nav-label'),
                              member=document.querySelector('.editorial-profile strong'),
                              action=document.querySelector('.editorial-home .lobby-gold-button');
                              if(!header||!rail||!avatar||!label||!member||!action)return false;
                              const box=e=>e.getBoundingClientRect(),font=e=>parseFloat(getComputedStyle(e).fontSize);
                              const h=box(header),n=box(rail),p=box(avatar);
                              const m={header:h.height,rail:n.width,avatar:p.width,label:font(label),member:font(member),action:font(action)};
                              if(innerWidth===1920){window.__lobbyFhd=m;return true;}
                              const b=window.__lobbyFhd;
                              return !!b&&Object.keys(m).every(k=>m[k]>=b[k]*1.18)
                                &&p.width>=72&&h.right<=innerWidth+2&&n.bottom<=innerHeight+2
                                &&[...header.children].every(e=>box(e).right<=innerWidth+2);
                            })()
                            """;
                        bool lobbyScaled = false;
                        for (int attempt = 0; attempt < 30; attempt++)
                        {
                            if (await form.BrowserCore!.ExecuteScriptAsync(measure) == "true")
                            { lobbyScaled = true; break; }
                            await Task.Delay(100);
                        }
                        if (!lobbyScaled)
                            throw new InvalidOperationException("Lobby chrome, member portrait or typography did not scale at " + target.Width);
                        // Move the real banner to both pointer extremes and verify the
                        // independent decoded image rectangles still cover every edge.
                        bool heroReady = false;
                        const string heroBounds = """
                            (()=>{const h=document.querySelector('.lobby-hero'),a=h?.querySelector('.lobby-hero-art');
                              if(!h||!a||h.dataset.artReady!=='true')return false;
                              const r=a.getBoundingClientRect(),planes=[...a.querySelectorAll('img.lobby-hero-layer')];
                              return planes.length>0&&new Set(planes.map(p=>p.src)).size===planes.length&&planes.every(p=>{
                                const b=p.getBoundingClientRect();
                                return p.complete&&p.naturalWidth>0&&p.naturalHeight>0
                                  &&b.left<=r.left&&b.top<=r.top&&b.right>=r.right&&b.bottom>=r.bottom;
                              });
                            })()
                            """;
                        for (int attempt = 0; attempt < 50; attempt++)
                        {
                            if (await form.BrowserCore.ExecuteScriptAsync(heroBounds) == "true")
                            { heroReady = true; break; }
                            await Task.Delay(100);
                        }
                        if (!heroReady)
                            throw new InvalidOperationException("Lobby hero failed to decode or cover its frame at " + target.Width);
                        foreach (bool end in new[] { false, true })
                        {
                            await form.BrowserCore.ExecuteScriptAsync(
                                "(()=>{const h=document.querySelector('.lobby-hero'),r=h.getBoundingClientRect();"
                                + "h.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:"
                                + (end ? "r.right" : "r.left") + ",clientY:" + (end ? "r.bottom" : "r.top") + "}));})()");
                            await Task.Delay(400);
                            if (await form.BrowserCore.ExecuteScriptAsync(heroBounds) != "true")
                                throw new InvalidOperationException("Lobby parallax exposed an edge at " + target.Width);
                        }
                        await form.BrowserCore.ExecuteScriptAsync(
                            "document.querySelector('.lobby-hero').dispatchEvent(new PointerEvent('pointerleave'))");

                    }
                }
                await form.SetResolutionPreviewAsync(null);
                string nativeMetrics = "";
                for (int attempt = 0; attempt < 50; attempt++)
                {
                    nativeMetrics = await form.BrowserCore!.ExecuteScriptAsync(viewportMetrics);
                    if (nativeMetrics == originalMetrics) break;
                    await Task.Delay(100);
                }
                if (nativeMetrics != originalMetrics)
                    throw new InvalidOperationException(
                        $"Resolution preview did not restore native metrics. Expected {originalMetrics}, actual {nativeMetrics}.");
                var fit = NativeShellForm.FitResolutionPreview(new System.Drawing.Size(1920, 1080), new System.Drawing.Size(3840, 2160));
                if (fit != new System.Drawing.Rectangle(0, 0, 1920, 1080))
                    throw new InvalidOperationException("4K fit geometry is incorrect.");
                Console.WriteLine("PASS: QHD and UHD preview metrics and native reset.");
                
                // The history screen must be populated from the isolated
                // imported hand-history file, not the live WPF user profile.
                await form.BrowserCore!.ExecuteScriptAsync(
                    "document.querySelector('.lobby-nav-item:nth-child(1)')?.getAttribute('aria-current')");
                // Regression: navigating back to Lobby must not animate
                // its entire art grid or show the former pixelated logo.
                string lobbyLayout = await form.BrowserCore!.ExecuteScriptAsync(
                    "(()=>{const grid=document.querySelector('.lobby-game-grid');"
                    + "const logo=document.querySelector('.brand-spade');"
                    + "return !!grid&&!!logo&&getComputedStyle(grid).animationName==='none'"
                    + "&&getComputedStyle(logo).backgroundImage!=='none'})()");
                if (lobbyLayout != "true")
                    throw new InvalidOperationException(
                        "Lobby artwork re-entry animation or obsolete logo returned.");

                // Regression: the formerly animated Lobby tile cards must remain
                // the exact same DOM elements across a Slots -> Lobby filter trip.
                // Recreating them invalidates DOM-keyed Pixi scenes and triggers
                // the delayed fallback-art morph seen in production.
                string captured = await form.BrowserCore!.ExecuteScriptAsync(
                    "(()=>{const tiles=[...document.querySelectorAll('.lobby-game')];"
                    + "const buttons=[...document.querySelectorAll('.lobby-nav-item')];"
                    + "const slots=buttons.find(x=>x.textContent?.trim()==='Slots');"
                    + "const lobby=buttons.find(x=>x.querySelector('[data-nav-icon=all]'));"
                    + "if(tiles.length<8||!slots||!lobby)return false;"
                    + "window.__nativeTileIdentitySmoke={tiles,ready:tiles.filter(x=>"
                    + "x.querySelector('.game-art-window')?.getAttribute('data-pixi-art-ready')==='true').length};"
                    + "slots.click();return true;})()");
                if (captured != "true")
                    throw new InvalidOperationException(
                        "Could not capture the original React lobby tiles for Pixi identity regression.");
                await Task.Delay(250);
                string filtered = await form.BrowserCore.ExecuteScriptAsync(
                    "(()=>{const state=window.__nativeTileIdentitySmoke;"
                    + "if(!state||state.tiles.length!==document.querySelectorAll('.lobby-game').length)return false;"
                    + "const visible=state.tiles.filter(x=>getComputedStyle(x).display!=='none')"
                    + ".map(x=>x.dataset.lobbyId).sort();"
                    + "const expected=['frankenstein','indian-ruby','midnight-manor','midnight-reels','neon-vault','nine-lives'].sort();"
                    + "return state.tiles.every(x=>x.isConnected)&&"
                    + "expected.every(id=>visible.includes(id))&&visible.every(id=>id&&state.tiles.some(t=>t.dataset.lobbyId===id));})()");
                if (filtered != "true")
                    throw new InvalidOperationException(
                        "Lobby Slots tab remounted tiles or omitted an established slot.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "([...document.querySelectorAll('.lobby-nav-item')]"
                    + " .find(x=>x.querySelector('[data-nav-icon=all]')))?.click()");
                await Task.Delay(250);
                string restoredTiles = await form.BrowserCore.ExecuteScriptAsync(
                    "(()=>{const state=window.__nativeTileIdentitySmoke;"
                    + "if(!state)return false;const now=[...document.querySelectorAll('.lobby-game')];"
                    + "const same=now.length===state.tiles.length&&"
                    + "now.every((tile,i)=>tile===state.tiles[i]&&getComputedStyle(tile).display==='none');"
                    + "const ready=now.filter(x=>x.querySelector('.game-art-window')"
                    + "?.getAttribute('data-pixi-art-ready')==='true').length;"
                    + "delete window.__nativeTileIdentitySmoke;return same&&ready>=state.ready&&!!document.querySelector('[data-testid=editorial-home]');})()");
                if (restoredTiles != "true")
                    throw new InvalidOperationException(
                        "Lobby filter re-entry recreated DOM-keyed Pixi tiles or lost ready artwork.");
                Console.WriteLine("PASS: NativeShell Pixi lobby tile DOM identity survives Slots/Lobby filtering.");
                if (fullRegression)
                {
                // Visit the actual secondary pages at both target resolutions.
                // Compare font sizes and rail width without clicking reward/purchase controls.
                var secondaryPages = new (string Nav, string Page, string Heading)[]
                {
                    ("collections", ".album-page", ".record-hero h1"),
                    ("scratchcards", ".scratch-page", ".scratch-hero h1"),
                    ("shop", ".modern-shop", ".shop-hero h1"),
                    ("stats", ".statistics-page", ".record-hero h1"),
                    ("season", ".season-page", ".record-hero h1"),
                    ("challenges", ".record-page:has(.challenge-hero)", ".record-hero h1"),
                    ("vault", ".vault-page", ".record-hero h1"),
                    ("daily", ".editorial-daily-page", ".editorial-page-heading h1"),
                    ("profile", ".account-page", ".account-cinematic-header h1"),
                    ("news", "dialog.casino-news-editorial", "h2")
                };
                try
                {
                    foreach (var target in new[] { new Size(1920, 1080), new Size(2560, 1440) })
                    {
                        await form.SetResolutionPreviewAsync(target);
                        foreach (var page in secondaryPages)
                        {
                            await form.BrowserCore.ExecuteScriptAsync(
                                "document.querySelector('.lobby-nav-item:has([data-nav-icon=" + page.Nav + "])')?.click()");
                            string measure = "(()=>{const p=document.querySelector('" + page.Page
                                + "'),t=p?.querySelector('" + page.Heading + "'),n=document.querySelector('.editorial-nav');"
                                + "if(innerWidth!==" + target.Width + "||!p||!t||!n||!p.getBoundingClientRect().width)return false;"
                                + "const r=p.getBoundingClientRect(),m={font:parseFloat(getComputedStyle(t).fontSize),rail:n.getBoundingClientRect().width};"
                                + "const k='" + page.Nav + "';window.__secondaryFhd??={};"
                                + "if(innerWidth===1920){window.__secondaryFhd[k]=m;return m.font>0;}"
                                + "const b=window.__secondaryFhd[k];return !!b&&m.font>=b.font*1.17&&m.rail>=b.rail*1.18"
                                + "&&r.left>=-2&&r.right<=innerWidth+2;})()";
                            bool measured = false;
                            for (int attempt = 0; attempt < 50; attempt++)
                            {
                                if (await form.BrowserCore.ExecuteScriptAsync(measure) == "true")
                                { measured = true; break; }
                                await Task.Delay(100);
                            }
                            if (!measured)
                                throw new InvalidOperationException("Lobby secondary page QHD geometry: " + page.Nav + " at " + target.Width);
                            if (page.Nav == "shop")
                            {
                                foreach (var category in new[] { (Id: "ProfileBanner", Count: 16),
                                    (Id: "ChessPieceSet", Count: 11), (Id: "ChessBoard", Count: 11),
                                    (Id: "MemberCard", Count: 11) })
                                {
                                    string selector = "[data-cosmetic-category='" + category.Id + "']";
                                    await form.BrowserCore.ExecuteScriptAsync("document.querySelector(\"" + selector + "\")?.click()");
                                    string probe = "(()=>{const active=document.querySelector(\"" + selector
                                        + "\");const previews=[...document.querySelectorAll('.shop-product .shop-catalog-art')];"
                                        + "return active?.getAttribute('aria-pressed')==='true'&&previews.length==="
                                        + category.Count + "&&previews.every(p=>p.dataset.shopKind==='" + category.Id
                                        + "'&&p.getBoundingClientRect().width>0);})()";
                                    bool categoryReady = false;
                                    for (int attempt = 0; attempt < 50; attempt++)
                                    {
                                        if (await form.BrowserCore.ExecuteScriptAsync(probe) == "true")
                                        { categoryReady = true; break; }
                                        await Task.Delay(100);
                                    }
                                    if (!categoryReady)
                                        throw new InvalidOperationException("Boutique cosmetic catalogue mismatch: " + category.Id);
                                }
                                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-cosmetic-category=All]')?.click()");
                            }
                            if (page.Nav == "challenges")
                            {
                                const string loungeChallenges = """
                                    (()=>{const category=id=>document.querySelector('[data-challenge-category="'+id+'"]');
                                      const chess=category('Chess'),jewels=category('Royal Jewels');
                                      return !!chess&&!!jewels&&chess.querySelector('small')?.textContent.includes('/25')
                                        &&jewels.querySelector('small')?.textContent.includes('/25');})()
                                    """;
                                bool categoriesReady = false;
                                for (int attempt = 0; attempt < 50; attempt++)
                                {
                                    if (await form.BrowserCore.ExecuteScriptAsync(loungeChallenges) == "true")
                                    { categoriesReady = true; break; }
                                    await Task.Delay(100);
                                }
                                if (!categoriesReady)
                                    throw new InvalidOperationException("Chess/Jewels global challenge categories did not expose 25 goals each.");
                            }
                            if (page.Nav == "daily")
                            {
                                const string dailyProbe = """
                                    (()=>{const panel=document.querySelector('.daily-premium'),
                                      grid=panel?.querySelector('.daily-premium-rewards'),
                                      claim=panel?.querySelector('.daily-premium-claim'),
                                      cards=grid?[...grid.querySelectorAll('[data-daily-reward-day]')]:[];
                                      if(!panel||!grid||!claim||cards.length!==7||cards.some(c=>c.hidden))return false;
                                      const box=e=>e.getBoundingClientRect(),g=box(grid),p=box(panel),b=box(claim);
                                      const inside=(a,z)=>a.left>=z.left-2&&a.right<=z.right+2&&a.top>=z.top-2&&a.bottom<=z.bottom+2;
                                      const bounds=cards.map(box),font=parseFloat(getComputedStyle(cards[0].querySelector('.daily-premium-reward-amount')).fontSize);
                                      if(innerWidth===1920)window.__dailyFhd={width:bounds[0].width,font};
                                      const f=window.__dailyFhd;
                                      return bounds.every((r,i)=>r.width>0&&r.height>0&&inside(r,g)
                                        &&cards[i].scrollWidth<=cards[i].clientWidth+2
                                        &&(i===0||r.left>=bounds[i-1].right-2))
                                        &&inside(b,p)&&b.width>0&&b.height>0
                                        &&claim.disabled===(panel.dataset.claimable!=='true')
                                        &&(innerWidth===1920||!!f&&font>=f.font*1.17&&bounds[0].width>=f.width*1.15);
                                    })()
                                    """;
                                bool dailyOk = false;
                                for (int attempt = 0; attempt < 50; attempt++)
                                {
                                    if (await form.BrowserCore.ExecuteScriptAsync(dailyProbe) == "true")
                                    { dailyOk = true; break; }
                                    await Task.Delay(100);
                                }
                                if (!dailyOk)
                                    throw new InvalidOperationException("Daily Login reward geometry or claim state failed at " + target.Width);
                            }
                            if (page.Nav == "vault")
                            {
                                // Check the actual engraved text bounds, not only the page heading.
                                // A broad .vault-door span rule previously enlarged the engraving
                                // to the wheel's font size and let it paint across the progress panel.
                                const string facadeProbe = """
                                    (()=>{const safe=document.querySelector('.vault-safe-body'),
                                      door=document.querySelector('.vault-door'),
                                      engraving=document.querySelector('.vault-door-engraving'),
                                      wheel=document.querySelector('.vault-safe-wheel'),
                                      details=document.querySelector('.vault-chamber-details');
                                      if(!safe||!door||!engraving||!wheel||!details)return false;
                                      const box=e=>e.getBoundingClientRect(),s=box(safe),d=box(door),w=box(wheel),p=box(details);
                                      const range=document.createRange();range.selectNodeContents(engraving);
                                      const e=range.getBoundingClientRect();
                                      const font=parseFloat(getComputedStyle(engraving).fontSize);
                                      const inside=(a,b)=>a.left>=b.left-2&&a.right<=b.right+2&&a.top>=b.top-2&&a.bottom<=b.bottom+2;
                                      if(innerWidth===1920){window.__vaultFhd={width:safe.offsetWidth,font};}
                                      const b=window.__vaultFhd;
                                      return font<=16&&inside(e,d)&&inside(w,d)&&inside(d,s)
                                        &&s.right<=p.left&&e.right<=p.left
                                        &&(innerWidth===1920||!!b&&safe.offsetWidth>=b.width*1.18&&font>=b.font*1.18);
                                    })()
                                    """;
                                bool facadeOk = false;
                                for (int attempt = 0; attempt < 50; attempt++)
                                {
                                    if (await form.BrowserCore.ExecuteScriptAsync(facadeProbe) == "true")
                                    { facadeOk = true; break; }
                                    await Task.Delay(100);
                                }
                                if (!facadeOk)
                                    throw new InvalidOperationException("Vault engraving or wheel escaped the inset door at " + target.Width
                                        + ": " + await form.BrowserCore.ExecuteScriptAsync(
                                            "JSON.stringify(Object.fromEntries(['.vault-safe-body','.vault-door','.vault-door-engraving','.vault-safe-wheel','.vault-chamber-details'].map(s=>{const e=document.querySelector('.vault-page '+s);return [s,e?{rect:e.getBoundingClientRect().toJSON(),font:getComputedStyle(e).fontSize,aspect:getComputedStyle(e).aspectRatio}:null]})))"));
                            }
                            if (page.Nav == "news")
                                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('.news-editorial-close')?.click()");
                            await form.BrowserCore.ExecuteScriptAsync("document.querySelector('.lobby-nav-item:has([data-nav-icon=all])')?.click()");
                            await Task.Delay(150);
                        }
                    }
                }
                finally
                {
                    await form.SetResolutionPreviewAsync(null);
                }
                for (int attempt = 0; attempt < 50; attempt++)
                {
                    if (await form.BrowserCore.ExecuteScriptAsync(viewportMetrics) == originalMetrics) break;
                    await Task.Delay(100);
                }
                if (await form.BrowserCore.ExecuteScriptAsync(viewportMetrics) != originalMetrics)
                    throw new InvalidOperationException("Secondary lobby page tests did not restore native metrics.");
                Console.WriteLine("PASS: Lobby secondary pages retain QHD title and navigation proportions.");
                }

                // The editorial hub keeps the complete game catalog on category pages.
                // Updates remain pinned and actionable independently of catalog navigation.
                string dashboard = await form.BrowserCore.ExecuteScriptAsync(
                    "(()=>{const hub=document.querySelector('[data-testid=editorial-home]');"
                    + "const ruby=document.querySelectorAll('.lobby-game[data-lobby-id=indian-ruby]');"
                    + "const update=document.querySelector('[data-testid=lobby-updates-entry]');"
                    + "return !!hub&&!!hub.querySelector('.editorial-feature')&&!!hub.querySelector('.editorial-world-grid')"
                    + "&&ruby.length===1&&!!ruby[0].querySelector('.dashboard-ruby-art')"
                    + "&&getComputedStyle(ruby[0]).display==='none'&&!!update&&!update.disabled&&update.getBoundingClientRect().height>0"
                    + "&&!!document.querySelector('.lobby-nav [data-nav-icon=adventure]');})()");
                if (dashboard != "true")
                    throw new InvalidOperationException("Editorial home, category catalog or pinned update entry is missing.");
                Console.WriteLine("PASS: Editorial home keeps game catalog separate and Updates reachable.");
                string spotlightGeometry = "";
                for (int attempt = 0; attempt < 50; attempt++)
                {
                    spotlightGeometry = await form.BrowserCore.ExecuteScriptAsync("""
                    (()=>{const card=document.querySelector('.editorial-lounge-card');
                    const back=card?.querySelector('.editorial-lounge-back'),front=card?.querySelector('.editorial-lounge-front');
                    const hero=document.querySelector('.lobby-hero'),planes=hero?.querySelectorAll('img.lobby-hero-layer');
                    const arcade=document.querySelector('[data-testid=editorial-arcade] .keyart-plate');
                    if(!card||!back||!front||!hero||!planes?.length||!arcade)return false;
                    const b=back.getBoundingClientRect(),f=front.getBoundingClientRect(),c=card.querySelector('.editorial-lounge-parallax').getBoundingClientRect();
                    const cover=(r)=>r.left<=c.left+1&&r.top<=c.top+1&&r.right>=c.right-1&&r.bottom>=c.bottom-1;
                    const bg=getComputedStyle(back),fg=getComputedStyle(front);
                    const gambit=document.querySelector('.editorial-feature .keyart-midnight-gambit');
                    const cast=gambit?.querySelectorAll('.gambit-pixel-portrait.ready canvas');
                    return c.width>0&&c.height>0&&cover(b)&&cover(f)&&Math.abs(b.width-f.width)<1
                      &&Math.abs(b.height-f.height)<1&&bg.backgroundSize==='cover'&&fg.backgroundSize==='cover'
                      &&bg.backgroundPosition===fg.backgroundPosition
                      &&Array.from(planes).every(p=>p.complete&&p.naturalWidth>0&&p.naturalHeight>0)
                      &&arcade.complete&&arcade.naturalWidth>0
                      &&gambit?.querySelector('.keyart-plate')?.complete&&gambit.querySelector('.keyart-plate').naturalWidth>0
                      &&cast?.length>0&&Array.from(cast).every(p=>p.width>0&&p.height>0);})()
                    """);
                    if (spotlightGeometry == "true") break;
                    await Task.Delay(100);
                }
                if (spotlightGeometry != "true")
                    throw new InvalidOperationException("Editorial lounge planes, native hero images or arcade artwork are not correctly configured.");
                Console.WriteLine("PASS: Lounge parallax fills its card without distortion; hero planes, Gambit sprites and Arcade art load.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('.lobby-nav [data-nav-icon=tables]')?.closest('button')?.click()");
                await Task.Delay(250);
                string gridScroll = await form.BrowserCore.ExecuteScriptAsync("""
                    (()=>{const main=document.querySelector('.lobby-main'),grid=document.querySelector('.lobby-game-grid'),host=grid?.querySelector(':scope > .lobby-grid-pixi');
                    const tile=grid?.querySelector('.game-blackjack .game-art-window');
                    if(!main||!grid||!host||!tile)return false;
                    const prev=main.scrollTop,previousHeight=main.style.maxHeight;
                    try{
                      main.style.maxHeight='220px';main.scrollTop=0;
                      const first=host.getBoundingClientRect(),a=tile.getBoundingClientRect();
                      main.scrollTop=140;
                      const second=host.getBoundingClientRect(),b=tile.getBoundingClientRect();
                      return main.scrollTop>0&&Math.abs((b.top-a.top)-(second.top-first.top))<1
                        &&Math.abs((a.top-first.top)-(b.top-second.top))<1
                        &&host.parentElement===grid&&getComputedStyle(host).pointerEvents==='none';
                    }finally{main.style.maxHeight=previousHeight;main.scrollTop=prev;}
                    })()
                    """);
                if(gridScroll!="true")throw new InvalidOperationException("Lobby parallax canvas does not share the tile scroll coordinate system.");
                Console.WriteLine("PASS: Lobby art follows its scroll container without viewport-relative mask lag.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('.lobby-nav [data-nav-icon=all]')?.closest('button')?.click()");

                // The real WebView2 document owns focus. Simulate its F11
                // keyboard dispatch and require the native window to toggle
                // in BOTH directions without a WinForms toolbar.
                await form.BrowserCore.ExecuteScriptAsync(
                    "window.dispatchEvent(new KeyboardEvent('keydown',"
                    + "{key:'F11',bubbles:true,cancelable:true}))");
                bool full = false;
                for (int i = 0; i < 30; i++)
                {
                    if (form.FormBorderStyle == FormBorderStyle.None
                        && form.WindowState == FormWindowState.Maximized)
                    {
                        full = true;
                        break;
                    }
                    await Task.Delay(50);
                }
                if (!full) throw new InvalidOperationException(
                    "React/WebView2 F11 did not toggle the native host to fullscreen.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "window.dispatchEvent(new KeyboardEvent('keydown',"
                    + "{key:'F11',bubbles:true,cancelable:true}))");
                bool restored = false;
                for (int i = 0; i < 30; i++)
                {
                    if (form.FormBorderStyle == FormBorderStyle.Sizable
                        && form.WindowState == FormWindowState.Normal)
                    {
                        restored = true;
                        break;
                    }
                    await Task.Delay(50);
                }
                if (!restored) throw new InvalidOperationException(
                    "React/WebView2 F11 failed to leave fullscreen.");
                if (form.Icon is null)
                    throw new InvalidOperationException(
                        "NativeShell executable has no casino window icon.");
                Console.WriteLine("PASS: WPF-free native startup lobby restored imported state.");
                if (!scoped || areas.Contains("deepwell")) await NativeDeepwellWebSmoke.RunAsync(form.BrowserCore!);
                if (!scoped || areas.Contains("curio-house")) await NativeCurioHouseWebSmoke.RunAsync(form.BrowserCore!);

                foreach (string mode in new[]
                    { "blackjack", "roulette", "texas-holdem", "reels", "indian-ruby", "neon-vault", "nine-lives", "casino-empire", "chill-lounge", "midnight-merge",
                        "midnight-dice", "midnight-manor" }.Concat(NativeRouteCatalog.WebRoutes.Select(route => route.WebModeId!)).Distinct(StringComparer.Ordinal)
                        .Where(mode => !scoped || mode == "blackjack" || SelectedRoute(mode)))
                {
                    // Move the real Windows pointer inside the transitioning
                    // viewport. Without this probe earlier tests stayed green
                    // even when the default OS cursor flashed during loading.
                    Point cursorBefore = System.Windows.Forms.Cursor.Position;
                    Point cursorProbe = form.PointToScreen(
                        new Point(form.ClientSize.Width / 2, form.ClientSize.Height / 2));
                    bool canProbe = SystemInformation.UserInteractive;
                    try
                    {
                        if (canProbe) System.Windows.Forms.Cursor.Position = cursorProbe;
                        await form.OpenForAcceptanceAsync(mode);
                        if (canProbe && System.Windows.Forms.Cursor.Position == cursorProbe
                            && !form.TransitionOwnsPointerAt(cursorProbe))
                            throw new InvalidOperationException(mode +
                                " transition window lost native pointer hit-testing.");
                    }
                    finally
                    {
                        if (canProbe) System.Windows.Forms.Cursor.Position = cursorBefore;
                    }
                    if (!form.TransitionVisible)
                        throw new InvalidOperationException(mode
                            + " detached its WebView without the native transition veil.");
                    bool ready = false;
                    for (int attempt = 0; attempt < StartupPollAttempts; attempt++)
                    {
                        if (form.BrowserMode == mode && form.BrowserReady
                            && form.BrowserCore is not null)
                        {
                            ready = true;
                            break;
                        }
                        if (form.BrowserStartupDiagnostic.Contains("phase=failed:", StringComparison.Ordinal))
                            break;
                        await Task.Delay(100);
                    }
                    if (!ready)
                        throw new InvalidOperationException(
                            $"{mode} did not acknowledge its React UI. " +
                            form.BrowserStartupDiagnostic);

                    string domReady = await form.BrowserCore!.ExecuteScriptAsync(
                        "Boolean(document.readyState==='complete' && document.body"
                        + " && document.body.children.length>0)");
                    if (domReady != "true")
                        throw new InvalidOperationException(mode + " did not render its React document.");
                    // Exercise the real mode document at both release viewport sizes.
                    // Restore native metrics before the original interaction checks.
                    string beforePreview = await form.BrowserCore!.ExecuteScriptAsync(viewportMetrics);
                    try
                    {
                        foreach (var target in new[] { new Size(1920, 1080), new Size(2560, 1440) })
                        {
                            await form.SetResolutionPreviewAsync(target);
                            bool qhd = target.Width == 2560;
                            string expected = qhd ? "1" : "0";
                            bool responsive = false;
                            for (int attempt = 0; attempt < 30; attempt++)
                            {
                                string result = await form.BrowserCore!.ExecuteScriptAsync(
                                    $"window.innerWidth==={target.Width} && window.innerHeight==={target.Height} && "
                                    + $"getComputedStyle(document.documentElement).getPropertyValue('--casino-qhd-active').trim()==='{expected}'");
                                if (result == "true") { responsive = true; break; }
                                await Task.Delay(100);
                            }
                            if (!responsive)
                                throw new InvalidOperationException($"{mode}: missing responsive CSS at {target.Width} × {target.Height}.");
                            if (!fullRegression && !(scoped && SelectedRoute(mode)) && mode != "frankenstein") continue;
                            if (mode == "texas-holdem")
                            {
                                async Task PokerWait(string probe,string label)
                                {
                                    for(int attempt=0;attempt<60;attempt++)
                                    {
                                        if(await form.BrowserCore!.ExecuteScriptAsync(probe)=="true")return;
                                        await Task.Delay(100);
                                    }
                                    throw new InvalidOperationException("Poker "+label+" at "+target.Width);
                                }
                                const string setupProbe = """
                                    (()=>{const room=document.querySelector('.holdem-room'),setup=document.querySelector('.holdem-setup');
                                    if(!room||!setup)return false;
                                    const r=setup.getBoundingClientRect();
                                    return room.scrollHeight<=room.clientHeight+1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&Boolean(document.querySelector('[data-poker-start]:not(:disabled)'));})()
                                    """;
                                await PokerWait(setupProbe,"setup");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-poker-rules]')?.click()");
                                const string rulesProbe = """
                                    (()=>{const d=document.querySelector('.poker-rules-dialog'),ranks=[...document.querySelectorAll('[data-poker-rank-example]')],panels=[...document.querySelectorAll('.poker-rules-basics,.poker-rules-hands')];
                                    if(!d||ranks.length!==10||panels.length!==2)return false;
                                    const box=d.getBoundingClientRect();
                                    return box.left>=0&&box.top>=0&&box.right<=innerWidth+1&&box.bottom<=innerHeight+1&&panels.every(p=>p.scrollHeight<=p.clientHeight+1&&p.scrollWidth<=p.clientWidth+1)
                                      &&ranks.every(r=>{const cards=[...r.querySelectorAll('.poker-card')],b=r.getBoundingClientRect();return cards.length===5&&b.bottom<=box.bottom&&cards.every(c=>{const q=c.getBoundingClientRect();return q.width>=28&&q.height>=40&&q.left>=b.left&&q.right<=b.right;});});
                                    })()
                                    """;
                                await PokerWait(rulesProbe,"illustrated rules handbook");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-poker-rules-close]')?.click()");
                                await PokerWait("!document.querySelector('.poker-rules-dialog')","close rules");
                                foreach(int seats in new[]{2,6,9})
                                {
                                    string choice="[data-poker-seats=\""+seats+"\"]";
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('"+choice+"')?.click()");
                                    await PokerWait("document.querySelector('"+choice+"')?.getAttribute('aria-pressed')==='true'","seat selection");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-poker-start]')?.click()");
                                    string tableProbe = """
                                        (()=>{const table=document.querySelector('.holdem-table'),bar=document.querySelector('.holdem-actionbar');
                                        if(!table||!bar||bar.getAttribute('aria-busy')==='true')return false;
                                        const r=table.getBoundingClientRect(),b=bar.getBoundingClientRect(),seats=[...table.querySelectorAll('.holdem-seat')],community=table.querySelector('.holdem-community').getBoundingClientRect();
                                        const overlaps=(x,y)=>Math.min(x.right,y.right)-Math.max(x.left,y.left)>2&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>2;
                                        const boxes=seats.map(s=>s.getBoundingClientRect());
                                        return boxes.every((x,i)=>!overlaps(x,community)&&boxes.slice(i+1).every(y=>!overlaps(x,y)))&&seats.length===SEATS&&b.bottom<=innerHeight+1&&b.right<=innerWidth+1&&seats.every(s=>{const c=s.getBoundingClientRect();return c.left>=r.left-1&&c.right<=r.right+1&&c.top>=r.top-1&&c.bottom<=r.bottom+1;})
                                            &&community.left>=r.left&&community.right<=r.right&&community.top>=r.top&&community.bottom<=r.bottom;})()
                                        """;
                                    await PokerWait(tableProbe.Replace("SEATS",seats.ToString()),"table bounds, "+seats+" seats");
                                    bool folded = await form.BrowserCore!.ExecuteScriptAsync("(()=>{const b=document.querySelector('[data-poker-fold]:not(:disabled)');if(!b)return false;b.click();return true;})()")=="true";
                                    await PokerWait("Boolean(document.querySelector('.holdem-finish-card [data-poker-cashout]:not(:disabled)'))","completion screen after hand");
                                    const string resultProbe = """
                                        (()=>{const card=document.querySelector('.holdem-finish-card'),net=card?.querySelector('[data-poker-net]');
                                        if(!card||!net)return false;
                                        const r=card.getBoundingClientRect();
                                        return Number.isFinite(Number(net.dataset.pokerNet))&&(!FOLDED||Number(net.dataset.pokerNet)<=0)&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&card.scrollHeight<=card.clientHeight+1;})()
                                        """;
                                    await PokerWait(resultProbe.Replace("FOLDED",folded?"true":"false"),"result bounds and fold net");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-poker-cashout]')?.click()");
                                    await PokerWait(setupProbe,"return to table selection");
                                }
                                Console.WriteLine("PASS: poker 2/6/9 seats and cashout at "+target.Width+"x"+target.Height);
                            }
                            if (mode == "midnight-merge")
                            {
                                const string mergeProbe = """
                                    (()=>{const page=document.querySelector('.merge-scroll'),header=document.querySelector('.merge-header'),
                                      restoration=page?.querySelector('.merge-restoration'),work=page?.querySelector('.merge-workspace'),
                                      board=work?.querySelector('.merge-board'),sources=work?.querySelector('.merge-supply-panel'),
                                      orders=work?.querySelector('.merge-orders-panel'),section=work?.querySelector('.merge-board-section');
                                      if(!page||!header||!restoration||!work||!board||!sources||!orders||!section)return false;
                                      const cells=[...board.querySelectorAll('.merge-cell')],rect=e=>e.getBoundingClientRect();
                                      if(cells.length!==70||cells.some((e,i)=>Number(e.dataset.position)!==i))return false;
                                      const b=rect(board),s=rect(sources),o=rect(orders),w=rect(work),h=rect(header),r=rect(restoration);
                                      const inside=(a,p)=>a.left>=p.left-1&&a.right<=p.right+1&&a.top>=p.top-1&&a.bottom<=p.bottom+1;
                                      const rowCount=new Set(cells.map(e=>Math.round(rect(e).top))).size;
                                      const colCount=new Set(cells.map(e=>Math.round(rect(e).left))).size;
                                      const tile=rect(cells[0]),font=parseFloat(getComputedStyle(work.querySelector('h2')).fontSize);
                                      const sourcesList=sources.querySelector('.merge-supply'),producers=[...sources.querySelectorAll('.merge-producer')];
                                      const m={tile:tile.width,font,header:h.height,orders:o.width};
                                      if(innerWidth===1920)window.__mergeFhd=m;
                                      const f=window.__mergeFhd;
                                      return rowCount===5&&colCount===14&&tile.width>=56&&Math.abs(tile.width-tile.height)<=1
                                        &&cells.every(e=>inside(rect(e),b))&&inside(b,rect(section))
                                        &&inside(s,w)&&inside(o,w)&&rect(section).right<=s.left+1&&s.right<=o.left+1
                                        &&r.bottom<=w.top+1&&w.bottom<=innerHeight+1&&w.width>=innerWidth*.94
                                        &&page.scrollHeight<=page.clientHeight+1&&section.scrollHeight<=section.clientHeight+1
                                        &&producers.length===6&&producers.every(e=>inside(rect(e),rect(sourcesList)))
                                        &&(innerWidth===1920||!!f&&m.tile>=f.tile*1.18&&m.font>=f.font*1.18&&m.header>=f.header*1.18&&m.orders>=f.orders*1.18);
                                    })()
                                    """;
                                bool mergeFits = false;
                                for (int attempt = 0; attempt < 40; attempt++)
                                {
                                    if (await form.BrowserCore!.ExecuteScriptAsync(mergeProbe) == "true")
                                    { mergeFits = true; break; }
                                    await Task.Delay(100);
                                }
                                if (!mergeFits)
                                    throw new InvalidOperationException("Midnight Merge 70-cell board, supply or order geometry failed at " + target.Width);
                                Console.WriteLine("PASS: Midnight Merge 14x5 board and separate supply/order panels at " + target.Width + "x" + target.Height);
                            }
                            if (mode == "chill-lounge")
                            {
                                const string loungeProbe = """
                                    (()=>{const h=document.querySelector('.chill-header'),g=document.querySelector('.chill-grid'),
                                      t=document.querySelector('.chill-card-body strong');
                                      if(!h||!g||!t)return false;
                                      const cards=[...g.querySelectorAll('.chill-card')];
                                      if(!cards.length)return false;
                                      const chess=g.querySelector('.chill-chess');if(!chess||chess.disabled)return false;
                                      const box=e=>e.getBoundingClientRect(),m={header:box(h).height,font:parseFloat(getComputedStyle(t).fontSize)};
                                      const r=box(g),fits=r.width>=innerWidth*.94&&cards.every(e=>{const c=box(e),body=box(e.querySelector('.chill-card-bottom'));
                                          return c.width>0&&c.height>0&&c.left>=0&&c.right<=innerWidth+2&&c.bottom<=innerHeight+2&&body.bottom<=c.bottom+2;});
                                      const separated=cards.every((a,i)=>cards.slice(i+1).every(b=>{const x=box(a),y=box(b);return x.right<=y.left+2||y.right<=x.left+2||x.bottom<=y.top+2||y.bottom<=x.top+2;}));
                                      if(innerWidth===1920){window.__loungeFhd=m;return fits&&separated;}
                                      const b=window.__loungeFhd;
                                      return !!b&&m.header>=b.header*1.18&&m.font>=b.font*1.18&&fits&&separated;
                                    })()
                                    """;
                                bool loungeOk = false;
                                for (int attempt = 0; attempt < 40; attempt++)
                                {
                                    if (await form.BrowserCore!.ExecuteScriptAsync(loungeProbe) == "true")
                                    { loungeOk = true; break; }
                                    await Task.Delay(100);
                                }
                                if (!loungeOk)
                                    throw new InvalidOperationException("Chill Lounge header, catalog or QHD card bounds failed at " + target.Width);
                                if (SelectedLounge("chess"))
                                {
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-chess')?.click()");
                                async Task WaitChess(string script, string label)
                                {
                                    for (int attempt = 0; attempt < 100; attempt++)
                                    {
                                        if (await form.BrowserCore!.ExecuteScriptAsync(script) == "true") return;
                                        await Task.Delay(100);
                                    }
                                    throw new InvalidOperationException("Chess " + label + " at " + target.Width);
                                }
                                await WaitChess("Boolean(document.querySelector('.chess-room[data-screen=menu]') && document.querySelectorAll('.chess-difficulties button').length===4)", "menu");
                                // Resume the synthetic match on the second viewport; the first visit starts one.
                                await form.BrowserCore!.ExecuteScriptAsync("(()=>{const b=[...document.querySelectorAll('.chess-menu-actions .chess-primary')];(b[0]?.disabled?b[1]:b[0])?.click()})()");
                                await WaitChess("""
                                    (()=>{const b=document.querySelector('.chess-board'),h=document.querySelector('.chess-history'),s=document.querySelector('.chess-side');
                                      if(!b||!h||!s||b.querySelectorAll('.chess-square').length!==64||b.querySelectorAll('.chess-piece').length<2)return false;
                                      const r=b.getBoundingClientRect(),hr=h.getBoundingClientRect(),sr=s.getBoundingClientRect();
                                      return Math.abs(r.width-r.height)<2&&r.width>innerHeight*.53&&r.bottom<=innerHeight+2&&r.left>=sr.right-2&&r.right<=hr.left+2&&hr.right<=innerWidth+2;
                                    })()
                                    """, "board geometry");
                                if (target.Width == 1920)
                                {
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-square=e2]')?.click()");
                                    await WaitChess("document.querySelector('[data-square=e4]')?.getAttribute('data-target')==='true'", "legal targets");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-square=e4]')?.click()");
                                    await WaitChess("document.querySelectorAll('.chess-moves>div b').length>=2 && document.querySelector('.chess-moves>div b:last-child')?.textContent!=='—' && document.querySelector('[data-square=e4] .chess-piece')!==null", "native player and AI moves");
                                }
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chess-open .chill-exit')?.click()");
                                await WaitChess("Boolean(document.querySelector('.chess-room[data-screen=menu]'))", "save and return to menu");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chess-open .chill-exit')?.click()");
                                await WaitChess("Boolean(document.querySelector('.chill-grid .chill-chess'))", "return to Lounge");
                                Console.WriteLine("PASS: Chess native match and desktop layout at " + target.Width + "x" + target.Height);
                                }
                                if (SelectedLounge("jewels"))
                                {
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-jewels')?.click()");
                                async Task WaitJewels(string script,string label)
                                {
                                    for(int attempt=0;attempt<120;attempt++){
                                        if(await form.BrowserCore!.ExecuteScriptAsync(script)=="true")return;
                                        await Task.Delay(100);
                                    }
                                    string diagnostics = await form.BrowserCore!.ExecuteScriptAsync("""
                                        (()=>{const box=q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight}};
                                          return {viewport:[innerWidth,innerHeight],screen:document.querySelector('.jewel-room')?.getAttribute('data-screen'),gems:document.querySelectorAll('.jewel-board [data-gem]').length,cells:document.querySelectorAll('.jewel-board [data-cell]').length,locked:document.querySelector('.jewel-board')?.getAttribute('data-locked'),header:box('.chill-header'),content:box('.chill-content'),room:box('.jewel-room'),heading:box('.jewel-heading'),play:box('.jewel-play'),table:box('.jewel-table'),slot:box('.jewel-board-slot'),board:box('.jewel-board'),goals:box('.jewel-goals'),score:box('.jewel-score')};
                                        })()
                                        """);
                                    throw new InvalidOperationException("Royal Jewels "+label+" at "+target.Width+": "+diagnostics);
                                }
                                await WaitJewels("Boolean(document.querySelector('.jewel-room[data-screen=menu]')&&document.querySelectorAll('.journey-room-select [data-journey-room]').length===5&&document.querySelectorAll('.jewel-map-node').length===10&&document.querySelector('[data-journey-view=map]')?.getAttribute('aria-pressed')==='true')", "default Royal Journey map");
                                await WaitJewels("document.querySelector('#journey-chapter')?.options.length===2", "two campaign chapters");
                                await form.BrowserCore!.ExecuteScriptAsync("(()=>{const s=document.querySelector('#journey-chapter');s.value='2';s.dispatchEvent(new Event('change',{bubbles:true}));})()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-journey[data-campaign-chapter=\"2\"]')&&document.querySelector('[data-map-level=\"51\"]')&&document.querySelector('[data-map-level=\"60\"]')&&document.querySelector('.jewel-start-selected').disabled&&document.querySelector('.journey-level-detail').textContent.includes('Sandstone Arrival'))", "locked Lost Dynasty preview");
                                await form.BrowserCore!.ExecuteScriptAsync("(()=>{const s=document.querySelector('#journey-chapter');s.value='1';s.dispatchEvent(new Event('change',{bubbles:true}));})()");
                                await WaitJewels("Boolean(document.querySelector('[data-journey-room=\"1\"]')&&document.querySelector('.jewel-journey[data-campaign-chapter=\"1\"]'))", "return to original chapter");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-journey-room=\"1\"]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-map-level=\"1\"]') && document.querySelectorAll('.jewel-map-node').length===10 && document.querySelector('[data-selected-level=\"1\"]'))", "first room path");
                                await WaitJewels("""
                                    (()=>{const plate=document.querySelector('.journey-map-plate'),panel=document.querySelector('.journey-menu-panel'),stage=document.querySelector('.jewel-journey-stage');
                                      if(!plate||!panel||!stage)return false;
                                      const a=plate.getBoundingClientRect(),p=panel.getBoundingClientRect(),g=stage.getBoundingClientRect(),nodes=[...plate.querySelectorAll('.jewel-map-node')];
                                      return nodes.length===10&&a.width>innerWidth*.34&&a.height>innerHeight*.28&&g.right<=p.left+2&&p.right<=innerWidth+2&&p.bottom<=innerHeight+2&&nodes.every(n=>{const b=n.getBoundingClientRect();return b.width>30&&b.height>30&&b.left>=a.left&&b.right<=a.right&&b.top>=a.top&&b.bottom<=a.bottom;});
                                    })()
                                    ""","map and node geometry");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-journey-view=quick]')?.click()");
                                await WaitJewels("document.querySelectorAll('.jewel-level-grid .jewel-level').length===10 && !document.querySelector('[data-level=\"1\"]').disabled", "retained quick navigation");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-journey-view=map]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-selected-level=\"1\"]')&&!document.querySelector('.jewel-start-selected').disabled)", "map selected level");
                                await form.BrowserCore!.ExecuteScriptAsync("(()=>{const b=document.querySelector('.jewel-resume');(b.disabled?document.querySelector('.jewel-start-selected'):b).click()})()");
                                await WaitJewels("""
                                    (()=>{const b=document.querySelector('.jewel-board'),g=document.querySelector('.jewel-goals'),s=document.querySelector('.jewel-score');
                                      if(!b||!g||!s||b.querySelectorAll('[data-gem]').length!==36||b.querySelectorAll('[data-cell]').length!==64||b.querySelectorAll('[data-open=false]').length!==28)return false;
                                      const art=[...b.querySelectorAll('[data-gem] img')];
                                      if(art.length!==36||!art.every(i=>i.complete&&i.naturalWidth>0&&i.getAttribute('src')?.startsWith('/jewels/royal-')))return false;
                                      const slot=b.closest('.jewel-board-slot');if(!slot)return false;
                                      const r=b.getBoundingClientRect(),l=g.getBoundingClientRect(),rr=s.getBoundingClientRect(),a=slot.getBoundingClientRect();
                                      return Math.abs(r.width-r.height)<2&&r.width>innerHeight*.53&&r.bottom<=innerHeight+2&&r.left>=l.right-2&&r.right<=rr.left+2&&rr.right<=innerWidth+2
                                        &&r.left>=a.left-2&&r.right<=a.right+2&&r.top>=a.top-2&&r.bottom<=a.bottom+2
                                        &&Math.abs(r.width-Math.min(a.width,a.height))<2;
                                    })()
                                    ""","board geometry");
                                if(target.Width==1920){
                                    var move=BlackjackCasino.Core.Jewels.JewelRun.Start(1).AvailableMove()!;
                                    await form.BrowserCore!.ExecuteScriptAsync($"document.querySelector('[data-cell=\\\"{move[0]}\\\"]').click()");
                                    await WaitJewels($"document.querySelector('[data-cell=\\\"{move[0]}\\\"]')?.getAttribute('data-selected')==='true'","selection");
                                    await form.BrowserCore!.ExecuteScriptAsync($"document.querySelector('[data-cell=\\\"{move[1]}\\\"]').click()");
                                    await WaitJewels("document.querySelector('.jewel-moves strong')?.textContent==='15' && document.querySelector('.jewel-board')?.getAttribute('data-locked')==='false' && document.querySelectorAll('[data-gem]').length===36","native swap and cascade");
                                }
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewels-open .chill-exit')?.click()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-room[data-screen=menu]') && !document.querySelector('.jewel-resume').disabled)","saved attempt");
                                // Synthetic profile unlocks the campaign; actual player progression is untouched.
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.journey-room-select [data-journey-room=\"2\"]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-map-level=\"12\"]') && document.querySelectorAll('.jewel-map-node').length===10)", "second room path");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-map-level=\"12\"]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-selected-level=\"12\"]')&&!document.querySelector('.jewel-start-selected').disabled)", "level twelve details");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewel-start-selected')?.click()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-overlay .jewel-primary'))", "replace saved test attempt");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewel-overlay .jewel-primary')?.click()");
                                await WaitJewels("""
                                    (()=>{const b=document.querySelector('.jewel-board'),g=document.querySelector('.jewel-goals'),s=document.querySelector('.jewel-score');
                                      if(!b||!g||!s||b.dataset.locked!=='false'||b.querySelectorAll('[data-open=true]').length!==48||b.querySelectorAll('[data-open=false]').length!==16||b.querySelectorAll('[data-terrain=chains]').length!==4||!g.textContent.includes('The Cross'))return false;
                                      const a=b.closest('.jewel-board-slot').getBoundingClientRect(),r=b.getBoundingClientRect();
                                      return Math.abs(r.width-r.height)<2&&r.width>innerHeight*.53&&r.top>=a.top-2&&r.bottom<=a.bottom+2;
                                    })()
                                    ""","cross board, gold chains and desktop geometry");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-cell=\"19\"]')?.click()");
                                await WaitJewels("document.querySelector('[data-cell=\"19\"]')?.getAttribute('data-selected')==='false'", "locked chain rejects selection");
                                var advancedMove=BlackjackCasino.Core.Jewels.JewelRun.Start(12).AvailableMove()!;
                                await form.BrowserCore!.ExecuteScriptAsync($"document.querySelector('[data-cell=\"{advancedMove[0]}\"]').click()");
                                await form.BrowserCore!.ExecuteScriptAsync($"document.querySelector('[data-cell=\"{advancedMove[1]}\"]').click()");
                                await WaitJewels("document.querySelector('.jewel-moves strong')?.textContent==='27' && document.querySelector('.jewel-board')?.getAttribute('data-locked')==='false'", "shaped board native turn");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewels-open .chill-exit')?.click()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-room[data-screen=menu]'))", "advanced board return");
                                await form.BrowserCore!.ExecuteScriptAsync("(()=>{const n=document.querySelector('[data-map-level]');window.__jewelMenuNode=n;window.__jewelMenuRect=n.getBoundingClientRect().toJSON();})()");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-jewel-page=prestige]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-menu-page=prestige]')&&document.querySelectorAll('[data-rank-stars]').length===10&&document.querySelector('[data-rank-stars=\"10\"][data-current=true]')&&document.querySelector('.jewel-next-rewards'))", "dedicated Prestige page");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-jewel-page=journey]')?.click()");
                                await WaitJewels("(()=>{const n=document.querySelector('[data-map-level]'),a=window.__jewelMenuRect,b=n?.getBoundingClientRect();return !!b&&n===window.__jewelMenuNode&&document.querySelector('[data-menu-page=journey]')&&Math.abs(a.x-b.x)<1&&Math.abs(a.y-b.y)<1&&Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1;})()", "journey identity and position survive menu switch");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-open-shop]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-menu-page=atelier]')&&document.querySelector('[data-jewel-shop]')&&document.querySelector('[data-shop-item=\"gem-0-silver\"]')?.dataset.unlocked==='true'&&document.querySelector('[data-shop-item=\"gem-0-celestial\"]')?.dataset.unlocked==='false')", "atelier catalog and lifetime stars");
                                await form.BrowserCore!.ExecuteScriptAsync("(()=>{const card=document.querySelector('[data-shop-item=\"gem-0-silver\"]'),panel=document.querySelector('.jewel-shop-preview');window.__jewelSelection={card,panel,rect:card.getBoundingClientRect().toJSON(),preview:panel.getBoundingClientRect().toJSON()};})()");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-shop-item=\"gem-0-celestial\"]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-equip=\"gem-0-celestial\"]')?.disabled&&document.querySelector('.jewel-shop-hero-gem')?.naturalWidth>0)", "locked cosmetic preview");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-shop-item=\"gem-0-silver\"]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-equip=\"gem-0-silver\"]')&&!document.querySelector('[data-equip=\"gem-0-silver\"]').disabled)", "unlocked silver preview");
                                await WaitJewels("(()=>{const a=window.__jewelSelection,c=document.querySelector('[data-shop-item=\"gem-0-silver\"]'),p=document.querySelector('.jewel-shop-preview');if(c!==a.card||p!==a.panel)return false;const b=c.getBoundingClientRect(),r=p.getBoundingClientRect(),same=(x,y)=>['x','y','width','height'].every(k=>Math.abs(x[k]-y[k])<1);return same(a.rect,b)&&same(a.preview,r)&&getComputedStyle(c).transform==='none'&&getComputedStyle(c).transitionDuration==='0s';})()", "stable card and preview geometry during selection");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-equip=\"gem-0-silver\"]')?.click()");
                                await WaitJewels("document.querySelector('[data-shop-item=\"gem-0-silver\"]')?.dataset.equipped==='true'", "native cosmetic selection");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-jewel-page=journey]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-menu-page=journey]')&&document.querySelector('.jewel-journey')&&document.querySelector('[data-cozy-toggle]'))", "return to journey");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-journey-room=\"1\"]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-selected-level=\"1\"]'))", "choose cozy level");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-cozy-toggle]')?.click()");
                                await WaitJewels("document.querySelector('[data-cozy-toggle]')?.getAttribute('aria-pressed')==='true'", "cozy modifier");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewel-start-selected')?.click()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-overlay .jewel-primary'))", "cozy replacement confirmation");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewel-overlay .jewel-primary')?.click()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-moves strong')?.textContent==='∞'&&document.querySelector('.jewel-board')?.dataset.locked==='false'&&document.querySelector('.jewel-board [data-variant=silver] img')?.naturalWidth>0)", "cozy board with equipped gem artwork");
                                var cozyMove=BlackjackCasino.Core.Jewels.JewelRun.Start(1,cozy:true).AvailableMove()!;
                                await form.BrowserCore!.ExecuteScriptAsync($"document.querySelector('[data-cell=\"{cozyMove[0]}\"]').click()");
                                await form.BrowserCore!.ExecuteScriptAsync($"document.querySelector('[data-cell=\"{cozyMove[1]}\"]').click()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-moves strong')?.textContent==='∞'&&document.querySelector('.jewel-board')?.dataset.locked==='false'&&Number(document.querySelector('.jewel-score-value')?.textContent.replace(/\\D/g,''))>0)", "cozy native turn without move decrement");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewels-open .chill-exit')?.click()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-resume')&&!document.querySelector('.jewel-resume').disabled)", "saved cozy attempt");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewel-resume')?.click()");
                                await WaitJewels("Boolean(document.querySelector('.jewel-moves strong')?.textContent==='∞'&&document.querySelector('.jewel-board')?.dataset.locked==='false')", "resume cozy modifier");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewels-open .chill-exit')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-open-shop]'))", "cozy return");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-open-shop]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-shop-item=\"gem-0-classic\"]'))", "restore default cosmetic");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-shop-item=\"gem-0-classic\"]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-equip=\"gem-0-classic\"]')&&!document.querySelector('[data-equip=\"gem-0-classic\"]').disabled)", "default cosmetic available");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-equip=\"gem-0-classic\"]')?.click()");
                                await WaitJewels("document.querySelector('[data-shop-item=\"gem-0-classic\"]')?.dataset.equipped==='true'", "default cosmetic restored");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-jewel-page=journey]')?.click()");
                                await WaitJewels("Boolean(document.querySelector('[data-menu-page=journey]'))", "restore journey");
                                {
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.journey-room-select [data-journey-room=\"1\"]')?.click()");
                                    await WaitJewels("Boolean(document.querySelector('[data-map-level=\"1\"]')&&document.querySelector('[data-selected-level=\"1\"]'))", "restore first room");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewel-start-selected')?.click()");
                                    await WaitJewels("Boolean(document.querySelector('.jewel-overlay .jewel-primary'))", "restore test attempt confirmation");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewel-overlay .jewel-primary')?.click()");
                                    await WaitJewels("document.querySelector('.jewel-board')?.getAttribute('data-locked')==='false' && document.querySelector('.jewel-moves strong')?.textContent==='16'", "restored pocket board");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewels-open .chill-exit')?.click()");
                                    await WaitJewels("Boolean(document.querySelector('.jewel-room[data-screen=menu]'))", "restored menu");
                                }
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.jewels-open .chill-exit')?.click()");
                                await WaitJewels("Boolean(document.querySelector('.chill-grid .chill-jewels'))","return to Lounge");
                                Console.WriteLine("PASS: Royal Jewels native cascade and desktop layout at "+target.Width+"x"+target.Height);
                                }
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.mastery-entry')?.click()");
                                const string masteryProbe = """
                                    (()=>{const shell=document.querySelector('.mastery-open'),header=shell?.querySelector('.chill-header'),
                                      content=shell?.querySelector('.chill-content'),page=shell?.querySelector('.mastery-page'),
                                      list=page?.querySelector('.mastery-games'),exchange=page?.querySelector('.mastery-exchange'),
                                      claim=exchange?.querySelector('.mastery-claim'),heading=page?.querySelector('.mastery-heading'),
                                      cards=[...(list?.querySelectorAll('.mastery-game')??[])];
                                      if(!shell||!header||!content||!page||!list||!exchange||!claim||!heading||!cards.length||!list.querySelector('[data-mastery-game=jewels]')||!list.querySelector('[data-mastery-game=billiards]'))return false;
                                      const rect=e=>e.getBoundingClientRect(),hr=rect(header),lr=rect(list),er=rect(exchange);
                                      const inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
                                      const view={left:0,top:0,right:innerWidth,bottom:innerHeight};
                                      const font=parseFloat(getComputedStyle(cards[0].querySelector('h3')).fontSize);
                                      if(innerWidth===1920)window.__masteryFhdFont=font;
                                      return (innerWidth===1920||font>=window.__masteryFhdFont*1.18)
                                        &&hr.top>=-1&&hr.top<=1&&rect(heading).top>=hr.bottom-1
                                        &&shell.scrollHeight<=shell.clientHeight+1&&content.scrollHeight<=content.clientHeight+1
                                        &&list.scrollHeight<=list.clientHeight+1&&exchange.scrollHeight<=exchange.clientHeight+1
                                        &&inside(rect(claim),er)&&inside(er,view)&&cards.every(c=>inside(rect(c),lr)
                                          &&!!c.querySelector('.mastery-game-emblem svg')&&!!c.querySelector('progress'));
                                    })()
                                    """;
                                bool masteryOk = false;
                                for (int attempt = 0; attempt < 40; attempt++)
                                {
                                    if (await form.BrowserCore!.ExecuteScriptAsync(masteryProbe) == "true")
                                    { masteryOk = true; break; }
                                    await Task.Delay(100);
                                }
                                if (!masteryOk)
                                    throw new InvalidOperationException("Lounge Mastery header, career cards or Exchange geometry failed at " + target.Width);
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.mastery-open .chill-exit')?.click()");
                                bool masteryReturned = false;
                                for (int attempt = 0; attempt < 40; attempt++)
                                {
                                    if (await form.BrowserCore!.ExecuteScriptAsync(loungeProbe) == "true")
                                    { masteryReturned = true; break; }
                                    await Task.Delay(100);
                                }
                                if (!masteryReturned)
                                    throw new InvalidOperationException("Lounge Mastery return navigation failed at " + target.Width);
                                Console.WriteLine("PASS: Lounge Mastery fits without scrolling at " + target.Width + "x" + target.Height);
                                async Task WaitMahjong(string probe, string label)
                                {
                                    for (int attempt = 0; attempt < 60; attempt++)
                                    {
                                        if (await form.BrowserCore!.ExecuteScriptAsync(probe) == "true") return;
                                        await Task.Delay(100);
                                    }
                                    throw new InvalidOperationException("Mahjong " + label + " at " + target.Width);
                                }
                                if (SelectedLounge("billiards"))
                                {
                                    // SMART-CI BEGIN billiards
                                    // Billiards is a regular strategy game.
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-gallery-filter=strategy]')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.chill-billiards')&&!document.querySelector('.chill-singularity')&&!document.querySelector('.chill-billiards .chill-card-bottom > span')?.textContent?.startsWith('DEV'))", "regular Billiards entry");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-gallery-filter=all]')?.click()");
                                    // SMART-CI END billiards
                                }
                                if (SelectedLounge("pinball"))
                                {
                                    // SMART-CI BEGIN pinball
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-gallery-filter=strategy]')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.chill-pinball')&&!document.querySelector('.chill-pinball .chill-card-bottom > span')?.textContent?.startsWith('DEV'))", "regular Pinball entry");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-pinball')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('[data-pinball-table=foundry]')&&document.querySelector('[data-pinball-table=overdrive]')&&document.querySelector('[data-pinball-table=orrery]'))", "Pinball table selection");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-pinball-table=foundry]')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.pinball-screen[data-table=foundry][data-pinball-render=ready] .pinball-canvas canvas')&&document.querySelector('.pinball-open .chill-exit'))", "Pinball Foundry renderer");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.pinball-controls > button:last-child')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('[data-pinball-table=overdrive]'))", "Pinball table return");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-pinball-table=overdrive]')?.click()");
                                    await WaitMahjong("(()=>{const screen=document.querySelector('.pinball-wide[data-table=overdrive][data-pinball-render=ready]');if(!screen)return false;const canvas=screen.querySelector('.pinball-canvas canvas'),lamps=[...screen.querySelectorAll('.pinball-target-lamps span')],expected=Number(screen.dataset.targetCount);return !!canvas&&canvas.width>0&&canvas.height>0&&Number.isInteger(expected)&&expected>0&&lamps.length===expected&&lamps.every((lamp,i)=>Number(lamp.textContent)===i+1&&lamp.hasAttribute('data-lit'))&&!screen.querySelector('.pinball-side');})()", "Pinball wide renderer");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.pinball-open .chill-exit')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.chill-pinball'))", "Pinball return");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-gallery-filter=all]')?.click()");
                                    // SMART-CI END pinball
                                }
                                if (SelectedLounge("singularity"))
                                {
                                await WaitMahjong("Boolean(document.querySelector('.chill-mahjong')&&document.querySelector('.chill-nonograms')&&document.querySelector('[data-gallery-filter=development]'))", "regular gallery and developer filter");
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-gallery-filter=development]')?.click()");
                                await WaitMahjong("Boolean(document.querySelector('.chill-singularity')&&!document.querySelector('.chill-pinball')&&!document.querySelector('.chill-billiards')&&[...document.querySelectorAll('.chill-grid .chill-card')].every(card=>card.querySelector('.chill-card-bottom > span')?.textContent?.startsWith('DEV')))", "developer prototype tiles");
                                    if (SelectedLounge("singularity"))
                                    {
                                    // SMART-CI BEGIN singularity
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-singularity')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.singularity-screen .sg-pulse button')&&document.querySelector('.singularity-open .chill-exit'))", "Singularity prototype entry");
                                    await WaitMahjong("(()=>{const n=document.querySelector('.singularity-screen');return !!n&&['gpu','fallback'].includes(n.dataset.sgRenderer)&&Number(n.dataset.sgObjects)>100000&&n.querySelectorAll('.sg-space canvas').length===2;})()", "dense galaxy renderer");
                                    await form.BrowserCore!.ExecuteScriptAsync("window.__singularityMass=document.querySelector('[data-sg-absorbed]')?.dataset.sgAbsorbed;document.querySelector('.sg-pulse button:not(:disabled)')?.click()");
                                    await WaitMahjong("(()=>{const n=document.querySelector('[data-sg-absorbed]');return !!n&&typeof window.__singularityMass==='string'&&BigInt(n.dataset.sgAbsorbed)>BigInt(window.__singularityMass)&&!!document.querySelector('[data-sg-layout=focus]')&&!!document.querySelector('[data-sg-panel=research] .sg-upgrade');})()", "finite galaxy absorption and focus layout");
                                    await WaitMahjong("(()=>{const u=document.querySelector('[data-sg-panel=research] .sg-upgrade'),p=document.querySelector('.sg-pulse button'),v=document.querySelector('.sg-mission-primary');if(!u||!p||!v)return false;return [u,p,v].every(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight+2;});})()", "focus layout first upgrade, objective and pulse above fold");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-tab=atlas]')?.click()");
                                    await WaitMahjong("document.querySelectorAll('.sg-regions progress').length===5&&!document.querySelector('.sg-upgrade')", "galaxy statistics separate from research");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-tab=goals]')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('[data-sg-panel=goals] .sg-goal-history')&&!document.querySelector('.sg-upgrade')&&document.querySelector('.sg-space canvas'))", "milestones isolated while galaxy stays mounted");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-tab=research]')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('[data-sg-panel=research] .sg-upgrade')&&!document.querySelector('.sg-galaxy-stats'))", "research restores without statistics");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-dev-toggle]')?.click()");
                                    await WaitMahjong("Number(document.querySelector('[data-sg-dev-fps]')?.textContent)>0", "developer measured FPS");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-sandbox-start]')?.click()");
                                    await WaitMahjong("document.querySelector('.singularity-screen')?.dataset.sgSandbox==='true'", "developer sandbox starts");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-speed=\"0\"]')?.click();document.querySelector('[data-sg-mass-preset=\"60\"]')?.click()");
                                    await WaitMahjong("document.querySelector('.singularity-screen')?.dataset.sgObjects==='0'", "developer finite galaxy completion preset");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-mass-preset=\"6\"]')?.click();document.querySelector('[data-sg-dev-toggle]')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('[data-sg-evolution=\"1\"]')&&Number(document.querySelector('[data-sg-goals]')?.dataset.sgGoals)>0&&document.querySelector('[data-sg-abilities]'))", "progression evolution and milestones");
                                    await WaitMahjong("Boolean(document.querySelector('[data-sg-ability=wave]:not(:disabled)')&&document.querySelector('[data-sg-ability=overdrive]'))", "unlocked cosmic abilities");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-ability=wave]')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.sg-ability[data-active=true] [data-sg-ability=wave]:disabled'))", "gravity wave activation");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-dev-toggle]')?.click()");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-sg-sandbox-end]')?.click()");
                                    await WaitMahjong("(()=>{const n=document.querySelector('.singularity-screen');return n?.dataset.sgSandbox==='false'&&Number(n.dataset.sgObjects)>100000;})()", "developer sandbox restores original galaxy");
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.singularity-open .chill-exit')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.chill-singularity'))", "Singularity return");
                                    // SMART-CI END singularity
                                    }
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('[data-gallery-filter=all]')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.chill-mahjong')&&document.querySelectorAll('.chill-grid .chill-card').length>=1)", "regular gallery restored");
                                    Console.WriteLine("PASS: selected developer prototypes and regular Lounge gallery at "+target.Width+"x"+target.Height);
                                }
                                if (SelectedLounge("puzzles"))
                                {
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-mahjong')?.click()");
                                await WaitMahjong("Boolean(document.querySelector('.mahjong-library'))", "level selection");
                                foreach (int level in new[] { 0, 7, 15, 22, 29 })
                                {
                                    await form.BrowserCore!.ExecuteScriptAsync(
                                        "document.querySelector('[data-mahjong-select=\"" + level + "\"]')?.click()");
                                    string probe = """
                                        (()=>{const page=document.querySelector('[data-mahjong-level="LEVEL"]'),shell=document.querySelector('.mahjong-open');
                                        if(!page||!shell||page.getAttribute('aria-busy')==='true')return false;
                                        const board=page.querySelector('.mahjong-board'),area=page.querySelector('.mahjong-scroll'),side=page.querySelector('.studio-side');
                                        if(!board||!area||!side)return false;
                                        const r=board.getBoundingClientRect(),a=area.getBoundingClientRect(),s=side.getBoundingClientRect();
                                        const tiles=[...board.querySelectorAll('.mahjong-tile')];
                                        return tiles.length>0&&r.width>0&&r.height>0&&r.left>=a.left-1&&r.right<=a.right+1&&r.top>=a.top-1&&r.bottom<=a.bottom+1
                                          &&s.bottom<=innerHeight+1&&side.scrollHeight<=side.clientHeight+1&&shell.scrollHeight<=shell.clientHeight+1
                                          &&tiles.every(t=>{const b=t.getBoundingClientRect();return b.width>0&&b.height>0&&b.left>=r.left&&b.right<=r.right&&b.top>=r.top&&b.bottom<=r.bottom;});
                                        })()
                                        """;
                                    await WaitMahjong(probe.Replace("LEVEL",level.ToString()), "board fit, level " + (level+1));
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-header .chill-exit')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.mahjong-library [data-mahjong-select]:not(:disabled)'))", "return to library");
                                }
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-header .chill-exit')?.click()");
                                await WaitMahjong("Boolean(document.querySelector('.chill-grid .chill-mahjong'))", "return to lounge");
                                Console.WriteLine("PASS: representative Mahjong boards fit " + target.Width + "x" + target.Height);
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-nonograms')?.click()");
                                await WaitMahjong("Boolean(document.querySelector('.nonogram-library [data-nonogram-select]:not(:disabled)'))", "Nonograms library");
                                foreach (int level in new[] { 0, 5, 10, 15, 20, 24 })
                                {
                                    await form.BrowserCore!.ExecuteScriptAsync(
                                        "document.querySelector('[data-nonogram-select=\"" + level + "\"]')?.click()");
                                    string probe = """
                                        (()=>{const page=document.querySelector('[data-nonogram-level="LEVEL"]'),shell=document.querySelector('.nonogram-open');
                                        if(!page||!shell||page.getAttribute('aria-busy')==='true')return false;
                                        const grid=page.querySelector('.nonogram-grid'),area=page.querySelector('.nonogram-fit'),side=page.querySelector('.nonogram-side');
                                        if(!grid||!area||!side)return false;
                                        const r=grid.getBoundingClientRect(),a=area.getBoundingClientRect(),s=side.getBoundingClientRect();
                                        const cells=[...grid.querySelectorAll('.nonogram-square')],small=Number('LEVEL')<5,large=Number('LEVEL')>=15;
                                        const minCell=small?65:large?(innerWidth>=2500?35:26):15;
                                        return cells.length>0&&r.left>=a.left&&r.right<=a.right&&r.top>=a.top&&r.bottom<=a.bottom
                                          &&(!large||r.height>=innerHeight*.82)
                                          &&s.bottom<=innerHeight+1&&side.scrollHeight<=side.clientHeight+1&&shell.scrollHeight<=shell.clientHeight+1
                                          &&cells.every(t=>{const b=t.getBoundingClientRect();return b.width>=minCell&&b.height>=minCell&&Math.abs(b.width-b.height)<1&&b.right<=innerWidth&&b.bottom<=innerHeight;});
                                        })()
                                        """;
                                    await WaitMahjong(probe.Replace("LEVEL",level.ToString()), "Nonograms board fit, level " + (level+1));
                                    if(level==20)
                                    {
                                        const string hoverProbe = """
                                            (()=>{const grid=document.querySelector('.nonogram-grid'),cells=[...grid.querySelectorAll('.nonogram-square')];
                                            const before=cells.map(c=>c.className),row=grid.querySelector('.nonogram-axis-row'),col=grid.querySelector('.nonogram-axis-col');
                                            for(let i=0;i<cells.length;i++)cells[i].dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
                                            return !!row&&!!col&&!row.hidden&&!col.hidden&&cells.every((c,i)=>c.className===before[i])
                                              &&row.style.transform.includes('24')&&col.style.transform.includes('24');
                                            })()
                                            """;
                                        if(await form.BrowserCore!.ExecuteScriptAsync(hoverProbe)!="true")
                                            throw new InvalidOperationException("Nonograms pointer highlighting must not mutate cell classes.");
                                        // Use a known empty fixture for both resolutions and packaged runs.
                                        // Check authoritative move count, not just the optimistic preview.
                                        await WaitMahjong("""
                                            (()=>{const p=document.querySelector('.nonogram-game');return p?.getAttribute('aria-busy')==='false'&&p.dataset.nonogramMoves==='0'&&[...p.querySelectorAll('.nonogram-square')].every(c=>c.classList.contains('mark-0'));})()
                                            ""","Nonograms empty queue fixture");
                                        await form.BrowserCore!.ExecuteScriptAsync("""
                                            (()=>{const cells=[...document.querySelectorAll('.nonogram-square')];for(const cell of cells.slice(0,12))cell.click();})()
                                            """);
                                        try
                                        {
                                            await WaitMahjong("""
                                                (()=>{const page=document.querySelector('.nonogram-game'),cells=[...page.querySelectorAll('.nonogram-square')];
                                                return page.getAttribute('aria-busy')==='false'&&page.dataset.nonogramMoves==='12'&&cells.slice(0,12).every(c=>c.classList.contains('mark-1'));})()
                                                ""","Nonograms queued marks");
                                        }
                                        catch(InvalidOperationException ex)
                                        {
                                            string details=await form.BrowserCore!.ExecuteScriptAsync("""
                                                (()=>{const p=document.querySelector('.nonogram-game');return {busy:p?.getAttribute('aria-busy'),moves:p?.dataset.nonogramMoves,ack:p?.dataset.nonogramAck,marks:[...document.querySelectorAll('.nonogram-square')].slice(0,12).map(c=>c.className),error:document.querySelector('.studio-error')?.textContent};})()
                                                """);
                                            throw new InvalidOperationException(ex.Message+": "+details,ex);
                                        }
                                        // Restore the synthetic board for the second resolution pass.
                                        await form.BrowserCore!.ExecuteScriptAsync("""
                                            (()=>{const side=document.querySelector('.nonogram-side');[...side.querySelectorAll('button')].find(b=>/Restart|Neu starten/.test(b.textContent))?.click();})()
                                            """);
                                        await WaitMahjong("Boolean(document.querySelector('.nonogram-confirm button'))","Nonograms reset confirmation");
                                        await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.nonogram-confirm button')?.click()");
                                        await WaitMahjong("""
                                            (()=>{const p=document.querySelector('.nonogram-game');return p?.getAttribute('aria-busy')==='false'&&[...p.querySelectorAll('.nonogram-square')].every(c=>c.classList.contains('mark-0'));})()
                                            ""","Nonograms reset");
                                    }
                                    await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-header .chill-exit')?.click()");
                                    await WaitMahjong("Boolean(document.querySelector('.nonogram-library [data-nonogram-select]:not(:disabled)'))", "Nonograms return to library");
                                }
                                await form.BrowserCore!.ExecuteScriptAsync("document.querySelector('.chill-header .chill-exit')?.click()");
                                await WaitMahjong("Boolean(document.querySelector('.chill-grid .chill-nonograms'))", "Nonograms return to lounge");
                                Console.WriteLine("PASS: representative Nonograms fit " + target.Width + "x" + target.Height);
                                }
                            }
                            if (mode == "nine-lives")
                            {
                                const string tileProbe = """
                                    (()=>{const reels=document.querySelector('.nine-reels'),tiles=[...document.querySelectorAll('.nine-reel-column > .nine-cell')],art=document.querySelector('.nine-cabinet-ornaments');
                                    if(!reels||tiles.length!==9||!art||reels.contains(art)||reels.querySelector('.nine-galaxy-scene'))return false;
                                    return tiles.every(tile=>{
                                      const pic=tile.querySelector('.nine-symbol-art'),wrap=tile.querySelector('.nine-symbol-wrap');
                                      if(!pic||!wrap||tile.dataset.reelSurface!=='velvet'||!pic.complete||pic.naturalWidth===0)return false;
                                      const a=tile.getBoundingClientRect(),b=pic.getBoundingClientRect();
                                      const left=getComputedStyle(wrap,'::before'),right=getComputedStyle(wrap,'::after');
                                      // Both engraved side panels are present on wide release tiles.
                                      // Narrow tiles may have no remaining space beside the symbol.
                                      if(a.width-a.height>32&&(parseFloat(left.width)<=0||parseFloat(right.width)<=0||!left.backgroundImage.includes('url(')||left.backgroundImage!==right.backgroundImage))return false;
                                      if(!getComputedStyle(tile).getPropertyValue('--nine-jewel').trim())return false;
                                      return b.width>0&&b.height>=Math.min(a.width,a.height)*.85&&Math.abs(b.width-b.height)<=1
                                        &&Math.abs((b.left+b.right-a.left-a.right)/2)<=1&&Math.abs((b.top+b.bottom-a.top-a.bottom)/2)<=1
                                        &&b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1;
                                    });})()
                                    """;
                                bool tileOk=false;
                                for(int attempt=0;attempt<30;attempt++)
                                {
                                    if(await form.BrowserCore!.ExecuteScriptAsync(tileProbe)=="true"){tileOk=true;break;}
                                    await Task.Delay(100);
                                }
                                if(!tileOk)
                                {
                                    const string tileDiagnostics = """
                                        (()=>({viewport:[innerWidth,innerHeight],ornaments:!!document.querySelector('.nine-cabinet-ornaments'),legacy:!!document.querySelector('.nine-galaxy-scene'),
                                          cells:[...document.querySelectorAll('.nine-reel-column > .nine-cell')].map(t=>{
                                            const p=t.querySelector('.nine-symbol-art'),w=t.querySelector('.nine-symbol-wrap');
                                            return {symbol:t.dataset.symbol,surface:t.dataset.reelSurface,tile:t.getBoundingClientRect().toJSON(),
                                              wrap:w?.getBoundingClientRect().toJSON(),image:p?.getBoundingClientRect().toJSON(),loaded:p?.complete,natural:p?.naturalWidth};
                                          })}))()
                                        """;
                                    string details=await form.BrowserCore!.ExecuteScriptAsync(tileDiagnostics);
                                    throw new InvalidOperationException("Nine Lives uniform reel tile geometry failed at "+target.Width+": "+details);
                                }
                            }
                            // A bigger viewport must not make a slot cabinet occupy a
                            // smaller share of the screen or leave its title at FHD size.
                            (string Layout, string Title)? slot = mode switch
                            {
                                "reels" => (".reels-body", ".reels-brand h2"),
                                "nine-lives" => (".nine-layout", ".nine-machine-heading h2"),
                                "neon-vault" => (".vault-layout", ".vault-brand h1"),
                                "indian-ruby" => (".ruby-main", ".sunset-title"),
                                "frankenstein" => (".lab-machine", ".lab-title h1"),
                                "midnight-manor" => (".content-grid", ".topbar .brand h1"),
                                _ => null
                            };
                            if (slot is { } selectors)
                            {
                                string measure = "(()=>{const l=document.querySelector('" + selectors.Layout
                                    + "'),t=document.querySelector('" + selectors.Title + "');"
                                    + "if(!l||!t)return false;const r=l.getBoundingClientRect(),"
                                    + "font=parseFloat(getComputedStyle(t).fontSize);"
                                    + "if(!font||r.width<=0)return false;";
                                string probe = qhd
                                    ? measure + "const b=window.__slotFhd;return !!b&&r.width/innerWidth>=.94"
                                        + "&&r.width/innerWidth>=b.width-.035&&font>=b.font*1.18"
                                        + "&&r.left>=-2&&r.right<=innerWidth+2;})()"
                                    : measure + "window.__slotFhd={width:r.width/innerWidth,font};return true;})()";
                                bool slotOk = false;
                                for (int attempt = 0; attempt < 30; attempt++)
                                {
                                    if (await form.BrowserCore!.ExecuteScriptAsync(probe) == "true")
                                    { slotOk = true; break; }
                                    await Task.Delay(100);
                                }
                                if (!slotOk)
                                    throw new InvalidOperationException(mode + " slot width/title scaling failed at " + target.Width);
                            }
                            if (qhd)
                            {
                                string? geometryProbe = mode switch
                                {
                                    "roulette" => "(()=>{const room=document.querySelector('.roulette-room'),stage=document.querySelector('.roulette-stage');"
                                        + "if(!room||!stage)return false;const r=room.getBoundingClientRect(),s=stage.getBoundingClientRect();"
                                        + "return r.width>2100&&r.right<=innerWidth+2&&s.left>=r.left-2&&s.right<=r.right+2;})()",
                                    "blackjack" => "(()=>{const bar=document.querySelector('.bj-sidebar');"
                                        + "if(!bar)return false;const r=bar.getBoundingClientRect();return r.width>360&&r.right<=innerWidth+2;})()",
                                    "midnight-dice" => "(()=>{const content=document.querySelector('.md-content');"
                                        + "if(!content)return false;const r=content.getBoundingClientRect();return r.width>1900&&r.right<=innerWidth+2;})()",
                                    _ => null
                                };
                                if (geometryProbe is not null)
                                {
                                    bool geometryOk = false;
                                    for (int attempt = 0; attempt < 30; attempt++)
                                    {
                                        if (await form.BrowserCore!.ExecuteScriptAsync(geometryProbe) == "true")
                                        { geometryOk = true; break; }
                                        await Task.Delay(100);
                                    }
                                    if (!geometryOk)
                                        throw new InvalidOperationException(mode + " QHD geometry did not use the wider viewport.");
                                }
                            }
                        }
                    }
                    finally
                    {
                        await form.SetResolutionPreviewAsync(null);
                    }
                    bool restoredPreview = false;
                    for (int attempt = 0; attempt < 50; attempt++)
                    {
                        if (await form.BrowserCore!.ExecuteScriptAsync(viewportMetrics) == beforePreview)
                        { restoredPreview = true; break; }
                        await Task.Delay(100);
                    }
                    if (!restoredPreview)
                        throw new InvalidOperationException(mode + " did not restore native viewport after QHD checks.");
                    Console.WriteLine("PASS: Full HD and QHD responsive CSS: " + mode);
                    if (mode is "blackjack" or "roulette")
                    {
                        // The native veil must remain until WebView2 is ready
                        // and then disappear; otherwise it can hide gameplay.
                        await Task.Delay(750);
                        if (form.TransitionVisible)
                            throw new InvalidOperationException(mode
                                + " left the native transition covering the ready game.");
                        string htmlMask = await form.BrowserCore!.ExecuteScriptAsync(
                            "document.getElementById('mode-boot')===null");
                        if (htmlMask != "true")
                            throw new InvalidOperationException(mode
                                + " did not dismiss the unified in-document loading mask.");
                    }
                    if (mode == "indian-ruby")
                    {
                        // The first-ever spin used to skip motion because the initial empty
                        // native snapshot did not trigger the first-result effect.
                        string headline = await form.BrowserCore!.ExecuteScriptAsync(
                            "Boolean(document.querySelector('.sunset-title')"
                            + "?.textContent?.includes('SUNSET RUBY')"
                            + " && !document.querySelector('.ruby-machine-top')"
                            + "?.textContent?.includes('SUNSET RUBY'))");
                        if (headline != "true")
                            throw new InvalidOperationException(
                                "Sunset Ruby lost its single premium title.");
                        string balancedLayout = await form.BrowserCore.ExecuteScriptAsync(
                            "(() => { const strap=document.querySelector('.sunset-title-strap');"
                            + " const title=document.querySelector('.sunset-title');"
                            + " const subtitle=document.querySelector('.sunset-title-subtitle');"
                            + " const wallet=document.querySelector('.sunset-balance');"
                            + " const wager=document.querySelector('.sunset-bet-console');"
                            + " if(!strap||!title||!subtitle||!wallet||!wager)return false;"
                            + " const a=strap.getBoundingClientRect();"
                            + " const b=title.getBoundingClientRect();"
                            + " const c=subtitle.getBoundingClientRect();"
                            + " const d=wallet.getBoundingClientRect();"
                            + " return a.bottom<=b.top+2 && b.bottom<=c.top+2"
                            + " && d.width>=150 && d.width<=(getComputedStyle(document.documentElement).getPropertyValue(\'--casino-qhd-active\').trim()===\'1\'?320:260)"
                            + " && wager.querySelectorAll('.sunset-bet-ticks span').length>0"
                            + " && Boolean(wager.querySelector('[data-testid=ruby-bet-value]'));"
                            + " })()");
                        if (balancedLayout != "true")
                            throw new InvalidOperationException(
                                "Sunset Ruby header overlaps, wallet is too wide or bet console is incomplete.");
                        string canPlay = await form.BrowserCore.ExecuteScriptAsync(
                            "Boolean(document.querySelector('.ruby-spin')"
                            + " && !document.querySelector('.ruby-spin').disabled)");
                        if (canPlay == "true")
                        {
                            await form.BrowserCore.ExecuteScriptAsync(
                                "document.querySelector('.ruby-spin').click(); true");
                            bool firstSpinAnimated = false;
                            for (int frame = 0; frame < 28; frame++)
                            {
                                await Task.Delay(90);
                                string isRolling = await form.BrowserCore.ExecuteScriptAsync(
                                    "Boolean(document.querySelector('.ruby-reel-column.rolling'"
                                    + " + '[data-tape-ready=\"true\"]'))");
                                if (isRolling == "true")
                                {
                                    firstSpinAnimated = true;
                                    break;
                                }
                            }
                            // GitHub Windows runners may enable system reduced-motion.
                            // In that case the C# spin must settle without a tape by design.
                            string reducedMode = await form.BrowserCore.ExecuteScriptAsync(
                                "window.matchMedia('(prefers-reduced-motion: reduce)').matches");
                            if (!firstSpinAnimated && reducedMode == "true")
                            {
                                string settled = await form.BrowserCore.ExecuteScriptAsync(
                                    "document.querySelector('.ruby-premium-shell')"
                                    + "?.getAttribute('data-phase')==='result'");
                                if (settled == "true")
                                {
                                    firstSpinAnimated = true;
                                    Console.WriteLine("PASS: Sunset Ruby first spin settles under reduced motion.");
                                }
                            }
                            if (!firstSpinAnimated)
                            {
                                string diagnostic = await form.BrowserCore.ExecuteScriptAsync(
                                    "JSON.stringify({phase:document.querySelector('.ruby-premium-shell')"
                                    + "?.getAttribute('data-phase'),reduced:window.matchMedia("
                                    + "'(prefers-reduced-motion: reduce)').matches,"
                                    + "rolling:document.querySelectorAll('.ruby-reel-column.rolling').length,"
                                    + "tapes:document.querySelectorAll('[data-tape-ready]').length,"
                                    + "notice:document.querySelector('.ruby-bridge-notice')?.textContent,"
                                    + "spinDisabled:document.querySelector('.ruby-spin')?.disabled})");
                                throw new InvalidOperationException(
                                    "Sunset Ruby first affordable spin skipped its reel animation. "
                                    + diagnostic);
                            }
                        }
                    }
                    if (mode == "frankenstein")
                    {
                        string click = await form.BrowserCore!.ExecuteScriptAsync(
                            "(()=>{const b=document.querySelector('.lab-spin');if(!b||b.disabled)return false;"
                            + "window.__labBefore=Number(document.querySelector('.lab-machine').dataset.spins);"
                            + "b.click();return true;})()");
                        if (click != "true") throw new InvalidOperationException("Laboratory spin unavailable.");
                        bool settled = false;
                        for (int attempt = 0; attempt < 120; attempt++)
                        {
                            if (await form.BrowserCore!.ExecuteScriptAsync(
                                "Number(document.querySelector('.lab-machine')?.dataset.spins)===window.__labBefore+1"
                                + "&&document.querySelectorAll('.lab-cell').length===15"
                                + "&&!document.querySelector('.lab-tape')&&!document.querySelector('.lab-spin').disabled") == "true")
                            { settled = true; break; }
                            await Task.Delay(100);
                        }
                        if (!settled) throw new InvalidOperationException("Laboratory spin did not settle once.");
                    }
                    if (mode == "midnight-dice")
                        await DicePresentationSmoke.VerifyAsync(form.BrowserCore!);
                    Console.WriteLine("PASS: WPF-free WebView2 React UI-ready: " + mode);
                    form.ReturnForAcceptance();
                    if (form.BrowserMode is not null)
                        throw new InvalidOperationException(mode + " could not return to the native lobby.");
                    // Route switching is serialized. Wait for the React lobby
                    // before attempting the next game rather than racing its
                    // initializing WebView2 controller.
                    bool returnedToLobby = false;
                    for (int attempt = 0; attempt < StartupPollAttempts; attempt++)
                    {
                        if (form.BrowserMode is null && form.BrowserReady
                            && form.BrowserCore is not null)
                        {
                            returnedToLobby = true;
                            break;
                        }
                        if (form.BrowserStartupDiagnostic.Contains("phase=failed:", StringComparison.Ordinal))
                            break;
                        await Task.Delay(100);
                    }
                    if (!returnedToLobby)
                        throw new InvalidOperationException(mode
                            + " could not restore the ready React lobby. " +
                            form.BrowserStartupDiagnostic);
                }
                // Returning from a real game must show the real React lobby,
                // not a dead WinForms test menu or an untrusted document.
                bool lobbyReady = false;
                for (int attempt = 0; attempt < StartupPollAttempts; attempt++)
                {
                    if (form.BrowserMode is null && form.BrowserReady
                        && form.BrowserCore is not null)
                    {
                        lobbyReady = true;
                        break;
                    }
                    await Task.Delay(100);
                }
                if (!lobbyReady)
                    throw new InvalidOperationException("Native React lobby was not ready.");
                string lobbyDom = await form.BrowserCore!.ExecuteScriptAsync(
                    "Boolean(document.querySelector('.casino-lobby-shell'))");
                if (lobbyDom != "true")
                    throw new InvalidOperationException("Native lobby did not render React.");
                // The same process may recreate the lobby many times while
                // switching games. None of those returns may reopen News.
                string repeatedNews = await form.BrowserCore.ExecuteScriptAsync(
                    "Boolean(document.querySelector('dialog.casino-news-editorial'))");
                if (repeatedNews != "false")
                    throw new InvalidOperationException(
                        "News reopened after returning from a casino game.");
                // The sidebar still opens News on demand even after auto-open was consumed.
                await form.BrowserCore.ExecuteScriptAsync(
                    "([...document.querySelectorAll('.lobby-nav-item')]"
                    + ".find(b=>b.textContent?.trim()==='News'))?.click()");
                await Task.Delay(100);
                string manualNews = await form.BrowserCore.ExecuteScriptAsync(
                    "Boolean(document.querySelector('dialog.casino-news-editorial')?.open)");
                if (manualNews != "true")
                    throw new InvalidOperationException("Manual sidebar News entry did not open.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('dialog.casino-news-editorial .news-editorial-enter')?.click()");
                Console.WriteLine("PASS: one-time native startup News and manual reopen.");
                async Task RequireGambitAsync(string script, string failure)
                {
                    for (int attempt = 0; attempt < StartupPollAttempts; attempt++)
                    {
                        if (await form.BrowserCore!.ExecuteScriptAsync(script) == "true") return;
                        await Task.Delay(100);
                    }
                    throw new InvalidOperationException(failure);
                }
                if (testGambit)
                {
                // Gambit is an in-lobby React surface, not a separate native route.
                // Inspect real DOM geometry after all global and game skins have cascaded.
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('.lobby-nav [data-nav-icon=adventure]')?.closest('button')?.click()");
                await Task.Delay(250);
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('[data-lobby-id=midnight-gambit] .lobby-gold-button')?.click()");
                const string arrowGeometry = """
                    (() => {
                      const container = document.querySelector('dialog[open]') ||
                        document.querySelector('.gambit-menu-overhaul');
                      const buttons = container?.querySelectorAll('button.gambit-arrow-button');
                      if (!buttons || buttons.length !== 2) return false;
                      return [...buttons].every(button => {
                        const svg = button.querySelector('svg.gambit-arrow-icon');
                        if (!svg) return false;
                        const b = button.getBoundingClientRect(), s = svg.getBoundingClientRect();
                        const style = getComputedStyle(button);
                        return b.width >= 28 && b.height >= 24 && s.width >= 16 && s.height >= 16 &&
                          Math.abs((b.left+b.right-s.left-s.right)/2) <= 1.5 &&
                          Math.abs((b.top+b.bottom-s.top-s.bottom)/2) <= 1.5 &&
                          s.left >= b.left && s.right <= b.right && s.top >= b.top && s.bottom <= b.bottom &&
                          style.borderImageSource === 'none' && style.paddingTop === '0px';
                      });
                    })()
                    """;
                await RequireGambitAsync("Boolean(document.querySelector('.gambit-menu-overhaul'))",
                    "Midnight Gambit menu did not open.");
                await RequireGambitAsync(arrowGeometry, "Gambit menu navigation arrows are clipped or off-center.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('.gambit-menu-carousel [data-direction=next]')?.click()");
                await RequireGambitAsync(arrowGeometry, "Gambit menu navigation arrows changed geometry after paging.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('[data-gambit-menu-page=mastery]')?.click()");
                await RequireGambitAsync("Boolean(document.querySelector('dialog.gambit-dialog-mastery[open]'))",
                    "Gambit class mastery did not open.");
                await RequireGambitAsync(arrowGeometry, "Gambit mastery arrows are clipped or off-center.");
                const string portraitGeometry = """
                    (() => {
                      const art=document.querySelector('.gambit-mastery-hero-art');
                      const sprite=art?.querySelector('.gambit-pixel-portrait.ready canvas');
                      const nav=document.querySelector('.gambit-showcase-step');
                      if(!art||!sprite||!nav)return false;
                      const a=art.getBoundingClientRect(),s=sprite.getBoundingClientRect(),n=nav.getBoundingClientRect();
                      return s.width>0 && s.height>0 && s.top>=a.top-1 && s.bottom<=a.bottom+1 &&
                        s.left>=a.left-1 && s.right<=a.right+1 && s.bottom<=n.top+1;
                    })()
                    """;
                await RequireGambitAsync(portraitGeometry, "Gambit mastery portrait overlaps its navigation or XP.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('.gambit-showcase-step [data-direction=next]')?.click()");
                await RequireGambitAsync(portraitGeometry, "Gambit mastery portrait escaped its frame after class change.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('dialog.gambit-dialog-mastery .gambit-dialog-head button')?.click()");
                await RequireGambitAsync("!document.querySelector('dialog[open]')", "Gambit mastery did not close.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('[data-gambit-menu-page=achievements]')?.click()");
                await RequireGambitAsync("Boolean(document.querySelector('dialog.gambit-dialog-achievements[open]'))",
                    "Gambit achievements did not open.");
                await RequireGambitAsync(arrowGeometry, "Gambit achievement arrows are clipped or off-center.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('.gambit-achievement-pagination [data-direction=next]')?.click()");
                await RequireGambitAsync(arrowGeometry, "Gambit achievement arrows changed geometry after paging.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('dialog.gambit-dialog-achievements .gambit-dialog-head button')?.click()");
                await RequireGambitAsync("!document.querySelector('dialog[open]')", "Gambit achievements did not close.");
                async Task ClickStoryAsync(string selector)
                {
                    string query = JsonSerializer.Serialize(selector);
                    await RequireGambitAsync($"(() => {{ const b=document.querySelector({query}); if(!b||b.disabled||b.closest('[inert]'))return false; b.click(); return true; }})()",
                        "Story control unavailable: " + selector);
                }
                await ClickStoryAsync("[data-gambit-story-entry]");
                await RequireGambitAsync("Boolean(document.querySelector('[data-gambit-story-catalog] [data-gambit-story-campaign=last-hand-ledger]')) && !document.querySelector('[data-ledger-start]')",
                    "Story catalog did not list the actual campaign.");
                await ClickStoryAsync("[data-gambit-story-campaign=last-hand-ledger]");
                await ClickStoryAsync(".gambit-back");
                await RequireGambitAsync("Boolean(document.querySelector('[data-gambit-story-catalog]'))", "Story campaign did not return to the catalog.");
                await ClickStoryAsync("[data-gambit-story-campaign=last-hand-ledger]");
                await ClickStoryAsync("[data-ledger-new]");
                await ClickStoryAsync("[data-ledger-hero-choice='2']");
                await ClickStoryAsync("[data-ledger-start]");
                await ClickStoryAsync("[data-ledger-skip]");
                await ClickStoryAsync("[data-ledger-page='S00.note'] .ledger-actions button");
                await RequireGambitAsync("""
                    (()=>{const a=[...document.querySelectorAll("[data-ledger-page='S00.choice'] .ledger-actions button")];
                      return a.length===2&&a.every(b=>{const r=b.getBoundingClientRect();return r.width>40&&r.height>=40&&r.left>=0&&r.right<=innerWidth+1})})()
                    """, "Story intro skipped its choice or clipped a response.");
                await RequireGambitAsync("""
                    (()=>{const panel=document.querySelector('[data-ledger-page="S00.choice"]');
                      const stage=panel?.querySelector('.ledger-stage'),box=panel?.querySelector('.ledger-dialogue');
                      const actor=stage?.querySelector('[data-ledger-unit="f2_mage4winds"][data-speaking="true"]');
                      const sprite=actor?.querySelector('.gambit-pixel-portrait.ready canvas');
                      if(!panel||!stage||!box||!actor||!sprite||panel.dataset.ledgerHero!=='2')return false;
                      const p=panel.getBoundingClientRect(),s=stage.getBoundingClientRect(),b=box.getBoundingClientRect(),c=sprite.getBoundingClientRect();
                      return p.height>innerHeight*.55&&b.width>p.width*.55&&b.top>=s.bottom-2&&
                        c.width>0&&c.height>0&&c.left>=s.left-2&&c.right<=s.right+2&&c.bottom<=s.bottom+2&&
                        getComputedStyle(panel.querySelector('.ledger-background')).backgroundImage.includes('club-room.png')&&
                        Boolean(panel.querySelector('[data-ledger-scene=club-night][data-ledger-scene-ready=true]'))&&
                        Boolean(panel.querySelector('[data-ledger-unit=story-mara][data-speaking=false] [data-ledger-npc-ready=true]'));
                    })()
                    """, "Story dialogue is not anchored below the selected champion or its sprite escapes the stage.");
                await ClickStoryAsync(".gambit-back");
                await ClickStoryAsync("[data-ledger-resume]");
                await RequireGambitAsync("Boolean(document.querySelector('[data-ledger-page=\"S00.choice\"][data-ledger-hero=\"2\"] [data-ledger-unit=\"f2_mage4winds\"][data-speaking=\"true\"]'))",
                    "Resumed story did not retain the selected champion.");
                await ClickStoryAsync("[data-ledger-page='S00.choice'] .ledger-actions button");
                await RequireGambitAsync("Boolean(document.querySelector('[data-ledger-page=\"S00.sleeve\"] [data-ledger-unit=\"story-mara\"][data-speaking=\"true\"] [data-ledger-npc-ready=\"true\"]'))",
                    "Story dialogue did not foreground Mara after the player response.");
                foreach (var page in new[] { "S00.sleeve", "S00.roll", "S01.chapter", "S01.stair", "S01.bell" })
                    await ClickStoryAsync($"[data-ledger-page='{page}'] .ledger-actions button");
                await RequireGambitAsync("Boolean(document.querySelector('.gambit-battle .gambit-arena'))",
                    "The first story duel did not open.");
                await ClickStoryAsync(".gambit-back");
                await RequireGambitAsync("Boolean(document.querySelector('[data-ledger-resume]'))", "Story checkpoint missing.");
                await ClickStoryAsync(".gambit-back");
                await RequireGambitAsync("Boolean(document.querySelector('[data-gambit-story-catalog] [data-campaign-status=active]'))", "Story catalog did not preserve the active campaign.");
                await ClickStoryAsync(".gambit-back");
                await RequireGambitAsync("Boolean(document.querySelector('[data-gambit-story-entry]'))", "Gambit menu missing after story return.");
                Console.WriteLine("PASS: story menu, skip, choice bounds, resume and native first duel.");
                await ClickStoryAsync(".gambit-back");
                await RequireGambitAsync("!document.querySelector('.gambit-fullscreen')", "Gambit did not return to the lobby.");
                Console.WriteLine("PASS: Gambit native arrow geometry and mastery portrait bounds.");
                }
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('.lobby-nav [data-nav-icon=relax]')?.closest('button')?.click()");
                await Task.Delay(250);
                form.SetDeveloperProfileForAcceptance(false);
                await RequireGambitAsync("!document.querySelector('[data-lobby-id=midnight-valley]')", "Normal profile exposed Willowbrook Valley.");
                if (form.DeveloperToolsForAcceptance)
                    throw new InvalidOperationException("Normal profile exposed F8 tools.");
                await form.BrowserCore.ExecuteScriptAsync("""
                    window.__valleyAccessProbe={requestId:crypto.randomUUID(),replied:false};
                    window.chrome.webview.addEventListener('message',e=>{
                      if(e.data?.type==='lobby.valley.profiles'&&e.data.data?.requestId===window.__valleyAccessProbe.requestId)
                        window.__valleyAccessProbe.replied=true;
                    });
                    window.chrome.webview.postMessage({type:'lobby.valley.ready',version:1,operation:'list',requestId:window.__valleyAccessProbe.requestId});
                    """);
                await Task.Delay(350);
                if (await form.BrowserCore.ExecuteScriptAsync("window.__valleyAccessProbe.replied") != "false")
                    throw new InvalidOperationException("Normal profile reached native Valley endpoints.");
                form.SetDeveloperProfileForAcceptance(true);
                await RequireGambitAsync("Boolean(document.querySelector('[data-lobby-id=midnight-valley] [class*=lobby-gold-button]'))", "Developer profile did not expose Willowbrook Valley.");
                if (!form.DeveloperToolsForAcceptance)
                    throw new InvalidOperationException("Developer profile did not expose F8.");
                // Positive control: the same valid request must now be answered by
                // the native host, proving the normal-profile rejection above.
                await form.BrowserCore.ExecuteScriptAsync("""
                    window.__valleyAccessProbe={requestId:crypto.randomUUID(),replied:false};
                    window.chrome.webview.postMessage({type:'lobby.valley.ready',version:1,operation:'list',requestId:window.__valleyAccessProbe.requestId});
                    """);
                await RequireGambitAsync("window.__valleyAccessProbe.replied===true", "Developer profile could not list native Valley saves.");
                if (testValley)
                {
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('[data-lobby-id=midnight-valley] .lobby-gold-button')?.click()");
                async Task MoveValleyAsync(string key, string condition, string failure)
                {
                    await form.BrowserCore.ExecuteScriptAsync($"window.dispatchEvent(new KeyboardEvent('keydown',{{key:'{key}',bubbles:true,cancelable:true}}))");
                    try { await RequireGambitAsync(condition, failure); }
                    finally { await form.BrowserCore.ExecuteScriptAsync($"window.dispatchEvent(new KeyboardEvent('keyup',{{key:'{key}',bubbles:true,cancelable:true}}))"); }
                }

                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-main-menu]'))", "Valley main menu missing.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-new]')?.click()");
                await RequireGambitAsync("document.querySelectorAll('[data-valley-profile]').length===5 && document.querySelector('[data-valley-profile=\"1\"]')?.disabled===false", "Valley profile unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-profile=\"1\"]')?.click()");
                await RequireGambitAsync("document.querySelectorAll('.valley-hotbar .valley-inventory-slot').length===10 && !document.querySelector('.valley-game-message')",
                    "Valley did not load the native farm and hotbar.");
                await RequireGambitAsync("!document.querySelector('.valley-header,.valley-footer,.valley-hud-info,.valley-hud-selection,.valley-map-routes [data-valley-talk],.valley-map-routes [data-valley-commerce]') && document.querySelectorAll('.valley-status-hud [role=meter]').length===2", "Valley compact HUD is not active.");
                await RequireGambitAsync("document.querySelector('.valley-living')?.dataset.valleyFront==='6:9'",
                    "Valley facing field is not initialized in front of the farmer.");
                await form.BrowserCore.ExecuteScriptAsync("""
                    (()=>{const c=document.querySelector('.valley-viewport canvas');
                    c.dispatchEvent(new WheelEvent('wheel',{deltaY:120,bubbles:true,cancelable:true}));})()
                    """);
                await RequireGambitAsync("document.querySelector('.valley-hotbar [data-valley-slot=\"2\"]')?.getAttribute('aria-pressed')==='true'",
                    "Valley wheel did not select the next slot.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('.valley-inventory-overlay'))",
                    "Valley Tab did not open the backpack.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("!document.querySelector('.valley-inventory-overlay')",
                    "Valley Tab did not close the backpack.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'2',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("document.querySelector('.valley-hotbar [data-valley-slot=\"1\"]')?.getAttribute('aria-pressed')==='true'", "Valley hoe selection unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('.valley-viewport canvas').dispatchEvent(new PointerEvent('pointerdown',{button:0,clientX:1,clientY:1,bubbles:true}))");
                await RequireGambitAsync("document.querySelector('.valley-energy [role=meter]')?.getAttribute('aria-valuenow')==='98' && document.querySelector('.valley-living')?.dataset.valleyFront==='6:9'",
                    "Valley mouse interaction did not use the facing field independently of the pointer.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("document.querySelector('.valley-living')?.dataset.valleyLastAction==='cleared' && document.querySelector('.valley-living')?.dataset.valleyFront==='6:9'",
                    "Valley E interaction did not use the same facing tile.");


                await MoveValleyAsync("w", "document.querySelector('[data-valley-position]')?.getAttribute('cx')==='6.5' && document.querySelector('[data-valley-position]')?.getAttribute('cy')==='7.5'", "Valley could not move onto the farm path.");
                await MoveValleyAsync("d", "document.querySelector('.valley-living')?.dataset.valleyFront==='7:7'", "Valley could not face Mara.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-dialogue=mara-introduction][data-valley-dialogue-node=hello]'))",
                    "Valley dialogue introduction did not load.");
                await RequireGambitAsync("(() => {const b=document.querySelector('[data-valley-dialogue-next]');if(!b||b.disabled)return false;b.click();return true;})()",
                    "Valley dialogue text cannot be revealed.");
                await RequireGambitAsync("(() => {const panel=document.querySelector('[data-valley-dialogue-node=hello]');if(!panel)return true;const b=panel.querySelector('[data-valley-dialogue-next]');if(!b||b.disabled)return false;b.click();return false;})()",
                    "Valley dialogue could not advance to the choice.");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-dialogue-node=answer]'))",
                    "Valley dialogue choices did not load.");
                await RequireGambitAsync("(() => {const b=document.querySelector('[data-valley-choice=farm]');if(b&&!b.disabled){b.click();return true;}document.querySelector('[data-valley-dialogue-next]:not(:disabled)')?.click();return false;})()",
                    "Valley choice could not be selected.");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-dialogue-node=farm-answer]'))",
                    "Valley did not follow the selected dialogue branch.");
                await RequireGambitAsync("(() => {const b=document.querySelector('[data-valley-dialogue-save]');if(!b||b.disabled)return false;b.click();return true;})()",
                    "Valley could not save during an active conversation.");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-main-menu]'))", "Valley main menu missing.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-load]')?.click()");
                await RequireGambitAsync("document.querySelector('[data-valley-profile=\"1\"]')?.disabled===false", "Valley profile unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-profile=\"1\"]')?.click()");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-dialogue=mara-introduction][data-valley-dialogue-node=farm-answer]'))",
                    "Valley did not restore the exact conversation node.");

                await RequireGambitAsync("(() => {const p=document.querySelector('[data-valley-dialogue-node=farm-answer]');if(!p)return true;const b=p.querySelector('[data-valley-dialogue-next]');if(b&&!b.disabled&&b.getAttribute('aria-disabled')!=='true')b.click();return false;})()",
                    "Valley could not advance its resumed dialogue.");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-dialogue-node=farewell]'))",
                    "Valley farewell was not reached.");
                await RequireGambitAsync("(() => {const p=document.querySelector('[data-valley-dialogue-node=farewell]');if(!p)return true;const b=p.querySelector('[data-valley-dialogue-next]');if(b&&!b.disabled&&b.getAttribute('aria-disabled')!=='true')b.click();return false;})()",
                    "Valley could not finish the introduction.");
                await RequireGambitAsync("document.querySelector('[data-valley-actor=mara]')?.dataset.valleyQuestAvailable==='true' && document.querySelectorAll('.valley-hotbar .valley-inventory-slot').length===10",
                    "Valley quest signal did not persist after unlocking.");
                await MoveValleyAsync("d", "document.querySelector('.valley-living')?.dataset.valleyFront==='7:7'", "Valley could not face the quest giver.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-quest-offer=first-harvest-request]')) && document.querySelector('[data-valley-actor=mara]')?.dataset.valleyQuestAvailable==='false'",
                    "Valley did not clear the quest signal when the offer was opened.");
                await RequireGambitAsync("(() => {const b=document.querySelector('[data-valley-dialogue-leave]');if(!b||b.disabled||b.getAttribute('aria-disabled')==='true')return false;b.click();return true;})()",
                    "Valley quest conversation could not be left.");
                await RequireGambitAsync("!document.querySelector('[data-valley-dialogue]') && document.querySelectorAll('.valley-hotbar .valley-inventory-slot').length===10",
                    "Valley controls did not restore after the quest conversation.");

                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-full-map]'))", "Valley fullscreen map unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("!document.querySelector('[data-valley-full-map]')", "Valley fullscreen map did not close.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-pause]'))", "Valley pause menu unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("!document.querySelector('[data-valley-pause]')", "Valley pause menu did not close.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("document.querySelectorAll('.valley-inventory-overlay .valley-inventory-grid .valley-inventory-slot').length===12",
                    "Valley starter backpack does not contain twelve slots.");
                await RequireGambitAsync("""
                    (()=>{const panel=document.querySelector('.valley-inventory-overlay'),icons=[...document.querySelectorAll('.valley-ui-icon')];
                    return Boolean(panel&&getComputedStyle(panel).borderImageSource.includes('wood-panel.png')&&icons.length>=2&&icons.every(i=>i.complete&&i.naturalWidth===16));})()
                    """, "Valley Pixemith skin or weather/currency icons did not load.");
                await RequireGambitAsync("""
                    (()=>{const b=document.querySelector('.valley-inventory-overlay [data-valley-slot="1"]');
                    if(!b||b.disabled||b.dataset.valleyItem!=='hoe')return false;
                    b.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',altKey:true,bubbles:true}));return true;})()
                    """, "Valley native slot rearrangement unavailable.");
                await RequireGambitAsync("""
                    document.querySelector('.valley-inventory-overlay [data-valley-slot="7"]')?.dataset.valleyItem==='hoe'
                    """, "Valley slot rearrangement was not committed.");

                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-inventory-close]')?.click()");
                await RequireGambitAsync("Number(document.querySelector('[data-valley-coins]')?.dataset.valleyCoins)===250",
                    "Valley starter wallet did not load.");
                await MoveValleyAsync("s", "document.querySelector('[data-valley-position]')?.getAttribute('cx')==='6.5' && document.querySelector('[data-valley-position]')?.getAttribute('cy')==='10.5'", "Valley could not approach the shipping bin.");
                await MoveValleyAsync("a", "document.querySelector('.valley-living')?.dataset.valleyFront==='5:10'", "Valley could not face the shipping bin.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('.valley-commerce [data-valley-trade-item=apple]'))",
                    "Shipping bin did not display sellable apples.");
                await RequireGambitAsync("(() => {const b=document.querySelector('[data-valley-trade-confirm]');if(!b||b.disabled)return false;b.click();return true;})()",
                    "Valley shipment action unavailable.");
                await RequireGambitAsync("Number(document.querySelector('[data-valley-pending-shipment]')?.dataset.valleyPendingShipment)===8",
                    "Valley did not queue the apple without paying early.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-commerce-close]')?.click()");
                await RequireGambitAsync("document.querySelector('[data-valley-area=farm]') && document.querySelectorAll('[data-valley-portal]').length===3",
                    "Valley did not receive the linked farm map.");
                await MoveValleyAsync("w", "document.querySelector('[data-valley-position]')?.getAttribute('cx')==='6.5' && document.querySelector('[data-valley-position]')?.getAttribute('cy')==='7.5'", "Valley could not approach the farmhouse.");
                await MoveValleyAsync("a", "document.querySelector('[data-valley-position]')?.getAttribute('cx')==='5.5' && document.querySelector('[data-valley-position]')?.getAttribute('cy')==='7.5'", "Valley could not walk to the farmhouse approach.");
                await MoveValleyAsync("w", "document.querySelector('.valley-living')?.dataset.valleyFront==='5:6'", "Valley could not face the farmhouse door.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-area=home]'))",
                    "Valley did not enter the farmhouse.");
                await MoveValleyAsync("w", "document.querySelector('[data-valley-position]')?.getAttribute('cx')==='6.5' && document.querySelector('[data-valley-position]')?.getAttribute('cy')==='4.5'", "Valley could not walk toward the bed.");
                await MoveValleyAsync("a", "document.querySelector('[data-valley-position]')?.getAttribute('cx')==='3.5' && document.querySelector('[data-valley-position]')?.getAttribute('cy')==='4.5'", "Valley could not reach the bed.");
                await MoveValleyAsync("w", "document.querySelector('.valley-living')?.dataset.valleyFrontKind==='bed'", "Valley bed interaction unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-sleep]'))", "Valley sleep confirmation unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-sleep-confirm]')?.click()");
                await RequireGambitAsync("Number(document.querySelector('[data-valley-day]')?.dataset.valleyDay)>=2 && !document.querySelector('[data-valley-sleep]')", "Valley sleeping did not advance to morning.");
                await MoveValleyAsync("s", "document.querySelector('[data-valley-position]')?.getAttribute('cx')==='3.5' && document.querySelector('[data-valley-position]')?.getAttribute('cy')==='9.5'", "Valley could not walk away from bed.");
                await MoveValleyAsync("d", "document.querySelector('[data-valley-position]')?.getAttribute('cx')==='6.5' && document.querySelector('[data-valley-position]')?.getAttribute('cy')==='9.5'", "Valley could not approach the exit.");
                await MoveValleyAsync("s", "document.querySelector('.valley-living')?.dataset.valleyFront==='6:11'", "Valley could not face farmhouse exit.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-area=farm]'))",
                    "Valley did not return from the farmhouse.");

                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'g',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-edit-original]'))",
                    "Valley docked editor did not open.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-edit-original]')?.click()");
                await RequireGambitAsync("""
                    (()=>{const c=document.querySelector('.valley-pixel-stage canvas'),v=document.querySelector('.valley-lab-pixels');
                    return Boolean(c&&v&&c.width===32&&c.getBoundingClientRect().width>=384&&v.clientHeight>=300&&getComputedStyle(c).imageRendering==='pixelated')})()
                    """, "Valley pixel canvas is too small or blurred.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-zoom-in]')?.click()");
                await RequireGambitAsync("document.querySelector('.valley-pixel-stage canvas')?.getBoundingClientRect().width>=448",
                    "Valley pixel zoom did not enlarge the editable canvas.");
                await RequireGambitAsync("""
                    (()=>{const b=document.querySelector('[data-valley-asset=tree]'),c=b?.querySelector('canvas');
                    if(!b||!c)return false;const r=b.getBoundingClientRect(),t=c.getBoundingClientRect();
                    return b.getAttribute('aria-pressed')==='true'&&c.width===32&&t.width>0&&t.height>0&&t.left>=r.left&&t.right<=r.right&&t.top>=r.top&&t.bottom<=r.bottom&&getComputedStyle(c).imageRendering==='pixelated'})()
                    """, "Valley library thumbnail is missing, blurry or outside its button.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-frame-duplicate]')?.click()");
                await RequireGambitAsync("document.querySelectorAll('[data-valley-frame]').length===2 && document.querySelector('[data-valley-frame=\"1\"]')?.getAttribute('aria-pressed')==='true'",
                    "Valley animation timeline did not select the duplicated frame.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-undo]')?.click()");
                await RequireGambitAsync("document.querySelectorAll('[data-valley-frame]').length===1 && document.querySelector('[data-valley-redo]')?.disabled===false",
                    "Valley workspace undo did not restore the previous animation.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-redo]')?.click()");
                await RequireGambitAsync("document.querySelectorAll('[data-valley-frame]').length===2 && document.querySelector('.valley-onion-skin')?.width===32",
                    "Valley workspace redo or previous-frame overlay is unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-undo]')?.click()");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-collision-mode]')?.click()");
                await RequireGambitAsync("Boolean(document.querySelector('.valley-collision-rect'))",
                    "Valley did not show the inherited tree collision.");
                await form.BrowserCore.ExecuteScriptAsync("""
                    (()=>{const el=document.querySelector('.valley-lab-pixels'),r=el.getBoundingClientRect();
                    el.dispatchEvent(new WheelEvent('wheel',{ctrlKey:true,deltaY:-120,clientX:r.left+20,clientY:r.top+20,bubbles:true,cancelable:true}));})()
                    """);
                await RequireGambitAsync("document.querySelector('[data-valley-pixel-zoom]')?.dataset.valleyPixelZoom==='16'",
                    "Valley Ctrl-wheel pixel zoom did not increase.");
                await form.BrowserCore.ExecuteScriptAsync("""
                    (()=>{const c=document.querySelector('.valley-viewport canvas'),r=c.getBoundingClientRect(),data=new DataTransfer();
                    data.setData('application/x-midnight-valley-asset','prop-town-flowers');
                    const root=document.querySelector('.valley-living');root.dataset.smokePreviousPlacements=root.dataset.valleyPlacements;
                    const [ox,oy]=c.dataset.valleyOrigin.split(':').map(Number);root.dataset.smokeDropX=String(Math.floor((ox+c.width/2)/16));root.dataset.smokeDropZ=String(Math.floor((oy+c.height/2)/16));
                    c.dispatchEvent(new DragEvent('drop',{dataTransfer:data,clientX:r.left+r.width/2,clientY:r.top+r.height/2,bubbles:true,cancelable:true}));})()
                    """);
                await RequireGambitAsync("Number(document.querySelector('.valley-living')?.dataset.valleyPlacements)===Number(document.querySelector('.valley-living')?.dataset.smokePreviousPlacements)+1",
                    "Valley drop did not place a world asset.");
                await RequireGambitAsync("""
                    (()=>{const c=document.querySelector('.valley-viewport canvas'),root=document.querySelector('.valley-living');
                    return c.dataset.valleyMarkerMode==='play'&&c.dataset.valleyMarker===root.dataset.valleyFront&&root.dataset.valleyEditMode==='play'&&document.activeElement===c;})()
                    ""","Valley drop left the marker or focus stuck in editing mode.");
                await form.BrowserCore.ExecuteScriptAsync("""
                    (()=>{const c=document.querySelector('.valley-viewport canvas'),root=document.querySelector('.valley-living');
                    root.dataset.smokePriorFront=root.dataset.valleyFront;
                    c.dispatchEvent(new KeyboardEvent('keydown',{key:'a',bubbles:true,cancelable:true}));})()
                    """);
                try{
                    await RequireGambitAsync("""
                        (()=>{const c=document.querySelector('.valley-viewport canvas'),root=document.querySelector('.valley-living');
                        return root.dataset.valleyFront!==root.dataset.smokePriorFront&&c.dataset.valleyMarker===root.dataset.valleyFront&&root.dataset.valleyFrontKind==='field';})()
                        ""","Valley marker did not follow movement after drop.");
                }finally{
                    await form.BrowserCore.ExecuteScriptAsync("document.querySelector('.valley-viewport canvas').dispatchEvent(new KeyboardEvent('keyup',{key:'a',bubbles:true}))");
                }
                await form.BrowserCore.ExecuteScriptAsync("""
                    (()=>{const c=document.querySelector('.valley-viewport canvas'),root=document.querySelector('.valley-living');
                    root.dataset.smokePreviousActions=root.dataset.valleyActionCount;
                    c.dispatchEvent(new KeyboardEvent('keydown',{key:'1',bubbles:true,cancelable:true}));})()
                    """);
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('.valley-viewport canvas').dispatchEvent(new KeyboardEvent('keydown',{key:'e',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Number(document.querySelector('.valley-living')?.dataset.valleyActionCount)>Number(document.querySelector('.valley-living')?.dataset.smokePreviousActions)",
                    "Valley native interaction stayed locked after drop.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-world-delete]')?.click()");
                await RequireGambitAsync("document.querySelector('.valley-living')?.dataset.valleyEditMode==='delete'","Valley world delete mode unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("""
                    (()=>{const c=document.querySelector('.valley-viewport canvas'),r=c.getBoundingClientRect(),root=document.querySelector('.valley-living');const [ox,oy]=c.dataset.valleyOrigin.split(':').map(Number);
                    const x=(Number(root.dataset.smokeDropX)*16+8-ox)*r.width/c.width,z=(Number(root.dataset.smokeDropZ)*16+8-oy)*r.height/c.height;
                    c.dispatchEvent(new PointerEvent('pointerdown',{button:0,clientX:r.left+x,clientY:r.top+z,bubbles:true,cancelable:true}));})()
                    """);
                await RequireGambitAsync("document.querySelector('.valley-living')?.dataset.valleyPlacements===document.querySelector('.valley-living')?.dataset.smokePreviousPlacements && Boolean(document.querySelector('[data-valley-asset=prop-town-flowers]'))",
                    "Valley delete did not remove the placement while preserving its sprite.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-undo]')?.click()");
                await RequireGambitAsync("Number(document.querySelector('.valley-living')?.dataset.valleyPlacements)===Number(document.querySelector('.valley-living')?.dataset.smokePreviousPlacements)+1",
                    "Valley world deletion could not be undone.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-undo]')?.click()");
                await RequireGambitAsync("document.querySelector('.valley-living')?.dataset.valleyPlacements===document.querySelector('.valley-living')?.dataset.smokePreviousPlacements",
                    "Valley drop did not undo as one workspace action.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-cutscenes-tab]')?.click()");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-cutscene-editor]'))", "Valley cutscene editor did not open.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-new-scene]')?.click()");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-preview-scene]:not(:disabled)'))", "Valley scene creation unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-preview-scene]')?.click()");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-scene-playing] [data-valley-scene-next]'))", "Valley cutscene preview did not play.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-scene-next]')?.click()");
                await RequireGambitAsync("!document.querySelector('[data-valley-scene-playing]')", "Valley cutscene did not restore gameplay after preview.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-undo]')?.click()");

                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("!document.querySelector('.valley-panel')", "Valley developer mode did not close.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-pause]'))", "Valley pause unavailable before save.");
                await RequireGambitAsync("(() => {const b=document.querySelector('[data-valley-back]'); if(!b||b.disabled)return false;b.click();return true;})()", "Valley could not save to main menu.");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-main-menu]'))", "Valley main menu missing.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-new]')?.click()");
                await RequireGambitAsync("document.querySelector('[data-valley-profile=\"2\"]')?.disabled===false", "Valley profile unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-profile=\"2\"]')?.click()");
                await RequireGambitAsync("document.querySelector('.valley-living')?.dataset.valleyProfileActive==='2' && document.querySelector('.valley-hotbar [data-valley-slot=\"1\"]')?.dataset.valleyItem==='hoe' && Number(document.querySelector('[data-valley-day]')?.dataset.valleyDay)===1 && document.querySelector('.valley-health [role=meter]')?.getAttribute('aria-valuenow')==='100'", "Valley second profile inherited the first profile.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-pause]'))", "Valley pause unavailable before save.");
                await RequireGambitAsync("(() => {const b=document.querySelector('[data-valley-back]'); if(!b||b.disabled)return false;b.click();return true;})()", "Valley could not save to main menu.");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-main-menu]'))", "Valley main menu missing.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-load]')?.click()");
                await RequireGambitAsync("document.querySelector('[data-valley-profile=\"1\"]')?.disabled===false", "Valley profile unavailable.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-profile=\"1\"]')?.click()");
                await RequireGambitAsync("document.querySelector('.valley-living')?.dataset.valleyProfileActive==='1' && Number(document.querySelector('[data-valley-day]')?.dataset.valleyDay)>=2 && document.querySelector('.valley-hotbar [data-valley-slot=\"7\"]')?.dataset.valleyItem==='hoe'", "Valley did not retain the first profile independently.");
                await form.BrowserCore.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-pause]'))", "Valley pause unavailable before save.");
                await RequireGambitAsync("(() => {const b=document.querySelector('[data-valley-back]'); if(!b||b.disabled)return false;b.click();return true;})()", "Valley could not save to main menu.");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-main-menu]'))", "Valley could not return to main menu.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-lobby]')?.click()");
                await RequireGambitAsync("!document.querySelector('.valley-screen')", "Valley could not return to casino lobby.");
                await form.BrowserCore.ExecuteScriptAsync(
                    "document.querySelector('.lobby-nav [data-nav-icon=relax]')?.closest('button')?.click()");
                await Task.Delay(250);
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-lobby-id=midnight-valley] .lobby-gold-button')?.click()");
                await RequireGambitAsync("Boolean(document.querySelector('[data-valley-main-menu]')) && !document.querySelector('.valley-access-modal')",
                    "Developer profile could not reopen Valley directly without a second password prompt.");
                await form.BrowserCore.ExecuteScriptAsync("document.querySelector('[data-valley-lobby]')?.click()");
                await RequireGambitAsync("!document.querySelector('.valley-screen')", "Valley could not return to casino lobby after direct reentry.");
                }
                form.SetDeveloperProfileForAcceptance(false);
                await RequireGambitAsync("!document.querySelector('[data-lobby-id=midnight-valley]') && !document.querySelector('.valley-screen')",
                    "Valley remained visible after developer access was disabled.");
                if (form.DeveloperToolsForAcceptance)
                    throw new InvalidOperationException("F8 remained enabled after developer access was disabled.");
                await form.BrowserCore.ExecuteScriptAsync("""
                    window.__valleyAccessProbe={requestId:crypto.randomUUID(),replied:false};
                    window.chrome.webview.postMessage({type:'lobby.valley.ready',version:1,operation:'list',requestId:window.__valleyAccessProbe.requestId});
                    """);
                await Task.Delay(350);
                if (await form.BrowserCore.ExecuteScriptAsync("window.__valleyAccessProbe.replied") != "false")
                    throw new InvalidOperationException("Disabled developer profile could still list native Valley saves.");
                Console.WriteLine("PASS: developer profile access, native endpoint authorization and F8 gating.");
                if (testValley)
                    Console.WriteLine("PASS: Valley native farm, persistence, inventory, docked asset editor and integer pixel zoom.");
                Console.WriteLine("PASS: WPF-free native React casino lobby.");
                result = 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("FAIL native WinForms/WebView2 smoke: " + ex);
            }
            finally
            {
                form.Close();
            }
        };

        Application.Run(form);
        if (!originalHistory.SequenceEqual(
                File.ReadAllBytes(Path.Combine(legacy, "hand-history.json")))
            || JsonSerializer.Deserialize<AppPreferences>(
                File.ReadAllText(Path.Combine(legacy, "player-state.json")))?.Bankroll != 1975.25m)
            throw new InvalidOperationException("Candidate gameplay altered the legacy save.");
        try { Directory.Delete(root, recursive: true); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return result;
    }
}
