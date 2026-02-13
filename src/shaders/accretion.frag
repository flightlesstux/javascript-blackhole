uniform float time;
uniform float innerRadius;
uniform float outerRadius;
uniform float dopplerEnabled;
uniform float spinDirection;
uniform float colorTemp;

varying vec2 vUv;
varying float vRadius;
varying float vAngle;
varying vec3 vWorldPos;

// Simplex-like noise
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

vec3 temperatureToColor(float t) {
  // Map temperature to color: hot (blue-white) to cool (orange-red)
  vec3 hot = vec3(0.8, 0.9, 1.0);    // Blue-white
  vec3 mid = vec3(1.0, 0.7, 0.3);    // Orange
  vec3 cool = vec3(0.8, 0.2, 0.05);  // Deep red

  vec3 color;
  if (t > 0.5) {
    color = mix(mid, hot, (t - 0.5) * 2.0);
  } else {
    color = mix(cool, mid, t * 2.0);
  }
  return color;
}

void main() {
  float normalizedR = clamp((vRadius - innerRadius) / (outerRadius - innerRadius), 0.0, 1.0);

  // Temperature decreases with radius
  float temperature = mix(colorTemp, colorTemp * 0.2, pow(normalizedR, 0.6));

  // Keplerian orbital speed for animation
  float orbitalSpeed = 1.0 / pow(max(normalizedR * 0.8 + 0.2, 0.1), 1.5);
  float animAngle = vAngle + time * orbitalSpeed * 0.3 * spinDirection;

  // Multi-octave noise for turbulence
  float r = vRadius;
  float turbulence = 0.0;
  turbulence += snoise(vec3(cos(animAngle) * r * 0.5, sin(animAngle) * r * 0.5, time * 0.1)) * 0.5;
  turbulence += snoise(vec3(cos(animAngle * 2.0) * r, sin(animAngle * 2.0) * r, time * 0.15)) * 0.25;
  turbulence += snoise(vec3(cos(animAngle * 4.0) * r * 2.0, sin(animAngle * 4.0) * r * 2.0, time * 0.2)) * 0.125;

  // Spiral arm structure
  float spirals = sin(animAngle * 3.0 - normalizedR * 12.0 + time * 0.2) * 0.3 + 0.7;

  // Combine
  float density = spirals + turbulence * 0.4;
  density *= smoothstep(0.0, 0.15, normalizedR); // Fade at inner edge
  density *= smoothstep(1.0, 0.7, normalizedR);  // Fade at outer edge

  // Color from temperature
  vec3 color = temperatureToColor(temperature);

  // Doppler beaming
  if (dopplerEnabled > 0.5) {
    // Orbital velocity direction is tangential
    // v_los ∝ sin(angle) for edge-on view
    // The "approaching" side is brighter and bluer
    float vLos = sin(vAngle) * orbitalSpeed * 0.15;

    // Doppler factor: δ = 1 / γ(1 - v·cos(θ))
    // Simplified: brightness shift
    float dopplerShift = 1.0 + vLos * spinDirection;
    float dopplerBrightness = pow(max(dopplerShift, 0.1), 3.0); // relativistic beaming ∝ δ^3

    color *= dopplerBrightness;

    // Color shift: approaching = bluer, receding = redder
    color += vec3(-0.1, -0.05, 0.15) * vLos * spinDirection;
    color += vec3(0.15, -0.05, -0.1) * (-vLos * spinDirection);
  }

  // Emission intensity - brighter near center
  float emission = mix(3.0, 0.5, pow(normalizedR, 0.5));

  // Final color
  color *= density * emission;

  // Alpha based on density
  float alpha = clamp(density * 0.85, 0.0, 1.0);
  alpha *= smoothstep(0.0, 0.1, normalizedR);
  alpha *= smoothstep(1.0, 0.8, normalizedR);

  gl_FragColor = vec4(color, alpha);
}
