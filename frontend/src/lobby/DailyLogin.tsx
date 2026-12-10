import type {LobbySnapshot} from './lobbyBridge';
import './dailyLogin.css';

type Props={
  data:LobbySnapshot;
  onClaim:()=>void;
  onToggle:()=>void;
  expanded:boolean;
  motionEnabled:boolean;
};

/** Vector artwork stays sharp at both desktop targets, without loading textures or a canvas. */
function ClubMedallion({complete}:{complete:boolean}){
  return <svg className="daily-crest" viewBox="0 0 360 260" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="daily-gold" x1="0" x2="1" y1="0" y2="1">
        <stop stopColor="#fff0b9"/><stop offset=".32" stopColor="#d0a15b"/><stop offset=".57" stopColor="#825021"/><stop offset=".8" stopColor="#e9c47d"/><stop offset="1" stopColor="#a47438"/>
      </linearGradient>
      <radialGradient id="daily-enamel" cx=".35" cy=".2" r=".86">
        <stop stopColor="#365b45"/><stop offset=".65" stopColor="#142e25"/><stop offset="1" stopColor="#091914"/>
      </radialGradient>
      <linearGradient id="daily-pedestal" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#8d7041"/><stop offset=".4" stopColor="#34382a"/><stop offset="1" stopColor="#101c16"/></linearGradient>
    </defs>
    <ellipse cx="180" cy="228" rx="130" ry="19" fill="#050e0bb0"/>
    <path d="M75 202 Q180 174 285 202 L298 225 Q180 254 62 225Z" fill="url(#daily-pedestal)" stroke="#977542" strokeWidth="1.5"/>
    <ellipse cx="180" cy="202" rx="105" ry="22" fill="#263e30" stroke="#b48b50" strokeWidth="2"/>
    <ellipse cx="180" cy="202" rx="82" ry="15" fill="#0d231a" stroke="#947344"/>
    <circle cx="180" cy="113" r="103" fill="none" stroke="#bd9b5b" strokeOpacity=".36" strokeDasharray="2 7"/>
    <circle cx="180" cy="113" r="94" fill="#101e18" stroke="#70502c" strokeWidth="6"/>
    <circle cx="180" cy="108" r="89" fill="url(#daily-gold)" stroke="#f4d493" strokeWidth="1.6"/>
    {Array.from({length:24},(_,i)=><path key={i} d="M180 20V28" stroke="#79502e" strokeWidth="3" transform={'rotate('+(i*15)+' 180 108)'}/>)}
    <circle cx="180" cy="108" r="77" fill="url(#daily-enamel)" stroke="#8a6133" strokeWidth="2"/>
    <circle cx="180" cy="108" r="69" fill="none" stroke="#deb977" strokeOpacity=".64" strokeWidth="1.3"/>
    <path d="M128 130Q180 189 232 130M128 86Q180 27 232 86" fill="none" stroke="#ae8952" strokeWidth="1.3" strokeDasharray="4 5"/>
    <path d="M180 51L189 66L180 80L171 66Z" fill="#e8c981"/>
    {complete?<path d="M150 107L172 129L211 87" fill="none" stroke="#f2d394" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>:
      <path d="M180 77C167 95 145 105 145 122C145 139 164 146 176 132C175 142 171 147 163 151H197C189 147 185 142 184 132C196 146 215 139 215 122C215 105 193 95 180 77Z" fill="url(#daily-gold)" stroke="#f7d99a" strokeWidth="1"/>}
    <path d="M110 109L116 103L122 109L116 115ZM238 109L244 103L250 109L244 115Z" fill="#d9b677"/>
    <path d="M178 169L180 164L182 169L187 171L182 173L180 178L178 173L173 171Z" fill="#f3d996"/>
    <path d="M63 63H81M72 54V72M277 151H293M285 143V159" stroke="#e9c481" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>;
}

function RewardEmblem({pack,final}:{pack:boolean;final:boolean}){
  return <span className={'daily-emblem '+(final?'daily-emblem--final':pack?'daily-emblem--pack':'')} aria-hidden="true">
    {pack?<svg viewBox="0 0 48 48" fill="none" focusable="false">
      <rect x="14" y="7" width="25" height="33" rx="3" transform="rotate(12 14 7)" fill="#b0854e" stroke="#f1d395"/>
      <rect x="9" y="8" width="25" height="33" rx="3" fill="#183c31" stroke="#e9c17d" strokeWidth="1.5"/>
      <path d="M21.5 13L28 24.5L21.5 36L15 24.5Z" fill="#d5ae6a" stroke="#ffe2a3"/>
      <path d="M13 13H16M27 36H30" stroke="#d7bb82" strokeWidth="1.5"/>
    </svg>:<svg viewBox="0 0 48 48" fill="none" focusable="false">
      <ellipse cx="24" cy="33" rx="16" ry="7" fill="#906333" stroke="#d5a95f"/>
      <path d="M8 28V33C8 42 40 42 40 33V28" fill="#8f602d" stroke="#e1ba76"/>
      <ellipse cx="24" cy="28" rx="16" ry="7" fill="#ddb86f" stroke="#ffe5ab"/>
      <path d="M11 21V26C11 35 37 35 37 26V21" fill="#a16f34" stroke="#ebc47e"/>
      <ellipse cx="24" cy="21" rx="13" ry="6" fill="#f1d28c" stroke="#fff0c0"/>
      <path d="M24 17L28 21L24 25L20 21Z" fill="#8d602b"/>
    </svg>}
  </span>;
}

/** All claim eligibility, reward amounts and cycle progress come from the native snapshot. */
export function DailyLogin({data,onClaim,onToggle,expanded,motionEnabled}:Props){
  const de=data.language==='de';
  const daily=data.dailyLogin;
  const reward=daily.rewards.find(r=>r.day===(daily.canClaim?daily.activeStep:daily.nextStep));
  const progress=Math.max(0,Math.min(7,daily.cycleCompletedSteps));
  return <section className="daily-premium" data-motion={motionEnabled?'true':'false'} data-claimable={daily.canClaim?'true':'false'} aria-label={de?'Tägliche Belohnungen':'Daily rewards'}>
    <section className="daily-premium-hero">
      <div className="daily-premium-hero-copy">
        <span className="daily-premium-kicker"><i aria-hidden="true"/> {de?'MITGLIEDER-LOUNGE · TÄGLICHER BONUS':'MEMBER LOUNGE · DAILY REWARD'}</span>
        <div className={'daily-premium-status '+(daily.canClaim?'is-ready':'is-received')}>
          <span aria-hidden="true">{daily.canClaim?'✦':'✓'}</span>{daily.canClaim?(de?'Heute abholbereit':'Available today'):(de?'Heute erhalten':'Claimed today')}
        </div>
        <h2>{daily.canClaim?(de?'Dein heutiger Bonus':'Your daily reward'):(de?'Deine nächste Belohnung':'Your next reward')}</h2>
        <strong className="daily-premium-amount">{daily.canClaim?daily.activeReward:daily.nextReward}</strong>
        <div className="daily-premium-extras">
          {reward&&<span><span aria-hidden="true">◆</span> {reward.coins} {de?'Münzen':'coins'}</span>}
          {reward?.pack&&<span><span aria-hidden="true">▤</span> {reward.pack} {de?'Paket':'pack'}</span>}
        </div>
        <div className="daily-premium-claim-row">
          <button type="button" className={'daily-premium-claim '+(daily.canClaim?'ready':'claimed')} onClick={onClaim} disabled={!daily.canClaim}>
            <span aria-hidden="true">{daily.canClaim?'✦':'✓'}</span>{daily.canClaim?(de?'BELOHNUNG ABHOLEN':'CLAIM REWARD'):(de?'HEUTE ABGEHOLT':'CLAIMED TODAY')}
          </button>
          <span className="daily-premium-day">{de?'Tag':'Day'} {daily.canClaim?daily.activeStep:daily.nextStep} / 7</span>
        </div>
      </div>
      <div className="daily-premium-hero-art" aria-hidden="true">
        <span className="daily-premium-halo"/><ClubMedallion complete={daily.claimedToday}/>
      </div>
    </section>
    <section className="daily-premium-cycle" aria-label={de?'Belohnungszyklus':'Reward cycle'}>
      <header className="daily-premium-cycle-head">
        <div><span className="daily-premium-kicker">{de?'DEIN FORTSCHRITT':'YOUR PROGRESS'}</span>
          <h2>{de?'7-Tage-Belohnungen':'7-day rewards'}</h2></div>
        <div className="daily-premium-count"><strong>{daily.totalClaims}</strong><span>{de?'Besuche belohnt':'claims earned'}</span></div>
      </header>
      <div className="daily-premium-progress" role="progressbar" aria-label={de?'Abgeschlossene Belohnungen im Zyklus':'Completed rewards in cycle'} aria-valuemin={0} aria-valuemax={7} aria-valuenow={progress}>
        {daily.rewards.map(r=><span key={r.day} className={r.day<=progress?'is-complete':daily.canClaim&&r.day===daily.activeStep?'is-current':''}/>)}
      </div>
      <div className="daily-premium-progress-copy"><span>{progress} / 7 {de?'erhalten':'collected'}</span><span>{progress===7?(de?'Zyklus abgeschlossen':'Cycle complete'):(de?'7 Belohnungen pro Zyklus':'7 rewards per cycle')}</span></div>
      <div id="daily-premium-rewards" className="daily-premium-rewards" data-expanded={expanded}>
        {daily.rewards.map(r=>{
          const completed=r.day<=progress;
          const active=daily.canClaim&&r.day===daily.activeStep;
          const claimedToday=daily.claimedToday&&r.day===daily.activeStep;
          const next=!daily.canClaim&&!completed&&r.day===daily.nextStep;
          const state=active?'ready':claimedToday?'today':completed?'claimed':next?'next':'upcoming';
          return <article key={r.day} hidden={!expanded&&r.day!==daily.activeStep&&r.day!==daily.nextStep}
            data-daily-reward-day={r.day} data-state={state} className={'daily-premium-reward'+(r.day===7?' daily-premium-reward--final':'')} aria-current={active?'step':undefined}>
            <div className="daily-premium-reward-top"><b>{de?'Tag':'Day'} {r.day}</b><span aria-hidden="true">{completed?'✓':active?'✦':r.day===7?'◆':'◇'}</span></div>
            <RewardEmblem pack={Boolean(r.pack)} final={r.day===7}/>
            <strong className="daily-premium-reward-amount">{r.bankroll}</strong>
            <small className="daily-premium-reward-coins">◆ {r.coins} {de?'Münzen':'coins'}</small>
            <div className="daily-premium-pack">{r.pack?<span>{r.pack} {de?'Paket':'pack'}</span>:<span aria-hidden="true">—</span>}</div>
            <span className="daily-premium-reward-state">{active?(de?'ABHOLBEREIT':'READY'):claimedToday?(de?'HEUTE ERHALTEN':'CLAIMED TODAY'):completed?(de?'ERHALTEN':'CLAIMED'):next?(de?'ALS NÄCHSTES':'UP NEXT'):(de?'BEVORSTEHEND':'UPCOMING')}</span>
          </article>;
        })}
      </div>
      <footer className="daily-premium-footer">
        <p><span aria-hidden="true">◇</span> {de?'Kein Serienverlust. Deine nächste Belohnung wartet auf dich.':'No streaks, no pressure. Your next reward always waits.'}</p>
        <button type="button" className="daily-premium-toggle" aria-expanded={expanded} aria-controls="daily-premium-rewards" onClick={onToggle}>{expanded?(de?'Weniger anzeigen':'Show less'):(de?'Alle 7 Belohnungen':'All 7 rewards')} <span aria-hidden="true">{expanded?'⌃':'⌄'}</span></button>
      </footer>
    </section>
  </section>;
}
