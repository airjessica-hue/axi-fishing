# Axi Fishing · 阿汐有渔

**An AI fishing companion that helps anglers decide where to go, what to use, and what to do next — with traceable data, not confident guesses.**

> Status: product prototype / design research. Not a production service.
> This repository contains the product rules, design system, interactive demo, fishing knowledge base, and the sonar-training lab.

---

## Why

Fishing is not one skill. It is a chain:

```
resource  ×  activity window  ×  technique  +  luck
```

Most tools stop at generic advice. Axi is built around three concrete moments:

1. **Before the trip** — is today worth it? Where? What window?
2. **At the water** — what is the bottom, where are the fish, what rig, what retrieve?
3. **After the trip** — why did it work or fail? What is the one variable to change next time?

The product principle is simple: **measured facts, labelled models, explicit uncertainty.** If a number cannot be verified, it is not shown.

---

## What is inside

### 1. Fishing decision layer
- 864 fishing spots with state, target species, seasonality, and source labels
- Resource / window / technique scoring for “is today worth it?”
- Weather, pressure trend, wind, marine conditions, tide, and real driving routes
- “Where to go today” ranking and a per-spot decision card

### 2. Species and technique library
- **37 species** (35 fish + 2 cephalopods), real photos with credits
- **15 fishing techniques** with rod / reel / line / lure / retrieve / depth / target
- **10 bottom-structure types** (reef, rubble, sand, mud, bridge, wreck, weed, nets, drop-off, gravel) with snag risk and rig advice
- Regional terminology and aliases (e.g. “小胖子” means a spinner-tail metal jig in sea fishing, but a crankbait in freshwater)

### 3. Action coach
- **12 core actions**: spot, weather, timing, tackle, bait, float, bottom, layer, cast, retrieve, fight, review
- An 8-step on-water checklist generated from the spot’s structure, target fish, and technique

### 4. Sonar training lab
- Real device screenshots from Garmin, Lowrance, Simrad, Humminbird, Raymarine, and scientific sonar
- 2D / DownScan / SideScan / 3D / live-forward / cross-section views explained separately
- A GLSL shader-based 2D sonar study (bottom echo, fish arches, grain, TVG) — clearly labelled as a study, not official device rendering
- Brand-specific visual studies (palette, contrast, scroll speed, UI layout)
- Quiz mode for reading sonar screens

### 5. Knowledge base and provenance
- Fact schema with source tier, confidence, TTL, status, version
- Source tiers: official/research, professional media, angler field reports, model output
- Validation scripts and a documented update/refresh policy
- Water-temperature data-source inventory (national surface-water stations, marine stations, satellite/reanalysis)

---

## Screens

### Weather decision card
![Weather decision](01_设计/demo_v9/screens_v9/82_wx_cast.png)

### “Where to go today”
![Today ranking](01_设计/demo_v9/screens_v9/79_today.png)

### On-water action checklist
![Action checklist](01_设计/demo_v9/screens_v9/73_plan.png)

### Sonar training lab
![Sonar lab](01_设计/demo_v9/screens_v9/98_fishfinder_real.png)

### Garmin 2D shader study
![Garmin 2D study](01_设计/demo_v9/screens_v9/108_garmin_gl.png)

### Real sonar reference library
![Brand real-screen lessons](01_设计/demo_v9/screens_v9/100_sonar_brands.png)

> Some screenshots referenced above may not be present in the selected release set. The demo pages list their own image dependencies.

---

## Quick start

The demo is a set of static HTML files. No build step.

```bash
cd 01_设计/demo_v9
python3 -m http.server 8123 --bind 127.0.0.1
# open http://127.0.0.1:8123/
```

Entry points:

| Page | What it shows |
|---|---|
| `index.html` | demo index |
| `阿汐有渔_Demo_v9_场景版.html` | main product demo (map / weather / encyclopedia / action) |
| `fishfinder.html` | 2D sonar trainer |
| `sonar_brands.html` | brand real-screen lessons |
| `sonar_brand_sim.html` | brand visual studies |
| `sonar_views.html` | 2D / DownScan / SideScan / 3D / live / cross-section |
| `sonar_scenarios.html` | dynamic scenarios (school, single fish, bottom fish, reef, thermocline, false echoes) |
| `sonar_refs.html` | real-device reference library |
| `garmin_2d.html` | Canvas Garmin 2D study |
| `garmin_2d_gl.html` | GLSL Garmin 2D study |
| `sonar_brand_sim.html?brand=lowrance` | brand-specific skin |

The main demo loads Leaflet and Open-Meteo from the internet; maps and live weather need network access.

---

## Repository map

```
00_产品与规则/     product rules, models, terminology, truth policy
01_设计/           design system, demo pages, selected screenshots, fish assets
02_技术/           data sources and technical notes
03_商业与合规/     trademark / IP / policy notes (not included in this release)
04_品牌/           brand assets
05_知识库/         fact schema, bottom structures, fish activity model, sonar references
tools/             data fetchers, model calculator, audit scripts
AGENTS.md          project rules for AI agents working on this repo
MANIFEST.md        file inventory
```

Key documents:

- [Fishing system master map](00_产品与规则/40_钓鱼体系总纲.md)
- [Knowledge base & RAG](00_产品与规则/25_钓鱼知识库与RAG.md)
- [Truth policy](00_产品与规则/31_真实性守则.md)
- [Fish activity model](00_产品与规则/32_鱼口模型与验证.md)
- [Water temperature sources](00_产品与规则/34_水温数据源.md)
- [Brand & display guide](00_产品与规则/45_鱼探品牌与用法.md)
- [Field terminology learning](00_产品与规则/41_本地钓法与俗称学习方案.md)
- [Branch workflow](00_产品与规则/44_分支与并行工作流.md)

---

## Data and provenance

| Data | Source | Status |
|---|---|---|
| Weather, pressure, wind, air temp | Open-Meteo | live |
| Sea surface temp, waves, sea level | Open-Meteo Marine | live |
| Tide | derived from sea-level model | labelled model |
| Surface water temp / DO | China national surface-water monitoring | API tested; station coordinates missing |
| Driving route | Amap (with key) / OSRM | live; no distance estimate fallback |
| Fish photos | Wikimedia Commons / iNaturalist / platform assets | credits in `fish/INDEX.json` |
| Real sonar images | public videos / Wikimedia / PLOS | credits in `screens_v9/real_fishfinder_README.md` |

Rules:

- No straight-line distance or fixed-speed driving estimates.
- No “guaranteed catch”.
- Missing data is shown as missing; it is not filled with a default.
- Model outputs are labelled as models; they are not presented as measurements.

---

## Model status (important)

| Model | Status | Use |
|---|---|---|
| Fish index (heuristic) | shipped in demo | relative ranking only; max 91 in plausible range; clamped 0–100 |
| Fish activity v0.2 (temperature as limiting factor) | internal experiment | not shipped as a prediction |
| Resource / window / technique scores | heuristic | ranking, not catch probability |
| Sonar shader | visual study | not official device rendering |

The current fish index is a heuristic. It has **not** been back-tested against catch data, so it is not a probability.

---

## Branches

The repository was organised as independent workstreams:

- `feat/sonar-trainer` — sonar training and rendering
- `feat/lure-library` — lure names and aliases
- `feat/region-methods` — regional fishing methods
- `feat/water-temp` — water temperature and refresh
- `feat/action-coach` — 12 actions and review
- `feat/species-dex` — species and images
- `feat/knowledge-rag` — knowledge base and RAG

See [44_分支与并行工作流](00_产品与规则/44_分支与并行工作流.md).

---

## Roadmap

1. Real device screen library (LiveScope, ActiveTarget, DownScan, MEGA SI)
2. Real `.sl2/.sl3` sonar log replay
3. Station-coordinate table + nearest-station water temperature
4. Back-test the fish index against independent catch data
5. Field-verified spot profiles (bottom, snag, access)
6. A sonar exam bank built from real screenshots

---

## Safety and legal

- Fishing regulations vary by province, season, and water body. Always check the local fishery authority.
- No navigation or recommendation is provided for closed or prohibited areas.
- Sonar images are for training; they do not identify species.
- The demo is not a substitute for local knowledge or safety equipment.

---

## License and credits

Code and original content © 2026 Axi Fishing. All rights reserved unless a separate license is added.

Third-party images, videos, and data retain their original licenses. Credits and source links are kept next to the assets and in:

- `05_知识库/sonar/brands.json`
- `05_知识库/sonar/annotations.json`
- `01_设计/demo_v9/screens_v9/real_fishfinder_README.md`
- `01_设计/资产/fish/INDEX.json`

For commercial use of any third-party asset, obtain the appropriate permission from the original creator.
