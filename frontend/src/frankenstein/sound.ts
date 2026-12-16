/** Short local synthesis, created only after a user gesture. */
export class LabAudio {
  private ctx?:AudioContext;
  unlock(){
    try{
      this.ctx??=new AudioContext();
      if(this.ctx.state==='suspended')void this.ctx.resume().catch(()=>{});
    }catch{ /* audio is optional */ }
  }
  close(){void this.ctx?.close().catch(()=>{});this.ctx=undefined;}
  play(cue:'start'|'anticipate'|'stop'|'win'|'shock'|'empty'|'full',index=0){
    const c=this.ctx;if(!c||c.state!=='running')return;
    const note=(hz:number,end:number,duration:number,volume:number,type:OscillatorType='sine',delay=0)=>{
      const o=c.createOscillator(),gain=c.createGain(),t=c.currentTime+delay;
      o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      o.connect(gain);gain.connect(c.destination);o.start(t);o.stop(t+duration+.01);
    };
    if(cue==='start'){
      note(49,196,1.3,.09,'triangle');
      for(let i=0;i<12;i++)note(540+i*29,125,.055,.022,'triangle',i*.053);
    }else if(cue==='anticipate'){
      note(155,310,.88,.054,'triangle');note(231,462,.8,.036,'sine',.055);
    }else if(cue==='stop'){
      note(175,46,.18,.18);note(630+index*105,610+index*105,.16,.038,'triangle');
    }else if(cue==='shock'){
      note(96,32,.65,.24);note(1340,85,.28,.045,'sawtooth');note(330,990,.45,.065,'triangle',.04);
    }else if(cue==='empty')note(120,50,.29,.12);
    else{
      const tones=cue==='full'?[147,220,294,370,440,587,740,880]:[330,392,494,659];
      tones.forEach((f,i)=>{note(f,f,.72,.095,'triangle',i*.088);note(f*2.01,f*2,.52,.025,'sine',i*.088);});
    }
  }
}
