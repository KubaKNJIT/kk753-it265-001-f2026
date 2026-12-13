export const ECONOMY = {
  potionHeal: 12,
  potionPrice: 12,
  whetstonePrice: 20,
  gambleWeaponPrice: 15,
  sellRate: 0.4,
};

export const EMOTES = [
  "Help!",
  "Heal me",
  "Mine!",
  "Nice!",
  "Sorry",
  "Go back row",
];

// 7-round dungeon progression: Round 4 is Brokk's Shop, Round 7 is the Stone Golem boss.
export const ROUNDS = [
  [
    { key: "slime", row: "front" },
    { key: "slime", row: "front" },
  ],
  [
    { key: "sgob", row: "front" },
    { key: "slime", row: "back" },
  ],
  [
    { key: "sgob", row: "front" },
    { key: "pgob", row: "back" },
  ],
  "shop",
  [
    { key: "troll", row: "front" },
    { key: "slime", row: "front" },
    { key: "slime", row: "back" },
  ],
  [
    { key: "troll", row: "front" },
    { key: "sgob", row: "front" },
    { key: "pgob", row: "back" },
  ],
  [
    { key: "golem", row: "front" },
  ],
];
