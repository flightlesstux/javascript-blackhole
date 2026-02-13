import * as THREE from 'three';

export function createBlackHole(scene, params) {
  const group = new THREE.Group();
  group.name = 'blackhole';

  // Event horizon - pure black sphere
  const ehGeometry = new THREE.SphereGeometry(params.schwarzschildRadius, 64, 64);
  const ehMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.FrontSide,
  });
  const eventHorizon = new THREE.Mesh(ehGeometry, ehMaterial);
  eventHorizon.name = 'eventHorizon';
  group.add(eventHorizon);

  // Photon sphere glow ring (Fresnel-like rim)
  const photonRadius = params.schwarzschildRadius * 1.5;
  const glowGeometry = new THREE.SphereGeometry(photonRadius, 64, 64);
  const glowMaterial = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(0.3, 0.3, 0.5) },
      viewVector: { value: new THREE.Vector3() },
    },
    vertexShader: `
      uniform vec3 viewVector;
      varying float vIntensity;
      void main() {
        vec3 vNormal = normalize(normalMatrix * normal);
        vec3 vNormel = normalize(normalMatrix * viewVector);
        vIntensity = pow(1.0 - abs(dot(vNormal, vNormel)), 3.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      varying float vIntensity;
      void main() {
        vec3 color = glowColor * vIntensity * 1.5;
        float alpha = vIntensity * 0.6;
        gl_FragColor = vec4(color, alpha);
      }
    `,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const glow = new THREE.Mesh(glowGeometry, glowMaterial);
  glow.name = 'photonSphereGlow';
  group.add(glow);

  scene.add(group);

  return {
    group,
    eventHorizon,
    glow,
    glowMaterial,
    update(camera) {
      glowMaterial.uniforms.viewVector.value = camera.position.clone().sub(group.position).normalize();
    },
    setRadius(r) {
      eventHorizon.scale.setScalar(r / params.schwarzschildRadius);
      glow.scale.setScalar(r / params.schwarzschildRadius);
    }
  };
}
