import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'https://cdn.jsdelivr.net/npm/lil-gui@0.19/+esm';

export function setupControls(camera, renderer, params, callbacks) {
  // Orbit controls
  const orbitControls = new OrbitControls(camera, renderer.domElement);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.05;
  orbitControls.minDistance = 5;
  orbitControls.maxDistance = 200;
  orbitControls.enablePan = true;
  orbitControls.autoRotate = false;
  orbitControls.autoRotateSpeed = 0.3;

  // GUI
  const gui = new GUI({ title: 'Black Hole Controls' });

  // Black Hole folder
  const bhFolder = gui.addFolder('Black Hole');
  bhFolder.add(params, 'mass', 0.5, 5.0, 0.1).name('Mass').onChange(callbacks.onMassChange);
  bhFolder.add(params, 'spin', -1.0, 1.0, 0.01).name('Spin').onChange(callbacks.onSpinChange);

  // Accretion Disk folder
  const diskFolder = gui.addFolder('Accretion Disk');
  diskFolder.add(params, 'colorTemp', 0.3, 1.0, 0.01).name('Temperature');
  diskFolder.add(params, 'dopplerEnabled').name('Doppler Effect');

  // Effects folder
  const fxFolder = gui.addFolder('Effects');
  fxFolder.add(params, 'lensingEnabled').name('Gravitational Lensing').onChange(callbacks.onLensingToggle);
  fxFolder.add(params, 'lensingStrength', 0.1, 3.0, 0.1).name('Lensing Strength').onChange(callbacks.onLensingStrength);
  fxFolder.add(params, 'jetsEnabled').name('Relativistic Jets').onChange(callbacks.onJetsToggle);
  fxFolder.add(params, 'bloomStrength', 0.0, 3.0, 0.1).name('Bloom').onChange(callbacks.onBloomChange);

  // Simulation folder
  const simFolder = gui.addFolder('Simulation');
  simFolder.add(params, 'timeScale', 0.0, 3.0, 0.1).name('Time Scale');
  simFolder.add(params, 'autoRotate').name('Auto Rotate').onChange(v => {
    orbitControls.autoRotate = v;
  });
  simFolder.add(params, 'pause').name('Paused');

  return {
    orbitControls,
    gui,
    update() {
      orbitControls.update();
    },
  };
}
