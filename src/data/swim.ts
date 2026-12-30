// Gaya renang tiap makhluk di aquarium koleksi.
export interface Swim {
  speed: number; // laju mengitari tangki (radian/detik)
  tempo: number; // cepatnya kibasan
  power: number; // lebarnya kibasan
  burst?: number; // lesatan sesaat: tambahan laju (kali lipat)
  every?: number; // irama lesatan
  radius?: number; // lebar lintasan (1 = penuh)
  bob?: number; // naik-turun berdenyut
  floor?: number; // tinggi tetap bagi yang merayap di dasar
  front?: boolean; // wajahnya di depan badan lebar: selalu menghadap penonton
}

const s = (speed: number, tempo: number, power: number, more: Partial<Swim> = {}): Swim => ({ speed, tempo, power, ...more });

const kilat = s(1.55, 2.1, 0.8, { burst: 1.5, every: 2.1 });
const pemburu = s(0.8, 1.35, 0.7, { burst: 1.3, every: 1.3 });
const gesit = s(0.6, 1.1, 0.6, { burst: 0.5, every: 1.7 });
const santai = s(0.42, 0.8, 0.55);
const berat = s(0.3, 0.55, 0.6);
const meliuk = s(0.45, 0.7, 0.85);
const mengambang = s(0.2, 0.75, 0.4, { radius: 0.55, bob: 0.22 });

export const SWIM: Record<string, Swim> = {
  sisik_gading: s(1.9, 2.4, 0.8, { burst: 1.7, every: 2.3 }), // ikan pedang: wuss!
  ikan_terbang: kilat,
  orca_palung: s(0.95, 1.2, 0.7, { burst: 1.2, every: 1.1 }),
  rahang_neon: pemburu, naga_neon: pemburu, mata_merah: pemburu, seribu_mata: pemburu,
  udang_naga: s(0.3, 1.6, 0.75, { burst: 4, every: 2.6 }), // diam lalu melenting
  koi_naga: santai, rongga_lumut: santai, mas_mata_empat: santai, sayap_prisma: gesit,
  mas_lentera: gesit, arwah_tulang: gesit, ikan_kaki: santai,
  buntal_emas: mengambang, mulut_duri: s(0.18, 0.5, 0.45, { radius: 0.6, bob: 0.1 }),
  peri_bunga: s(0.25, 1.1, 0.8, { bob: 0.3, every: 1.8 }),
  panah_besi: s(0.95, 1.6, 0.5, { burst: 2.2, every: 1.3 }),
  ikan_telur: s(0.18, 1.3, 0.7, { bob: 0.18, every: 1.5 }),
  ikan_hantu: s(0.2, 0.7, 0.6, { bob: 0.2, every: 0.8 }),
  fang_zamrud: s(0.4, 0.9, 0.9, { burst: 1.8, every: 1.0 }),
  peri_ubur: s(0.2, 0.9, 0.5, { radius: 0.6, bob: 0.45, burst: 1.5, every: 2.4 }),
  kraken: s(0.3, 0.7, 0.8, { burst: 2.6, every: 1.5 }), // semburan jet
  ular_tengkorak: meliuk, lipan_laut: meliuk, naga_tanduk: meliuk, naga_merak: meliuk, siren_lumut: meliuk,
  leviathan_merah: berat, leviathan_zamrud: berat, rahang_karang: berat, biawak_naga: berat,
  penyu_kembar: s(0.24, 0.4, 0.5, { bob: 0.14 }),
  pari_permata: s(0.34, 0.45, 0.6, { bob: 0.18 }),
  siput_kosmik: s(0.09, 0.22, 0.35, { radius: 0.5, floor: -1.25 }),
  boss_kelopak: s(0.2, 0.55, 0.6, { radius: 0.4 }),
  boss_kepiting: s(0.16, 0.6, 0.6, { radius: 0.35, front: true }),
  boss_katak: s(0.16, 0.5, 0.6, { radius: 0.35 }),
};

export const DEFAULT_SWIM = santai;
