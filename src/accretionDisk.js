import * as THREE from 'three';

export async function createAccretionDisk(scene, params) {
  // Load shaders
  const [vertSrc, fragSrc] = await Promise.all([
    fetch('src/shaders/accretion.vert').then(r => r.text()),
    fetch('src/shaders/accretion.frag').then(r => r.text()),
  ]);

  const innerRadius = params.schwarzschildRadius * 3;
  const outerRadius = params.schwarzschildRadius * 15;

  // Create a flat ring geometry
  const geometry = new THREE.RingGeometry(innerRadius, outerRadius, 256, 64);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      innerRadius: { value: innerRadius },
      outerRadius: { value: outerRadius },
      dopplerEnabled: { value: 1.0 },
      spinDirection: { value: 1.0 },
      colorTemp: { value: 0.85 },
    },
    vertexShader: vertSrc,
    fragmentShader: fragSrc,
    side: THREE.DoubleSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const disk = new THREE.Mesh(geometry, material);
  disk.rotation.x = -Math.PI / 2; // Lay flat in XZ plane
  disk.name = 'accretionDisk';
  scene.add(disk);

  // Slight tilt for visual interest
  disk.rotation.x = -Math.PI / 2 + 0.15;

  return {
    mesh: disk,
    material,
    update(time, deltaTime, params) {
      material.uniforms.time.value = time;
      material.uniforms.dopplerEnabled.value = params.dopplerEnabled ? 1.0 : 0.0;
      material.uniforms.spinDirection.value = params.spinDirection;
      material.uniforms.colorTemp.value = params.colorTemp;
    },
    setRadius(Rs) {
      const newInner = Rs * 3;
      const newOuter = Rs * 15;
      material.uniforms.innerRadius.value = newInner;
      material.uniforms.outerRadius.value = newOuter;

      // Recreate geometry
      disk.geometry.dispose();
      disk.geometry = new THREE.RingGeometry(newInner, newOuter, 256, 64);
    }
  };
}
