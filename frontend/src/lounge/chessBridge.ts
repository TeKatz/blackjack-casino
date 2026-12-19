import {isRecord as record} from '../bridge/guards';
export const chessDifficulties=['easy','normal','hard','expert'] as const;
export type ChessDifficulty=typeof chessDifficulties[number];
export type ChessAction='chess.new'|'chess.resume'|'chess.menu'|'chess.exit'|'chess.move'|'chess.ai'|'chess.claim'|'chess.resign';
export type ChessState={duel?:boolean;session:string;revision:number;pieceVariant?:string;boardVariant?:string;screen:'menu'|'game';hasSaved:boolean;difficulty:ChessDifficulty;board:string;white:boolean;check:boolean;king:string;result:'playing'|'win'|'loss'|'draw';reason:string;moves:{uci:string;san:string;captured:string}[];legal:string[];claim:string;claimMoves:string[];games:number;wins:number;losses:number;draws:number;bestStreak:number;mastery:number};
const uci=(v:unknown):v is string=>typeof v==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(v);
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const guid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
export function isChessState(v:unknown):v is ChessState {
 if(!record(v)||(v.duel!==undefined&&typeof v.duel!=='boolean')||!guid(v.session)||!count(v.revision)||!['pieceVariant','boardVariant'].every(k=>v[k]===undefined||typeof v[k]==='string'&&/^[a-z0-9-]{1,80}$/.test(v[k] as string))||!['menu','game'].includes(String(v.screen))
  ||typeof v.hasSaved!=='boolean'||!chessDifficulties.some(d=>d===v.difficulty)||typeof v.board!=='string'
  ||!(v.board===''&&v.screen==='menu'||/^[PNBRQKpnbrqk.]{64}$/.test(v.board)&&v.board.split('K').length===2&&v.board.split('k').length===2)
  ||typeof v.white!=='boolean'||typeof v.check!=='boolean'||typeof v.king!=='string'||!/^([a-h][1-8])?$/.test(v.king)
  ||!['playing','win','loss','draw'].includes(String(v.result))||typeof v.reason!=='string'||v.reason.length>32
  ||!Array.isArray(v.moves)||v.moves.length>16000||!v.moves.every(m=>record(m)&&uci(m.uci)&&typeof m.san==='string'&&m.san.length<=16&&typeof m.captured==='string'&&/^[PNBRQKpnbrqk.]$/.test(m.captured))
  ||!Array.isArray(v.legal)||v.legal.length>256||!v.legal.every(uci)||!Array.isArray(v.claimMoves)||!v.claimMoves.every(uci)
  ||typeof v.claim!=='string'||!['','50-move','threefold'].includes(v.claim))return false;
 return [v.games,v.wins,v.losses,v.draws,v.bestStreak,v.mastery].every(count);
}
export function chessReply(value:unknown):{requestId:string;success:boolean;message:string;revision:number}|null{
 if(!record(value)||value.type!=='lounge.chess.result'||!record(value.data))return null;
 const v=value.data;
 return guid(v.requestId)&&typeof v.success==='boolean'&&typeof v.message==='string'&&count(v.revision)?
 {requestId:v.requestId,success:v.success,message:v.message,revision:v.revision}:null;
}
export function square(i:number){return 'abcdefgh'[i%8]+(8-Math.floor(i/8))}
export function index(s:string){return (8-Number(s[1]))*8+'abcdefgh'.indexOf(s[0])}
