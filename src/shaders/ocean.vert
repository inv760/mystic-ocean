uniform float uTime;
uniform vec4 uWaves[6];
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vCrest;

void main() {
  vec3 base = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 p = base;
  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  // Gelombang diredam di kejauhan agar tidak bergerigi
  float fade = 1.0 - smoothstep(70.0, 220.0, distance(base.xz, cameraPosition.xz));
  for (int i = 0; i < 6; i++) {
    vec2 d = normalize(uWaves[i].xy);
    float steep = uWaves[i].z * fade;
    float k = 6.2831853 / uWaves[i].w;
    float c = sqrt(9.8 / k);
    float f = k * (dot(d, base.xz) - c * uTime);
    float a = steep / k;
    float s = sin(f), co = cos(f);
    p += vec3(d.x * a * co, a * s, d.y * a * co);
    tangent += vec3(-d.x * d.x * steep * s, d.x * steep * co, -d.x * d.y * steep * s);
    binormal += vec3(-d.x * d.y * steep * s, d.y * steep * co, -d.y * d.y * steep * s);
  }
  vNormalW = normalize(cross(binormal, tangent));
  vWorld = p;
  vCrest = p.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
