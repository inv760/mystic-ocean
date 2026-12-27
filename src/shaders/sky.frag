uniform float uTime;
uniform vec3 uSunDir;
varying vec3 vDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main() {
  vec3 r = normalize(vDir);
  float y = max(r.y, 0.0);
  vec3 col = mix(vec3(0.78, 0.84, 0.90), vec3(0.16, 0.40, 0.72), pow(y, 0.55));
  float s = max(dot(r, uSunDir), 0.0);
  col += vec3(1.0, 0.72, 0.40) * (pow(s, 8.0) * 0.35);
  vec2 uv = r.xz / (r.y + 0.18);
  float c = smoothstep(0.48, 0.80, fbm(uv * 1.6 + uTime * 0.006)) * smoothstep(0.0, 0.14, r.y);
  col = mix(col, vec3(1.0, 0.94, 0.88) + pow(s, 4.0) * 0.3, c * 0.85);
  col += vec3(1.0, 0.9, 0.7) * pow(s, 900.0) * 8.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
