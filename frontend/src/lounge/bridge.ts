import {isMasterySnapshot} from './mastery';
import {isChessState} from './chessBridge';
import {isJewelState} from './jewelsBridge';
import type {JewelState} from './jewelsBridge';
import type {ChessState} from './chessBridge';
import type {MasterySnapshot} from './mastery';
import {isStudioState,studioGuid} from './puzzleStudioBridge';
import type {StudioState} from './puzzleStudioBridge';
import { isRecord as record } from '../bridge/guards';
export const loungeIds = ['sudoku','solitaire','word-search','memory','jigsaw','tales-backroom','tower-defense','minesweeper','nonograms','mahjong','chess','jewels'] as const;
export type LoungeId = typeof loungeIds[number];
export type LoungeGame = { id: LoungeId; status: string | null };
import { isSudokuState } from './sudokuBridge';
import { isSolitaireState } from './solitaireBridge';
import { isWordSearchState } from './wordSearchBridge';
import { isMemoryState } from './memoryBridge';
import { isJigsawState } from './jigsawBridge';
import { isTaleState } from './adventureBridge';
import { isTowerDefenseState } from './towerDefenseBridge';
import { isSweepState } from './minesweeperBridge';
import type { SudokuState } from './sudokuBridge';
import type { SolitaireState } from './solitaireBridge';
import type { WordSearchState } from './wordSearchBridge';
import type { MemoryState } from './memoryBridge';
import type { JigsawState } from './jigsawBridge';
import type { TaleState } from './adventureBridge';
import type { TowerDefenseState } from './towerDefenseBridge';
import type { SweepState } from './minesweeperBridge';
export type LoungeSnapshot = {
  mastery?:MasterySnapshot;
  billiardsFacts?:Record<string,number>|null;
  bounceProfileKey?:string|null;
  bounceFacts?:Record<string,number>|null;
  pinballFacts?:Record<string,number>|null;
  pinballProfileKey?:string|null;
  billiardsProfileKey?:string|null;
  singularityProfileKey?:string|null;
  chess?:ChessState|null;
  jewels?:JewelState|null;
  boardOnly?:boolean; version: 1; language: 'en' | 'de';
  session:string;revision:number;sudoku:SudokuState|null;
  solitaireSession:string;solitaireRevision:number;solitaire:SolitaireState|null;
  wordSearchSession:string;wordSearchRevision:number;wordSearch:WordSearchState|null;
  memorySession:string;memoryRevision:number;memory:MemoryState|null;
  jigsawSession:string;jigsawRevision:number;jigsaw:JigsawState|null;
  adventureSession:string;adventureRevision:number;adventure:TaleState|null;
  towerDefenseSession:string;towerDefenseRevision:number;towerDefense:TowerDefenseState|null;
  minesweeperSession:string;minesweeperRevision:number;minesweeper:SweepState|null;
  studioSession?:string;studioRevision?:number;studio?:StudioState|null;
  musicEnabled: boolean; soundEnabled: boolean; animationsEnabled: boolean; games: LoungeGame[] };


export const isLoungeId = (value: unknown): value is LoungeId =>
  typeof value === 'string' && loungeIds.some(id => id === value);
export function isLoungeSnapshot(value: unknown): value is LoungeSnapshot {
  if (!record(value) || (value.bounceProfileKey!=null&&(typeof value.bounceProfileKey!=='string'||!/^[A-F0-9]{64}$/.test(value.bounceProfileKey))) || (value.pinballProfileKey!=null&&(typeof value.pinballProfileKey!=='string'||!/^[A-F0-9]{64}$/.test(value.pinballProfileKey))) || (value.billiardsProfileKey!=null&&(typeof value.billiardsProfileKey!=='string'||!/^[A-F0-9]{64}$/.test(value.billiardsProfileKey))) || (value.singularityProfileKey!=null&&(typeof value.singularityProfileKey!=='string'||!/^[A-F0-9]{64}$/.test(value.singularityProfileKey))) || (value.mastery!==undefined&&!isMasterySnapshot(value.mastery)) || (value.boardOnly!==undefined&&typeof value.boardOnly!=='boolean') || value.version !== 1 || (value.language !== 'de' && value.language !== 'en')
    || typeof value.session!=='string' || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value.session)
    || typeof value.revision!=='number'||!Number.isSafeInteger(value.revision)||value.revision<0
    || !(value.sudoku===null||isSudokuState(value.sudoku))
    || typeof value.solitaireSession!=='string'||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(value.solitaireSession)
    || typeof value.solitaireRevision!=='number'||!Number.isSafeInteger(value.solitaireRevision)||value.solitaireRevision<0
    || !(value.solitaire===null||isSolitaireState(value.solitaire))
    || typeof value.wordSearchSession!=='string'||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(value.wordSearchSession)
    || typeof value.wordSearchRevision!=='number'||!Number.isSafeInteger(value.wordSearchRevision)||value.wordSearchRevision<0
    || !(value.wordSearch===null||isWordSearchState(value.wordSearch))
    || typeof value.memorySession!=='string'||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(value.memorySession)
    || typeof value.memoryRevision!=='number'||!Number.isSafeInteger(value.memoryRevision)||value.memoryRevision<0
    || !(value.memory===null||isMemoryState(value.memory))
    || typeof value.jigsawSession!=='string'||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(value.jigsawSession)
    || typeof value.jigsawRevision!=='number'||!Number.isSafeInteger(value.jigsawRevision)||value.jigsawRevision<0
    || !(value.jigsaw===null||isJigsawState(value.jigsaw))
    || typeof value.adventureSession!=='string'||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(value.adventureSession)
    || typeof value.adventureRevision!=='number'||!Number.isSafeInteger(value.adventureRevision)||value.adventureRevision<0
    || !(value.adventure===null||isTaleState(value.adventure))
    || typeof value.towerDefenseSession!=='string'||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(value.towerDefenseSession)
    || typeof value.towerDefenseRevision!=='number'||!Number.isSafeInteger(value.towerDefenseRevision)||value.towerDefenseRevision<0
    || !(value.towerDefense===null||isTowerDefenseState(value.towerDefense))
    || typeof value.minesweeperSession!=='string'||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(value.minesweeperSession)
    || typeof value.minesweeperRevision!=='number'||!Number.isSafeInteger(value.minesweeperRevision)||value.minesweeperRevision<0
    || !(value.minesweeper===null||isSweepState(value.minesweeper))
    || !(value.jewels===undefined||value.jewels===null||isJewelState(value.jewels))
    || !(value.chess===undefined||value.chess===null||isChessState(value.chess))
    || !(value.studio===undefined||value.studio===null||isStudioState(value.studio))
    || (value.studioSession!==undefined&&!studioGuid(value.studioSession))
    || (value.studioRevision!==undefined&&(typeof value.studioRevision!=='number'||!Number.isSafeInteger(value.studioRevision)||value.studioRevision<0))
    || (value.studio!=null&&(!studioGuid(value.studioSession)||typeof value.studioRevision!=='number'))
    || typeof value.musicEnabled !== 'boolean' || typeof value.soundEnabled !== 'boolean'
    || typeof value.animationsEnabled !== 'boolean' || !Array.isArray(value.games)
    || value.games.length !== loungeIds.length) return false;
  const ids = new Set<string>();
  for (const game of value.games) {
    if (!record(game) || !isLoungeId(game.id) || ids.has(game.id)
      || !(game.status === null || (typeof game.status === 'string' && game.status.length <= 240))) return false;
    ids.add(game.id);
  }
  return loungeIds.every(id => ids.has(id));
}
export function readLoungeSnapshot(message: unknown): LoungeSnapshot | null {
  return record(message) && message.type === 'lounge.snapshot' && isLoungeSnapshot(message.data)
    ? message.data : null;
}
export function sendLoungeCommand(type: 'lounge.ready' | 'lounge.ui-ready' | 'lounge.close'): void;
export function sendLoungeCommand(type: 'lounge.open', id: LoungeId): void;
export function sendLoungeCommand(type: string, id?: LoungeId): void {
  const webview = window.chrome?.webview;
  if (!webview) return;
  if (type === 'lounge.open' && !isLoungeId(id)) return;
  if (type !== 'lounge.open' && !['lounge.ready','lounge.ui-ready','lounge.close'].includes(type)) return;
  webview.postMessage(id ? { type, version: 1, id } : { type, version: 1 });
}
