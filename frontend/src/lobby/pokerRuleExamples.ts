// Values use the native 0..51 encoding: clubs, diamonds, hearts, spades.
export const pokerRuleExamples=[
 {name:'Royal flush',de:'Royal Flush',category:8,cards:[47,48,49,50,51],en:'Ten through ace, all in the same suit. The highest possible straight flush.',descDe:'Zehn bis Ass in derselben Farbe. Der höchste mögliche Straight Flush.'},
 {name:'Straight flush',de:'Straight Flush',category:8,cards:[13,14,15,16,17],en:'Five consecutive ranks in one suit.',descDe:'Fünf aufeinanderfolgende Werte derselben Farbe.'},
 {name:'Four of a kind',de:'Vierling',category:7,cards:[10,23,36,49,2],en:'Four cards of the same rank, plus one kicker.',descDe:'Vier Karten desselben Werts und eine Beikarte.'},
 {name:'Full house',de:'Full House',category:6,cards:[12,25,38,7,46],en:'Three cards of one rank and two of another.',descDe:'Drei Karten eines Werts und zwei eines anderen.'},
 {name:'Flush',de:'Flush',category:5,cards:[26,29,33,36,38],en:'Five cards in the same suit, not consecutive.',descDe:'Fünf Karten derselben Farbe, nicht in Folge.'},
 {name:'Straight',de:'Straße',category:4,cards:[4,18,32,46,8],en:'Five consecutive ranks in mixed suits. An ace can also be low (A–5).',descDe:'Fünf aufeinanderfolgende Werte in gemischten Farben. Das Ass kann auch tief zählen (A–5).'},
 {name:'Three of a kind',de:'Drilling',category:3,cards:[5,18,31,50,9],en:'Three cards of one rank and two different kickers.',descDe:'Drei Karten eines Werts und zwei unterschiedliche Beikarten.'},
 {name:'Two pair',de:'Zwei Paare',category:2,cards:[11,24,6,32,1],en:'Two different pairs and one kicker.',descDe:'Zwei unterschiedliche Paare und eine Beikarte.'},
 {name:'One pair',de:'Ein Paar',category:1,cards:[9,22,7,19,42],en:'Two cards of the same rank and three different kickers.',descDe:'Zwei Karten desselben Werts und drei unterschiedliche Beikarten.'},
 {name:'High card',de:'High Card',category:0,cards:[12,23,32,43,1],en:'No other combination; highest card and then kickers decide.',descDe:'Keine andere Kombination; die höchste Karte und danach die Beikarten entscheiden.'}
] as const;
