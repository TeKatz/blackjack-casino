import {gameName} from '../gameIdentity';
/** Presentation-only lobby bridge. The native shell owns navigation and all player state. */
export type LobbyMode = {
  id: string; title: string; category: string; description: string;
  enabled: boolean; secondary: boolean;
};
export type DailyLoginSnapshot = {
  canClaim: boolean; claimedToday: boolean; totalClaims: number;
  activeStep: number; nextStep: number; cycleCompletedSteps: number;
  activeReward: string; nextReward: string;
  rewards: {day:number;bankroll:string;coins:number;pack:string|null}[];
};
export type LobbyNewsItem = {
  title:string;description:string;accent:string;
  titleDe?:string;descriptionDe?:string;category?:'feature'|'improvement'|'fix'|'performance'|'maintenance';
};
export type LobbySnapshot = {
  /** Independent WinForms preview: unsupported tabs/transactions must not show mock data. */
  nativePreview?: boolean;
  developerProfile?: boolean;
  districtProfileKey?: string;
  dailyLogin: DailyLoginSnapshot;
 titleVariant?:string;portraitVariant?:string;frameVariant?:string;bannerVariant?:string;memberCardVariant?:string;
  displayName: string; level: number; coins: string; prestige: number; title: string;
  bankroll: string; bankrollValue?:number; empireCredits: string; albumOwned: number; albumTotal: number; albumPacksReady: number;
  seasonTier: number; seasonNextTier: number; seasonExperience: number; seasonRequired: number;
  seasonFraction: number; seasonComplete: boolean; challengeName: string;
  challengeFraction: number; challengesReady: number; challengeTotal: number; challengeCompleted: number; challengeOverallFraction: number; vaultTier: string;
  vaultAmount: string; vaultCapacity: string; vaultFraction: number;
  animationsEnabled: boolean; albumSoundEnabled: boolean;
  musicEnabled: boolean; musicVolume: number; showEmpireBalance: boolean;
  news?:LobbyNewsItem[];installedVersion?:string;
  gambitResume?:boolean;
  dashboardChallenges?:{id:string;name:string;fraction:number}[];
  /** Native-only startup signal, cleared after the first ready lobby of a process. */
  showStartupNews?:boolean;newsReleaseSpecific?:boolean;
  language: 'de' | 'en'; modes: LobbyMode[];
};

const object = (x: unknown): x is Record<string, unknown> =>
  x !== null && typeof x === 'object' && !Array.isArray(x);
const string = (x: unknown): x is string => typeof x === 'string';
const numeric = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const fraction = (x: unknown) => numeric(x) && x >= 0 && x <= 1;

export function isLobbySnapshot(x: unknown): x is LobbySnapshot {
  if (!object(x) || !object(x.dailyLogin)) return false;
  if (x.nativePreview !== undefined && typeof x.nativePreview !== 'boolean') return false;
  if (x.developerProfile !== undefined && typeof x.developerProfile !== 'boolean') return false;
  if (x.districtProfileKey !== undefined && (typeof x.districtProfileKey !== 'string' || !/^\d{1,20}$/.test(x.districtProfileKey))) return false;
  if(x.bankrollValue!==undefined&&(!numeric(x.bankrollValue)||x.bankrollValue<0))return false;
  if (!['titleVariant','portraitVariant','frameVariant','bannerVariant','memberCardVariant'].every(k=>x[k]===undefined||
    typeof x[k]==='string'&&/^[a-z0-9-]{1,100}$/.test(x[k] as string)))return false;
  if(x.installedVersion!==undefined&&(!string(x.installedVersion)||x.installedVersion.length>80))return false;
  if(x.gambitResume!==undefined&&typeof x.gambitResume!=='boolean')return false;
  if(x.dashboardChallenges!==undefined&&(!Array.isArray(x.dashboardChallenges)||x.dashboardChallenges.length>3||!x.dashboardChallenges.every(c=>object(c)&&string(c.id)&&string(c.name)&&fraction(c.fraction))))return false;
  if(x.showStartupNews!==undefined&&typeof x.showStartupNews!=='boolean')return false;
  if(x.newsReleaseSpecific!==undefined&&typeof x.newsReleaseSpecific!=='boolean')return false;
  if(x.news!==undefined&&(!Array.isArray(x.news)||x.news.length>24||!x.news.every(n=>object(n)&&
    string(n.title)&&n.title.length>0&&n.title.length<=90&&
    string(n.description)&&n.description.length>0&&n.description.length<=280&&
    (n.titleDe===undefined||string(n.titleDe)&&n.titleDe.length>0&&n.titleDe.length<=90)&&
    (n.descriptionDe===undefined||string(n.descriptionDe)&&n.descriptionDe.length>0&&n.descriptionDe.length<=280)&&
    (n.category===undefined||['feature','improvement','fix','performance','maintenance'].includes(n.category as string))&&
    string(n.accent)&&/^#[0-9a-f]{6}$/i.test(n.accent))))return false;
  const daily = x.dailyLogin;
  if (typeof daily.canClaim !== 'boolean' || typeof daily.claimedToday !== 'boolean'
    || !['totalClaims','activeStep','nextStep','cycleCompletedSteps'].every(k => numeric(daily[k]) && Number(daily[k]) >= 0)
    || !string(daily.activeReward) || !string(daily.nextReward)
    || !Array.isArray(daily.rewards) || daily.rewards.length !== 7
    || !daily.rewards.every((r:unknown,i:number)=>object(r)&&r.day===i+1
      && string(r.bankroll)&&numeric(r.coins)&&r.coins>=0
      && (r.pack===null||string(r.pack)))) return false;
  if (!['displayName','coins','title','bankroll','empireCredits','challengeName',
    'vaultTier','vaultAmount','vaultCapacity'].every(k => string(x[k]))) return false;
  if (!['level','prestige','albumOwned','albumTotal','seasonTier','seasonNextTier',
    'seasonExperience','seasonRequired','challengesReady','albumPacksReady','challengeTotal','challengeCompleted'].every(k => numeric(x[k]) && Number(x[k]) >= 0)) return false;
  if (!['seasonFraction','challengeFraction','challengeOverallFraction','vaultFraction'].every(k => fraction(x[k]))) return false;
  if (Number(x.challengeCompleted) > Number(x.challengeTotal)) return false;
  if (typeof x.seasonComplete !== 'boolean' || typeof x.albumSoundEnabled !== 'boolean'
    || typeof x.animationsEnabled !== 'boolean'
    || typeof x.musicEnabled !== 'boolean' || typeof x.showEmpireBalance !== 'boolean'
    || !numeric(x.musicVolume) || x.musicVolume < 0 || x.musicVolume > 0.32
    || (x.language !== 'de' && x.language !== 'en')
    || !Array.isArray(x.modes) || x.modes.length > 40) return false;
  return x.modes.every(m => object(m) && string(m.id) && /^[a-z0-9-]{1,48}$/.test(m.id)
    && string(m.title) && string(m.category) && string(m.description)
    && typeof m.enabled === 'boolean' && typeof m.secondary === 'boolean');
}

export const fallbackLobby: LobbySnapshot = {
  dailyLogin: {
    canClaim:true,claimedToday:false,totalClaims:0,activeStep:1,nextStep:1,
    cycleCompletedSteps:0,activeReward:'$1,000.00',nextReward:'$1,000.00',
    rewards:[
      {day:1,bankroll:'$1,000.00',coins:40,pack:'Common'},
      {day:2,bankroll:'$1,500.00',coins:40,pack:null},
      {day:3,bankroll:'$2,000.00',coins:40,pack:null},
      {day:4,bankroll:'$2,500.00',coins:40,pack:'Rare'},
      {day:5,bankroll:'$3,000.00',coins:40,pack:null},
      {day:6,bankroll:'$3,500.00',coins:40,pack:null},
      {day:7,bankroll:'$4,000.00',coins:80,pack:'Epic'},
    ],
  },
  displayName: 'Guest', level: 1, coins: '0', prestige: 0, title: 'Midnight Dealer',
  bankroll: '$1,000.00', bankrollValue:1000, empireCredits: '0 cr', albumOwned: 0, albumTotal: 136, albumPacksReady: 0,
  seasonTier: 0, seasonNextTier: 1, seasonExperience: 0, seasonRequired: 2000,
  seasonFraction: 0, seasonComplete: false, challengeName: 'Unbroken',
  challengeFraction: 0, challengesReady: 0, challengeTotal: 3, challengeCompleted: 1, challengeOverallFraction: 1/3, vaultTier: 'BRONZE',
  vaultAmount: '$0.00', vaultCapacity: '$100,000.00', vaultFraction: 0,
  animationsEnabled: true, albumSoundEnabled:true,
  musicEnabled:true, musicVolume:0.10, showEmpireBalance:true,
  showStartupNews:false,newsReleaseSpecific:false,installedVersion:'Preview',
  news:[
    {title:'Scratchcards in four editions',titleDe:'Vier Rubbellos-Editionen',
      description:'Play Lucky Sevens, Gold Rush, Platinum Vault and Diamond Royale.',
      descriptionDe:'Entdecke Lucky Sevens, Gold Rush, Platinum Vault und Diamond Royale.',
      category:'feature',accent:'#e7c486'},
    {title:gameName('midnight-manor'),titleDe:gameName('midnight-manor','de'),
      description:'Explore the 3D haunted manor during the bonus game.',
      descriptionDe:'Erkunde das 3D-Spukhaus im Bonusspiel.',
      category:'improvement',accent:'#b5a1d9'},
  ],
  language: 'en', modes: [
    {id:'roulette',title:gameName('roulette'),category:'Table games',description:'European single-zero roulette. High-limit table.',enabled:true,secondary:false},
    {id:'blackjack',title:gameName('blackjack'),category:'Table games',description:'A quiet seat, a fresh shoe and your next decision.',enabled:true,secondary:false},
    {id:'kniffel',title:gameName('kniffel'),category:'Table games',description:'Five dice and your score sheet. Play solo or with AI opponents.',enabled:true,secondary:false},
    {id:'chill-lounge',title:'Chill Lounge',category:'Relaxed games',description:'Offline games at your own pace: Sudoku and Solitaire.',enabled:true,secondary:false},
    {id:'casino-empire',title:gameName('casino-empire'),category:'Incremental clicker',description:'Stack chips, build your casino and unlock lasting progress.',enabled:true,secondary:true},
    {id:'midnight-reels',title:gameName('midnight-reels'),category:'Classic slots',description:'Three reels, a centre payline and old-school charm.',enabled:true,secondary:false},
    {id:'frankenstein',title:gameName('frankenstein'),category:'Video slots',description:'Charge the coils and awaken the creature.',enabled:true,secondary:false},
    {id:'indian-ruby',title:gameName('indian-ruby'),category:'Video slots',description:'Five reels, elephants, rubies and the Elephant Bonus.',enabled:true,secondary:false},
    {id:'neon-vault',title:gameName('neon-vault'),category:'Video slots',description:'Five reels, 1,024 ways and Vault Break Free Spins.',enabled:true,secondary:false},
    {id:'nine-lives',title:gameName('nine-lives'),category:'Video slots',description:'Five lines, Pounce Wilds and nine bonus spins.',enabled:true,secondary:false},
    {id:'midnight-manor',title:gameName('midnight-manor'),category:'Video slots',description:'Five haunted reels, Free Spins and rooms that remember.',enabled:true,secondary:false},
    {id:'midnight-merge',title:gameName('midnight-merge'),category:'Casino restoration',description:'Bring the Midnight Club back room by room.',enabled:true,secondary:false},
  ],
};

type HostMessage = { type: string; data: unknown };
export const embeddedLobby = typeof window !== 'undefined' && Boolean(window.chrome?.webview);
export function onLobbySnapshot(onSnapshot: (snapshot: LobbySnapshot) => void): () => void {
  const host = window.chrome?.webview;
  if (!host) return () => {};
  const handler = (event: MessageEvent) => {
    const data: unknown = event.data;
    if (!object(data) || data.type !== 'lobby.snapshot' || !isLobbySnapshot(data.data)) return;
    onSnapshot(data.data);
  };
  host.addEventListener('message', handler);
  return () => host.removeEventListener('message', handler);
}
/** Compact, read-only credit updates; no full lobby snapshot on every income tick. */
export function isLobbyEmpireCreditsMessage(x: unknown): x is
  {type:'lobby.empire-credits';data:{credits:string}} {
  return object(x) && x.type === 'lobby.empire-credits' && object(x.data)
    && string(x.data.credits)
    && (x.data.credits === '—' || /^\d{1,3}(?:,\d{3})* cr$/.test(x.data.credits));
}

export function onLobbyEmpireCredits(onCredits: (credits:string)=>void):()=>void {
  const host=window.chrome?.webview;
  if(!host)return ()=>{};
  const handler=(event:MessageEvent)=>{
    if(isLobbyEmpireCreditsMessage(event.data))onCredits(event.data.data.credits);
  };
  host.addEventListener('message',handler);
  return ()=>host.removeEventListener('message',handler);
}

export function lobbyCommand(type: string, id?: string, gameId?: string): void {
  const allowed = ['lobby.ready','lobby.ui-ready','lobby.open','lobby.open-secondary',
    'lobby.progression','lobby.profile','lobby.profile.native','lobby.profile.equip','lobby.profile.prestige','lobby.profile.export','lobby.profile.folder','lobby.vault','lobby.daily.claim','lobby.language.set','lobby.exit','lobby.exit.cancel','lobby.refresh',
    'lobby.shop.open','lobby.shop.close','lobby.shop.action','lobby.shop.pack',
    'lobby.scratchcards.open','lobby.scratchcards.close','lobby.scratchcards.buy','lobby.scratchcards.collect',
    'lobby.records.open','lobby.records.close','lobby.records.claim','lobby.records.claim-all','lobby.records.season.activate',
    'lobby.records.vault.open','lobby.album.open','lobby.album.complete','lobby.album.claim',
    'lobby.updates.open','lobby.updates.close','lobby.updates.channel.set',
    'lobby.updates.check','lobby.updates.install',
    'lobby.settings.music','lobby.settings.volume','lobby.settings.empire','lobby.settings.fullscreen','lobby.profiles.manage'];
  if (!allowed.includes(type)) return;
  window.chrome?.webview?.postMessage(id === undefined ? { type } :
    gameId!==undefined&&type==='lobby.scratchcards.buy' ? {type,id,gameId} : {type,id});
}

/** A profile name is user text, never a command id. The native host validates and saves it. */
export function renamePlayer(value:string):void {
  if(value.length>256)return;
  window.chrome?.webview?.postMessage({type:'lobby.profile.rename',value});
}
