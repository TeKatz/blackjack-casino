export const skyVertex=`#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=2.*p-1.;
 gl_Position=vec4(uv,1.,1.);
}`;

export const skyFragment=`#version 300 es
precision highp float;
in vec2 uv;
uniform float aspect,disc,time;
out vec4 color;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float nebula(vec2 p){
 vec2 a=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
            mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float stars(vec2 p,float scale){
 vec2 a=floor(p*scale),delta=fract(p*scale)-.5;
 float h=hash(a);
 if(h<.925)return 0.;
 float peak=pow(h,42.);
 delta+=(vec2(hash(a+11.),hash(a+29.))-.5)*.8;
 float r=length(delta);
 return peak*(1.-smoothstep(.0,.024+.047*peak,r)+.24*exp(-16.*r))*(.82+.18*sin(time+511.*h));
}
void main(){
 vec2 p=uv*vec2(aspect,1.);
 vec2 q=p+vec2(time*.0009,0);
 float dust=nebula(q*2.7)+.48*nebula(q*6.5)+.22*nebula(q*16.)+.095*nebula(q*48.);
 float band=exp(-3.2*abs(p.y-p.x*.39+.13-.42*dust));
 vec3 base=vec3(.012,.026,.067)+band*dust*dust*mix(vec3(.12,.07,.23),vec3(.018,.19,.24),smoothstep(-1.,1.,p.x));
 base+=vec3(.75,.9,1.)*stars(q,52.)+vec3(1.,.88,.69)*stars(p+2.,16.);
 float d=max(0.,length(p)/disc-1.);
 float day=.52+.48*dot(normalize(p+1e-6),vec2(-.8,.6));
 base+=(.15+.85*day)*(vec3(.094,.38,.66)*exp(-9.*d)+vec3(.42,.85,1.)*exp(-82.*d));
 color=vec4(base,1.);
}`;

export const worldVertex=`#version 300 es
layout(location=0) in vec3 radial;
layout(location=1) in float elevation;
uniform mat3 spin;
uniform float sea,distanceZ,aspect,focal;
uniform bool ocean;
out vec3 position,local;
out float altitude;
void main(){
 local=radial;
 altitude=elevation-sea;
 position=spin*radial*(1.+(ocean?sea:elevation));
 float w=distanceZ-position.z;
 gl_Position=vec4(position.xy*vec2(focal/aspect,focal),w*1.01-.18,w);
}`;

export const worldFragment=`#version 300 es
precision highp float;
in vec3 position,local;
in float altitude;
uniform float time,distanceZ,radius;
uniform vec3 cursor;
uniform bool ocean;
out vec4 color;
void main(){
 vec3 n=normalize(position),p=normalize(local);
 vec3 view=normalize(vec3(0.,0.,distanceZ)-position);
 vec3 sun=normalize(vec3(-.78,.57,.53));
 float daylight=smoothstep(-.23,.29,dot(n,sun));
 float polar=smoothstep(.84,.98,abs(p.y)+.015*sin(p.z*58.)+.012*cos(p.x*45.));
 float rim=pow(1.-clamp(dot(view,n),0.,1.),3.);
 vec3 ice=vec3(.85,.96,1.);
 vec3 terrain;
 if(ocean){
  float shore=exp(min(0.,altitude)*102.);
  float swell=p.z*120.+time*1.1+3.*sin(p.x*45.+time)+sin(p.y*70.-time);
  float wave=sin(p.x*230.+swell)+cos(p.y*318.-swell+sin(p.z*87.));
  terrain=mix(vec3(.027,.16,.36),vec3(.03,.78,.79),shore);
  terrain+=.007*wave+vec3(.28,.55,.57)*(1.-smoothstep(.0,.002,abs(altitude+.001+.0005*wave)));
  vec3 ripple=normalize(n+.012*vec3(wave,cos(p.z*260.+time),0.));
  float shine=max(dot(reflect(-sun,ripple),view),0.);
  terrain+=vec3(1.,.87,.63)*(.68*pow(shine,160.)+.24*pow(shine,30.));
  terrain=mix(terrain,ice,polar);
  terrain*=.22+.78*daylight;
 }else{
  vec3 facet=normalize(cross(dFdx(position),dFdy(position)));
  float slope=1.-clamp(dot(n,facet),0.,1.);
  float dry=.5+.5*sin(p.z*7.+sin(p.x*12.)+p.y*8.);
  terrain=mix(vec3(.11,.47,.34),vec3(.56,.74,.36),dry);
  terrain=mix(vec3(.99,.84,.55),terrain,smoothstep(.002,.011,altitude));
  terrain=mix(terrain,vec3(.43,.39,.39),smoothstep(.036,.073,altitude+.053*slope));
  terrain=mix(terrain,ice,max(polar,smoothstep(.071,.098,altitude+.017*abs(p.y)-.018*slope)));
  float light=dot(mix(n,facet,.69),sun);
  terrain*=.19+daylight*(.34+.78*max(light,0.));
 }
 terrain+=vec3(.22,.62,.94)*rim*(.29+.9*daylight);
 float d=length(p-cursor);
 float aa=max(fwidth(d),.0002);
 if(radius>0.){
  float ring=1.-smoothstep(aa,2.*aa,abs(d-radius));
  terrain=mix(terrain,vec3(.98,.94,.71),max(.15*(1.-smoothstep(.0,radius,d)),ring));
 }
 color=vec4(terrain,1.);
}`;
