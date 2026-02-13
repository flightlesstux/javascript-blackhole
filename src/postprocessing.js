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

  // Pass 1: Render scene (stars + event horizon only, disk is ray-marched)
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Pass 2: Gravitational lensing + ray-marched accretion disk
  const lensingShader = {
    uniforms: {
      tDiffuse: { value: null },
      tScene: { value: null },
      resolution: { value: new THREE.Vector2(
        window.innerWidth * Math.min(window.devicePixelRatio, 2),
        window.innerHeight * Math.min(window.devicePixelRatio, 2)
      ) },

      // Camera matrices (updated per frame)
      invProjectionMatrix: { value: new THREE.Matrix4() },
      invViewMatrix: { value: new THREE.Matrix4() },
      uViewMatrix: { value: new THREE.Matrix4() },
      projMatrix: { value: new THREE.Matrix4() },
      uCameraPosition: { value: new THREE.Vector3() },

      // Black hole
      schwarzschildRadius: { value: params.schwarzschildRadius },
      lensingStrength: { value: 1.0 },
      enabled: { value: 1.0 },

      // Accretion disk (ray-marched in shader)
      diskEnabled: { value: 1.0 },
      diskInnerRadius: { value: params.schwarzschildRadius * 3 },
      diskOuterRadius: { value: params.schwarzschildRadius * 15 },
      time: { value: 0 },
      dopplerEnabled: { value: 1.0 },
      spinDirection: { value: 1.0 },
      colorTemp: { value: 0.85 },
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

  // Reusable matrix for inverse computation
  const _invProjMatrix = new THREE.Matrix4();
  const _invViewMatrix = new THREE.Matrix4();

  function updateCameraUniforms(camera) {
    // Inverse matrices for ray reconstruction
    _invProjMatrix.copy(camera.projectionMatrix).invert();
    _invViewMatrix.copy(camera.matrixWorld); // matrixWorld IS the inverse view matrix

    lensingPass.uniforms.invProjectionMatrix.value.copy(_invProjMatrix);
    lensingPass.uniforms.invViewMatrix.value.copy(_invViewMatrix);
    lensingPass.uniforms.uViewMatrix.value.copy(camera.matrixWorldInverse);
    lensingPass.uniforms.projMatrix.value.copy(camera.projectionMatrix);
    lensingPass.uniforms.uCameraPosition.value.copy(camera.position);
  }

  return {
    composer,
    lensingPass,
    bloomPass,
    render(time, params) {
      updateCameraUniforms(camera);

      // Update disk params every frame
      const u = lensingPass.uniforms;
      u.time.value = time;
      u.schwarzschildRadius.value = params.schwarzschildRadius;
      u.diskInnerRadius.value = params.schwarzschildRadius * 3;
      u.diskOuterRadius.value = params.schwarzschildRadius * 15;
      u.dopplerEnabled.value = params.dopplerEnabled ? 1.0 : 0.0;
      u.spinDirection.value = params.spinDirection;
      u.colorTemp.value = params.colorTemp;
      u.diskEnabled.value = params.lensingEnabled ? 1.0 : 0.0;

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
