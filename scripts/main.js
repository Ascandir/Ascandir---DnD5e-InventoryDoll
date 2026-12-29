/**
 * Ascandir - DnD5e InventoryDoll
 * Ersetzt den Inventar-Reiter des dnd5e-Charakterbogens durch Paperdoll + Behälter.
 */

const ID = "ascandir-dnd5e-inventorydoll";
const HUD_ID = "ascandir-combat-hud";
const LOOT_ID = "ascandir-dnd5e-lootplacement";
const SOCKET = `module.${ID}`;

const debug = (...args) => { try { if ( game.settings.get(ID, "debug") ) console.log(`${ID} |`, ...args); } catch { /* vor init */ } };
const L = (key, data) => (data ? game.i18n.format(`AID.${key}`, data) : game.i18n.localize(`AID.${key}`));
const setting = key => game.settings.get(ID, key);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);

/* -------------------------------------------- */
/*  Layout: Ankerpunkte und Slot-Typen          */
/* -------------------------------------------- */

/** Feste Ankerpunkte um das Porträt (Mittelpunkt in % der Figur-Fläche, Seitenverhältnis 4:5). */
const ANCHORS = {
  l0: { x: 11, y: 6 }, l1: { x: 11, y: 19 }, l2: { x: 11, y: 32 }, l3: { x: 11, y: 45 }, l4: { x: 11, y: 58 },
  r0: { x: 89, y: 6 }, r1: { x: 89, y: 19 }, r2: { x: 89, y: 32 }, r3: { x: 89, y: 45 }, r4: { x: 89, y: 58 },
  b0: { x: 30, y: 78 }, b1: { x: 38, y: 78 }, b2: { x: 50, y: 78 }, b3: { x: 62, y: 78 }, b4: { x: 70, y: 78 }
};

/** Slot-Typen mit Stichworten (EN + DE) für Wundersame Gegenstände ohne eigenen Ausrüstungstyp. */
const SLOT_TYPES = {
  head: ["helm", "hat", "circlet", "crown", "cap", "hood", "diadem", "headband", "hut", "reif", "krone", "kapuze", "stirnband", "mütze"],
  eyes: ["goggles", "lenses", "eyes of", "spectacles", "eyepatch", "monocle", "brille", "linsen", "augenklappe", "monokel"],
  neck: ["amulet", "necklace", "periapt", "medallion", "pendant", "scarab", "brooch", "torc", "amulett", "halskette", "kette", "medaillon", "anhänger", "brosche", "skarabäus"],
  shoulders: ["cloak", "cape", "mantle", "robe of", "umhang", "mantel", "cape", "überwurf"],
  armor: [],
  clothing: ["clothes", "robes", "vestments", "kleidung", "gewand", "robe"],
  wrists: ["bracer", "bracelet", "armband", "armschiene", "armreif"],
  hands: ["glove", "gauntlet", "handschuh", "panzerhandschuh"],
  waist: ["belt", "girdle", "sash", "gürtel", "schärpe"],
  feet: ["boots", "slippers", "shoes", "sandals", "stiefel", "schuhe", "pantoffeln", "sandalen"],
  ring: ["ring"],
  trinket: ["trinket", "ioun", "figurine", "stone", "talisman", "stein", "figur"],
  focus: [],
  any: []
};

/** Roben, Gewänder usw. werden statt einer Rüstung getragen – dürfen auch in den Rüstungs-Slot. */
const ROBE_WORDS = ["robe", "robes", "vestments", "gewand", "gewänder", "kutte", "talar"];

const LAYOUT_VERSION = 2;

/** Feste Elemente (RK, Haupthand mit Set-Auswahl, Nebenhand) – vom SL verschiebbar. */
const FIXED_DEFAULT = { ac: { x: 50, y: 92 }, main: { x: 14, y: 86 }, off: { x: 86, y: 86 } };
/** Symbole für leere Felder (statt Beschriftung). */
const SLOT_ICONS = {
  head: "fa-hat-wizard", eyes: "fa-glasses", neck: "fa-medal", shoulders: "fa-vest", armor: "fa-user-shield",
  clothing: "fa-shirt", wrists: "fa-hand-back-fist", hands: "fa-mitten", waist: "fa-grip-lines", feet: "fa-shoe-prints",
  ring: "fa-ring", trinket: "fa-gem", focus: "fa-wand-magic-sparkles", any: "fa-star"
};
/** Auswahl im Editor. */
const ICON_CHOICES = [
  "fa-hat-wizard", "fa-crown", "fa-helmet-un", "fa-glasses", "fa-eye", "fa-medal", "fa-gem", "fa-ring", "fa-vest",
  "fa-vest-patches", "fa-shirt", "fa-user-shield", "fa-shield-halved", "fa-mitten", "fa-hand", "fa-hand-back-fist",
  "fa-grip-lines", "fa-shoe-prints", "fa-socks", "fa-wand-magic-sparkles", "fa-wand-sparkles", "fa-book",
  "fa-scroll", "fa-feather", "fa-star", "fa-moon", "fa-sun", "fa-skull", "fa-heart", "fa-bolt", "fa-fire", "fa-leaf"
];
const cleanIcon = v => String(v ?? "").toLowerCase().split(/\s+/).filter(c => /^fa-[a-z0-9-]+$/.test(c) && !["fa-solid", "fa-regular", "fa-brands"].includes(c))[0] ?? "";

/** Symbolfarbe, die dieser Spieler für den Charakter gewählt hat (oder sein Standard). */
function iconColor(actor) {
  const map = game.user.getFlag(ID, "iconColors") ?? {};
  const c = map[actor?.id] || setting("iconColorDefault") || "#fff4d6";
  return /^#[0-9a-f]{6}$/i.test(c) ? c : "#fff4d6";
}

/** Hintergrundbild der Paperdoll: eigener (wenn der SL das erlaubt), sonst der des SL. */
function backgroundFor(actor) {
  const global = setting("bgGlobal") || "";
  if ( !setting("bgPlayers") ) return global;
  const own = (game.user.getFlag(ID, "backgrounds") ?? {})[actor?.id];
  return own || global;
}
const cssUrl = path => `url("${String(path).replace(/["\\\n]/g, "")}")`;

/** Dateiauswahl öffnen (mit Rückfall auf Texteingabe, wenn der Benutzer keinen Dateizugriff hat). */
function pickImage(current, callback) {
  const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  try {
    new FP({ type: "image", current: current || "", callback }).render(true);
  } catch ( err ) {
    console.warn(`${ID} | Dateiauswahl`, err);
    ui.notifications.warn(L("Background.NoBrowse"));
  }
}

/** Symbol eines Feldes: eigenes Bild, eigenes Font-Awesome-Symbol oder Standard des Typs. */
function slotIcon(slot) {
  if ( slot.iconImg ) return `<img class="aid-slot-icon aid-slot-img" src="${esc(slot.iconImg)}" alt="" draggable="false">`;
  const icon = cleanIcon(slot.icon) || SLOT_ICONS[slot.type] || "fa-circle";
  return `<i class="fa-solid ${icon} aid-slot-icon" inert></i>`;
}

const DEFAULT_LAYOUT = {
  v: LAYOUT_VERSION,
  containerSlots: 4,
  slots: [
    { id: "head", anchor: "l0", type: "head", label: "" },
    { id: "neck", anchor: "l1", type: "neck", label: "" },
    { id: "shoulders", anchor: "l2", type: "shoulders", label: "" },
    { id: "armor", anchor: "l3", type: "armor", label: "" },
    { id: "wrists", anchor: "l4", type: "wrists", label: "" },
    { id: "eyes", anchor: "r0", type: "eyes", label: "" },
    { id: "hands", anchor: "r1", type: "hands", label: "" },
    { id: "waist", anchor: "r2", type: "waist", label: "" },
    { id: "feet", anchor: "r3", type: "feet", label: "" },
    { id: "trinket", anchor: "r4", type: "trinket", label: "" },
    { id: "ring1", anchor: "b1", type: "ring", label: "" },
    { id: "ring2", anchor: "b3", type: "ring", label: "" }
  ],
  fixed: {
    ac: { x: 50, y: 92 }, main: { x: 14, y: 86 }, off: { x: 86, y: 86 }
  }
};

/** Position eines Slots in % (frei gesetzt oder über einen Ankerpunkt). */
function withPosition(slot) {
  if ( !Number.isFinite(slot.x) || !Number.isFinite(slot.y) ) {
    const a = ANCHORS[slot.anchor];
    if ( !a ) return null;
    slot.x = a.x;
    slot.y = a.y;
  }
  slot.x = Math.clamp(slot.x, 4, 96);
  slot.y = Math.clamp(slot.y, 4, 96);
  return slot;
}

function getLayout() {
  let l = foundry.utils.deepClone(setting("layout") ?? {});
  if ( !Array.isArray(l.slots) ) l = foundry.utils.deepClone(DEFAULT_LAYOUT);
  // Layouts aus v0.1 (niedrigere Figur) auf die neue, höhere Figur umrechnen
  if ( l.v !== LAYOUT_VERSION ) {
    for ( const sl of l.slots ) {
      if ( Number.isFinite(sl?.x) && Number.isFinite(sl?.y) ) sl.y = sl.y > 80 ? 82 : Math.round(sl.y * 0.62) + 1;
    }
    l.v = LAYOUT_VERSION;
  }
  l.slots = l.slots.filter(s => s && (s.type in SLOT_TYPES)).map(withPosition).filter(Boolean);
  l.containerSlots = Math.clamp(Number(l.containerSlots) || 4, 1, 8);
  l.fixed ??= {};
  for ( const [k, def] of Object.entries(FIXED_DEFAULT) ) {
    const f = l.fixed[k];
    l.fixed[k] = (Number.isFinite(f?.x) && Number.isFinite(f?.y))
      ? { x: Math.clamp(f.x, 4, 96), y: Math.clamp(f.y, 4, 96) } : { ...def };
  }
  return l;
}

const slotTypeLabel = type => L(`Type.${type}`);
const slotLabel = slot => (slot.label?.trim() || slotTypeLabel(slot.type)).toUpperCase();

/* -------------------------------------------- */
/*  Item-Eigenschaften                          */
/* -------------------------------------------- */

const WEARABLE = new Set(["wondrous", "trinket", "ring", "clothing", "", undefined, null]);
const equipType = item => (item.type === "equipment" ? item.system.type?.value : null);
const nameHas = (item, words) => {
  const n = item.name.toLowerCase();
  return words.some(w => n.includes(w));
};
const isTwoHanded = item => (item?.type === "weapon") && !!item.system.properties?.has?.("two");
const isShield = item => equipType(item) === "shield";
const isFocus = item => !!item?.system.properties?.has?.("foc") || ["rod", "wand"].includes(equipType(item));
const isAmmo = item => (item?.type === "consumable") && (item.system.type?.value === "ammo");
const isConsumable = item => item?.type === "consumable";

/** Waffenloser Schlag (dnd5e legt ihn jedem Charakter als Waffe an). */
const isUnarmed = item => (item?.type === "weapon") && /unarmed|waffenlos/i.test(`${item.system.identifier ?? ""} ${item.name}`);

/** Nur echte Gegenstände aus dem Inventar (keine Merkmale, Zauber, natürlichen Waffen, Fahrzeugteile). */
const INVENTORY_TYPES = new Set(["weapon", "equipment", "consumable", "tool", "loot", "container"]);
function inInventory(item) {
  if ( !item || !INVENTORY_TYPES.has(item.type) ) return false;
  if ( (Number(item.system.quantity ?? 1) || 0) <= 0 ) return false;
  if ( item.type === "weapon" ) {
    if ( ["natural", "siege"].includes(item.system.type?.value) ) return false;
    if ( /unarmed|waffenlos/i.test(item.system.identifier || item.name) ) return false;
  }
  if ( ["natural", "vehicle"].includes(equipType(item)) ) return false;
  return true;
}

/** Passt ein Gegenstand in einen Slot-Typ? */
function matchesType(item, type) {
  if ( !inInventory(item) ) return false;
  const forced = item.getFlag(ID, "slotType");
  if ( forced ) return (forced === type) || (type === "any");
  if ( type === "focus" ) return isFocus(item);
  if ( item.type !== "equipment" ) return false;
  const et = equipType(item);
  switch ( type ) {
    case "armor": return ["light", "medium", "heavy", "natural"].includes(et)
      || (WEARABLE.has(et) && nameHas(item, ROBE_WORDS));
    case "clothing": return (et === "clothing") || (WEARABLE.has(et) && nameHas(item, SLOT_TYPES.clothing));
    case "ring": return (et === "ring") || (WEARABLE.has(et) && nameHas(item, SLOT_TYPES.ring));
    case "trinket": return (et === "trinket") || (WEARABLE.has(et) && nameHas(item, SLOT_TYPES.trinket));
    case "any": return WEARABLE.has(et);
    default: return WEARABLE.has(et) && (et !== "ring") && nameHas(item, SLOT_TYPES[type] ?? []);
  }
}

/* -------------------------------------------- */
/*  Daten am Akteur                             */
/* -------------------------------------------- */

/** Paperdoll-Daten: belegte Körper-Slots und angebundene Behälter. */
function getDoll(actor) {
  const f = actor.getFlag(ID, "doll") ?? {};
  const slots = (Array.isArray(f.slots) ? f.slots : []).filter(e => e?.s && actor.items.get(e.i));
  const containers = Array.isArray(f.containers) ? f.containers.map(c => (fitsContainerSlot(actor.items.get(c)) ? c : null)) : [];
  return { slots, containers, ammo: f.ammo ?? null };
}

const dollUpdate = d => ({ [`flags.${ID}.doll`]: { slots: d.slots, containers: d.containers, ammo: d.ammo ?? null } });
const slotItemId = (d, slotId) => d.slots.find(e => e.s === slotId)?.i ?? null;

const hudActive = () => !!game.modules.get(HUD_ID)?.active;

/** Waffensets (gemeinsam mit dem Ascandir Combat HUD, sonst eigene Ablage). */
function getSets(actor) {
  const hudApi = hudActive() ? game.modules.get(HUD_ID)?.api : null;
  if ( hudApi?.getWeaponSets ) {
    try {
      const r = hudApi.getWeaponSets(actor);
      const sets = foundry.utils.deepClone(r.sets);
      const saved = actor.flags?.[HUD_ID]?.weaponSets?.sets ?? {};
      for ( const [n, st] of Object.entries(sets) ) {
        for ( const k of ["primary", "secondary"] ) {
          // Nur was wirklich gespeichert wurde – keine automatische Vorbelegung mit ausgerüsteten Waffen
          if ( !(k in (saved[n] ?? {})) ) st[k] = null;
          if ( st[k] && !inInventory(actor.items.get(st[k])) ) st[k] = null;
        }
      }
      return { scope: HUD_ID, active: String(r.active ?? "1"), sets };
    } catch ( err ) { console.warn(`${ID} | Combat HUD Waffensets`, err); }
  }
  const scope = hudActive() ? HUD_ID : ID;
  const f = actor.flags?.[scope]?.weaponSets ?? {};
  const defaults = { 1: {}, 2: {}, 3: {} };
  const sets = {};
  for ( const n of ["1", "2", "3"] ) {
    const s = f.sets?.[n] ?? defaults[n];
    sets[n] = {
      primary: inInventory(actor.items.get(s.primary)) ? s.primary : null,
      secondary: inInventory(actor.items.get(s.secondary)) ? s.secondary : null
    };
  }
  return { scope, active: String(f.active ?? "1"), sets };
}

const setsUpdate = data => ({ [`flags.${data.scope}.weaponSets`]: { active: data.active, sets: data.sets } });
const setIds = data => new Set(Object.values(data.sets).flatMap(s => [s.primary, s.secondary]).filter(Boolean));
const inActiveSet = (data, id) => [data.sets[data.active]?.primary, data.sets[data.active]?.secondary].includes(id);

function primaryContainer(actor, d, exclude = null) {
  return d.containers.find(c => c && (c !== exclude) && (actor.items.get(c)?.type === "container")) ?? null;
}

/** Gürtel-Gegenstände, die auch ohne dnd5e-Behältertyp in einen Behälter-Slot dürfen. */
const BELT_WORDS = ["waterskin", "wasserschlauch", "flask", "flasche", "bottle", "canteen", "feldflasche", "quiver", "köcher",
  "pouch", "beutel", "case", "hülle", "bandolier", "scroll case", "map case", "kartenrolle"];
function fitsContainerSlot(item) {
  if ( !item || !inInventory(item) ) return false;
  if ( item.type === "container" ) return true;
  if ( item.getFlag(ID, "slotContainer") ) return true;
  return nameHas(item, BELT_WORDS);
}

/** Alle Gegenstände, die gerade „am Körper“ sind (Slots, Waffensets, angebundene Behälter). */
function wornIds(actor) {
  const d = getDoll(actor);
  const ids = new Set(d.slots.map(e => e.i));
  for ( const id of setIds(getSets(actor)) ) ids.add(id);
  for ( const c of d.containers ) if ( c ) ids.add(c);
  return ids;
}

/** Liegt der Behälter `containerId` in `itemId` (direkt oder tiefer) bzw. ist er es selbst? */
function isInside(actor, containerId, itemId) {
  let id = containerId;
  const seen = new Set();
  while ( id && !seen.has(id) ) {
    if ( id === itemId ) return true;
    seen.add(id);
    id = actor.items.get(id)?.system.container;
  }
  return !!id && seen.has(id); // Schleife gefunden
}

/** Gültiges Ablage-Ziel für einen Gegenstand (kein Behälter in sich selbst, keine Schleifen). */
function safeTarget(actor, item, containerId) {
  if ( !containerId || !actor.items.get(containerId) ) return null;
  if ( (item.type === "container") && isInside(actor, containerId, item.id) ) return null;
  if ( containerId === item.id ) return null;
  return containerId;
}

/** Update, um einen Gegenstand abzulegen (in einen Behälter oder lose). */
function stowUpdate(item, containerId) {
  const target = item.parent ? safeTarget(item.parent, item, containerId) : ((containerId && (containerId !== item.id)) ? containerId : null);
  const u = { _id: item.id, _aidStow: true, "system.container": target };
  if ( item.system.equipped !== undefined ) u["system.equipped"] = false;
  return u;
}

function equipUpdate(item, equipped = true) {
  const u = { _id: item.id, "system.container": null };
  if ( equipped ) u._aidEquip = true;
  if ( item.system.equipped !== undefined ) u["system.equipped"] = equipped;
  return u;
}

/** Änderungen gesammelt schreiben (Flags + Gegenstände). */
async function commit(actor, flagUpdate, itemUpdates) {
  const stowed = itemUpdates.filter(u => u._aidStow && u._aidNotify).map(u => {
    const it = actor.items.get(u._id);
    const target = actor.items.get(u["system.container"]);
    return it ? `${it.name}${target ? ` → ${target.name}` : ""}` : null;
  }).filter(Boolean);
  for ( const u of itemUpdates ) delete u._aidNotify;
  if ( stowed.length ) ui.notifications.info(L("Info.Stowed", { items: stowed.join(", ") }));
  const merged = new Map();
  for ( const u of itemUpdates ) merged.set(u._id, { ...(merged.get(u._id) ?? {}), ...u });
  const stowedIds = [...merged.values()].filter(u => u._aidStow).map(u => u._id);
  applyAttunement(actor, [...merged.values()]);
  if ( flagUpdate && Object.keys(flagUpdate).length ) await actor.update(flagUpdate);
  if ( merged.size ) await actor.updateEmbeddedDocuments("Item", [...merged.values()], { aid: true });
  for ( const id of stowedIds ) {
    try { await mergeIntoStack(actor, id); } catch ( err ) { console.warn(`${ID} | Stapel`, err); }
  }
  refreshHud(actor);
}

/**
 * Einstimmung beim Anlegen/Ablegen: Wer etwas mit Einstimmungspflicht anlegt, stimmt sich ein, solange Plätze frei sind;
 * wird es ganz von der Paperdoll genommen, endet die Einstimmung. Set-Wechsel ändern nichts.
 */
function applyAttunement(actor, updates) {
  const on = setting("autoAttune");
  const att = actor.system.attributes?.attunement ?? {};
  let used = Number(att.value) || 0;
  const max = Number(att.max) || 3;
  const ordered = [...updates].sort((a, b) => (b._aidStow ? 1 : 0) - (a._aidStow ? 1 : 0));
  for ( const u of ordered ) {
    const item = actor.items.get(u._id);
    const req = item?.system.attunement === "required";
    if ( on && req && u._aidStow && item.system.attuned ) {
      u["system.attuned"] = false;
      used--;
    } else if ( on && req && u._aidEquip && !item.system.attuned ) {
      if ( used < max ) {
        u["system.attuned"] = true;
        used++;
      } else ui.notifications.warn(L("Warn.NoAttunement", { item: item.name, max }));
    }
    delete u._aidStow;
    delete u._aidEquip;
  }
}

function attuneBadge(item) {
  if ( item?.system.attunement !== "required" ) return "";
  const on = !!item.system.attuned;
  return `<span class="aid-att ${on ? "on" : "off"}" data-tooltip="${esc(L(on ? "Attune.On" : "Attune.Off"))}"><i class="fa-solid fa-sun" inert></i></span>`;
}

/** Combat HUD sofort neu zeichnen, damit die Waffensets dort gleich stimmen. */
function refreshHud(actor) {
  const hud = game.modules.get(HUD_ID)?.api?.hud;
  try {
    if ( hud?.rendered && (!hud.concerns || hud.concerns(actor)) ) hud.render();
  } catch { /* HUD optional */ }
}

/** Referenzen eines Gegenstands aus Slots, Sets und Behälter-Slots entfernen (verändert d/sets). */
function detach(d, sets, id) {
  d.slots = d.slots.filter(e => e.i !== id);
  d.containers = d.containers.map(c => (c === id ? null : c));
  for ( const s of Object.values(sets.sets) ) {
    if ( s.primary === id ) s.primary = null;
    if ( s.secondary === id ) s.secondary = null;
  }
}

/** Darf ein Gegenstand im Kampf benutzt werden? (Kein Behälter in der Kette ist vom SL gesperrt.) */
function isReachable(item) {
  const actor = item?.parent;
  if ( !(actor instanceof Actor) ) return true;
  let id = item.system?.container;
  const seen = new Set();
  while ( id && !seen.has(id) ) {
    seen.add(id);
    const c = actor.items.get(id);
    if ( !c ) break;
    if ( c.getFlag(ID, "combatUse") === false ) return false;
    id = c.system.container;
  }
  return true;
}

const inCombat = actor => !!game.combat?.started && game.combat.combatants.some(c => c.actor === actor || c.actor?.id === actor.id);

/** Klick auf einen Gegenstand: Aktion auslösen, sonst Bogen öffnen. */
function useItem(item, event) {
  if ( !item ) return;
  if ( isCoinPile(item) && !(event?.ctrlKey || event?.metaKey) ) return openCoinPile(item);
  if ( event?.ctrlKey || event?.metaKey || !item.system.activities?.size ) return item.sheet.render(true);
  if ( !game.user.isGM && inCombat(item.parent) && !isReachable(item) ) return ui.notifications.warn(L("Warn.NotReachable", { item: item.name }));
  return item.use({ event });
}

/* -------------------------------------------- */
/*  Aktionen                                    */
/* -------------------------------------------- */

function canEdit(actor) {
  if ( !actor.isOwner ) return false;
  return game.user.isGM || setting("playersEquip");
}

/** Darf dieser Benutzer per Shift einen Gegenstand auf einen unpassenden Slot zwingen? */
const mayForce = () => game.user.isGM || !!setting("playersForce");

async function equipToSlot(actor, item, slotId, { force = false } = {}) {
  const slot = getLayout().slots.find(s => s.id === slotId);
  if ( !slot ) return;
  if ( !matchesType(item, slot.type) ) {
    if ( force && mayForce() ) await item.setFlag(ID, "slotType", slot.type);
    else if ( setting("strictSlots") ) return ui.notifications.warn(L("Warn.WrongSlot", { item: item.name, slot: slotLabel(slot) }));
  }
  const d = getDoll(actor);
  const sets = getSets(actor);
  const updates = [];
  const prevId = slotItemId(d, slotId);
  detach(d, sets, item.id);
  if ( prevId && (prevId !== item.id) ) {
    d.slots = d.slots.filter(e => e.s !== slotId);
    updates.push({ ...stowUpdate(actor.items.get(prevId), primaryContainer(actor, d)), _aidNotify: true });
  }
  d.slots = d.slots.filter(e => e.s !== slotId);
  d.slots.push({ s: slotId, i: item.id });
  updates.push(equipUpdate(item, true));
  await commit(actor, { ...dollUpdate(d), ...setsUpdate(sets) }, updates);
}

async function assignContainer(actor, item, index, { force = false } = {}) {
  if ( !fitsContainerSlot(item) ) {
    if ( force && mayForce() && inInventory(item) ) await item.setFlag(ID, "slotContainer", true);
    else return ui.notifications.warn(L("Warn.NotContainer", { item: item.name }));
  }
  const layout = getLayout();
  const d = getDoll(actor);
  const sets = getSets(actor);
  while ( d.containers.length < layout.containerSlots ) d.containers.push(null);
  const oldIndex = d.containers.indexOf(item.id);
  const prevId = d.containers[index];
  if ( prevId === item.id ) return;
  detach(d, sets, item.id);
  d.containers[index] = item.id;
  const updates = [equipUpdate(item, true)];
  const prev = actor.items.get(prevId);
  if ( prev ) {
    // Tauschen: der bisherige Behälter rückt in den frei gewordenen Slot, sonst liegt er lose im Inventar
    if ( oldIndex >= 0 ) d.containers[oldIndex] = prev.id;
    else updates.push({ _id: prev.id, "system.container": null, ...(prev.system.equipped !== undefined ? { "system.equipped": false } : {}) });
  }
  await commit(actor, { ...dollUpdate(d), ...setsUpdate(sets) }, updates);
}

async function assignWeapon(actor, item, set, which) {
  if ( !inInventory(item) ) return ui.notifications.warn(L("Warn.NotInventory", { item: item.name }));
  // In die Hände darf alles aus dem Inventar – zur Not schlägt man eben mit dem Stuhl zu.
  if ( (which === "secondary") && isTwoHanded(item) ) which = "primary";

  const d = getDoll(actor);
  const data = getSets(actor);
  const s = data.sets[set];
  const removed = [];
  d.slots = d.slots.filter(e => e.i !== item.id);
  d.containers = d.containers.map(c => (c === item.id ? null : c));
  // Eine Waffe darf in mehreren Sets liegen. Im selben Set beide Hände nur, wenn man mindestens 2 davon hat.
  const pair = (item.system.quantity ?? 1) >= 2;

  if ( which === "primary" ) {
    if ( s.primary && (s.primary !== item.id) ) removed.push(s.primary);
    if ( (s.secondary === item.id) && !pair ) s.secondary = null;
    s.primary = item.id;
    if ( isTwoHanded(item) && s.secondary ) { removed.push(s.secondary); s.secondary = null; }
  } else {
    if ( s.secondary && (s.secondary !== item.id) ) removed.push(s.secondary);
    if ( (s.primary === item.id) && !pair ) s.primary = null;
    s.secondary = item.id;
    if ( s.primary && isTwoHanded(actor.items.get(s.primary)) ) { removed.push(s.primary); s.primary = null; }
  }

  const updates = [equipUpdate(item, inActiveSet(data, item.id))];
  const still = setIds(data);
  for ( const id of removed ) {
    const it = actor.items.get(id);
    if ( !it ) continue;
    if ( still.has(id) ) updates.push(equipUpdate(it, inActiveSet(data, id)));
    else updates.push({ ...stowUpdate(it, primaryContainer(actor, d)), _aidNotify: true });
  }
  await commit(actor, { ...dollUpdate(d), ...setsUpdate(data) }, updates);
}

/** Eine Waffe aus genau einer Set-Position nehmen. Liegt sie in keinem Set mehr, kommt sie in einen Behälter. */
async function removeFromSet(actor, item, set, which, containerId) {
  const d = getDoll(actor);
  const data = getSets(actor);
  const s = data.sets[set];
  if ( s?.[which] === item.id ) s[which] = null;
  const update = setIds(data).has(item.id)
    ? equipUpdate(item, inActiveSet(data, item.id))
    : stowUpdate(item, containerId === undefined ? primaryContainer(actor, d, item.id) : containerId);
  await commit(actor, setsUpdate(data), [update]);
}

/** Gegenstände in Körper-Slots (ohne Hände/Behälter). */
const bodyItems = actor => getDoll(actor).slots.map(e => actor.items.get(e.i)).filter(i => i && (i.system.equipped !== undefined));

/** Ein Teil an- oder ausziehen – es bleibt auf der Paperdoll. */
async function toggleWorn(actor, item) {
  if ( !item || (item.system.equipped === undefined) ) return;
  await actor.updateEmbeddedDocuments("Item", [{ _id: item.id, "system.equipped": !item.system.equipped }], { aid: true });
}

/** Alle Körper-Slots aus- bzw. wieder anziehen. Waffen und Behälter bleiben unverändert. */
async function toggleUndress(actor) {
  const items = bodyItems(actor);
  if ( !items.length ) return;
  const anyOn = items.some(i => i.system.equipped);
  const updates = items.filter(i => i.system.equipped === anyOn).map(i => ({ _id: i.id, "system.equipped": !anyOn }));
  if ( updates.length ) await actor.updateEmbeddedDocuments("Item", updates, { aid: true });
  ui.notifications.info(L(anyOn ? "Undress.Off" : "Undress.On", { name: actor.name }));
}

async function switchSet(actor, n) {
  const data = getSets(actor);
  if ( data.active === n ) return;
  data.active = n;
  const updates = [];
  for ( const id of setIds(data) ) {
    const it = actor.items.get(id);
    if ( it && (it.system.equipped !== undefined) ) {
      const eq = inActiveSet(data, id);
      if ( it.system.equipped !== eq ) updates.push({ _id: id, "system.equipped": eq });
    }
  }
  await commit(actor, setsUpdate(data), updates);
}

/** Gegenstand von der Paperdoll lösen und in einen Behälter (Standard: Primär) legen. */
async function unequip(actor, item, containerId) {
  const d = getDoll(actor);
  const sets = getSets(actor);
  detach(d, sets, item.id);
  let target = containerId === undefined ? primaryContainer(actor, d, item.id) : containerId;
  if ( (item.type === "container") && (containerId === undefined) ) target = null;
  await commit(actor, { ...dollUpdate(d), ...setsUpdate(sets) }, [stowUpdate(item, target)]);
}

async function setAmmo(actor, ammoId) {
  const d = getDoll(actor);
  d.ammo = ammoId || null;
  const updates = [];
  if ( ammoId ) {
    for ( const w of actor.itemTypes.weapon ) {
      if ( !w.system.properties?.has?.("amm") ) continue;
      if ( !w.system.ammunitionOptions?.some(o => o.value === ammoId) ) continue;
      const u = { _id: w.id };
      for ( const act of w.system.activities?.getByType?.("attack") ?? [] ) u[`flags.dnd5e.last.${act.id}.ammunition`] = ammoId;
      if ( Object.keys(u).length > 1 ) updates.push(u);
    }
  }
  await commit(actor, dollUpdate(d), updates);
}

/** Ist das ein echter, benutzbarer Gegenstand, den der Zauberstab von sich aus anlegen darf? */
function autoCandidate(item) {
  if ( !inInventory(item) ) return false;                                      // nur echte Inventar-Gegenstände
  if ( item.system.identified === false ) return false;                      // noch unbekannt
  if ( isCoinPile(item) ) return false;
  if ( item.type === "weapon" ) {
    const t = item.system.type?.value;
    if ( ["natural", "improv", "siege"].includes(t) ) return false;           // Waffenloser Schlag, Klauen, Behelfswaffen
    if ( /unarmed|waffenlos/i.test(item.system.identifier ?? item.name) ) return false;
  }
  // Keine Übung (Proficiency) mit Waffe/Rüstung/Schild → nicht automatisch anlegen
  if ( ["weapon", "equipment"].includes(item.type) && ("proficiencyMultiplier" in item.system) ) {
    const et = equipType(item);
    const needsProf = (item.type === "weapon") || ["light", "medium", "heavy", "shield"].includes(et);
    if ( needsProf && !(Number(item.system.proficiencyMultiplier) > 0) ) return false;
  }
  // Magische Gegenstände mit Einstimmungspflicht nur, wenn schon eingestimmt
  if ( (item.system.attunement === "required") && !item.system.attuned ) return false;
  return true;
}

/** Ausgerüstete, noch nicht einsortierte Gegenstände automatisch verteilen. */
async function autoFill(actor, { loose = true, containers = true, quiet = false } = {}) {
  const layout = getLayout();
  const d = getDoll(actor);
  const data = getSets(actor);
  const worn = wornIds(actor);
  const updates = [];
  const free = layout.slots.filter(s => !slotItemId(d, s.id));
  for ( const item of actor.items ) {
    if ( worn.has(item.id) || !item.system.equipped ) continue;
    if ( !inInventory(item) || isCoinPile(item) ) continue;
    if ( item.type === "weapon" || isShield(item) ) continue;   // Hände nur per Ziehen
    const slot = free.find(s => matchesType(item, s.type));
    if ( !slot ) continue;
    free.splice(free.indexOf(slot), 1);
    d.slots.push({ s: slot.id, i: item.id });
    worn.add(item.id);
    updates.push(equipUpdate(item, true));
  }
  if ( !loose ) {
    if ( updates.length ) await commit(actor, { ...dollUpdate(d), ...setsUpdate(data) }, updates);
    return updates.length;
  }
  // Zweite Runde: leere Slots mit nicht verstauten, passenden Gegenständen füllen
  // (breite Typen wie Schmuckstück/Wundersam bleiben aus, damit kein Krimskrams angelegt wird)
  for ( const slot of [...free] ) {
    if ( ["trinket", "any"].includes(slot.type) ) continue;
    const item = actor.items.find(i => !worn.has(i.id) && !i.system.container && (i.system.equipped !== undefined)
      && autoCandidate(i) && matchesType(i, slot.type));
    if ( !item ) continue;
    free.splice(free.indexOf(slot), 1);
    d.slots.push({ s: slot.id, i: item.id });
    worn.add(item.id);
    updates.push(equipUpdate(item, true));
  }
  if ( containers && setting("autoContainers") ) {
    // Freie Behälter-Slots füllen: Rucksack zuerst (Primär), dann Köcher, Beutel, Wasserschlauch, Rest.
    // Behälter, die in einem anderen Behälter liegen (z. B. Wasserschlauch im gekauften Rucksack), werden herausgenommen.
    while ( d.containers.length < layout.containerSlots ) d.containers.push(null);
    const prio = c => {
      if ( nameHas(c, ["backpack", "rucksack"]) ) return 0;
      if ( nameHas(c, ["quiver", "köcher", "bolt case", "bolzen"]) ) return 1;
      if ( nameHas(c, ["pouch", "beutel", "belt"]) ) return 2;
      if ( nameHas(c, ["waterskin", "wasserschlauch", "flask", "flasche"]) ) return 3;
      return c.system.container ? 5 : 4;
    };
    const candidates = actor.itemTypes.container
      .filter(c => !d.containers.includes(c.id) && !isPurse(c) && inInventory(c))
      .sort((x, y) => prio(x) - prio(y));
    // Primär-Slot bevorzugt mit einem Rucksack belegen
    if ( !d.containers[0] ) {
      const pack = candidates.find(c => prio(c) === 0);
      if ( pack ) { d.containers[0] = pack.id; candidates.splice(candidates.indexOf(pack), 1); updates.push(equipUpdate(pack, true)); }
    }
    for ( let i = 0; i < layout.containerSlots && candidates.length; i++ ) {
      if ( d.containers[i] ) continue;
      const c = candidates.shift();
      // Nicht einen Behälter anbinden, der in einem Behälter liegt, den wir gerade selbst einsortiert haben, wenn nur der übrig bleibt
      d.containers[i] = c.id;
      updates.push(equipUpdate(c, true));
    }
  }
  await commit(actor, { ...dollUpdate(d), ...setsUpdate(data) }, updates);
  if ( !quiet ) ui.notifications.info(L("Info.AutoFilled"));
  return updates.length;
}

/* -------------------------------------------- */
/*  Nicht Verstautes einsortieren               */
/* -------------------------------------------- */

/** Alles, was sichtbar unter „Nicht verstaut“ liegt (weder getragen noch in einem Behälter). */
function unstowedItems(actor) {
  const worn = wornIds(actor);
  return [...actor.items].filter(item => {
    if ( !inInventory(item) || item.system.container || worn.has(item.id) ) return false;
    if ( purseActive() && isPurse(item) ) return false;
    return true;
  });
}

/** Nur bereits an der Paperdoll angebundene Behälter, Primärbehälter zuerst. */
function stowTargets(actor) {
  const seen = new Set();
  const targets = [];
  for ( const id of getDoll(actor).containers ) {
    if ( !id || seen.has(id) ) continue;
    const container = actor.items.get(id);
    if ( !container || (container.type !== "container") || (purseActive() && isPurse(container)) ) continue;
    seen.add(id);
    targets.push(container);
  }
  return targets;
}

/** Füllstand eines Behälters für die Kapazitätsprüfung (null = unbegrenzt). */
function stowCapacity(container) {
  const cap = container.system.capacity ?? {};
  if ( cap.count ) {
    return {
      type: "count",
      used: Math.max(0, Number(container.system.contentsCount) || 0),
      max: Math.max(0, Number(cap.count) || 0)
    };
  }
  if ( cap.weight?.value ) {
    return {
      type: "weight",
      used: Math.max(0, Number(container.system.contentsWeight) || 0),
      max: Math.max(0, Number(cap.weight.value) || 0),
      units: cap.weight.units ?? container.system.weight?.units
    };
  }
  return null;
}

/** Wie viel ein Gegenstand zur Kapazität eines Behälters beiträgt. */
function stowContribution(item, container, state) {
  const qty = Math.max(1, Number(item.system.quantity) || 1);
  if ( state.type === "count" ) {
    const nested = (item.type === "container") ? Math.max(0, Number(item.system.contentsCount) || 0) : 0;
    return qty + nested;
  }
  let weight;
  try {
    if ( typeof item.system.totalWeightIn === "function" ) weight = item.system.totalWeightIn(state.units);
  } catch { /* Rückfall unten */ }
  if ( !Number.isFinite(Number(weight)) || (weight instanceof Promise) ) {
    weight = Number(item.system.totalWeight);
    if ( !Number.isFinite(weight) ) weight = (Number(item.system.weight?.value) || 0) * qty;
  }
  return Math.max(0, Number(weight) || 0);
}

const stowing = new Set();

/** Alles unter „Nicht verstaut“ in die ausgerüsteten Behälter legen und gleiche Stapel zusammenführen. */
async function stowUnstowed(actor) {
  if ( !canEdit(actor) || stowing.has(actor.uuid) ) return;
  const items = unstowedItems(actor);
  if ( !items.length ) return;
  const targets = stowTargets(actor);
  if ( !targets.length ) {
    ui.notifications.warn(L("Warn.NoStowTarget"));
    return;
  }
  stowing.add(actor.uuid);
  try {
    const states = new Map(targets.map(c => [c.id, stowCapacity(c)]));
    const updates = [];
    let placed = 0;
    for ( const item of items ) {
      let chosen = null;
      for ( const container of targets ) {
        if ( (item.type === "container") && isInside(actor, container.id, item.id) ) continue;
        const state = states.get(container.id);
        if ( !state ) { chosen = container; break; }
        const add = stowContribution(item, container, state);
        if ( (state.used + add) <= (state.max + 1e-6) ) {
          state.used += add;
          chosen = container;
          break;
        }
      }
      if ( !chosen ) continue;
      updates.push(stowUpdate(item, chosen.id));
      placed++;
    }
    if ( !updates.length ) {
      ui.notifications.warn(L("Warn.ContainerFull", { count: items.length }));
      return;
    }
    await commit(actor, null, updates);
    ui.notifications.info(L("Info.StowedAll", { count: placed }));
    const left = items.length - placed;
    if ( left > 0 ) ui.notifications.warn(L("Warn.ContainerFull", { count: left }));
  } finally {
    stowing.delete(actor.uuid);
  }
}

/* -------------------------------------------- */
/*  Zustand „Nicht verstaut“ (halbe Bewegung)   */
/* -------------------------------------------- */

const UNSTOWED_STATUS = "aidUnstowed";

/** Zustand bei dnd5e anmelden: eigenes Symbol am Token, dnd5e halbiert dafür selbst die Bewegung. */
function registerUnstowedStatus() {
  if ( !CONFIG.DND5E ) return;
  CONFIG.DND5E.statusEffects[UNSTOWED_STATUS] = {
    name: "AID.Condition.Name",
    img: "systems/dnd5e/icons/svg/statuses/encumbered.svg",
    description: "AID.Condition.Unstowed",
    hud: false
  };
  CONFIG.DND5E.conditionEffects?.halfMovement?.add(UNSTOWED_STATUS);
}

/** Wer schreibt den Zustand? Der aktive SL – ist keiner da, der erste aktive Besitzer. */
function responsibleFor(actor) {
  const gm = game.users.activeGM;
  if ( gm ) return gm.isSelf;
  const owner = game.users.filter(u => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"))
    .sort((a, b) => a.id.localeCompare(b.id))[0];
  return !!owner?.isSelf;
}

const unstowedTimers = new Map();
/** Zustand kurz nach einer Änderung abgleichen (mehrere Änderungen auf einmal = ein Abgleich). */
function scheduleUnstowed(actor) {
  if ( !(actor instanceof Actor) || (actor.type !== "character") || !game.ready ) return;
  if ( !responsibleFor(actor) ) return;
  clearTimeout(unstowedTimers.get(actor.id));
  unstowedTimers.set(actor.id, setTimeout(() => {
    unstowedTimers.delete(actor.id);
    syncUnstowedEffect(actor).catch(err => console.error(`${ID} | Zustand „Nicht verstaut“`, err));
  }, 250));
}

async function syncUnstowedEffect(actor) {
  if ( !actor || (actor.type !== "character") || !game.actors.has(actor.id) ) return;
  // Alte Effekte aus 0.2.49–0.2.56 entfernen
  const old = actor.effects.filter(e => e.getFlag(ID, "unstowedCondition")).map(e => e.id);
  if ( old.length ) await actor.deleteEmbeddedDocuments("ActiveEffect", old, { aid: true });
  const should = !!(setting("enabled") && setting("unstowedMovement") && unstowedItems(actor).length);
  const has = actor.effects.some(e => e.statuses?.has(UNSTOWED_STATUS));
  if ( should === has ) return;
  debug(`Zustand „Nicht verstaut“ ${should ? "an" : "aus"}:`, actor.name);
  await actor.toggleStatusEffect(UNSTOWED_STATUS, { active: should });
}

function syncAllUnstowed() {
  for ( const actor of game.actors ) if ( actor.type === "character" ) scheduleUnstowed(actor);
}

/**
 * Wird ein Gegenstand außerhalb der Paperdoll ausgerüstet (z. B. Schild-Symbol in der Liste),
 * kommt er automatisch auf den passenden Slot bzw. ins aktive Waffenset.
 */
async function autoEquip(actor, item) {
  if ( !setting("autoEquip") || !canEdit(actor) || !inInventory(item) ) return;
  debug("Automatisch auf die Paperdoll (Ausrüsten in der Liste):", item.name);
  if ( wornIds(actor).has(item.id) ) return;
  if ( item.type === "container" ) return;

  // Waffen und Schilde kommen nie von selbst in die Hände – nur per Ziehen.
  if ( (item.type === "weapon") || isShield(item) ) return;

  // Sonstige Ausrüstung → passender Körper-Slot (freier zuerst, sonst wird getauscht)
  const d = getDoll(actor);
  const matching = getLayout().slots.filter(sl => matchesType(item, sl.type));
  const slot = matching.find(sl => !slotItemId(d, sl.id)) ?? matching[0];
  if ( slot ) return equipToSlot(actor, item, slot.id);
}


/* -------------------------------------------- */
/*  Geldbörse                                   */
/* -------------------------------------------- */

const DENOMS = () => Object.keys(CONFIG.DND5E.currencies ?? { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 });
const purseActive = () => setting("enabled") && setting("purseEnabled");
const isPurse = item => (item?.type === "container") && !!item.getFlag(ID, "purse");
const pursesOf = actor => actor.itemTypes.container.filter(isPurse).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
const purseCap = purse => Math.max(0, Number(purse.getFlag(ID, "capacity")) || setting("purseCapacity"));
const coinCount = cur => DENOMS().reduce((sum, d) => sum + (Number(cur?.[d]) || 0), 0);
const ownCoins = actor => actor._source.system?.currency ?? {};

/** Vom SL erlaubte Münzsorten. */
function allowedDenoms() {
  const all = DENOMS();
  const set = setting("purseDenoms");
  const allowed = Array.isArray(set) ? all.filter(d => set.includes(d)) : all;
  return allowed.length ? allowed : all;
}
/** Wert einer Münze in Kupfer. */
const unitValue = d => Math.round(100 / (Number(CONFIG.DND5E.currencies?.[d]?.conversion) || 1));

/** Kupferwert auf erlaubte Sorten verteilen (größte zuerst). */
function distribute(copper, allowed = allowedDenoms()) {
  const out = {};
  let rest = Math.max(0, Math.trunc(copper));
  for ( const d of [...allowed].sort((a, b) => unitValue(b) - unitValue(a)) ) {
    const n = Math.floor(rest / unitValue(d));
    if ( n ) out[d] = n;
    rest -= n * unitValue(d);
  }
  return out;
}

/** Abgeschaltete Sorten in einer Münz-Menge umrechnen (verändert cur). */
function convertDisabled(cur) {
  const allowed = allowedDenoms();
  let copper = 0;
  for ( const d of DENOMS() ) {
    if ( allowed.includes(d) || !Number(cur[d]) ) continue;
    copper += Number(cur[d]) * unitValue(d);
    cur[d] = 0;
  }
  for ( const [d, n] of Object.entries(distribute(copper, allowed)) ) cur[d] = (Number(cur[d]) || 0) + n;
  return copper > 0;
}

/** Alle Charaktere: Münzen abgeschalteter Sorten umrechnen. */
async function convertDisabledAll() {
  for ( const actor of game.actors.filter(a => a.type === "character") ) {
    const updates = [];
    for ( const p of actor.itemTypes.container.filter(isPurse) ) {
      const cur = foundry.utils.deepClone(p.system.currency ?? {});
      if ( convertDisabled(cur) ) updates.push({ _id: p.id, "system.currency": cur });
    }
    if ( updates.length ) await actor.updateEmbeddedDocuments("Item", updates, { aid: true });
    const own = foundry.utils.deepClone(ownCoins(actor));
    if ( convertDisabled(own) ) await actor.update({ "system.currency": own }, { aidPurse: true });
  }
}

/**
 * Im Geldbörsen-Modus zeigt actor.system.currency die Summe aus losen Münzen und allen Geldbörsen.
 * So sehen andere Module (Shops, Belohnungen) das ganze Geld.
 */
function applyPurseTotals(actor) {
  if ( (actor.type !== "character") || !purseActive() ) return;
  const purses = pursesOf(actor);
  if ( !purses.length || !actor.system.currency ) return;
  const own = ownCoins(actor);
  for ( const d of DENOMS() ) {
    actor.system.currency[d] = (Number(own[d]) || 0) + purses.reduce((sum, p) => sum + (Number(p.system.currency?.[d]) || 0), 0);
  }
}

/**
 * Münz-Änderung auf Geldbörsen verteilen. Positive Werte füllen die Geldbörsen bis zur Kapazität
 * (Rest bleibt als lose Münzen am Charakter), negative nehmen zuerst lose Münzen, dann aus den Geldbörsen.
 */
async function applyCoinDelta(actor, delta) {
  delta = { ...delta };
  const allowed = allowedDenoms();
  for ( const d of Object.keys(delta) ) {
    if ( allowed.includes(d) ) continue;
    const amount = Number(delta[d]) || 0;
    delete delta[d];
    const sign = Math.sign(amount);
    for ( const [to, n] of Object.entries(distribute(Math.abs(amount) * unitValue(d), allowed)) ) {
      delta[to] = (Number(delta[to]) || 0) + (sign * n);
    }
  }
  const purses = pursesOf(actor);
  const own = foundry.utils.deepClone(ownCoins(actor));
  if ( !purses.length ) {
    // Keine Geldbörse: Münzen als Münzhaufen ablegen statt sie unsichtbar zu verbuchen
    const gain = Object.fromEntries(Object.entries(delta).filter(([, v]) => v > 0));
    const loss = Object.fromEntries(Object.entries(delta).filter(([, v]) => v < 0));
    for ( const [d, v] of Object.entries(loss) ) own[d] = Math.max(0, (Number(own[d]) || 0) + v);
    if ( Object.keys(loss).length ) await actor.update({ "system.currency": own }, { aidPurse: true });
    if ( coinCount(gain) ) await addToCoinPile(actor, gain, { notify: true });
    return;
  }
  const pc = new Map(purses.map(p => [p.id, foundry.utils.deepClone(p.system.currency ?? {})]));
  const overflow = {};
  for ( const [d, raw] of Object.entries(delta) ) {
    let amount = Math.trunc(Number(raw) || 0);
    if ( amount > 0 ) {
      for ( const p of purses ) {
        const cur = pc.get(p.id);
        const free = Math.max(0, purseCap(p) - coinCount(cur));
        const put = Math.min(free, amount);
        cur[d] = (Number(cur[d]) || 0) + put;
        amount -= put;
        if ( !amount ) break;
      }
      if ( amount ) overflow[d] = (overflow[d] ?? 0) + amount;
    } else if ( amount < 0 ) {
      let need = -amount;
      const fromOwn = Math.min(need, Number(own[d]) || 0);
      own[d] = (Number(own[d]) || 0) - fromOwn;
      need -= fromOwn;
      for ( const p of purses ) {
        if ( !need ) break;
        const cur = pc.get(p.id);
        const take = Math.min(need, Number(cur[d]) || 0);
        cur[d] = (Number(cur[d]) || 0) - take;
        need -= take;
      }
    }
  }
  const itemUpdates = purses.map(p => ({ _id: p.id, "system.currency": pc.get(p.id) }));
  if ( itemUpdates.length ) await actor.updateEmbeddedDocuments("Item", itemUpdates, { aid: true });
  await actor.update({ "system.currency": own }, { aidPurse: true });
  if ( coinCount(overflow) > 0 ) await addToCoinPile(actor, overflow, { notify: true });
}

/* ---------- Münzhaufen: Münzen, die nicht mehr in die Geldbörse passen ---------- */

const isCoinPile = item => !!item?.getFlag(ID, "coinPile");
const pileCoins = item => item?.getFlag(ID, "coinPile") ?? {};

function pileLabel(cur) {
  return DENOMS().filter(d => Number(cur[d]) > 0)
    .map(d => `${cur[d]} ${game.i18n.localize(CONFIG.DND5E.currencies[d]?.abbreviation ?? d)}`).join(", ");
}

function pileData(cur) {
  const count = coinCount(cur);
  return {
    name: `${L("Purse.PileName")} (${pileLabel(cur)})`,
    "system.weight.value": Math.round((count / 50) * 100) / 100,
    "system.description.value": `<p>${esc(L("Purse.PileDesc"))}</p><p><strong>${esc(pileLabel(cur))}</strong></p>`,
    [`flags.${ID}.coinPile`]: cur
  };
}

/** Münzen zum Münzhaufen des Charakters hinzufügen (legt ihn bei Bedarf an). */
async function addToCoinPile(actor, coins, { notify = false } = {}) {
  const pile = actor.items.find(isCoinPile);
  const cur = foundry.utils.deepClone(pile ? pileCoins(pile) : {});
  for ( const [d, n] of Object.entries(coins) ) cur[d] = (Number(cur[d]) || 0) + (Number(n) || 0);
  const data = pileData(cur);
  if ( pile ) await pile.update({ ...data, [`flags.${ID}.coinPile`]: cur }, { aid: true });
  else {
    await actor.createEmbeddedDocuments("Item", [foundry.utils.expandObject({
      ...data, type: "loot", img: "icons/commodities/currency/coins-assorted-mix-copper-silver-gold.webp",
      "system.quantity": 1, "system.container": null
    })], { aid: true });
  }
  if ( notify ) ui.notifications.warn(L("Purse.Overflow", { n: coinCount(coins), name: actor.name }));
}

/** Münzhaufen in die Geldbörse(n) bzw. ohne Geldbörsen-Modus in die normale Währung übernehmen. */
async function absorbCoinPile(actor, pile, { quiet = false } = {}) {
  const coins = foundry.utils.deepClone(pileCoins(pile));
  if ( !coinCount(coins) ) return pile.delete();
  if ( !purseActive() ) {
    const own = foundry.utils.deepClone(ownCoins(actor));
    for ( const d of DENOMS() ) own[d] = (Number(own[d]) || 0) + (Number(coins[d]) || 0);
    await actor.update({ "system.currency": own }, { aidPurse: true });
    return pile.delete();
  }
  const purses = pursesOf(actor);
  const updates = [];
  for ( const p of purses ) {
    const cur = foundry.utils.deepClone(p.system.currency ?? {});
    let free = Math.max(0, purseCap(p) - coinCount(cur));
    for ( const d of allowedDenoms() ) {
      const put = Math.min(free, Number(coins[d]) || 0);
      if ( !put ) continue;
      cur[d] = (Number(cur[d]) || 0) + put;
      coins[d] -= put;
      free -= put;
    }
    updates.push({ _id: p.id, "system.currency": cur });
  }
  if ( updates.length ) await actor.updateEmbeddedDocuments("Item", updates, { aid: true });
  if ( !coinCount(coins) ) return pile.delete();
  await pile.update(pileData(coins), { aid: true });
  if ( !quiet ) ui.notifications.warn(L("Purse.StillFull", { n: coinCount(coins) }));
}

/** Lose Münzen in die Geldbörsen packen (so viel Platz ist). */
async function stuffPurses(actor) {
  const own = ownCoins(actor);
  const delta = {};
  const reset = {};
  for ( const d of DENOMS() ) {
    if ( Number(own[d]) > 0 ) { delta[d] = Number(own[d]); reset[d] = 0; }
  }
  if ( !Object.keys(delta).length ) return;
  await actor.update({ "system.currency": { ...own, ...reset } }, { aidPurse: true });
  await applyCoinDelta(actor, delta);
}

/** Klick auf einen Münzhaufen: in die Geldbörse packen. */
function openCoinPile(item) {
  if ( !item?.parent?.isOwner ) return;
  return absorbCoinPile(item.parent, item);
}

async function createPurse(actor) {
  const [purse] = await actor.createEmbeddedDocuments("Item", [{
    name: L("Purse.DefaultName"),
    type: "container",
    img: "icons/containers/bags/coinpouch-simple-leather-tan.webp",
    system: { weight: { value: 0.5, units: "lb" }, quantity: 1 },
    flags: { [ID]: { purse: true } }
  }]);
  return purse;
}

/** Alle Charaktere: Münzen in die Geldbörsen bzw. zurück in die normale Währung. */
async function migrateCoins(toPurse) {
  for ( const actor of game.actors.filter(a => a.type === "character") ) {
    if ( toPurse ) {
      if ( !coinCount(ownCoins(actor)) ) continue;
      if ( !pursesOf(actor).length ) await createPurse(actor);
      await stuffPurses(actor);
    } else {
      const purses = actor.itemTypes.container.filter(isPurse);
      if ( !purses.length ) continue;
      const own = foundry.utils.deepClone(actor._source.system?.currency ?? {});
      for ( const p of purses ) for ( const d of DENOMS() ) own[d] = (Number(own[d]) || 0) + (Number(p.system.currency?.[d]) || 0);
      const empty = Object.fromEntries(DENOMS().map(d => [d, 0]));
      await actor.updateEmbeddedDocuments("Item", purses.map(p => ({ _id: p.id, "system.currency": empty })), { aid: true });
      await actor.update({ "system.currency": own }, { aidPurse: true });
    }
  }
}

async function onPurseToggle(enabled) {
  rerenderSheets();
  if ( game.user !== game.users.activeGM ) return;
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: L("Purse.Title") },
    content: `<p>${esc(L(enabled ? "Purse.MigrateIn" : "Purse.MigrateOut"))}</p>`
  }).catch(() => false);
  if ( ok ) {
    await migrateCoins(enabled);
    ui.notifications.info(L("Purse.Migrated"));
  }
}

function coinIcon(d) {
  const icon = CONFIG.DND5E.currencies?.[d]?.icon;
  return icon ? `<img class="aid-coin" src="${esc(icon)}" alt="" draggable="false">` : `<i class="currency ${d}" inert></i>`;
}

function renderPurses(app, actor) {
  const editable = app.isEditable && actor.isOwner;
  const purses = pursesOf(actor);
  const cards = purses.map(p => {
    const cap = purseCap(p);
    const count = coinCount(p.system.currency);
    const pct = cap ? Math.clamp(Math.round((count / cap) * 100), 0, 100) : 100;
    const capField = game.user.isGM
      ? `<label class="aid-purse-cap" data-tooltip="${esc(L("Purse.Capacity"))}"><span>${count} /</span><input type="number" min="0" step="10" value="${cap}" data-aid-purse-cap="${p.id}" aria-label="${esc(L("Purse.Capacity"))}"></label>`
      : `<span class="aid-captext">${count} / ${cap}</span>`;
    const coins = allowedDenoms().map(d => {
      const label = game.i18n.localize(CONFIG.DND5E.currencies[d]?.label ?? d);
      const v = Number(p.system.currency?.[d]) || 0;
      return `<label class="aid-coin-field" data-tooltip="${esc(label)}">${coinIcon(d)}
          <input type="number" min="0" step="1" value="${v}" data-aid-purse="${p.id}" data-denom="${d}" ${editable ? "" : "disabled"} aria-label="${esc(label)}"></label>`;
    }).join("");
    const unmark = game.user.isGM
      ? `<button type="button" class="aid-combat" data-aid-unpurse="${p.id}" data-tooltip="${esc(L("Purse.Unmark"))}" aria-label="${esc(L("Purse.Unmark"))}"><i class="fa-solid fa-xmark" inert></i></button>` : "";
    return `<div class="aid-purse" data-item-id="${p.id}" data-aid-item="${p.id}">
        <div class="aid-container-header aid-purse-header" ${editable ? "draggable=\"true\"" : ""} data-aid-purse-drag="${p.id}" ${tipAttrs(p, "LEFT")}>
          <i class="fa-solid fa-sack-dollar" inert></i><h3>${esc(p.name)}</h3><span class="aid-spacer"></span>
          <span class="aid-meter ${pct >= 100 ? "full" : ""}"><span style="width:${pct}%"></span></span>${capField}${unmark}
        </div>
        <div class="aid-coins" style="grid-template-columns: repeat(${allowedDenoms().length}, minmax(0, 1fr))">${coins}</div>
      </div>`;
  });
  const own = ownCoins(actor);
  const loose = coinCount(own);
  if ( loose > 0 ) {
    const text = DENOMS().filter(d => Number(own[d]) > 0)
      .map(d => `${own[d]} ${game.i18n.localize(CONFIG.DND5E.currencies[d]?.abbreviation ?? d)}`).join(" · ");
    cards.push(`<div class="aid-loose"><i class="fa-solid fa-triangle-exclamation" inert></i>
        <span>${esc(L(purses.length ? "Purse.Loose" : "Purse.NoPurse"))}: <strong>${esc(text)}</strong></span>
        ${purses.length && editable ? `<button type="button" data-aid-stuff>${esc(L("Purse.Stuff"))}</button>` : ""}</div>`);
  }
  if ( !purses.length && game.user.isGM ) {
    cards.push(`<button type="button" class="aid-purse-new" data-aid-newpurse><i class="fa-solid fa-plus" inert></i> ${esc(L("Purse.Create"))}</button>`);
  } else if ( !purses.length && !loose ) {
    cards.push(`<p class="aid-empty">${esc(L("Purse.None"))}</p>`);
  }
  return `<div class="aid-purses">${cards.join("")}</div>`;
}

function bindPurses(app, actor, root) {
  const box = root.querySelector(".aid-purses");
  if ( !box ) return;
  box.querySelectorAll("[data-aid-purse]").forEach(inp => inp.addEventListener("change", async ev => {
    ev.stopPropagation();
    const p = actor.items.get(inp.dataset.aidPurse);
    if ( !p ) return;
    const d = inp.dataset.denom;
    let v = Math.max(0, Math.trunc(Number(inp.value) || 0));
    const others = coinCount(p.system.currency) - (Number(p.system.currency?.[d]) || 0);
    const cap = purseCap(p);
    if ( others + v > cap ) {
      v = Math.max(0, cap - others);
      ui.notifications.warn(L("Purse.Full", { purse: p.name, cap }));
    }
    await p.update({ [`system.currency.${d}`]: v }, { aid: true });
  }));
  box.querySelectorAll("[data-aid-purse-cap]").forEach(inp => inp.addEventListener("change", async ev => {
    ev.stopPropagation();
    const p = actor.items.get(inp.dataset.aidPurseCap);
    if ( p && game.user.isGM ) await p.setFlag(ID, "capacity", Math.max(0, Math.trunc(Number(inp.value) || 0)));
  }));
  box.querySelectorAll("[data-aid-unpurse]").forEach(b => b.addEventListener("click", async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const p = actor.items.get(b.dataset.aidUnpurse);
    if ( p && game.user.isGM ) await p.unsetFlag(ID, "purse");
  }));
  box.querySelectorAll("[data-aid-purse-drag]").forEach(h => h.addEventListener("dragstart", ev => {
    const p = actor.items.get(h.dataset.aidPurseDrag);
    if ( p ) setDragData(ev, p, { from: "container" });
  }));
  box.querySelector("[data-aid-stuff]")?.addEventListener("click", ev => {
    ev.preventDefault();
    stuffPurses(actor);
  });
  box.querySelector("[data-aid-newpurse]")?.addEventListener("click", async ev => {
    ev.preventDefault();
    await createPurse(actor);
    await stuffPurses(actor);
  });
}

/* -------------------------------------------- */
/*  Boden                                       */
/* -------------------------------------------- */

const lootActive = () => !!game.modules.get(LOOT_ID)?.active;
const pilesActive = () => !!game.modules.get("item-piles")?.active && !!game.itempiles?.API;
const DAS_LOOT_ID = "darsh-loot";
const dasActive = () => !!game.modules.get(DAS_LOOT_ID)?.active && (typeof game.modules.get(DAS_LOOT_ID)?.api?.drop === "function");
const groundAvailable = () => setting("allowGround") && (dasActive() || lootActive() || pilesActive());

function groundPoint(actor) {
  const token = actor.getActiveTokens(true, false)[0] ?? actor.getActiveTokens()[0];
  if ( !token || !canvas?.scene ) return null;
  const gs = canvas.scene.grid.size;
  const a = Math.random() * Math.PI * 2;
  const r = (Math.max(token.document.width, 1) * gs / 2) + (gs * 0.5);
  return { x: Math.round(token.center.x + (Math.cos(a) * r)), y: Math.round(token.center.y + (Math.sin(a) * r)) };
}

async function askQuantity(item) {
  const max = item.system.quantity ?? 1;
  if ( max <= 1 ) return 1;
  const result = await foundry.applications.api.DialogV2.prompt({
    window: { title: L("Ground.Title") },
    content: `<p>${esc(L("Ground.HowMany", { item: item.name }))}</p>
      <input type="number" name="qty" value="${max}" min="1" max="${max}" step="1" autofocus>`,
    ok: { label: L("Ground.Drop"), callback: (event, button) => Number(button.form.elements.qty.value) }
  }).catch(() => null);
  if ( !result ) return null;
  return Math.clamp(Math.floor(result), 1, max);
}

async function dropToGround(actor, item) {
  if ( !groundAvailable() ) return;
  if ( (item.type === "container") && item.system.contents?.size ) return ui.notifications.warn(L("Warn.ContainerNotEmpty"));
  const point = groundPoint(actor);
  if ( !point ) return ui.notifications.warn(L("Warn.NoToken"));
  const quantity = await askQuantity(item);
  if ( !quantity ) return;
  const payload = { itemUuid: item.uuid, actorUuid: actor.uuid, sceneId: canvas.scene.id, point, quantity };
  if ( (quantity >= (item.system.quantity ?? 1)) ) {
    const d = getDoll(actor);
    const sets = getSets(actor);
    detach(d, sets, item.id);
    await actor.update({ ...dollUpdate(d), ...setsUpdate(sets) });
  }
  // DAS · Loot & Trade: legt den Haufen selbst an (fragt den SL im Hintergrund), auch für Spieler.
  if ( dasActive() ) {
    try { return await game.modules.get(DAS_LOOT_ID).api.drop(item, point, quantity); }
    catch ( err ) {
      console.error(`${ID} | DAS Loot & Trade`, err);
      return ui.notifications.error(err?.message ?? String(err));
    }
  }
  if ( game.user.isGM ) return groundHandler(payload, game.user.id);
  const gm = game.users.activeGM;
  if ( !gm ) return ui.notifications.warn(L("Warn.NoGM"));
  game.socket.emit(SOCKET, { action: "ground", gmId: gm.id, userId: game.user.id, payload });
}

async function groundHandler({ itemUuid, actorUuid, sceneId, point, quantity }, userId) {
  const user = game.users.get(userId);
  const actor = await fromUuid(actorUuid);
  const item = await fromUuid(itemUuid);
  if ( !actor || !item || !user || !actor.testUserPermission(user, "OWNER") ) return;
  if ( lootActive() ) {
    try {
      return await game.modules.get(LOOT_ID).api.place(item, point, { quantity, sceneId });
    } catch ( err ) { console.error(`${ID} | Lootplacement`, err); }
  }
  if ( pilesActive() ) {
    try {
      const data = item.toObject();
      delete data._id;
      data.system.container = null;
      data.system.equipped = false;
      await game.itempiles.API.createItemPile({ position: point, sceneId, items: [{ item: data, quantity }] });
      const left = (item.system.quantity ?? 1) - quantity;
      if ( left > 0 ) await item.update({ "system.quantity": left });
      else await item.delete();
    } catch ( err ) { console.error(`${ID} | Item Piles`, err); }
  }
}

/* -------------------------------------------- */
/*  HTML                                        */
/* -------------------------------------------- */

const img = (src, alt = "") => `<img src="${esc(src)}" alt="${esc(alt)}" draggable="false">`;

/** Reichhaltiger dnd5e-Tooltip für einen Gegenstand (wie im normalen Inventar). */
function tipAttrs(item, direction = "RIGHT") {
  const html = `<section class="loading" data-uuid="${item.uuid}"><i class="fas fa-spinner fa-spin-pulse" inert></i></section>`;
  return `data-tooltip-html="${esc(html)}" data-tooltip-class="dnd5e2 dnd5e-tooltip item-tooltip document-tooltip" data-tooltip-direction="${direction}"`;
}

function renderSlot(actor, slot, d, editable) {
  const a = slot;
  const item = actor.items.get(slotItemId(d, slot.id));
  const label = slotLabel(slot);
  const off = item && (item.system.equipped === false);
  return `<div class="aid-slot ${item ? "filled" : "empty"} ${off ? "unworn" : ""}" style="left:${a.x}%;top:${a.y}%"
      data-aid-drop="slot" data-slot="${esc(slot.id)}" ${item ? `data-aid-item="${item.id}" ${tipAttrs(item, slot.x > 50 ? "LEFT" : "RIGHT")}` : `data-tooltip="${esc(label)}"`}>
      <div class="aid-tile" ${item && editable ? "draggable=\"true\"" : ""}>${item ? img(item.img, item.name) + attuneBadge(item) : slotIcon(slot)}</div>
    </div>`;
}

function renderHands(actor, editable) {
  const fixed = getLayout().fixed;
  const data = getSets(actor);
  const set = data.sets[data.active];
  const main = actor.items.get(set.primary);
  const off = actor.items.get(set.secondary);
  const two = isTwoHanded(main);
  const hand = (which, item, ghost = false, extra = "") => {
    const label = L(which === "primary" ? "Sets.Main" : "Sets.Off");
    const real = item && !ghost;
    const pos = fixed[which === "primary" ? "main" : "off"];
    return `<div class="aid-hand ${which} ${item ? "filled" : "empty"} ${ghost ? "ghost" : ""}" style="left:${pos.x}%;top:${pos.y}%" data-aid-drop="weapon" data-set="${data.active}" data-which="${which}"
        ${real ? `data-aid-item="${item.id}" ${tipAttrs(item, which === "primary" ? "RIGHT" : "LEFT")}` : `data-tooltip="${esc(label)}"`} ${real && editable ? "draggable=\"true\"" : ""}>
        ${extra}
        <div class="aid-tile big">${item ? img(item.img, item.name)
    : `<i class="fa-solid ${which === "primary" ? "fa-khanda" : "fa-shield"} aid-slot-icon" inert></i>`}${ghost ? `<span class="aid-2h">${esc(L("Sets.TwoHandedShort"))}</span>` : ""}${real ? attuneBadge(item) : ""}</div>
      </div>`;
  };
  const nums = { 1: "I", 2: "II", 3: "III" };
  const pills = ["1", "2", "3"].map(n => {
    const st = data.sets[n];
    const names = [actor.items.get(st.primary)?.name, actor.items.get(st.secondary)?.name].filter(Boolean).join(" · ") || L("Sets.Empty");
    return `<button type="button" class="aid-setpill ${data.active === n ? "active" : ""}" data-aid-set="${n}" data-aid-drop="setpill" data-set="${n}"
        data-tooltip="${esc(`${L("Sets.Title")} ${nums[n]}: ${names}`)}">${nums[n]}</button>`;
  }).join("");
  return `${hand("primary", main, false, `<div class="aid-setpills">${pills}</div>`)}${hand("secondary", two ? main : off, two)}`;
}

function ammoSelect(actor, container, d) {
  const ammo = container.system.contents?.filter(isAmmo) ?? [];
  if ( !ammo.length ) return "";
  const current = d.ammo && ammo.some(a => a.id === d.ammo) ? d.ammo : "";
  const opts = [`<option value="">${esc(L("Ammo.None"))}</option>`]
    .concat(ammo.map(a => `<option value="${a.id}" ${a.id === current ? "selected" : ""}>${esc(a.name)} ×${a.system.quantity ?? 0}</option>`));
  return `<select class="aid-ammo" data-aid-ammo aria-label="${esc(L("Ammo.Label"))}">${opts.join("")}</select>`;
}

function renderContainerSlots(actor, d, editable) {
  const layout = getLayout();
  const cells = [];
  for ( let i = 0; i < layout.containerSlots; i++ ) {
    const c = actor.items.get(d.containers[i]);
    const primary = i === 0;
    const tip = primary ? `${L("Containers.Primary")} – ${L("Containers.Hint")}` : L("Containers.Drop");
    cells.push(`<div class="aid-cslot ${c ? "filled" : "empty"} ${primary ? "primary" : ""}" data-aid-drop="container" data-index="${i}"
        ${c ? `data-aid-item="${c.id}" ${tipAttrs(c)}` : `data-tooltip="${esc(tip)}"`}>
        ${primary ? `<span class="aid-ctag" aria-label="${esc(L("Containers.Primary"))}">★</span>` : ""}
        ${c ? `<div class="aid-cbody" ${editable ? "draggable=\"true\"" : ""}>${img(c.img, c.name)}${combatToggle(c)}</div>${ammoSelect(actor, c, d)}`
    : `<span class="aid-cplace" aria-label="${esc(L("Containers.Drop"))}"><i class="fa-solid fa-plus" inert></i></span>`}
      </div>`);
  }
  const collapsed = isCollapsed(actor, "aid-cbar");
  return `<section class="aid-cbar ${collapsed ? "collapsed" : ""} ${editable ? "editable" : ""}">
      <header class="aid-container-header" data-aid-cbar-toggle role="button" aria-expanded="${!collapsed}">
        <i class="fa-solid fa-chevron-right aid-chevron" inert></i><h3>${esc(L("Containers.Title"))}</h3>
        <span class="aid-spacer"></span><span class="aid-captext">${esc(L("Containers.Hint"))}</span>
      </header>
      <div class="aid-cslots">${cells.join("")}</div>
    </section>`;
}

function undressBtn(actor, editable) {
  if ( !editable ) return "";
  const items = bodyItems(actor);
  if ( !items.length ) return "";
  const dressed = items.some(i => i.system.equipped);
  const tip = esc(L(dressed ? "Undress.Take" : "Undress.Put"));
  return `<button type="button" class="aid-auto ${dressed ? "" : "active"}" data-aid-undress data-tooltip="${tip}" aria-label="${tip}"><i class="fa-solid ${dressed ? "fa-shirt" : "fa-person"}" inert></i></button>`;
}

function renderDoll(app, actor) {
  const editable = app.isEditable && canEdit(actor);
  const layout = getLayout();
  const d = getDoll(actor);
  const ac = actor.system.attributes?.ac?.value ?? "–";
  const slots = layout.slots.map(s => renderSlot(actor, s, d, editable)).join("");
  const ground = groundAvailable() && editable
    ? `<div class="aid-ground" data-aid-drop="ground"><i class="fa-solid fa-arrow-down-to-line" inert></i> ${esc(L("Ground.Zone"))}</div>` : "";
  const auto = editable
    ? `<button type="button" class="aid-auto" data-aid-auto data-tooltip="${esc(L("Doll.AutoFillHint"))}" aria-label="${esc(L("Doll.AutoFill"))}"><i class="fa-solid fa-wand-magic-sparkles" inert></i></button>` : "";
  const stow = editable
    ? `<button type="button" class="aid-auto" data-aid-stow data-tooltip="${esc(L("Doll.StowAllHint"))}" aria-label="${esc(L("Doll.StowAll"))}"><i class="fa-solid fa-boxes-stacked" inert></i></button>` : "";
  const gear = (game.user.isGM && app.isEditMode)
    ? `<button type="button" class="aid-auto" data-aid-config data-tooltip="${esc(L("Doll.Config"))}" aria-label="${esc(L("Doll.Config"))}"><i class="fa-solid fa-gear" inert></i></button>` : "";
  const palette = actor.isOwner
    ? `<button type="button" class="aid-auto" data-aid-colors data-tooltip="${esc(L("Colors.Button"))}" aria-label="${esc(L("Colors.Button"))}"><i class="fa-solid fa-palette" inert></i></button>` : "";
  return `<aside class="aid-doll ${editable ? "editable" : "locked"} aid-hl-${esc(setting("emptyHighlight"))}" style="--aid-icon-color:${iconColor(actor)}">
      <section class="aid-card">
        <header class="aid-header"><h3 data-tooltip="InventoryDoll v${esc(game.modules.get(ID)?.version ?? "?")}">${esc(L("Doll.Title"))}</h3>${palette}${undressBtn(actor, editable)}${auto}${stow}${gear}<button type="button" class="aid-auto" data-aid-classic data-tooltip="${esc(L("Classic.Switch"))}" aria-label="${esc(L("Classic.Switch"))}"><i class="fa-solid fa-table-list" inert></i></button></header>
        <div class="aid-figure ${backgroundFor(actor) ? "has-bg" : ""}">
          ${backgroundFor(actor) ? `<div class="aid-bg" style='background-image:${esc(cssUrl(backgroundFor(actor)))}'></div>` : ""}
          <div class="aid-portrait">${img(actor.img, actor.name)}</div>
          <div class="aid-ac" style="left:${layout.fixed.ac.x}%;top:${layout.fixed.ac.y}%" data-tooltip="${esc(L("Doll.AC"))}"><span>${esc(L("Doll.ACShort"))}</span><strong>${esc(ac)}</strong></div>
          ${slots}
          ${renderHands(actor, editable)}
        </div>
      </section>
      ${ground}
    </aside>`;
}

function itemSubtitle(item) {
  const type = game.i18n.localize(CONFIG.Item.typeLabels?.[item.type] ?? item.type);
  const sub = item.system.type?.label ?? item.labels?.type ?? "";
  return sub && (sub !== type) ? `${type} · ${sub}` : type;
}

function renderRow(app, item, editable, opts = {}) {
  try { return renderRowUnsafe(app, item, editable, opts); }
  catch ( err ) {
    console.error(`${ID} | Zeile ${item?.name}`, err);
    return `<li class="aid-row aid-row-error"><div class="item-row"><span class="aid-error">⚠ ${esc(item?.name ?? "?")}: ${esc(err.message)}</span></div></li>`;
  }
}

/** Aufgeklappte Beschreibungen (pro Gegenstand, bleibt beim Neuzeichnen erhalten). */
const expandedRows = new Set();

async function fillSummary(row, item) {
  const box = row.querySelector(":scope > .item-description > .wrapper");
  if ( !box ) return;
  const context = await item.getChatData({ secrets: item.isOwner });
  const html = await foundry.applications.handlebars.renderTemplate("systems/dnd5e/templates/items/parts/item-summary.hbs", context);
  box.innerHTML = html;
}

async function toggleRowExpand(row, item) {
  const icon = row.querySelector("[data-aid-act=expand] > i");
  const open = !expandedRows.has(item.uuid);
  if ( open ) {
    expandedRows.add(item.uuid);
    try { await fillSummary(row, item); } catch ( err ) { console.error(`${ID} | Beschreibung`, err); }
    await new Promise(r => requestAnimationFrame(r));
  } else expandedRows.delete(item.uuid);
  row.classList.toggle("collapsed", !open);
  icon?.classList.toggle("fa-compress", open);
  icon?.classList.toggle("fa-expand", !open);
}

/** Wert-Spalte wie im dnd5e-Standardinventar (Preis mit Münzsymbol). */
function priceCell(item) {
  const conceal = !game.user.isGM && (item.system.identified === false);
  const price = item.system.price;
  if ( !price?.value ) return "<span class=\"aid-dim\">–</span>";
  if ( conceal ) return "—";
  const den = price.denomination ?? "gp";
  const label = CONFIG.DND5E.currencies?.[den]?.label ?? den;
  return `${esc(dnd5e.utils?.formatNumber?.(price.value) ?? String(price.value))} <i class="currency ${esc(den)}" aria-label="${esc(game.i18n.localize(label))}" data-tooltip="${esc(game.i18n.localize(label))}"></i>`;
}

/** Schadens-Spalte wie in der dnd5e-Waffenliste (Formel + Schadensart-Symbol). */
function damageCell(item) {
  if ( !game.user.isGM && (item.system.identified === false) ) return "—";
  const rows = (item.labels?.damages ?? []).filter(d => d.firstDamage !== false).map(d => {
    const type = CONFIG.DND5E.damageTypes?.[d.damageType] ?? CONFIG.DND5E.healingTypes?.[d.damageType];
    const label = type?.label ? game.i18n.localize(type.label) : "";
    const icon = type?.icon ? `<span data-tooltip="${esc(label)}" aria-label="${esc(label)}"><dnd5e-icon src="${esc(type.icon)}"></dnd5e-icon></span>` : "";
    return `<span class="aid-dmg-row"><span class="formula">${esc(d.formula ?? "")}</span>${icon}</span>`;
  });
  return rows.length ? rows.join("") : "<span class=\"aid-dim\">–</span>";
}

function renderRowUnsafe(app, item, editable, { damage = false } = {}) {
  const qty = item.system.quantity ?? 1;
  const uses = item.system.uses?.max ? `${item.system.uses.value ?? 0}/${item.system.uses.max}` : "";
  const blocked = !game.user.isGM && inCombat(app.actor) && !isReachable(item);
  const useCell = isConsumable(item) && app.actor.isOwner
    ? `<button type="button" class="aid-use-btn" data-aid-act="use" ${blocked ? `disabled data-tooltip="${esc(L("Warn.NotReachableShort"))}"` : ""}>${esc(L("Row.Use"))}</button>${uses ? `<span class="aid-uses">${esc(uses)}</span>` : ""}`
    : (uses ? esc(uses) : "<span class=\"aid-dim\">–</span>");
  const qtyCell = editable
    ? `<a class="aid-adj" data-aid-act="dec" aria-label="−"><i class="fa-solid fa-minus" inert></i></a><span>${qty}</span><a class="aid-adj" data-aid-act="inc" aria-label="+"><i class="fa-solid fa-plus" inert></i></a>`
    : `<span>${qty}</span>`;
  const own = app.actor.isOwner;
  const btn = (act, icon, label, cls = "") => `<button type="button" class="unbutton item-control aid-ictl ${cls}" data-aid-act="${act}" data-tooltip="${esc(label)}" aria-label="${esc(label)}"><i class="fa-solid ${icon}" inert></i></button>`;
  const hidden = !game.user.isGM && (item.system.identified === false);
  const attune = (own && item.system.attunement && !hidden)
    ? btn("attune", "fa-sun", game.i18n.localize(item.system.attuned ? "DND5E.AttunementAttuned" : (CONFIG.DND5E.attunementTypes[item.system.attunement] ?? "DND5E.Attunement")), item.system.attuned ? "active" : "")
    : "";
  const equip = (own && ("equipped" in item.system) && !isUnarmed(item))
    ? btn("equip", "fa-shield-halved", game.i18n.localize(item.system.equipped ? "DND5E.Equipped" : "DND5E.Unequipped"), item.system.equipped ? "active" : "")
    : "";
  const open = expandedRows.has(item.uuid);
  const expand = btn("expand", open ? "fa-compress" : "fa-expand", game.i18n.localize("DND5E.ToggleDescription"), "always-interactive");
  return `<li class="item aid-row collapsible ${open ? "" : "collapsed"}" data-item-id="${item.id}" data-uuid="${esc(item.uuid)}" data-aid-item="${item.id}" draggable="true">
      <div class="item-row">
        <div class="item-name aid-name" role="button" data-aid-act="open" ${tipAttrs(item, "LEFT")}>
          ${img(item.img, item.name).replace("<img", "<img class=\"item-image gold-icon\"")}
          <div class="name name-stacked"><span class="title">${esc(item.name)}</span><span class="subtitle">${esc(itemSubtitle(item))}</span></div>
        </div>
        ${damage ? `<div class="aid-col aid-col-dmg">${damageCell(item)}</div>` : ""}
        <div class="aid-col aid-col-price">${priceCell(item)}</div>
        <div class="aid-col aid-col-qty">${qtyCell}</div>
        <div class="aid-col aid-col-use">${useCell}</div>
        <div class="aid-col aid-col-ctl">${attune || "<span class=\"aid-ictl-gap\"></span>"}${equip || "<span class=\"aid-ictl-gap\"></span>"}${expand}<a class="aid-ctl" data-context-menu aria-label="${esc(L("Row.More"))}"><i class="fa-solid fa-ellipsis-vertical" inert></i></a></div>
      </div>
      <div class="item-description collapsible-content"><div class="wrapper"></div></div>
    </li>`;
}

function capacityOf(container) {
  const cap = container.system.capacity ?? {};
  try {
    if ( cap.count ) {
      const v = container.system.contentsCount;
      return { value: v, max: cap.count, text: `${v} / ${cap.count}` };
    }
    if ( cap.weight?.value ) {
      const v = Math.round((container.system.contentsWeight ?? 0) * 100) / 100;
      const units = CONFIG.DND5E.weightUnits?.[cap.weight.units]?.abbreviation ?? "";
      return { value: v, max: cap.weight.value, text: `${v} / ${cap.weight.value} ${units}`.trim() };
    }
  } catch ( err ) { /* Kapazität ist optional */ }
  return null;
}

function purseToggle(container) {
  if ( !purseActive() || !game.user.isGM ) return "";
  const tip = esc(L("Purse.Mark"));
  return `<button type="button" class="aid-combat" data-aid-mkpurse="${container.id}" data-tooltip="${tip}" aria-label="${tip}"><i class="fa-solid fa-coins" inert></i></button>`;
}

function combatToggle(container) {
  const ok = container.getFlag(ID, "combatUse") !== false;
  const tip = esc(L(ok ? "Containers.CombatOn" : "Containers.CombatOff"));
  if ( !game.user.isGM ) return ok ? "" : `<span class="aid-combat off" data-tooltip="${tip}"><i class="fa-solid fa-ban" inert></i></span>`;
  return `<button type="button" class="aid-combat ${ok ? "on" : "off"}" data-aid-combat="${container.id}" data-tooltip="${tip}" aria-label="${tip}">
      <i class="fa-solid ${ok ? "fa-hand-fist" : "fa-ban"}" inert></i></button>`;
}

function renderContainerSection(app, container, opts, editable) {
  try { return renderContainerSectionUnsafe(app, container, opts, editable); }
  catch ( err ) {
    console.error(`${ID} | Behälter ${container?.name}`, err);
    return `<div class="aid-container"><div class="aid-container-header"><h3>⚠ ${esc(container?.name ?? "?")}</h3></div><p class="aid-error">${esc(err.message)}</p></div>`;
  }
}

function renderContainerSectionUnsafe(app, container, { primary = false, attached = true, collapsed = false }, editable) {
  const cap = capacityOf(container);
  const pct = cap ? Math.clamp(Math.round((Number(cap.value) / Number(cap.max)) * 100), 0, 100) : 0;
  const items = [...(container.system.contents ?? [])].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const rows = items.length ? items.map(i => renderRow(app, i, editable)).join("")
    : `<li class="aid-empty">${esc(L("Containers.Empty"))}</li>`;
  return `<div class="aid-container container ${collapsed ? "collapsed" : ""} ${attached ? "" : "detached"}" data-item-id="${container.id}" data-uuid="${esc(container.uuid)}">
      <div class="aid-container-header" data-aid-toggle="${container.id}" role="button" aria-expanded="${!collapsed}" ${editable ? "draggable=\"true\"" : ""} ${tipAttrs(container, "LEFT")}>
        <i class="fa-solid fa-chevron-right aid-chevron" inert></i>
        <h3>${esc(container.name)}</h3>
        ${primary ? `<span class="aid-pill">★ ${esc(L("Containers.Primary"))}</span>` : ""}
        ${attached ? "" : `<span class="aid-pill dim">${esc(L("Containers.Detached"))}</span>`}
        <span class="aid-spacer"></span>
        ${purseToggle(container)}${combatToggle(container)}
        ${cap ? `<span class="aid-meter ${pct >= 100 ? "full" : ""}"><span style="width:${pct}%"></span></span><span class="aid-captext">${esc(cap.text)}</span>` : ""}
      </div>
      <div class="aid-container-body">
        <div class="aid-colheads"><span class="aid-spacer"></span><span class="aid-col-price">${esc(L("Row.Price"))}</span><span class="aid-col-qty">${esc(L("Row.Quantity"))}</span><span class="aid-col-use">${esc(L("Row.Uses"))}</span><span class="aid-col-ctl"></span></div>
        <ol class="aid-list unlist">${rows}</ol>
      </div>
    </div>`;
}

/** Virtuelle Liste „Waffen“: alles, was in einem Waffenset liegt (standardmäßig zugeklappt). */
function renderWeaponList(app, actor) {
  const data = getSets(actor);
  const nums = { 1: "I", 2: "II", 3: "III" };
  const where = new Map();
  for ( const [n, st] of Object.entries(data.sets) ) {
    for ( const [k, id] of Object.entries(st) ) {
      if ( !id ) continue;
      const list = where.get(id) ?? [];
      list.push(`${nums[n]} ${L(k === "primary" ? "Sets.Main" : "Sets.Off")}`);
      where.set(id, list);
    }
  }
  const open = !isCollapsed(actor, "aid-weapons");
  const editable = app.isEditable && actor.isOwner;
  const unarmedRows = actor.itemTypes.weapon.filter(isUnarmed).map(item => renderRow(app, item, editable, { damage: true })
    .replace(/<span class="subtitle">[^<]*<\/span>/, `<span class="subtitle">${esc(L("Weapons.Always"))}</span>`)).join("");
  const rows = unarmedRows + [...where.keys()].map(id => actor.items.get(id)).filter(Boolean).map(item => renderRow(app, item, editable, { damage: true })
    .replace(/<span class="subtitle">[^<]*<\/span>/, `<span class="subtitle">${esc(L("Weapons.InSets"))}: ${esc(where.get(item.id).join(", "))}</span>`))
    .join("");
  return `<div class="aid-container aid-weapons ${open ? "" : "collapsed"}">
      <div class="aid-container-header" data-aid-toggle="aid-weapons" role="button" aria-expanded="${open}">
        <i class="fa-solid fa-chevron-right aid-chevron" inert></i>
        <h3><i class="fa-solid fa-khanda" inert></i> ${esc(L("Weapons.Title"))}</h3>
        <span class="aid-spacer"></span><span class="aid-captext">${where.size + actor.itemTypes.weapon.filter(isUnarmed).length}</span>
      </div>
      <div class="aid-container-body">
        <div class="aid-colheads"><span class="aid-spacer"></span><span class="aid-col-dmg">${esc(L("Row.Damage"))}</span><span class="aid-col-price">${esc(L("Row.Price"))}</span><span class="aid-col-qty">${esc(L("Row.Quantity"))}</span><span class="aid-col-use">${esc(L("Row.Uses"))}</span><span class="aid-col-ctl"></span></div>
        <ol class="aid-list unlist">${rows || `<li class="aid-empty">${esc(L("Weapons.Empty"))}</li>`}</ol>
      </div>
    </div>`;
}

function renderContainers(app, actor) {
  if ( gridMode() ) return renderViewBar() + renderGridView(app, actor);
  return renderViewBar() + renderContainerList(app, actor);
}

function renderContainerList(app, actor) {
  const editable = app.isEditable && actor.isOwner;
  const d = getDoll(actor);
  const collapsedSet = { has: id => isCollapsed(actor, id) };
  const attached = d.containers.filter(id => id && (actor.items.get(id)?.type === "container") && !(purseActive() && isPurse(actor.items.get(id))));
  const primary = primaryContainer(actor, d);
  const sections = attached.map(id => renderContainerSection(app, actor.items.get(id),
    { primary: id === primary, attached: true, collapsed: collapsedSet.has(id) }, editable));
  const loose = actor.itemTypes.container.filter(c => !attached.includes(c.id) && !c.system.container
    && !(purseActive() && isPurse(c)) && !d.containers.includes(c.id));
  const title = `<h3 class="aid-unstowed-title">${esc(L("Containers.Unstowed"))}</h3>`;
  // Nicht angelegte Behälter liegen als ganz normale Gegenstände unter „Nicht verstaut“
  const looseList = loose.length ? `<div class="aid-containers aid-unstowed-containers">
      <div class="aid-container aid-loose-list ${isCollapsed(actor, "aid-loose") ? "collapsed" : ""}">
        <div class="aid-container-header aid-loose-header" data-aid-toggle="aid-loose" role="button" aria-expanded="${!isCollapsed(actor, "aid-loose")}">
          <i class="fa-solid fa-chevron-right aid-chevron" inert></i><h3>${esc(L("Containers.Title"))}</h3></div>
        <div class="aid-container-body">
          <div class="aid-colheads"><span class="aid-spacer"></span><span class="aid-col-price">${esc(L("Row.Price"))}</span><span class="aid-col-qty">${esc(L("Row.Quantity"))}</span><span class="aid-col-use">${esc(L("Row.Uses"))}</span><span class="aid-col-ctl"></span></div>
          <ol class="aid-list unlist">${loose.map(c => renderRow(app, c, editable)).join("")}</ol>
        </div>
      </div>
    </div>` : "";
  return `<div class="aid-containers">${renderWeaponList(app, actor)}${sections.join("")}</div>${title}${looseList}`;
}


/* -------------------------------------------- */
/*  Rasteransicht (Kacheln + Detailbereich)     */
/* -------------------------------------------- */

const gridMode = () => setting("viewMode") === "grid";
/** Ausgewählter Gegenstand pro Charakter (nur für diesen Client). */
const gridSelection = new Map();

function renderViewBar() {
  const g = gridMode();
  const b = (mode, icon, label, on) => `<button type="button" class="aid-view-btn ${on ? "active" : ""}" data-aid-view="${mode}" aria-pressed="${on}">
      <i class="fa-solid ${icon}" inert></i> ${esc(label)}</button>`;
  return `<div class="aid-viewbar" role="group" aria-label="${esc(L("View.Label"))}">${b("list", "fa-list", L("View.List"), !g)}${b("grid", "fa-table-cells", L("View.Grid"), g)}</div>`;
}

function renderTile(item, { warn = false, sub = "" } = {}) {
  const qty = item.system.quantity ?? 1;
  const hidden = !game.user.isGM && (item.system.identified === false);
  const badges = [
    (qty > 1) ? `<span class="aid-tile-qty">${qty}</span>` : "",
    (item.system.attuned && !hidden) ? `<span class="aid-tile-dot attuned" data-tooltip="${esc(game.i18n.localize("DND5E.AttunementAttuned"))}"></span>` : "",
    (item.system.equipped && !isUnarmed(item) && (item.type !== "weapon")) ? `<span class="aid-tile-dot equipped"></span>` : "",
    item.system.uses?.max ? `<span class="aid-tile-uses">${item.system.uses.value ?? 0}/${item.system.uses.max}</span>` : ""
  ].join("");
  return `<li class="aid-tile ${warn ? "warn" : ""}" data-item-id="${item.id}" data-uuid="${esc(item.uuid)}" data-aid-item="${item.id}"
      data-name="${esc(item.name.toLowerCase())}" ${sub ? `data-aid-sub="${esc(sub)}"` : ""} draggable="true" ${tipAttrs(item, "UP")}>
      <button type="button" class="aid-tile-btn" aria-label="${esc(item.name)}">${img(item.img, item.name)}${badges}</button>
    </li>`;
}

function tileGrid(items, { empty = "", cap = null, warn = false, subs = null } = {}) {
  const tiles = items.map(i => renderTile(i, { warn, sub: subs?.get(i.id) ?? "" })).join("");
  // Bei einer Stückzahl-Kapazität zeigen leere Felder, wie viel noch hineinpasst
  let free = "";
  if ( cap?.max && (cap.type !== "weight") ) {
    const n = Math.min(Math.max(0, Number(cap.max) - items.length), 40 - items.length);
    free = Array.from({ length: Math.max(0, n) }, () => `<li class="aid-tile-free" aria-hidden="true"></li>`).join("");
  }
  if ( !tiles && !free ) return `<p class="aid-empty">${esc(empty)}</p>`;
  return `<ol class="aid-tiles unlist">${tiles}${free}</ol>`;
}

function gridSection({ id, itemId = null, title, extra = "", meta = "", body, collapsed = false, cls = "", editable = false, tip = "" }) {
  return `<div class="aid-container aid-grid-section ${cls} ${collapsed ? "collapsed" : ""}" ${itemId ? `data-item-id="${itemId}"` : ""}>
      <div class="aid-container-header" data-aid-toggle="${esc(id)}" role="button" aria-expanded="${!collapsed}" ${editable && itemId ? "draggable=\"true\"" : ""} ${tip}>
        <i class="fa-solid fa-chevron-right aid-chevron" inert></i><h3>${title}</h3>${extra}<span class="aid-spacer"></span>${meta}
      </div>
      <div class="aid-container-body">${body}</div>
    </div>`;
}

function renderGridView(app, actor) {
  const editable = app.isEditable && actor.isOwner;
  const d = getDoll(actor);
  const sections = [];

  // Waffen (aus den Waffensets) inkl. waffenlosem Schlag
  const nums = { 1: "I", 2: "II", 3: "III" };
  const where = new Map();
  for ( const [n, st] of Object.entries(getSets(actor).sets) ) {
    for ( const [k, id] of Object.entries(st) ) {
      if ( !id ) continue;
      where.set(id, [...(where.get(id) ?? []), `${nums[n]} ${L(k === "primary" ? "Sets.Main" : "Sets.Off")}`]);
    }
  }
  const weapons = [...actor.itemTypes.weapon.filter(isUnarmed), ...[...where.keys()].map(id => actor.items.get(id)).filter(Boolean)];
  const subs = new Map([...where].map(([id, l]) => [id, l.join(", ")]));
  sections.push(gridSection({ id: "aid-weapons", title: `<i class="fa-solid fa-khanda" inert></i> ${esc(L("Weapons.Title"))}`,
    meta: `<span class="aid-captext">${weapons.length}</span>`, body: tileGrid(weapons, { empty: L("Weapons.Empty"), subs }),
    collapsed: isCollapsed(actor, "aid-weapons"), cls: "aid-weapons" }));

  // Angebundene Behälter
  const attached = d.containers.filter(id => id && (actor.items.get(id)?.type === "container") && !(purseActive() && isPurse(actor.items.get(id))));
  const primary = primaryContainer(actor, d);
  for ( const id of attached ) {
    const c = actor.items.get(id);
    try {
      const cap = capacityOf(c);
      const pct = cap ? Math.clamp(Math.round((Number(cap.value) / Number(cap.max)) * 100), 0, 100) : 0;
      const items = [...(c.system.contents ?? [])].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
      sections.push(gridSection({ id, itemId: id, title: esc(c.name), editable, tip: tipAttrs(c, "LEFT"),
        extra: primary === id ? `<span class="aid-pill">★ ${esc(L("Containers.Primary"))}</span>` : "",
        meta: `${purseToggle(c)}${combatToggle(c)}${cap ? `<span class="aid-meter ${pct >= 100 ? "full" : ""}"><span style="width:${pct}%"></span></span><span class="aid-captext">${esc(cap.text)}</span>` : ""}`,
        body: tileGrid(items, { empty: L("Containers.Empty"), cap }), collapsed: isCollapsed(actor, id) }));
    } catch ( err ) {
      console.error(`${ID} | Behälter ${c?.name}`, err);
      sections.push(`<p class="aid-error">⚠ ${esc(c?.name ?? "?")}: ${esc(err.message)}</p>`);
    }
  }

  // Nicht verstaut (inkl. loser Behälter und Münzhaufen)
  const loose = unstowedItems(actor).filter(i => !isUnarmed(i) && !d.containers.includes(i.id));
  const warn = !!(setting("unstowedMovement") && loose.length);
  sections.push(gridSection({ id: "aid-loose", title: esc(L("Containers.Unstowed")),
    meta: warn ? `<span class="aid-captext aid-warntext">${esc(L("View.HalfMove"))}</span>` : `<span class="aid-captext">${loose.length}</span>`,
    body: tileGrid(loose, { empty: L("View.NothingLoose"), warn }), collapsed: isCollapsed(actor, "aid-loose"), cls: `aid-unstowed-grid ${warn ? "warn" : ""}` }));

  // Auswahl: gespeichert, sonst nichts
  let sel = actor.items.get(gridSelection.get(actor.id));
  if ( sel && !inInventory(sel) && !isUnarmed(sel) ) sel = null;
  return `<div class="aid-gridview">
      <div class="aid-containers aid-grid-main">${sections.join("")}</div>
      ${renderDetail(app, actor, sel)}
    </div>`;
}

function locationOf(actor, item) {
  if ( isUnarmed(item) ) return L("Weapons.Always");
  const parts = [];
  const c = item.system.container ? actor.items.get(item.system.container) : null;
  parts.push(c ? c.name : (wornIds(actor).has(item.id) ? L("View.Worn") : L("Containers.Unstowed")));
  const nums = { 1: "I", 2: "II", 3: "III" };
  for ( const [n, st] of Object.entries(getSets(actor).sets) ) {
    for ( const [k, id] of Object.entries(st) ) if ( id === item.id ) parts.push(`Set ${nums[n]} ${L(k === "primary" ? "Sets.Main" : "Sets.Off")}`);
  }
  return parts.join(" · ");
}

function renderDetail(app, actor, item) {
  if ( !item ) return `<aside class="aid-detail empty" aria-label="${esc(L("View.Detail"))}"><p>${esc(L("View.Pick"))}</p></aside>`;
  const own = actor.isOwner;
  const hidden = !game.user.isGM && (item.system.identified === false);
  const qty = item.system.quantity ?? 1;
  const weight = Number(item.system.weight?.value ?? 0);
  const units = item.system.weight?.units ?? "";
  const unitLabel = CONFIG.DND5E.weightUnits?.[units]?.abbreviation ?? units;
  const rows = [];
  if ( item.type === "weapon" ) rows.push([L("Row.Damage"), damageCell(item)]);
  if ( item.system.armor?.value && !hidden ) rows.push([game.i18n.localize("DND5E.ArmorClass"), esc(String(item.system.armor.value))]);
  rows.push([L("Row.Price"), priceCell(item)]);
  if ( weight ) rows.push([L("Row.Weight"), `${esc(String(Math.round(weight * 100) / 100))} ${esc(unitLabel)}`]);
  rows.push([L("Row.Quantity"), own && !isUnarmed(item)
    ? `<a class="aid-adj" data-aid-act="dec" aria-label="−"><i class="fa-solid fa-minus" inert></i></a> <span>${qty}</span> <a class="aid-adj" data-aid-act="inc" aria-label="+"><i class="fa-solid fa-plus" inert></i></a>`
    : String(qty)]);
  if ( item.system.uses?.max ) rows.push([L("Row.Uses"), `${item.system.uses.value ?? 0} / ${item.system.uses.max}`]);
  rows.push([L("View.Where"), esc(locationOf(actor, item))]);
  const btn = (act, label, cls = "") => `<button type="button" class="aid-detail-btn ${cls}" data-aid-act="${act}">${label}</button>`;
  const actions = [];
  if ( own && item.system.activities?.size ) actions.push(btn("use", `<i class="fa-solid fa-hand-sparkles" inert></i> ${esc(L("Row.Use"))}`, "primary"));
  if ( own && isCoinPile(item) ) actions.push(btn("pile", `<i class="fa-solid fa-coins" inert></i> ${esc(L("View.ToPurse"))}`, "primary"));
  if ( own && ("equipped" in item.system) && !isUnarmed(item) ) actions.push(btn("equip",
    `<i class="fa-solid fa-shield-halved" inert></i> ${esc(game.i18n.localize(item.system.equipped ? "DND5E.Equipped" : "DND5E.Unequipped"))}`, item.system.equipped ? "on" : ""));
  if ( own && item.system.attunement && !hidden ) actions.push(btn("attune",
    `<i class="fa-solid fa-sun" inert></i> ${esc(game.i18n.localize(item.system.attuned ? "DND5E.AttunementAttuned" : "DND5E.Attunement"))}`, item.system.attuned ? "on" : ""));
  actions.push(btn("sheet", `<i class="fa-solid fa-book-open" inert></i> ${esc(L("View.Sheet"))}`));
  return `<aside class="aid-detail" aria-label="${esc(L("View.Detail"))}" data-item-id="${item.id}" data-uuid="${esc(item.uuid)}" data-aid-item="${item.id}">
      <header class="aid-detail-head">
        ${img(item.img, item.name)}
        <div><h3>${esc(item.name)}</h3><span class="subtitle">${esc(itemSubtitle(item))}</span></div>
        <a class="aid-ctl" data-context-menu aria-label="${esc(L("Row.More"))}"><i class="fa-solid fa-ellipsis-vertical" inert></i></a>
      </header>
      <dl class="aid-detail-facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>
      <div class="aid-detail-desc"><i class="fas fa-spinner fa-spin-pulse" inert></i></div>
      <div class="aid-detail-actions">${actions.join("")}</div>
    </aside>`;
}

async function fillDetailDesc(aside, item) {
  const box = aside?.querySelector(".aid-detail-desc");
  if ( !box ) return;
  try {
    const context = await item.getChatData({ secrets: item.isOwner });
    box.innerHTML = await foundry.applications.handlebars.renderTemplate("systems/dnd5e/templates/items/parts/item-summary.hbs", context);
  } catch ( err ) {
    console.error(`${ID} | Beschreibung`, err);
    box.innerHTML = "";
  }
}

function bindGridView(app, actor, tab) {
  const editable = app.isEditable && actor.isOwner;
  const view = tab.querySelector(".aid-gridview");
  if ( !view ) return;
  const select = id => {
    gridSelection.set(actor.id, id);
    const item = actor.items.get(id);
    const old = view.querySelector(".aid-detail");
    const tmp = document.createElement("div");
    tmp.innerHTML = renderDetail(app, actor, item);
    const aside = tmp.firstElementChild;
    old.replaceWith(aside);
    view.querySelectorAll(".aid-tile.selected").forEach(t => t.classList.remove("selected"));
    view.querySelector(`.aid-tile[data-aid-item="${id}"]`)?.classList.add("selected");
    bindDetail(app, actor, aside, item, editable);
  };
  view.querySelectorAll(".aid-tile").forEach(tile => {
    const item = actor.items.get(tile.dataset.aidItem);
    if ( !item ) return;
    if ( gridSelection.get(actor.id) === item.id ) tile.classList.add("selected");
    tile.addEventListener("dragstart", ev => setDragData(ev, item, { from: tile.closest(".aid-weapons") ? "weaponlist" : "container" }));
    const b = tile.querySelector(".aid-tile-btn");
    b?.addEventListener("click", ev => { ev.preventDefault(); select(item.id); });
    b?.addEventListener("dblclick", ev => { ev.preventDefault(); useItem(item, ev); });
  });
  const aside = view.querySelector(".aid-detail");
  const sel = actor.items.get(aside?.dataset.aidItem);
  if ( sel ) bindDetail(app, actor, aside, sel, editable);
}

function bindDetail(app, actor, aside, item, editable) {
  if ( !aside || !item ) return;
  const on = (act, fn) => aside.querySelectorAll(`[data-aid-act="${act}"]`).forEach(el => el.addEventListener("click", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    fn(ev);
  }));
  on("use", ev => {
    if ( !game.user.isGM && inCombat(actor) && !isReachable(item) ) return ui.notifications.warn(L("Warn.NotReachable", { item: item.name }));
    item.use({ event: ev });
  });
  on("pile", () => openCoinPile(item));
  on("equip", () => actor.isOwner && item.update({ "system.equipped": !item.system.equipped }));
  on("attune", () => actor.isOwner && item.update({ "system.attuned": !item.system.attuned }));
  on("sheet", () => item.sheet.render(true));
  on("inc", () => editable && item.update({ "system.quantity": (item.system.quantity ?? 0) + 1 }));
  on("dec", () => editable && item.update({ "system.quantity": Math.max(0, (item.system.quantity ?? 0) - 1) }));
  const ctl = aside.querySelector("[data-context-menu]");
  const CM = globalThis.dnd5e?.applications?.ContextMenu5e;
  if ( ctl && CM?.triggerEvent ) ctl.addEventListener("click", CM.triggerEvent);
  fillDetailDesc(aside, item);
}

function bindViewBar(app, tab) {
  tab.querySelectorAll("[data-aid-view]").forEach(b => b.addEventListener("click", async ev => {
    ev.preventDefault();
    const mode = b.dataset.aidView;
    if ( setting("viewMode") === mode ) return;
    await game.settings.set(ID, "viewMode", mode);
  }));
}

/* -------------------------------------------- */
/*  Einbau in den Bogen                         */
/* -------------------------------------------- */

function parseDrop(event) {
  const dt = event.dataTransfer;
  for ( const type of ["application/json", "text/plain"] ) {
    try {
      const raw = dt?.getData(type);
      if ( raw ) return JSON.parse(raw);
    } catch { /* nächstes Format */ }
  }
  return null;
}

/** Aus einem Stapel (Menge > 1) genau ein Stück abtrennen; der Rest bleibt, wo er ist. */
async function splitOne(actor, item) {
  const qty = Number(item.system.quantity ?? 1) || 1;
  if ( qty <= 1 ) return item;
  const data = item.toObject();
  delete data._id;
  foundry.utils.setProperty(data, "system.quantity", 1);
  foundry.utils.setProperty(data, "system.container", null);
  if ( data.system?.equipped !== undefined ) data.system.equipped = false;
  const [created] = await actor.createEmbeddedDocuments("Item", [data], { aid: true });
  await item.update({ "system.quantity": qty - 1 }, { aid: true });
  debug("Stapel geteilt:", item.name, `${qty} → ${qty - 1} + 1`);
  return created ?? item;
}

/** Abgelegten Gegenstand wieder auf einen gleichen Stapel im selben Behälter legen. */
async function mergeIntoStack(actor, itemId) {
  const item = actor.items.get(itemId);
  if ( !item || (item.type === "container") ) return;
  const worn = wornIds(actor);
  if ( worn.has(item.id) ) return;
  const same = actor.items.find(i => (i.id !== item.id) && (i.type === item.type) && (i.name === item.name)
    && ((i.system.container ?? null) === (item.system.container ?? null)) && !worn.has(i.id)
    && ((i.system.identifier ?? "") === (item.system.identifier ?? "")) && !i.system.equipped);
  if ( !same ) return;
  await same.update({ "system.quantity": (Number(same.system.quantity) || 0) + (Number(item.system.quantity) || 1) }, { aid: true });
  await item.delete();
  debug("Wieder auf den Stapel gelegt:", item.name);
}

async function resolveDropItem(actor, data) {
  if ( data?.type !== "Item" ) return null;
  const item = await Item.implementation.fromDropData(data).catch(() => null);
  if ( !item ) return null;
  if ( item.parent === actor ) return item;
  if ( !actor.isOwner ) return null;
  const obj = item.toObject();
  delete obj._id;
  foundry.utils.setProperty(obj, "system.container", null);
  const [created] = await actor.createEmbeddedDocuments("Item", [obj]);
  return created ?? null;
}

function setDragData(event, item, extra = {}) {
  const data = { ...item.toDragData(), aidFrom: extra.from ?? null };
  if ( extra.set ) Object.assign(data, { aidSet: extra.set, aidWhich: extra.which });
  const json = JSON.stringify(data);
  event.dataTransfer.setData("text/plain", json);
  event.dataTransfer.setData("application/json", json);
  event.dataTransfer.effectAllowed = "copyMove";
  event.stopPropagation();
}

/** Tooltip des Elements anzeigen und – sobald geladen – als eigenes Fenster festhalten. */
async function lockTooltip(el) {
  const tm = game.tooltip;
  if ( !tm ) return;
  if ( tm.element !== el ) {
    const { tooltipHtml: html, tooltipClass: cssClass, tooltipDirection: direction } = el.dataset;
    const content = document.createElement("div");
    content.innerHTML = html ?? "";
    tm.activate(el, { content: content.firstElementChild ?? content, cssClass, direction });
  }
  for ( let i = 0; i < 40; i++ ) {
    if ( !tm.tooltip?.querySelector(".loading") ) break;
    await new Promise(r => setTimeout(r, 25));
  }
  if ( tm.element === el ) tm.lockTooltip?.();
}

function bindDoll(app, actor, aside) {
  const editable = app.isEditable && canEdit(actor);

  // Ziehen aus der Paperdoll
  aside.querySelectorAll("[data-aid-item] [draggable=\"true\"], [data-aid-item][draggable=\"true\"]").forEach(el => {
    el.addEventListener("dragstart", ev => {
      const host = el.closest("[data-aid-item]");
      const item = actor.items.get(host.dataset.aidItem);
      if ( item ) setDragData(ev, item, { from: "doll", set: host.dataset.set, which: host.dataset.which });
    });
  });

  // Doppelklick öffnet den Gegenstand
  aside.querySelectorAll("[data-aid-item]").forEach(el => {
    el.addEventListener("click", ev => {
      if ( ev.target.closest("select, button, input") ) return;
      ev.preventDefault();
      const item = actor.items.get(el.dataset.aidItem);
      if ( ev.altKey && (el.dataset.aidDrop === "slot") && editable ) return toggleWorn(actor, item);
      useItem(item, ev);
    });
    el.addEventListener("contextmenu", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      const item = actor.items.get(el.dataset.aidItem);
      if ( !item ) return;
      if ( ev.shiftKey && editable ) {
        if ( el.dataset.aidDrop === "weapon" ) return removeFromSet(actor, item, el.dataset.set, el.dataset.which);
        return unequip(actor, item, el.dataset.aidDrop === "container" ? null : undefined);
      }
      if ( ev.altKey ) return lockTooltip(el);
      game.tooltip?.deactivate?.();
      item.sheet.render(true);
    });
  });

  aside.querySelector("[data-aid-cbar-toggle]")?.addEventListener("click", async ev => {
    if ( ev.target.closest("button, select, input") ) return;
    const bar = aside.closest(".aid-cbar") ?? aside;
    bar.classList.toggle("collapsed");
    await setCollapsed(actor, "aid-cbar", bar.classList.contains("collapsed"));
  });

  aside.querySelectorAll("[data-aid-combat]").forEach(b => b.addEventListener("click", async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const c = actor.items.get(b.dataset.aidCombat);
    if ( c && game.user.isGM ) await c.setFlag(ID, "combatUse", c.getFlag(ID, "combatUse") === false);
  }));

  aside.querySelectorAll("[data-aid-set]").forEach(b => b.addEventListener("click", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    if ( editable || actor.isOwner ) switchSet(actor, b.dataset.aidSet);
  }));

  aside.querySelector("[data-aid-undress]")?.addEventListener("click", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    toggleUndress(actor);
  });

  aside.querySelector("[data-aid-classic]")?.addEventListener("click", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    toggleClassic();
  });

  aside.querySelector("[data-aid-colors]")?.addEventListener("click", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    new IconColorMenu({ focusActor: actor.id }).render({ force: true });
  });

  aside.querySelector("[data-aid-config]")?.addEventListener("click", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    if ( game.user.isGM ) new LayoutEditor().render({ force: true });
  });

  aside.querySelector("[data-aid-auto]")?.addEventListener("click", ev => {
    ev.preventDefault();
    autoFill(actor);
  });

  aside.querySelector("[data-aid-stow]")?.addEventListener("click", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    stowUnstowed(actor).catch(err => console.error(`${ID} | Nicht Verstautes einsortieren`, err));
  });

  aside.querySelectorAll("[data-aid-ammo]").forEach(s => {
    s.addEventListener("change", ev => {
      ev.stopPropagation();
      setAmmo(actor, s.value);
    });
    s.addEventListener("click", ev => ev.stopPropagation());
  });

  if ( !editable ) return;

  // Ablegen auf der Paperdoll
  aside.addEventListener("dragover", ev => {
    const t = ev.target.closest("[data-aid-drop]");
    if ( !t ) return;
    ev.preventDefault();
    aside.querySelectorAll(".aid-over").forEach(e => e !== t && e.classList.remove("aid-over"));
    t.classList.add("aid-over");
  });
  aside.addEventListener("dragleave", ev => {
    const t = ev.target.closest("[data-aid-drop]");
    if ( t && !t.contains(ev.relatedTarget) ) t.classList.remove("aid-over");
  });
  aside.addEventListener("drop", async ev => {
    const t = ev.target.closest("[data-aid-drop]");
    aside.querySelectorAll(".aid-over").forEach(e => e.classList.remove("aid-over"));
    ev.preventDefault();
    ev.stopPropagation();
    if ( !t ) return;
    const data = parseDrop(ev);
    if ( data?.type !== "Item" ) return;
    const kind = t.dataset.aidDrop;
    if ( kind === "ground" ) {
      const item = await Item.implementation.fromDropData(data).catch(() => null);
      if ( item?.parent === actor ) await dropToGround(actor, item);
      return;
    }
    let item = await resolveDropItem(actor, data);
    if ( !item ) return;
    if ( ["slot", "weapon", "setpill", "container"].includes(kind) && !wornIds(actor).has(item.id) ) item = await splitOne(actor, item);
    if ( kind === "slot" ) return equipToSlot(actor, item, t.dataset.slot, { force: ev.shiftKey });
    if ( kind === "weapon" ) return assignWeapon(actor, item, t.dataset.set, t.dataset.which);
    if ( kind === "setpill" ) {
      const st = getSets(actor).sets[t.dataset.set];
      const main = actor.items.get(st.primary);
      let which = "primary";
      if ( isShield(item) ) which = "secondary";
      else if ( main && (main.id !== item.id) && !isTwoHanded(main) && !isTwoHanded(item) && !st.secondary ) which = "secondary";
      return assignWeapon(actor, item, t.dataset.set, which);
    }
    if ( kind === "container" ) return assignContainer(actor, item, Number(t.dataset.index), { force: ev.shiftKey });
  });
}

function bindContainers(app, actor, tab) {
  const editable = app.isEditable && actor.isOwner;
  for ( const wrap of tab.querySelectorAll(".aid-containers") ) bindContainerWrap(app, actor, wrap, editable);
}

function bindContainerWrap(app, actor, wrap, editable) {

  wrap.querySelectorAll("[data-aid-mkpurse]").forEach(b => b.addEventListener("click", async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const c = actor.items.get(b.dataset.aidMkpurse);
    if ( c && game.user.isGM ) await c.setFlag(ID, "purse", true);
  }));

  wrap.querySelectorAll("[data-aid-combat]").forEach(b => b.addEventListener("click", async ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const c = actor.items.get(b.dataset.aidCombat);
    if ( c && game.user.isGM ) await c.setFlag(ID, "combatUse", c.getFlag(ID, "combatUse") === false);
  }));

  wrap.querySelectorAll(".aid-container-header[draggable=\"true\"]").forEach(h => h.addEventListener("dragstart", ev => {
    const c = actor.items.get(h.dataset.aidToggle);
    if ( c ) setDragData(ev, c, { from: "container" });
  }));

  wrap.querySelectorAll("[data-aid-toggle]").forEach(h => h.addEventListener("click", async ev => {
    if ( ev.target.closest("a, button, select, input") ) return;
    const id = h.dataset.aidToggle;
    const box = h.closest(".aid-container");
    box.classList.toggle("collapsed");
    h.setAttribute("aria-expanded", String(!box.classList.contains("collapsed")));
    await setCollapsed(actor, id, box.classList.contains("collapsed"));
  }));

  wrap.querySelectorAll(".aid-row").forEach(row => {
    const item = actor.items.get(row.dataset.aidItem);
    if ( !item ) return;
    row.addEventListener("dragstart", ev => setDragData(ev, item, { from: row.closest(".aid-weapons") ? "weaponlist" : "container" }));
    row.querySelector("[data-aid-act=open]")?.addEventListener("click", ev => {
      ev.preventDefault();
      useItem(item, ev);
    });
    row.querySelector("[data-aid-act=use]")?.addEventListener("click", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      if ( !game.user.isGM && inCombat(actor) && !isReachable(item) ) return ui.notifications.warn(L("Warn.NotReachable", { item: item.name }));
      item.use({ event: ev });
    });
    row.querySelectorAll("[data-aid-act=inc], [data-aid-act=dec]").forEach(a => a.addEventListener("click", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      if ( !editable ) return;
      const q = item.system.quantity ?? 0;
      item.update({ "system.quantity": Math.max(0, q + (a.dataset.aidAct === "inc" ? 1 : -1)) });
    }));
    row.querySelector("[data-aid-act=equip]")?.addEventListener("click", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      if ( !actor.isOwner ) return;
      item.update({ "system.equipped": !item.system.equipped });
    });
    row.querySelector("[data-aid-act=attune]")?.addEventListener("click", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      if ( !actor.isOwner ) return;
      item.update({ "system.attuned": !item.system.attuned });
    });
    row.querySelector("[data-aid-act=expand]")?.addEventListener("click", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      toggleRowExpand(row, item);
    });
    if ( expandedRows.has(item.uuid) ) fillSummary(row, item).catch(err => console.error(`${ID} | Beschreibung`, err));
    const ctl = row.querySelector("[data-context-menu]");
    const CM = globalThis.dnd5e?.applications?.ContextMenu5e;
    if ( ctl && CM?.triggerEvent ) ctl.addEventListener("click", CM.triggerEvent);
  });
}

/** Zeile oder Behälter aus der rechten Spalte verschieben (statt dnd5e-Kopie). */
async function moveBetweenContainers(actor, data, event) {
  const item = await Item.implementation.fromDropData(data).catch(() => null);
  if ( item?.parent !== actor ) return false;
  if ( !actor.isOwner ) return true;
  const target = event.target.closest(".aid-container[data-item-id]")?.dataset.itemId ?? null;
  if ( target === item.id ) return true;
  // Nicht in sich selbst oder einen eigenen Unterbehälter legen
  let id = target;
  const seen = new Set();
  while ( id && !seen.has(id) ) {
    if ( id === item.id ) return true;
    seen.add(id);
    id = actor.items.get(id)?.system.container;
  }
  if ( (item.system.container ?? null) === target ) return true;
  const d = getDoll(actor);
  if ( d.containers.includes(item.id) || d.slots.some(e => e.i === item.id) ) {
    await unequip(actor, item, target);
    return true;
  }
  await actor.updateEmbeddedDocuments("Item", [{ _id: item.id, "system.container": target }], { aid: true });
  return true;
}

/**
 * Drops auf dem Bogen abfangen: Was von der Paperdoll in die rechte Spalte gezogen wird, wird abgelegt
 * (in den Ziel-Behälter oder den Primär-Behälter). Drops auf der Paperdoll selbst verarbeitet nur die Paperdoll.
 * @returns {Promise<boolean>} true, wenn der Drop erledigt ist.
 */
async function handleSheetDrop(app, event) {
  const actor = app.actor;
  if ( !actor || (actor.type !== "character") ) return false;
  if ( event.target?.closest?.(".aid-doll, .aid-cbar") ) return true;
  if ( !event.target?.closest?.(".tab.aid-tab") ) return false;
  const data = parseDrop(event);
  if ( data?.aidFrom === "weaponlist" ) return true;
  if ( (data?.type !== "Item") || !["doll", "container"].includes(data.aidFrom) ) return false;
  if ( data.aidFrom === "container" ) return moveBetweenContainers(actor, data, event);
  if ( !canEdit(actor) ) return true;
  const item = await Item.implementation.fromDropData(data).catch(() => null);
  if ( item?.parent !== actor ) return true;
  const target = event.target.closest(".aid-container[data-item-id]")?.dataset.itemId;
  if ( target === item.id ) return true;
  if ( data.aidSet ) await removeFromSet(actor, item, data.aidSet, data.aidWhich, target ?? undefined);
  else await unequip(actor, item, target ?? undefined);
  return true;
}

/** Suche und Filter des Inventars (dnd5e-Regeln) auch auf die Behälterlisten anwenden. */
function applySearch(tab, controls) {
  controls ??= tab.querySelector("item-list-controls");
  const input = controls?.querySelector("search > input, input[type=text]");
  const state = controls?.state ?? {};
  const q = String(state.name ?? input?.value ?? "").trim().toLowerCase();
  let allowed = null;
  try {
    if ( state.properties?.size && controls.app?._filterChildren ) {
      allowed = new Set(controls.app._filterChildren("items", state.properties).map(i => i.id));
    }
  } catch ( err ) { console.warn(`${ID} | Filter`, err); }
  const active = !!q || !!allowed;
  for ( const box of tab.querySelectorAll(".aid-containers .aid-container") ) {
    const boxMatch = !!q && !allowed && box.querySelector(".aid-container-header h3")?.textContent.toLowerCase().includes(q);
    let any = false;
    for ( const row of box.querySelectorAll(".aid-row, .aid-tile") ) {
      const passesFilter = !allowed || allowed.has(row.dataset.itemId);
      const name = row.dataset.name ?? row.querySelector(".title")?.textContent.toLowerCase() ?? "";
      const passesName = !q || boxMatch || name.includes(q);
      const hit = passesFilter && passesName;
      row.classList.toggle("aid-search-hidden", !hit);
      any ||= hit;
    }
    box.classList.toggle("aid-search-hidden", active && !any && !boxMatch);
    // Nur eine Namenssuche klappt zugeklappte Behälter auf – aktive Filter respektieren den gespeicherten Zustand
    box.classList.toggle("aid-searching", !!q);
  }
}

function bindSearch(tab) {
  applySearch(tab);
  if ( tab.dataset.aidSearch ) return;
  tab.dataset.aidSearch = "1";
  const later = foundry.utils.debounce(() => applySearch(tab), 120);
  tab.addEventListener("input", ev => { if ( ev.target.closest("item-list-controls") ) later(); });
  tab.addEventListener("click", ev => { if ( ev.target.closest("item-list-controls") ) later(); });
}

function hideWornRows(actor, tab) {
  const worn = setting("hideWornInList") ? wornIds(actor) : new Set();
  // Waffenloser Schlag gehört nur in „Waffen“, nie unter „Nicht verstaut“
  for ( const w of actor.itemTypes.weapon ) if ( isUnarmed(w) ) worn.add(w.id);
  const list = tab.querySelector(".inventory-element .items-list");
  if ( !list ) return;
  for ( const li of list.querySelectorAll("li.item[data-item-id]") ) {
    li.classList.toggle("aid-hidden", worn.has(li.dataset.itemId));
  }
  for ( const section of list.querySelectorAll(":scope > .items-section") ) {
    const visible = section.querySelector("li.item[data-item-id]:not(.aid-hidden)");
    section.classList.toggle("aid-hidden", !visible && !!section.querySelector("li.item[data-item-id]"));
  }
}

/** Figur an die sichtbare Höhe des Fensters anpassen (wächst nicht über 440 px Breite). */
function fitDoll(tab, aside) {
  const host = tab.closest(".tab-body") ?? tab.parentElement ?? tab;
  const fit = () => {
    if ( !aside.isConnected ) return ro.disconnect();
    const h = host.clientHeight;
    if ( h ) aside.style.setProperty("--aid-fit-h", `${Math.max(200, h - 100)}px`);
  };
  const ro = new ResizeObserver(fit);
  ro.observe(host);
  fit();
}

/** Behälter, die (über Umwege) in sich selbst liegen, werden wieder lose gelegt – sonst sind sie unsichtbar. */
const repairing = new Set();
function repairLoops(actor) {
  if ( !actor.isOwner || repairing.has(actor.id) ) return;
  const broken = actor.items.filter(i => i.system?.container && isInside(actor, i.system.container, i.id));
  if ( !broken.length ) return;
  repairing.add(actor.id);
  const ids = new Set(broken.filter(i => i.type === "container").map(i => i.id));
  const fix = [...(ids.size ? ids : new Set(broken.map(i => i.id)))].map(id => ({ _id: id, "system.container": null }));
  actor.updateEmbeddedDocuments("Item", fix, { aid: true })
    .then(() => ui.notifications.info(L("Info.Repaired", { items: fix.map(u => actor.items.get(u._id)?.name).filter(Boolean).join(", ") })))
    .catch(err => console.error(`${ID} | Reparatur`, err))
    .finally(() => repairing.delete(actor.id));
}

/**
 * Gegenstände, die schon als „ausgerüstet“ ankommen (Plutonium-Import, altes Inventar), auf freie passende
 * Slots bzw. ins aktive Waffenset legen. Belegte Slots werden nicht getauscht; was keinen Platz findet,
 * bleibt sichtbar in der Liste.
 */
const reconciling = new Set();
function reconcile(actor) {
  if ( !setting("enabled") || !setting("autoEquip") || setting("newUnequipped") || !canEdit(actor) || reconciling.has(actor.id) ) return;
  const worn = wornIds(actor);
  const pending = actor.items.some(i => i.system.equipped && !worn.has(i.id) && !freshItems.has(i.id) && inInventory(i) && (i.type !== "container") && !isCoinPile(i));
  if ( !pending ) return;
  reconciling.add(actor.id);
  setTimeout(async () => {
    try { debug("Abgleich ausgerüsteter Gegenstände für", actor.name); await autoFill(actor, { loose: false, containers: false, quiet: true }); }
    catch ( err ) { console.error(`${ID} | Abgleich`, err); }
    finally { reconciling.delete(actor.id); }
  }, 50);
}

/**
 * Scroll-Position im Inventar halten: Foundry stellt sie wieder her, bevor die Paperdoll ihre Listen einfügt –
 * die Seite ist dann noch kurz und man landet oben. Wir merken uns die Position selbst und setzen sie danach.
 */
/** Der Bereich, der im Bogen tatsächlich scrollt (im dnd5e-Bogen meist .main-content). */
function scrollHost(app, tab) {
  const stop = app.element ?? document.body;
  let best = null;
  for ( let el = tab, i = 0; el && (i < 12); el = el.parentElement, i++ ) {
    const oy = getComputedStyle(el).overflowY;
    if ( ["auto", "scroll", "overlay"].includes(oy) && (el.scrollHeight > el.clientHeight + 1) ) { best = el; break; }
    if ( el === stop ) break;
  }
  return best ?? tab.closest(".main-content") ?? tab;
}

const ANCHOR_SEL = "[data-item-id]";
function findAnchor(host, preferId) {
  const top = host.getBoundingClientRect().top;
  if ( preferId ) {
    const el = host.querySelector(`.aid-row[data-item-id="${preferId}"], li.item[data-item-id="${preferId}"]`);
    if ( el && el.offsetParent ) return el;
  }
  // Sonst: erste sichtbare Zeile
  for ( const el of host.querySelectorAll(`.aid-row${ANCHOR_SEL}, li.item${ANCHOR_SEL}`) ) {
    if ( !el.offsetParent ) continue;
    if ( el.getBoundingClientRect().bottom > top + 4 ) return el;
  }
  return null;
}

/** Vor dem Neuzeichnen: Scroll-Position und eine Anker-Zeile (zuletzt bediente bzw. erste sichtbare) merken. */
function rememberScroll(app) {
  const tab = app.element?.querySelector("section.tab.aid-tab");
  if ( !tab ) return;
  const host = scrollHost(app, tab);
  const anchor = findAnchor(host, app._aidAnchorId);
  app._aidScroll = {
    top: host.scrollTop,
    anchorId: anchor?.dataset.itemId ?? null,
    anchorOffset: anchor ? anchor.getBoundingClientRect().top - host.getBoundingClientRect().top : null
  };
}

/** Nach dem Aufbau: die Anker-Zeile wieder an dieselbe Stelle schieben (mehrfach, falls sich Höhen noch ändern). */
function keepScroll(app, tab) {
  // Zuletzt bediente Zeile merken (Menge, Nutzen, Klick)
  if ( !tab.dataset.aidAnchor ) {
    tab.dataset.aidAnchor = "1";
    tab.addEventListener("pointerdown", ev => {
      const row = ev.target.closest(".aid-row[data-item-id], li.item[data-item-id]");
      app._aidAnchorId = row?.dataset.itemId ?? null;
    }, { capture: true });
  }
  const saved = app._aidScroll;
  if ( !saved ) return;
  const apply = () => {
    if ( !tab.isConnected ) return;
    const host = scrollHost(app, tab);
    const el = saved.anchorId ? host.querySelector(`.aid-row[data-item-id="${saved.anchorId}"], li.item[data-item-id="${saved.anchorId}"]`) : null;
    if ( el && el.offsetParent && (saved.anchorOffset != null) ) {
      const now = el.getBoundingClientRect().top - host.getBoundingClientRect().top;
      const diff = now - saved.anchorOffset;
      if ( Math.abs(diff) > 1 ) host.scrollTop += diff;
    } else if ( Math.abs(host.scrollTop - saved.top) > 1 ) host.scrollTop = saved.top;
  };
  apply();
  requestAnimationFrame(apply);
  setTimeout(apply, 60);
  setTimeout(apply, 200);
}

/* ---------- Auf-/Zugeklappt merken (lokal im Browser jedes Spielers) ---------- */
const COLLAPSE_DEFAULTS = { "aid-weapons": true };
function isCollapsed(actor, id) {
  const state = setting("collapseState")?.[actor.id] ?? {};
  if ( id in state ) return !!state[id];
  // Übernahme aus älteren Versionen (Benutzer-Flags)
  if ( id === "aid-weapons" ) {
    const old = game.user.getFlag(ID, `weaponsOpen.${actor.id}`);
    if ( old !== undefined ) return !old;
  } else if ( id === "aid-cbar" ) {
    const old = game.user.getFlag(ID, "cbarCollapsed");
    if ( old !== undefined ) return !!old;
  } else if ( (game.user.getFlag(ID, `collapsed.${actor.id}`) ?? []).includes(id) ) return true;
  return COLLAPSE_DEFAULTS[id] ?? false;
}
let collapseSave = Promise.resolve();
function setCollapsed(actor, id, collapsed) {
  collapseSave = collapseSave.then(() => {
    const all = foundry.utils.deepClone(setting("collapseState") ?? {});
    (all[actor.id] ??= {})[id] = !!collapsed;
    return game.settings.set(ID, "collapseState", all);
  }).catch(err => console.warn(`${ID} | Zuklappen merken`, err));
  return collapseSave;
}

const classicMode = () => !!game.user.getFlag(ID, "classic");
async function toggleClassic() {
  await game.user.setFlag(ID, "classic", !classicMode());
  rerenderSheets();
}

function inject(app, element) {
  const actor = app.actor;
  if ( !actor || (actor.type !== "character") || !setting("enabled") ) return;
  const root = element instanceof HTMLElement ? element : element?.[0];
  const tab = root?.querySelector("section.tab[data-tab=\"inventory\"]");
  if ( !tab ) return;
  if ( classicMode() ) {
    // Altes dnd5e-Inventar mit kleinem Knopf zurück zur Paperdoll
    tab.querySelector(":scope > .aid-classic-back")?.remove();
    const b = document.createElement("button");
    b.type = "button";
    b.className = "aid-classic-back";
    b.innerHTML = `<i class="fa-solid fa-person-rays" inert></i> ${esc(L("Classic.Back"))}`;
    b.addEventListener("click", ev => { ev.preventDefault(); toggleClassic(); });
    tab.prepend(b);
    return;
  }

  tab.classList.add("aid-tab");
  tab.querySelector(":scope > .aid-doll")?.remove();
  tab.querySelectorAll(".aid-containers, .aid-unstowed-title, .aid-unstowed-containers, .aid-viewbar, .aid-gridview").forEach(e => e.remove());
  tab.classList.toggle("aid-grid-mode", gridMode());

  // Paperdoll links
  const tmp = document.createElement("div");
  tmp.innerHTML = renderDoll(app, actor);
  const aside = tmp.firstElementChild;
  tab.prepend(aside);
  bindDoll(app, actor, aside);
  fitDoll(tab, aside);

  // Behälter rechts (im Inventar-Element, damit der dnd5e-Stil greift)
  const inv = tab.querySelector(".inventory-element");
  const list = inv?.querySelector(".items-list");
  tab.classList.toggle("aid-purse-mode", purseActive());
  tab.querySelectorAll(".aid-purses, .aid-cbar").forEach(e => e.remove());
  if ( inv && list ) {
    const parts = [
      ["Behälter-Slots", () => renderContainerSlots(actor, getDoll(actor), app.isEditable && canEdit(actor))],
      ["Geldbörsen", () => (purseActive() ? renderPurses(app, actor) : "")],
      ["Behälterlisten", () => renderContainers(app, actor)]
    ];
    let failed = false;
    const box = document.createElement("div");
    for ( const [name, fn] of parts ) {
      try { box.insertAdjacentHTML("beforeend", fn()); }
      catch ( err ) {
        failed = true;
        console.error(`${ID} | ${name} konnten nicht angezeigt werden`, err);
        box.insertAdjacentHTML("beforeend", `<p class="aid-error">⚠ InventoryDoll v${esc(game.modules.get(ID)?.version ?? "?")} – ${esc(name)}: ${esc(err.message)}</p>`);
      }
    }
    for ( const node of [...box.children] ) inv.insertBefore(node, list);
    // Wenn die Behälterlisten scheitern, die normale dnd5e-Behälteranzeige wieder einblenden
    tab.classList.toggle("aid-fallback", failed);
    for ( const [name, fn] of [["Behälter", () => bindContainers(app, actor, tab)], ["Raster", () => bindGridView(app, actor, tab)],
      ["Ansicht", () => bindViewBar(app, tab)], ["Geldbörsen", () => bindPurses(app, actor, tab)],
      ["Behälter-Slots", () => { const bar = tab.querySelector(".aid-cbar"); if ( bar ) bindDoll(app, actor, bar); }]] ) {
      try { fn(); } catch ( err ) { console.error(`${ID} | ${name}`, err); }
    }
  }
  try { hideWornRows(actor, tab); } catch ( err ) { console.error(`${ID} | Liste`, err); }
  try { bindSearch(tab); } catch ( err ) { console.error(`${ID} | Suche`, err); }
  // Münzhaufen in der normalen Liste: Klick packt ihn in die Geldbörse
  for ( const li of tab.querySelectorAll(".inventory-element .items-list li.item[data-item-id]") ) {
    const pile = actor.items.get(li.dataset.itemId);
    if ( !isCoinPile(pile) ) continue;
    li.classList.add("aid-coinpile");
    li.querySelector(".item-name")?.addEventListener("click", ev => {
      if ( ev.ctrlKey || ev.metaKey ) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      openCoinPile(pile);
    }, { capture: true });
  }

  if ( setting("hideSidebar") && (app.tabGroups?.primary === "inventory") ) app._toggleSidebar?.(true);
  try { keepScroll(app, tab); } catch ( err ) { console.warn(`${ID} | Scroll`, err); }
  try { repairLoops(actor); } catch ( err ) { console.error(`${ID} | Reparatur`, err); }
  // Waffenloser Schlag ist immer ausgerüstet
  if ( actor.isOwner ) {
    const fix = actor.itemTypes.weapon.filter(i => isUnarmed(i) && !i.system.equipped).map(i => ({ _id: i.id, "system.equipped": true }));
    if ( fix.length ) actor.updateEmbeddedDocuments("Item", fix, { aid: true }).catch(() => {});
  }
  reconcile(actor);
}

/* -------------------------------------------- */
/*  SL-Editor                                   */
/* -------------------------------------------- */

const { ApplicationV2 } = foundry.applications.api;

class LayoutEditor extends ApplicationV2 {
  render(...args) {
    if ( !game.user.isGM ) { ui.notifications.warn(L("Settings.GMOnlyWarn")); return this; }
    return super.render(...args);
  }

  static DEFAULT_OPTIONS = {
    id: "aid-layout-editor",
    classes: ["aid-editor", "dnd5e2"],
    window: { title: "AID.Editor.Title", icon: "fa-solid fa-person-rays", resizable: true },
    position: { width: 860, height: "auto" }
  };

  constructor(options) {
    super(options);
    this.layout = getLayout();
    this.selected = this.layout.slots[0]?.id ?? null;
  }

  async _renderHTML() {
    const lay = this.layout;
    const slots = lay.slots.map(slot => `<button type="button" class="aid-ed-slot ${slot.id === this.selected ? "selected" : ""}"
        style="left:${slot.x}%;top:${slot.y}%" data-select="${esc(slot.id)}">
        <span class="aid-ed-tile">${slotIcon(slot)}<span>${esc(slotLabel(slot))}</span></span><span class="aid-ed-type">${esc(slotTypeLabel(slot.type))}</span></button>`).join("");
    // Vorgeschlagene freie Stellen bekommen ein „+“; zusätzlich kann überall in die Fläche geklickt werden.
    const free = Object.values(ANCHORS).filter(a => !lay.slots.some(sl => Math.hypot(sl.x - a.x, (sl.y - a.y) * 1.25) < 9));
    const adds = free.map(a => `<button type="button" class="aid-ed-add" style="left:${a.x}%;top:${a.y}%" data-add-x="${a.x}" data-add-y="${a.y}"
        aria-label="${esc(L("Editor.Add"))}" data-tooltip="${esc(L("Editor.Add"))}">+</button>`).join("");
    const anchors = adds + slots;
    const sel = lay.slots.find(s => s.id === this.selected);
    const typeOpts = Object.keys(SLOT_TYPES).map(t => `<option value="${t}" ${sel?.type === t ? "selected" : ""}>${esc(slotTypeLabel(t))}</option>`).join("");
    const form = sel ? `
        <label class="aid-ed-field"><span>${esc(L("Editor.SlotType"))}</span><select data-field="type">${typeOpts}</select></label>
        <label class="aid-ed-field"><span>${esc(L("Editor.Label"))}</span><input type="text" data-field="label" value="${esc(sel.label)}" placeholder="${esc(slotTypeLabel(sel.type))}"></label>
        <p class="aid-ed-hint">${esc(L(`TypeHint.${sel.type}`))}</p>
        <div class="aid-ed-field"><span>${esc(L("Editor.Icon"))}</span>
          <div class="aid-ed-icons">${ICON_CHOICES.map(ic => {
    const current = !sel.iconImg && ((cleanIcon(sel.icon) || SLOT_ICONS[sel.type]) === ic);
    return `<button type="button" data-icon="${ic}" class="${current ? "selected" : ""}" aria-label="${ic}"><i class="fa-solid ${ic}" inert></i></button>`;
  }).join("")}</div>
          <div class="aid-ed-iconrow">
            <input type="text" data-field="icon" value="${esc(sel.iconImg ? "" : cleanIcon(sel.icon))}" placeholder="${esc(SLOT_ICONS[sel.type] ?? "fa-star")}" aria-label="${esc(L("Editor.IconClass"))}" data-tooltip="${esc(L("Editor.IconClass"))}">
            <button type="button" data-icon-img data-tooltip="${esc(L("Editor.IconImage"))}" aria-label="${esc(L("Editor.IconImage"))}"><i class="fa-solid fa-image" inert></i></button>
            <button type="button" data-icon-reset data-tooltip="${esc(L("Editor.IconReset"))}" aria-label="${esc(L("Editor.IconReset"))}"><i class="fa-solid fa-rotate-left" inert></i></button>
          </div>
        </div>
        <button type="button" class="aid-ed-remove" data-remove><i class="fa-solid fa-trash" inert></i> ${esc(L("Editor.Remove"))}</button>`
      : `<p class="aid-ed-hint">${esc(L("Editor.NoSelection"))}</p>`;
    return `<div class="aid-ed">
        <div class="aid-ed-figure" data-figure>
          <div class="aid-ed-portrait"><i class="fa-solid fa-user" inert></i></div>
          <div class="aid-ed-fixed hand" data-fixed="main" style="left:${lay.fixed.main.x}%;top:${lay.fixed.main.y}%" data-tooltip="${esc(L("Editor.MoveHint"))}"><span class="aid-ed-sets">I · II · III</span>${esc(L("Sets.Main"))}</div>
          <div class="aid-ed-fixed hand" data-fixed="off" style="left:${lay.fixed.off.x}%;top:${lay.fixed.off.y}%" data-tooltip="${esc(L("Editor.MoveHint"))}">${esc(L("Sets.Off"))}</div>
          <div class="aid-ed-fixed ac" data-fixed="ac" style="left:${lay.fixed.ac.x}%;top:${lay.fixed.ac.y}%" data-tooltip="${esc(L("Editor.MoveHint"))}">${esc(L("Doll.ACShort"))}</div>
          ${anchors}
        </div>
        <div class="aid-ed-side">
          <fieldset><legend>${esc(L("Editor.Selected"))}</legend>${form}</fieldset>
          <fieldset><legend>${esc(L("Editor.Fixed"))}</legend>
            <p class="aid-ed-row"><span>${esc(L("Editor.WeaponSets"))}</span><strong>3 × ${esc(L("Sets.Main"))}/${esc(L("Sets.Off"))}</strong></p>
            <label class="aid-ed-field inline"><span>${esc(L("Editor.ContainerSlots"))}</span><input type="number" min="1" max="8" step="1" data-field="containerSlots" value="${lay.containerSlots}"></label>
          </fieldset>
          <fieldset><legend>${esc(L("Purse.Title"))}</legend>
            <label class="aid-ed-field inline"><span>${esc(L("Settings.Purse.Name"))}</span><input type="checkbox" data-purse-on ${setting("purseEnabled") ? "checked" : ""}></label>
            <label class="aid-ed-field inline"><span>${esc(L("Settings.PurseCap.Name"))}</span><input type="number" min="10" max="10000" step="10" data-purse-cap value="${setting("purseCapacity")}"></label>
            <div class="aid-ed-field"><span>${esc(L("Purse.Denoms"))}</span>
              <div class="aid-ed-denoms">${DENOMS().map(d => `<label>${coinIcon(d)}<input type="checkbox" data-denom="${d}" ${allowedDenoms().includes(d) ? "checked" : ""}> ${esc(game.i18n.localize(CONFIG.DND5E.currencies[d]?.label ?? d))}</label>`).join("")}</div>
            </div>
          </fieldset>
          <p class="aid-ed-hint">${esc(L("Editor.Hint"))}</p>
          <button type="button" data-settings><i class="fa-solid fa-sliders" inert></i> ${esc(L("Editor.AllSettings"))}</button>
          <div class="aid-ed-buttons">
            <button type="button" data-reset><i class="fa-solid fa-rotate-left" inert></i> ${esc(L("Editor.Reset"))}</button>
            <button type="button" class="bright" data-save><i class="fa-solid fa-floppy-disk" inert></i> ${esc(L("Editor.Save"))}</button>
          </div>
        </div>
      </div>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    const figure = content.querySelector("[data-figure]");
    const addAt = (x, y) => {
      const id = foundry.utils.randomID(8);
      const type = this.layout.slots.find(sl => sl.id === this.selected)?.type ?? "ring";
      this.layout.slots.push({ id, x: Math.round(Math.clamp(x, 4, 96)), y: Math.round(Math.clamp(y, 4, 96)), type, label: "" });
      this.selected = id;
      this.render();
    };
    const pct = ev => {
      const r = figure.getBoundingClientRect();
      return { x: ((ev.clientX - r.left) / r.width) * 100, y: ((ev.clientY - r.top) / r.height) * 100 };
    };
    content.querySelectorAll("[data-add-x]").forEach(b => b.addEventListener("click", ev => {
      ev.stopPropagation();
      addAt(Number(b.dataset.addX), Number(b.dataset.addY));
    }));
    // In eine freie Stelle der Figur klicken = neuer Slot genau dort
    figure?.addEventListener("click", ev => {
      if ( ev.target.closest(".aid-ed-slot, .aid-ed-add, .aid-ed-fixed") ) return;
      const p = pct(ev);
      addAt(p.x, p.y);
    });
    // Feste Elemente (Hände, RK) verschieben
    content.querySelectorAll("[data-fixed]").forEach(el => {
      el.addEventListener("pointerdown", ev => {
        if ( ev.button !== 0 ) return;
        ev.preventDefault();
        ev.stopPropagation();
        const pos = this.layout.fixed[el.dataset.fixed];
        el.setPointerCapture(ev.pointerId);
        const move = e => {
          const p = pct(e);
          pos.x = Math.round(Math.clamp(p.x, 4, 96));
          pos.y = Math.round(Math.clamp(p.y, 4, 96));
          el.style.left = `${pos.x}%`;
          el.style.top = `${pos.y}%`;
        };
        const up = () => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerup", up);
          el.removeEventListener("pointercancel", up);
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", up);
        el.addEventListener("pointercancel", up);
      });
      el.addEventListener("click", ev => ev.stopPropagation());
    });

    // Slots anklicken = auswählen, ziehen = verschieben
    content.querySelectorAll("[data-select]").forEach(b => {
      b.addEventListener("pointerdown", ev => {
        if ( ev.button !== 0 ) return;
        ev.preventDefault();
        const slot = this.layout.slots.find(sl => sl.id === b.dataset.select);
        const start = { x: ev.clientX, y: ev.clientY };
        let moved = false;
        b.setPointerCapture(ev.pointerId);
        const move = e => {
          if ( !moved && (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 4) ) return;
          moved = true;
          const p = pct(e);
          slot.x = Math.round(Math.clamp(p.x, 4, 96));
          slot.y = Math.round(Math.clamp(p.y, 4, 96));
          b.style.left = `${slot.x}%`;
          b.style.top = `${slot.y}%`;
        };
        const up = () => {
          b.removeEventListener("pointermove", move);
          b.removeEventListener("pointerup", up);
          b.removeEventListener("pointercancel", up);
          this.selected = slot.id;
          this.render();
        };
        b.addEventListener("pointermove", move);
        b.addEventListener("pointerup", up);
        b.addEventListener("pointercancel", up);
      });
      b.addEventListener("click", ev => ev.stopPropagation());
    });
    const sel = () => this.layout.slots.find(s => s.id === this.selected);
    content.querySelector("[data-field=type]")?.addEventListener("change", ev => {
      const s = sel();
      if ( s ) s.type = ev.currentTarget.value;
      this.render();
    });
    content.querySelector("[data-field=label]")?.addEventListener("change", ev => {
      const s = sel();
      if ( s ) s.label = ev.currentTarget.value.trim();
      this.render();
    });
    content.querySelector("[data-field=containerSlots]")?.addEventListener("change", ev => {
      this.layout.containerSlots = Math.clamp(Number(ev.currentTarget.value) || 4, 1, 8);
    });
    content.querySelectorAll("[data-icon]").forEach(b => b.addEventListener("click", () => {
      const sl = sel();
      if ( !sl ) return;
      sl.icon = b.dataset.icon;
      delete sl.iconImg;
      this.render();
    }));
    content.querySelector("[data-field=icon]")?.addEventListener("change", ev => {
      const sl = sel();
      if ( !sl ) return;
      sl.icon = cleanIcon(ev.currentTarget.value);
      delete sl.iconImg;
      this.render();
    });
    content.querySelector("[data-icon-img]")?.addEventListener("click", () => {
      const sl = sel();
      if ( !sl ) return;
      const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
      new FP({ type: "image", current: sl.iconImg || "", callback: path => {
        sl.iconImg = path;
        this.render();
      } }).render(true);
    });
    content.querySelector("[data-icon-reset]")?.addEventListener("click", () => {
      const sl = sel();
      if ( !sl ) return;
      delete sl.icon;
      delete sl.iconImg;
      this.render();
    });
    content.querySelector("[data-remove]")?.addEventListener("click", () => {
      this.layout.slots = this.layout.slots.filter(s => s.id !== this.selected);
      this.selected = this.layout.slots[0]?.id ?? null;
      this.render();
    });
    content.querySelector("[data-settings]")?.addEventListener("click", async () => {
      const Config = foundry.applications.settings?.SettingsConfig;
      if ( !Config ) return game.settings.sheet?.render(true);
      const cfg = foundry.applications.instances.get("settings-config") ?? new Config();
      await cfg.render({ force: true });
      try { cfg.changeTab?.(ID, "categories"); } catch { /* Reiter optional */ }
    });
    content.querySelector("[data-reset]")?.addEventListener("click", () => {
      this.layout = foundry.utils.deepClone(DEFAULT_LAYOUT);
      this.selected = this.layout.slots[0].id;
      this.render();
    });
    content.querySelector("[data-save]")?.addEventListener("click", async () => {
      this.layout.v = LAYOUT_VERSION;
      await game.settings.set(ID, "layout", this.layout);
      const cap = Math.clamp(Number(content.querySelector("[data-purse-cap]")?.value) || 300, 10, 10000);
      if ( cap !== setting("purseCapacity") ) await game.settings.set(ID, "purseCapacity", cap);
      const denoms = [...content.querySelectorAll("[data-denom]")].filter(i => i.checked).map(i => i.dataset.denom);
      if ( denoms.length ) {
        const before = allowedDenoms();
        await game.settings.set(ID, "purseDenoms", denoms);
        const removed = before.filter(d => !denoms.includes(d));
        if ( removed.length ) {
          const ok = await foundry.applications.api.DialogV2.confirm({
            window: { title: L("Purse.Title") },
            content: `<p>${esc(L("Purse.ConvertAsk"))}</p>`
          }).catch(() => false);
          if ( ok ) {
            await convertDisabledAll();
            ui.notifications.info(L("Purse.Converted"));
          }
        }
      }
      const on = !!content.querySelector("[data-purse-on]")?.checked;
      if ( on !== setting("purseEnabled") ) await game.settings.set(ID, "purseEnabled", on);
      ui.notifications.info(L("Editor.Saved"));
      this.close();
    });
  }
}

/* -------------------------------------------- */
/*  Einstellungen für den Spielleiter           */
/* -------------------------------------------- */

const GM_SETTINGS = [
  { group: "General", keys: ["enabled", "hideSidebar", "playersEquip", "hideWornInList", "emptyHighlight"] },
  { group: "Background", keys: ["bgPlayers", "bgGlobal"] },
  { group: "Equip", keys: ["newUnequipped", "autoEquip", "autoContainers", "unstowedMovement", "strictSlots", "playersForce", "autoAttune", "allowGround"] },
  { group: "Purse", keys: ["purseEnabled", "purseCapacity"] }
];

/** Sperre für SL-Fenster: nur echte Spielleiter. */
function gmOnly(app) {
  if ( game.user.isGM ) return false;
  ui.notifications.warn(L("Settings.GMOnlyWarn"));
  app.close?.();
  return true;
}

class GMSettingsMenu extends ApplicationV2 {
  render(...args) {
    if ( !game.user.isGM ) { ui.notifications.warn(L("Settings.GMOnlyWarn")); return this; }
    return super.render(...args);
  }

  static DEFAULT_OPTIONS = {
    id: "aid-gm-settings",
    classes: ["aid-settings", "dnd5e2"],
    window: { title: "AID.Settings.GM.Name", icon: "fa-solid fa-crown", resizable: true },
    position: { width: 560, height: "auto" }
  };

  async _renderHTML() {
    const field = key => {
      const cfg = game.settings.settings.get(`${ID}.${key}`);
      const v = setting(key);
      const name = esc(game.i18n.localize(cfg.name));
      const hint = esc(game.i18n.localize(cfg.hint ?? ""));
      let input;
      if ( cfg.choices ) {
        input = `<select data-key="${key}">${Object.entries(cfg.choices).map(([k, l]) =>
          `<option value="${k}" ${k === v ? "selected" : ""}>${esc(game.i18n.localize(l))}</option>`).join("")}</select>`;
      } else if ( cfg.type === Boolean ) {
        input = `<input type="checkbox" data-key="${key}" ${v ? "checked" : ""}>`;
      } else if ( cfg.type === Number ) {
        const r = cfg.range ?? {};
        input = `<input type="number" data-key="${key}" value="${v}" ${r.min != null ? `min="${r.min}"` : ""} ${r.max != null ? `max="${r.max}"` : ""} ${r.step ? `step="${r.step}"` : ""}>`;
      } else if ( cfg.filePicker ) {
        input = `<span class="aid-file"><input type="text" data-key="${key}" value="${esc(v)}" placeholder="${esc(L("Background.None"))}">
          <button type="button" data-pick="${key}" aria-label="${esc(L("Background.Pick"))}" data-tooltip="${esc(L("Background.Pick"))}"><i class="fa-solid fa-file-image" inert></i></button></span>`;
      } else input = `<input type="text" data-key="${key}" value="${esc(v)}">`;
      return `<div class="aid-set-row"><label><span class="aid-set-name">${name}</span>${input}</label><p class="aid-ed-hint">${hint}</p></div>`;
    };
    const groups = GM_SETTINGS.map(g => `<fieldset><legend>${esc(L(`Settings.Group.${g.group}`))}</legend>${g.keys.map(field).join("")}</fieldset>`).join("");
    return `<div class="aid-settings-body">
        ${groups}
        <button type="button" data-open-editor><i class="fa-solid fa-person-rays" inert></i> ${esc(L("Settings.Editor.Label"))}</button>
        <div class="aid-ed-buttons"><button type="button" class="bright" data-save><i class="fa-solid fa-floppy-disk" inert></i> ${esc(L("Editor.Save"))}</button></div>
      </div>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.querySelector("[data-open-editor]")?.addEventListener("click", () => new LayoutEditor().render({ force: true }));
    content.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", () => {
      const input = content.querySelector(`[data-key="${b.dataset.pick}"]`);
      pickImage(input.value, path => { input.value = path; });
    }));
    content.querySelector("[data-save]")?.addEventListener("click", async () => {
      for ( const el of content.querySelectorAll("[data-key]") ) {
        const key = el.dataset.key;
        const cfg = game.settings.settings.get(`${ID}.${key}`);
        let v = el.type === "checkbox" ? el.checked : el.value;
        if ( cfg.type === Number ) v = Number(v);
        if ( v !== setting(key) ) await game.settings.set(ID, key, v);
      }
      ui.notifications.info(L("Settings.Saved"));
      this.close();
    });
  }
}

/* -------------------------------------------- */
/*  Symbolfarben (pro Spieler und Charakter)    */
/* -------------------------------------------- */

class IconColorMenu extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "aid-icon-colors",
    classes: ["aid-colors", "dnd5e2"],
    window: { title: "AID.Settings.Player.Name", icon: "fa-solid fa-user" },
    position: { width: 440, height: "auto" }
  };

  constructor(options = {}) {
    super(options);
    this.focusActor = options.focusActor ?? null;
    this.colors = foundry.utils.deepClone(game.user.getFlag(ID, "iconColors") ?? {});
    this.fallback = setting("iconColorDefault") || "#fff4d6";
    this.bgs = foundry.utils.deepClone(game.user.getFlag(ID, "backgrounds") ?? {});
  }

  async _renderHTML() {
    const actors = game.actors.filter(a => (a.type === "character") && a.isOwner)
      .sort((a, b) => (b.id === this.focusActor) - (a.id === this.focusActor) || a.name.localeCompare(b.name));
    const rows = actors.map(a => {
      const c = this.colors[a.id] || "";
      return `<div class="aid-color-row ${a.id === this.focusActor ? "focus" : ""}">
          <img src="${esc(a.img)}" alt="" draggable="false"><span class="aid-color-name">${esc(a.name)}</span>
          <input type="color" value="${esc(c || this.fallback)}" data-actor="${a.id}" aria-label="${esc(a.name)}">
          <button type="button" data-reset="${a.id}" ${c ? "" : "disabled"} data-tooltip="${esc(L("Colors.UseDefault"))}" aria-label="${esc(L("Colors.UseDefault"))}"><i class="fa-solid fa-rotate-left" inert></i></button>
        </div>`;
    }).join("") || `<p class="aid-ed-hint">${esc(L("Colors.NoActors"))}</p>`;
    const presets = ["#fff4d6", "#ffffff", "#c8b48c", "#1b1c20", "#e04848", "#4cc3ff", "#7bdc6b", "#c07bff"]
      .map(c => `<button type="button" class="aid-swatch" style="background:${c}" data-preset="${c}" aria-label="${c}"></button>`).join("");
    return `<div class="aid-colors-body">
        <h3 class="aid-colors-title"><i class="fa-solid fa-palette" inert></i> ${esc(L("Colors.Title"))}</h3>
        <p class="aid-ed-hint">${esc(L("Colors.Hint"))}</p>
        <div class="aid-color-row default"><span class="aid-color-name">${esc(L("Colors.Default"))}</span>
          <input type="color" value="${esc(this.fallback)}" data-default aria-label="${esc(L("Colors.Default"))}"></div>
        <div class="aid-swatches"><span>${esc(L("Colors.Presets"))}</span>${presets}</div>
        ${rows}
        ${this._bgSection(actors)}
        <fieldset><legend>${esc(L("Settings.Group.Misc"))}</legend>
          <div class="aid-set-row"><label><span class="aid-set-name">${esc(L("Settings.Debug.Name"))}</span><input type="checkbox" data-debug ${setting("debug") ? "checked" : ""}></label>
          <p class="aid-ed-hint">${esc(L("Settings.Debug.Hint"))}</p></div>
        </fieldset>
        <div class="aid-ed-buttons"><button type="button" class="bright" data-save><i class="fa-solid fa-floppy-disk" inert></i> ${esc(L("Editor.Save"))}</button></div>
      </div>`;
  }

  _bgSection(actors) {
    // Der SL setzt hier direkt den Hintergrund für alle und schaltet die Spieler-Auswahl frei
    const gmPart = game.user.isGM ? `
      <div class="aid-set-row"><label><span class="aid-set-name">${esc(L("Settings.BgGlobal.Name"))}</span>
        <span class="aid-file"><input type="text" data-bg-global value="${esc(setting("bgGlobal"))}" placeholder="${esc(L("Background.None"))}">
        <button type="button" data-bg-global-pick aria-label="${esc(L("Background.Pick"))}" data-tooltip="${esc(L("Background.Pick"))}"><i class="fa-solid fa-file-image" inert></i></button></span></label>
        <p class="aid-ed-hint">${esc(L("Settings.BgGlobal.Hint"))}</p></div>
      <div class="aid-set-row"><label><span class="aid-set-name">${esc(L("Settings.BgPlayers.Name"))}</span><input type="checkbox" data-bg-players ${setting("bgPlayers") ? "checked" : ""}></label>
        <p class="aid-ed-hint">${esc(L("Settings.BgPlayers.Hint"))}</p></div>` : "";
    if ( !setting("bgPlayers") ) {
      return `<fieldset><legend>${esc(L("Background.Title"))}</legend>${gmPart || `<p class="aid-ed-hint">${esc(L("Background.GMOnly"))}</p>`}</fieldset>`;
    }
    const rows = actors.map(a => `<div class="aid-color-row">
        <img src="${esc(a.img)}" alt="" draggable="false"><span class="aid-color-name">${esc(a.name)}</span>
        <span class="aid-file"><input type="text" data-bg="${a.id}" value="${esc(this.bgs[a.id] ?? "")}" placeholder="${esc(setting("bgGlobal") ? L("Background.UsesGM") : L("Background.None"))}">
        <button type="button" data-bg-pick="${a.id}" aria-label="${esc(L("Background.Pick"))}" data-tooltip="${esc(L("Background.Pick"))}"><i class="fa-solid fa-file-image" inert></i></button></span>
      </div>`).join("");
    return `<fieldset><legend>${esc(L("Background.Title"))}</legend>${gmPart}<p class="aid-ed-hint">${esc(L("Background.Hint"))}</p>${rows}</fieldset>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.querySelector("[data-bg-global-pick]")?.addEventListener("click", () => {
      const input = content.querySelector("[data-bg-global]");
      pickImage(input.value, path => { input.value = path; });
    });
    content.querySelectorAll("[data-bg]").forEach(i => i.addEventListener("change", () => { this.bgs[i.dataset.bg] = i.value.trim(); }));
    content.querySelectorAll("[data-bg-pick]").forEach(b => b.addEventListener("click", () => {
      const input = content.querySelector(`[data-bg="${b.dataset.bgPick}"]`);
      pickImage(input.value, path => { input.value = path; this.bgs[b.dataset.bgPick] = path; });
    }));
    let last = content.querySelector(".aid-color-row.focus input[type=color]") ?? null;
    content.querySelectorAll("input[type=color][data-actor]").forEach(i => {
      i.addEventListener("focus", () => { last = i; });
      i.addEventListener("input", () => { this.colors[i.dataset.actor] = i.value; last = i; });
    });
    content.querySelector("[data-default]")?.addEventListener("input", ev => { this.fallback = ev.currentTarget.value; });
    content.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
      const target = last ?? content.querySelector("[data-default]");
      target.value = b.dataset.preset;
      target.dispatchEvent(new Event("input"));
    }));
    content.querySelectorAll("[data-reset]").forEach(b => b.addEventListener("click", () => {
      delete this.colors[b.dataset.reset];
      this.render();
    }));
    content.querySelector("[data-save]")?.addEventListener("click", async () => {
      await game.settings.set(ID, "iconColorDefault", this.fallback);
      const dbg = !!content.querySelector("[data-debug]")?.checked;
      if ( dbg !== setting("debug") ) await game.settings.set(ID, "debug", dbg);
      await game.user.unsetFlag(ID, "iconColors");
      await game.user.setFlag(ID, "iconColors", this.colors);
      if ( game.user.isGM ) {
        const g = content.querySelector("[data-bg-global]")?.value.trim() ?? setting("bgGlobal");
        if ( g !== setting("bgGlobal") ) await game.settings.set(ID, "bgGlobal", g);
        const bp = !!content.querySelector("[data-bg-players]")?.checked;
        if ( bp !== setting("bgPlayers") ) await game.settings.set(ID, "bgPlayers", bp);
      }
      if ( setting("bgPlayers") ) {
        const bgs = Object.fromEntries(Object.entries(this.bgs).filter(([, v]) => v));
        await game.user.unsetFlag(ID, "backgrounds");
        await game.user.setFlag(ID, "backgrounds", bgs);
      }
      rerenderSheets();
      this.close();
    });
  }
}

/* -------------------------------------------- */
/*  Hooks                                       */
/* -------------------------------------------- */

function rerenderSheets() {
  for ( const app of foundry.applications.instances.values() ) {
    if ( (app.document?.documentName === "Actor") && (app.document.type === "character") && app.rendered ) app.render();
  }
}

Hooks.once("init", () => {
  try { registerUnstowedStatus(); } catch ( err ) { console.error(`${ID} | Zustand registrieren`, err); }
  const reg = (key, data) => game.settings.register(ID, key, { scope: "world", ...data, config: false });
  game.settings.register(ID, "layout", { scope: "world", config: false, type: Object, default: DEFAULT_LAYOUT, onChange: rerenderSheets });
  game.settings.registerMenu(ID, "gmSettings", {
    name: "AID.Settings.GM.Name", label: "AID.Settings.GM.Label", hint: "AID.Settings.GM.Hint",
    icon: "fa-solid fa-crown", type: GMSettingsMenu, restricted: true
  });
  game.settings.registerMenu(ID, "layoutEditor", {
    name: "AID.Settings.Editor.Name", label: "AID.Settings.Editor.Label", hint: "AID.Settings.Editor.Hint",
    icon: "fa-solid fa-person-rays", type: LayoutEditor, restricted: true
  });
  game.settings.registerMenu(ID, "iconColors", {
    name: "AID.Settings.Player.Name", label: "AID.Settings.Player.Label", hint: "AID.Settings.Player.Hint",
    icon: "fa-solid fa-user", type: IconColorMenu, restricted: false
  });
  game.settings.register(ID, "collapseState", { scope: "client", config: false, type: Object, default: {} });
  game.settings.register(ID, "viewMode", { scope: "client", config: false, type: String, default: "list", onChange: rerenderSheets });
  game.settings.register(ID, "iconColorDefault", { scope: "client", config: false, type: String, default: "#fff4d6", onChange: rerenderSheets });
  reg("enabled", { name: "AID.Settings.Enabled.Name", hint: "AID.Settings.Enabled.Hint", type: Boolean, default: true, onChange: () => { rerenderSheets(); syncAllUnstowed(); } });
  reg("hideSidebar", { name: "AID.Settings.HideSidebar.Name", hint: "AID.Settings.HideSidebar.Hint", type: Boolean, default: true, onChange: rerenderSheets });
  reg("playersEquip", { name: "AID.Settings.PlayersEquip.Name", hint: "AID.Settings.PlayersEquip.Hint", type: Boolean, default: true, onChange: rerenderSheets });
  reg("strictSlots", { name: "AID.Settings.Strict.Name", hint: "AID.Settings.Strict.Hint", type: Boolean, default: true });
  reg("playersForce", { name: "AID.Settings.PlayersForce.Name", hint: "AID.Settings.PlayersForce.Hint", type: Boolean, default: false });
  reg("newUnequipped", { name: "AID.Settings.NewUnequipped.Name", hint: "AID.Settings.NewUnequipped.Hint", type: Boolean, default: true });
  reg("autoEquip", { name: "AID.Settings.AutoEquip.Name", hint: "AID.Settings.AutoEquip.Hint", type: Boolean, default: true });
  reg("autoContainers", { name: "AID.Settings.AutoContainers.Name", hint: "AID.Settings.AutoContainers.Hint", type: Boolean, default: false });
  reg("unstowedMovement", { name: "AID.Settings.UnstowedMovement.Name", hint: "AID.Settings.UnstowedMovement.Hint", type: Boolean, default: false, onChange: () => syncAllUnstowed() });
  reg("autoAttune", { name: "AID.Settings.Attune.Name", hint: "AID.Settings.Attune.Hint", type: Boolean, default: true });
  reg("emptyHighlight", {
    name: "AID.Settings.Highlight.Name", hint: "AID.Settings.Highlight.Hint", type: String, default: "outline",
    choices: { outline: "AID.Settings.Highlight.Outline", glass: "AID.Settings.Highlight.Glass", none: "AID.Settings.Highlight.None" },
    onChange: rerenderSheets
  });
  reg("hideWornInList", { name: "AID.Settings.HideWorn.Name", hint: "AID.Settings.HideWorn.Hint", type: Boolean, default: true, onChange: rerenderSheets });
  reg("purseEnabled", { name: "AID.Settings.Purse.Name", hint: "AID.Settings.Purse.Hint", type: Boolean, default: false, onChange: onPurseToggle });
  game.settings.register(ID, "purseDenoms", { scope: "world", config: false, type: Array, default: null, onChange: rerenderSheets });
  reg("purseCapacity", { name: "AID.Settings.PurseCap.Name", hint: "AID.Settings.PurseCap.Hint", type: Number, default: 300, range: { min: 10, max: 10000, step: 10 }, onChange: rerenderSheets });
  reg("debug", { name: "AID.Settings.Debug.Name", hint: "AID.Settings.Debug.Hint", type: Boolean, default: false, scope: "client" });
  reg("bgPlayers", { name: "AID.Settings.BgPlayers.Name", hint: "AID.Settings.BgPlayers.Hint", type: Boolean, default: false, onChange: rerenderSheets });
  reg("bgGlobal", { name: "AID.Settings.BgGlobal.Name", hint: "AID.Settings.BgGlobal.Hint", type: String, default: "", filePicker: "image", onChange: rerenderSheets });
  reg("allowGround", { name: "AID.Settings.Ground.Name", hint: "AID.Settings.Ground.Hint", type: Boolean, default: true, onChange: rerenderSheets });
});

Hooks.once("setup", () => {
  // Geldbörsen-Summe in actor.system.currency (nach allen dnd5e-Berechnungen)
  const ActorCls = CONFIG.Actor.documentClass;
  const prep = ActorCls.prototype.prepareDerivedData;
  ActorCls.prototype.prepareDerivedData = function(...args) {
    const r = prep.apply(this, args);
    try { applyPurseTotals(this); } catch ( err ) { console.error(`${ID} | Geldbörse`, err); }
    return r;
  };
  CONFIG.DND5E.conditionEffects?.halfMovement?.add(UNSTOWED_STATUS);
  const st = CONFIG.statusEffects?.[UNSTOWED_STATUS];
  if ( st?.description ) st.description = game.i18n.localize(st.description);

  // Seitenleiste auf dem Inventar-Reiter einklappen, auf anderen Reitern wie gewohnt.
  const Sheet = globalThis.dnd5e?.applications?.actor?.CharacterActorSheet;
  if ( !Sheet ) return console.warn(`${ID} | CharacterActorSheet nicht gefunden`);
  const originalDrop = Sheet.prototype._onDrop;
  Sheet.prototype._onDrop = async function(event) {
    try {
      if ( setting("enabled") && await handleSheetDrop(this, event) ) return;
    } catch ( err ) { console.error(`${ID} | Drop`, err); }
    return originalDrop.call(this, event);
  };
  // Suche/Filter von dnd5e auch auf die Behälterlisten übertragen
  const Controls = customElements.get("item-list-controls");
  if ( Controls?.prototype._applyFilters ) {
    const applyFilters = Controls.prototype._applyFilters;
    Controls.prototype._applyFilters = function(...args) {
      const r = applyFilters.apply(this, args);
      try {
        const tab = this.closest(".tab.aid-tab");
        if ( tab ) applySearch(tab, this);
      } catch ( err ) { console.warn(`${ID} | Filter`, err); }
      return r;
    };
  }
  const originalRender = Sheet.prototype._preRender;
  Sheet.prototype._preRender = async function(...args) {
    try { rememberScroll(this); } catch { /* optional */ }
    return originalRender?.apply(this, args);
  };
  const original = Sheet.prototype.changeTab;
  Sheet.prototype.changeTab = function(tab, group, options) {
    original.call(this, tab, group, options);
    if ( (group !== "primary") || !setting("enabled") || !setting("hideSidebar") || classicMode() ) return;
    if ( tab === "inventory" ) this._toggleSidebar?.(true);
    else this._toggleSidebar?.(!!game.user.getFlag("dnd5e", this._sidebarCollapsedKeyPath));
  };
});

Hooks.on("renderSettingsConfig", (app, element) => {
  if ( game.user.isGM ) return;
  const root = element instanceof HTMLElement ? element : element?.[0];
  for ( const key of ["gmSettings", "layoutEditor"] ) {
    const btn = root?.querySelector(`button[data-key="${ID}.${key}"], [data-key="${ID}.${key}"]`);
    (btn?.closest(".form-group") ?? btn)?.remove();
  }
});

Hooks.once("ready", () => {
  console.log(`${ID} | v${game.modules.get(ID)?.version} geladen`);
  game.modules.get(ID).api = { isReachable, getLayout, getDoll };
  game.socket.on(SOCKET, msg => {
    if ( (msg?.action === "ground") && (msg.gmId === game.user.id) ) groundHandler(msg.payload, msg.userId);
  });
  syncAllUnstowed();
});

// Zustand „Nicht verstaut“: bei jeder Änderung am Inventar neu prüfen
Hooks.on("deleteItem", item => scheduleUnstowed(item.parent));
Hooks.on("updateActor", (actor, changes) => {
  if ( foundry.utils.hasProperty(changes, `flags.${ID}`) || foundry.utils.hasProperty(changes, "flags.ascandir-combat-hud") ) scheduleUnstowed(actor);
});

const createTimers = new Map();
/** Gerade erst angelegte Gegenstände (Import, Shop) – die dürfen nichts Vorhandenes verdrängen. */
const freshItems = new Set();

// Geld-Änderungen von außen (Shops, Belohnungen, Würfe) in die Geldbörsen umleiten
Hooks.on("preUpdateActor", (actor, changes, options) => {
  if ( options.aidPurse || (actor.type !== "character") || !purseActive() ) return;
  const cc = foundry.utils.getProperty(changes, "system.currency");
  if ( !cc || !pursesOf(actor).length ) return;
  const own = ownCoins(actor);
  const delta = {};
  for ( const d of DENOMS() ) {
    if ( !(d in cc) ) continue;
    const diff = (Number(cc[d]) || 0) - (Number(actor.system.currency?.[d]) || 0);
    cc[d] = Number(own[d]) || 0;
    if ( diff ) delta[d] = diff;
  }
  // Direkt einplanen: Ändert die Aktualisierung sonst nichts, verwirft Foundry sie und updateActor feuert nie.
  if ( Object.keys(delta).length ) queueCoinDelta(actor, delta);
});

/** Münz-Änderungen nacheinander abarbeiten, damit schnelle Käufe sich nicht überholen. */
const coinQueue = new Map();
function queueCoinDelta(actor, delta) {
  const prev = coinQueue.get(actor.uuid) ?? Promise.resolve();
  const next = prev.then(() => new Promise(r => setTimeout(r, 0)))
    .then(() => applyCoinDelta(actor, delta))
    .catch(err => console.error(`${ID} | Geldbörse`, err));
  coinQueue.set(actor.uuid, next);
  return next;
}

// Neue Gegenstände (Plutonium-Import, Equipment Shop, Übergabe) kommen unausgerüstet ins Inventar
Hooks.on("preCreateItem", (item, data, options, userId) => {
  if ( (userId !== game.user.id) || options.aid || !setting("enabled") || !setting("newUnequipped") ) return;
  const actor = item.parent;
  if ( !(actor instanceof Actor) || (actor.type !== "character") ) return;
  if ( isUnarmed(item) ) return;
  if ( item.system?.equipped ) {
    debug("Vor dem Anlegen abgerüstet:", item.name);
    item.updateSource({ "system.equipped": false });
  }
});

Hooks.on("createItem", (item, options, userId) => {
  freshItems.add(item.id);
  setTimeout(() => freshItems.delete(item.id), 5000);
  const actor = item.parent;
  scheduleUnstowed(actor);
  if ( !(actor instanceof Actor) || (actor.type !== "character") ) return;
  if ( (userId === game.user.id) && !options.aid && item.system?.equipped && !isUnarmed(item) && (actor instanceof Actor)
    && (actor.type === "character") && setting("enabled") && setting("newUnequipped") ) {
    debug("Neu angelegt und ausgerüstet → wird abgerüstet:", item.name);
    item.update({ "system.equipped": false }, { aid: true });
  }
  if ( (userId !== game.user.id) || options.aid || !isCoinPile(item) ) return;
  if ( !(actor instanceof Actor) || (actor.type !== "character") || !setting("enabled") ) return;
  if ( purseActive() && !pursesOf(actor).length ) return;
  absorbCoinPile(actor, item, { quiet: true });
});

Hooks.on("renderCharacterActorSheet", (app, element) => {
  try {
    inject(app, element);
  } catch ( err ) {
    console.error(`${ID} | Fehler beim Aufbau der Paperdoll`, err);
  }
});

// Wird ein Gegenstand anderweitig in einen Behälter gelegt oder abgelegt, Paperdoll aufräumen.
Hooks.on("updateItem", (item, changes, options, userId) => {
  scheduleUnstowed(item.parent);
  if ( (userId !== game.user.id) || options.aid || !(item.parent instanceof Actor) || (item.parent.type !== "character") ) return;
  const actor = item.parent;
  if ( !setting("enabled") ) return;
  if ( isUnarmed(item) && (foundry.utils.getProperty(changes, "system.equipped") === false) ) {
    return item.update({ "system.equipped": true }, { aid: true });
  }
  if ( foundry.utils.getProperty(changes, "system.equipped") === true ) {
    // Gerade gekauft/importiert: nur auf freie Plätze, nichts tauschen
    if ( freshItems.has(item.id) && setting("newUnequipped") ) {
      return item.update({ "system.equipped": false }, { aid: true });
    }
    if ( freshItems.has(item.id) ) return reconcile(actor);
    return autoEquip(actor, item);
  }
  const movedIn = foundry.utils.hasProperty(changes, "system.container") && changes.system.container;
  const unequipped = foundry.utils.getProperty(changes, "system.equipped") === false;
  if ( !movedIn && !unequipped ) return;
  const d = getDoll(actor);
  const sets = getSets(actor);
  const inSlot = d.slots.some(e => e.i === item.id);
  const inSet = setIds(sets).has(item.id);
  const inActive = inActiveSet(sets, item.id);
  const inContainerSlot = d.containers.includes(item.id);
  if ( movedIn ) {
    if ( !(inSlot || inSet || inContainerSlot) ) return;
    detach(d, sets, item.id);
    return commit(actor, { ...dollUpdate(d), ...setsUpdate(sets) }, []);
  }
  // Abgerüstet (z. B. Schild-Symbol in der Liste) → von der Paperdoll in den Primär-Behälter
  // (Waffen aus inaktiven Sets werden beim Set-Wechsel abgerüstet – die bleiben im Set.)
  if ( !(inSlot || inActive) ) return;
  d.slots = d.slots.filter(e => e.i !== item.id);
  const act = sets.sets[sets.active];
  if ( act.primary === item.id ) act.primary = null;
  if ( act.secondary === item.id ) act.secondary = null;
  if ( setIds(sets).has(item.id) ) return commit(actor, { ...dollUpdate(d), ...setsUpdate(sets) }, []);
  const target = item.system.container ? null : primaryContainer(actor, d, item.id);
  const updates = [{ _id: item.id, _aidStow: true, ...(target ? { "system.container": target } : {}) }];
  return commit(actor, { ...dollUpdate(d), ...setsUpdate(sets) }, updates);
});

