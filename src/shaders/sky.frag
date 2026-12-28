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

// gambar langit siang diubah menjadi malam: biru tinta, awan kelabu, cakrawala kehijauan pucat
vec3 night(vec3 day) {
  float l = dot(day, vec3(0.3, 0.6, 0.1));
  return mix(vec3(0.0015, 0.0045, 0.011), vec3(0.05, 0.075, 0.095), pow(l, 2.6));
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

  col = night(col);
  // awan tipis gelap yang melintas
  float wisp = smoothstep(0.45, 0.82, fbm(vec2(az * 4.0 + uTime * 0.02, r.y * 22.0)));
  float high = smoothstep(0.7, 1.5, v);
  col = mix(col, vec3(0.0025, 0.006, 0.014), high);

  // bintang berkelip, tertutup awan
  vec2 cell = vec2(az * 140.0, r.y * 140.0);
  vec2 id = floor(cell);
  float seed = hash(id);
  float star = step(0.975, seed) * smoothstep(0.32, 0.0, length(fract(cell) - 0.5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.4));
  col += vec3(0.6, 0.7, 0.9) * star * (0.45 + 0.55 * sin(uTime * (1.0 + seed * 40.0) + seed * 90.0)) * smoothstep(0.03, 0.2, r.y) * (1.0 - wisp) * (1.0 - uEnv);

  col = mix(uHorizon, col, smoothstep(-0.015, 0.03, v));
  col = mix(col, vec3(0.004, 0.012, 0.022), uEnv * smoothstep(0.02, -0.25, r.y)); // pantulan dari bawah: laut

  // bulan pucat dengan lingkaran kabut
  vec3 side = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
  vec2 m = vec2(dot(r, side), dot(r, cross(side, uSunDir))) / 0.042;
  float s = max(dot(r, uSunDir), 0.0);
  float disc = (1.0 - smoothstep(0.92, 1.0, length(m))) * step(0.5, s);
  float crater = fbm(m * 2.6 + 11.0);
  vec3 moon = vec3(0.82, 0.88, 0.78) * (0.55 + 0.6 * crater) * (1.0 - 0.25 * dot(m, m));
  col = mix(col, moon, disc);
  col += vec3(0.16, 0.24, 0.22) * (pow(s, 900.0) * 0.8 + pow(s, 60.0) * 0.22) * (1.0 - disc);
  // awan lewat di depan bulan
  col = mix(col, vec3(0.012, 0.022, 0.034), wisp * 0.72 * smoothstep(0.02, 0.18, r.y));
  // kabut tebal merayap di cakrawala
  float fog = fbm(vec2(az * 7.0 - uTime * 0.015, r.y * 30.0));
  col = mix(col, uHorizon * 1.35, smoothstep(0.11, 0.0, r.y) * smoothstep(-0.02, 0.01, r.y) * smoothstep(0.3, 0.75, fog));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
