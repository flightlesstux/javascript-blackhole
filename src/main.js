import * as THREE from 'three';
import { createStarfield } from './starfield.js';
import { createBlackHole } from './blackhole.js';
import { createAccretionDisk } from './accretionDisk.js';
import { createJets } from './jets.js';
import { createPostProcessing } from './postprocessing.js';
import { setupControls } from './controls.js';

// Simulation parameters
const params = {
  mass: 1.0,
  spin: 0.5,
  schwarzschildRadius: 2.0,
  colorTemp: 0.85,
  dopplerEnabled: true,
  spinDirection: 1.0,
  lensingEnabled: true,
  lensingStrength: 1.0,
  jetsEnabled: true,
  bloomStrength: 1.2,
  timeScale: 1.0,
  autoRotate: false,
  pause: false,
};

async function init() {
  // Renderer
  const canvas = document.getElementById('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);

  // Camera
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.set(25, 12, 25);
  camera.lookAt(0, 0, 0);

  // Subtle ambient light so black hole sphere is truly black against lit surroundings
  const ambient = new THREE.AmbientLight(0x111122, 0.3);
  scene.add(ambient);

  // Create scene objects
  const starfield = createStarfield(scene);
  const blackhole = createBlackHole(scene, params);

  const [accretionDisk, jets, postProcessing] = await Promise.all([
    createAccretionDisk(scene, params),
    createJets(scene, params),
    createPostProcessing(renderer, scene, camera, params),
  ]);

  // Hide the 3D disk mesh — disk is now ray-marched inside the lensing shader
  // The 3D mesh is kept as fallback when lensing is disabled
  accretionDisk.setVisible(!params.lensingEnabled);

  // Controls
  const controls = setupControls(camera, renderer, params, {
    onMassChange(value) {
      params.schwarzschildRadius = 2.0 * value;
      blackhole.setRadius(params.schwarzschildRadius);
      accretionDisk.setRadius(params.schwarzschildRadius);
    },
    onSpinChange(value) {
      params.spinDirection = value >= 0 ? 1.0 : -1.0;
    },
    onLensingToggle(value) {
      postProcessing.setLensingEnabled(value);
      // Show 3D disk mesh only when lensing is off (fallback)
      accretionDisk.setVisible(!value);
    },
    onLensingStrength(value) {
      postProcessing.setLensingStrength(value);
    },
    onJetsToggle(value) {
      jets.setVisible(value);
    },
    onBloomChange(value) {
      postProcessing.setBloomStrength(value);
    },
  });

  // Handle resize
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    postProcessing.setSize(w, h);
  });

  // Animation loop
  const clock = new THREE.Clock();
  let elapsedTime = 0;

  function animate() {
    requestAnimationFrame(animate);

    const delta = clock.getDelta();
    if (!params.pause) {
      elapsedTime += delta * params.timeScale;
    }

    // Update components
    controls.update();
    blackhole.update(camera);

    // Update 3D disk only if visible (lensing off)
    if (!params.lensingEnabled) {
      accretionDisk.update(elapsedTime, delta, params);
    }

    if (jets.visible && !params.pause) {
      jets.update(elapsedTime);
    }

    // Render through post-processing pipeline
    // Passes elapsedTime and params so lensing shader can ray-march the disk
    postProcessing.render(elapsedTime, params);
  }

  animate();

  console.log('Black Hole Simulation initialized. Enjoy the view!');
}

init().catch(err => {
  console.error('Failed to initialize:', err);
  const errorDiv = document.createElement('div');
  errorDiv.style.cssText = 'color:white;padding:40px;font-family:monospace;';
  const h2 = document.createElement('h2');
  h2.textContent = 'Error initializing simulation';
  const p1 = document.createElement('p');
  p1.textContent = err.message;
  const p2 = document.createElement('p');
  p2.innerHTML = 'Make sure to serve this via a local HTTP server (e.g., <code>npx serve .</code>)';
  errorDiv.append(h2, p1, p2);
  document.body.replaceChildren(errorDiv);
});
