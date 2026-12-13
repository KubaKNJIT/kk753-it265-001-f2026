import { CLASSES } from "../data/classes.js";
import { gameState, getAlive, getCurrentPlayer } from "../game/state.js";

const COLUMNS = {
  left: { back: 78, front: 172 },
  right: { front: 308, back: 402 },
};

const TILE_WIDTH = 80;
const TILE_HEIGHT = 62;

function getTileY(index) {
  return 98 + index * 66;
}

export class GameRenderer {
  constructor(canvas, sprites) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sprites = sprites;

    // Offscreen canvas used for clean solid-color hit flashes on PNG sprites
    this.tintCanvas = document.createElement("canvas");
    this.tintCtx = this.tintCanvas.getContext("2d");
  }

  start() {
    const frame = () => {
      this.renderFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  drawSpriteImage(spriteKey, x, y, scale, flipHorizontal, flashColor = null) {
    const img = this.sprites[spriteKey];
    if (!img) return;

    const width = img.width * scale;
    const height = img.height * scale;

    let source = img;
    if (flashColor) {
      this.tintCanvas.width = img.width;
      this.tintCanvas.height = img.height;
      this.tintCtx.clearRect(0, 0, img.width, img.height);
      this.tintCtx.globalCompositeOperation = "source-over";
      this.tintCtx.drawImage(img, 0, 0);
      this.tintCtx.globalCompositeOperation = "source-atop";
      this.tintCtx.fillStyle = flashColor;
      this.tintCtx.fillRect(0, 0, img.width, img.height);
      source = this.tintCanvas;
    }

    this.ctx.save();
    this.ctx.imageSmoothingEnabled = false;

    if (flipHorizontal) {
      this.ctx.translate(x + width, y);
      this.ctx.scale(-1, 1);
      this.ctx.drawImage(source, 0, 0, width, height);
    } else {
      this.ctx.drawImage(source, x, y, width, height);
    }

    this.ctx.restore();
  }

  layoutUnits(units, side) {
    for (const row of ["front", "back"]) {
      const inRow = units.filter(
        (unit) => unit.row === row && (unit.hp > 0 || unit.isPlayer)
      );
      const startIndex = Math.floor((4 - inRow.length) / 2);
      const centerX = COLUMNS[side][row];

      inRow.forEach((unit, idx) => {
        const spriteKey = unit.isPlayer ? unit.classKey : unit.sprite;
        const img = this.sprites[spriteKey];
        const scale = unit.boss ? 5 : 3;
        const width = img ? img.width * scale : 36;
        const height = img ? img.height * scale : 42;

        const tile = unit.boss
          ? { x: centerX - TILE_WIDTH / 2, y: getTileY(1), w: TILE_WIDTH, h: TILE_HEIGHT * 2 + 4 }
          : { x: centerX - TILE_WIDTH / 2, y: getTileY(startIndex + idx), w: TILE_WIDTH, h: TILE_HEIGHT };

        const feetY = tile.y + tile.h - 4;

        unit.render = {
          spriteKey,
          scale,
          x: Math.round(centerX - width / 2),
          y: Math.round(feetY - height),
          width,
          height,
          tile,
          feetY,
        };
      });
    }
  }

  drawTiles() {
    const { ctx } = this;
    ctx.font = "10px 'Pixelify Sans', monospace";
    ctx.textAlign = "center";

    for (const side of ["left", "right"]) {
      for (const row of ["front", "back"]) {
        const centerX = COLUMNS[side][row];
        const isParty = side === "left";
        const isFront = row === "front";

        ctx.fillStyle = isParty ? "#cfe3ff" : "#ffc2b8";
        ctx.fillText(`${isParty ? "PARTY" : "ENEMY"} ${row.toUpperCase()}`, centerX, 92);

        for (let i = 0; i < 4; i++) {
          const x = centerX - TILE_WIDTH / 2;
          const y = getTileY(i);

          ctx.fillStyle = "#000000";
          ctx.fillRect(x - 2, y - 2, TILE_WIDTH + 4, TILE_HEIGHT + 4);

          ctx.fillStyle = isFront ? "#7a6a4a" : "#665a3e";
          ctx.fillRect(x, y, TILE_WIDTH, TILE_HEIGHT);

          ctx.fillStyle = isFront ? "#8c7b57" : "#75684a";
          ctx.fillRect(x, y, TILE_WIDTH, 4);

          ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
          ctx.fillRect(x, y + TILE_HEIGHT - 4, TILE_WIDTH, 4);

          ctx.strokeStyle = isParty ? "#7fa8d6" : "#c96a5c";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, TILE_WIDTH - 2, TILE_HEIGHT - 2);
        }
      }
    }

    ctx.textAlign = "left";
  }

  drawBackground(isCalm) {
    const { ctx } = this;

    ctx.fillStyle = isCalm ? "#3d3a24" : "#2e2618";
    ctx.fillRect(0, 0, 480, 84);

    for (let y = 0; y < 84; y += 20) {
      const offset = ((y / 20) % 2) * 22 - 22;
      for (let x = offset; x < 480; x += 44) {
        const isMossy = (x * 7 + y) % 3 === 0;
        if (isMossy) {
          ctx.fillStyle = isCalm ? "#3f5a2c" : "#2f3f22";
        } else {
          ctx.fillStyle = isCalm ? "#47432a" : "#372e1e";
        }
        ctx.fillRect(x, y, 42, 18);
      }
    }

    ctx.fillStyle = isCalm ? "#4f4129" : "#40331f";
    ctx.fillRect(0, 82, 480, 278);

    ctx.fillStyle = "#4f7a2e";
    for (let x = 6; x < 480; x += 37) {
      ctx.fillRect(x, 80, 14, 5);
    }

    const flicker = Date.now() % 360 < 180;

    if (!isCalm) {
      const torches = [[30, 30], [444, 30]];
      torches.forEach(([tx, ty]) => {
        ctx.fillStyle = "#5b3b1e";
        ctx.fillRect(tx, ty, 6, 22);
        ctx.fillStyle = flicker ? "#ffb02e" : "#ff6a2e";
        ctx.fillRect(tx - 3, ty - 12, 12, 12);
      });
    }

    this.drawTiles();

    if (isCalm) {
      ctx.fillStyle = "#5b3b1e";
      ctx.fillRect(220, 236, 40, 8);
      ctx.fillStyle = flicker ? "#ffb02e" : "#ff7a2e";
      ctx.fillRect(228, 214, 24, 22);
      ctx.fillStyle = "#ffe27a";
      ctx.fillRect(234, 222, 12, 14);
    } else {
      const alpha = 0.12 + Math.sin(Date.now() / 500) * 0.04;
      const gradient = ctx.createRadialGradient(240, 180, 100, 240, 180, 330);
      gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
      gradient.addColorStop(1, `rgba(140, 20, 10, ${alpha * 3})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 480, 360);
    }
  }

  drawTileHighlight(unit, color) {
    if (!unit?.render?.tile) return;
    const { x, y, w, h } = unit.render.tile;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  drawOverheadBar(unit, labelColor) {
    const { ctx } = this;
    const { x, y, width } = unit.render;
    const barX = x + width / 2 - 24;
    const barY = y - 8;

    ctx.fillStyle = "#000000";
    ctx.fillRect(barX - 1, barY - 1, 50, 7);
    ctx.fillStyle = "#3a1010";
    ctx.fillRect(barX, barY, 48, 5);

    const ratio = unit.hp / unit.maxHp;
    ctx.fillStyle = ratio > 0.5 ? "#6fe07a" : ratio > 0.25 ? "#ffd23f" : "#ff5a4a";
    ctx.fillRect(barX, barY, 48 * ratio, 5);

    ctx.font = "9px 'Pixelify Sans', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = labelColor;
    ctx.fillText(unit.isPlayer ? `P${unit.id + 1}` : unit.label, x + width / 2, barY - 2);
    ctx.textAlign = "left";
  }

  drawUnit(unit) {
    const { ctx } = this;
    const { spriteKey, scale, x, y, width, height, feetY } = unit.render;

    let flashColor = null;
    if (unit.flash && unit.flash.timer > 0) {
      unit.flash.timer -= 1;
      if (unit.flash.timer % 4 < 2) {
        flashColor = unit.flash.color;
      }
    }

    ctx.globalAlpha = unit.hp > 0 ? 1 : 0.35;
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fillRect(x + 4, feetY - 3, width - 8, 5);

    this.drawSpriteImage(spriteKey, x, y, scale, !unit.isPlayer, flashColor);
    ctx.globalAlpha = 1;

    if (unit.defending) {
      ctx.strokeStyle = "#9fd4ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 4, y - 2, width + 8, height + 4);
    }
  }

  drawUnitGroup(units) {
    const sorted = [...units]
      .filter((u) => u.render)
      .sort((a, b) => a.render.feetY - b.render.feetY);

    sorted.forEach((unit) => this.drawUnit(unit));
    sorted.forEach((unit) => {
      if (unit.hp > 0) {
        const color = unit.isPlayer ? CLASSES[unit.classKey].color : "#ffffff";
        this.drawOverheadBar(unit, color);
      }
    });
  }

  drawPointerTriangle(cx, y) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(cx - 6, y);
    ctx.lineTo(cx + 6, y);
    ctx.lineTo(cx, y + 8);
    ctx.fill();
  }

  drawShopkeeper() {
    const { ctx } = this;
    const feetY = getTileY(1) + TILE_HEIGHT - 2;
    const shopX = COLUMNS.right.front;

    this.drawSpriteImage("dwarf", shopX - 35, feetY - 72, 5, true);

    ctx.fillStyle = "#000000";
    ctx.fillRect(shopX - 52, feetY - 14, 104, 30);
    ctx.fillStyle = "#6b4423";
    ctx.fillRect(shopX - 50, feetY - 12, 100, 26);

    ctx.fillStyle = "#f2b84b";
    ctx.font = "12px 'Pixelify Sans', monospace";
    ctx.textAlign = "center";
    ctx.fillText("BROKK'S", shopX, feetY + 5);
    ctx.textAlign = "left";
  }

  drawPopupsAndBubbles() {
    const { ctx } = this;

    ctx.font = "bold 16px 'Pixelify Sans', monospace";
    gameState.popups = gameState.popups.filter((p) => {
      p.timer -= 1;
      return p.timer > 0 && p.target.render;
    });

    gameState.popups.forEach((popup) => {
      const { x, y, width } = popup.target.render;
      const drawX = x + width / 2 - 12;
      const drawY = y - 20 + popup.timer / 3;
      ctx.fillStyle = "#000000";
      ctx.fillText(popup.text, drawX + 1, drawY + 1);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, drawX, drawY);
    });

    ctx.font = "11px 'Pixelify Sans', monospace";
    gameState.speechBubbles = gameState.speechBubbles.filter((b) => {
      b.timer -= 1;
      return b.timer > 0 && b.speaker.render;
    });

    gameState.speechBubbles.forEach((bubble) => {
      const { x, y, width } = bubble.speaker.render;
      const boxWidth = ctx.measureText(bubble.text).width + 12;
      const boxX = Math.min(470 - boxWidth, x + width);
      const boxY = y - 30;

      ctx.fillStyle = "#000000";
      ctx.fillRect(boxX - 2, boxY - 2, boxWidth + 4, 22);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(boxX, boxY, boxWidth, 18);
      ctx.fillStyle = "#111111";
      ctx.fillText(bubble.text, boxX + 6, boxY + 13);
    });
  }

  renderFrame() {
    const { ctx } = this;
    const { phase } = gameState;
    const isCalm = phase !== "battle";

    this.drawBackground(isCalm);

    if (phase === "title") {
      ctx.fillStyle = "#f2b84b";
      ctx.font = "bold 40px 'Pixelify Sans', monospace";
      ctx.textAlign = "center";
      ctx.fillText("GRACE", 240, 44);
      ctx.font = "14px 'Pixelify Sans', monospace";
      ctx.fillStyle = "#f5ecd9";
      ctx.fillText("a co-op, every-hero-for-themselves crawl", 240, 68);
      ctx.textAlign = "left";
    }

    const party =
      phase === "setup"
        ? gameState.setupSlots
            .slice(0, gameState.playerCount)
            .map((slot, index) => ({ ...slot, id: index }))
            .filter((slot) => slot.classKey)
            .map((slot) => ({
              isPlayer: true,
              id: slot.id,
              classKey: slot.classKey,
              row: slot.row,
              hp: 1,
              maxHp: 1,
            }))
        : gameState.players;

    this.layoutUnits(party, "left");

    const showEnemies = phase === "battle" || (phase === "end" && !gameState.didWin);
    let foes = [];
    if (showEnemies) {
      this.layoutUnits(gameState.enemies, "right");
      foes = getAlive(gameState.enemies);
    }

    const activePlayer = getCurrentPlayer();
    if (phase === "battle" && !gameState.isBusy && activePlayer) {
      this.drawTileHighlight(activePlayer, "rgba(255, 210, 63, 0.33)");
    }
    if (gameState.highlightedEnemy && gameState.highlightedEnemy.hp > 0) {
      this.drawTileHighlight(gameState.highlightedEnemy, "rgba(255, 210, 63, 0.4)");
    }

    this.drawUnitGroup(party);
    this.drawUnitGroup(foes);

    if (phase === "shop") {
      this.drawShopkeeper();
    }

    if (phase === "battle" && !gameState.isBusy && activePlayer?.render) {
      ctx.fillStyle = "#ffd23f";
      this.drawPointerTriangle(
        activePlayer.render.x + activePlayer.render.width / 2,
        activePlayer.render.y - 26
      );
    }

    if (gameState.highlightedEnemy && gameState.highlightedEnemy.hp > 0 && gameState.highlightedEnemy.render) {
      const targetRender = gameState.highlightedEnemy.render;
      ctx.fillStyle = "#ffd23f";
      this.drawPointerTriangle(targetRender.x + targetRender.width / 2, targetRender.y - 26);
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 2;
      ctx.strokeRect(
        targetRender.x - 4,
        targetRender.y - 2,
        targetRender.width + 8,
        targetRender.height + 4
      );
    }

    this.drawPopupsAndBubbles();
  }
}
