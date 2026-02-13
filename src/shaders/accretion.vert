uniform float time;
uniform float innerRadius;
uniform float outerRadius;

varying vec2 vUv;
varying float vRadius;
varying float vAngle;
varying vec3 vWorldPos;

void main() {
  vUv = uv;

  // Get position in disk plane
  vec3 pos = position;
  vWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;

  // Calculate radius and angle from center
  vRadius = length(pos.xz);
  vAngle = atan(pos.z, pos.x);

  // Keplerian orbital velocity: v ∝ r^(-1/2)
  // Angular velocity ω ∝ r^(-3/2)
  float normalizedR = (vRadius - innerRadius) / (outerRadius - innerRadius);
  float orbitalSpeed = 1.0 / (pow(max(normalizedR, 0.01), 1.5));

  // No vertex displacement - animation is in fragment shader
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
