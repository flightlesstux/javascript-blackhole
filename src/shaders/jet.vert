attribute float size;
attribute float opacity;
attribute vec3 velocity;

uniform float time;

varying float vOpacity;
varying float vDist;

void main() {
  vOpacity = opacity;

  vec3 pos = position;
  vDist = length(pos.y);

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = size * (200.0 / -mvPosition.z);
  gl_Position = projectionMatrix * mvPosition;
}
