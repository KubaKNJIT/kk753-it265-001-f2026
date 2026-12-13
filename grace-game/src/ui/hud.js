import { CLASSES } from "../data/classes.js";
import { gameState } from "../game/state.js";

export function logMessage(text, category = "") {
  gameState.combatLog.push({ text, category });

  const logList = document.getElementById("combat-log");
  if (!logList) return;

  const item = document.createElement("li");
  item.textContent = text;
  item.className = category;
  logList.append(item);
  logList.scrollTop = logList.scrollHeight;
}

export function updateHud() {
  const endBtn = document.getElementById("end-run-btn");
  const locationLabel = document.getElementById("location-label");
  const goldChips = document.getElementById("gold-chips");

  const isInRun = gameState.phase !== "title" && gameState.phase !== "setup";
  endBtn.hidden = !isInRun;
  if (!isInRun) {
    endBtn.classList.remove("warn");
    endBtn.textContent = "End run";
  }

  if (gameState.round > 0) {
    let suffix = "";
    if (gameState.round === 4) suffix = " · Shop";
    if (gameState.round === 7) suffix = " · Boss";
    locationLabel.textContent = `Surface · Round ${gameState.round} of 7${suffix}`;
  } else {
    locationLabel.textContent = "Grace";
  }

  goldChips.innerHTML = gameState.players
    .map((player) => {
      const color = CLASSES[player.classKey].color;
      return `<span class="chip" style="border-color:${color}">P${player.id + 1} ${player.gold}g</span>`;
    })
    .join("");
}
