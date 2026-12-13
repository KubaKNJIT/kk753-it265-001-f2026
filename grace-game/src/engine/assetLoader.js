const SPRITE_KEYS = [
  "sword",
  "mage",
  "ranger",
  "bard",
  "slime",
  "sgob",
  "pgob",
  "troll",
  "golem",
  "dwarf",
];

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load sprite: ${src}`));
    img.src = src;
  });
}

export async function loadAllSprites() {
  const sprites = {};
  await Promise.all(
    SPRITE_KEYS.map(async (key) => {
      sprites[key] = await loadImage(`assets/sprites/${key}.png`);
    })
  );
  return sprites;
}
