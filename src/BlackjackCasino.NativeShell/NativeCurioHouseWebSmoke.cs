using Microsoft.Web.WebView2.Core;

namespace BlackjackCasino.NativeShell;

internal static class NativeCurioHouseWebSmoke
{
    internal static async Task RunAsync(CoreWebView2 browser)
    {
        await Act("document.querySelector('.lobby-nav [data-nav-icon=adventure]')?.closest('button')?.click()");
        await Until("""
            (()=>{const tile=document.querySelector('[data-lobby-id=curio-house]:not([hidden])');
            const art=tile?.querySelector('img.keyart-plate');
            return !!tile?.querySelector('.lobby-gold-button') && art?.complete && art.naturalWidth>0;})()
            """, "Curio House tile and packaged artwork");
        await Click("[data-lobby-id=curio-house] .lobby-gold-button");
        await Until("Boolean(document.querySelector('[data-curio-new]:not(:disabled)') && document.querySelector('.curio-canvas canvas')?.width>1)",
            "profile menu and Pixi canvas");
        await Click("[data-curio-new]");
        await Until("Boolean(document.querySelector('[data-curio-begin]') && document.querySelector('.curio-letter .curio-paper')?.naturalWidth>0)",
            "inherited letter and packaged artwork");
        await Click("[data-curio-begin]");
        await Until("Boolean(document.querySelector('[data-curio-hit=door]') && document.querySelector('[data-curio-calendar-day=\"1\"]'))", "shop door and wall calendar");
        await Click("[data-curio-hit=door]");
        await Until("Boolean(document.querySelector('[data-curio-offer]'))", "first offer on the counter");
        await Click("[data-curio-offer]");
        await Until("Boolean(document.querySelector('[data-curio-buy]'))", "price tag and purchase decision");
        await Click("[data-curio-buy]");
        await Until("Boolean(document.querySelector('[data-curio-hit=piece-10]'))", "stock on the bench");
        await Act("window.dispatchEvent(new KeyboardEvent('keydown',{key:'a',bubbles:true,cancelable:true}))");
        await Until("document.querySelector('.curio-house')?.dataset.curioView==='bench'", "bench camera");
        await Until("getComputedStyle(document.querySelector('[data-curio-hit=piece-10]')).visibility==='visible'", "bench interaction");
        await Click("[data-curio-hit=piece-10]");
        await Until("Boolean(document.querySelector('.curio-workshop h2'))", "dedicated restoration view");
        await Click("[data-curio-appraise]");
        await Until("Boolean(document.querySelector('[data-curio-treatment=brush]:not(:disabled)'))", "authoritative treatment quote");
        await Act("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
        await Until("!document.querySelector('.curio-workshop') && document.querySelector('.curio-house')?.dataset.curioView==='bench'", "magnifier closes at the bench");
        await Act("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
        await Until("Boolean(document.querySelector('[data-curio-save-menu]'))", "pause");
        await Click("[data-curio-save-menu]");
        await Until("Boolean(document.querySelector('[data-curio-continue]:not(:disabled)'))", "saved menu");
        await Click("[data-curio-continue]");
        await Until("Boolean(document.querySelector('[data-curio-hit=piece-10]'))", "continued stock");
        await Act("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
        await Until("Boolean(document.querySelector('[data-curio-save-menu]'))", "continued pause");
        await Click("[data-curio-save-menu]");
        await Until("Boolean(document.querySelector('[data-curio-lobby]'))", "return button");
        await Click("[data-curio-lobby]");
        await Until("!document.querySelector('.curio-house')", "return to lobby");
        Console.WriteLine("PASS: packaged Curio House tile, inherited letter, bench inspection, trade, profile save and Continue.");

        async Task Act(string script) => await browser.ExecuteScriptAsync(script);
        async Task Click(string selector) => await Act($"document.querySelector('{selector}')?.click()");
        async Task Until(string expression, string step)
        {
            for (int attempt = 0; attempt < 120; attempt++)
            {
                if (await browser.ExecuteScriptAsync(expression) == "true") return;
                await Task.Delay(100);
            }
            throw new InvalidOperationException("Curio House WebView2 smoke did not reach " + step + ".");
        }
    }
}
