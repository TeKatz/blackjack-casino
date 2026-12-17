export const themes=[
 {light:'#e6c28a',mid:'#857357',dark:'#262c38',en:'Steel & Resolve',de:'Stahl & Entschlossenheit'},
 {light:'#8bd7b0',mid:'#477b68',dark:'#172e30',en:'Venom & Shadows',de:'Gift & Schatten'},
 {light:'#c3a9ff',mid:'#7565ad',dark:'#29233f',en:'Stars & Sorcery',de:'Sterne & Magie'},
 {light:'#efb46f',mid:'#a57043',dark:'#392d27',en:'Glass & Transmutation',de:'Glas & Transmutation'},
] as const;
export function Icon({kind}:{kind:string}){
 const paths:Record<string,string>={blade:'M18 3H21V6L9 18 6 15Z M4 13 11 20M7 17 3 21',shield:'M12 2 21 6V12Q21 19 12 22 3 19 3 12V6Z M12 6V18',heart:'M12 21 3 12C-1 6 6 0 12 7 18 0 25 6 21 12Z',flask:'M9 2H15M10 2V9L4 18Q3 22 8 22H16Q21 22 20 18L14 9V2M7 15H17',spark:'M12 2 14 9 22 12 14 15 12 22 10 15 2 12 10 9Z',cards:'M4 5 15 2 20 18 9 21Z M4 8 2 20 13 23',flame:'M12 2Q17 8 15 12 19 10 20 15 21 22 12 22 3 22 4 15 6 9 12 2Z',moon:'M17 3A9 9 0 1 0 21 17Q9 20 10 9 11 5 17 3Z',eye:'M2 12Q12 1 22 12 12 23 2 12Z M12 8A4 4 0 1 0 12 16 4 4 0 1 0 12 8',coin:'M12 2A10 10 0 1 0 12 22 10 10 0 1 0 12 2M12 6 16 12 12 18 8 12Z',crown:'M3 5 7 12 12 3 17 12 21 5 19 20H5Z M5 17H19',map:'M3 4 9 2 15 5 21 3V20L15 22 9 19 3 21Z M9 2V19M15 5V22'};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind]??paths.spark}/></svg>;
}
