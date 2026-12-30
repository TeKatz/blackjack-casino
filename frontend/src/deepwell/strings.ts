import type {Language, Notice} from './protocol';

const labels: Record<string, [string, string]> = {
  basalt: ['Basalt','Basalt'], granite: ['Granite','Granit'], obsidian: ['Obsidian','Obsidian'], bedrock: ['Dense bedrock','Dichtes Grundgestein'],
  jade: ['Green crystal','Grünkristall'], violet: ['Violet crystal','Violettkristall'],
  wire: ['Copper winding','Kupferwicklung'], cell: ['Power cell','Akkuzelle'], drill: ['Laser drill','Laserbohrer'],
  range: ['Focusing lens','Fokuslinse'], battery: ['Battery rack','Akkufach'], efficiency: ['Pulse regulator','Pulsregler'],
  speed: ['Emitter cycle','Emittertakt'], heart: ['Lantern Heart core','Laternenherz-Kern'], survey: ['Survey beacon','Vermessungsbake'],

  soil: ['Earth', 'Erde'], stone: ['Stone', 'Gestein'], slate: ['Slate', 'Schiefer'],
  coal: ['Coal', 'Kohle'], copper: ['Copper ore', 'Kupfererz'], iron: ['Iron ore', 'Eisenerz'],
  copperBar: ['Copper ingot', 'Kupferbarren'], ironBar: ['Iron ingot', 'Eisenbarren'],
  storage: ['Crafting storage','Werkstofflager'],
  pick: ['Pickaxe', 'Spitzhacke'], pack: ['Backpack', 'Rucksack'], winch: ['Winch', 'Seilwinde'],
  solar: ['Solar panel', 'Solarmodul'], furnace: ['Smelter', 'Schmelzofen'],
};
export function itemName(id: string | null, language: Language) {
  return id === null ? '' : labels[id]?.[language === 'de' ? 1 : 0] ?? id;
}

const purposes: Record<string, [string,string]> = {
  pick: ['Break surface and slate rock faster.','Bricht oberflächennahes Gestein und Schiefer schneller.'],
  pack: ['Carry more mined resources and components.','Trage mehr Rohstoffe und Bauteile.'],
  winch: ['Extend shafts with more deployable rope.','Erschließe tiefere Schächte mit mehr auslegbarem Seil.'],
  storage: ['Hold more bars and components between trips.','Lagere mehr Barren und Teile zwischen Touren.'],
  soil: ['Common spoil. Sell it to fund your first equipment.','Häufiger Abraum für den ersten Verkauf.'],
  stone: ['Braces the first supply station.','Stützt die erste Versorgungsstation beim Wiederaufbau.'],
  slate: ['Trade this rock from the old galleries.','Handelsgestein aus den alten Stollen.'],
  coal: ['Trade this seam material for supplies.','Verkaufe Kohle für neue Vorräte.'],
  copper: ['Smelt two ore into one copper ingot.','Schmilzt paarweise zu Kupferbarren.'],
  iron: ['Smelt two ore into one iron ingot.','Schmilzt paarweise zu Eisenbarren.'],
  copperBar: ['Build windings, focus lenses and the first station.','Für Wicklungen, Fokuslinsen und die erste Station.'],
  ironBar: ['Build the laser drill, power cells and station repairs.','Für Laserbohrer, Akkuzellen und Stationsreparaturen.'],
  wire: ['Connects the cell, drill, repairs and beacon.','Verbindet Akkuzelle, Bohrer, Stationen und Bake.'],
  cell: ['Powers a new drill or expands its battery rack.','Versorgt einen neuen Bohrer oder erweitert sein Akkufach.'],
  basalt: ['Rebuilds the lower supply station.','Für den Wiederaufbau der Tiefenstation.'],
  granite: ['Deep rock with a higher raw trade value.','Tiefengestein mit höherem Rohstoffwert.'],
  obsidian: ['Hard rock to trade from the violet galleries.','Hartes Handelsgestein aus den violetten Stollen.'],
  bedrock: ['Dense, valuable rock from the deepest shafts.','Dichtes, wertvolles Gestein aus den tiefsten Schächten.'],
  jade: ['Calibrates pulse regulators and faster emitters.','Für Pulsregler und schnellere Emitter.'],
  violet: ['Calibrates the survey beacon.','Zur Kalibrierung der Vermessungsbake.'],
  drill: ['Cuts hard rock and crystals on stored charge.','Schneidet Hartgestein und Kristalle mit Akkuladung.'],
  heart: ['Binds the unique find to your drill.','Verbindet den einmaligen Fund mit deinem Bohrer.'],
  range: ['Focuses the beam on more distant rock.','Bündelt den Strahl auf weiter entfernten Fels.'],
  battery: ['Adds a bank of cells for longer trips.','Erweitert den Akku für längere Ausflüge.'],
  efficiency: ['Reduces charge used per drilling tick.','Senkt den Verbrauch pro Bohrtakt.'],
  speed: ['Removes more rock per drilling tick.','Trägt pro Bohrtakt mehr Gestein ab.'],
  survey: ['Finishes the lower expedition using the violet relic.','Schließt die Tiefenexpedition mit dem violetten Relikt ab.'],
};
export function itemPurpose(id: string, language: Language) {
  return purposes[id]?.[language === 'de' ? 1 : 0] ?? '';
}

export function noticeText(notice: Notice, language: Language) {
  const name = itemName(notice.item, language);
  const n = notice.amount;
  const messages: Record<string, [string, string]> = {
    mined: [`+1 ${name}`, `+1 ${name}`],
    'pack-full': ['Backpack full. Sell or unload at the station.', 'Rucksack voll. Verkaufe oder entlade an der Station.'],
    'no-target': ['Aim at an adjacent rock face.', 'Visiere eine angrenzende Felswand an.'],
    'rope-empty': ['All rope is deployed. The station sells longer winches.', 'Das Seil ist ausgelegt. An der Station gibt es längere Winden.'],
    'rope-on': ['Winch feeds rope as you climb or dig along a cleared shaft.', 'Die Winde legt beim Klettern oder Graben Seil im freien Schacht aus.'],
    'rope-off': ['Winch feed off. Existing ropes stay in place.', 'Seilvorschub aus. Ausgelegte Seile bleiben hängen.'],
    rescued: ['Winched back to the station. Your cargo is intact.', 'Zur Station zurückgeholt. Deine Fracht ist vollständig.'],
    discovered: ['You found the Lantern Heart.', 'Du hast das Laternenherz gefunden.'],
    sold: [`Sale complete · +${n} dw`, `Verkauf abgeschlossen · +${n} dw`],
    bought: [`${name} installed · −${n} dw`, `${name} installiert · −${n} dw`],
    started: [`Furnace loaded with ${n} × ${name}.`, `Ofen mit ${n} × ${name} beladen.`],
    produced: [`+1 ${name} in the warehouse.`, `+1 ${name} im Lager.`],
    'solar-on': ['Panel connected to the grid.', 'Modul ans Stromnetz angeschlossen.'],
    'solar-off': ['Panel disconnected.', 'Modul abgeschaltet.'],
    'short-funds': [`You need ${n} more dw.`, `Dir fehlen ${n} dw.`],
    'short-ore': [`This recipe needs ${n} × ${name}.`, `Dieses Rezept benötigt ${n} × ${name}.`],
    'surface-rock': ['Use the starter shaft under the winch.', 'Nutze den Startschacht unter der Winde.'],
    'hard-rock': ['Hard rock. Equip the laser drill.', 'Hartes Gestein. Rüste den Laserbohrer aus.'],
    'out-of-reach': ['Aim at a reachable rock face in a straight line.', 'Visiere erreichbaren Fels in gerader Linie an.'],
    'empty-drill': ['Drill empty. Approach a powered charging pylon.', 'Bohrer leer. Geh zu einer aktiven Ladesäule.'],
    'drill-on': ['Laser drill equipped.', 'Laserbohrer ausgerüstet.'],
    'pick-on': ['Pickaxe equipped.', 'Spitzhacke ausgerüstet.'],
    'near-depot': ['Approach the supply station.', 'Geh zur Versorgungsstation.'],
    'near-workshop': ['Approach an unlocked workshop.', 'Geh zu einer freigeschalteten Werkbank.'],
    'missing-parts': [`Missing ${n} × ${name}.`, `Es fehlen ${n} × ${name}.`],
    'depot-found': ['Supply station discovered.', 'Versorgungsstation entdeckt.'],
    repaired: ['Supply station restored. Charging and rescue available.', 'Versorgungsstation repariert. Laden und Rückkehr verfügbar.'],
    fabricated: [`${name} built.`, `${name} gebaut.`],
    'relic-found': ['Violet survey relic recovered.', 'Violettes Vermessungsrelikt geborgen.'],
    'rescued-depot': ['Returned to the restored supply station with your cargo.', 'Mit deiner Fracht zur reparierten Versorgungsstation zurückgekehrt.'],
    'storage-full': ['Crafting storage is full.', 'Das Werkstofflager ist voll.'],
    'processed-only': ['Only ingots and crafted parts can be stored.', 'Nur Barren und gefertigte Teile können eingelagert werden.'],
    'nothing-to-transfer': ['No units available to transfer.', 'Keine Stücke zum Umlagern verfügbar.'],
    stored: [`${n} × ${name} deposited.`, `${n} × ${name} eingelagert.`],
    withdrawn: [`${n} × ${name} moved to the backpack.`, `${n} × ${name} in den Rucksack entnommen.`],
    'stock-full': ['Warehouse space for this item is full.', 'Das Lager ist für dieses Material voll.'],
    'near-shop': ['Walk up to the trading post to trade or buy.', 'Geh zum Handelshaus, um zu verkaufen oder zu kaufen.'],
    'near-furnace': ['Walk up to the installed smelter.', 'Geh zum installierten Schmelzofen.'],
    'near-solar': ['Walk up to that solar panel.', 'Geh zu diesem Solarmodul.'],
    locked: ['Follow the current journal goal to unlock this installation.', 'Folge dem aktuellen Journalziel, um die Anlage freizuschalten.'],
    'station-only': ['Return to the surface to use the station.', 'Kehre für die Station an die Oberfläche zurück.'],
    'nothing-to-sell': ['There is no stock to sell.', 'Es gibt keinen Bestand zum Verkaufen.'],
    'invalid-slot': ['Choose a panel already installed in that bay.', 'Wähle ein installiertes Modul.'],
    unavailable: ['That upgrade or bay is already occupied.', 'Dieses Upgrade oder dieser Platz ist bereits belegt.'],
    busy: ['The smelter already has a batch.', 'Im Schmelzofen liegt bereits eine Charge.'],
    'no-furnace': ['Install the smelter first.', 'Installiere zuerst den Schmelzofen.'],
    'no-recipe': ['Choose a smelting recipe.', 'Wähle ein Schmelzrezept.'],
  };
  return messages[notice.code]?.[language === 'de' ? 1 : 0] ?? '';
}
