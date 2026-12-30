import type {Catalog, Goal, Language, Run} from './protocol';

type Entry = readonly [title: string, help: string];
const journal: Record<Goal, {en: Entry; de: Entry}> = {
  dig: {en: ['Break your first rock', 'Climb down the starter rope with S. Hold the mouse on adjacent rock, or use E + S. R feeds more rope.'],
    de: ['Baue deinen ersten Stein ab', 'Klettere mit S am Startseil hinab. Halte die Maus auf Nachbarfels oder drücke E + S. Mit R legst du Seil nach.']},
  trade: {en: ['Sell your first haul', 'Climb with W and walk west to the trading post. Open it with F or click the building when close.'],
    de: ['Verkaufe deine erste Fracht', 'Klettere mit W hinauf und geh nach Westen zum Handelshaus. Öffne es in der Nähe mit F oder per Klick.']},
  gear: {en: ['Upgrade your equipment', 'The first pickaxe costs 24 dw at the trading post. Sell another haul if you need more.'],
    de: ['Verbessere deine Ausrüstung', 'Die erste Spitzhacke kostet 24 dw im Handelshaus. Verkaufe bei Bedarf eine weitere Fracht.']},
  ore: {en: ['Discover copper or iron', 'Follow the orange and silver veins. Keep two matching ores for the smelter.'],
    de: ['Entdecke Kupfer oder Eisen', 'Folge den orangen und silbernen Adern. Heb zwei Stücke derselben Erzart für den Ofen auf.']},
  solar: {en: ['Install a solar panel', 'Choose an empty fixed bay in Infrastructure at the trading post.'],
    de: ['Installiere ein Solarmodul', 'Wähle unter Infrastruktur im Handelshaus einen freien Solarplatz.']},
  furnace: {en: ['Install the smelter', 'Buy it at the trading post. Its fixed pad is just east of the winch.'],
    de: ['Installiere den Schmelzofen', 'Kaufe ihn im Handelshaus. Sein fester Platz liegt direkt östlich der Winde.']},
  power: {en: ['Deliver 6 kW to the grid', 'Install two panels. Walk up to a disconnected panel and switch it on with F.'],
    de: ['Speise 6 kW ins Netz ein', 'Installiere zwei Module. Tritt an ein abgeschaltetes Modul und schalte es mit F zu.']},
  load: {en: ['Load the first batch', 'Walk to the smelter and press F. A batch takes two matching ores from your pack or warehouse.'],
    de: ['Belade den Ofen zum ersten Mal', 'Geh zum Ofen und drücke F. Eine Charge benötigt zwei gleiche Erze aus Rucksack oder Lager.']},
  smelt: {en: ['Finish the first batch', 'Keep enough panels connected. The finished ingot will be waiting in the warehouse.'],
    de: ['Schließe die erste Charge ab', 'Lass genug Module zugeschaltet. Der fertige Barren wartet im Lager.']},
  ingot: {en: ['Sell your first ingot', 'Sell the finished ingot at the trading post. Copper yields 27 dw and iron 39 dw.'],
    de: ['Verkaufe deinen ersten Barren', 'Verkaufe den fertigen Barren im Handelshaus. Kupfer bringt 27 dw, Eisen 39 dw.']},
  depth: {en: ['Reach the slate caverns', 'Upgrade your winch to extend shafts. Clear new tunnels or follow the natural caves.'],
    de: ['Erreiche die Schieferhöhlen', 'Verbessere die Seilwinde für tiefere Schächte. Grabe neue Stollen oder folge natürlichen Höhlen.']},
  heart: {en: ['Find the Lantern Heart', 'Look for the amber glow in the deepest cavern.'],
    de: ['Finde das Laternenherz', 'Achte in der tiefsten Höhle auf das bernsteinfarbene Leuchten.']},
  complete: {en: ['Lantern Heart recovered', 'Lantern Ridge is yours to keep exploring.'],
    de: ['Laternenherz geborgen', 'Du kannst den Laternenkamm weiter erkunden.']},
};

export function currentGoal(run: Run, catalog: Catalog, language: Language) {
  const [title, help] = journal[run.goal][language];
  const count = Object.keys(journal).indexOf(run.goal);
  const progress = run.goal === 'power' ? `${run.power} / 6 kW`
    : run.goal === 'depth' ? `${run.maxDepth} / ${catalog.lowerCavernDepth} m`
    : run.goal === 'gear' ? `${run.credits} / ${catalog.pickPrices[0]} dw`
    : run.goal === 'solar' ? `${run.credits} / ${catalog.solarPrice} dw`
    : run.goal === 'furnace' ? `${run.credits} / ${catalog.furnacePrice} dw` : '';
  return {title, help, count, progress};
}
