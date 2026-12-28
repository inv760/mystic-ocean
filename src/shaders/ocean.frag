uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec4 uBoat;      // x, z, heading, kecepatan
uniform vec4 uRipple;    // x, z, umur (detik), kekuatan
uniform int uDetail;     // jumlah oktaf normal map prosedural
uniform sampler2D uSky;
uniform float uSunAz;
uniform float uSunU;
uniform sampler2D uMirror;
uniform float uMirrorOn;
uniform vec2 uRes;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vCrest;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

float ripples(vec2 p) {
  float h = 0.0, amp = 0.5, freq = 0.7;
  for (int i = 0; i < 5; i++) {
    if (i >= uDetail) break;
    float a = float(i) * 2.4;
    vec2 flow = vec2(cos(a), sin(a)) * uTime * 0.6;
    h += amp * noise(p * freq + flow);
    amp *= 0.55;
    freq *= 2.1;
  }
  return h;
}

// Lebar lambung kapal di garis air, dari haluan (-5.5) ke buritan (+5.5)
float hullHalfWidth(float z) {
  float w[12] = float[12](0.0, 0.55, 1.35, 1.75, 1.98, 2.08, 2.1, 2.07, 2.0, 1.85, 1.6, 0.9);
  float u = z / 1.2727 + 5.5; // kapal 14 m
  if (u <= 0.0 || u >= 11.0) return 0.0;
  int i = int(u);
  return mix(w[i], w[i + 1], fract(u)) * 1.2727;
}

// gambar langit siang diubah menjadi malam: biru tinta, awan kelabu, cakrawala kehijauan pucat
vec3 night(vec3 day) {
  float l = dot(day, vec3(0.3, 0.6, 0.1));
  return mix(vec3(0.0015, 0.0045, 0.011), vec3(0.05, 0.075, 0.095), pow(l, 2.6));
}

vec3 sky(vec3 r) {
  float y = max(r.y, 0.0);
  float az = atan(r.x, -r.z);
  float v = asin(clamp(y, 0.0, 1.0)) / 0.40;
  // pantulan gambar langit yang sama: awan dan pulau ikut terlihat di air
  vec3 col = texture2D(uSky, vec2(fract(uSunU + (az - uSunAz) / 6.2831853), clamp(v, 0.01, 0.99))).rgb;
  col = mix(night(col), uZenith, smoothstep(0.6, 1.5, v));
  float s = max(dot(r, uSunDir), 0.0);
  return col + vec3(0.35, 0.5, 0.48) * (pow(s, 40.0) * 0.22);
}

// lebar lambung di suatu titik dunia; >0 bila titik berada di bawah jejak kapal
float underHull(vec2 p, float grow) {
  vec2 rel = p - uBoat.xy;
  float cs = cos(uBoat.z), sn = sin(uBoat.z);
  vec2 local = vec2(cs * rel.x - sn * rel.y, sn * rel.x + cs * rel.y);
  float w = hullHalfWidth(local.y);
  return w > 0.0 ? 1.0 - smoothstep(w - 0.2, w + grow, abs(local.x)) : 0.0;
}

void main() {
  // Lambung perahu dalam koordinat lokal: air di dalamnya tidak digambar
  vec2 rel = vWorld.xz - uBoat.xy;
  float cs = cos(uBoat.z), sn = sin(uBoat.z);
  vec2 local = vec2(cs * rel.x - sn * rel.y, sn * rel.x + cs * rel.y);
  float half_w = hullHalfWidth(local.y);
  if (abs(local.x) < half_w * 0.84) discard;

  float dist = distance(cameraPosition, vWorld);
  float e = 0.12;
  float h0 = ripples(vWorld.xz);
  float hx = ripples(vWorld.xz + vec2(e, 0.0));
  float hz = ripples(vWorld.xz + vec2(0.0, e));
  float strength = 0.9 / (1.0 + dist * 0.035);

  // Riak melingkar dan jejak di sekitar perahu
  float r = length(vec2(local.x, local.y * 0.42));
  float ring = sin(r * 9.0 - uTime * 5.0) * exp(-max(r - 2.9, 0.0) * 1.4);
  vec2 radial = normalize(rel + 1e-4) * ring * 0.08;

  // Riak menyebar di titik jatuhnya umpan / lompatan
  vec2 away = vWorld.xz - uRipple.xy;
  float rd = length(away);
  float front = rd - uRipple.z * 1.8;
  radial += away / (rd + 1e-4) * sin(front * 8.0) * exp(-front * front * 1.5) * exp(-uRipple.z * 0.7) * uRipple.w * 0.35;

  vec3 n = normalize(vNormalW + vec3((h0 - hx) / e * strength + radial.x, 0.0,
                                     (h0 - hz) / e * strength + radial.y));
  vec3 v = normalize(cameraPosition - vWorld);
  float ndv = max(dot(n, v), 0.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);

  vec3 rr = reflect(-v, n);
  rr.y = abs(rr.y);
  vec3 reflected = sky(rr);
  if (uMirrorOn > 0.5) {
    // pantulan kapal, terdistorsi oleh gelombang
    vec2 suv = gl_FragCoord.xy / uRes;
    vec4 m = texture2D(uMirror, vec2(suv.x, 1.0 - suv.y) + n.xz * vec2(0.05, 0.09));
    reflected = mix(reflected, m.rgb, m.a * 0.9);
    fresnel = max(fresnel, m.a * 0.22);
  }
  // Warna badan air: makin curam pandangan dan makin tinggi puncak, makin toska
  float scatter = clamp(0.35 + vCrest * 0.55, 0.0, 1.0) * (0.35 + 0.65 * max(dot(v.xz, -uSunDir.xz), 0.0));
  vec3 body = mix(uDeep, uShallow, clamp(scatter + ndv * 0.18, 0.0, 1.0));
  // kedalaman tidak merata: petak laut dalam dan dangkal yang bergerak pelan
  float patchy = noise(vWorld.xz * 0.017 + uTime * 0.008) * 0.65 + noise(vWorld.xz * 0.055 - uTime * 0.014) * 0.35;
  body *= 0.68 + patchy * 0.6;
  // hamburan cahaya di punggung gelombang yang menghadap matahari
  body += vec3(0.0, 0.012, 0.013) * pow(max(dot(v.xz, -normalize(uSunDir.xz)), 0.0), 3.0) * smoothstep(0.1, 0.9, vCrest);
  // bayangan awan
  float cloud = smoothstep(0.52, 0.8, noise(vWorld.xz * 0.011 + vec2(uTime * 0.018, 3.0)));
  body *= 1.0 - cloud * 0.28;
  // bayangan kapal di air (searah matahari) dan gelap di tepi lambung
  float shade = max(underHull(vWorld.xz + uSunDir.xz * 3.2, 1.6) * 0.55, underHull(vWorld.xz, 0.9) * 0.45);
  body *= 1.0 - shade;
  reflected *= 1.0 - shade * 0.35;
  vec3 col = mix(body, reflected, fresnel);

  vec3 hv = normalize(uSunDir + v);
  col += vec3(0.55, 0.72, 0.75) * (pow(max(dot(n, hv), 0.0), 320.0) * 1.8 + pow(max(dot(n, hv), 0.0), 60.0) * 0.06) * (1.0 - shade * 1.6) * (1.0 - cloud * 0.5);

  // Buih di puncak gelombang, tepi lambung, dan jejak buritan
  float fn = noise(vWorld.xz * 3.5 + uTime * 0.4) * noise(vWorld.xz * 9.0 - uTime * 0.7);
  float crest = smoothstep(0.45, 1.05, vCrest);
  float edge = half_w > 0.0 ? 1.0 - smoothstep(0.0, 0.35, abs(local.x) - half_w * 0.84) : 0.0;
  float behind = local.y - 6.9;
  float wake = behind > 0.0
    ? (1.0 - smoothstep(0.8, 2.4 + behind * 0.25, abs(local.x))) * exp(-behind * 0.18)
    : 0.0;
  float foam = clamp((crest + edge * 0.5 + wake * clamp(abs(uBoat.w) / 3.0, 0.0, 1.0)) * smoothstep(0.12, 0.5, fn) * 2.0, 0.0, 1.0);
  col = mix(col, vec3(0.11, 0.17, 0.2), foam);

  // Transparan saat dilihat tegak lurus
  float alpha = max(mix(0.96, 1.0, pow(1.0 - ndv, 2.0)), foam);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  // kabut ke warna cakrawala langit (setelah tonemapping agar menyatu dengan gambar)
  float haze = 1.0 - exp(-max(dist - 25.0, 0.0) * 0.0042);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon, haze);
  gl_FragColor.a = mix(gl_FragColor.a, 1.0, haze);
  #include <colorspace_fragment>
}
