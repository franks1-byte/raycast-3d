# Raycast 3D Engine

A real-time **3D DDA Raycasting Engine** in vanilla JavaScript with **zero dependencies**.

## Features

- **DDA (Digital Differential Analyzer)** raycaster with perpendicular distance correction (no fisheye)
- **Procedural 64×64 textures** (stone brick, tech panels, hazard stripes, wood) + distance fog & side shading
- **Z-buffered depth-sorted sprites**
- **Wall-sliding collision detection** + pointer-lock mouse look
- **Interactive minimap editor** (click cells to place/cycle/remove walls live)

## Run

```bash
npx serve .          # or: python -m http.server
npm test
```
