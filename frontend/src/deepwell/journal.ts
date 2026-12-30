import {defaults,keyName} from './controls';
import type {Action,Bindings} from './controls';
import {goalIds} from './protocol';
import type {Catalog, Goal, Language, Run} from './protocol';

type Entry = readonly [title: string, help: string];
const journal: Record<Goal, {en: Entry; de: Entry}> = {
  walk: {en: ['Find your footing', 'Walk with {left} or {right}. {jump} jumps. The winch marks the starter shaft.'], de: ['Mach die ersten Schritte', 'Laufe mit {left} oder {right}. Mit {jump} springst du. Die Winde markiert den Startschacht.']},
  rope: {en: ['Extend the starter rope', 'At the rope, press {winch} to feed more line. Climb with {up} and {down}.'], de: ['Verlängere das Startseil', 'Drücke am Seil {winch}, um Seil nachzulegen. Mit {up} und {down} kletterst du.']},
  dig: {en: ['Break your first rock', 'Climb down the starter rope with {down}. Hold the mouse on adjacent rock, or use {dig} + {down}. {winch} feeds more rope.'],
    de: ['Baue deinen ersten Stein ab', 'Klettere mit {down} am Startseil hinab. Halte die Maus auf Nachbarfels oder drücke {dig} + {down}. Mit {winch} legst du Seil nach.']},
  trade: {en: ['Sell your first haul', 'Climb with {up} and walk west to the trading post. Open it with {interact} or click the building when close.'],
    de: ['Verkaufe deine erste Fracht', 'Klettere mit {up} hinauf und geh nach Westen zum Handelshaus. Öffne es mit {interact} oder per Klick.']},
  gear: {en: ['Upgrade your equipment', 'The first pickaxe costs 24 dw at the trading post. Sell another haul if you need more.'],
    de: ['Verbessere deine Ausrüstung', 'Die erste Spitzhacke kostet 24 dw im Handelshaus. Verkaufe bei Bedarf eine weitere Fracht.']},
  ore: {en: ['Discover your first copper vein', 'Follow the orange seam near the starter shaft. Keep two copper ore for the smelter.'],
    de: ['Entdecke deine erste Kupferader', 'Folge der orangen Ader beim Startschacht. Heb zwei Kupfererz für den Ofen auf.']},
  solar: {en: ['Install a solar panel', 'Choose an empty fixed bay in Infrastructure at the trading post.'],
    de: ['Installiere ein Solarmodul', 'Wähle unter Infrastruktur im Handelshaus einen freien Solarplatz.']},
  furnace: {en: ['Install the smelter', 'Buy it at the trading post. Its fixed pad is just east of the winch.'],
    de: ['Installiere den Schmelzofen', 'Kaufe ihn im Handelshaus. Sein fester Platz liegt direkt östlich der Winde.']},
  power: {en: ['Deliver 6 kW to the grid', 'Install two panels. Walk up to a disconnected panel and switch it on with {interact}.'],
    de: ['Speise 6 kW ins Netz ein', 'Installiere zwei Module. Tritt an ein abgeschaltetes Modul und schalte es mit {interact} zu.']},
  load: {en: ['Load the first batch', 'Walk to the smelter and press {interact}. A batch takes two matching ores from your pack or warehouse.'],
    de: ['Belade den Ofen zum ersten Mal', 'Geh zum Ofen und drücke {interact}. Eine Charge benötigt zwei gleiche Erze aus Rucksack oder Lager.']},
  smelt: {en: ['Finish the first batch', 'Keep enough panels connected. The finished ingot will be waiting in the warehouse.'],
    de: ['Schließe die erste Charge ab', 'Lass genug Module zugeschaltet. Der fertige Barren wartet im Lager.']},
  ingot: {en: ['Sell your first ingot', 'Sell the finished ingot at the trading post. Copper yields 27 dw and iron 39 dw.'],
    de: ['Verkaufe deinen ersten Barren', 'Verkaufe den fertigen Barren im Handelshaus. Kupfer bringt 27 dw, Eisen 39 dw.']},
  depth: {en: ['Reach the slate caverns', 'Upgrade your winch to extend shafts. Clear new tunnels or follow the natural caves.'],
    de: ['Erreiche die Schieferhöhlen', 'Verbessere die Seilwinde für tiefere Schächte. Grabe neue Stollen oder folge natürlichen Höhlen.']},
  heart: {en: ['Find the Lantern Heart', 'Look for the amber glow in the old cavern around 53 m.'],
    de: ['Finde das Laternenherz', 'Achte in der alten Höhle bei etwa 53 m auf das bernsteinfarbene Leuchten.']},
  'find-depot': {en: ['Survey the old supply station', 'Turn west into the side chamber by the Lantern Heart. Press {interact} beside the ruin.'], de: ['Finde die alte Versorgungsstation', 'Biege am Laternenherz nach Westen in die Seitenkammer ab. Drücke {interact} an der Ruine.']},
  'restore-depot': {en: ['Restore the first station', 'Bring 8 stone, a copper bar and an iron bar. Repairs add a charger and more rope.'], de: ['Repariere die erste Station', 'Bringe 8 Gestein, einen Kupfer- und einen Eisenbarren. Die Station liefert Strom und zusätzliches Seil.']},
  wire: {en: ['Wind the drill coils', 'Use the workshop at 11 on the surface or at a restored station. One copper bar makes a winding.'], de: ['Fertige Kupferwicklungen', 'Nutze die Werkbank an der Oberfläche bei Spalte 11 oder an einer reparierten Station. Ein Kupferbarren ergibt eine Wicklung.']},
  cell: {en: ['Build a power cell', 'Combine a copper winding and an iron bar at the bench.'], de: ['Baue eine Akkuzelle', 'Verarbeite eine Kupferwicklung und einen Eisenbarren an der Werkbank.']},
  drill: {en: ['Assemble the laser drill', 'Use a cell, a spare winding and an iron bar. Press {tool} to swap tools.'], de: ['Baue den Laserbohrer', 'Du brauchst eine Zelle, eine weitere Wicklung und einen Eisenbarren. Mit {tool} wechselst du das Werkzeug.']},
  bind: {en: ['Bind the Lantern Heart', 'Fit the unique Heart at a workshop. It adds battery capacity and reduces draw.'], de: ['Setze das Laternenherz ein', 'Setze den einmaligen Fund an einer Werkbank ein. Er vergrößert den Akku und senkt den Verbrauch.']},
  'lower-depot': {en: ['Open the basalt fault', 'Follow the fault beneath the old cavern. Bring 3 basalt, a winding and an iron bar to repair the lower station.'], de: ['Öffne den Basaltschacht', 'Folge dem Schacht unter der alten Höhle. Für die Tiefenstation brauchst du 3 Basalt, eine Wicklung und einen Eisenbarren.']},
  relic: {en: ['Recover the survey relic', 'Follow the lower shaft into the violet vault. Save charge for the dense seals.'], de: ['Birg das Vermessungsrelikt', 'Folge dem Tiefenschacht bis zur violetten Kammer. Spare Ladung für die dichten Sperrschichten.']},
  survey: {en: ['Calibrate the survey beacon', 'Use two violet crystals and a copper winding at a workshop.'], de: ['Kalibriere die Vermessungsbake', 'Verwende zwei Violettkristalle und eine Kupferwicklung an der Werkbank.']},
  'find-works':{en:['Find the haulage works','The beacon opened the lower seam. Follow the shaft beneath the violet vault to 130 m.'],
    de:['Finde das Förderwerk','Die Bake öffnet den tieferen Stollen. Folge dem Schacht unter der Violettkammer bis 130 m.']},
  'find-quartz':{en:['Sample the quartz seams','Use the existing laser on the pale veins in the old works galleries around 120–145 m.'],
    de:['Fördere Quarz','Nutze den vorhandenen Laser an hellen Adern im alten Stollen bei etwa 120–145 m.']},
  'find-nickel':{en:['Sample the nickel seams','Look beside the main shaft near 125 m. Keep at least two ore for each ingot.'],
    de:['Fördere Nickelerz','Suche neben dem Hauptschacht bei etwa 125 m. Heb mindestens zwei Erz je Barren auf.']},
  'build-separator':{en:['Install the ore separator','Find its pad at 130 m. Bring one iron ingot, one winding and 44 dw. It uses 4 kW.'],
    de:['Installiere den Aufbereiter','Sein Platz liegt bei 130 m. Bring einen Eisenbarren, eine Kupferwicklung und 44 dw mit. Der Aufbereiter benötigt 4 kW.']},
  'build-furnace':{en:['Upgrade the surface smelter','At the smelter pad, use two iron ingots, one copper ingot and 62 dw. Nickel needs three solar panels (7 kW required).'],
    de:['Baue den Schmelzofen aus','Nutze am Ofen zwei Eisenbarren, einen Kupferbarren und 62 dw. Für Nickel brauchst du drei Solarmodule (7 kW Bedarf).']},
  'make-alloy':{en:['Make an alloy plate','Smelt two nickel ore, then combine a nickel and an iron ingot at a workshop.'],
    de:['Fertige eine Legierungsplatte','Schmilz zwei Nickelerz und kombiniere dann einen Nickel- und einen Eisenbarren an der Werkbank.']},
  'make-cable':{en:['Make insulated cable','Process two quartz into an insulator, then combine it with a copper winding.'],
    de:['Fertige isoliertes Kabel','Verarbeite zwei Quarz zu einem Isolator und kombiniere ihn mit einer Kupferwicklung.']},
  'repair-works':{en:['Restore the haulage works','Bring two insulated cables, an alloy plate and a power cell to the distributor at 130 m.'],
    de:['Repariere das Förderwerk','Bring zwei isolierte Kabel, eine Legierungsplatte und eine Akkuzelle zum Verteiler bei 130 m.']},
  'repair-oil-depot':{en:['Restore the oil depot','Follow the rope to 175 m. Bring two alloy plates, two insulated cables, a power cell and six basalt.'],
    de:['Repariere die Ölstation','Folge dem Seil bis 175 m. Bring zwei Legierungsplatten, zwei isolierte Kabel, eine Akkuzelle und sechs Basalt.']},
  'find-oil':{en:['Extract the first crude oil','Drill the oily shale beneath the station. Leave reserve in the ground for later runs.'],
    de:['Fördere das erste Rohöl','Bohre ölhaltigen Schiefer unter der Station. Lass Vorräte für weitere Touren zurück.']},
  'refine-fuel':{en:['Refine your first fuel','Install the refinery with an iron ingot, a copper ingot and 35 dw. Load two crude oil and supply 6 kW.'],
    de:['Raffiniere den ersten Brennstoff','Installiere die Raffinerie mit einem Eisenbarren, einem Kupferbarren und 35 dw. Nutze zwei Rohöl und 6 kW.']},
  'run-generator':{en:['Put the oil generator under load','Bring an iron ingot, a winding and 45 dw to the generator pad. Fill its tank and run a load that exceeds solar.'],
    de:['Betreibe den Ölgenerator unter Last','Bring einen Eisenbarren, eine Wicklung und 45 dw zum Generator. Fülle den Tank und starte einen Verbraucher bei zu wenig Solarstrom.']},
  'ride-lift':{en:['Ride the shaft lift','Use a lift terminal and choose a previously connected destination. The active lift needs 3 kW.'],
    de:['Fahre mit dem Schachtlift','Wähle am Liftterminal ein erschlossenes Ziel. Der fahrende Lift benötigt 3 kW.']},
  'focus-ii':{en:['Craft Laser Focus II','Restore the works and oil depot and install a generator. At a workshop use two alloy plates, two insulated cables and one power cell.'],
    de:['Baue Laserfokus II','Repariere Förderwerk und Ölstation und installiere einen Generator. An der Werkbank benötigst du zwei Legierungsplatten, zwei isolierte Kabel und eine Akkuzelle.']},
  'deep-crystal':{en:['Enter the Crystal Ravine','Equip the drill and open the hard seam beneath the oil shaft at 196 m. The first turquoise veins are beside the shaft.'],
    de:['Erschließe die Kristallschlucht','Rüste den Bohrer aus und öffne die Hartgesteinssperre unter dem Ölschacht bei 196 m. Die ersten türkisfarbenen Adern liegen am Schacht.']},
  'refine-crystal':{en:['Refine two crystals','Use the separator at the haulage works. Each batch takes two Deep Crystal, 12 seconds and 4 kW.'],
    de:['Veredle zwei Kristalle','Nutze den Aufbereiter im Förderwerk. Jede Charge benötigt zwei Tiefenkristalle, 12 Sekunden und 4 kW.']},
  'repair-lab':{en:['Restore the Depths Laboratory','Take the west gallery at 232 m. Bring two plates, three insulators, a cell and two refined crystals.'],
    de:['Repariere das Tiefenlabor','Biege bei 232 m nach Westen ab. Bring zwei Legierungsplatten, drei Isolatoren, eine Akkuzelle und zwei veredelte Kristalle.']},
  'thermal-ore':{en:['Sample the Thermal Zone','Open the seam below the lab at 241 m. Collect warm ore beside the main shaft.'],
    de:['Fördere Thermal­erz','Öffne die Sperre unter dem Labor bei 241 m. Sammle das warme Erz am Hauptschacht.']},
  'thermal-lens':{en:['Recover the Thermal Lens','Enter the west chamber near 268 m. The lens is a unique find and needs no backpack slot.'],
    de:['Birg die Thermallinse','Betritt die Westkammer bei etwa 268 m. Die Linse ist ein einmaliger Fund und braucht keinen Rucksackplatz.']},
  'core-distributor':{en:['Install the energy distributor','Reach the core chamber east of the shaft at 285 m and fit the distributor at the core.'],
    de:['Setze den Energieverteiler ein','Geh bei 285 m östlich des Schachts in die Kernkammer und setze den Verteiler am Kern ein.']},
  'core-resonance':{en:['Install the resonance focus','Bring two refined crystals and the recovered Thermal Lens to the core.'],
    de:['Setze den Resonanzfokus ein','Bring zwei veredelte Kristalle und die geborgene Thermallinse zum Kern.']},
  'core-cooling':{en:['Install the cooling module','At a workshop make two ceramic from four thermal ore and two insulators. Fit them with one plate at the core.'],
    de:['Setze das Kühlmodul ein','Fertige an der Werkbank aus vier Thermalerz und zwei Isolatoren zwei Keramikteile. Setze sie mit einer Platte am Kern ein.']},
  'core-start':{en:['Bring the core online','At the core free up 6 kW for three seconds. Pause other machines if needed. Two solar panels are enough.'],
    de:['Aktiviere den Kern','Halte am Kern drei Sekunden lang 6 kW frei. Pausiere bei Bedarf andere Maschinen. Zwei Solarmodule genügen.']},
  complete: {en: ['Lantern Ridge expedition complete','The geothermal core supplies 24 kW. Continue exploring your mine.'],
    de: ['Laternenkamm-Expedition abgeschlossen','Der Geothermiekern liefert 24 kW. Du kannst deine Mine weiter erkunden.']},
};

export function journalEntry(id: Goal, language: Language, bindings: Bindings = defaults) {
  const [title, help] = journal[id][language];
  return [title, help.replace(/\{([a-z]+)\}/g, (_, action: Action) => keyName(bindings[action],language))] as const;
}

export function currentGoal(run: Run, catalog: Catalog, language: Language, bindings: Bindings) {
  const [title, help] = journalEntry(run.goal, language, bindings);
  const count = goalIds.indexOf(run.goal);
  const progress = run.goal === 'core-start' && run.depths.starting ? `${(run.depths.activationTicks/catalog.ticksPerSecond).toFixed(1)} / ${catalog.coreDuration/catalog.ticksPerSecond} s`
    : run.goal === 'power' ? `${run.power} / 6 kW`
    : run.goal === 'depth' ? `${run.maxDepth} / ${catalog.lowerCavernDepth} m`
    : run.goal === 'gear' ? `${run.credits} / ${catalog.pickPrices[0]} dw`
    : run.goal === 'solar' ? `${run.credits} / ${catalog.solarPrice} dw`
    : run.goal === 'furnace' ? `${run.credits} / ${catalog.furnacePrice} dw` : '';
  const fraction = run.goal === 'core-start' ? run.depths.activationTicks/catalog.coreDuration : run.goal === 'power' ? run.power / 6
    : run.goal === 'depth' ? run.maxDepth / catalog.lowerCavernDepth
    : run.goal === 'gear' ? run.credits / catalog.pickPrices[0]
    : run.goal === 'solar' ? run.credits / catalog.solarPrice
    : run.goal === 'furnace' ? run.credits / catalog.furnacePrice : 0;
  return {title, help, count, progress, fraction:Math.min(1,fraction)};
}
