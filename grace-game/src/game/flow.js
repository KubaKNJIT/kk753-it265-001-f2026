import { CLASSES } from "../data/classes.js";
import { ECONOMY, ROUNDS } from "../data/config.js";
import { ENEMIES } from "../data/enemies.js";
import { createWeapon, LOOT_POOL, STARTING_WEAPONS, WEAPONS } from "../data/weapons.js";
import { logMessage } from "../ui/hud.js";
import { ABILITIES, randomInt } from "./combat.js";
import { executeEnemyAction } from "./enemyAI.js";
import { gameState, getAlive, getCurrentPlayer } from "./state.js";

let onRenderCallback = () => {};

export function setRenderCallback(callback) {
  onRenderCallback = callback;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function startNewRun() {
  gameState.players = gameState.setupSlots
    .slice(0, gameState.playerCount)
    .map((slot, index) => {
      const cls = CLASSES[slot.classKey];
      return {
        isPlayer: true,
        id: index,
        classKey: slot.classKey,
        label: `P${index + 1} ${cls.name}`,
        row: slot.row,
        hp: cls.hp,
        maxHp: cls.hp,
        atk: cls.atk,
        def: cls.def,
        bonusAtk: 0,
        potions: 1,
        weapon: createWeapon(STARTING_WEAPONS[slot.classKey]),
        bag: [],
        gold: 0,
        cooldown: 0,
        buff: 0,
        weak: 0,
        graceActionUsed: false,
        ready: false,
      };
    });

  gameState.round = 0;
  gameState.didWin = false;
  gameState.legendaryBuyerId = null;
  gameState.legendaryCost = 0;
  gameState.legendaryDeclined = false;
  gameState.combatLog = [];
  gameState.phase = "intro";
  onRenderCallback();
}

export function beginNextRound() {
  gameState.round += 1;
  const roundConfig = ROUNDS[gameState.round - 1];

  if (roundConfig === "shop") {
    gameState.phase = "shop";
    logMessage("You find a dwarven shop. Brokk eyes your gold pouches.", "system");
    onRenderCallback();
    return;
  }

  const hpScale = 1 + 0.3 * (gameState.playerCount - 2);
  const typeCounts = {};

  gameState.enemies = roundConfig.map(({ key, row }) => {
    const template = ENEMIES[key];
    typeCounts[key] = (typeCounts[key] || 0) + 1;
    const totalOfType = roundConfig.filter((entry) => entry.key === key).length;
    const suffix = totalOfType > 1 ? ` ${"ABC"[typeCounts[key] - 1]}` : "";
    const scaledHp = Math.round(template.hp * hpScale);

    return {
      ...template,
      key,
      row,
      hp: scaledHp,
      maxHp: scaledHp,
      buff: 0,
      weak: 0,
      label: `${template.name}${suffix}`,
    };
  });

  gameState.golemTurnCount = 0;
  gameState.backRowGuard = null;
  gameState.players.forEach((player) => {
    player.defending = false;
    player.taunt = false;
    player.buff = 0;
    player.weak = 0;
    player.cooldown = 0;
  });

  gameState.phase = "battle";
  gameState.turnIndex = 0;

  const bossLabel = gameState.round === 7 ? " (BOSS)" : "";
  const enemyNames = gameState.enemies.map((enemy) => enemy.label).join(", ");
  logMessage(`Round ${gameState.round}${bossLabel}: ${enemyNames} appear!`, "system");
  startPlayerTurn();
}

export function startPlayerTurn() {
  while (
    gameState.turnIndex < gameState.players.length &&
    gameState.players[gameState.turnIndex].hp <= 0
  ) {
    gameState.turnIndex += 1;
  }

  if (gameState.turnIndex >= gameState.players.length) {
    runEnemyPhase();
    return;
  }

  const player = getCurrentPlayer();
  player.defending = false;
  player.taunt = false;
  if (gameState.backRowGuard === player) {
    gameState.backRowGuard = null;
  }
  if (player.cooldown > 0) {
    player.cooldown -= 1;
  }

  gameState.battleMenu = 0;
  gameState.selectedAbility = null;
  gameState.isBusy = false;
  onRenderCallback();
}

export async function performPlayerAction(abilityKey, target = null) {
  const player = getCurrentPlayer();
  const activeRunId = gameState.runId;

  gameState.isBusy = true;
  gameState.highlightedEnemy = null;
  onRenderCallback();

  player.flash = { color: CLASSES[player.classKey].color, timer: 16 };
  await sleep(300);
  if (activeRunId !== gameState.runId) return;

  if (abilityKey === "defend") {
    player.defending = true;
    logMessage(`${player.label} defends.`, "player");
  } else {
    const ability = ABILITIES[abilityKey];
    if (ability.cooldown) {
      player.cooldown = ability.cooldown;
    }
    player.usedBuff = false;
    player.usedWeak = false;
    await ability.use(player, target);
    if (player.usedBuff) {
      player.buff = 0;
    }
    if (player.usedWeak) {
      player.weak = 0;
    }
  }

  if (activeRunId !== gameState.runId) return;
  await sleep(650);
  if (activeRunId !== gameState.runId) return;

  // Check for self-inflicted party wipe (e.g., Volatile Greatsword explosion or Chaos Blast backfire)
  if (getAlive(gameState.players).length === 0) {
    finishRun(false);
    return;
  }

  if (getAlive(gameState.enemies).length === 0) {
    handleRoundVictory();
    return;
  }

  gameState.turnIndex += 1;
  startPlayerTurn();
}

async function runEnemyPhase() {
  const activeRunId = gameState.runId;
  gameState.isBusy = true;
  onRenderCallback();

  for (const enemy of getAlive(gameState.enemies)) {
    await sleep(700);
    if (activeRunId !== gameState.runId) return;

    enemy.flash = { color: "#ff3b30", timer: 12 };
    await sleep(250);
    if (activeRunId !== gameState.runId) return;

    executeEnemyAction(enemy);
    enemy.weak = 0;
    enemy.buff = 0;

    if (getAlive(gameState.players).length === 0) {
      await sleep(800);
      if (activeRunId === gameState.runId) {
        finishRun(false);
      }
      return;
    }
  }

  await sleep(500);
  if (activeRunId !== gameState.runId) return;

  gameState.turnIndex = 0;
  startPlayerTurn();
}

function handleRoundVictory() {
  logMessage(`Round ${gameState.round} cleared!`, "system");

  gameState.players.forEach((player) => {
    if (player.hp <= 0) {
      player.hp = 5;
      logMessage(`${player.label} gets back up with 5 HP.`, "system");
    }
  });

  if (gameState.round === 7) {
    finishRun(true);
    return;
  }

  const eligibleWeapons = LOOT_POOL.filter((weaponKey) =>
    gameState.players.some((player) => player.classKey === WEAPONS[weaponKey].classKey)
  );

  if (Math.random() < 0.2) {
    gameState.currentLoot = {
      key: "potion",
      name: "Healing Potion",
      desc: `Restores ${ECONOMY.potionHeal} HP`,
    };
  } else {
    const pickedKey = eligibleWeapons[randomInt(0, eligibleWeapons.length - 1)];
    gameState.currentLoot = createWeapon(pickedKey);
  }

  gameState.phase = "loot";
  onRenderCallback();
}

export function enterGracePeriod() {
  gameState.players.forEach((player) => {
    player.ready = false;
    player.graceActionUsed = false;
  });
  gameState.phase = "grace";
  onRenderCallback();
}

function finishRun(didWin) {
  gameState.didWin = didWin;
  gameState.legendaryBuyerId = null;
  gameState.legendaryCost = 0;
  gameState.legendaryDeclined = false;
  gameState.phase = "end";
  logMessage(
    didWin
      ? "The Stone Golem crumbles. The party escapes the dungeon!"
      : "The party has fallen. No one leaves with anything.",
    "system"
  );
  onRenderCallback();
}
