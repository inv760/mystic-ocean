uniform float uTime;
uniform sampler2D uSky;
uniform float uSunAz;   // azimut matahari di dunia
uniform float uSunU;    // posisi matahari pada panorama (0..1)
uniform float uShift;   // paralaks tambahan dari gyro
uniform vec3 uSunDir;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform float uSkyV;    // tinggi gambar dalam radian
uniform float uEnv;      // 1 saat dipakai sebagai peta lingkungan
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
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main() {
  vec3 r = normalize(vDir);
  float az = atan(r.x, -r.z);
  float u = uSunU + (az - uSunAz) / 6.2831853 + uShift;
  float v = asin(clamp(r.y, -1.0, 1.0)) / uSkyV; // 0 = cakrawala, 1 = tepi atas gambar

  vec3 col = texture2D(uSky, vec2(fract(u), clamp(v, 0.004, 0.996))).rgb;
  col = mix(col, uZenith, smoothstep(0.86, 1.5, v));
  // kabut merayap di atas air
  float fog = fbm(vec2(az * 6.0 + uTime * 0.03, r.y * 24.0 - uTime * 0.01));
  col = mix(col, uHorizon * 1.15, smoothstep(0.13, 0.0, r.y) * smoothstep(0.25, 0.8, fog) * 0.75);
  col = mix(uHorizon, col, smoothstep(-0.015, 0.02, v));
  col = mix(col, vec3(0.006, 0.012, 0.012), uEnv * smoothstep(0.02, -0.25, r.y)); // pantulan dari bawah: air keruh
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
