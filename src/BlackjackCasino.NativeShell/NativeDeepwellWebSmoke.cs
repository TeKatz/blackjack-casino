using Microsoft.Web.WebView2.Core;

namespace BlackjackCasino.NativeShell;

internal static class NativeDeepwellWebSmoke
{
    internal static async Task RunAsync(CoreWebView2 browser)
    {
        await browser.ExecuteScriptAsync("document.querySelector('.lobby-nav [data-nav-icon=relax]')?.closest('button')?.click()");
        await UntilAsync("""
            (()=>{const tile=document.querySelector('[data-lobby-id=deepwell]:not([hidden])');
            const art=tile?.querySelector('img.keyart-plate');
            return !!tile?.querySelector('.lobby-gold-button') && art?.complete && art.naturalWidth>0;})()
            """, "Deepwell tile or offline artwork did not load in Relaxed.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-lobby-id=deepwell] .lobby-gold-button')?.click()");
        await UntilAsync("Boolean(document.querySelector('[data-deepwell-new]:not(:disabled)') && document.querySelector('[data-deepwell-continue]:disabled'))",
            "A fresh profile did not receive the Deepwell menu.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-deepwell-new]').click()");
        await UntilAsync("Boolean(document.querySelector('[data-slot-new=\"1\"]'))", "Deepwell did not show the five save slots.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-slot-new=\"1\"]').click()");
        await UntilAsync("Boolean(document.querySelector('[data-slot-confirm=new]'))", "Deepwell did not offer a new slot name.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-slot-confirm=new]').click()");
        await UntilAsync("Boolean(document.querySelector('[data-deepwell-intro-skip]'))", "Deepwell did not start the expedition intro.");
        await UntilAsync("Boolean(document.querySelector('.deepwell canvas')?.width>1)", "Deepwell did not start a mine.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-deepwell-intro-skip]')?.click()");
        await UntilAsync("!document.querySelector('[data-deepwell-intro-skip]')", "Deepwell intro could not be skipped.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-deepwell-pause]').click()");
        await UntilAsync("Boolean(document.querySelector('[data-deepwell-save-lobby]'))", "Deepwell did not open the pause menu.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-deepwell-save-lobby]').click()");
        await UntilAsync("!document.querySelector('.deepwell')", "Deepwell did not save and return to the lobby.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-lobby-id=deepwell] .lobby-gold-button').click()");
        await UntilAsync("Boolean(document.querySelector('[data-deepwell-continue]:not(:disabled)'))", "Deepwell did not find the profile save.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-deepwell-continue]').click()");
        await UntilAsync("Boolean(document.querySelector('[data-slot-continue=\"1\"]'))", "Deepwell did not list the saved expedition.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-slot-continue=\"1\"]').click()");
        await UntilAsync("Boolean(document.querySelector('.deepwell canvas')?.width>1) && !document.querySelector('[data-deepwell-intro-skip]')",
            "Deepwell did not resume the slot without an intro.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-deepwell-pause]').click()");
        await UntilAsync("Boolean(document.querySelector('[data-deepwell-save-lobby]'))", "Deepwell did not open pause after Continue.");
        await browser.ExecuteScriptAsync("document.querySelector('[data-deepwell-save-lobby]').click()");
        await UntilAsync("!document.querySelector('.deepwell')", "Deepwell did not close its menu.");
        await browser.ExecuteScriptAsync("document.querySelector('.lobby-nav [data-nav-icon=all]')?.closest('button')?.click()");
        Console.WriteLine("PASS: WebView2 Deepwell tile, New Game, profile save, Continue and Lobby.");

        async Task UntilAsync(string script, string failure)
        {
            for (int attempt = 0; attempt < 75; attempt++)
            {
                if (await browser.ExecuteScriptAsync(script) == "true") return;
                await Task.Delay(80);
            }
            throw new InvalidOperationException(failure);
        }
    }
}
