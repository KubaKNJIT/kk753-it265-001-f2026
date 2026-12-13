import { logMessage } from "../ui/hud.js";
import { applyHit, getAttackStat, randomInt, rollDamage } from "./combat.js";
import { gameState, getAlive, getUnitsInRow } from "./state.js";

function filterByBackRowGuard(targets) {
  if (gameState.backRowGuard && gameState.backRowGuard.hp > 0) {
    return targets.filter((player) => player.row !== "back");
  }
  return targets;
}

function getEligiblePartyTargets(enemy) {
  const livingParty = getAlive(gameState.players);
  const taunter = livingParty.find((player) => player.taunt);
  if (taunter) return [taunter];

  const pool = enemy.row === "front" ? getUnitsInRow(gameState.players, "front") : livingParty;
  return filterByBackRowGuard(pool);
}

function pickRandom(list) {
  return list[randomInt(0, list.length - 1)];
}

export function executeEnemyAction(enemy) {
  const damageRoll = rollDamage(getAttackStat(enemy));

  switch (enemy.pattern) {
    case "bite":
    case "smash": {
      const pool = getEligiblePartyTargets(enemy);
      if (pool.length === 0) {
        logMessage(`${enemy.label}'s attack is blocked by the guard!`, "system");
        return;
      }
      applyHit(enemy, pickRandom(pool), damageRoll);
      return;
    }

    case "slash": {
      const pool = filterByBackRowGuard(getUnitsInRow(gameState.players, "front")).slice(0, 3);
      if (pool.length === 0) {
        logMessage(`${enemy.label}'s slash is blocked!`, "system");
        return;
      }
      logMessage(`${enemy.label} slashes across the row!`, "enemy");
      pool.forEach((hero) => applyHit(enemy, hero, damageRoll));
      return;
    }

    case "pierce": {
      const pool = getEligiblePartyTargets(enemy);
      if (pool.length === 0) {
        logMessage(`${enemy.label}'s spear is blocked!`, "system");
        return;
      }
      const primaryTarget = pickRandom(pool);
      applyHit(enemy, primaryTarget, damageRoll);

      const backRowCandidates = filterByBackRowGuard(
        getAlive(gameState.players).filter(
          (hero) => hero.row === "back" && hero !== primaryTarget
        )
      );
      if (primaryTarget.row === "front" && backRowCandidates.length > 0) {
        applyHit(enemy, backRowCandidates[0], Math.ceil(damageRoll / 2));
      }
      return;
    }

    case "golem": {
      gameState.golemTurnCount += 1;
      if (gameState.golemTurnCount % 2 === 1) {
        logMessage("The Stone Golem SLAMS the front row!", "enemy");
        const targets = filterByBackRowGuard(getUnitsInRow(gameState.players, "front"));
        targets.forEach((hero) => applyHit(enemy, hero, damageRoll));
      } else {
        logMessage("The Stone Golem stomps: the ground QUAKES!", "enemy");
        const targets = filterByBackRowGuard(getAlive(gameState.players));
        const quakeDamage = Math.ceil(damageRoll * 0.6);
        targets.forEach((hero) => applyHit(enemy, hero, quakeDamage));
      }
      return;
    }
  }
}
