import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export async function createPostProcessing(renderer, scene, camera, params) {
  const [vertSrc, fragSrc] = await Promise.all([
    fetch('src/shaders/lensing.vert').then(r => r.text()),
    fetch('src/shaders/lensing.frag').then(r => r.text()),
  ]);

  const composer = new EffectComposer(renderer);

  // Pass 1: Render scene
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Pass 2: Gravitational lensing
  const lensingShader = {
    uniforms: {
      tDiffuse: { value: null },
      tScene: { value: null },
      resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      bhScreenPos: { value: new THREE.Vector3(0.5, 0.5, 0) },
      bhScreenRadius: { value: 0.05 },
      lensingStrength: { value: 1.0 },
      enabled: { value: 1.0 },
    },
    vertexShader: vertSrc,
    fragmentShader: fragSrc,
  };

  const lensingPass = new ShaderPass(lensingShader);
  lensingPass.uniforms.tScene = lensingPass.uniforms.tDiffuse;
  composer.addPass(lensingPass);

  // Pass 3: Bloom for glow effects
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    1.2,   // strength
    0.4,   // radius
    0.85   // threshold
  );
  composer.addPass(bloomPass);

  // Project black hole position to screen space
  const bhWorldPos = new THREE.Vector3(0, 0, 0);
  const projectedPos = new THREE.Vector3();

  function updateBHScreenPos(camera) {
    projectedPos.copy(bhWorldPos);
    projectedPos.project(camera);

    // Convert from NDC [-1,1] to UV [0,1]
    lensingPass.uniforms.bhScreenPos.value.set(
      (projectedPos.x + 1) / 2,
      (projectedPos.y + 1) / 2,
      projectedPos.z
    );

    // Calculate apparent screen radius of Schwarzschild radius
    // Use a point at the edge of the event horizon
    const edgePoint = new THREE.Vector3(params.schwarzschildRadius, 0, 0);
    edgePoint.project(camera);
    const edgeScreen = (edgePoint.x + 1) / 2;
    const centerScreen = (projectedPos.x + 1) / 2;
    const screenRadius = Math.abs(edgeScreen - centerScreen);

    lensingPass.uniforms.bhScreenRadius.value = screenRadius;
  }

  return {
    composer,
    lensingPass,
    bloomPass,
    render() {
      updateBHScreenPos(camera);
      composer.render();
    },
    setSize(w, h) {
      composer.setSize(w, h);
      lensingPass.uniforms.resolution.value.set(w, h);
      bloomPass.resolution.set(w, h);
    },
    setLensingEnabled(enabled) {
      lensingPass.uniforms.enabled.value = enabled ? 1.0 : 0.0;
    },
    setLensingStrength(s) {
      lensingPass.uniforms.lensingStrength.value = s;
    },
    setBloomStrength(s) {
      bloomPass.strength = s;
    },
    setBloomThreshold(t) {
      bloomPass.threshold = t;
    },
  };
}
