import { CLASSES } from "../data/classes.js";
import { runTimingCast } from "../engine/qte.js";
import { logMessage, updateHud } from "../ui/hud.js";
import { addPopup, gameState, getAlive, getUnitsInRow } from "./state.js";

export function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function rollD20() {
  return randomInt(1, 20);
}

export function rollDamage(base) {
  return randomInt(base - 1, base + 1);
}

export function hasWeapon(unit, weaponKey) {
  return Boolean(unit.isPlayer && unit.weapon.key === weaponKey);
}

export function getAttackStat(unit) {
  if (unit.isPlayer) {
    const base = unit.atk + unit.bonusAtk + (unit.weapon.atk || 0);
    return Math.max(1, base - (unit.weak || 0));
  }
  return Math.max(1, unit.atk + (unit.buff || 0) - (unit.weak || 0));
}

export function getDefenseStat(unit) {
  if (unit.isPlayer) {
    return unit.def + (unit.weapon.def || 0);
  }
  return unit.def;
}

export function getEnemyBehind(target) {
  if (target.row !== "front") return null;
  const backRow = getAlive(gameState.enemies).filter(
    (enemy) => enemy.row === "back" && enemy !== target
  );
  return backRow[0] || null;
}

// Front-row heroes can only reach enemy front row unless the ability ignores rows.
export function getValidTargets(player, ability) {
  if (ability.anyRow || player.row === "back") {
    return getAlive(gameState.enemies);
  }
  return getUnitsInRow(gameState.enemies, "front");
}

export function getPlayerAbilities(player) {
  const baseAbilities = [...CLASSES[player.classKey].abilities];
  if (player.weapon.grants) {
    baseAbilities.push(player.weapon.grants);
  }
  return baseAbilities;
}

function triggerVolatileSelfDestruct(player, d20) {
  player.hp = 0;
  player.flash = { color: "#ff3b30", timer: 20 };
  addPopup(player, "BOOM!", "#ff5a4a", 65);
  logMessage(
    `[d20: ${d20}] CRIT FAIL! ${player.label}'s Volatile Greatsword explodes—instant KO!`,
    "gamble"
  );
  updateHud();
}

export function applyHit(attacker, target, rawDamage) {
  if (target.hp <= 0) return;

  const isFriendlyFire = Boolean(attacker.isPlayer && target.isPlayer);
  let isCrit = false;
  let adjustedRaw = rawDamage;

  if (!isFriendlyFire && hasWeapon(attacker, "oldbow") && target.hp === target.maxHp) {
    adjustedRaw += 2;
  }

  const steelCrit = !isFriendlyFire && hasWeapon(attacker, "steel") && Math.random() < 0.2;
  const longbowCrit = !isFriendlyFire && hasWeapon(attacker, "longbow") && Math.random() < 0.25;
  if (steelCrit || longbowCrit) {
    adjustedRaw *= 2;
    isCrit = true;
  }

  let damage = adjustedRaw + (target.marked ? 2 : 0) - getDefenseStat(target);

  if (attacker.isPlayer && attacker.buff > 0) {
    damage += attacker.buff;
    attacker.usedBuff = true;
  }

  if (attacker.isPlayer && attacker.weak > 0) {
    attacker.usedWeak = true;
  }

  if (target.defending) {
    damage -= getDefenseStat(target) * 2;
  }

  damage = Math.max(target.defending ? 0 : 1, damage);
  target.hp = Math.max(0, target.hp - damage);
  target.flash = { color: "#ffffff", timer: 14 };

  addPopup(target, `-${damage}`, "#ff5a4a", 45);

  const critText = isCrit ? " (CRITICAL!)" : "";
  const guardText = target.defending ? " (defended)" : "";
  const category = isFriendlyFire ? "gamble" : attacker.isPlayer ? "player" : "enemy";
  logMessage(
    `${attacker.label} hits ${target.label} for ${damage}${critText}${guardText}.`,
    category
  );

  if (!isFriendlyFire && hasWeapon(attacker, "leech")) {
    const healAmount = Math.min(attacker.maxHp - attacker.hp, Math.floor(damage / 3));
    if (healAmount > 0) {
      attacker.hp += healAmount;
      addPopup(attacker, `+${healAmount}`, "#6fe07a", 45);
    }
  }

  if (target.hp === 0) {
    if (attacker.isPlayer && !target.isPlayer) {
      const hasGoldBonus = hasWeapon(attacker, "greed") || hasWeapon(attacker, "gilded");
      const goldEarned = hasGoldBonus ? Math.round(target.gold * 1.5) : target.gold;
      attacker.gold += goldEarned;
      addPopup(attacker, `+${goldEarned}g`, "#ffe27a", 60);
      logMessage(
        `${target.label} defeated! Finishing hit: ${attacker.label} takes ${goldEarned} gold.`,
        "gold"
      );
    } else {
      logMessage(`${target.label} has fallen!`, "system");
    }
  }

  updateHud();
}

export const ABILITIES = {
  strike: {
    name: "Strike",
    desc: "Heavy blow to one enemy",
    needsTarget: true,
    use(player, target) {
      if (hasWeapon(player, "volatileblade")) {
        const d20 = rollD20();
        if (d20 <= 3) {
          triggerVolatileSelfDestruct(player, d20);
          return;
        }
        const baseRoll = rollDamage(getAttackStat(player));
        if (d20 >= 14) {
          logMessage(`[d20: ${d20}] JACKPOT! Volatile Greatsword strikes for DOUBLE damage!`, "gamble");
          applyHit(player, target, baseRoll * 2);
        } else {
          logMessage(`[d20: ${d20}] Steady swing with the Volatile Greatsword.`, "gamble");
          applyHit(player, target, baseRoll);
        }
        return;
      }

      applyHit(player, target, rollDamage(getAttackStat(player)));
      if (hasWeapon(player, "spear")) {
        const behindTarget = getEnemyBehind(target);
        if (behindTarget) {
          applyHit(player, behindTarget, Math.ceil(getAttackStat(player) / 2));
        }
      }
    },
  },

  sweep: {
    name: "Sweep",
    desc: "Hits up to 3 front-row enemies",
    needsTarget: false,
    use(player) {
      const frontRow = getUnitsInRow(gameState.enemies, "front").slice(0, 3);
      let damage = Math.ceil(getAttackStat(player) * 0.7);

      if (hasWeapon(player, "volatileblade")) {
        const d20 = rollD20();
        if (d20 <= 3) {
          triggerVolatileSelfDestruct(player, d20);
          return;
        }
        if (d20 >= 14) {
          damage *= 2;
          logMessage(`[d20: ${d20}] JACKPOT! Volatile Greatsword sweeps for DOUBLE damage!`, "gamble");
        } else {
          logMessage(`[d20: ${d20}] Regular sweep with the Volatile Greatsword.`, "gamble");
        }
      }

      frontRow.forEach((enemy) => applyHit(player, enemy, damage));
    },
  },

  block: {
    name: "Block",
    desc: "Defend and shield the back row until your next turn",
    needsTarget: false,
    use(player) {
      player.defending = true;
      gameState.backRowGuard = player;
      logMessage(`${player.label} raises a shield over the back row.`, "player");
    },
  },

  spark: {
    name: "Spark",
    desc: "Light magic hit on any enemy, any row",
    needsTarget: true,
    anyRow: true,
    use(player, target) {
      const bonus = hasWeapon(player, "stick") ? 1 : 0;
      applyHit(player, target, Math.ceil(getAttackStat(player) * 0.7) + bonus);
    },
  },

  bolt: {
    name: "Arcane Bolt",
    desc: "Huge hit, any row. Timing cast. 2-turn cooldown",
    needsTarget: true,
    anyRow: true,
    cooldown: 3,
    async use(player, target) {
      const zoneWidth = hasWeapon(player, "oak") ? 0.28 : 0.17;
      const success = await runTimingCast(zoneWidth);
      logMessage(success ? "Perfect cast!" : "The spell sputters...", "player");
      const multiplier = success ? 1.4 : 0.7;
      applyHit(player, target, Math.round(getAttackStat(player) * 1.8 * multiplier));
    },
  },

  fireball: {
    name: "Fireball",
    desc: "Burns every enemy at once",
    needsTarget: false,
    use(player) {
      const foes = getAlive(gameState.enemies);
      const emberBonus = hasWeapon(player, "ember") ? foes.length : 0;
      const baseDamage = Math.ceil(getAttackStat(player) * 0.6) + emberBonus;

      foes.forEach((enemy) => {
        applyHit(player, enemy, baseDamage);
        if (hasWeapon(player, "storm") && enemy.hp > 0) {
          enemy.weak = (enemy.weak || 0) + 1;
        }
      });
    },
  },

  chaosblast: {
    name: "Chaos Blast",
    desc: "Roll d20: AoE foes +4 dmg, normal AoE, or AoE your own team +4 dmg",
    needsTarget: false,
    use(player) {
      const d20 = rollD20();
      const baseDamage = Math.ceil(getAttackStat(player) * 0.65);

      if (d20 >= 14) {
        logMessage(
          `[d20: ${d20}] WILD SURGE! Chaos Blast hits ALL enemies with +4 bonus damage!`,
          "gamble"
        );
        getAlive(gameState.enemies).forEach((enemy) => applyHit(player, enemy, baseDamage + 4));
      } else if (d20 >= 6) {
        logMessage(`[d20: ${d20}] Chaos Blast hits all enemies for regular damage.`, "gamble");
        getAlive(gameState.enemies).forEach((enemy) => applyHit(player, enemy, baseDamage));
      } else {
        logMessage(
          `[d20: ${d20}] BACKFIRE! Chaos Blast detonates on YOUR OWN PARTY with +4 bonus damage!`,
          "gamble"
        );
        getAlive(gameState.players).forEach((ally) => applyHit(player, ally, baseDamage + 4));
      }
    },
  },

  aimed: {
    name: "Aimed Shot",
    desc: "Exact damage every time, any row",
    needsTarget: true,
    anyRow: true,
    use(player, target) {
      if (hasWeapon(player, "ricochetbow")) {
        const d20 = rollD20();
        if (d20 >= 15) {
          logMessage(
            `[d20: ${d20}] BULLSEYE! Ricochet Bow deals DOUBLE damage and snipes 8 bonus gold!`,
            "gamble"
          );
          applyHit(player, target, getAttackStat(player) * 2);
          player.gold += 8;
          addPopup(player, "+8g", "#ffe27a", 55);
          updateHud();
        } else if (d20 >= 7) {
          logMessage(`[d20: ${d20}] Clean shot with the Ricochet Bow.`, "gamble");
          applyHit(player, target, getAttackStat(player));
        } else {
          const otherAllies = getAlive(gameState.players).filter((ally) => ally !== player);
          const victimPool = otherAllies.length > 0 ? otherAllies : [player];
          const victim = victimPool[randomInt(0, victimPool.length - 1)];
          logMessage(
            `[d20: ${d20}] WILD RICOCHET! The arrow bounces off the wall into ${victim.label}!`,
            "gamble"
          );
          applyHit(player, victim, getAttackStat(player));
        }
        return;
      }

      if (hasWeapon(player, "twin")) {
        const arrowDamage = Math.ceil(getAttackStat(player) * 0.6);
        applyHit(player, target, arrowDamage);
        applyHit(player, target, arrowDamage);
      } else {
        applyHit(player, target, getAttackStat(player));
      }
    },
  },

  mark: {
    name: "Hunter's Mark",
    desc: "Light hit; target takes +2 from everyone",
    needsTarget: true,
    anyRow: true,
    use(player, target) {
      target.marked = true;
      applyHit(player, target, Math.ceil(getAttackStat(player) / 2));
    },
  },

  strum: {
    name: "Strum",
    desc: "Light hit with your instrument",
    needsTarget: true,
    use(player, target) {
      applyHit(player, target, rollDamage(getAttackStat(player)));
      if (hasWeapon(player, "pipes") && target.hp > 0) {
        target.weak = (target.weak || 0) + 1;
      }
    },
  },

  rally: {
    name: "Rally Song",
    desc: "Party gets bonus attack on their next hit",
    needsTarget: false,
    use(player) {
      if (hasWeapon(player, "jesterlute")) {
        const d20 = rollD20();
        if (d20 >= 16) {
          getAlive(gameState.players).forEach((ally) => {
            ally.buff = 4;
            addPopup(ally, "+4 ATK", "#6fe07a", 50);
          });
          logMessage(
            `[d20: ${d20}] ENCORE! Jester's Lute buffs your entire team (+4 attack next hit)!`,
            "gamble"
          );
        } else if (d20 >= 11) {
          getAlive(gameState.enemies).forEach((enemy) => {
            enemy.weak = (enemy.weak || 0) + 3;
            addPopup(enemy, "-3 ATK", "#9fd4ff", 50);
          });
          logMessage(
            `[d20: ${d20}] DISSONANCE! Jester's Lute debuffs the enemy team (-3 attack next turn)!`,
            "gamble"
          );
        } else if (d20 >= 6) {
          getAlive(gameState.enemies).forEach((enemy) => {
            enemy.buff = (enemy.buff || 0) + 3;
            addPopup(enemy, "+3 ATK", "#ff6b5a", 50);
          });
          logMessage(
            `[d20: ${d20}] SOUR NOTE! Jester's Lute accidentally buffs the enemy team (+3 attack next turn)!`,
            "gamble"
          );
        } else {
          getAlive(gameState.players).forEach((ally) => {
            ally.weak = (ally.weak || 0) + 3;
            addPopup(ally, "-3 ATK", "#ff6b5a", 50);
          });
          logMessage(
            `[d20: ${d20}] OUT OF TUNE! Jester's Lute debuffs your own team (-3 attack next hit)!`,
            "gamble"
          );
        }
        updateHud();
        return;
      }

      const bonus = hasWeapon(player, "valor") ? 4 : 2;
      const healsParty = hasWeapon(player, "oldlute");

      getAlive(gameState.players).forEach((ally) => {
        ally.buff = bonus;
        if (healsParty) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 2);
        }
      });

      const healNote = healsParty ? " Everyone heals 2 HP." : "";
      logMessage(
        `${player.label} plays a rally song: party +${bonus} attack on next hit!${healNote}`,
        "player"
      );
      updateHud();
    },
  },

  jeer: {
    name: "Jeer",
    desc: "Taunt all enemies; target loses 2 attack",
    needsTarget: true,
    anyRow: true,
    use(player, target) {
      player.taunt = true;
      target.weak = hasWeapon(player, "drum") ? 4 : 2;
      logMessage(
        `${player.label} jeers at ${target.label}! Enemies are now focused on the Bard.`,
        "player"
      );
    },
  },
};
