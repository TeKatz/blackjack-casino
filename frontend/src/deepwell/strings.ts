import type {Language, Notice} from './protocol';

const labels: Record<string, [string, string]> = {
  soil: ['Earth', 'Erde'], stone: ['Stone', 'Gestein'], slate: ['Slate', 'Schiefer'],
  coal: ['Coal', 'Kohle'], copper: ['Copper ore', 'Kupfererz'], iron: ['Iron ore', 'Eisenerz'],
  copperBar: ['Copper ingot', 'Kupferbarren'], ironBar: ['Iron ingot', 'Eisenbarren'],
  pick: ['Pickaxe', 'Spitzhacke'], pack: ['Backpack', 'Rucksack'], winch: ['Winch', 'Seilwinde'],
  solar: ['Solar panel', 'Solarmodul'], furnace: ['Smelter', 'Schmelzofen'],
};
export function itemName(id: string | null, language: Language) {
  return id === null ? '' : labels[id]?.[language === 'de' ? 1 : 0] ?? id;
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
    unloaded: ['Backpack moved to warehouse.', 'Rucksack ins Lager entladen.'],
    started: [`Furnace loaded with ${n} × ${name}.`, `Ofen mit ${n} × ${name} beladen.`],
    produced: [`+1 ${name} in the warehouse.`, `+1 ${name} im Lager.`],
    'solar-on': ['Panel connected to the grid.', 'Modul ans Stromnetz angeschlossen.'],
    'solar-off': ['Panel disconnected.', 'Modul abgeschaltet.'],
    'short-funds': [`You need ${n} more dw.`, `Dir fehlen ${n} dw.`],
    'short-ore': [`This recipe needs ${n} × ${name}.`, `Dieses Rezept benötigt ${n} × ${name}.`],
    'near-shop': ['Walk up to the trading post to trade or buy.', 'Geh zum Handelshaus, um zu verkaufen oder zu kaufen.'],
    'near-furnace': ['Walk up to the installed smelter.', 'Geh zum installierten Schmelzofen.'],
    'near-solar': ['Walk up to that solar panel.', 'Geh zu diesem Solarmodul.'],
    locked: ['Follow the current journal goal to unlock this installation.', 'Folge dem aktuellen Journalziel, um die Anlage freizuschalten.'],
    'station-only': ['Return to the surface to use the station.', 'Kehre für die Station an die Oberfläche zurück.'],
    'nothing-to-sell': ['There is no stock to sell.', 'Es gibt keinen Bestand zum Verkaufen.'],
    'nothing-to-unload': ['Your backpack is empty.', 'Dein Rucksack ist leer.'],
    'invalid-slot': ['Choose a panel already installed in that bay.', 'Wähle ein installiertes Modul.'],
    unavailable: ['That upgrade or bay is already occupied.', 'Dieses Upgrade oder dieser Platz ist bereits belegt.'],
    busy: ['The smelter already has a batch.', 'Im Schmelzofen liegt bereits eine Charge.'],
    'no-furnace': ['Install the smelter first.', 'Installiere zuerst den Schmelzofen.'],
    'no-recipe': ['Choose a smelting recipe.', 'Wähle ein Schmelzrezept.'],
  };
  return messages[notice.code]?.[language === 'de' ? 1 : 0] ?? '';
}
