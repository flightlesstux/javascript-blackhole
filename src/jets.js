import * as THREE from 'three';

export async function createJets(scene, params) {
  const [vertSrc, fragSrc] = await Promise.all([
    fetch('src/shaders/jet.vert').then(r => r.text()),
    fetch('src/shaders/jet.frag').then(r => r.text()),
  ]);

  const particleCount = 3000;
  const jetLength = params.schwarzschildRadius * 40;
  const coneAngle = 0.08; // Narrow cone

  function createJetGeometry(direction) {
    const positions = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    const opacities = new Float32Array(particleCount);
    const velocities = new Float32Array(particleCount * 3);
    const offsets = new Float32Array(particleCount); // for animation

    for (let i = 0; i < particleCount; i++) {
      // Distance along jet axis (biased toward base)
      const t = Math.pow(Math.random(), 0.7);
      const dist = t * jetLength;

      // Conical spread increases with distance
      const spread = dist * coneAngle;
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * spread;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = dist * direction;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      // Larger particles near base, smaller at tip
      sizes[i] = (1.0 - t * 0.7) * 2.5 + Math.random() * 0.5;

      // Opacity fades with distance
      opacities[i] = (1.0 - t) * 0.8 * (0.5 + Math.random() * 0.5);

      // Velocity (mostly along axis)
      velocities[i * 3] = (Math.random() - 0.5) * 0.5;
      velocities[i * 3 + 1] = direction * (0.8 + Math.random() * 0.2);
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.5;

      offsets[i] = Math.random() * jetLength;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));

    return { geometry, positions, velocities, opacities, offsets, sizes };
  }

  const topData = createJetGeometry(1);
  const bottomData = createJetGeometry(-1);

  function createJetMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
      },
      vertexShader: vertSrc,
      fragmentShader: fragSrc,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  const topMaterial = createJetMaterial();
  const bottomMaterial = createJetMaterial();

  const topJet = new THREE.Points(topData.geometry, topMaterial);
  const bottomJet = new THREE.Points(bottomData.geometry, bottomMaterial);

  topJet.name = 'jetTop';
  bottomJet.name = 'jetBottom';

  const group = new THREE.Group();
  group.name = 'jets';
  group.add(topJet);
  group.add(bottomJet);
  scene.add(group);

  // Match accretion disk tilt
  group.rotation.x = 0.15;

  return {
    group,
    visible: true,
    update(time) {
      topMaterial.uniforms.time.value = time;
      bottomMaterial.uniforms.time.value = time;

      // Animate particles along jet
      [topData, bottomData].forEach((data, jetIdx) => {
        const dir = jetIdx === 0 ? 1 : -1;
        const posAttr = data.geometry.getAttribute('position');
        const positions = posAttr.array;

        for (let i = 0; i < particleCount; i++) {
          // Move along jet axis
          positions[i * 3 + 1] += dir * 0.5;

          // Reset if past jet length
          if (Math.abs(positions[i * 3 + 1]) > jetLength) {
            const spread = params.schwarzschildRadius * coneAngle * 2;
            const angle = Math.random() * Math.PI * 2;
            const r = Math.random() * spread;
            positions[i * 3] = Math.cos(angle) * r;
            positions[i * 3 + 1] = dir * params.schwarzschildRadius * 2;
            positions[i * 3 + 2] = Math.sin(angle) * r;
          }

          // Add slight wobble
          positions[i * 3] += (Math.random() - 0.5) * 0.02;
          positions[i * 3 + 2] += (Math.random() - 0.5) * 0.02;
        }
        posAttr.needsUpdate = true;
      });
    },
    setVisible(v) {
      group.visible = v;
      this.visible = v;
    }
  };
}
