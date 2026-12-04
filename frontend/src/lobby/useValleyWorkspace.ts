import {useEffect,useRef,useState} from 'react';
import {emptyWorkspace,parseWorkspace,applyDraft,mergeWorkspaces,STORAGE_KEY,DRAFT_KEY,MAX_WORKSPACE_BYTES,validateWorkspace,draftDelta,putAsset,removeAsset,type Workspace} from './valleyAssets';
import {recordWorkspace,stepWorkspace,workspaceHistory,type WorkspaceChange,type WorkspaceHistory} from './valleyAssetTools';

export function useValleyWorkspace(){
 const [history,setHistory]=useState(()=>workspaceHistory(emptyWorkspace())),[status,setStatus]=useState(''),[ready,setReady]=useState(false);
 const ref=useRef(history),approved=useRef(emptyWorkspace()),loaded=useRef(false);
 useEffect(()=>{
  let active=true;
  async function load(){
   try{
    const response=await fetch('./valley/approved.json');
    if(!response.ok)throw Error('Approved assets unavailable');
    const base=parseWorkspace(await response.text());
    if(!active)return;
    const raw=localStorage.getItem(DRAFT_KEY),legacy=raw?null:localStorage.getItem(STORAGE_KEY);
    if(raw&&raw.length>MAX_WORKSPACE_BYTES)throw Error('Local draft exceeds limit');
    const next=raw?applyDraft(base,JSON.parse(raw)):legacy?mergeWorkspaces(parseWorkspace(legacy),base):base;
    approved.current=base;ref.current=workspaceHistory(next);setHistory(ref.current);loaded.current=true;setReady(true);
    if(legacy){try{localStorage.setItem(DRAFT_KEY,JSON.stringify(draftDelta(base,next)));}catch{setStatus('Legacy draft retained; export a backup before closing.');}}
   }catch(e){if(active)setStatus('Workspace not loaded; stored drafts were not changed. '+(e instanceof Error?e.message:''));}
  }
  void load();return()=>{active=false;};
 },[]);
 function commit(next:WorkspaceHistory){
  validateWorkspace(next.present);
  const raw=JSON.stringify(next.present),delta=JSON.stringify(draftDelta(approved.current,next.present));
  if(raw.length>MAX_WORKSPACE_BYTES||delta.length>MAX_WORKSPACE_BYTES)throw Error('Workspace size limit reached');
  ref.current=next;setHistory(next);
  try{localStorage.setItem(DRAFT_KEY,delta);setStatus('');}catch{setStatus('Local storage full or unavailable. Export a backup before closing the game.');}
 }
 const change:WorkspaceChange=(fn,group)=>{
  if(!loaded.current){setStatus('Workspace is not ready. Existing drafts are protected.');return false;}
  try{const next=fn(ref.current.present);if(next===ref.current.present)return true;validateWorkspace(next);const result=recordWorkspace(ref.current,next,group);if(result!==ref.current)commit(result);return true;}
  catch(e){setStatus(e instanceof Error?e.message:'Invalid change');return false;}
 };
 function step(redo=false){
  if(!loaded.current)return;
  try{const next=stepWorkspace(ref.current,redo);if(next!==ref.current)commit(next);}catch(e){setStatus(e instanceof Error?e.message:'Invalid change');}
 }
 function reset(){change(()=>approved.current);}
 function restoreAsset(id:string){return change(w=>{const a=approved.current.assets.find(a=>a.id===id);return a?putAsset(w,a):removeAsset(w,id);});}
 return {workspace:history.present,approved:approved.current,change,status,setStatus,reset,restoreAsset,ready,undo:()=>step(),redo:()=>step(true),canUndo:history.past.length>0,canRedo:history.future.length>0};
}
