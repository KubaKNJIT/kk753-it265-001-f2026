import { ECONOMY } from "../data/config.js";
import { createWeapon, GAMBLE_WEAPONS } from "../data/weapons.js";
import { cancelActiveQTE } from "../engine/qte.js";
import { ABILITIES } from "../game/combat.js";
import {
  beginNextRound,
  enterGracePeriod,
  performPlayerAction,
  startNewRun,
} from "../game/flow.js";
import {
  addPopup,
  addSpeechBubble,
  gameState,
  getCurrentPlayer,
  resetRunState,
} from "../game/state.js";
import { logMessage, updateHud } from "./hud.js";
import { VIEWS } from "./views.js";

export function renderPanel() {
  const panel = document.getElementById("panel");
  panel.innerHTML = VIEWS[gameState.phase]();

  const logList = document.getElementById("combat-log");
  if (logList) {
    logList.scrollTop = logList.scrollHeight;
  }

  updateHud();
}

function getPlayer(dataset) {
  return gameState.players[Number(dataset.player)];
}

const ACTIONS = {
  toSetup() {
    gameState.setupSlots = Array.from({ length: 4 }, () => ({
      classKey: null,
      row: "front",
    }));
    gameState.phase = "setup";
    renderPanel();
  },

  setPlayerCount(dataset) {
    gameState.playerCount = Number(dataset.count);
    renderPanel();
  },

  pickClass(dataset) {
    const slot = gameState.setupSlots[Number(dataset.player)];
    slot.classKey = dataset.class;
    slot.row = dataset.class === "mage" || dataset.class === "ranger" ? "back" : "front";
    renderPanel();
  },

  setSetupRow(dataset) {
    gameState.setupSlots[Number(dataset.player)].row = dataset.row;
    renderPanel();
  },

  startRun() {
    startNewRun();
  },

  beginRound() {
    beginNextRound();
  },

  openAbilities() {
    gameState.battleMenu = 1;
    renderPanel();
  },

  menuBack() {
    gameState.battleMenu = Math.max(0, gameState.battleMenu - 1);
    gameState.highlightedEnemy = null;
    renderPanel();
  },

  defend() {
    performPlayerAction("defend");
  },

  selectAbility(dataset) {
    const ability = ABILITIES[dataset.ability];
    if (ability.needsTarget) {
      gameState.selectedAbility = dataset.ability;
      gameState.battleMenu = 2;
      renderPanel();
    } else {
      performPlayerAction(dataset.ability);
    }
  },

  chooseTarget(dataset) {
    const target = gameState.enemies[Number(dataset.enemy)];
    performPlayerAction(gameState.selectedAbility, target);
  },

  emote(dataset) {
    const player = getCurrentPlayer();
    if (!player) return;
    addSpeechBubble(player, dataset.text, 110);
    logMessage(`${player.label}: "${dataset.text}"`, "system");
  },

  takeLoot(dataset) {
    const player = getPlayer(dataset);
    const loot = gameState.currentLoot;

    if (loot.key === "potion") {
      player.potions += 1;
      logMessage(`${player.label} takes the potion.`, "system");
      enterGracePeriod();
      return;
    }

    // Weapons always go to the bag; equipping happens during the Grace period.
    player.bag.push(loot);
    logMessage(`${player.label} puts the ${loot.name} in their bag.`, "system");
    enterGracePeriod();
  },

  equip(dataset) {
    const player = getPlayer(dataset);
    if (player.graceActionUsed) return;
    const [weapon] = player.bag.splice(Number(dataset.index), 1);
    player.bag.push(player.weapon);
    player.weapon = weapon;
    player.graceActionUsed = true;
    logMessage(`${player.label} equips the ${weapon.name} (Grace action used).`, "system");
    renderPanel();
  },

  setRow(dataset) {
    getPlayer(dataset).row = dataset.row;
    renderPanel();
  },

  drinkPotion(dataset) {
    const player = getPlayer(dataset);
    if (player.graceActionUsed || player.potions <= 0 || player.hp >= player.maxHp) return;
    const healed = Math.min(ECONOMY.potionHeal, player.maxHp - player.hp);
    player.hp += healed;
    player.potions -= 1;
    player.graceActionUsed = true;
    addPopup(player, `+${healed}`, "#6fe07a", 45);
    logMessage(`${player.label} drinks a potion (+${healed} HP, Grace action used).`, "player");
    renderPanel();
  },

  giveGold(dataset, recipientId) {
    if (recipientId === "") return;
    const sender = getPlayer(dataset);
    if (sender.graceActionUsed || sender.gold < 5) return;
    const recipient = gameState.players[Number(recipientId)];
    sender.gold -= 5;
    recipient.gold += 5;
    sender.graceActionUsed = true;
    logMessage(`${sender.label} gives 5 gold to ${recipient.label} (Grace action used).`, "gold");
    renderPanel();
  },

  giveItem(dataset, recipientId) {
    if (recipientId === "") return;
    const sender = getPlayer(dataset);
    if (sender.graceActionUsed) return;
    const recipient = gameState.players[Number(recipientId)];
    const [item] = sender.bag.splice(Number(dataset.index), 1);
    recipient.bag.push(item);
    sender.graceActionUsed = true;
    logMessage(`${sender.label} gives the ${item.name} to ${recipient.label} (Grace action used).`, "system");
    renderPanel();
  },

  toggleReady(dataset) {
    const player = getPlayer(dataset);
    player.ready = !player.ready;
    if (gameState.players.every((hero) => hero.ready)) {
      beginNextRound();
    } else {
      renderPanel();
    }
  },

  buyPotion(dataset) {
    const player = getPlayer(dataset);
    if (player.gold < ECONOMY.potionPrice) return;
    player.gold -= ECONOMY.potionPrice;
    player.potions += 1;
    logMessage(`${player.label} buys a potion.`, "gold");
    renderPanel();
  },

  buyWhetstone(dataset) {
    const player = getPlayer(dataset);
    if (player.gold < ECONOMY.whetstonePrice) return;
    player.gold -= ECONOMY.whetstonePrice;
    player.bonusAtk += 1;
    logMessage(`${player.label} buys a whetstone (+1 attack).`, "gold");
    renderPanel();
  },

  buyGambleWeapon(dataset) {
    const player = getPlayer(dataset);
    const gambleKey = GAMBLE_WEAPONS[player.classKey];
    const alreadyOwned =
      player.weapon.key === gambleKey || player.bag.some((item) => item.key === gambleKey);
    if (alreadyOwned || player.gold < ECONOMY.gambleWeaponPrice) return;

    const newWeapon = createWeapon(gambleKey);
    player.gold -= ECONOMY.gambleWeaponPrice;
    player.bag.push(newWeapon);
    logMessage(
      `${player.label} buys the ${newWeapon.name} and puts it in their bag.`,
      "gamble"
    );
    renderPanel();
  },

  sell(dataset) {
    const player = getPlayer(dataset);
    const [item] = player.bag.splice(Number(dataset.index), 1);
    const offer = Math.floor(item.value * ECONOMY.sellRate);
    player.gold += offer;
    logMessage(`${player.label} sells the ${item.name} for ${offer} gold.`, "gold");
    renderPanel();
  },

  leaveShop() {
    enterGracePeriod();
  },

  buyLegendary(dataset) {
    if (!gameState.didWin || gameState.legendaryBuyerId !== null || gameState.legendaryDeclined) {
      return;
    }
    const player = getPlayer(dataset);
    const maxGold = Math.max(...gameState.players.map((p) => p.gold));
    if (maxGold <= 0 || player.gold !== maxGold) return;

    gameState.legendaryBuyerId = player.id;
    gameState.legendaryCost = player.gold;
    player.gold = 0;
    logMessage(
      `${player.label} trades all ${gameState.legendaryCost} gold for the Legendary Weapon!`,
      "gold"
    );
    renderPanel();
  },

  declineLegendary() {
    if (gameState.legendaryBuyerId !== null || gameState.legendaryDeclined) return;
    gameState.legendaryDeclined = true;
    logMessage("The Legendary Weapon buyout was declined.", "system");
    renderPanel();
  },

  playAgain() {
    gameState.players = [];
    gameState.enemies = [];
    gameState.round = 0;
    gameState.didWin = false;
    gameState.legendaryBuyerId = null;
    gameState.legendaryCost = 0;
    gameState.legendaryDeclined = false;
    gameState.combatLog = [];
    ACTIONS.toSetup();
  },
};

export function bindUIEvents() {
  const panel = document.getElementById("panel");
  const endRunBtn = document.getElementById("end-run-btn");

  panel.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-action]");
    if (!btn || btn.disabled) return;
    const handler = ACTIONS[btn.dataset.action];
    if (handler) handler(btn.dataset);
  });

  panel.addEventListener("change", (event) => {
    const select = event.target.closest("select[data-action]");
    if (!select || select.disabled) return;
    const handler = ACTIONS[select.dataset.action];
    if (handler) handler(select.dataset, select.value);
  });

  const handleHighlight = (event) => {
    const targetBtn = event.target.closest("[data-highlight]");
    gameState.highlightedEnemy = targetBtn
      ? gameState.enemies[Number(targetBtn.dataset.highlight)]
      : null;
  };

  panel.addEventListener("mouseover", handleHighlight);
  panel.addEventListener("focusin", handleHighlight);
  panel.addEventListener("mouseleave", () => {
    gameState.highlightedEnemy = null;
  });

  // Two-click confirmation to end the current run
  let confirmTimer = null;
  endRunBtn.addEventListener("click", () => {
    if (!endRunBtn.classList.contains("warn")) {
      endRunBtn.classList.add("warn");
      endRunBtn.textContent = "Click again to end run";
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => {
        endRunBtn.classList.remove("warn");
        endRunBtn.textContent = "End run";
      }, 3000);
      return;
    }

    clearTimeout(confirmTimer);
    cancelActiveQTE();
    resetRunState();
    renderPanel();
  });
}
