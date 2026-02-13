uniform sampler2D tScene;
uniform vec2 resolution;

// Camera
uniform mat4 invProjectionMatrix;
uniform mat4 invViewMatrix;
uniform mat4 uViewMatrix;
uniform mat4 projMatrix;
uniform vec3 uCameraPosition;

// Black hole
uniform float schwarzschildRadius;
uniform float lensingStrength;
uniform float enabled;

// Accretion disk
uniform float diskEnabled;
uniform float diskInnerRadius;
uniform float diskOuterRadius;
uniform float time;
uniform float dopplerEnabled;
uniform float spinDirection;
uniform float colorTemp;

varying vec2 vUv;

// ---- Simplex noise (for disk turbulence) ----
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

// ---- Disk color ----
vec3 temperatureToColor(float t) {
  vec3 hot  = vec3(0.8, 0.9, 1.0);
  vec3 mid  = vec3(1.0, 0.7, 0.3);
  vec3 cool = vec3(0.8, 0.2, 0.05);
  return t > 0.5 ? mix(mid, hot, (t - 0.5) * 2.0)
                  : mix(cool, mid, t * 2.0);
}

vec4 computeDiskColor(vec3 hitPos, float hitR) {
  float normalizedR = clamp(
    (hitR - diskInnerRadius) / (diskOuterRadius - diskInnerRadius), 0.0, 1.0);

  // Temperature: hotter near center
  float temperature = mix(colorTemp, colorTemp * 0.2, pow(normalizedR, 0.6));

  // Angle in disk plane (XZ)
  float angle = atan(hitPos.z, hitPos.x);

  // Keplerian orbital speed
  float orbitalSpeed = 1.0 / pow(max(normalizedR * 0.8 + 0.2, 0.1), 1.5);
  float animAngle = angle + time * orbitalSpeed * 0.3 * spinDirection;

  // Multi-octave noise turbulence
  float r = hitR;
  float turb = 0.0;
  turb += snoise(vec3(cos(animAngle)*r*0.5, sin(animAngle)*r*0.5, time*0.1)) * 0.5;
  turb += snoise(vec3(cos(animAngle*2.0)*r, sin(animAngle*2.0)*r, time*0.15)) * 0.25;
  turb += snoise(vec3(cos(animAngle*4.0)*r*2.0, sin(animAngle*4.0)*r*2.0, time*0.2)) * 0.125;

  // Spiral arms
  float spirals = sin(animAngle * 3.0 - normalizedR * 12.0 + time * 0.2) * 0.3 + 0.7;

  float density = spirals + turb * 0.4;
  density *= smoothstep(0.0, 0.15, normalizedR);
  density *= smoothstep(1.0, 0.7, normalizedR);

  vec3 color = temperatureToColor(temperature);

  // Doppler beaming
  if (dopplerEnabled > 0.5) {
    float vLos = sin(angle) * orbitalSpeed * 0.15;
    float dopplerShift = 1.0 + vLos * spinDirection;
    float dopplerBrightness = pow(max(dopplerShift, 0.1), 3.0);
    color *= dopplerBrightness;
    color += vec3(-0.1, -0.05, 0.15) * vLos * spinDirection;
    color += vec3(0.15, -0.05, -0.1) * (-vLos * spinDirection);
  }

  // Emission: brighter near center
  float emission = mix(3.0, 0.5, pow(normalizedR, 0.5));
  color *= density * emission;

  float alpha = clamp(density * 0.85, 0.0, 1.0);
  alpha *= smoothstep(0.0, 0.1, normalizedR);
  alpha *= smoothstep(1.0, 0.8, normalizedR);

  // Gravitational redshift: photons climbing out of the potential well lose energy
  float redshiftFactor = sqrt(1.0 - schwarzschildRadius / hitR);
  color *= redshiftFactor;

  return vec4(color, alpha);
}

// ---- Main ----
void main() {
  if (enabled < 0.5) {
    gl_FragColor = texture2D(tScene, vUv);
    return;
  }

  // Reconstruct camera ray for this fragment
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 clipPos = vec4(ndc, -1.0, 1.0);
  vec4 viewPos = invProjectionMatrix * clipPos;
  viewPos = vec4(viewPos.xyz / viewPos.w, 0.0);
  vec3 rayDir = normalize((invViewMatrix * viewPos).xyz);

  float Rs = schwarzschildRadius;

  // Ray march along Schwarzschild geodesic
  vec3 pos = uCameraPosition;
  vec3 vel = rayDir;

  // Adaptive step size based on distance
  bool captured = false;
  vec4 accumulatedDisk = vec4(0.0);

  // Disk plane with tilt matching the 3D mesh (0.15 radians around X axis)
  // Normal of tilted plane: rotating (0,1,0) by 0.15 rad around X gives (0, cos(0.15), sin(0.15))
  const float diskTilt = 0.15;
  vec3 diskNormal = vec3(0.0, cos(diskTilt), sin(diskTilt));
  float prevDist = dot(pos, diskNormal);

  const int MAX_STEPS = 256;

  for (int i = 0; i < MAX_STEPS; i++) {
    float r = length(pos);

    // Captured by event horizon
    if (r < Rs * 0.5) {
      captured = true;
      break;
    }

    // Escaped to star sphere
    if (r > 500.0) break;

    // Adaptive step size: smaller near the black hole for accuracy
    float stepScale = clamp(r * 0.1, 0.15, 2.0);

    // Schwarzschild geodesic acceleration
    // For photons: a = -1.5 * Rs * L² / r⁵ * pos
    vec3 angMom = cross(pos, vel);
    float L2 = dot(angMom, angMom);
    vec3 accel = -1.5 * Rs * lensingStrength * L2 / (r * r * r * r * r) * pos;

    vel += accel * stepScale;
    // Re-normalize velocity to keep it "light-like" (constant speed)
    vel = normalize(vel);

    vec3 prevPos = pos;
    pos += vel * stepScale;

    // Check disk plane intersection (tilted plane crossing)
    if (diskEnabled > 0.5) {
      float currDist = dot(pos, diskNormal);
      if (prevDist * currDist < 0.0) {
        // Interpolate to find disk hit point
        float t = abs(prevDist) / (abs(prevDist) + abs(currDist));
        vec3 hitPos = mix(prevPos, pos, t);
        float hitR = length(hitPos);

        if (hitR > diskInnerRadius && hitR < diskOuterRadius) {
          vec4 dColor = computeDiskColor(hitPos, hitR);

          // Composite with alpha blending (front-to-back)
          float a = dColor.a * (1.0 - accumulatedDisk.a);
          accumulatedDisk.rgb += dColor.rgb * a;
          accumulatedDisk.a += a;
        }
      }
      prevDist = currDist;
    }
  }

  vec4 finalColor;

  if (captured) {
    // Black - swallowed by the black hole
    finalColor = vec4(0.0, 0.0, 0.0, 1.0);
  } else {
    // Ray escaped - sample background stars
    // Project the final position back to screen UV
    vec4 clipFinal = projMatrix * uViewMatrix * vec4(pos, 1.0);
    vec2 escapedUV = clipFinal.xy / clipFinal.w * 0.5 + 0.5;

    // Only sample if within valid screen bounds
    vec4 bgColor = vec4(0.0, 0.0, 0.0, 1.0);
    if (escapedUV.x >= 0.0 && escapedUV.x <= 1.0 &&
        escapedUV.y >= 0.0 && escapedUV.y <= 1.0) {
      bgColor = texture2D(tScene, escapedUV);
    }

    // Einstein ring brightening
    vec3 toBH = -uCameraPosition;
    float impactParam = length(cross(rayDir, toBH)) / length(toBH);
    float ringBright = 1.0 + 0.8 * smoothstep(Rs * 4.0, Rs * 1.8, impactParam * length(toBH));
    bgColor.rgb *= ringBright;

    finalColor = bgColor;
  }

  // Composite disk color over background
  finalColor.rgb = accumulatedDisk.rgb + finalColor.rgb * (1.0 - accumulatedDisk.a);

  gl_FragColor = finalColor;
}
