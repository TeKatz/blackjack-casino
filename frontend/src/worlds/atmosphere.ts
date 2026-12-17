import type {Point} from './terrain';

export type Weather='auto'|'clear'|'clouds'|'storm';
export const daySeconds=240;
export function skyState(days:number,spin:Float32Array,weather:Weather,seed:number){
 // Noon at the reference meridian (+Z). Camera rotations never move the
 // terminator relative to the terrain. The moon takes eight days to orbit.
 function direction(turns:number,tilt:number):Point{
  const a=turns*2*Math.PI;
  const x=-Math.sin(a)*Math.cos(tilt),y=Math.sin(tilt),z=Math.cos(a)*Math.cos(tilt);
  const component=(i:number)=>spin[i]*x+spin[i+3]*y+spin[i+6]*z;
  return [component(0),component(1),component(2)];
 }
 const sun=direction(days-.5,.32);
 const moon=direction((days-.5)*.875+.69,-.21);
 const cycle=days*Math.PI*4+seed*.713;
 const front=.5+.32*Math.sin(cycle)+.18*Math.cos(2.3*cycle);
 const cover={clear:0,clouds:.58,storm:.91,auto:.20+.63*front}[weather];
 const storm=weather==='auto'?Math.max(0,(front-.65)/.35):Number(weather==='storm');
 return {sun,moon,cover,storm};
}

// Seamless repeating lattice, filtered in hardware and sampled at several scales.
export function cloudVolume(){
 const data=new Uint8Array(64**3);
 let n=4137;
 for(let i=0;i<data.length;i++){
  n^=n<<13;n^=n>>>17;n^=n<<5;
  data[i]=n&255;
 }
 return data;
}
