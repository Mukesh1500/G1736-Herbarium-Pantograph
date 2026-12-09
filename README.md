# G1736: Herbarium Pantograph

**Pressed-Flora Enlargement, Crystal Balance & Spore-Control Strategy**

An object-oriented HTML5 Canvas botanical strategy and resource-management game set inside the Royal Botanical Conservatory. As Caretaker of the Grand Glass Conservatory, you operate Victorian brass pantographs to enlarge delicate pressed-flora specimens onto plaster walls, stabilize resonant crystals on tilting mahogany beams, manage floral ink and solar energy, and withstand seasonal spore storms across a 10-level campaign.

---

## Features

- **4-Bar Linkage Pantograph Kinematics**: Real-time brass pantograph simulation with adjustable scale ratio (`W`/`S`), rotation angle (`A`/`D`), and precision stylus tracing (`Arrow Keys` or mouse drag).
- **10 Botanical Species**: Rose, Lily, Sunflower, Orchid, Tulip, Fern, Lotus, Hibiscus, Wildflower, and Botanical Vine — rendered with procedural bloom stages on conservatory plaster walls.
- **Crystal Balance Beam Physics**: Tilting mahogany balance beams carrying fragile resonant crystals that react to pantograph motion, requiring active stabilization (`E` / drag / tilt controls).
- **Resource & Spore Management**: Track Pantograph Energy, Floral Ink, Crystal Stability, and Spore Resistance while collecting floating pickups and weathering contamination waves.
- **10-Level Conservatory Campaign**: Progressively challenging wings from *The First Bloom* to *The Ultimate Herbarium*, with star ratings (up to 30 ★), high scores, and `localStorage` save persistence.
- **Interactive Caretaker's Handbook**: Built-in 8-chapter tutorial with a live interactive demo canvas.
- **Synthesized Web Audio Engine**: Procedural conservatory harp/pad ambience and botanical/mechanical sound effects with independent Master, SFX, and Ambience volume controls.

---

## Controls

| Input | Action |
| :--- | :--- |
| **Arrow Keys** / **Mouse Drag** | Move pantograph stylus over reference nodes |
| **Space** | Trace / stamp the current reference point |
| **W** / **S** | Increase / decrease pantograph scale ratio |
| **A** / **D** | Rotate pantograph angle (`-2°` / `+2°`) |
| **Q** | Cycle to next reference point |
| **E** | Pulse / stabilize balance beam |
| **Tab** | Switch active pantograph station (multi-station levels) |
| **P** | Pause / resume game |
| **R** | Restart current level |
| **Esc** | Return to previous menu / main menu |

---

## Campaign Levels

| Level | Wing Title | Difficulty | Botanical Species |
| :---: | :--- | :--- | :--- |
| **01** | The First Bloom | Easy | Rose |
| **02** | The Art of Scale | Easy | Lily |
| **03** | The Fragile Crystal | Easy | Sunflower |
| **04** | Spore Garden | Easy - Medium | Orchid |
| **05** | Double Bloom | Medium | Tulip & Hibiscus |
| **06** | The Complex Pantograph | Medium | Fern |
| **07** | The Grand Conservatory | Medium - Hard | Lotus, Wildflower & Rose |
| **08** | Dual Pantograph Network | Hard | Hibiscus & Orchid |
| **09** | The Spore Storm | Very Hard | Botanical Vine & Sunflower |
| **10** | The Ultimate Herbarium | Expert | Botanical Vine, Orchid & Lotus |

---

## Project Structure

```text
G1736-Herbarium-Pantograph/
├── index.html              # Game viewport, HUD panels, menus, tutorial, and modals
├── style.css               # Botanical glassmorphic UI theme and responsive layout
├── script.js               # Object-oriented game engine (14 classes, 2777 lines)
├── README.md               # Project documentation
└── assets/
    ├── backgrounds/        # Conservatory arch SVG backdrop
    ├── flowers/            # Pressed-flora SVG assets (lily, lotus, orchid, rose, sunflower)
    ├── images/             # Conservatory emblem logo SVG
    ├── sounds/             # WAV audio assets (bloom, click, collect, crystal_warn, game_over, trace)
    └── sprites/            # Crystal and pantograph joint SVG sprites
```

---

## Architecture (`script.js`)

The game engine is organized into 14 cohesive classes:

1. `AudioManager` — Web Audio API synthesizer for conservatory ambience and SFX
2. `BotanicalEnvironment` — Sunlit glasshouse backdrop, arches, and atmospheric particles
3. `Blueprint` — Pressed-flora specimen geometry and target node definitions
4. `PantographArm` — Individual brass linkage arm geometry and rendering
5. `Pantograph` — 4-bar linkage kinematics, scale/angle transforms, and stylus tracking
6. `BlueprintTracer` — Reference node matching and tracing accuracy evaluation
7. `DrawingWall` — Plaster wall canvas rendering with progressive floral bloom effects
8. `CrystalPayload` — Fragile crystal state, glow, and slip physics
9. `BalanceBeam` — Tilting mahogany beam dynamics and stabilization controls
10. `ResourceManager` — Energy, Floral Ink, Crystal Stability, Spore Resistance, and pickups
11. `SporeSystem` — Seasonal spore storm waves and contamination pressure
12. `LevelManager` — 10-level campaign definitions and `localStorage` progression
13. `HUDManager` — Live telemetry updates for meters, timers, and status badges
14. `GameManager` — Main `requestAnimationFrame` loop, input handling, screens, and tutorial demo

---

## Running Locally

No build step or external dependencies are required. Serve the project with any static HTTP server or open `index.html` directly in a modern browser:

```bash
# Example using Python
python -m http.server 8000
```

Then navigate to `http://localhost:8000`.
