export const WEAPONS = {
  // Starting weapons
  woodsword: {
    name: "Wooden Sword",
    classKey: "sword",
    atk: 1,
    def: 1,
    value: 4,
    trait: "Sturdy Grip",
    desc: "+1 defense",
  },
  stick: {
    name: "Stick Staff",
    classKey: "mage",
    atk: 1,
    value: 4,
    trait: "Tinder",
    desc: "Spark deals +1 damage",
  },
  oldbow: {
    name: "Old Bow",
    classKey: "ranger",
    atk: 1,
    value: 4,
    trait: "Patient Aim",
    desc: "+2 damage to enemies at full HP",
  },
  oldlute: {
    name: "Old Lute",
    classKey: "bard",
    atk: 1,
    value: 4,
    trait: "Warm Tune",
    desc: "Rally Song also heals the party 2 HP",
  },

  // Swordsman loot
  steel: {
    name: "Steel Sword",
    classKey: "sword",
    atk: 4,
    value: 22,
    trait: "Keen Edge",
    desc: "20% chance to deal double damage",
  },
  spear: {
    name: "Knight's Spear",
    classKey: "sword",
    atk: 3,
    value: 24,
    trait: "Pierce",
    desc: "Strike also hits the enemy behind for half",
  },
  greed: {
    name: "Greedblade",
    classKey: "sword",
    atk: 2,
    value: 26,
    trait: "Plunder",
    desc: "Finishing hits earn 50% more gold",
  },
  volatileblade: {
    name: "Volatile Greatsword",
    classKey: "sword",
    atk: 4,
    value: 28,
    gamble: true,
    trait: "Gamble (d20)",
    desc: "Attack rolls d20: 14–20 deals 2x dmg, 4–13 normal, 1–3 explode & die instantly",
  },

  // Mage loot (grants an extra spell on top of Spark)
  oak: {
    name: "Oak Staff",
    classKey: "mage",
    atk: 4,
    value: 22,
    grants: "bolt",
    trait: "Humble Focus",
    desc: "Arcane Bolt's timing zone is wider",
  },
  leech: {
    name: "Leech Rod",
    classKey: "mage",
    atk: 3,
    value: 26,
    grants: "bolt",
    trait: "Siphon",
    desc: "Heal a third of the damage you deal",
  },
  ember: {
    name: "Ember Tome",
    classKey: "mage",
    atk: 2,
    value: 24,
    grants: "fireball",
    trait: "Wildfire",
    desc: "Fireball gets +1 damage per enemy on the field",
  },
  storm: {
    name: "Storm Orb",
    classKey: "mage",
    atk: 3,
    value: 26,
    grants: "fireball",
    trait: "Static",
    desc: "Enemies hit by Fireball lose 1 attack on their next turn",
  },
  chaosstaff: {
    name: "Chaos Staff",
    classKey: "mage",
    atk: 3,
    value: 28,
    grants: "chaosblast",
    gamble: true,
    trait: "Gamble (d20)",
    desc: "Chaos Blast rolls d20: 14–20 AoE foes +4 dmg, 6–13 normal AoE, 1–5 AoE allies +4 dmg",
  },

  // Ranger loot
  longbow: {
    name: "Longbow",
    classKey: "ranger",
    atk: 4,
    value: 22,
    trait: "Eagle Eye",
    desc: "25% chance to deal double damage",
  },
  twin: {
    name: "Twin Bow",
    classKey: "ranger",
    atk: 2,
    value: 24,
    trait: "Double Nock",
    desc: "Aimed Shot fires two arrows",
  },
  gilded: {
    name: "Gilded Bow",
    classKey: "ranger",
    atk: 3,
    value: 26,
    trait: "Bounty Hunter",
    desc: "Finishing hits earn 50% more gold",
  },
  ricochetbow: {
    name: "Ricochet Bow",
    classKey: "ranger",
    atk: 3,
    value: 28,
    gamble: true,
    trait: "Gamble (d20)",
    desc: "Aimed Shot rolls d20: 15–20 deals 2x dmg + steals 8g, 7–14 normal, 1–6 hits a random ally",
  },

  // Bard loot
  valor: {
    name: "Lute of Valor",
    classKey: "bard",
    atk: 2,
    value: 22,
    trait: "Anthem",
    desc: "Rally Song gives +4 instead of +2",
  },
  drum: {
    name: "War Drum",
    classKey: "bard",
    atk: 2,
    def: 2,
    value: 24,
    trait: "Thunder Beat",
    desc: "+2 defense; Jeer weakens by 4",
  },
  pipes: {
    name: "Golden Pipes",
    classKey: "bard",
    atk: 3,
    value: 26,
    trait: "Earworm",
    desc: "Strum also weakens the target by 1",
  },
  jesterlute: {
    name: "Jester's Lute",
    classKey: "bard",
    atk: 2,
    value: 28,
    gamble: true,
    trait: "Gamble (d20)",
    desc: "Rally Song rolls d20: 16–20 buff party, 11–15 debuff foes, 6–10 buff foes, 1–5 debuff party",
  },
};

export const STARTING_WEAPONS = {
  sword: "woodsword",
  mage: "stick",
  ranger: "oldbow",
  bard: "oldlute",
};

export const GAMBLE_WEAPONS = {
  sword: "volatileblade",
  mage: "chaosstaff",
  ranger: "ricochetbow",
  bard: "jesterlute",
};

const startingKeys = new Set(Object.values(STARTING_WEAPONS));

export const LOOT_POOL = Object.keys(WEAPONS).filter((key) => !startingKeys.has(key));

export function createWeapon(key) {
  return { key, ...WEAPONS[key] };
}

export function formatWeaponStats(weapon) {
  const parts = [];
  if (weapon.atk) parts.push(`+${weapon.atk} atk`);
  if (weapon.def) parts.push(`+${weapon.def} def`);
  return parts.join(", ");
}
