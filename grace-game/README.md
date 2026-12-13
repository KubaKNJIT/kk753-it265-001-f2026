# Grace — Turn-Based Dungeon Crawler

A local 2–4 player turn-based dungeon crawler built with HTML5 Canvas and ES Modules.

## Running Locally

Because this project uses ES Modules (`<script type="module">`) and loads PNG sprites from `assets/sprites/`, run it via a local HTTP server instead of opening `index.html` directly:

```bash
# Option 1: Python
python3 -m http.server 8000

# Option 2: Node / npx
npx serve .
```

Then visit `http://localhost:8000` in your browser.
