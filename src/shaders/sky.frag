uniform float uTime;
uniform sampler2D uSky;
uniform float uSunAz;   // azimut matahari di dunia
uniform float uSunU;    // posisi matahari pada panorama (0..1)
uniform float uShift;   // paralaks tambahan dari gyro
uniform vec3 uSunDir;
uniform vec3 uHorizon;
uniform vec3 uZenith;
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
  float v = asin(clamp(r.y, -1.0, 1.0)) / 0.40; // 0 = cakrawala, 1 = tepi atas gambar

  // awan bergerak halus: distorsi kecil di bagian atas (pulau di bawah tetap diam)
  float air = smoothstep(0.16, 0.34, v);
  vec2 warp = vec2(noise(vec2(u * 90.0 + uTime * 0.11, v * 9.0)),
                   noise(vec2(u * 90.0 - uTime * 0.08, v * 9.0 + 7.0))) - 0.5;
  vec3 col = texture2D(uSky, vec2(fract(u) + warp.x * 0.0022 * air, clamp(v + warp.y * 0.012 * air, 0.004, 0.996))).rgb;

  // lapisan awan tipis yang melintas
  float wisp = smoothstep(0.52, 0.82, fbm(vec2(az * 5.0 + uTime * 0.025, r.y * 26.0)));
  col = mix(col, vec3(1.0), wisp * 0.22 * air * (1.0 - smoothstep(0.7, 1.2, v)));

  col = mix(col, uZenith, smoothstep(0.82, 1.6, v));
  col = mix(uHorizon, col, smoothstep(-0.015, 0.012, v));

  col = mix(col, vec3(0.035, 0.12, 0.19), uEnv * smoothstep(0.02, -0.25, r.y)); // pantulan dari bawah: laut
  float s = max(dot(r, uSunDir), 0.0);
  float pulse = 0.88 + 0.12 * sin(uTime * 0.9);
  float a = atan(r.y - uSunDir.y, az - uSunAz);
  float rays = noise(vec2(a * 7.0, uTime * 0.25)) * pow(s, 60.0);
  col += vec3(1.0, 0.93, 0.76) * (pow(s, 250.0) * 0.28 * pulse + rays * 0.16);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
