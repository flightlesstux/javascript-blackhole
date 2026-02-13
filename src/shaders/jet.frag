varying float vOpacity;
varying float vDist;

void main() {
  // Soft circular point
  float d = length(gl_PointCoord - vec2(0.5));
  if (d > 0.5) discard;

  float alpha = smoothstep(0.5, 0.1, d) * vOpacity;

  // Blue-white color, fading to transparent with distance
  vec3 coreColor = vec3(0.6, 0.7, 1.0);
  vec3 outerColor = vec3(0.3, 0.4, 0.9);
  vec3 color = mix(coreColor, outerColor, smoothstep(0.0, 0.3, d));

  gl_FragColor = vec4(color * 1.5, alpha);
}
