import * as THREE from 'three';

export function createStarfield(scene) {
  const count = 15000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  // Stellar classification colors
  const starColors = [
    new THREE.Color(0.6, 0.7, 1.0),   // O - blue
    new THREE.Color(0.7, 0.8, 1.0),   // B - blue-white
    new THREE.Color(1.0, 1.0, 1.0),   // A - white
    new THREE.Color(1.0, 1.0, 0.8),   // F - yellow-white
    new THREE.Color(1.0, 0.95, 0.6),  // G - yellow
    new THREE.Color(1.0, 0.7, 0.4),   // K - orange
    new THREE.Color(1.0, 0.5, 0.3),   // M - red
  ];

  const radius = 500;

  for (let i = 0; i < count; i++) {
    // Distribute on a sphere
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.sin(phi) * Math.sin(theta);
    const z = radius * Math.cos(phi);

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    // Weighted color selection (more cool stars than hot)
    const colorIdx = Math.min(
      Math.floor(Math.pow(Math.random(), 0.5) * starColors.length),
      starColors.length - 1
    );
    const color = starColors[colorIdx];
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;

    // Varied sizes
    sizes[i] = 0.5 + Math.pow(Math.random(), 3) * 3.0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: `
      attribute float size;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * (300.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float alpha = smoothstep(0.5, 0.1, d) * 0.9;
        gl_FragColor = vec4(vColor * 1.2, alpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const stars = new THREE.Points(geometry, material);
  stars.name = 'starfield';
  scene.add(stars);

  return stars;
}
