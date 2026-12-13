let activeCancel = null;

export function cancelActiveQTE() {
  if (activeCancel) {
    activeCancel();
  }
}

export function runTimingCast(zoneWidth) {
  return new Promise((resolve) => {
    const overlay = document.getElementById("qte-overlay");
    const zoneStart = 0.2 + Math.random() * 0.55;
    const startTime = performance.now();

    overlay.hidden = false;
    overlay.innerHTML = `
      <p>Arcane Bolt: click when the rune is in the gold zone!</p>
      <div class="qte-bar">
        <div class="qte-zone" style="left:${zoneStart * 100}%; width:${zoneWidth * 100}%"></div>
        <div class="qte-marker"></div>
      </div>
    `;

    const marker = overlay.querySelector(".qte-marker");
    let finished = false;
    let position = 0;

    const finish = (success) => {
      if (finished) return;
      finished = true;
      overlay.hidden = true;
      overlay.onclick = null;
      activeCancel = null;
      resolve(success);
    };

    activeCancel = () => finish(false);

    const update = (now) => {
      if (finished) return;
      const cycle = ((now - startTime) / 850) % 2;
      position = cycle < 1 ? cycle : 2 - cycle;
      marker.style.left = `${position * 100}%`;

      if (now - startTime > 4500) {
        finish(false);
      } else {
        requestAnimationFrame(update);
      }
    };

    overlay.onclick = () => {
      const hitZone = position >= zoneStart && position <= zoneStart + zoneWidth;
      finish(hitZone);
    };

    requestAnimationFrame(update);
  });
}
