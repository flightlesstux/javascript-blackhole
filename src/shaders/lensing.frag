uniform sampler2D tScene;
uniform vec2 resolution;
uniform vec3 bhScreenPos;   // black hole position in NDC (0-1)
uniform float bhScreenRadius; // apparent Schwarzschild radius in screen space
uniform float lensingStrength;
uniform float enabled;

varying vec2 vUv;

void main() {
  if (enabled < 0.5) {
    gl_FragColor = texture2D(tScene, vUv);
    return;
  }

  vec2 uv = vUv;
  vec2 aspect = vec2(resolution.x / resolution.y, 1.0);

  // Vector from pixel to black hole center in aspect-corrected space
  vec2 toBH = (bhScreenPos.xy - uv) * aspect;
  float dist = length(toBH);
  vec2 dir = dist > 0.0001 ? toBH / dist : vec2(0.0);

  // Schwarzschild radius in screen space
  float Rs = bhScreenRadius;

  // Photon sphere at r = 1.5 Rs, capture radius = Rs * sqrt(27)/2 ≈ 2.598 Rs
  float captureRadius = Rs * 2.598;

  // Impact parameter
  float b = dist;

  if (b < captureRadius * 0.4) {
    // Inside event horizon - pure black
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // Gravitational deflection: approximate Schwarzschild deflection
  // deflection angle ~ 2Rs / b for weak field, stronger near photon sphere
  float deflection = lensingStrength * 2.0 * Rs / (b + 0.001);

  // Add higher-order correction near photon sphere
  float x = Rs / (b + 0.001);
  deflection += lensingStrength * 3.75 * Rs * x * x / (b + 0.001);

  // Apply deflection - shift UV toward the black hole
  vec2 deflectedUV = uv + dir * deflection / aspect;

  // Clamp to valid range
  deflectedUV = clamp(deflectedUV, 0.0, 1.0);

  // Einstein ring brightening near photon sphere
  float ringFactor = 1.0 + 0.5 * smoothstep(captureRadius * 1.5, captureRadius * 0.6, b);

  vec4 color = texture2D(tScene, deflectedUV);
  color.rgb *= ringFactor;

  // Darken near capture radius for smooth transition
  float fade = smoothstep(captureRadius * 0.4, captureRadius * 0.8, b);
  color.rgb *= fade;

  gl_FragColor = color;
}
