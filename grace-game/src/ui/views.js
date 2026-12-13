import { CLASSES } from "../data/classes.js";
import { ECONOMY, EMOTES, ROUNDS } from "../data/config.js";
import {
  createWeapon,
  formatWeaponStats,
  GAMBLE_WEAPONS,
  STARTING_WEAPONS,
  WEAPONS,
} from "../data/weapons.js";
import { ABILITIES, getDefenseStat, getPlayerAbilities, getValidTargets } from "../game/combat.js";
import { gameState, getCurrentPlayer } from "../game/state.js";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[char];
  });
}

function renderCombatLog() {
  const entries = gameState.combatLog
    .map((entry) => `<li class="${entry.category || ""}">${escapeHtml(entry.text)}</li>`)
    .join("");
  return `<ul id="combat-log">${entries}</ul>`;
}

function renderHpBar(unit) {
  const pct = (unit.hp / unit.maxHp) * 100;
  return `<div class="hp-bar"><span class="hp-bar-fill" style="width:${pct}%"></span></div>`;
}

function renderOtherPlayerOptions(player) {
  return gameState.players
    .filter((other) => other !== player)
    .map((other) => `<option value="${other.id}">to ${escapeHtml(other.label)}</option>`)
    .join("");
}

function renderGrantedSkill(weapon) {
  if (!weapon.grants) return "";
  const styleLabel =
    weapon.grants === "chaosblast"
      ? "wild AoE gamble"
      : weapon.grants === "fireball"
      ? "area"
      : "heavy single target";
  return `<br>Grants skill: <b>${ABILITIES[weapon.grants].name}</b> (${styleLabel})`;
}

function renderWeaponLine(weapon) {
  return `
    <b>${escapeHtml(weapon.name)}</b>
    <span class="muted">(${formatWeaponStats(weapon)})</span>
    ${renderGrantedSkill(weapon)}
    <br><i>${escapeHtml(weapon.trait)}:</i> ${escapeHtml(weapon.desc)}
  `;
}

function renderInventory(player, mode) {
  const equippedClass = player.weapon.gamble ? "item-box gamble-item" : "item-box";
  const equippedHtml = `<div class="${equippedClass}"><span class="muted">Weapon:</span> ${renderWeaponLine(player.weapon)}</div>`;

  const actionLocked = mode === "grace" && player.graceActionUsed;

  const bagHtml = player.bag
    .map((item, idx) => {
      const canEquip = item.classKey === player.classKey;
      const sellOffer = Math.floor(item.value * ECONOMY.sellRate);

      let controls = "";
      if (mode === "grace") {
        const equipBtn = canEquip
          ? `<button data-action="equip" data-player="${player.id}" data-index="${idx}" ${actionLocked ? "disabled" : ""}>Equip</button>`
          : "";
        controls = `
          ${equipBtn}
          <select data-action="giveItem" data-player="${player.id}" data-index="${idx}" ${actionLocked ? "disabled" : ""}>
            <option value="">Give...</option>
            ${renderOtherPlayerOptions(player)}
          </select>
        `;
      } else if (mode === "shop") {
        controls = `<button data-action="sell" data-player="${player.id}" data-index="${idx}">Sell for ${sellOffer}g</button>`;
      }

      const itemClasses = [
        "item-box",
        item.gamble ? "gamble-item" : "",
        canEquip ? "" : "wrong-class",
      ]
        .filter(Boolean)
        .join(" ");

      return `
        <div class="${itemClasses}">
          <span class="muted">Bag (${CLASSES[item.classKey].name}):</span>
          ${renderWeaponLine(item)}
          ${canEquip ? "" : " · <i>not your class</i>"}
          <div class="row" style="margin-top:4px">${controls}</div>
        </div>
      `;
    })
    .join("");

  return equippedHtml + (bagHtml || `<div class="muted">Bag is empty</div>`);
}

function ownsWeapon(player, weaponKey) {
  if (player.weapon.key === weaponKey) return true;
  return player.bag.some((item) => item.key === weaponKey);
}

export const VIEWS = {
  title() {
    return `
      <h2>Grace</h2>
      <div class="row">
        <button data-action="toSetup">Start</button>
      </div>
    `;
  },

  setup() {
    const activeSlots = gameState.setupSlots.slice(0, gameState.playerCount);
    const takenClasses = activeSlots.map((slot) => slot.classKey);
    const allPicked = activeSlots.every((slot) => Boolean(slot.classKey));

    const playerCountButtons = [2, 3, 4]
      .map((count) => {
        const cls = gameState.playerCount === count ? "on" : "alt";
        return `<button class="${cls}" data-action="setPlayerCount" data-count="${count}">${count}</button>`;
      })
      .join("");

    const cards = activeSlots
      .map((slot, index) => {
        const classButtons = Object.entries(CLASSES)
          .map(([key, cls]) => {
            const isSelected = slot.classKey === key;
            const isTaken = takenClasses.includes(key) && !isSelected;
            const bg = isSelected ? cls.color : "#c9b996";
            return `
              <button
                style="background:${bg}"
                ${isTaken ? "disabled" : ""}
                data-action="pickClass"
                data-player="${index}"
                data-class="${key}"
              >${cls.name}</button>
            `;
          })
          .join("");

        const rowButtons = ["front", "back"]
          .map((row) => {
            const btnClass = slot.row === row ? "on" : "alt";
            return `<button class="${btnClass}" data-action="setSetupRow" data-player="${index}" data-row="${row}">${row}</button>`;
          })
          .join("");

        const clsInfo = slot.classKey ? CLASSES[slot.classKey] : null;
        const statsLine = clsInfo
          ? `<div class="muted"><b>${clsInfo.hp} HP</b> · ${clsInfo.atk} ATK · ${clsInfo.def} DEF</div>`
          : "";
        const weaponPreview = slot.classKey
          ? `<div class="item-box"><span class="muted">Starting weapon:</span> ${renderWeaponLine(createWeapon(STARTING_WEAPONS[slot.classKey]))}</div>`
          : "";

        return `
          <div class="card">
            <h3>Player ${index + 1}${clsInfo ? ` · ${clsInfo.name}` : ""}</h3>
            <div class="row">${classButtons}</div>
            ${statsLine}
            <div class="muted">${clsInfo ? clsInfo.tip : "Pick a class"}</div>
            ${weaponPreview}
            <div class="row">Row: ${rowButtons}</div>
          </div>
        `;
      })
      .join("");

    return `
      <h2>Build your party</h2>
      <div class="row" style="margin-bottom:10px">Players: ${playerCountButtons}</div>
      <div class="cards">${cards}</div>
      <div class="row" style="margin-top:10px">
        <button data-action="startRun" ${allPicked ? "" : "disabled"}>Enter the dungeon</button>
      </div>
    `;
  },

  intro() {
    return `
      <h2>The Surface Dungeon</h2>
      <p>All you need to do is get in, survive, and make it out with whatever riches you can stuff in your pockets.</p>
      <p class="muted">Gold only goes to whoever lands the finishing hit. If the whole party falls, no one leaves with anything.</p>
      <div class="row">
        <button data-action="beginRound">Ready up: Round 1</button>
      </div>
    `;
  },

  battle() {
    if (gameState.isBusy) {
      const msg = gameState.turnIndex >= gameState.players.length ? "Enemies are attacking..." : "...";
      return `<p class="turn-heading">${msg}</p>${renderCombatLog()}`;
    }

    const player = getCurrentPlayer();
    const cls = CLASSES[player.classKey];
    let menuBody = "";

    if (gameState.battleMenu === 0) {
      menuBody = `
        <div class="option-grid">
          <button data-action="openAbilities">
            Attack
            <small>Choose one of your skills</small>
          </button>
          <button data-action="defend">
            Defend
            <small>Cut damage by ${getDefenseStat(player) * 2} until your next turn</small>
          </button>
        </div>
      `;
    } else if (gameState.battleMenu === 1) {
      const abilityButtons = getPlayerAbilities(player)
        .map((key) => {
          const ability = ABILITIES[key];
          const onCooldown = Boolean(ability.cooldown && player.cooldown > 0);
          return `
            <button data-action="selectAbility" data-ability="${key}" ${onCooldown ? "disabled" : ""}>
              ${ability.name}${onCooldown ? ` (ready in ${player.cooldown})` : ""}
              <small>${ability.desc}</small>
            </button>
          `;
        })
        .join("");

      menuBody = `
        <div class="option-grid">
          ${abilityButtons}
          <button class="alt" data-action="menuBack">Back</button>
        </div>
      `;
    } else if (gameState.battleMenu === 2) {
      const ability = ABILITIES[gameState.selectedAbility];
      const reachHint =
        player.row === "front" && !ability.anyRow
          ? "Front row: you can only reach the enemy front row."
          : "You can reach any enemy.";

      const targetButtons = getValidTargets(player, ability)
        .map((enemy) => {
          const enemyIdx = gameState.enemies.indexOf(enemy);
          const statusTags = [
            enemy.buff ? `+${enemy.buff} ATK` : "",
            enemy.weak ? `-${enemy.weak} ATK` : "",
            enemy.marked ? "Marked" : "",
          ]
            .filter(Boolean)
            .join(", ");
          const statusSuffix = statusTags ? ` · [${statusTags}]` : "";
          return `
            <button data-action="chooseTarget" data-enemy="${enemyIdx}" data-highlight="${enemyIdx}">
              ${escapeHtml(enemy.label)} · ${enemy.hp}/${enemy.maxHp} HP${statusSuffix}
              <small>${enemy.row} row, ${enemy.desc}</small>
            </button>
          `;
        })
        .join("");

      menuBody = `
        <div class="muted">${reachHint}</div>
        <div class="option-grid">
          ${targetButtons}
          <button class="alt" data-action="menuBack">Back</button>
        </div>
      `;
    }

    const emoteButtons = EMOTES.map(
      (text) => `<button data-action="emote" data-text="${escapeHtml(text)}">${escapeHtml(text)}</button>`
    ).join(" ");

    const statusNotes = [
      player.buff ? `Rally +${player.buff}` : "",
      player.weak ? `Weakened -${player.weak}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    return `
      <p class="turn-heading" style="color:${cls.color}">
        ${escapeHtml(player.label)}: your turn${statusNotes ? ` · ${statusNotes}` : ""}
      </p>
      <div class="muted" style="margin:-4px 0 8px">
        Wielding ${escapeHtml(player.weapon.name)} (${formatWeaponStats(player.weapon)}) · ${escapeHtml(player.weapon.trait)}
      </div>
      ${menuBody}
      <div class="emotes">Call-out: ${emoteButtons}</div>
      ${renderCombatLog()}
    `;
  },

  loot() {
    const loot = gameState.currentLoot;

    const details = loot.classKey
      ? `
        <div>${CLASSES[loot.classKey].name} weapon · ${formatWeaponStats(loot)}</div>
        <div>${renderGrantedSkill(loot).replace("<br>", "")}</div>
        <div><i>${escapeHtml(loot.trait)}:</i> ${escapeHtml(loot.desc)}</div>
      `
      : `<div>${escapeHtml(loot.desc)}</div>`;

    const card = `
      <div class="loot-card">
        <div class="muted">${loot.gamble ? "Gambling Loot Card" : "Loot card"}</div>
        <h2>${escapeHtml(loot.name)}</h2>
        ${details}
      </div>
    `;

    const playerButtons = gameState.players
      .map((player) => {
        const classMatchNote = loot.classKey === player.classKey ? " (your class)" : "";
        return `
          <button
            style="background:${CLASSES[player.classKey].color}"
            data-action="takeLoot"
            data-player="${player.id}"
          >${escapeHtml(player.label)}${classMatchNote}</button>
        `;
      })
      .join("");

    const bagNote = loot.classKey
      ? `<p class="muted" style="text-align:center">Weapons are placed into your bag and can be equipped during the Grace period.</p>`
      : "";

    return `
      ${card}
      <p style="text-align:center">Who takes it? Decide as a party.</p>
      ${bagNote}
      <div class="row" style="justify-content:center">${playerButtons}</div>
    `;
  },

  grace() {
    const nextRound = ROUNDS[gameState.round];
    const nextLabel =
      nextRound === "shop"
        ? "the shop"
        : gameState.round + 1 === 7
        ? "the boss"
        : `round ${gameState.round + 1}`;

    const cards = gameState.players
      .map((player) => {
        const rowButtons = ["front", "back"]
          .map((row) => {
            const btnClass = player.row === row ? "on" : "alt";
            return `<button class="${btnClass}" data-action="setRow" data-player="${player.id}" data-row="${row}">${row}</button>`;
          })
          .join("");

        const actionLocked = player.graceActionUsed;
        const canDrink = !actionLocked && player.potions > 0 && player.hp < player.maxHp;
        const canGiveGold = !actionLocked && player.gold >= 5;
        const potionLabel = player.potions === 1 ? "potion" : "potions";

        return `
          <div class="card" style="border-color:${CLASSES[player.classKey].color}">
            <h3>${escapeHtml(player.label)}</h3>
            <span class="action-badge ${actionLocked ? "spent" : ""}">
              ${actionLocked ? "Grace action: Used" : "Grace action: 1 left"}
            </span>
            <div>${player.hp}/${player.maxHp} HP · ${player.gold} gold · ${player.potions} ${potionLabel}</div>
            ${renderHpBar(player)}
            <div class="row">Row: ${rowButtons}</div>
            <div class="row">
              <button data-action="drinkPotion" data-player="${player.id}" ${canDrink ? "" : "disabled"}>
                Drink potion
              </button>
              <select data-action="giveGold" data-player="${player.id}" ${canGiveGold ? "" : "disabled"}>
                <option value="">Give 5 gold...</option>
                ${renderOtherPlayerOptions(player)}
              </select>
            </div>
            ${renderInventory(player, "grace")}
            <button class="${player.ready ? "on" : "alt"}" data-action="toggleReady" data-player="${player.id}">
              ${player.ready ? "Ready!" : "Ready up"}
            </button>
          </div>
        `;
      })
      .join("");

    return `
      <h2>Grace period</h2>
      <p class="muted">
        Each player gets <b>1 action</b> (heal, give gold, or change/trade equipment). Row swaps are free.
        Everyone readies up to move on to ${nextLabel}.
      </p>
      <div class="cards">${cards}</div>
      ${renderCombatLog()}
    `;
  },

  shop() {
    const cards = gameState.players
      .map((player) => {
        const gambleKey = GAMBLE_WEAPONS[player.classKey];
        const gambleWeapon = WEAPONS[gambleKey];
        const alreadyOwned = ownsWeapon(player, gambleKey);
        const canBuyGamble = !alreadyOwned && player.gold >= ECONOMY.gambleWeaponPrice;

        return `
          <div class="card" style="border-color:${CLASSES[player.classKey].color}">
            <h3>${escapeHtml(player.label)} · ${player.gold}g</h3>
            <div class="row">
              <button
                data-action="buyPotion"
                data-player="${player.id}"
                ${player.gold >= ECONOMY.potionPrice ? "" : "disabled"}
              >Potion ${ECONOMY.potionPrice}g</button>
              <button
                data-action="buyWhetstone"
                data-player="${player.id}"
                ${player.gold >= ECONOMY.whetstonePrice ? "" : "disabled"}
              >Whetstone +1 atk ${ECONOMY.whetstonePrice}g</button>
            </div>
            <div class="item-box gamble-item">
              <span class="muted">Shop Special (${ECONOMY.gambleWeaponPrice}g · goes to bag):</span>
              ${renderWeaponLine(gambleWeapon)}
              <div class="row" style="margin-top:4px">
                <button
                  data-action="buyGambleWeapon"
                  data-player="${player.id}"
                  ${canBuyGamble ? "" : "disabled"}
                >${alreadyOwned ? "Owned" : `Buy ${escapeHtml(gambleWeapon.name)} (${ECONOMY.gambleWeaponPrice}g)`}</button>
              </div>
            </div>
            ${renderInventory(player, "shop")}
          </div>
        `;
      })
      .join("");

    return `
      <h2>Brokk's Dungeon Shop</h2>
      <p class="muted">"Fair prices! For a dwarf." Purchased weapons go to your bag—equip them during the Grace period.</p>
      <div class="cards">${cards}</div>
      <div class="row" style="margin-top:10px">
        <button data-action="leaveShop">Leave the shop</button>
      </div>
      ${renderCombatLog()}
    `;
  },

  end() {
    if (!gameState.didWin) {
      return `
        <h2>Party wiped</h2>
        <p>The dungeon keeps everything. Every player leaves with 0 gold.</p>
        <div class="row">
          <button data-action="playAgain">Play again</button>
        </div>
        ${renderCombatLog()}
      `;
    }

    const buyer =
      gameState.legendaryBuyerId !== null
        ? gameState.players.find((p) => p.id === gameState.legendaryBuyerId)
        : null;

    const standings = [...gameState.players].sort((a, b) => {
      if (buyer) {
        if (a === buyer) return -1;
        if (b === buyer) return 1;
      }
      return b.gold - a.gold;
    });

    const maxGold = Math.max(...gameState.players.map((p) => p.gold));
    const topGoldHolders = gameState.players.filter((p) => p.gold === maxGold && maxGold > 0);

    const rows = standings
      .map((player, idx) => {
        const cls = CLASSES[player.classKey];
        const isBuyer = buyer === player;
        const isGoldLeader = !buyer && topGoldHolders.includes(player);
        const weaponCell = isBuyer
          ? `<b style="color:var(--accent)">Legendary Weapon</b>`
          : escapeHtml(player.weapon.name);
        const goldCell = isBuyer
          ? `0g <span class="muted">(traded ${gameState.legendaryCost}g)</span>`
          : `<b>${player.gold}g</b>`;

        return `
          <tr>
            <td>#${idx + 1}</td>
            <td style="color:${cls.color}"><b>${escapeHtml(player.label)}</b>${isBuyer || isGoldLeader ? " ★" : ""}</td>
            <td>${weaponCell}</td>
            <td>${goldCell}</td>
          </tr>
        `;
      })
      .join("");

    let offerHtml = "";
    if (!buyer && !gameState.legendaryDeclined && topGoldHolders.length > 0) {
      if (topGoldHolders.length === 1) {
        const leader = topGoldHolders[0];
        offerHtml = `
          <div class="legendary-offer">
            <h3>Legendary Weapon Buyout</h3>
            <p>
              <b style="color:${CLASSES[leader.classKey].color}">${escapeHtml(leader.label)}</b>
              holds the most gold (<b>${maxGold}g</b>) and is exclusively offered the
              <b>Legendary Weapon</b> in exchange for <b>all</b> their gold. Final sale—no refunds.
            </p>
            <div class="row">
              <button data-action="buyLegendary" data-player="${leader.id}">
                Buy Legendary Weapon (Spend all ${maxGold}g)
              </button>
              <button class="alt" data-action="declineLegendary">Keep Gold Instead</button>
            </div>
          </div>
        `;
      } else {
        const buyButtons = topGoldHolders
          .map(
            (leader) => `
              <button
                style="background:${CLASSES[leader.classKey].color}"
                data-action="buyLegendary"
                data-player="${leader.id}"
              >${escapeHtml(leader.label)}: Buy for ${maxGold}g</button>
            `
          )
          .join("");

        offerHtml = `
          <div class="legendary-offer">
            <h3>Legendary Weapon Buyout (Tie for 1st!)</h3>
            <p>
              Multiple heroes tied for the most gold (<b>${maxGold}g</b>). Only <b>one</b> may claim the
              <b>Legendary Weapon</b> for all their gold. Final sale—no refunds.
            </p>
            <div class="row">
              ${buyButtons}
              <button class="alt" data-action="declineLegendary">Decline Offer</button>
            </div>
          </div>
        `;
      }
    }

    let summaryLine = "";
    if (buyer) {
      const remainingBest = topGoldHolders.length > 0
        ? ` Most remaining gold: ${topGoldHolders.map((p) => escapeHtml(p.label)).join(" & ")} (${maxGold}g).`
        : "";
      summaryLine = `<p><b>${escapeHtml(buyer.label)} claimed the Legendary Weapon for ${gameState.legendaryCost} gold!</b>${remainingBest}</p>`;
    } else if (topGoldHolders.length > 1) {
      summaryLine = `<p><b>Tie! ${topGoldHolders.map((p) => escapeHtml(p.label)).join(" & ")} share the win with ${maxGold} gold!</b></p>`;
    } else if (topGoldHolders.length === 1) {
      summaryLine = `<p><b>${escapeHtml(topGoldHolders[0].label)} wins with ${maxGold} gold!</b></p>`;
    } else {
      summaryLine = `<p><b>The party escaped, but no one collected any gold.</b></p>`;
    }

    return `
      <h2>You made it out!</h2>
      <p>The Stone Golem is defeated. Whoever hauled out the most gold takes the lead—and gets the sole offer for the Legendary Weapon.</p>
      <table>
        <tr>
          <th>Rank</th>
          <th>Player</th>
          <th>Weapon</th>
          <th>Gold</th>
        </tr>
        ${rows}
      </table>
      ${offerHtml}
      ${summaryLine}
      <div class="row">
        <button data-action="playAgain">Play again</button>
      </div>
    `;
  },
};
