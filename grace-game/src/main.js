import { loadAllSprites } from "./engine/assetLoader.js";
import { GameRenderer } from "./engine/renderer.js";
import { setRenderCallback } from "./game/flow.js";
import { bindUIEvents, renderPanel } from "./ui/controller.js";

async function init() {
  const canvas = document.getElementById("game-canvas");

  setRenderCallback(renderPanel);
  bindUIEvents();
  renderPanel();

  try {
    const sprites = await loadAllSprites();
    const renderer = new GameRenderer(canvas, sprites);
    renderer.start();
  } catch (err) {
    console.error("Failed to initialize game assets:", err);
  }
}

init();
