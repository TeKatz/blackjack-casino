// Content constants contain no renderer or state dependency.
export const matterTypes=[
 {name:['Cosmic dust','Kosmischer Staub'],color:0xffd49b,resistance:1,energy:1,size:1,description:['Light, easily disturbed particles.','Leichte, leicht destabilisierbare Teilchen.']},
 {name:['Gas clouds','Gaswolken'],color:0xe9a1d9,resistance:.85,energy:1.04,size:1.15,description:['Diffuse streams with low orbital resistance.','Diffuse Ströme mit geringem Orbitwiderstand.']},
 {name:['Asteroids','Asteroiden'],color:0xd9b39a,resistance:1.22,energy:1.08,size:1.3,description:['Compact rocks resist orbital disruption.','Kompakte Gesteinskörper widerstehen der Anziehung.']},
 {name:['Planetary systems','Planetensysteme'],color:0x84b9ee,resistance:1.45,energy:1.14,size:1.5,description:['Stable orbits; especially vulnerable to tides.','Stabile Orbits, besonders anfällig für Gezeitenkräfte.']},
 {name:['Stars','Sterne'],color:0xffdbb0,resistance:1.65,energy:1.22,size:1.8,description:['Dense hot matter with higher energy yield.','Dichte heiße Materie mit höherer Energieausbeute.']},
 {name:['Neutron stars','Neutronensterne'],color:0xc2d7ff,resistance:1.9,energy:1.30,size:1.55,description:['Extremely compact, high-resistance matter.','Extrem kompakte Materie mit hohem Widerstand.']},
 {name:['Secondary singularities','Sekundäre Singularitäten'],color:0xc19aff,resistance:2.2,energy:1.40,size:1.9,description:['The densest remnants, with the largest energy yield.','Die dichtesten Überreste mit größter Energieausbeute.']},
] as const;
export function matterType(exponent:number){return exponent<=5?0:exponent<=9?1:exponent<=14?2:exponent<=22?3:exponent<=35?4:exponent<=48?5:6;}
export const evolutions=[
 {mass:1e3,name:['Primordial Singularity','Primordiale Singularität'],color:'#d6c6ff',description:['Gravity pulse','Gravitationsimpuls']},
 {mass:1e4,name:['Stellar Singularity','Stellare Singularität'],color:'#a9c8ff',description:['Accretion Overdrive','Akkretions-Overdrive']},
 {mass:1e8,name:['Intermediate Black Hole','Mittleres Schwarzes Loch'],color:'#ffd5aa',description:['Tidal Collapse, advanced matter atlas','Gezeitenkollaps, erweiterter Materieatlas']},
 {mass:1e12,name:['Supermassive Black Hole','Supermassives Schwarzes Loch'],color:'#ffa9df',description:['Gravitational Anomaly','Gravitationsanomalie']},
 {mass:1e20,name:['Ultramassive Black Hole','Ultramassives Schwarzes Loch'],color:'#a8e7f2',description:['Chain Collapse','Kettenkollaps']},
 {mass:1e30,name:['Galactic Devourer','Galaktischer Verschlinger'],color:'#e4c1ff',description:['Enhanced gravitational field','Verstärktes Gravitationsfeld']},
 {mass:1e45,name:['Cosmic Abyss','Kosmischer Abgrund'],color:'#ffc57e',description:['Enhanced accretion','Verstärkte Akkretion']},
 {mass:1e59,name:['The Final Singularity','Die letzte Singularität'],color:'#f9eaff',description:['Final collapse','Finaler Kollaps']},
] as const;
export function evolutionIndex(mass:number){let index=0;for(let i=1;i<evolutions.length;i++)if(mass>=evolutions[i].mass)index=i;return index;}
export const abilities=[
 {id:'wave',name:['Gravity Wave','Gravitationswelle'],mass:1500,duration:8,cooldown:35,description:['+16 field radius for 8s','+16 Feldradius für 8s']},
 {id:'overdrive',name:['Accretion Overdrive','Akkretions-Overdrive'],mass:1e4,duration:15,cooldown:55,description:['×3 disk processing for 15s','×3 Scheibenverarbeitung für 15s']},
 {id:'tidal',name:['Tidal Collapse','Gezeitenkollaps'],mass:1e8,duration:18,cooldown:75,description:['Weakens dense matter and distorts orbits','Schwächt dichte Materie und verformt Orbits']},
 {id:'anomaly',name:['Gravitational Anomaly','Gravitationsanomalie'],mass:1e12,duration:20,cooldown:100,description:['Draw matter from a selected region, even outside the field','Zieht Materie aus gewählter Region an, auch außerhalb des Felds']},
 {id:'chain',name:['Chain Collapse','Kettenkollaps'],mass:1e20,duration:25,cooldown:120,description:['Extends the field and accelerates capture','Erweitert das Feld und beschleunigt den Einfang']},
] as const;
export const massGoals=[1100,1250,1500,2000,3000,5000,...Array.from({length:56},(_,i)=>10**(i+4)),1e60];
export const objectGoals=[10,25,50,100,150,250,500,750,1000,1500,2000,3000,5000,7500,10000,15000,20000,25000,30000,40000,50000,60000,70000,80000,90000,100000,110000,120000,123221];
export function goalCount(value:number,goals:readonly number[]){let lo=0,hi=goals.length;while(lo<hi){const mid=(lo+hi)>>1;if(value>=goals[mid])lo=mid+1;else hi=mid;}return lo;}
export function milestoneBonus(mass:number,cleared:number){return {capture:1+.004*goalCount(mass,massGoals),energy:1+.008*goalCount(cleared,objectGoals)};}
