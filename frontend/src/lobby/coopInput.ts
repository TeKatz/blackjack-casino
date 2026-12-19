export type Seat='first'|'second';
export type Action='up'|'down'|'left'|'right'|'confirm'|'cancel';
export type Devices=Record<Seat,string>;
const left:Record<string,Action>={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',KeyF:'confirm',KeyG:'cancel'};
const right:Record<string,Action>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'confirm',Backspace:'cancel'};
const seats:Seat[]=['first','second'];

export function keyboardAction(devices:Devices,turn:Seat,code:string):[Seat,Action]|undefined{
 const keyboard=seats.filter(k=>!devices[k].startsWith('pad'));
 if(devices.first==='shared'&&devices.second==='shared'){
  const action=right[code]??left[code];
  return action?[turn,action]:undefined;
 }
 for(const k of keyboard){
  const action=keyboard.length===1&&devices[k]!=='split'?(left[code]??right[code]):(k==='first'?left:right)[code];
  if(action)return [k,action];
 }
}

export function padActions(pad:Gamepad):Action[]{
 const pressed=(i:number)=>pad.buttons[i]?.pressed;
 const result:Action[]=[];
 if(pressed(12)||pad.axes[1]<-.6)result.push('up');
 if(pressed(13)||pad.axes[1]>.6)result.push('down');
 if(pressed(14)||pad.axes[0]<-.6)result.push('left');
 if(pressed(15)||pad.axes[0]>.6)result.push('right');
 if(pressed(1))result.push('cancel');
 else if(pressed(0))result.push('confirm');
 return result;
}

// Create one listener per active two-player surface. A held button never
// confirms on mount, focus return or reconnection.
export function listenCoop(devices:Devices,turn:()=>Seat,send:(seat:Seat,action:Action)=>void,
 connection:(seat:Seat,online:boolean)=>void,reset:()=>void,capture=false){
 const previous=new Map<Seat,Action[]>();
 const connected=new Map<Seat,boolean>();
 const key=(e:KeyboardEvent)=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||!document.hasFocus())return;
  if(e.target instanceof HTMLElement&&e.target.closest('input,select,textarea,[contenteditable=true]'))return;
  const event=keyboardAction(devices,turn(),e.code);
  if(!event)return;
  if(capture)e.stopPropagation();
  e.preventDefault();
  if(!e.repeat)send(...event);
 };
 const clear=()=>{previous.clear();reset();};
 const poll=()=>{
  if(!document.hasFocus()||document.hidden)return;
  let pads:readonly (Gamepad|null)[]=[];
  try{pads=navigator.getGamepads?.()??[];}catch{/* Device access can be disabled. */}
  for(const seat of seats){
   const device=devices[seat];
   if(!device.startsWith('pad'))continue;
   const pad=pads[device==='pad1'?0:1];
   const online=!!pad?.connected;
   if(connected.get(seat)!==online){connected.set(seat,online);connection(seat,online);}
   if(!pad?.connected){previous.delete(seat);continue;}
   const prior=previous.get(seat),now=padActions(pad);
   previous.set(seat,now);
   if(prior)for(const action of now)if(!prior.includes(action))send(seat,action);
  }
 };
 window.addEventListener('keydown',key,capture);
 window.addEventListener('blur',clear);
 document.addEventListener('visibilitychange',clear);
 const timer=seats.some(k=>devices[k].startsWith('pad'))?window.setInterval(poll,32):undefined;
 return ()=>{
  window.clearInterval(timer);
  window.removeEventListener('keydown',key,capture);
  window.removeEventListener('blur',clear);
  document.removeEventListener('visibilitychange',clear);
 };
}
