import {isNonnegativeSafeInteger as integer, isRecord} from '../bridge/guards';

export const CURIO_ID = 'curio-house';
export const curioLobbyMode = (language: string) => ({
  id: CURIO_ID, title: 'Curio House', category: language === 'de' ? 'Abenteuer' : 'Adventure',
  enabled: true, secondary: false,
  description: language === 'de'
    ? 'Begutachte Raritäten und folge den Spuren des alten Ladenbesitzers.'
    : 'Appraise rare goods and follow the trail left by the former shopkeeper.',
});

export const art = (file: string) => '/curio-house/art/' + file;
export const refinement = (file: string) => 'Refinement/' + file;
export const restoration = (file:string) => 'Restoration/' + file;
export const diegetic = (file:string) => 'Diegetic/' + file;
export const pieceFiles = ['seal_matrix','garnet_ring','compass','reliquary','manuscript','goblet',
  'goldsmith_loupe','astronomical_clock','watchmaker_pliers','alchemical_polishing_plate','collectors_travel_case',
  'ebony_casket','double_wall_goblet','star_medallion','sealed_travel_journal','antique_hand_mirror'] as const;
export const discoveryActions=['force-casket','unlock-casket','open-goblet','align','open-journal','reveal-mirror'] as const;
export type DiscoveryAction=typeof discoveryActions[number];
export type Discovery={action:DiscoveryAction; minutes:number; condition:number; maximum:number; coins:number; block:string|null};
export const isEquipment=(kind:number)=>kind>=6 && kind<=10;
export type WorkAction = 'brush'|'cloth';
export type Block = 'closed'|'unexamined'|'finished'|'dirty'|'resources'|'money'|'time';
export type Treatment = {action:WorkAction; cost:number; minutes:number; condition:number; wear:number; value:number; block:Block|null};
export type Piece = {maximum:number; state:''|DiscoveryAction; equipped:boolean; equipBlock:string|null; discoveries:Discovery[]; claim:boolean; claimOffer:number; jewelryDetail:'original'|'replacement'|null; restorationCost:number; risk:'surface'|'papers'|'unverified'; treatments:Treatment[]; id:number; kind:number; cost:number; examined:boolean; wear:number; benchU:number|null; benchV:number|null; condition:number|null; genuine:boolean|null; value:number|null};
export type Bid = {item:number; partner:number|null; amount:number; counter:number; interested:boolean; costBasis:number; costHistoryKnown:boolean; capacityBlocked:boolean};
type Buyer = {kind:number; budget:number; bids:Bid[]};
export type Run = {
  stockCapacity:number; equipmentLimit:number; equippedCount:number; dayMinuteLimit:number;
  clues:number; caravan:''|'kept'|'sold'|'returned'|'reported'; canHearRumor:boolean; canResolve:boolean; evidenceReward:number;
  day:number; week:number; rent:number; money:number; minutes:number; lesson:number; phase:number; visits:number;
  negotiated:boolean; story:'unknown'|'marked'|'kept'|'sold'; specialty:string;
  tools:Partial<Record<"inspect"|"brush"|"cloth",{u:number;v:number}>>; brushMinutes:number; repairMinutes:number; brushCost:number; clothCost:number; market:Piece[]; stock:Piece[]; buyer:Buyer|null;
};
export type Snapshot = {version:1; session:string; revision:number; status:'valid'|'empty'|'invalid'|'unavailable'; error:string; run:Run|null};
export type Intent = {item?:number; partner?:number|null; choice?:string; confirmed?:boolean; u?:number; v?:number};

function treatment(value:unknown):value is Treatment {
  return isRecord(value) && (value.action==='brush' || value.action==='cloth') &&
    [value.cost,value.minutes,value.condition,value.wear,value.value].every(integer) &&
    (value.block===null || ['closed','unexamined','finished','dirty','resources','money','time'].includes(String(value.block)));
}

function piece(value: unknown): value is Piece {
  return isRecord(value) && integer(value.id) && integer(value.kind) && value.kind < pieceFiles.length &&
    integer(value.cost) && integer(value.restorationCost) && integer(value.maximum) && value.maximum<=100 &&
    typeof value.state==='string' && (value.state==='' || discoveryActions.some(action=>action===value.state)) &&
    typeof value.equipped==='boolean' && (value.equipBlock===null || ['closed','capacity','restore','duplicate','slots','unexamined'].includes(String(value.equipBlock))) &&
    typeof value.claim==='boolean' && integer(value.claimOffer) && (value.jewelryDetail===null || value.jewelryDetail==='original' || value.jewelryDetail==='replacement') &&
    Array.isArray(value.discoveries) && value.discoveries.length<=2 && value.discoveries.every(discovery=>
      isRecord(discovery) && discoveryActions.some(action=>action===discovery.action) &&
      [discovery.minutes,discovery.condition,discovery.maximum,discovery.coins].every(integer) &&
      (discovery.block===null || ['key','restore-mirror','closed','time'].includes(String(discovery.block)))) &&
    ['surface','papers','unverified'].includes(String(value.risk)) &&
    Array.isArray(value.treatments) && value.treatments.length===(value.examined?2:0) && value.treatments.every(treatment) &&
    integer(value.wear) && value.wear <= 65 && [value.benchU,value.benchV].every(n=>n===null || integer(n) && n<=1000) && typeof value.examined === 'boolean' &&
    (value.examined ? integer(value.condition) && integer(value.value) && typeof value.genuine === 'boolean'
      : value.condition === null && value.value === null && value.genuine === null);
}

function buyer(value: unknown): value is Buyer {
  return isRecord(value) && integer(value.kind) && value.kind <= 2 && integer(value.budget) &&
    Array.isArray(value.bids) && value.bids.every(bid => isRecord(bid) && integer(bid.item) &&
      (bid.partner === null || integer(bid.partner)) && integer(bid.amount) && integer(bid.counter) && integer(bid.costBasis) && typeof bid.interested==='boolean' && typeof bid.costHistoryKnown==='boolean' && typeof bid.capacityBlocked==='boolean');
}

function run(value: unknown): value is Run {
  return isRecord(value) && [
    value.day, value.week, value.rent, value.money, value.minutes, value.lesson, value.phase, value.visits,
    value.brushMinutes, value.repairMinutes, value.brushCost, value.clothCost, value.stockCapacity, value.equipmentLimit, value.equippedCount, value.dayMinuteLimit, value.clues, value.evidenceReward,
  ].every(integer) && isRecord(value.tools) && Object.entries(value.tools).every(([key,point])=>
      ['inspect','brush','cloth'].includes(key) && isRecord(point) && integer(point.u) && point.u<=1000 && integer(point.v) && point.v<=1000)
    && typeof value.negotiated === 'boolean' && typeof value.specialty === 'string' &&
    ['unknown','marked','kept','sold'].includes(String(value.story)) &&
    Array.isArray(value.market) && value.market.length <= 4 && value.market.every(piece) &&
    Array.isArray(value.stock) && value.stock.length <= 8 && value.stock.every(piece) &&
    typeof value.canHearRumor==='boolean' && typeof value.canResolve==='boolean' &&
    ['', 'kept','sold','returned','reported'].includes(String(value.caravan)) &&
    (value.buyer === null || buyer(value.buyer));
}

export function readSnapshot(message: unknown): Snapshot|null {
  if (!isRecord(message) || message.type !== 'lobby.curio-house.snapshot' || !isRecord(message.data)) return null;
  const data = message.data;
  if (data.version !== 1 || typeof data.session !== 'string' || !/^[a-f0-9]{32}$/.test(data.session) ||
      !integer(data.revision) || typeof data.error !== 'string' ||
      !['valid','empty','invalid','unavailable'].includes(String(data.status)) ||
      (data.run !== null && !run(data.run))) return null;
  return data as Snapshot;
}
