export const gameState = {
  phase: "title",
  playerCount: 2,
  setupSlots: [],
  players: [],
  enemies: [],
  round: 0,
  turnIndex: 0,
  battleMenu: 0,
  selectedAbility: null,
  isBusy: false,
  highlightedEnemy: null,
  runId: 0,
  currentLoot: null,
  backRowGuard: null,
  golemTurnCount: 0,
  didWin: false,
  legendaryBuyerId: null,
  legendaryCost: 0,
  legendaryDeclined: false,
  combatLog: [],
  popups: [],
  speechBubbles: [],
};

export function getCurrentPlayer() {
  return gameState.players[gameState.turnIndex] || null;
}

export function getAlive(units) {
  return units.filter((unit) => unit.hp > 0);
}

export function getUnitsInRow(units, row) {
  const living = getAlive(units);
  const matching = living.filter((unit) => unit.row === row);
  return matching.length > 0 ? matching : living;
}

export function addPopup(target, text, color, duration = 45) {
  gameState.popups.push({ target, text, color, timer: duration });
}

export function addSpeechBubble(speaker, text, duration = 110) {
  gameState.speechBubbles.push({ speaker, text, timer: duration });
}

export function resetRunState() {
  gameState.runId += 1;
  gameState.phase = "title";
  gameState.players = [];
  gameState.enemies = [];
  gameState.round = 0;
  gameState.turnIndex = 0;
  gameState.battleMenu = 0;
  gameState.selectedAbility = null;
  gameState.isBusy = false;
  gameState.highlightedEnemy = null;
  gameState.backRowGuard = null;
  gameState.currentLoot = null;
  gameState.didWin = false;
  gameState.legendaryBuyerId = null;
  gameState.legendaryCost = 0;
  gameState.legendaryDeclined = false;
  gameState.combatLog = [];
  gameState.popups = [];
  gameState.speechBubbles = [];
}
