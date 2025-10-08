import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import Stats from 'three/addons/libs/stats.module.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Lensflare, LensflareElement } from 'three/addons/objects/Lensflare.js';
import * as planets from './data/planets.json';

// Performance monitoring
const stats = new Stats();
stats.showPanel(0); // 0: fps, 1: ms, 2: mb, 3+: custom
document.body.appendChild(stats.dom);

// Create the scene
const scene = new THREE.Scene();
// const container = document.getElementById('solarContainer');
scene.background = null;

// Create the renderer with performance optimizations
const renderer = new THREE.WebGLRenderer({ 
    antialias: true,
    powerPreference: "high-performance",
    precision: "mediump" // Use medium precision for better performance
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Cap pixel ratio for performance
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

// Create the camera and add to GUI
const camera = createCamera();
const gui = new GUI();

// Settings objects for GUI
const atmosphereSettings = {
    thickness: 1.15,
    planetTint: 0x88ccff,
    sunTint: 0xffff88,
    planetIntensity: 0.4,
    sunIntensity: 0.8,
    planetSharpness: 6.5,
    sunSharpness: 2.0
};

const scalingFactor = { value: 1.5 };

// Visual effects settings
const visualEffects = {
    showComet: true,
    showAsteroidBelt: true,
    showLensFlare: true,
    nebulaOpacity: 0.3
};

// Comet state
let cometGroup = null;
let cometParticles = [];

// Asteroid belt
let asteroidBelt = null;

// Nebula
let nebula = null;

// // GUI controls for renderer
// const rendererFolder = gui.addFolder('Renderer');
// rendererFolder.add(renderer, 'toneMappingExposure', 0, 2).name('exposure');
// rendererFolder.add(renderer, 'shadowMapEnabled').name('shadows');
// rendererFolder.open();

// Post-processing setup with performance optimizations
const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.2, 0.4, 0.7);
const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);

// Performance settings
const performanceSettings = {
    enableBloom: true,
    enableShadows: true,
    enableFrustumCulling: true,
    maxParticleCount: 5000,
    lodDistance: 50
};

// OrbitControls adds intuitive mouse / touch orbiting around the origin
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; // Inertia-like easing for nicer feel.
controls.dampingFactor = 0.08;
controls.minDistance = 0.5; // Allow close zoom for atmosphere fine-tuning
controls.maxDistance = 30000;
controls.target.set(0, 0, 0);

// Give students a fast way to restore the default view.
renderer.domElement.addEventListener('dblclick', () => {
    lockedPlanet = null; // Unlock camera
    controls.reset();
    console.log('Camera unlocked');
});

// Keyboard and mouse controls
const keys = { w: false, a: false, s: false, d: false, q: false, e: false };
let isRightMouseDown = false;
let previousMousePosition = { x: 0, y: 0 };

// Keyboard event listeners for WASD
window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key in keys) {
        keys[key] = true;
    }
});

window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key in keys) {
        keys[key] = false;
    }
});

// Mouse event listeners for right-click panning
renderer.domElement.addEventListener('mousedown', (event) => {
    if (event.button === 2) { // Right mouse button
        isRightMouseDown = true;
        previousMousePosition = { x: event.clientX, y: event.clientY };
        event.preventDefault();
    }
});

renderer.domElement.addEventListener('mouseup', (event) => {
    if (event.button === 2) { // Right mouse button
        isRightMouseDown = false;
    }
});

renderer.domElement.addEventListener('mousemove', (event) => {
    if (isRightMouseDown) {
        const deltaX = event.clientX - previousMousePosition.x;
        const deltaY = event.clientY - previousMousePosition.y;

        // Pan the camera up/down and left/right
        const panSpeed = 0.05;

        // Get the camera's right and up vectors
        const right = new THREE.Vector3();
        const up = new THREE.Vector3(0, 1, 0);

        camera.getWorldDirection(right);
        right.cross(up).normalize();

        // Pan left/right
        camera.position.addScaledVector(right, -deltaX * panSpeed);
        controls.target.addScaledVector(right, -deltaX * panSpeed);

        // Pan up/down
        camera.position.y += deltaY * panSpeed;
        controls.target.y += deltaY * panSpeed;

        previousMousePosition = { x: event.clientX, y: event.clientY };
        event.preventDefault();
    }
});

// Prevent context menu on right-click
renderer.domElement.addEventListener('contextmenu', (event) => {
    event.preventDefault();
});

// Function to update camera position based on WASD keys
function updateCameraMovement() {
    const moveSpeed = 0.5;
    const rotateSpeed = 0.02;

    // Get camera's forward and right vectors
    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();

    camera.getWorldDirection(forward);
    forward.y = 0; // Keep movement on the horizontal plane
    forward.normalize();

    right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    // Move camera based on keys
    if (keys.w) {
        camera.position.addScaledVector(forward, moveSpeed);
        controls.target.addScaledVector(forward, moveSpeed);
    }
    if (keys.s) {
        camera.position.addScaledVector(forward, -moveSpeed);
        controls.target.addScaledVector(forward, -moveSpeed);
    }
    if (keys.a) {
        camera.position.addScaledVector(right, -moveSpeed);
        controls.target.addScaledVector(right, -moveSpeed);
    }
    if (keys.d) {
        camera.position.addScaledVector(right, moveSpeed);
        controls.target.addScaledVector(right, moveSpeed);
    }

    // Q/E for rotating around locked planet or general rotation
    if (keys.q || keys.e) {
        if (lockedPlanet && lockedPlanet.mesh) {
            // Rotate around the locked planet
            const planetWorldPosition = new THREE.Vector3();
            lockedPlanet.mesh.getWorldPosition(planetWorldPosition);
            
            const offset = camera.position.clone().sub(planetWorldPosition);
            const angle = (keys.q ? rotateSpeed : -rotateSpeed);
            
            // Rotate offset around Y axis
            const cosAngle = Math.cos(angle);
            const sinAngle = Math.sin(angle);
            const newX = offset.x * cosAngle - offset.z * sinAngle;
            const newZ = offset.x * sinAngle + offset.z * cosAngle;
            
            offset.x = newX;
            offset.z = newZ;
            
            camera.position.copy(planetWorldPosition).add(offset);
            lockedPlanet.offset = offset; // Update stored offset
        } else {
            // General rotation when not locked
            const pivot = controls.target.clone();
            const offset = camera.position.clone().sub(pivot);
            const angle = (keys.q ? rotateSpeed : -rotateSpeed);
            
            const cosAngle = Math.cos(angle);
            const sinAngle = Math.sin(angle);
            const newX = offset.x * cosAngle - offset.z * sinAngle;
            const newZ = offset.x * sinAngle + offset.z * cosAngle;
            
            offset.x = newX;
            offset.z = newZ;
            
            camera.position.copy(pivot).add(offset);
        }
    }
}

// Handle window resize
window.addEventListener(
    'resize',
    function () {
        camera.aspect = window.innerWidth / window.innerHeight
        camera.updateProjectionMatrix()
        renderer.setSize(window.innerWidth, window.innerHeight)
        composer.setSize(window.innerWidth, window.innerHeight)
        render()
    },
    false
);

// Handle click to Focus on Planet
window.addEventListener('click', (event) => {
    // Calculate mouse position in normalized device coordinates (-1 to +1) for both components
    const mouse = {
        x: (event.clientX / window.innerWidth) * 2 - 1,
        y: -(event.clientY / window.innerHeight) * 2 + 1
    };

    // Create a raycaster and set its position
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);

    // Calculate objects intersecting the picking ray
    const intersects = raycaster.intersectObjects(scene.children, true);

    if (intersects.length > 0) {
        // Find the planet mesh (not atmosphere or other child objects)
        let selectedPlanet = intersects[0].object;
        
        // Traverse up to find the actual planet mesh with a name
        while (selectedPlanet && !selectedPlanet.name && selectedPlanet.parent) {
            selectedPlanet = selectedPlanet.parent;
        }
        
        // Skip if we clicked on orbit rings, atmosphere, background objects, or lens flare
        if (!selectedPlanet.name || 
            selectedPlanet.name.includes('_orbit') || 
            selectedPlanet.name === 'nebula' || 
            selectedPlanet.name === 'background_stars' ||
            selectedPlanet.name === 'asteroid_belt' ||
            selectedPlanet.name === 'comet_group' ||
            selectedPlanet.type === 'Lensflare') {
            console.log('Clicked on non-selectable object:', selectedPlanet.name || selectedPlanet.type);
            return;
        }

        console.log('Selected planet:', selectedPlanet.name);

        // Get the world position of the selected planet
        const planetWorldPosition = new THREE.Vector3();
        selectedPlanet.getWorldPosition(planetWorldPosition);

        // Calculate viewing distance based on planet size
        const planetRadius = selectedPlanet.geometry.parameters.radius || 2;
        const viewDistance = planetRadius * 5; // Distance is 5x planet radius

        // Calculate camera position: offset from planet in current view direction
        const currentDirection = new THREE.Vector3();
        camera.getWorldDirection(currentDirection);
        
        const newCameraPosition = planetWorldPosition.clone().sub(currentDirection.multiplyScalar(viewDistance));

        // Store initial camera and target positions
        const startCameraPosition = camera.position.clone();
        const startTargetPosition = controls.target.clone();

        // Disable damping and controls temporarily
        const originalDamping = controls.enableDamping;
        const originalEnabled = controls.enabled;
        controls.enabled = false;

        // Smoothly interpolate the camera position
        const animationDuration = 1.0; // Seconds
        const startTime = performance.now();

        function animateCamera() {
            const elapsedTime = (performance.now() - startTime) / 1000;
            let t = Math.min(elapsedTime / animationDuration, 1); // Clamp t to [0, 1]
            
            // Apply easing for smoother motion
            t = t * t * (3 - 2 * t); // Smoothstep

            // Interpolate camera position and target
            camera.position.lerpVectors(startCameraPosition, newCameraPosition, t);
            controls.target.lerpVectors(startTargetPosition, planetWorldPosition, t);

            if (t < 1) {
                requestAnimationFrame(animateCamera);
            } else {
                // After the animation completes, re-enable controls
                controls.enabled = originalEnabled;
                controls.update();
            }
        }

        animateCamera();

        // Lock the camera to follow this planet
        lockedPlanet = {
            mesh: selectedPlanet,
            offset: newCameraPosition.clone().sub(planetWorldPosition)
        };
        console.log('Camera locked to:', selectedPlanet.name);

        // Update selected planet GUI controls
        updateSelectedPlanetControls(selectedPlanet);
    }
});

// Create the lights
createLight();

// Create visual effects
nebula = createNebula();
let starField = createBackgroundStars();

// Create the Celestial Bodies
let planetHandles = createAllPlanets(planets.default);

// Create additional visual effects
if (visualEffects.showAsteroidBelt) {
    asteroidBelt = createAsteroidBelt();
}

if (visualEffects.showComet) {
    cometGroup = createComet();
}

// GUI Controls Setup
// Orbital Distance Scaling
const scalingFolder = gui.addFolder('Orbital Distance');
scalingFolder.add(scalingFactor, 'value', 1, 10).name('Scale Factor').onChange((value) => {
    console.log('Scale factor changed to:', value);
    clearSceneExceptCamera();
    createLight();
    nebula = createNebula();
    starField = createBackgroundStars();
    planetHandles = createAllPlanets(planets.default);
    if (visualEffects.showAsteroidBelt) {
        asteroidBelt = createAsteroidBelt();
    }
    if (visualEffects.showComet) {
        cometGroup = createComet();
    }
    console.log('Scene recreated with new scale factor');
});
scalingFolder.open();

// Atmosphere Controls (Global defaults)
const atmosphereFolder = gui.addFolder('Atmosphere Defaults');
atmosphereFolder.addColor(atmosphereSettings, 'planetTint').name('Planet Tint').onChange(() => {
    clearSceneExceptCamera();
    createLight();
    nebula = createNebula();
    starField = createBackgroundStars();
    planetHandles = createAllPlanets(planets.default);
    if (visualEffects.showAsteroidBelt) asteroidBelt = createAsteroidBelt();
    if (visualEffects.showComet) cometGroup = createComet();
});
atmosphereFolder.addColor(atmosphereSettings, 'sunTint').name('Sun Tint').onChange(() => {
    clearSceneExceptCamera();
    createLight();
    nebula = createNebula();
    starField = createBackgroundStars();
    planetHandles = createAllPlanets(planets.default);
    if (visualEffects.showAsteroidBelt) asteroidBelt = createAsteroidBelt();
    if (visualEffects.showComet) cometGroup = createComet();
});
atmosphereFolder.add(atmosphereSettings, 'planetIntensity', 0, 1).name('Planet Intensity').onChange(() => {
    clearSceneExceptCamera();
    createLight();
    nebula = createNebula();
    starField = createBackgroundStars();
    planetHandles = createAllPlanets(planets.default);
    if (visualEffects.showAsteroidBelt) asteroidBelt = createAsteroidBelt();
    if (visualEffects.showComet) cometGroup = createComet();
});
atmosphereFolder.add(atmosphereSettings, 'sunIntensity', 0, 2).name('Sun Intensity').onChange(() => {
    clearSceneExceptCamera();
    createLight();
    nebula = createNebula();
    starField = createBackgroundStars();
    planetHandles = createAllPlanets(planets.default);
    if (visualEffects.showAsteroidBelt) asteroidBelt = createAsteroidBelt();
    if (visualEffects.showComet) cometGroup = createComet();
});
atmosphereFolder.add(atmosphereSettings, 'planetSharpness', 1, 10).name('Planet Sharpness').onChange(() => {
    clearSceneExceptCamera();
    createLight();
    nebula = createNebula();
    starField = createBackgroundStars();
    planetHandles = createAllPlanets(planets.default);
    if (visualEffects.showAsteroidBelt) asteroidBelt = createAsteroidBelt();
    if (visualEffects.showComet) cometGroup = createComet();
});
atmosphereFolder.add(atmosphereSettings, 'sunSharpness', 1, 5).name('Sun Sharpness').onChange(() => {
    clearSceneExceptCamera();
    createLight();
    nebula = createNebula();
    starField = createBackgroundStars();
    planetHandles = createAllPlanets(planets.default);
    if (visualEffects.showAsteroidBelt) asteroidBelt = createAsteroidBelt();
    if (visualEffects.showComet) cometGroup = createComet();
});

// Selected Planet Atmosphere Controls (hidden by default)
const selectedPlanetFolder = gui.addFolder('Selected Planet');
selectedPlanetFolder.close();
let selectedPlanetControls = null;
let lockedPlanet = null; // Track which planet the camera is locked to

// Bloom Post-Processing Controls
const bloomFolder = gui.addFolder('Bloom Effect');
bloomFolder.add(bloomPass, 'strength', 0, 3).name('Strength').setValue(1.2);
bloomFolder.add(bloomPass, 'radius', 0, 1).name('Radius').setValue(0.4);
bloomFolder.add(bloomPass, 'threshold', 0, 1).name('Threshold').setValue(0.7);

// Visual Effects Controls
const effectsFolder = gui.addFolder('Visual Effects');
effectsFolder.add(visualEffects, 'showComet').name('Show Comet').onChange((value) => {
    if (value && !cometGroup) {
        cometGroup = createComet();
    } else if (!value && cometGroup) {
        scene.remove(cometGroup.group);
        cometGroup = null;
        cometParticles = [];
    }
});
effectsFolder.add(visualEffects, 'showAsteroidBelt').name('Show Asteroid Belt').onChange((value) => {
    if (value && !asteroidBelt) {
        asteroidBelt = createAsteroidBelt();
    } else if (!value && asteroidBelt) {
        scene.remove(asteroidBelt);
        asteroidBelt = null;
    }
});
effectsFolder.add(visualEffects, 'showLensFlare').name('Show Lens Flare').onChange(() => {
    // Recreate lights to toggle lens flare
    scene.traverse((object) => {
        if (object instanceof THREE.PointLight) {
            scene.remove(object);
        }
    });
    createLight();
});
effectsFolder.add(visualEffects, 'nebulaOpacity', 0, 1).name('Nebula Opacity').onChange((value) => {
    if (nebula && nebula.material) {
        nebula.material.opacity = value;
    }
});
effectsFolder.open();

// Performance Controls
const performanceFolder = gui.addFolder('Performance');
performanceFolder.add(performanceSettings, 'enableBloom').name('Enable Bloom').onChange((value) => {
    if (value) {
        composer.addPass(bloomPass);
    } else {
        composer.removePass(bloomPass);
    }
});
performanceFolder.add(performanceSettings, 'enableShadows').name('Enable Shadows').onChange((value) => {
    renderer.shadowMap.enabled = value;
});
performanceFolder.add(performanceSettings, 'maxParticleCount', 1000, 10000).name('Max Particles').onChange((value) => {
    // Recreate visual effects with new particle count
    if (visualEffects.showAsteroidBelt && asteroidBelt) {
        scene.remove(asteroidBelt);
        asteroidBelt = createAsteroidBelt();
    }
    if (visualEffects.showComet && cometGroup) {
        scene.remove(cometGroup.group);
        cometGroup = createComet();
    }
});
performanceFolder.open();

// Helper function to clear scene without removing camera
function clearSceneExceptCamera() {
    // Only remove direct children of the scene (not nested objects)
    const childrenToRemove = [];
    for (let i = scene.children.length - 1; i >= 0; i--) {
        const child = scene.children[i];
        if (child !== camera) {
            childrenToRemove.push(child);
        }
    }
    
    childrenToRemove.forEach((object) => {
        scene.remove(object);
        
        // Dispose of geometries and materials to free memory
        object.traverse((child) => {
            if (child.geometry) {
                child.geometry.dispose();
            }
            if (child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(material => {
                        if (material.map) material.map.dispose();
                        if (material.emissiveMap) material.emissiveMap.dispose();
                        material.dispose();
                    });
                } else {
                    if (child.material.map) child.material.map.dispose();
                    if (child.material.emissiveMap) child.material.emissiveMap.dispose();
                    child.material.dispose();
                }
            }
        });
    });
    
    // Double check camera is in scene
    if (!scene.children.includes(camera)) {
        console.error('❌ CAMERA WAS REMOVED! Re-adding...');
        scene.add(camera);
    }
}

// Create Camera
function createCamera() {
    let camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 50000);
    camera.position.z = 10;
    camera.position.y = 10;
    camera.lookAt(0, 0, 0);
    scene.add(camera);
    console.log('Camera created with far plane:', camera.far);
    return camera;
}

function createLight() {
    // Reduce ambient light for harsher shadows (darker night side)
    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x000000, 0.1); // Reduced intensity for darker space
    scene.add(hemisphereLight);

    // Add a strong point light at the sun's position to simulate sunlight
    const sunLight = new THREE.PointLight(0xffffee, 3, 0, 2); // Bright warm light, no distance limit, decay
    sunLight.position.set(0, 0, 0); // Position the light at the sun's center
    scene.add(sunLight);

    // Add lens flare to the sun
    if (visualEffects.showLensFlare) {
        const textureLoader = new THREE.TextureLoader();
        
        // Create lens flare using procedural textures
        const lensflare = new Lensflare();
        
        // Main sun flare (large, bright)
        const flareTexture = createFlareTexture(0);
        lensflare.addElement(new LensflareElement(flareTexture, 400, 0, new THREE.Color(0xffffff)));
        
        // Secondary flares (smaller, colored) - more varied positions
        const flareTexture2 = createFlareTexture(1);
        const flareTexture3 = createFlareTexture(2); // Ring texture
        
        lensflare.addElement(new LensflareElement(flareTexture3, 200, 0.2, new THREE.Color(0xffaa44)));
        lensflare.addElement(new LensflareElement(flareTexture2, 80, 0.4, new THREE.Color(0xff8844)));
        lensflare.addElement(new LensflareElement(flareTexture2, 60, 0.6, new THREE.Color(0xff4444)));
        lensflare.addElement(new LensflareElement(flareTexture3, 150, 0.8, new THREE.Color(0xffff88)));
        lensflare.addElement(new LensflareElement(flareTexture2, 100, 1.0, new THREE.Color(0xff6644)));
        lensflare.addElement(new LensflareElement(flareTexture2, 70, 1.2, new THREE.Color(0xffaa88)));
        
        sunLight.add(lensflare);
    }

    // Optional: Add a helper to visualize the light's direction
    // const directionalLightHelper = new THREE.DirectionalLightHelper(directionalLight, 5);
    // scene.add(directionalLightHelper);
}

// Create lens flare texture
function createFlareTexture(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const center = 128;
    
    if (type === 0) {
        // Main flare - bright center with rays
        const gradient = ctx.createRadialGradient(center, center, 0, center, center, 128);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.1, 'rgba(255, 255, 255, 0.8)');
        gradient.addColorStop(0.3, 'rgba(255, 255, 200, 0.4)');
        gradient.addColorStop(0.6, 'rgba(255, 255, 200, 0.1)');
        gradient.addColorStop(1, 'rgba(255, 255, 200, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 256);
    } else if (type === 1) {
        // Secondary flares - soft circular
        const gradient = ctx.createRadialGradient(center, center, 0, center, center, 128);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.2)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 256);
    } else {
        // Ring flare - hexagonal lens artifact
        ctx.clearRect(0, 0, 256, 256);
        
        // Draw hexagonal ring
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 10;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
        
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i;
            const x = center + Math.cos(angle) * 80;
            const y = center + Math.sin(angle) * 80;
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }
        ctx.closePath();
        ctx.stroke();
        
        // Add glow in center
        const gradient = ctx.createRadialGradient(center, center, 0, center, center, 100);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
        gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.1)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 256);
    }

    const texture = new THREE.Texture(canvas);
    texture.needsUpdate = true;
    return texture;
};

// Create star texture for point sprites
function createStarTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    // Create radial gradient for soft glow
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.9)');
    gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.5)');
    gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.2)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);

    const texture = new THREE.Texture(canvas);
    texture.needsUpdate = true;
    return texture;
}

// Create circular texture for particles (soft edge)
function createCircularTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
    gradient.addColorStop(0.6, 'rgba(255, 255, 255, 0.4)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);

    const texture = new THREE.Texture(canvas);
    texture.needsUpdate = true;
    return texture;
}

// Create star texture with diffraction spikes (4-pointed star)
function createStarburstTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const center = 128;

    // Clear canvas
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    ctx.fillRect(0, 0, 256, 256);

    // Draw bright center core
    const centerGradient = ctx.createRadialGradient(center, center, 0, center, center, 20);
    centerGradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    centerGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.9)');
    centerGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = centerGradient;
    ctx.fillRect(0, 0, 256, 256);

    // Draw long diffraction spikes with gradient
    ctx.lineCap = 'round';
    
    // Horizontal spike
    const horizontalGradient = ctx.createLinearGradient(0, center, 256, center);
    horizontalGradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
    horizontalGradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.6)');
    horizontalGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.9)');
    horizontalGradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.6)');
    horizontalGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    
    ctx.strokeStyle = horizontalGradient;
    ctx.lineWidth = 6;
    ctx.shadowBlur = 8;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.moveTo(0, center);
    ctx.lineTo(256, center);
    ctx.stroke();

    // Vertical spike
    const verticalGradient = ctx.createLinearGradient(center, 0, center, 256);
    verticalGradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
    verticalGradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.6)');
    verticalGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.9)');
    verticalGradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.6)');
    verticalGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    
    ctx.strokeStyle = verticalGradient;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(center, 0);
    ctx.lineTo(center, 256);
    ctx.stroke();

    // Add subtle diagonal spikes
    ctx.lineWidth = 3;
    ctx.shadowBlur = 6;
    
    // Diagonal 1
    const diag1Gradient = ctx.createLinearGradient(0, 0, 256, 256);
    diag1Gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
    diag1Gradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.3)');
    diag1Gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.5)');
    diag1Gradient.addColorStop(0.65, 'rgba(255, 255, 255, 0.3)');
    diag1Gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = diag1Gradient;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256, 256);
    ctx.stroke();

    // Diagonal 2
    const diag2Gradient = ctx.createLinearGradient(256, 0, 0, 256);
    diag2Gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
    diag2Gradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.3)');
    diag2Gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.5)');
    diag2Gradient.addColorStop(0.65, 'rgba(255, 255, 255, 0.3)');
    diag2Gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = diag2Gradient;
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(0, 256);
    ctx.stroke();

    const texture = new THREE.Texture(canvas);
    texture.needsUpdate = true;
    return texture;
}

// Create nebula background
function createNebula() {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 2048;
    const ctx = canvas.getContext('2d');

    // Create nebula with multiple color gradients
    const colors = [
        { r: 138, g: 43, b: 226, a: 0.3 },  // Purple
        { r: 255, g: 20, b: 147, a: 0.2 },  // Deep Pink
        { r: 0, g: 191, b: 255, a: 0.2 },   // Deep Sky Blue
        { r: 255, g: 69, b: 0, a: 0.15 }    // Red-Orange
    ];

    // Draw multiple radial gradients for nebula clouds
    for (let i = 0; i < 8; i++) {
        const x = Math.random() * 2048;
        const y = Math.random() * 2048;
        const radius = 400 + Math.random() * 600;
        const color = colors[Math.floor(Math.random() * colors.length)];

        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`);
        gradient.addColorStop(0.5, `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a * 0.5})`);
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 2048, 2048);
    }

    const texture = new THREE.Texture(canvas);
    texture.needsUpdate = true;

    const geometry = new THREE.SphereGeometry(15000, 32, 32);
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        side: THREE.BackSide,
        transparent: true,
        opacity: visualEffects.nebulaOpacity,
        blending: THREE.AdditiveBlending
    });

    const nebula = new THREE.Mesh(geometry, material);
    nebula.name = 'nebula';
    // Keep on default layer but we'll filter by name in click handler
    scene.add(nebula);

    return nebula;
}

// Create asteroid belt between Mars and Jupiter with optimized particle count
function createAsteroidBelt() {
    const asteroidCount = Math.min(performanceSettings.maxParticleCount / 2, 1000); // Reduced from 2000
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const sizes = [];
    const colors = [];

    // Mars orbital radius is ~15, Jupiter is ~52 (from your planet data)
    // So we'll place asteroids between roughly 20-40
    const innerRadius = 20 * scalingFactor.value;
    const outerRadius = 35 * scalingFactor.value;
    const beltHeight = 2; // Vertical spread

    for (let i = 0; i < asteroidCount; i++) {
        // Random position in a ring
        const angle = Math.random() * Math.PI * 2;
        const radius = innerRadius + Math.random() * (outerRadius - innerRadius);
        const height = (Math.random() - 0.5) * beltHeight;

        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = height;

        positions.push(x, y, z);

        // Gray/brown asteroid colors
        const baseColor = 0.3 + Math.random() * 0.3;
        colors.push(baseColor, baseColor * 0.9, baseColor * 0.8);

        // Varied sizes
        sizes.push(0.05 + Math.random() * 0.15);
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: 0.2,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        sizeAttenuation: true
    });

    const asteroids = new THREE.Points(geometry, material);
    asteroids.name = 'asteroid_belt';
    // Keep on default layer but we'll filter by name in click handler
    scene.add(asteroids);

    return asteroids;
}

// Create comet with particle trail
function createComet() {
    const group = new THREE.Group();
    group.name = 'comet_group';

    // Comet nucleus (ice ball)
    const nucleusGeometry = new THREE.SphereGeometry(0.3, 16, 16);
    const nucleusMaterial = new THREE.MeshStandardMaterial({
        color: 0xaaccff,
        emissive: 0x4488ff,
        emissiveIntensity: 0.5,
        roughness: 0.8
    });
    const nucleus = new THREE.Mesh(nucleusGeometry, nucleusMaterial);

    // Comet coma (glowing head) - much smaller, just a subtle glow
    const comaGeometry = new THREE.SphereGeometry(0.306, 16, 16); // 1.02x nucleus radius
    const comaMaterial = new THREE.MeshBasicMaterial({
        color: 0x88ccff,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending
    });
    const coma = new THREE.Mesh(comaGeometry, comaMaterial);

    group.add(nucleus);
    group.add(coma);

    // Create particle trail with optimized particle count
    const particleCount = Math.min(100, performanceSettings.maxParticleCount / 20);
    const particleGeometry = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    const particleSizes = new Float32Array(particleCount);
    const particleAlphas = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
        particlePositions[i * 3] = 0;
        particlePositions[i * 3 + 1] = 0;
        particlePositions[i * 3 + 2] = 0;
        // Larger particles at the front, smaller at the back
        particleSizes[i] = (1.0 - (i / particleCount)) * 1.0 + 0.3;
        particleAlphas[i] = 1.0 - (i / particleCount);
    }

    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    particleGeometry.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1));
    particleGeometry.setAttribute('alpha', new THREE.BufferAttribute(particleAlphas, 1));

    const particleMaterial = new THREE.ShaderMaterial({
        uniforms: {
            color: { value: new THREE.Color(0x88ccff) },
            pointTexture: { value: createCircularTexture() }
        },
        vertexShader: `
            attribute float size;
            attribute float alpha;
            varying float vAlpha;

            void main() {
                vAlpha = alpha;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = size * 500.0 / -mvPosition.z; // Even larger particles
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform vec3 color;
            uniform sampler2D pointTexture;
            varying float vAlpha;

            void main() {
                // Use texture for round particles with soft edges
                vec4 texColor = texture2D(pointTexture, gl_PointCoord);
                gl_FragColor = vec4(color, texColor.a * vAlpha * 1.8);
            }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const particleSystem = new THREE.Points(particleGeometry, particleMaterial);
    group.add(particleSystem);

    // Store particle positions for trail update
    cometParticles = [];
    for (let i = 0; i < particleCount; i++) {
        cometParticles.push(new THREE.Vector3(0, 0, 0));
    }

    scene.add(group);
    return { group, particleSystem, nucleus };
}

// Update comet position and trail
function updateComet(time) {
    if (!cometGroup) return;

    // Elliptical orbit parameters
    const a = 80 * scalingFactor.value; // Semi-major axis
    const b = 40 * scalingFactor.value; // Semi-minor axis
    const speed = 0.0001; // Orbital speed (slowed down from 0.0003)
    const angle = time * speed;

    // Calculate position on ellipse
    const x = a * Math.cos(angle);
    const z = b * Math.sin(angle);
    const y = Math.sin(angle * 2) * 3; // Add slight vertical wobble

    // Get current comet position
    const currentPos = new THREE.Vector3(x, y, z);
    
    // Update comet group position
    cometGroup.group.position.copy(currentPos);

    // Calculate direction away from sun for tail
    const directionFromSun = currentPos.clone().normalize();
    
    // Add new particle at comet's current position
    cometParticles.unshift(currentPos.clone());
    const maxParticles = Math.min(100, performanceSettings.maxParticleCount / 20);
    if (cometParticles.length > maxParticles) {
        cometParticles.pop();
    }

    // Update particle positions - they stay where they were spawned (creating trail effect)
    const positions = cometGroup.particleSystem.geometry.attributes.position.array;
    for (let i = 0; i < Math.min(cometParticles.length, maxParticles); i++) {
        // Gradually move particles away from sun to create streaming tail effect
        const ageRatio = i / maxParticles;
        
        // Add drift away from sun
        const drift = directionFromSun.clone().multiplyScalar(ageRatio * 5);
        
        // Add random spread to make tail fan out naturally
        const spreadFactor = ageRatio * 0.5; // Spread increases with age
        const randomSpread = new THREE.Vector3(
            (Math.random() - 0.5) * spreadFactor,
            (Math.random() - 0.5) * spreadFactor,
            (Math.random() - 0.5) * spreadFactor
        );
        
        const particlePos = cometParticles[i].clone().add(drift).add(randomSpread);
        
        positions[i * 3] = particlePos.x;
        positions[i * 3 + 1] = particlePos.y;
        positions[i * 3 + 2] = particlePos.z;
    }
    cometGroup.particleSystem.geometry.attributes.position.needsUpdate = true;

    // Point comet head away from sun (tail effect)
    cometGroup.nucleus.lookAt(0, 0, 0);
}

// Create background star field with custom shaders and optimized particle count
function createBackgroundStars() {
    console.log('Creating background stars...');
    
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];
    const sizes = [];
    const starTypes = []; // 0 = regular, 1 = starburst
    const twinklePhases = [];
    const starCount = Math.min(performanceSettings.maxParticleCount, 5000); // Reduced from 10000

    for (let i = 0; i < starCount; i++) {
        // Random position in a large sphere
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);
        const radius = 5000 + Math.random() * 5000;

        const x = radius * Math.sin(phi) * Math.cos(theta);
        const y = radius * Math.sin(phi) * Math.sin(theta);
        const z = radius * Math.cos(phi);

        positions.push(x, y, z);

        // More vivid color variations (reds, blues, whites, and shades in between)
        const colorVariation = Math.random();
        let r, g, b;
        if (colorVariation < 0.3) {
            // Pure white stars
            r = 1.0;
            g = 1.0;
            b = 1.0;
        } else if (colorVariation < 0.5) {
            // Blue stars (hot stars)
            r = 0.6 + Math.random() * 0.2;
            g = 0.7 + Math.random() * 0.2;
            b = 1.0;
        } else if (colorVariation < 0.65) {
            // Deep blue stars
            r = 0.4 + Math.random() * 0.2;
            g = 0.5 + Math.random() * 0.3;
            b = 1.0;
        } else if (colorVariation < 0.8) {
            // Warm/yellow stars (like our sun)
            r = 1.0;
            g = 0.85 + Math.random() * 0.15;
            b = 0.6 + Math.random() * 0.2;
        } else if (colorVariation < 0.9) {
            // Orange-red stars
            r = 1.0;
            g = 0.5 + Math.random() * 0.3;
            b = 0.3 + Math.random() * 0.2;
        } else {
            // Red stars (cool stars)
            r = 1.0;
            g = 0.3 + Math.random() * 0.2;
            b = 0.2 + Math.random() * 0.15;
        }
        colors.push(r, g, b);

        // Smaller, sharper stars
        const sizeRandom = Math.random();
        let size;
        if (sizeRandom < 0.85) {
            // Small sharp stars
            size = 0.3 + Math.random() * 0.7;
        } else if (sizeRandom < 0.95) {
            // Medium stars
            size = 1.0 + Math.random() * 1.5;
        } else {
            // Large bright stars
            size = 2.5 + Math.random() * 2.0;
        }
        sizes.push(size);

        // 5% chance of starburst
        starTypes.push(Math.random() < 0.05 ? 1.0 : 0.0);

        // Random phase for twinkling animation
        twinklePhases.push(Math.random() * Math.PI * 2);
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    geometry.setAttribute('starType', new THREE.Float32BufferAttribute(starTypes, 1));
    geometry.setAttribute('twinklePhase', new THREE.Float32BufferAttribute(twinklePhases, 1));

    const material = new THREE.ShaderMaterial({
        uniforms: {
            starTexture: { value: createStarTexture() },
            starburstTexture: { value: createStarburstTexture() },
            time: { value: 0.0 }
        },
        vertexShader: `
            attribute float size;
            attribute vec3 color;
            attribute float starType;
            attribute float twinklePhase;
            varying vec3 vColor;
            varying float vStarType;
            varying float vTwinkle;
            uniform float time;

            void main() {
                vColor = color;
                vStarType = starType;
                
                // Slower twinkling effect
                float twinkle = sin(time * 0.5 + twinklePhase) * 0.2 + 0.8; // Range: 0.6 to 1.0, slower speed
                vTwinkle = twinkle;
                
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                
                // Smaller, sharper stars
                float sizeMultiplier = starType > 0.5 ? 12.0 : 6.0; // Larger multiplier for starbursts
                gl_PointSize = size * vTwinkle * sizeMultiplier;
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform sampler2D starTexture;
            uniform sampler2D starburstTexture;
            varying vec3 vColor;
            varying float vStarType;
            varying float vTwinkle;

            void main() {
                // Choose texture based on star type
                vec4 texColor;
                if (vStarType > 0.5) {
                    texColor = texture2D(starburstTexture, gl_PointCoord);
                } else {
                    texColor = texture2D(starTexture, gl_PointCoord);
                }
                
                // Apply vivid color and twinkling with higher saturation
                vec3 finalColor = vColor * vTwinkle * 1.3; // Boost color intensity
                gl_FragColor = vec4(finalColor, 1.0) * texColor;
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });

    const backgroundStars = new THREE.Points(geometry, material);
    backgroundStars.name = 'background_stars';
    backgroundStars.renderOrder = -1; // Render first
    // Keep on default layer but we'll filter by name in click handler
    scene.add(backgroundStars);
    
    console.log(`Added ${starCount} stars to scene. Total scene children: ${scene.children.length}`);
    console.log('Stars object:', backgroundStars);
    
    return backgroundStars;
}

// Function to update selected planet atmosphere controls
function updateSelectedPlanetControls(planet) {
    // Clear existing controls - lil-gui uses destroy() method
    if (selectedPlanetControls) {
        selectedPlanetControls.forEach(controller => {
            controller.destroy();
        });
    }
    selectedPlanetControls = [];

    // Find the atmosphere mesh
    const atmosphereMesh = planet.children.find(child => 
        child.material && child.material.type === 'ShaderMaterial'
    );

    if (!atmosphereMesh) return;

    selectedPlanetFolder.title(`${planet.name} Atmosphere`);
    selectedPlanetFolder.open();

    // Add controls for the selected planet's atmosphere
    const uniforms = atmosphereMesh.material.uniforms;

    // Atmosphere thickness control
    const currentRadius = planet.geometry.parameters.radius;
    const currentThickness = atmosphereMesh.geometry.parameters.radius / currentRadius;
    const thicknessControl = { thickness: currentThickness };
    
    selectedPlanetControls.push(
        selectedPlanetFolder.add(thicknessControl, 'thickness', 1.0, 2.0).name('Thickness').onChange((value) => {
            // Recreate atmosphere with new thickness
            const newGeometry = new THREE.SphereGeometry(currentRadius * value, 64, 64);
            atmosphereMesh.geometry.dispose();
            atmosphereMesh.geometry = newGeometry;
        })
    );

    selectedPlanetControls.push(
        selectedPlanetFolder.add(uniforms.c, 'value', 0, 2).name('Intensity').onChange(() => {
            atmosphereMesh.material.needsUpdate = true;
        })
    );

    selectedPlanetControls.push(
        selectedPlanetFolder.add(uniforms.p, 'value', 0.5, 15).name('Sharpness').onChange(() => {
            atmosphereMesh.material.needsUpdate = true;
        })
    );

    // Color control
    const colorControl = {
        color: '#' + uniforms.glowColor.value.getHexString()
    };
    selectedPlanetControls.push(
        selectedPlanetFolder.addColor(colorControl, 'color').name('Glow Color').onChange((value) => {
            uniforms.glowColor.value = new THREE.Color(value);
            atmosphereMesh.material.needsUpdate = true;
        })
    );

    // Add unlock button
    selectedPlanetControls.push(
        selectedPlanetFolder.add({ unlock: () => {
            lockedPlanet = null;
            console.log('Camera unlocked');
            selectedPlanetFolder.close();
        }}, 'unlock').name('Unlock Camera')
    );
}

// Function to rotate all celestial bodies
function rotateCelestials(celestials) {
    // loop through a list of planets and rotate them
    for (const key in celestials) {
        const { orbitPivot, planetMesh, orbitalSpeed, spinSpeed } = celestials[key];
        // Rotate the orbit pivot to simulate orbiting
        orbitPivot.rotation.y += orbitalSpeed; // Orbit speed
        // Rotate the planet on its own axis
        planetMesh.rotation.y += spinSpeed; // Spin speed
    }
};

// Function to All Create Planets
// Create orbit system for a planet
function createAllPlanets(planetData) {
    const planetHandles = {};

    for (const planet of planetData) {
        const { name, radius, orbitalRadius, orbitalSpeed, spinSpeed, texture } = planet;

        // Ensure all required properties are defined
        if (radius && orbitalRadius && orbitalSpeed && spinSpeed && texture) {
            // Create planet and get handles
            const handles = createPlanet(name, radius, orbitalRadius, orbitalSpeed, spinSpeed, texture);
            planetHandles[name] = handles;
        } else {
            console.warn(`Skipping planet ${name} due to missing properties.`);
            console.log(planet);
        }
    }
    return planetHandles;
}

// Create a single planet with orbit pivot and LOD optimization
function createPlanet(name, radius, orbitalRadius, orbitalSpeed, spinSpeed, textureUrl) {
    // Apply linear scaling with the scaling factor
    const scaledOrbitalRadius = orbitalRadius * scalingFactor.value;
    
    console.log(`Creating ${name}: radius=${radius}, orbitalRadius=${orbitalRadius}, scaled=${scaledOrbitalRadius.toFixed(2)}`);

    // Pivot point for orbit (parent)
    const orbitPivot = new THREE.Object3D();
    orbitPivot.name = `${name}_orbit`;
    scene.add(orbitPivot);

    // LOD-based geometry - use fewer segments for distant planets
    const distanceFromSun = scaledOrbitalRadius;
    let segments = 32; // Default segments
    if (distanceFromSun > 30) segments = 16; // Far planets
    else if (distanceFromSun > 15) segments = 24; // Medium distance
    else if (distanceFromSun < 5) segments = 48; // Close planets (Mercury, Venus)

    // Planet geometry with optimized segments
    const geometry = new THREE.SphereGeometry(radius, segments, segments);
    
    // Build material options object with error handling
    const materialOptions = {
        roughness: 0.7,
        metalness: 0.0
    };
    
    // Load texture with error handling
    try {
        const textureLoader = new THREE.TextureLoader();
        const texture = textureLoader.load(textureUrl, undefined, undefined, (error) => {
            console.warn(`Failed to load texture for ${name}:`, error);
        });
        materialOptions.map = texture;
    } catch (error) {
        console.warn(`Error loading texture for ${name}:`, error);
    }
    
    if (name === 'Sun') {
        materialOptions.emissive = new THREE.Color(0xffff88); // Bright emissive yellow
        materialOptions.emissiveIntensity = 2.5; // Much brighter
        materialOptions.emissiveMap = materialOptions.map; // Use texture for emissive
    }
    const material = new THREE.MeshStandardMaterial(materialOptions);

    // Planet mesh (child)
    const planetMesh = new THREE.Mesh(geometry, material);
    planetMesh.position.x = scaledOrbitalRadius;  // Use scaled distance from Sun
    planetMesh.name = name;
    orbitPivot.add(planetMesh);  // Parent the planet to the pivot

    // Add atmosphere glow to all planets with LOD optimization
    const atmosphereGeometry = new THREE.SphereGeometry(radius * atmosphereSettings.thickness, segments, segments);
    const atmosphereMaterial = new THREE.ShaderMaterial({
        uniforms: {
            c: { value: name === 'Sun' ? atmosphereSettings.sunIntensity : atmosphereSettings.planetIntensity },
            p: { value: name === 'Sun' ? atmosphereSettings.sunSharpness : atmosphereSettings.planetSharpness },
            glowColor: { value: name === 'Sun' ? new THREE.Color(atmosphereSettings.sunTint) : new THREE.Color(atmosphereSettings.planetTint) },
            viewVector: { value: camera.position }
        },
        vertexShader: `
            uniform vec3 viewVector;
            uniform float c;
            uniform float p;
            varying float intensity;
            void main() {
                vec3 vNormal = normalize(normalMatrix * normal);
                vec3 vNormel = normalize(normalMatrix * viewVector);
                intensity = pow(c - dot(vNormal, vNormel), p);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 glowColor;
            varying float intensity;
            void main() {
                vec3 glow = glowColor * intensity;
                gl_FragColor = vec4(glow, intensity);
            }
        `,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true
    });
    const atmosphereMesh = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
    planetMesh.add(atmosphereMesh);

    // Create Saturn's rings
    if (name === 'Saturn') {
        const ringGeometry = new THREE.RingGeometry(radius * 1.6, radius * 2.2, 64);
        const ringMaterial = new THREE.MeshStandardMaterial({
            map: new THREE.TextureLoader().load('./textures/saturn_ring_alpha.png'),
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.8,
            metalness: 0.0,
            blending: THREE.AdditiveBlending // Optional: for a glowing effect
        });
        const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
        ringMesh.rotation.x = Math.PI / 2; // Rotate to lie in the XZ plane
        planetMesh.add(ringMesh); // Parent the rings to Saturn
    }

    // Create moon for Earth
    if (name === 'Earth') {
        const moonRadius = 0.27; // Relative to Earth
        const moonDistance = 2.0; // Distance from Earth
        const moonGeometry = new THREE.SphereGeometry(moonRadius, 32, 32);
        const moonMaterial = new THREE.MeshStandardMaterial({
            map: new THREE.TextureLoader().load('./textures/moon.jpg'),
            roughness: 0.7,
            metalness: 0.0
        });
        const moonMesh = new THREE.Mesh(moonGeometry, moonMaterial);
        moonMesh.position.x = moonDistance;
        moonMesh.name = 'Moon';
        planetMesh.add(moonMesh);
    }


    // Optional: Add orbit visualization (using scaled orbital radius)
    // const orbitGeometry = new THREE.RingGeometry(scaledOrbitalRadius - 0.01, scaledOrbitalRadius + 0.01, 64);
    // const orbitMaterial = new THREE.MeshBasicMaterial({ color: 0x888888, side: THREE.DoubleSide });
    // const orbitRing = new THREE.Mesh(orbitGeometry, orbitMaterial);
    // orbitRing.rotation.x = Math.PI / 2; // Rotate to lie in the XZ plane
    // scene.add(orbitRing);

    // Return handles for animation
    return { orbitPivot, planetMesh, orbitalSpeed, spinSpeed };
}

// Optimized animation loop with performance monitoring
function animate() {
    stats.begin();
    requestAnimationFrame(animate);

    // Update camera movement based on keyboard input
    updateCameraMovement();

    // Update star twinkling animation (throttled for performance)
    if (starField && starField.material && starField.material.uniforms) {
        starField.material.uniforms.time.value = performance.now() * 0.001; // Time in seconds
    }

    // Update comet animation
    if (cometGroup && visualEffects.showComet) {
        updateComet(performance.now());
    }

    // Slowly rotate asteroid belt
    if (asteroidBelt && visualEffects.showAsteroidBelt) {
        asteroidBelt.rotation.y += 0.00005;
    }

    // rotate all planets and the sun
    rotateCelestials(planetHandles);

    // If camera is locked to a planet, follow it
    if (lockedPlanet && lockedPlanet.mesh) {
        const planetWorldPosition = new THREE.Vector3();
        lockedPlanet.mesh.getWorldPosition(planetWorldPosition);
        
        // Update camera and controls target to follow the planet
        camera.position.copy(planetWorldPosition).add(lockedPlanet.offset);
        controls.target.copy(planetWorldPosition);
    }

    controls.update();
    render();
    stats.end();
}


function render() {
    // Enable frustum culling for better performance
    if (performanceSettings.enableFrustumCulling) {
        camera.updateMatrixWorld();
        const frustum = new THREE.Frustum();
        const matrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(matrix);
        
        // Cull objects outside frustum
        scene.traverse((object) => {
            if (object.isMesh || object.isPoints) {
                object.visible = frustum.intersectsObject(object);
            }
        });
    }
    
    composer.render(); // Use composer instead of renderer for bloom effect
}

// Driver
animate();