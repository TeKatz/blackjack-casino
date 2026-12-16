// Original vector instruments and portrait. Prebuilt data URLs keep reel copies independent.
const palette = ['#ef8b67','#ffdc78','#c8a4ff','#79ccff'];
const ranks = [...'AKQJ'].map((letter,i)=>`
<path fill="#0b1c28" stroke="${palette[i]}" stroke-width="2" d="M50 6L87 29V71L50 94 13 71V29Z"/>
<path stroke="url(#brass)" fill="none" stroke-width="3" d="M13 44V28L39 12M61 12L87 28V44M87 56V72L61 88M39 88L13 72V56"/>
<text x="50" y="72" text-anchor="middle" fill="${palette[i]}" font-family="Georgia,serif" font-size="66" font-weight="bold">${letter}</text>`);
const art=[...ranks,
`<path fill="url(#iron)" stroke="#9efbeb" stroke-width="3" d="M36 16H64V40Q101 71 65 90H35Q0 71 36 40Z"/>
<path fill="url(#glass)" d="M26 56Q40 49 56 55L74 57Q83 77 64 87H36Q16 76 26 56Z"/>
<path fill="url(#brass)" d="M31 12H69V23H31ZM38 5H62V13H38ZM33 29H67V37H33Z"/>
<path d="M39 40Q18 61 33 76" stroke="white" opacity=".8" stroke-width="4" fill="none"/>
<g fill="#eaff99"><circle cx="48" cy="68" r="6"/><circle cx="62" cy="49" r="4"/><circle cx="60" cy="78" r="3"/></g>`,
`<path fill="url(#bone)" stroke="#ffe2a0" stroke-width="2" d="M31 69Q6 64 15 36Q10 10 47 7Q85 6 84 37Q94 61 69 69L66 83 55 91 37 87Z"/>
<path fill="#271a27" d="M21 39Q27 33 43 42Q46 56 33 58Q19 57 21 39M58 42Q76 31 79 39Q82 57 66 58Q55 56 58 42M50 51L43 66 51 63 57 66ZM32 71Q50 77 67 70L66 75Q48 81 32 75Z"/>
<path fill="none" stroke="#674631" stroke-width="2" d="M55 8L47 20 53 22 46 32M39 69V83M46 70V86M54 70V86M61 69V82"/>
<circle cx="34" cy="48" r="4" fill="#ffb146"/><circle cx="67" cy="48" r="4" fill="#ffb146"/>`,
`<path fill="url(#iron)" d="M9 96L14 76 35 64 29 39 36 16 63 10 77 25 69 66 90 81 95 96Z"/>
<path fill="url(#skin)" stroke="#9fdcb4" d="M27 29L48 13 70 23 73 43 66 70 53 81 39 75 29 57Z"/>
<path fill="#0c1a29" d="M18 60L17 23 26 11 43 5 64 8 81 22 85 60 74 52 67 29 56 24 61 36 41 22 29 32 34 19 24 40 27 52Z"/>
<path fill="#102130" d="M27 39L46 44 43 51 35 50ZM54 44L71 37 66 49 55 51Z"/>
<path fill="#f3ff98" stroke="#91ff87" d="M33 44L43 46Q39 50 33 44M57 46L66 43Q63 49 57 46"/>
<path fill="#103447" d="M50 42L45 59 55 57 50 54ZM35 54L41 61 41 68ZM65 51L57 62 70 56Z"/>
<path stroke="#112235" stroke-width="2" fill="none" d="M40 66L56 64 60 67M57 31L55 39 60 53 56 62 58 74M53 34L60 35M55 54L63 55M53 59L61 61M54 69L61 70"/>
<path fill="url(#brass)" d="M18 88L12 62 30 70 49 96 24 83 32 96ZM52 96L69 73 90 62 81 95 73 84Z"/>`,
`<path d="M37 40Q26 14 42 13L46 38M53 44Q44 13 65 12L70 20Q57 22 65 37" fill="none" stroke="url(#brass)" stroke-width="10"/>
<path d="M51 92C40 79 9 67 12 41Q20 16 48 34Q68 13 84 34C99 59 65 85 51 92Z" fill="url(#blood)" stroke="#ffd28a" stroke-width="3"/>
<path d="M50 33L44 43 54 54 47 66 55 77 51 89M42 37L53 42M44 50L58 46M45 62L59 63M47 75L60 71" fill="none" stroke="#4d132a" stroke-width="3"/>
<path stroke="#fff9ba" stroke-width="3" fill="none" d="M12 56H31L37 49 42 62 52 38 58 67 63 56H86"/>`,
`<ellipse cx="50" cy="50" rx="40" ry="49" fill="url(#aura)"/>
<rect x="28" y="13" width="44" height="73" rx="15" fill="url(#iron)" stroke="#9dfde5" stroke-width="2"/>
<rect x="23" y="23" width="54" height="6" rx="3" fill="url(#brass)" stroke="#40231f"/>
<rect x="23" y="30" width="54" height="6" rx="3" fill="url(#brass)" stroke="#40231f"/>
<rect x="23" y="37" width="54" height="6" rx="3" fill="url(#brass)" stroke="#40231f"/>
<rect x="23" y="44" width="54" height="6" rx="3" fill="url(#brass)" stroke="#40231f"/>
<rect x="23" y="51" width="54" height="6" rx="3" fill="url(#brass)" stroke="#40231f"/>
<rect x="23" y="58" width="54" height="6" rx="3" fill="url(#brass)" stroke="#40231f"/>
<rect x="23" y="65" width="54" height="6" rx="3" fill="url(#brass)" stroke="#40231f"/>
<rect x="23" y="72" width="54" height="6" rx="3" fill="url(#brass)" stroke="#40231f"/>
<path fill="url(#brass)" d="M35 21V10H45V4H55V10H65V21ZM25 84H75L82 94H18Z"/>
<path fill="#f4ffce" stroke="#05ffbf" stroke-width="2" d="M55 17L30 55H48L41 84 70 42H52Z"/>`];
const defs=`<defs><linearGradient id="brass" x2=".22" y2="1"><stop offset="0" stop-color="#fff4b1"/><stop offset="0.16666666666666666" stop-color="#d49248"/><stop offset="0.3333333333333333" stop-color="#7e3827"/><stop offset="0.5" stop-color="#f2bd68"/><stop offset="0.6666666666666666" stop-color="#ffe59e"/><stop offset="0.8333333333333334" stop-color="#98502f"/><stop offset="1" stop-color="#41211f"/></linearGradient><linearGradient id="skin" x2=".22" y2="1"><stop offset="0" stop-color="#d4ffdf"/><stop offset="0.3333333333333333" stop-color="#75cbb9"/><stop offset="0.6666666666666666" stop-color="#255569"/><stop offset="1" stop-color="#142439"/></linearGradient><linearGradient id="iron" x2=".22" y2="1"><stop offset="0" stop-color="#a9ebdc"/><stop offset="0.3333333333333333" stop-color="#43757a"/><stop offset="0.6666666666666666" stop-color="#0f2534"/><stop offset="1" stop-color="#0a111f"/></linearGradient><linearGradient id="blood" x2=".22" y2="1"><stop offset="0" stop-color="#ffead5"/><stop offset="0.3333333333333333" stop-color="#ff647a"/><stop offset="0.6666666666666666" stop-color="#c71b4a"/><stop offset="1" stop-color="#4f0e35"/></linearGradient><linearGradient id="glass" x2=".22" y2="1"><stop offset="0" stop-color="#ffffe3"/><stop offset="0.3333333333333333" stop-color="#7affc3"/><stop offset="0.6666666666666666" stop-color="#02c5a1"/><stop offset="1" stop-color="#064867"/></linearGradient><linearGradient id="bone" x2=".22" y2="1"><stop offset="0" stop-color="#fff8ca"/><stop offset="0.5" stop-color="#e9c481"/><stop offset="1" stop-color="#8e6148"/></linearGradient><radialGradient id="aura"><stop stop-color="#47ffe2"/><stop offset="1" stop-color="#128eb5" stop-opacity="0"/></radialGradient></defs>`;
export const icons=art.map(body=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'+defs+body+'</svg>'));
