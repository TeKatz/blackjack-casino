using Microsoft.Web.WebView2.Core;

namespace BlackjackCasino.NativeShell;

/// <summary>Exercises the real React dice presentation against synthetic native saves.</summary>
internal static class DicePresentationSmoke
{
    internal static async Task VerifyAsync(CoreWebView2 core)
    {
        async Task RequireAsync(string script, string failure)
        {
            if (await core.ExecuteScriptAsync(script) != "true")
                throw new InvalidOperationException("Midnight Dice: " + failure);
        }

        async Task WaitAsync(string script, string failure)
        {
            for (int attempt = 0; attempt < 100; attempt++)
            {
                if (await core.ExecuteScriptAsync(script) == "true") return;
                await Task.Delay(50);
            }
            throw new InvalidOperationException("Midnight Dice: " + failure);
        }

        await WaitAsync("""
            Boolean(document.querySelector('[data-testid=dice-roll]:enabled')
              && document.querySelector('[data-testid=modern-dice-app]')?.dataset.mode==='casual')
            """, "initial casual roll not available.");
        await RequireAsync("""
            (()=> {
              const root=document.querySelector('[data-testid=modern-dice-app]');
              const dice=[...root.querySelectorAll('.md-die')];
              const score=root.querySelector('[data-testid=dice-category-Chance]');
              if(dice.length!==5 || !score || !score.disabled ||
                 !score.classList.contains('unavailable')) return false;
              const s=window.__diceSmoke={root,dice,stages:dice.map(d=>d.querySelector('.md-die-stage')),
                 motion:root.dataset.motion==='true',rolls:[],revision:Number(root.dataset.revision)};
              s.observer=new MutationObserver(()=>{
                if(root.dataset.rolling!=='true') return;
                const layers=[...root.querySelectorAll('[data-testid=dice-rolling-3d]')];
                if(s.rolls.at(-1)?.revision===root.dataset.revision)return;
                s.rolls.push({revision:root.dataset.revision,count:layers.length,
                  duration:layers[0]?getComputedStyle(layers[0].querySelector('.md-die-rotor')).animationDuration:'',
                  exclusive:layers.every(layer=>getComputedStyle(layer).visibility==='visible'
                    && getComputedStyle(layer.parentElement.querySelector('.md-die-flat-face')).visibility==='hidden'),
                  heldFlat:getComputedStyle(s.stages[0].querySelector('.md-die-flat-face')).visibility==='visible'});
              });
              s.observer.observe(root,{attributes:true,attributeFilter:['data-rolling','data-revision']});
              root.querySelector('[data-testid=dice-roll]').click();
              return true;
            })()
            """, "could not install first-roll presentation probe.");
        await WaitAsync("""
            (()=>{const s=window.__diceSmoke;return Number(s.root.dataset.revision)>s.revision
              && s.root.dataset.rolling==='false' && s.dice.every(d=>/^[1-6]$/.test(d.dataset.face))
              && !s.dice[0].disabled;})()
            """, "first roll did not settle to five native faces.");
        await RequireAsync("""
            (()=>{const s=window.__diceSmoke;return (!s.motion || (s.rolls.length===1
              && s.rolls[0].count===5 && s.rolls[0].exclusive && s.rolls[0].duration==='0.62s'))
              && s.stages.every((stage,i)=>stage===s.dice[i].querySelector('.md-die-stage')
                && getComputedStyle(stage.querySelector('.md-die-flat-face')).visibility==='visible'
                && getComputedStyle(stage.querySelector('.md-die-roll-3d')).visibility==='hidden')
              && s.root.querySelector('[data-testid=dice-category-Chance]').classList.contains('positive');})()
            """, "first roll had wrong duration, duplicate surfaces, or unavailable positive score.");
        await RequireAsync("""
            (()=>{const s=window.__diceSmoke;s.heldFace=s.dice[0].dataset.face;
              s.heldWidth=s.stages[0].getBoundingClientRect().width;
              s.dice[0].click();return true;})()
            """, "could not select a die.");
        await WaitAsync("""
            window.__diceSmoke.dice[0].getAttribute('aria-pressed')==='true'
            """, "hold did not reach the native snapshot.");
        // Let the cosmetic outline transition finish; no animation clock is
        // used as a substitute for the committed hold state above.
        await Task.Delay(180);
        await RequireAsync("""
            (()=>{const s=window.__diceSmoke,stage=s.stages[0],ring=getComputedStyle(stage,'::after');
              return s.dice[0].dataset.face===s.heldFace && s.dice[0].querySelector('.md-die-stage')===stage
                && Math.abs(stage.getBoundingClientRect().width-s.heldWidth)<1
                && Math.abs(stage.getBoundingClientRect().height-stage.getBoundingClientRect().width)<1
                && ring.borderTopWidth==='2px' && ring.borderTopColor!=='rgba(0, 0, 0, 0)';})()
            """, "held die outline is not anchored to the unchanged square stage.");
        await RequireAsync("""
            (()=>{const s=window.__diceSmoke;s.revision=Number(s.root.dataset.revision);
              s.root.querySelector('[data-testid=dice-roll]').click();return true;})()
            """, "could not request a second roll.");
        await WaitAsync("""
            (()=>{const s=window.__diceSmoke;return Number(s.root.dataset.revision)>s.revision
              && s.root.dataset.rolling==='false' && !s.dice[0].disabled;})()
            """, "second roll did not settle.");
        await RequireAsync("""
            (()=>{const s=window.__diceSmoke;return s.dice[0].dataset.face===s.heldFace
              && s.dice[0].getAttribute('aria-pressed')==='true'
              && (!s.motion || (s.rolls.length===2 && s.rolls[1].count===4
                && s.rolls[1].exclusive && s.rolls[1].heldFlat));})()
            """, "reroll animated or changed the held die.");
        await RequireAsync("""
            (()=>{const s=window.__diceSmoke,row=s.root.querySelector('[data-testid=dice-category-Chance]');
              if(!row || row.disabled || !row.classList.contains('positive') || Number(row.dataset.preview)<=0)return false;
              s.row=row;s.rowHeight=row.getBoundingClientRect().height;s.rowWidth=row.getBoundingClientRect().width;
              s.score=row.dataset.preview;row.click();return true;})()
            """, "positive score box cannot be selected.");
        await WaitAsync("""
            window.__diceSmoke.row.getAttribute('aria-pressed')==='true'
            """, "score selection did not update.");
        await RequireAsync("""
            (()=>{const s=window.__diceSmoke,r=s.row.getBoundingClientRect();
              return Math.abs(r.height-s.rowHeight)<1 && Math.abs(r.width-s.rowWidth)<1
                && s.root.querySelector('[data-testid=dice-commit]:enabled')!==null;})()
            """, "score selection shifted the sheet or disabled a valid entry.");
        await RequireAsync("""
            (()=>{window.__diceSmoke.root.querySelector('[data-testid=dice-commit]').click();return true;})()
            """, "could not commit the score.");
        await WaitAsync("""
            (()=>{const s=window.__diceSmoke;return s.row.dataset.filled==='true'
              && s.row.classList.contains('filled') && s.row.disabled
              && s.row.querySelector('strong').textContent===s.score;})()
            """, "native score did not book the selected preview exactly once.");
        await RequireAsync("""
            (()=>{window.__diceSmoke.observer.disconnect();delete window.__diceSmoke;return true;})()
            """, "could not clean up the presentation probe.");
        Console.WriteLine("PASS: Midnight Dice timed roll, exclusive surfaces, held dice and stable score selection.");
    }
}
