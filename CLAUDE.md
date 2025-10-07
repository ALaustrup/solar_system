# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

- **Install dependencies**: `npm install`
- **Start development server**: `npm start` (opens browser automatically via Vite)

## Project Architecture

This is a Three.js solar system orrery that visualizes planets orbiting the Sun with scientifically-accurate relative speeds based on Kepler's laws.

### Core Structure

The application follows a simple single-file architecture:

- **index.html**: Entry point with ES module import map for Three.js (v0.148.0) from unpkg CDN
- **src/script.js**: Main application containing scene setup, planet creation, and animation loop
- **textures/**: Planet texture images (currently earth.jpg, mars.jpg)

### Key Architectural Patterns

**Object Hierarchies for Orbital Motion**
The project uses parent-child transform hierarchies for orbital mechanics. Instead of calculating circular paths with trigonometry, it uses invisible pivot objects (`THREE.Object3D`) at the Sun's center. Planets are positioned at orbital radius from the pivot, then the pivot rotates. This makes planets automatically follow circular paths as children inherit parent transformations.

**Orbital Physics Implementation**
The code implements Kepler's Third Law (T² ∝ r³) for realistic orbital speeds:
```javascript
// Earth as reference (60 second orbit at 60 FPS)
const earthAngularVelocity = (2 * Math.PI) / (60 * 60);

// Other planets scale by radius^(-1.5)
const marsAngularVelocity = earthAngularVelocity * Math.pow(marsRadius, -1.5);
```

### Current Implementation State

The codebase is in early development:
- Basic scene with sun mesh created (no texture loaded yet)
- Mars planet code exists but is commented out
- Lighting setup with ambient + point light
- OrbitControls enabled for camera manipulation
- GUI controls (lil-gui) imported but commented out
- Animation loop with separated `animate()` and `render()` functions

### Design Decisions

**Texture Loading**: Texture loader code is present but commented out. When implementing, textures load asynchronously with callbacks to update materials.

**Scale Considerations**: Constants use Earth radius (RADIUS = 1) as base unit. Orbital radii are in AU (Astronomical Units) but scaled down for visibility. Real proportions are unusable in 3D visualization.

**Material Choice**: Uses `MeshStandardMaterial` (not `MeshBasicMaterial`) for physically-based rendering that responds to lighting.

### Vite Configuration

- Root directory: project root
- Auto-opens browser on dev server start
- Serves static assets from textures/ directory
