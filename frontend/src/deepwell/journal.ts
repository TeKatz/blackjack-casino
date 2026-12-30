import {goalIds} from './protocol';
import type {Catalog, Goal, Language, Run} from './protocol';

type Entry = readonly [title: string, help: string];
const journal: Record<Goal, {en: Entry; de: Entry}> = {
  walk: {en: ['Find your footing', 'Walk with A or D. Space jumps. The winch marks the starter shaft.'], de: ['Mach die ersten Schritte', 'Laufe mit A oder D. Mit der Leertaste springst du. Die Winde markiert den Startschacht.']},
  rope: {en: ['Extend the starter rope', 'At the rope, press R to feed more line. Use W and S to climb.'], de: ['Verlängere das Startseil', 'Drücke am Seil R, um Seil nachzulegen. Mit W und S kletterst du.']},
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
  heart: {en: ['Find the Lantern Heart', 'Look for the amber glow in the old cavern around 53 m.'],
    de: ['Finde das Laternenherz', 'Achte in der alten Höhle bei etwa 53 m auf das bernsteinfarbene Leuchten.']},
  'find-depot': {en: ['Survey the old supply station', 'Explore the west side of the Lantern Heart chamber. Press F beside the ruin.'], de: ['Finde die alte Versorgungsstation', 'Erkunde die Westseite der Laternenherz-Höhle. Drücke F an der Ruine.']},
  'restore-depot': {en: ['Restore the first station', 'Bring 8 stone, a copper bar and an iron bar. Repairs add a charger and more rope.'], de: ['Repariere die erste Station', 'Bringe 8 Gestein, einen Kupfer- und einen Eisenbarren. Die Station liefert Strom und zusätzliches Seil.']},
  wire: {en: ['Wind the drill coils', 'Use the workshop at 11 on the surface or at a restored station. One copper bar makes a winding.'], de: ['Fertige Kupferwicklungen', 'Nutze die Werkbank an der Oberfläche bei Spalte 11 oder an einer reparierten Station. Ein Kupferbarren ergibt eine Wicklung.']},
  cell: {en: ['Build a power cell', 'Combine a copper winding and an iron bar at the bench.'], de: ['Baue eine Akkuzelle', 'Verarbeite eine Kupferwicklung und einen Eisenbarren an der Werkbank.']},
  drill: {en: ['Assemble the laser drill', 'Use a cell, a spare winding and an iron bar. Press L to swap tools.'], de: ['Baue den Laserbohrer', 'Du brauchst eine Zelle, eine weitere Wicklung und einen Eisenbarren. Mit L wechselst du das Werkzeug.']},
  bind: {en: ['Bind the Lantern Heart', 'Fit the unique Heart at a workshop. It adds battery capacity and reduces draw.'], de: ['Setze das Laternenherz ein', 'Setze den einmaligen Fund an einer Werkbank ein. Er vergrößert den Akku und senkt den Verbrauch.']},
  'lower-depot': {en: ['Open the basalt fault', 'Follow the fault beneath the old cavern. Bring 3 basalt, a winding and an iron bar to repair the lower station.'], de: ['Öffne den Basaltschacht', 'Folge dem Schacht unter der alten Höhle. Für die Tiefenstation brauchst du 3 Basalt, eine Wicklung und einen Eisenbarren.']},
  relic: {en: ['Recover the survey relic', 'Follow the lower shaft into the violet vault. Save charge for the dense seals.'], de: ['Birg das Vermessungsrelikt', 'Folge dem Tiefenschacht bis zur violetten Kammer. Spare Ladung für die dichten Sperrschichten.']},
  survey: {en: ['Calibrate the survey beacon', 'Use two violet crystals and a copper winding at a workshop.'], de: ['Kalibriere die Vermessungsbake', 'Verwende zwei Violettkristalle und eine Kupferwicklung an der Werkbank.']},
  complete: {en: ['Deep survey commissioned', 'The beacon opens the next survey. Your shafts and stations remain available.'],
    de: ['Tiefenvermessung vorbereitet', 'Die Bake ist bereit für die nächste Vermessung. Deine Schächte und Stationen bleiben verfügbar.']},
};

export function journalEntry(id: Goal, language: Language) { return journal[id][language]; }

export function currentGoal(run: Run, catalog: Catalog, language: Language) {
  const [title, help] = journal[run.goal][language];
  const count = goalIds.indexOf(run.goal);
  const progress = run.goal === 'power' ? `${run.power} / 6 kW`
    : run.goal === 'depth' ? `${run.maxDepth} / ${catalog.lowerCavernDepth} m`
    : run.goal === 'gear' ? `${run.credits} / ${catalog.pickPrices[0]} dw`
    : run.goal === 'solar' ? `${run.credits} / ${catalog.solarPrice} dw`
    : run.goal === 'furnace' ? `${run.credits} / ${catalog.furnacePrice} dw` : '';
  return {title, help, count, progress};
}
