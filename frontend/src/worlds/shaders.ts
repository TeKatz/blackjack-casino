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
uniform vec3 sun,moon;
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
 float day=smoothstep(-.4,.8,dot(normalize(p+1e-6),sun.xy)+.25*sun.z);
 float twilight=exp(-6.*abs(dot(normalize(p+1e-6),sun.xy)+.25*sun.z));
 base+=twilight*vec3(.76,.19,.042)*exp(-23.*d);
 // Distant bodies share the projected light vectors. The planet occludes them.
 vec2 scale=vec2(1.10,.88)*min(1.,aspect);
 float solar=length(p-sun.xy*scale);
 base+=vec3(1.,.51,.19)*(.52*exp(-7.*solar)+1.2*exp(-28.*solar));
 base+=vec3(1.,.97,.78)*(1.-smoothstep(.049,.053,solar));
 vec2 m=(p-moon.xy*scale)/.061;
 float r=length(m);
 if(r<1.){
  vec3 norm=vec3(m,sqrt(max(0.,1.-r*r)));
  float rock=.57+.29*nebula(m*7.)+.18*nebula(m*22.);
  float phase=clamp(-dot(moon,sun),-1.,1.);
  vec3 moonLight=vec3(normalize(sun.xy-moon.xy+1e-6)*sqrt(1.-phase*phase),phase);
  vec3 lunar=vec3(.78,.86,1.)*rock*(.18+max(0.,dot(norm,moonLight)));
  base=mix(base,lunar,1.-smoothstep(.95,1.,r));
 }
 base+=(.15+.85*day)*(vec3(.094,.38,.66)*exp(-9.*d)+vec3(.42,.85,1.)*exp(-82.*d));
 color=vec4(base,1.);
}`;

export const worldVertex=`#version 300 es
layout(location=0) in vec3 radial;
layout(location=1) in float elevation;
layout(location=2) in vec3 climate;
out vec3 eco;
uniform mat3 spin;
uniform float sea,distanceZ,aspect,focal;
uniform bool ocean,clouds;
out vec3 position,local;
out float altitude;
void main(){
 eco=climate;local=radial;
 altitude=elevation-sea;
 position=spin*radial*(1.+(clouds?max(.08,sea+.052):(ocean?sea:elevation)));
 float w=distanceZ-position.z;
 gl_Position=vec4(position.xy*vec2(focal/aspect,focal),w*1.01-.18,w);
}`;

export const worldFragment=`#version 300 es
precision highp float;
in vec3 position,local;
in vec3 eco;
uniform int layer;
in float altitude;
uniform float time,distanceZ,radius,cover,storm,drift,pattern;
uniform vec3 sun,moon;
uniform highp sampler3D lattice;
uniform mat3 spin;
float field(vec3 p){
 float a=drift*(.74+.26*cos(p.y*8.))+pattern;
 vec3 q=vec3(mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz,p.y);
 q.z+=.045*sin(q.x*9.+q.y*5.+drift);
 q*=vec3(.092,.092,.17);
 float f=.52*texture(lattice,q).r+.27*texture(lattice,q*2.7+drift*.025).r;
 f+=.14*texture(lattice,q*6.2).r+.07*texture(lattice,q*14.1).r;
 return smoothstep(.62-cover*.24,.80-cover*.24,f)*min(1.,cover*4.);
}
uniform vec3 cursor,epicentre,eventColor;
uniform float eventRadius,eventAge;
uniform int eventKind;
uniform bool ocean,clouds;
out vec4 color;
void main(){
 vec3 n=normalize(position),p=normalize(local);
 vec3 view=normalize(vec3(0.,0.,distanceZ)-position);
 float solar=dot(n,sun);
 float twilight=exp(-8.*abs(solar));
 float lunar=max(0.,dot(n,moon))*(1.-dot(moon,sun))*.5;
 float daylight=smoothstep(-.23,.29,dot(n,sun));
 float polar=smoothstep(.84,.98,abs(p.y)+.015*sin(p.z*58.)+.012*cos(p.x*45.));
 float rim=pow(1.-clamp(dot(view,n),0.,1.),3.);
 vec3 ice=vec3(.85,.96,1.);
 if(clouds){
  float density=field(p);
  float core=smoothstep(.35,.9,density)*storm;
  vec3 light=mix(vec3(.11,.16,.29),vec3(.98,.99,1.),daylight);
  light+=vec3(.57,.21,.045)*twilight;
  light*=1.-core*.58;
  // Diffuse, localised illumination inside storm cells.
  float cell=texture(lattice,p*.057+pattern).r;
  float pulse=smoothstep(.55,.82,cell)*pow(max(0.,cos(time*1.6+floor(cell*5.)*1.2)),32.);
  light+=vec3(.4,.55,.88)*pulse*core;
  float opacity=density*(.63+.2*daylight)*smoothstep(1.6,3.,distanceZ);
  if(radius>0.)opacity*=.33;
  color=vec4(light,opacity);
  return;
 }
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
  vec3 leaf=mix(vec3(.63,.76,.26),vec3(.065,.42,.26),smoothstep(.38,.82,eco.y));
  terrain=mix(vec3(.87,.64,.35),leaf,smoothstep(.04,.64,eco.z));
  terrain=mix(terrain,vec3(.61,.58,.42),1.-smoothstep(-6.,4.,eco.x));
  terrain=mix(vec3(.99,.84,.55),terrain,smoothstep(.002,.011,altitude));
  terrain=mix(terrain,vec3(.43,.39,.39),smoothstep(.036,.073,altitude+.053*slope));
  terrain=mix(terrain,ice,1.-smoothstep(-8.,-3.,eco.x));
  float light=dot(mix(n,facet,.69),sun);
  terrain*=.19+daylight*(.34+.78*max(light,0.));
 }
 if(cover>0.)terrain*=1.-.33*daylight*field(normalize(p+.038*(transpose(spin)*sun)));
 terrain*=mix(vec3(.51,.69,1.08)+lunar*.52,vec3(1.),daylight);
 terrain+=vec3(.94,.27,.055)*twilight*(.19+rim);
 terrain+=vec3(.22,.62,.94)*rim*(.12+.9*daylight);
 if(layer>0){
  terrain=vec3(.036,.105,.18);
  if(!ocean){
   if(layer==1)terrain=mix(vec3(.18,.56,1.),vec3(1.,.37,.13),smoothstep(-12.,32.,eco.x));
   if(layer==2)terrain=mix(vec3(.92,.64,.26),vec3(.04,.46,.94),eco.y);
   if(layer==3)terrain=mix(vec3(.27,.18,.13),vec3(.22,.98,.46),eco.z);
   terrain*=.75+.25*dot(view,n);
  }
 }
 float d=length(p-cursor);
 float aa=max(fwidth(d),.0002);
 if(radius>0.){
  float ring=1.-smoothstep(aa,2.*aa,abs(d-radius));
  terrain=mix(terrain,vec3(.98,.94,.71),max(.15*(1.-smoothstep(.0,radius,d)),ring));
 }
 if(eventRadius>0.){
  float r=length(p-epicentre)/eventRadius;
  float front=exp(-55.*abs(r-1.25*sqrt(eventAge)));
  float dust=texture(lattice,p*.44+eventAge*.08).r;
  float mask=1.-smoothstep(.45,1.,r);
  float sparks=dust*.92;
  if(eventKind==0||eventKind==3){
   vec3 drift=vec3(0.,eventAge*1.6,0.);
   float drops=texture(lattice,p*vec3(4.,1.,4.)+drift).r;
   sparks+=smoothstep(.68,.92,drops);
  }else if(eventKind==5){
   sparks+=.65*pow(max(0.,cos(35.*r-26.*eventAge)),5.);
  }else if(eventKind>=6){
   float cracks=abs(texture(lattice,4.*p).r-.5);
   sparks=(1.-smoothstep(.0,.08,cracks))+.18*dust;
   if(eventKind==7)sparks+=1.4*exp(-6.*r);
   if(eventKind==8)sparks+=1.8*exp(-3.*r-6.*eventAge);
  }
  terrain+=eventColor*(1.-eventAge)*(front+sparks*mask);
 }
 color=vec4(terrain,1.);
}`;
