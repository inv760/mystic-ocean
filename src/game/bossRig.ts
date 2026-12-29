// Gerak boss: tentakel, capit, kaki, lengan, rahang, dan ekor dibengkokkan di vertex shader
// menurut letak vertex pada model (kepala -z, panjang terbesar = 1).
import * as THREE from 'three';

export interface BossUniforms { uT: { value: number }; uRage: { value: number }; uLimp: { value: number } }

const COMMON = `
uniform float uT, uRage, uLimp;
vec2 turn2(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
`;

const PARTS: Record<string, string> = {
  boss_kelopak: `
    float r = length(p.xy);
    float ang = atan(p.y, p.x);
    // tentakel di sekeliling kepala mencambuk
    float w = smoothstep(0.13, 0.42, r) * (1.0 - smoothstep(0.02, 0.16, p.z));
    vec2 side = vec2(-p.y, p.x) / max(r, 0.001);
    p.xy += side * sin(uT * 7.0 - r * 17.0 + ang * 3.0) * 0.085 * w * uRage;
    p.z += cos(uT * 5.5 - r * 13.0 + ang * 2.0) * 0.1 * w * uRage;
    p.y -= w * 0.11 * uLimp;
    // ekor mengibas
    float tw = smoothstep(0.0, 0.5, p.z);
    p.x += sin(uT * 6.0 - p.z * 8.0) * 0.14 * tw * tw * uRage;
    // rahang bawah membuka-menutup
    float jw = (1.0 - smoothstep(-0.36, -0.24, p.z)) * (1.0 - smoothstep(-0.06, 0.0, p.y)) * (1.0 - smoothstep(0.13, 0.19, r));
    float open = (-0.05 + sin(uT * 4.3) * 0.22) * uRage - 0.12 * uLimp;
    p.yz = mix(p.yz, turn2(p.yz - vec2(-0.02, -0.3), -open) + vec2(-0.02, -0.3), jw);
  `,
  boss_kepiting: `
    float s = sign(p.x);
    // capit atas menghantam bergantian
    float cw = smoothstep(0.17, 0.27, abs(p.x)) * smoothstep(-0.03, 0.07, p.y);
    float snap = sin(uT * 6.0 + s * 1.6) * 0.42 * uRage - 0.55 * uLimp;
    vec2 pivot = vec2(s * 0.18, 0.02);
    p.xy = mix(p.xy, turn2(p.xy - pivot, s * snap) + pivot, cw);
    p.z -= cw * max(0.0, sin(uT * 4.0 + s * 2.0)) * 0.16 * uRage;
    // kaki mengais air
    float lw = smoothstep(0.19, 0.4, abs(p.x)) * (1.0 - smoothstep(-0.09, 0.0, p.y));
    float phase = uT * 10.0 + s * 1.3 + floor(p.z * 14.0) * 1.9 + abs(p.x) * 8.0;
    p.y += (sin(phase) * 0.065 * uRage + 0.04 * uLimp) * lw;
    p.z += cos(phase) * 0.05 * lw * uRage;
    // wajah di perut menyeringai
    float jw = (1.0 - smoothstep(0.1, 0.17, abs(p.x))) * (1.0 - smoothstep(-0.2, -0.14, p.z)) * smoothstep(0.02, 0.07, p.y) * (1.0 - smoothstep(0.17, 0.22, p.y));
    p.y += jw * smoothstep(0.08, 0.13, p.y) * (0.012 + sin(uT * 5.0) * 0.022) * uRage;
  `,
  boss_katak: `
    float s = sign(p.x);
    // kedua lengan mencakar-cakar
    float aw = smoothstep(0.23, 0.33, abs(p.x)) * (1.0 - smoothstep(-0.02, 0.09, p.y));
    vec3 pivot = vec3(s * 0.24, -0.03, -0.14);
    float swing = sin(uT * 6.5 + s * 1.7) * 0.6 * uRage;
    float spread = sin(uT * 4.5 + s) * 0.3 * uRage - 0.25 * uLimp;
    vec3 q = p - pivot;
    q.yz = turn2(q.yz, swing);
    q.xy = turn2(q.xy, s * spread);
    p = mix(p, q + pivot, aw);
    // rahang bawah menganga
    float jw = (1.0 - smoothstep(-0.22, -0.12, p.z)) * (1.0 - smoothstep(-0.15, -0.08, p.y)) * (1.0 - smoothstep(0.2, 0.27, abs(p.x)));
    float open = (0.02 + sin(uT * 4.0) * 0.2) * uRage - 0.1 * uLimp;
    p.yz = mix(p.yz, turn2(p.yz - vec2(-0.1, -0.14), -open) + vec2(-0.1, -0.14), jw);
    // ekor dan sirip punggung
    float tw = smoothstep(0.12, 0.46, p.z);
    p.x += sin(uT * 5.5 - p.z * 9.0) * 0.1 * tw * uRage;
  `,
};

/** Pasang deformasi pada semua mesh boss; mengembalikan pengatur geraknya. */
export function bossRig(scene: THREE.Object3D, model: string): BossUniforms {
  if (scene.userData.boss) return scene.userData.boss as BossUniforms;
  const u: BossUniforms = { uT: { value: 0 }, uRage: { value: 0.5 }, uLimp: { value: 0 } };
  scene.userData.boss = u;
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.userData.noMirror = true; // terlalu berat untuk digambar dua kali
    const m = o.material as THREE.MeshStandardMaterial;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${COMMON}`)
        .replace('#include <begin_vertex>', `vec3 transformed;\n{ vec3 p = position;\n${PARTS[model]}\ntransformed = p; }`);
    };
    m.customProgramCacheKey = () => model;
    m.needsUpdate = true;
  });
  return u;
}
