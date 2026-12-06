/* 엔진 3D 위젯 (three.js r170, vendor/three).
 * 직렬 3·4·5·6, V2·V4·협각V4·VR6·V6·V8·V12, 수평대향4 단면을 실시간으로 돌린다: 크랭크-커넥팅 로드 공식으로 피스톤 위치를 계산하고,
 * 점화 순서대로 연소실 색(행정)과 불빛을 바꾼다. 끌어서 돌려 보기, 휠로 확대.
 * 테마마다 재질이 다르다: 금속(아이폰·킬빌), 평면+윤곽(윈도95), 1비트 망점(올드맥), 빛나는 선(매트릭스), 파스텔 툰(디어·해안·자연).
 * widgets.js 가 처음 보일 때 import 해서 mount() 를 부른다.
 */
import * as THREE from '../vendor/three/three.module.min.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';

// 블렌더로 만든 실사 부품(scripts/blender_engine_parts.py → assets/engine/parts.glb): 금속 테마에서 피스톤·로드·크랭크를 바꿔 끼운다.
// 질감(주조 알루미늄·그을음·가공 자국·단조강·청동 베어링)과 오목한 곳의 그늘(AO)은 텍스처에 구워져 있다.
let PARTS = null, partsP = null;
function loadParts() {
  if (!partsP) partsP = new GLTFLoader().loadAsync(new URL('../assets/engine/parts.glb?v=20261206b', import.meta.url).href).then((g) => {
    const o = {};
    for (const ob of g.scene.children) {
      ob.traverse((m) => { if (m.isMesh) { m.geometry.userData.keep = 1; m.material.userData.keep = 1; m.material.envMapIntensity = 1.15; } });
      o[ob.name] = ob;
    }
    return (PARTS = o.piston && o.rod_big && o.rod_small && o.rod_beam && o.crank_web && o.crank_pin ? o : null);
  }).catch(() => null);
  return partsP;
}

export const ENGS = {
  I2: { hp: 85, hpAt: 5500, inertia: 3.5, idle: 900, red: 6000, lim: 6250, n: 2, v: 0, inline: true, order: [1, 2], note: '360° 크랭크 병렬 2기통: 두 피스톤이 함께 오르내리고 360°마다 번갈아 폭발 · 피아트 트윈에어(875cc 터보)' },
  I3: { hp: 120, hpAt: 5500, idle: 800, red: 6500, lim: 6800, n: 3, v: 0, inline: true, order: [1, 2, 3], note: '1차 우력이 남아 밸런스 샤프트를 자주 씀 · 경차·소형차' },
  I4: { hp: 160, hpAt: 6200, idle: 750, red: 7000, lim: 7300, n: 4, v: 0, inline: true, order: [1, 3, 4, 2], note: '가장 흔한 배치 · 2차 진동이 남아 큰 배기량은 밸런스 샤프트' },
  VT: { inertia: 6, idle: 900, red: 8400, lim: 9000, vtec: 5800, hp: 182, hpAt: 8200, n: 4, v: 0, inline: true, order: [1, 3, 4, 2], dohc: true, info: '혼다 B16B 1.6L 직렬4 DOHC VTEC · 81×77.4mm · 185PS/8,200rpm', note: '혼다 VTEC: 약 5,800rpm에서 유압 핀이 로커암을 묶어 저속 캠 → 고속 캠(양정·작용각 큼)으로 전환 · 시빅 타입R(EK9, 1997)에 처음 · 같은 계열 B16A: 인테그라·CR-X·시빅 SiR, B18C: 인테그라 타입R, K20: 시빅 타입R(EP3·FD2)·RSX, F20C: S2000' },
  I5: { hp: 400, hpAt: 7000, idle: 800, red: 7000, lim: 7200, n: 5, v: 0, inline: true, order: [1, 2, 4, 5, 3], note: '점화간격 144° · 직렬6보다 짧음 · 아우디·볼보' },
  I6: { hp: 300, hpAt: 6500, idle: 700, red: 7200, lim: 7500, n: 6, v: 0, inline: true, order: [1, 5, 3, 6, 2, 4], note: '1·2차 관성력과 우력이 모두 상쇄되는 가장 부드러운 직렬 · BMW' },
  I8: { hp: 150, hpAt: 3600, inertia: 1.6, idle: 500, red: 4000, lim: 4200, n: 8, v: 0, inline: true, order: [1, 6, 2, 5, 8, 3, 7, 4], note: '직렬 8기통: 1930~50년대 고급차(뷰익·패커드·부가티 타입 35)의 엔진 · 너무 길어 크랭크가 비틀려 V8에 자리를 내줌' },
  V2: { hp: 205, hpAt: 10500, inertia: 7, idle: 1200, red: 10500, lim: 11000, n: 2, v: 90, order: [1, 2], pins: [0], fire: [0, 450], note: '90°면 1차 관성력 상쇄 · 주로 오토바이' },
  V4: { hp: 500, hpAt: 9000, inertia: 6, idle: 1500, red: 9000, lim: 9300, n: 4, v: 90, order: [1, 3, 2, 4], pins: [0, 180], dohc: true, race: true, info: '90° · DOHC 캠 4개', note: '포르쉐 919 하이브리드형: 90°라 1차 관성력이 스스로 상쇄(밸런스 축 불필요) · V자 골짜기에 싱글 터보, 플라이휠 뒤에 MGU-K(운동에너지 회수 모터) · 헤드·밸브계·배기가 두 벌이라 승용차엔 드묾' },
  V4T: { hp: 75, hpAt: 5000, inertia: 3, idle: 800, red: 5500, lim: 5800, n: 4, v: 60, order: [1, 3, 2, 4], pins: [0, 180], balance: true, info: '60° · 밸런스 샤프트', note: '포드 타우누스(사브 소네트)형 양산 V4: 60°라 진동이 남아 크랭크와 반대로 도는 밸런스 샤프트 1개가 필요' },
  V4N: { hp: 90, hpAt: 6000, idle: 850, red: 6500, lim: 6800, n: 4, v: 13, narrow: true, off: 0.25, tilt: 45, order: [1, 3, 4, 2], info: '협각 13° · 헤드 1개 · DOHC', note: '란치아 풀비아: V각을 좁혀 헤드를 1개로 줄이고, 엔진을 45° 눕혀 실음' },
  VR6: { hp: 174, hpAt: 5800, idle: 750, red: 6500, lim: 6800, n: 6, v: 15, narrow: true, off: 0.25, order: [1, 5, 3, 6, 2, 4], info: '협각 15° · 헤드 1개 · DOHC', note: '폭스바겐 VR6: 직렬6보다 짧고 V6보다 좁아 가로배치에 들어감' },
  V6: { hp: 280, hpAt: 6300, idle: 700, red: 6500, lim: 6800, n: 6, v: 60, order: [1, 2, 3, 4, 5, 6], note: '60° · 스플릿 핀 크랭크(실린더마다 핀)로 120° 등간격 · 엔진 길이가 짧아 가로배치 앞바퀴굴림 차에 적합 · 1차 우력이 조금 남음' },
  BM6: { hp: 382, hpAt: 6500, inertia: 4.5, idle: 650, red: 7000, lim: 7200, n: 6, v: 0, inline: true, order: [1, 5, 3, 6, 2, 4], dohc: true, info: 'BMW B58 3.0L 직렬6 · 보어×행정 82×94.6mm · 터보 · DOHC', note: 'BMW는 양산차에 V6를 쓴 적이 없음(시제품만) → 대표 엔진 직렬6 B58로 대신 · 진동이 원래 없어 밸런스 샤프트 불필요' },
  MB6: { hp: 306, hpAt: 6500, idle: 650, red: 6300, lim: 6500, n: 6, v: 60, bankNum: true, order: [1, 4, 3, 6, 2, 5], dohc: true, info: '벤츠 M276 3.5L 60° V6 · 92.9×86mm · DOHC', note: '벤츠 M276: 이전 M272(90°)를 60°로 좁혀 밸런스 샤프트를 없앰 · 오른쪽 뱅크 1~3, 왼쪽 4~6 · 점화순서는 벤츠 V6 통상 순서(미확인)' },
  AU6: { hp: 354, hpAt: 5400, idle: 700, red: 6500, lim: 6800, n: 6, v: 90, bankNum: true, order: [1, 4, 3, 6, 2, 5], dohc: true, info: '아우디 EA839 3.0 TFSI 90° V6 · 84.5×89mm · 핫 V 터보 · DOHC', note: '아우디 EA839: 90° 뱅크 사이에 터보를 넣은 핫 V · 스플릿 핀으로 120° 등간격 · 1~3 / 4~6 뱅크 · 점화순서 1-4-3-6-2-5(VW 그룹 V6 공통)' },
  LX6: { hp: 318, hpAt: 6400, inertia: 4.5, idle: 650, red: 6400, lim: 6600, n: 6, v: 60, order: [1, 2, 3, 4, 5, 6], dohc: true, info: '렉서스 2GR-FSE 3.5L 60° V6 · 94×83mm · D-4S 직분사+포트분사 · DOHC', note: '렉서스(토요타) 2GR-FSE: IS350·GS350 · 홀수 실린더 한쪽, 짝수 반대쪽 뱅크 · 점화순서 1-2-3-4-5-6' },
  V8: { hp: 450, hpAt: 6000, idle: 650, red: 6500, lim: 6800, n: 8, v: 90, order: [1, 8, 4, 3, 6, 5, 7, 2], pins: [0, 90, 270, 180], swap: true, note: '90° 크로스플레인 크랭크(핀 0·90·270·180°) · 1·2차 관성력 상쇄 · 한 핀에 좌우 로드 2개' },
  V10: { hp: 610, hpAt: 8000, idle: 800, red: 8250, lim: 8500, n: 10, v: 90, order: [1, 6, 5, 10, 2, 7, 3, 8, 4, 9], bankNum: true, note: '90° V10 · 실린더마다 핀을 비켜(스플릿 핀) 72° 등간격 점화 · BMW S85(M5), 아우디·람보르기니 V10' },
  V12: { hp: 750, hpAt: 7800, inertia: 3.5, idle: 800, red: 8000, lim: 8500, n: 12, v: 60, order: [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10], pins: [0, 240, 120, 120, 240, 0], bankNum: true, note: '60° · 직렬6 두 개를 붙인 완전 균형 · 점화간격 60°로 매우 매끄러움' },
  B6: { hp: 510, hpAt: 8400, inertia: 5.5, idle: 850, red: 9000, lim: 9200, n: 6, v: 180, order: [1, 6, 2, 4, 3, 5], bankNum: true, info: '수평대향 6기통', note: '포르쉐 911 박서 6: 점화순서 1-6-2-4-3-5, 120° 등간격 · 낮고 짧아 뒤 차축 뒤에 실음' },
  W12: { hp: 626, hpAt: 6000, inertia: 2.6, idle: 600, red: 6200, lim: 6500, n: 12, w: { vee: 72, vr: 15 }, order: [1, 12, 5, 8, 3, 10, 6, 7, 2, 11, 4, 9], info: 'W12 · 72° × VR 15°', note: '폭스바겐 W12: 15° VR6 두 개를 72°로 붙인 실린더 4줄 · 60° 등간격(72°−60°=12° 핀 비킴) · 벤틀리·폭스바겐 페이톤·아우디 A8' },
  W16: { hp: 1500, hpAt: 6700, inertia: 2.4, idle: 700, red: 6700, lim: 7000, n: 16, w: { vee: 90, vr: 15 }, order: [1, 14, 9, 4, 7, 12, 15, 6, 13, 8, 3, 16, 11, 2, 5, 10], info: 'W16 · 90° × VR 15°', note: '부가티 베이론·시롱 W16: VR8 두 개를 90°로 붙임 · 8.0L 쿼드 터보 · 45° 등간격' },
  R2: { hp: 280, hpAt: 6500, inertia: 6, idle: 800, red: 9000, lim: 9500, n: 2, rotary: true, order: [1, 2], info: '2로터 · 로터 1/3 속도', gapTxt: '180° (편심축)', note: '마쓰다 13B 로터리(방켈): 삼각 로터가 누에고치 모양 하우징 안을 돌며 세 면이 차례로 흡입·압축·폭발·배기 · 편심축 1회전에 로터마다 1번 폭발 · RX-7·RX-8' },
  DV4: { hp: 214, hpAt: 13000, inertia: 8, idle: 1200, red: 14500, lim: 15000, n: 4, v: 90, order: [1, 2, 3, 4], pins: [0, 70], stroke: 53.5, desmo: true, pitch: 1.0, info: '1,103cc · 81×53.5', note: '두카티 파니갈레 V4/V4S 데스모세디치 스트라달레: 보어 81 × 스트로크 53.5mm, 약 14,500~15,000rpm · 크랭크핀을 70° 비켜 두 실린더씩 붙어 터지는 트윈 펄스(0·90·290·380°) · 데스모드로믹 밸브(스프링 없이 캠이 닫음) · 습식 슬리퍼 클러치 · 중저회전 토크가 두터운 공도형' },
  DV4R: { hp: 218, hpAt: 15500, inertia: 9, idle: 1300, red: 16000, lim: 16500, n: 4, v: 90, order: [1, 2, 3, 4], pins: [0, 70], stroke: 48.4, desmo: true, rings: 2, dry: true, pitch: 1.15, info: '998cc · 81×48.4', note: '파니갈레 V4R 데스모세디치 스트라달레 R: WSBK 1,000cc 규정용 숏 스트로크(48.4mm)로 16,000rpm(6단 16,500) · 티타늄(Pankl) 커넥팅 로드·티타늄 흡기 밸브, 링 2개 경량 피스톤, 하이 리프트 캠 · 타원형 대구경 스로틀 · 건식 슬리퍼 클러치(STM EVO-SBK) · 12,000rpm 위에서 뻗는 레이스 성향, 오버홀 주기 짧음' },
  B4: { hp: 170, hpAt: 6200, idle: 750, red: 6500, lim: 6800, n: 4, v: 180, order: [1, 3, 2, 4], info: '수평대향 180°', note: '박서: 마주 보는 피스톤이 서로 관성력을 상쇄 · 무게중심이 낮음 · 스바루·포르쉐' },
};
const STROKES = ['폭발', '배기', '흡입', '압축'];
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

// 테마별 재질 표
function themeCfg() {
  const h = document.documentElement, t = h.dataset.theme || 'ios', v = h.dataset.variant || '';
  const base = { kind: 'metal', real: true, head: 0x8C96A3, piston: 0xF2F4F7, rod: 0xC5CCD4, crank: 0xB7BEC7, ring: 0x2A2F36, plug: 0xEEEEEE, edge: 0xDCE6F2, liner: 0xAFC6E0, linerOp: 0.16, st: [0xEF4444, 0x64748B, 0x3B82F6, 0xF59E0B], fire: 0xFF8A30, shadow: 0.35 };
  if (t === 'win') return { ...base, kind: 'flat', head: 0x808080, piston: 0xDFDFDF, rod: 0x808080, crank: 0xA0A0A0, ring: 0x000000, plug: 0xFFFFFF, edge: 0x000000, liner: 0xC0C0C0, linerOp: 0.22, st: [0xFF0000, 0x808080, 0x0000FF, 0xFFFF00], fire: 0xFFFF00, shadow: 0.3 };
  if (t === 'mac') return { ...base, kind: 'dither', head: 0x8A8A8A, piston: 0xFFFFFF, rod: 0x6A6A6A, crank: 0xD8D8D8, ring: 0x000000, plug: 0xFFFFFF, edge: 0x000000, liner: 0xFFFFFF, linerOp: 0.0, st: [0x000000, 0x8A8A8A, 0xFFFFFF, 0xC8C8C8], fire: 0xFFFFFF, shadow: 0.7 };
  if (t === 'matrix') return { ...base, kind: 'wire', edge: 0x00FF41, st: [0x00FF41, 0x0B5D1E, 0x7CFFB0, 0x1FAF45], fire: 0x00FF41 };
  if (t === 'reel' && v.includes('veil')) return { ...base, real: false, head: 0x2A2A2A, piston: 0xE8E8E8, rod: 0xBDBDBD, crank: 0xD0D0D0, edge: 0x0A0A0A, liner: 0x0A0A0A, linerOp: 0.08, st: [0xC8102E, 0x777777, 0x2F6FD0, 0xD9B000], shadow: 0.25 };
  if (t === 'reel' && v.includes('noir')) return { ...base, real: false, head: 0x151515, piston: 0xC9B27C, rod: 0xB09A66, crank: 0xC9B27C, ring: 0x0A0A0A, edge: 0xC9B27C, liner: 0x3A3020, linerOp: 0.25, st: [0xC8102E, 0x444444, 0xEEEEEE, 0xC9B27C], fire: 0xFF5030 };
  if (t === 'reel') return { ...base, real: false, head: 0x151515, piston: 0xF2C200, rod: 0xE0B000, crank: 0xF2C200, ring: 0x0A0A0A, edge: 0xF2C200, liner: 0x1A1A1A, linerOp: 0.3, st: [0xC8102E, 0x444444, 0xEEEEEE, 0xF2C200], fire: 0xFF5030 };
  if (t === 'dear') return { ...base, kind: 'toon', head: 0xB9C4F2, piston: 0xFFE3EC, rod: 0x9FB4FF, crank: 0xFFD3E2, ring: 0x26305C, plug: 0xFFFFFF, edge: 0x26305C, liner: 0xFFFFFF, linerOp: 0.25, st: [0xFF7AA2, 0xB8B8CC, 0x7FB2FF, 0xFFE27A], fire: 0xFF9AB8, shadow: 0.2 };
  if (t === 'coast') return { ...base, kind: 'toon', head: 0x2D6FA8, piston: 0xF4EBDD, rod: 0x8FB9D9, crank: 0xE7D3B0, ring: 0x1C3F5E, plug: 0xFFFFFF, edge: 0x1C3F5E, liner: 0xD8F0FF, linerOp: 0.25, st: [0xFF7B54, 0xA9B4BE, 0x47A8E5, 0xF6D365], fire: 0xFFB070, shadow: 0.22 };
  if (t === 'nature') return { ...base, kind: 'toon', head: 0x6B4A2E, piston: 0xF1E6C8, rod: 0x8DB255, crank: 0xC9A66B, ring: 0x14260F, plug: 0xFFFFFF, edge: 0x14260F, liner: 0xE9F3D2, linerOp: 0.25, st: [0xE8743B, 0x9A9A8A, 0x5FA8D3, 0xE9C46A], fire: 0xFFB060, shadow: 0.25 };
  return base;
}

// 밸브 스프링 코일(단위 길이 1, 스케일로 압축) 공용 형상
class Helix extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 6; return o.set(Math.cos(a) * 0.065, t, Math.sin(a) * 0.065); } }
const HELIX = new THREE.TubeGeometry(new Helix(), 96, 0.011, 5, false);
const HELIX_PTS = new THREE.BufferGeometry().setFromPoints(new Helix().getPoints(96));
const CANT = 18 * Math.PI / 180, SPRING = 0.23, ADV = 15;   // 밸브 경사각, 스프링 자유 길이, 점화 진각(BTDC)
// 실린더 하나의 가스 토크(행정 각 ph, 0 = 압축 상사점): 폭발 직후 크게 밀고, 압축 행정에선 조금 되밀린다
const gasT = (ph) => ph < 180 ? Math.sin(ph * Math.PI / 180) ** 0.6 * Math.exp(-ph / 75) : ph >= 540 ? -0.22 * Math.sin((ph - 540) * Math.PI / 180) : 0;
const GAS_MEAN = (() => { let s = 0; for (let p = 0; p < 720; p++) s += gasT(p); return s / 720; })();

// 치수 (λ = R/L ≈ 0.31, 명세서 권장 0.28~0.33)
let R = 0.55, L = 1.75, DECK = R + L + 0.3 + 0.45;
const BORE = 0.95, PH = 0.6, GAP = 1.05;   // BORE 0.95 = 81 mm 로 보고, E.stroke(mm)가 있으면 실제 비율로 R·L 을 정함

// 공유 크랭크핀 엔진: 실린더 i 의 압축 상사점 = 뱅크각(a) − 핀 위상(δ) (mod 360). 점화순서대로 가장 가까운 다음 상사점을 고른다
// 밸브 구동 방식: OHV(푸시로드) · SOHC · DOHC · DESMO(데스모드로믹) · PORT(로터리, 밸브 없음)
const VTT = { I2: 'SOHC', I3: 'DOHC', I4: 'DOHC', VT: 'DOHC', I5: 'DOHC', I6: 'DOHC', BM6: 'DOHC', I8: 'OHV', V2: 'DESMO', V4: 'DOHC', DV4: 'DESMO', DV4R: 'DESMO',
  V4T: 'OHV', V4N: 'DOHC', VR6: 'DOHC', V6: 'DOHC', MB6: 'DOHC', AU6: 'DOHC', LX6: 'DOHC', V8: 'OHV', V10: 'DOHC', V12: 'DOHC', B4: 'DOHC', B6: 'DOHC', W12: 'DOHC', W16: 'DOHC', R2: 'PORT' };
const VTXT = {
  OHV: 'OHV(푸시로드) — 캠축 1개가 블록 안(V 골짜기·옆)에 있고, 푸시로드가 헤드 위 로커암을 밀어 밸브를 엶 · 엔진이 낮고 단순하지만 고회전엔 불리',
  SOHC: 'SOHC — 헤드에 캠축 1개, 로커암으로 흡·배기 밸브를 함께 엶',
  DOHC: 'DOHC — 헤드(뱅크)마다 흡기 캠축·배기 캠축 2개가 밸브를 직접 눌러 엶 · 4밸브·고회전에 유리',
  DESMO: '데스모드로믹 DOHC — 캠이 밸브를 열 때도 닫을 때도 로커로 직접 움직임(밸브 스프링 없음) · 초고회전에서도 밸브가 안 뜸 · 두카티',
  PORT: '밸브 없음(포트식) — 로터가 하우징의 흡·배기 구멍을 직접 지나가며 여닫음'
};
const VTX = { I2: ' · 피아트 트윈에어는 흡기를 캠 대신 유압(멀티에어)으로 열어 SOHC', VR6: ' · 두 뱅크가 헤드 1개를 같이 써서 캠축 2개가 모든 밸브를 구동', V4N: ' · 헤드 1개에 캠축 2개', V8: ' · GM 스몰블록(LS)식', I8: ' · 뷰익 직렬8식', V4T: ' · 포드 타우누스(쾰른 V4)식' };
// 소리 설정 — 옛 펄스 재생기(pipe·hdr·tau·gas·bright)와 새 물리 모델(engine-worklet.js)이 함께 읽는다.
// 물리 모델: ex 배기 레이아웃(single 한 줄 / dual 뱅크별 좌우 / x·h 크로스오버) · run 러너 길이 m(배열이면 실린더 번호별) · grp 직렬 엔진 컬렉터 묶음(실린더 번호별 0/1)
// · col 컬렉터→머플러 관 m · tail 테일파이프 m · mufF 머플러 챔버 공명 Hz · mufG 그 세기 dB · mufLP 흡음 저역통과 Hz(낮을수록 조용한 순정 머플러)
// · evo 배기 밸브 열림(ATDC°, 작을수록 레이스 캠) · blow 블로다운 감쇠(°) · rise 펄스 상승(°) · lope 큰 캠 오버랩의 공회전 흔들림 · rough 폭발 편차
// · turbo 터보 세기(배기 먹먹함+휘슬) · bov 블로오프 밸브 · whine 기어/모터 윙 · tick 직분사 인젝터 · mech 밸브 트레인 소음 · mechF 그 음높이 Hz
// · induct 흡기음 · intakeF 흡기 공명 Hz · pops 감속 팝 · delay 실린더별 배기 도착 지연(°) · idleBrap 로터리 공회전 · dry 건식 클러치 · txt 설명
const SND = {
  I2: { pipe: 68, hdr: 430, tau: 26, gas: 0.55, rough: 0.22, turbo: 0.5, bov: true, run: 0.5, tail: 1.0, mufF: 72, mufLP: 1700, mech: 0.35, txt: '360° 병렬 2기통: 두 실린더가 360°마다 번갈아 터져 점화가 1회전에 1번뿐 → 공회전 900rpm이면 15Hz, 귀로 펄스가 하나하나 들리는 "투다다다" 털털거림. 작은 터보가 배기를 먹먹하게 하고 가속하면 휘슬' },
  I3: { pipe: 92, hdr: 520, rough: 0.12, run: 0.4, tail: 1.2, mufF: 85, mufLP: 2000, txt: '240° 등간격 3기통: 점화 주파수가 1.5차(회전수의 1.5배)라 V6의 절반 리듬. 실린더 사이 작은 편차가 0.5차 성분을 만들어 "부르릉" 엇박처럼 들림' },
  I4: { pipe: 110, hdr: 600, run: 0.45, mufF: 100, mufLP: 2100, txt: '180° 등간격 4기통: 점화가 2차(회전수×2) 하나로 고르게 쌓여 무난한 "웅—". 4-2-1 헤더·순정 머플러라 고회전은 얇고 윙윙' },
  VT: { pipe: 120, hdr: 760, bright: 500, induct: 1.6, intakeF: 380, run: 0.38, col: 0.8, tail: 0.9, mufF: 120, mufLP: 3200, evo: 120, mech: 0.35, txt: 'B16B 자연흡기 고회전 직4: 등장 4-2-1 헤더·스포츠 머플러. 약 5,800rpm에서 VTEC 고속 캠으로 바뀌면 밸브 양정·작용각이 커져 흡기 공명이 확 커지며 "캬앙" 하고 음색이 날카로워짐, 8,400rpm까지 울부짖음' },
  I5: { pipe: 84, hdr: 560, turbo: 0.55, bov: true, pops: 1.2, tick: 0.2, run: 0.5, mufF: 85, mufLP: 2600, txt: '144° 등간격 5기통(1-2-4-5-3): 점화가 2.5차 — 4기통보다 촘촘하고 6기통보다 성기며, 5개가 짝이 안 맞아 실린더 편차가 0.5차 "워블"로 남음. V10을 반으로 자른 소리(아우디 RS3·콰트로 랠리카). 터보라 고음은 먹먹' },
  I6: { pipe: 100, hdr: 620, gas: 0.4, grp: [0, 0, 0, 1, 1, 1], run: 0.55, mufF: 100, mufLP: 2800, txt: '120° 등간격·완전 균형 직6(1-5-3-6-2-4): 3-1 헤더 두 묶음(1~3·4~6)이 각각 240° 등간격 펄스를 받아 매끈한 "실크". 고회전에서 금속성 하울(BMW S54식)' },
  BM6: { pipe: 95, hdr: 580, turbo: 0.5, bov: true, tick: 0.35, gas: 0.4, pops: 0.8, grp: [0, 0, 0, 1, 1, 1], run: 0.45, mufF: 92, mufLP: 2000, txt: 'BMW B58: 트윈스크롤 터보가 1~3·4~6 배기를 따로 받아 펄스 간섭이 적음 → 매끈한 직6이지만 터빈을 지나 먹먹, 가속 때 "쉬익". 직분사 인젝터 째깍, 스포츠 모드 감속 팝' },
  I8: { pipe: 58, hdr: 360, gas: 0.3, tau: 30, run: 0.6, tail: 2.0, mufF: 60, mufLP: 1300, mech: 0.5, mechF: 1800, evo: 135, txt: '90°마다 폭발하는 직렬8(1-6-2-5-8-3-7-4): 점화 4차가 낮은 회전수(최고 4,000rpm)와 만나 아주 부드럽고 낮은 "흥—" 허밍. OHV 푸시로드 째깍과 큰 순정 머플러(1930~50년대 고급차)' },
  V2: { pipe: 64, hdr: 470, rough: 0.18, gas: 0.6, ex: 'single', run: 0.7, col: 0.5, tail: 0.5, mufF: 110, mufLP: 3500, induct: 1.4, intakeF: 250, mech: 0.5, mechF: 4200, txt: '90° L트윈 270°/450° 불균등 폭발: 720° 동안 두 번이 엇박으로 터져 "따당— 따당—" 감자 감자 리듬. 짧은 배기관·에어박스 흡기음, 데스모 밸브 째깍(두카티 트윈)' },
  V4: { pipe: 100, hdr: 900, turbo: 0.85, whine: 1, ex: 'single', run: 0.35, col: 0.6, tail: 0.5, mufF: 140, mufLP: 5000, evo: 118, mech: 0.3, txt: '포르쉐 919 레이스 V4 터보: 머플러 없는 레이스 배기라 펄스가 그대로 거칠게, 그 위로 터보 휘슬과 MGU-K 전기 모터·직선 기어 "위잉"' },
  DV4: { pipe: 118, hdr: 950, rough: 0.08, ex: 'single', run: 0.45, col: 0.4, tail: 0.45, mufF: 120, mufLP: 4000, induct: 1.5, intakeF: 300, mech: 0.45, mechF: 4200, pops: 1.2, evo: 120, txt: '트윈 펄스(점화 0·90·290·380°): 두 실린더씩 90° 간격으로 붙어 터지고 쉬어 MotoGP식 "브라앙" 짖는 소리. 4-2-1 짧은 배기·에어박스 흡기, 데스모 째깍, 감속 팝' },
  DV4R: { pipe: 125, hdr: 1050, rough: 0.08, bright: 400, ex: 'single', run: 0.42, col: 0.35, tail: 0.4, mufF: 125, mufLP: 5200, induct: 1.8, intakeF: 340, mech: 0.5, mechF: 4600, pops: 1.4, evo: 112, dry: true, txt: '트윈 펄스 + 숏 스트로크 16,500rpm: 같은 리듬이 훨씬 높이 올라가 초고회전 비명. 레이스 캠(배기 밸브 일찍 열림), 큰 흡기음, 저회전에서 건식 클러치 "찰랑찰랑"' },
  V4T: { pipe: 66, hdr: 400, rough: 0.3, gas: 0.6, ex: 'single', run: 0.5, mufF: 75, mufLP: 1500, mech: 0.5, mechF: 1800, txt: '60° V4 불균등 점화: 크랭크핀 2개를 두 실린더가 나눠 써서 폭발 간격이 엇갈림 → 털털거리는 낮은 소리. OHV 푸시로드, 작은 순정 머플러' },
  V4N: { pipe: 92, hdr: 640, rough: 0.15, ex: 'single', run: 0.45, mufF: 95, mufLP: 2500, txt: '협각 13° V4: 헤드 1개에 배기 다기관이 하나로 모임 → 가볍고 거친 "부르르르" 랠리 소리(란치아 풀비아)' },
  VR6: { pipe: 84, hdr: 620, gas: 0.5, ex: 'single', grp: [0, 0, 0, 1, 1, 1], run: 0.4, mufF: 85, mufLP: 2300, txt: '협각 15° VR6: 120° 등간격이지만 앞(1~3)·뒤(4~6) 다기관 두 개가 짧게 합쳐져 굵고 쉰 듯한 "하울", 직6보다 거침(골프 R32)' },
  V6: { pipe: 95, hdr: 560, ex: 'x', run: 0.45, mufF: 95, mufLP: 2200, txt: '60° V6 120° 등간격: 점화 3차가 고르고, 뱅크마다 240° 간격이라 V8 같은 버블이 없음 → 부드럽지만 V8보다 가볍고 높은 소리' },
  MB6: { pipe: 90, hdr: 560, gas: 0.35, tick: 0.25, ex: 'x', run: 0.5, mufF: 85, mufLP: 1700, txt: '벤츠 M276 자연흡기 V6: 큰 순정 머플러가 고음을 많이 걸러 낮게 깔린 고르고 점잖은 소리, 직분사 인젝터 째깍' },
  AU6: { pipe: 84, hdr: 600, turbo: 0.7, bov: true, pops: 1.8, tick: 0.25, ex: 'x', run: 0.3, mufF: 84, mufLP: 2200, txt: '아우디 핫V(V 골짜기 안 터보): 러너가 아주 짧고 바로 터빈 → 묵직하지만 먹먹한 V6에 터보 "쉬익", 스로틀을 놓으면 팝·크래클(S4·S5 스포츠 배기)' },
  LX6: { pipe: 100, hdr: 640, induct: 1.3, intakeF: 360, tick: 0.4, ex: 'x', run: 0.45, mufF: 95, mufLP: 1500, txt: '렉서스 2GR-FSE: 아주 조용한 순정 배기(고음 차단) 대신 흡기음을 살림 → 정제된 소리, D-4S 직분사 인젝터 째깍' },
  V8: { pipe: 62, hdr: 420, rough: 0.1, gas: 0.6, tau: 24, ex: 'dual', run: 0.75, col: 0.9, tail: 1.6, mufF: 62, mufG: 8, mufLP: 1800, lope: 0.5, mech: 0.45, mechF: 1900, evo: 128, txt: '크로스플레인 V8 + 듀얼 배기(X파이프 없음): 엔진 전체는 90° 등간격(점화 4차)이지만 한 뱅크는 90·180·270·180°로 몰렸다 비어 뱅크별 배기에 2차 성분이 크게 남음 → "두구두구" 버블. 큰 캠 오버랩 공회전 흔들림, OHV 푸시로드(머슬카)' },
  V10: { pipe: 120, hdr: 1000, bright: 700, ex: 'x', run: 0.4, mufF: 120, mufLP: 4000, evo: 120, induct: 1.2, txt: '90° V10 72° 등간격(스플릿 핀): 점화 5차가 8,000rpm이면 667Hz → 높고 찢어지는 "샤우트". 거의 레이스카 같은 배기(람보르기니 V10·BMW S85·카레라 GT)' },
  V12: { pipe: 110, hdr: 900, gas: 0.3, bright: 400, ex: 'dual', run: 0.45, mufF: 110, mufLP: 4200, induct: 1.2, txt: '60° V12: 뱅크 하나가 완전한 직6(120° 등간격)이라 좌우 배기가 각각 매끈하고, 합치면 60° 간격 점화 6차 → 촘촘하고 매끈한 고음 "비명"' },
  B4: { pipe: 74, hdr: 520, delay: [0, 40, 0, 40], run: [0.35, 1.0, 0.35, 1.0], ex: 'single', mufF: 80, mufLP: 2000, txt: '수평대향4 + 부등장 헤더(스바루 EJ): 180° 등간격으로 터져도 한쪽 뱅크(1·3번) 러너는 짧고 반대쪽(2·4번)은 길어, 점화순서 1-3-2-4대로 짧은·짧은·긴·긴 관을 지나 펄스가 크랭크 두 바퀴마다 한 번 몰렸다 벌어짐 → 0.5차 성분의 "두구둥 두구둥" 박서 럼블' },
  B6: { pipe: 105, hdr: 920, bright: 650, gas: 0.4, ex: 'x', run: 0.5, mufF: 115, mufLP: 4500, induct: 1.5, intakeF: 420, evo: 118, txt: '수평6 + 등장 헤더(포르쉐 911 GT3): 뱅크마다 240° 등간격 → 럼블 없이 금속성 "하울", 개별 스로틀 흡기음이 섞여 9,000rpm에서 날카롭게' },
  W12: { pipe: 78, hdr: 500, turbo: 0.6, bov: true, gas: 0.3, ex: 'dual', run: 0.4, mufF: 75, mufLP: 1500, txt: 'W12 트윈터보: 60° 등간격 12기통이 두 터보와 큰 머플러를 지나 묵직하고 매끈한 터빈 같은 소리, 배기음보다 바람 소리(벤틀리·페이톤)' },
  W16: { pipe: 68, hdr: 470, turbo: 1, bov: true, gas: 0.35, ex: 'dual', run: 0.4, mufF: 65, mufLP: 1700, txt: 'W16 쿼드 터보: 45° 간격 점화 8차가 터보 4개를 지나며 고음이 깎여 깊은 저음 "우—웅", 그 위로 거대한 터보 흡입·블로오프(부가티 베이론·시론)' },
  R2: { pipe: 150, hdr: 1100, gas: 0.9, idleBrap: true, ex: 'single', run: 0.3, col: 0.7, tail: 1.0, mufF: 140, mufLP: 4500, evo: 200, rise: 1.2, blow: 45, disp: 0.35, mech: 0, induct: 1.3, intakeF: 300, pops: 1.0, txt: '방켈 2로터(13B): 로터마다 편심축 1회전에 1번 폭발 → 점화가 2차(직4와 같은 간격)이지만, 밸브 없이 배기 포트가 갑자기 열려 펄스가 날카로워 고음이 많은 벌떼 "웽—". 흡·배기 포트 오버랩 때문에 공회전은 "브랍 브랍" 고르지 않음' }
};
for (const k in ENGS) { ENGS[k].vt = VTT[k] || 'DOHC'; ENGS[k].snd = SND[k] || {}; }

// 엔진 음높이의 바탕 = 1초에 터지는 횟수: 4행정은 회전수 ÷ 60 × 기통 수 ÷ 2, 로터리는 로터마다 편심축 1회전에 1번
export function fireHzTxt(E) {
  const per = E.rotary ? E.n : E.n / 2, hz = (r) => Math.round(r / 60 * per);
  const lay = { single: '배기 한 줄', dual: '뱅크별 듀얼 배기', x: 'X파이프', h: 'H파이프' }[(E.snd && E.snd.ex) || (E.inline || E.rotary ? 'single' : 'x')];
  return '공회전 ' + (E.idle || 700) + 'rpm ≈ ' + hz(E.idle || 700) + 'Hz → 레드존 ' + (E.red || 7000) + 'rpm ≈ ' + hz(E.red || 7000) + 'Hz (회전수 ÷ 60 × ' + per + ') · ' + lay;
}

// 물리 모델 합성기(engine-worklet.js)에 넘길 설정: 실린더마다 압축 상사점 각(점화 시점)과 배기 뱅크.
// 화면의 크랭크 계산(fireAt·numOf)과 같은 규칙이라 소리 리듬과 3D 점화 순서가 일치한다.
export function synthConfig(name) {
  const E = ENGS[name]; if (!E) return null;
  fireFromPins(E);
  const S = E.snd || {}, base = { idle: E.idle || 700, red: E.red || 7000, lim: E.lim || 7000 };
  if (E.rotary) return { ...base, rotary: true, cyc: 360, cyl: [{ f: 0, b: 0, num: 1 }, { f: 180, b: 0, num: 2 }], s: S };
  const side = {};
  if (E.w) for (let k = 1; k <= E.n; k++) side[k] = k <= E.n / 2 ? 0 : 1;
  else if (!E.inline) for (const sd of [-1, 1]) for (let i = 0; i < E.n / 2; i++) side[numOf(E, sd, i)] = sd < 0 ? 0 : 1;
  const fire = (num) => (E.fire ? E.fire[E.order.indexOf(num)] : E.order.indexOf(num) * 720 / E.n);
  const cyl = [];
  for (let k = 1; k <= E.n; k++) cyl.push({ num: k, f: ((fire(k) % 720) + 720) % 720, b: S.grp ? S.grp[k - 1] || 0 : E.inline ? 0 : side[k] });   // grp: 다기관 묶음을 직접 지정(직6 3-1×2, VR6 앞·뒤)
  return { ...base, cyc: 720, cyl, s: { ex: E.inline ? 'single' : 'x', ...S } };
}

function fireFromPins(E) {
  if (!E.pins || E.fire) return;
  const nb = E.n / 2, res = {};
  for (let p = 0; p < nb; p++) for (const side of [-1, 1]) res[numOf(E, side, p)] = (((side * E.v / 2 - E.pins[p]) % 360) + 360) % 360;
  let prev = -1; const r0 = res[E.order[0]];
  E.fire = E.order.map((n) => { let t = (((res[n] - r0) % 360) + 360) % 360; while (t <= prev) t += 360; prev = t; return t; });
}
function numOf(E, side, i) {
  const nb = E.inline ? E.n : E.n / 2;
  if (E.inline) return i + 1;
  if (E.bankNum) return side < 0 ? i + 1 : nb + i + 1;
  return (side < 0) !== !!E.swap ? 1 + i * 2 : 2 + i * 2;
}

export function mount(view, ui) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (e) { view.insertAdjacentHTML('beforeend', '<p class="wg-e-err">이 브라우저는 3D(WebGL)를 지원하지 않아요</p>'); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.prepend(renderer.domElement);

  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const tgt = new THREE.Vector3(0, 1.25, 0);
  const orb = { az: 0.36, el: 0.25, dist: 12.5 };
  const placeCam = () => {
    cam.position.set(tgt.x + orb.dist * Math.cos(orb.el) * Math.sin(orb.az), tgt.y + orb.dist * Math.sin(orb.el), tgt.z + orb.dist * Math.cos(orb.el) * Math.cos(orb.az));
    cam.lookAt(tgt);
  };
  placeCam();

  let shells = [], showShell = false, crank, cams = [], scene, cfg, E, cyls = [], fireLight, envTex, post = null, spin = [], zExt = 3, cut = 0;
  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 99), CL = [clip], flash = new THREE.Color();
  renderer.localClippingEnabled = true;
  const setClip = () => { clip.constant = cut > 0 ? zExt - cut / 100 * zExt * 1.6 : 99; };
  // 출력 곡선(최대 출력 회전수=1): 토크는 그 75% 회전에서 최고, 넘으면 완만히 감소
  const hpCurve = (x) => x <= 1 ? Math.max(0, x * x * (3 - 2 * x)) : Math.max(0, 1 - 1.5 * (x - 1) * (x - 1));
  // 엔진 마운트 물리: 블록(질량)이 물렁한 고무 마운트(스프링-댐퍼) 위에 얹혀 있다.
  //  상하·좌우: 왕복 관성력(∝ rpm²)으로 떨림, 피치·요: 실린더 위치 차이로 생기는 우력,
  //  롤(크랭크축 둘레): 크랭크를 돌리는 토크의 반력 — 스로틀을 열면 반대로 기울고 놓으면 출렁이며 돌아옴.
  //  엔진을 바꾸면 위에서 떨어져 중력으로 내려앉고 마운트에 튕기며 자리 잡는다.
  const reduceMo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let mountG = null;
  const phys = { y: 0, vy: 0, x: 0, vx: 0, rx: 0, vrx: 0, ry: 0, vry: 0, rz: 0, vrz: 0 }, shake = { fx: 0, fy: 0, mx: 0, my: 0, tp: 1 };
  function physStep(dt) {
    if (!mountG || !dt) return;
    const sp = Math.min(1.3, real / (E.red || 7000)), amp = reduceMo ? 0 : 0.012 + 0.08 * sp * sp;   // 관성력 ∝ 회전수²
    const tqMax = (E.hp || 150) * 7023.5 / ((E.hpAt || 6000) * 0.75), tn = Math.min(1.2, hpNow * 7023.5 / Math.max(300, real) / tqMax);
    const roll = reduceMo ? 0 : (0.015 + 0.075 * tn) * (1 + 0.3 * Math.max(-0.6, Math.min(1.2, shake.tp - 1)));   // 토크 반력 + 폭발마다 툭툭(기통이 적을수록 큼)
    const g = 115, Z = 0.16, wy = 2 * Math.PI * 5, wx = 2 * Math.PI * 4, wp = 2 * Math.PI * 3.2, wr = 2 * Math.PI * 2.4, sag = g / (wy * wy);   // g: 9.8 m/s² ÷ 85 mm(화면 1칸)
    const P = phys;
    for (let t = 0; t < dt; t += 1 / 240) {
      const h = Math.min(1 / 240, dt - t);
      let ay = -g + wy * wy * amp * shake.fy;   // 마운트에서 뜨면 자유 낙하
      if (P.y < sag) ay += wy * wy * (sag - P.y) - 2 * Z * wy * P.vy;
      P.vy += ay * h; P.y += P.vy * h;
      P.vx += (wx * wx * (amp * shake.fx - P.x) - 2 * Z * wx * P.vx) * h; P.x += P.vx * h;
      P.vrx += (wp * wp * (amp * 0.1 * shake.mx - P.rx) - 2 * Z * wp * P.vrx) * h; P.rx += P.vrx * h;
      P.vry += (wp * wp * (amp * 0.1 * shake.my - P.ry) - 2 * Z * wp * P.vry) * h; P.ry += P.vry * h;
      P.vrz += (wr * wr * (roll - P.rz) - 2 * Z * wr * P.vrz) * h; P.rz += P.vrz * h;
    }
    mountG.position.set(P.x, P.y, 0); mountG.rotation.set(P.rx, P.ry, P.rz);
  }
  let dyno = 0, dRun = null, hpNow = 0, vt = false, spd = 0.04, lim = false, thr = 650, real = 650, theta = 40, rpm = 30, paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches, engName = 'V8';

  function dispose(o) {
    o.traverse((m) => { if (m.geometry && m.geometry !== HELIX && m.geometry !== HELIX_PTS && !m.geometry.userData.keep) m.geometry.dispose(); if (m.material) [].concat(m.material).forEach((x) => { if (!x.userData.keep) x.dispose(); }); });
  }

  function mats() {
    const k = cfg.kind;
    const mk = (c) => {
      if (k === 'metal') return new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: 0.28 });
      if (k === 'flat' || k === 'dither') return new THREE.MeshLambertMaterial({ color: c, flatShading: k === 'flat' });
      if (k === 'toon') { const g = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat); g.needsUpdate = true; return new THREE.MeshToonMaterial({ color: c, gradientMap: g }); }
      return new THREE.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });   // wire: 뒤 선을 가리는 검정 몸통
    };
    const o = { head: mk(cfg.head), piston: mk(cfg.piston), rod: mk(cfg.rod), crank: mk(cfg.crank), ring: mk(cfg.ring), plug: mk(cfg.plug), valve: mk(cfg.plug), spring: mk(cfg.rod),
      liner: new THREE.MeshBasicMaterial({ color: cfg.liner, transparent: true, opacity: k === 'wire' ? 0 : cfg.linerOp, side: THREE.DoubleSide, depthWrite: false }),
      line: new THREE.LineBasicMaterial({ color: cfg.edge, transparent: true, opacity: k === 'metal' ? 0.35 : k === 'wire' ? 0.95 : 1 }) };
    Object.values(o).forEach((m) => { m.clippingPlanes = CL; });   // 단면 슬라이더
    return o;
  }

  function build() {
    if (scene) dispose(scene);
    cfg = themeCfg(); E = ENGS[engName];
    R = E.stroke ? 0.95 / 81 * E.stroke / 2 : 0.55; L = E.stroke ? R / 0.29 : 1.75; DECK = R + L + PH / 2 + 0.45; cyls = []; spin = []; shells = []; fireFromPins(E);   // 실제 보어·스트로크 비율
    scene = new THREE.Scene();
    const k = cfg.kind, M = mats();
    renderer.shadowMap.enabled = k !== 'wire';
    if (k === 'metal') {
      if (!envTex) envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
    }
    // 금속 테마: 블렌더 부품을 쓰고, 오후 햇빛(따뜻한 색·낮은 고도)으로 긴 그림자를 드리워 깊이감을 낸다
    const G = k === 'metal' && cfg.real ? PARTS : null;
    if (k === 'metal' && cfg.real && !PARTS) loadParts().then((p) => { if (p && cfg && cfg.real) build(); });
    scene.add(new THREE.HemisphereLight(G ? 0xdfe8ff : 0xffffff, G ? 0x3a3128 : 0x334455, k === 'metal' ? (G ? 0.35 : 0.5) : 1.2));
    const sun = new THREE.DirectionalLight(G ? 0xfff0dc : 0xffffff, k === 'metal' ? (G ? 2.4 : 1.6) : 1.7);
    sun.position.set(G ? 5.5 : 4, G ? 6.5 : 9, G ? 4 : 6); sun.castShadow = k !== 'wire'; sun.shadow.mapSize.set(G ? 2048 : 1024, G ? 2048 : 1024);
    if (G) { sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; }
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(sun);
    // 엔진 마운트(고무): 블록 전체가 이 그룹 위에서 중력·관성력·토크 반력으로 출렁인다(physStep)
    mountG = new THREE.Group(); scene.add(mountG);
    phys.y = reduceMo ? 0 : 0.9; phys.vy = 0; phys.x = phys.vx = phys.rx = phys.vrx = phys.ry = phys.vry = phys.vrz = 0; phys.rz = reduceMo ? 0 : 0.05;
    const root = new THREE.Group(); root.rotation.z = -(E.tilt || 0) * Math.PI / 180; root.position.y = E.tilt ? 0.35 : 0; mountG.add(root);
    fireLight = new THREE.PointLight(cfg.fire, 0, 3.2); root.add(fireLight);

    if (k === 'wire') { const g = new THREE.GridHelper(12, 12, 0x00FF41, 0x00FF41); g.material.transparent = true; g.material.opacity = 0.22; g.position.y = -1.35; scene.add(g); }
    else { const f = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: cfg.shadow })); f.rotation.x = -Math.PI / 2; f.position.y = -1.35; f.receiveShadow = true; scene.add(f); }

    const add = (geo, mat, parent = root, edgeAngle = 30) => {
      const m = new THREE.Mesh(geo, mat); m.castShadow = k !== 'wire'; m.receiveShadow = k !== 'wire';
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, edgeAngle), M.line));
      parent.add(m); return m;
    };
    const gmat = new Map();   // 블렌더 재질은 마운트마다 한 번 복제해 단면 슬라이더(clipping)를 붙인다
    const glb = (name, parent = root) => {
      const o = G[name].clone();
      o.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = m.receiveShadow = true;
        if (!gmat.has(m.material)) { const x = m.material.clone(); x.clippingPlanes = CL; x.userData.keep = 0; gmat.set(m.material, x); }
        m.material = gmat.get(m.material);
      });
      parent.add(o); return o;
    };

    if (E.rotary) { buildRotary(root, add, M, k); finish(k); return; }
    const st = E.inline ? 0 : E.pins ? 0.24 : GAP * (E.narrow ? 0.5 : 0.42);
    // 뱅크 목록: 직렬 1줄, V·박서 2줄, W 4줄(VR 두 쌍을 큰 V각으로)
    const BK = E.w ? [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sv, r], idx) => ({ idx, side: sv, r, deg: sv * E.w.vee / 2 + r * E.w.vr / 2, e: r * 0.25, zs: (r > 0 ? GAP * 0.5 : 0) + (sv > 0 ? 0.26 : 0) - (GAP * 0.5 + 0.26) / 2 }))
      : E.inline ? [{ idx: 0, side: 0, deg: 0, e: 0, zs: 0 }] : [-1, 1].map((sv, idx) => ({ idx, side: sv, deg: sv * E.v / 2, e: sv * (E.off || 0), zs: sv > 0 ? st / 2 : -st / 2 }));
    const nb = E.n / BK.length, half = (nb - 1) * GAP / 2;   // 공유 핀: 오른쪽 뱅크를 로드 두께(Δz)만큼 비켜 놓음
    crank = new THREE.Group(); root.add(crank);
    // 크랭크축 본체·풀리·플라이휠
    const shaftLen = nb * GAP + 1.0;
    const sh = add(new THREE.CylinderGeometry(0.2, 0.2, shaftLen, 24), M.crank, crank); sh.rotation.x = Math.PI / 2;
    const pu = add(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 40), M.crank); pu.rotation.x = Math.PI / 2; pu.position.z = shaftLen / 2 + 0.05;
    const fw = add(new THREE.CylinderGeometry(1.05, 1.05, 0.14, 48), M.crank); fw.rotation.x = Math.PI / 2; fw.position.z = -shaftLen / 2 - 0.05;

    // 크랭크 암 한 장: 위는 핀을 감싸는 둥근 끝, 아래는 반달 평형추
    const arm = new THREE.Shape();
    arm.moveTo(0.24, R); arm.absarc(0, R, 0.24, 0, Math.PI, false); arm.lineTo(-0.24, 0); arm.lineTo(-0.6, 0);
    arm.absarc(0, 0, 0.6, Math.PI, Math.PI * 2, false); arm.lineTo(0.24, 0); arm.closePath();
    const armGeo = new THREE.ExtrudeGeometry(arm, { depth: 0.08, bevelEnabled: false, curveSegments: 16 }); armGeo.translate(0, 0, -0.04);

    zExt = shaftLen / 2 + 0.3; setClip();
    const ohvCam = () => E.inline ? new THREE.Vector3(-(BORE / 2 + 0.45), R + 0.75, 0) : new THREE.Vector3(0, R + 0.85, 0);
    const bar = (p0, p1, r, mat) => {   // 두 점을 잇는 막대(푸시로드·로커암)
      const d = p1.clone().sub(p0), len = d.length();
      const m = add(new THREE.CylinderGeometry(r, r, len, 8), mat); m.position.copy(p0).add(p1).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
    };
    for (const bk of BK) {
      const side = bk.side, a = bk.deg * Math.PI / 180, ax = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
      const qa = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax);
      const px = new THREE.Vector3(Math.cos(a), -Math.sin(a), 0), e = bk.e;   // 협각·VR: 실린더 축을 옆으로 비켜 지그재그로 엇갈리게
      for (let i = 0; i < nb; i++) {
        const num = E.w ? bk.idx * nb + i + 1 : numOf(E, side, i), z = -half + i * GAP + bk.zs;
        const at = (s) => ax.clone().multiplyScalar(s).addScaledVector(px, e).setZ(z);
        // 실린더(투명 관)·헤드·점화 플러그
        const ln = add(new THREE.CylinderGeometry(BORE / 2 + 0.05, BORE / 2 + 0.05, L + 0.9, 24, 1, true), M.liner, root, 40);
        ln.position.copy(at(R + L * 0.55 + 0.25)); ln.quaternion.copy(qa); ln.castShadow = false;
        if (!E.narrow && !E.w) { const hd = add(new THREE.BoxGeometry(BORE + 0.25, 0.32, GAP * 0.92), M.head); hd.position.copy(at(DECK + 0.2)); hd.quaternion.copy(qa); }
        const pl = add(new THREE.CylinderGeometry(0.07, 0.09, 0.42, 8), M.plug); pl.position.copy(at(DECK + 0.48)); pl.quaternion.copy(qa);
        // 피스톤 + 링 3줄
        const pg = new THREE.Group(); root.add(pg);
        if (G) glb('piston', pg);   // 링 홈·밸브 릴리프·핀·서클립까지 들어 있음
        else add(new THREE.CylinderGeometry(BORE / 2, BORE / 2, PH, 32), M.piston, pg, 40);
        if (k !== 'wire' && !G) for (const yy of [0.18, 0.06, -0.06].slice(0, E.rings || 3)) { const rg = new THREE.Mesh(new THREE.TorusGeometry(BORE / 2 + 0.003, 0.018, 6, 32), M.ring); rg.rotation.x = Math.PI / 2; rg.position.y = yy; pg.add(rg); }
        // 연소실(행정 색)
        const gasM = new THREE.MeshBasicMaterial({ clippingPlanes: CL, color: 0xffffff, transparent: true, opacity: k === 'wire' ? 0.35 : 0.62, depthWrite: false, blending: k === 'wire' ? THREE.AdditiveBlending : THREE.NormalBlending });
        const gas = new THREE.Mesh(new THREE.CylinderGeometry(BORE / 2 - 0.01, BORE / 2 - 0.01, 1, 24), gasM); root.add(gas);
        // 커넥팅 로드
        // 블렌더 로드: I빔(대단부→소단부, 길이 1을 늘림) + 대단부(캡·볼트·청동 베어링) + 소단부(부싱)
        const rod = G ? glb('rod_beam') : add(new THREE.BoxGeometry(0.16, 1, 0.1), M.rod);
        const be = G ? glb('rod_big') : add(new THREE.TorusGeometry(0.16, 0.05, 8, 20), M.rod); be.userData.big = 1;
        const se = G ? glb('rod_small') : null;
        // 크랭크 스로: 암 2장 + 핀, 크랭크와 함께 돈다
        // 크랭크 스로(암 2장 + 핀): 크랭크축 그룹 안에 핀 위상 δ 로 고정. 공유 핀이면 왼쪽 뱅크 차례에 한 번만, 핀을 길게
        const dlt = a * 180 / Math.PI - fireAt(num);   // 핀 위상 δ: 공유 핀이면 fireFromPins 가 좌우가 같은 핀이 되게 맞춰 둠
        if (!E.pins || side < 0) {
          const zc = E.pins ? -half + i * GAP : z, hw = E.pins ? st / 2 + 0.13 : 0.13;
          const thr = new THREE.Group(); thr.position.z = zc; thr.rotation.z = -dlt * Math.PI / 180; crank.add(thr);
          if (G) {   // 블렌더 크랭크 웹(평형추·오일 구멍·드릴 자국)과 연마한 핀
            for (const sz of [-1, 1]) { const w = glb('crank_web', thr); w.scale.set(R / 0.55, R / 0.55, 0.8); w.position.z = sz * hw; }
            const pin = glb('crank_pin', thr); pin.scale.z = hw * 2 + 0.04; pin.position.y = R;
          } else {
            add(armGeo, M.crank, thr).position.z = -hw;
            add(armGeo, M.crank, thr).position.z = hw;
            const pin = add(new THREE.CylinderGeometry(0.13, 0.13, hw * 2 + 0.04, 16), M.crank, thr); pin.rotation.x = Math.PI / 2; pin.position.y = R;
          }
        }
        // 흡기·배기 밸브: 버섯 모양, 캠(크랭크 절반 속도)에 맞춰 내려간다
        // 흡·배기 밸브: 보어를 가로질러 양쪽에, 바깥으로 18° 기울여(DOHC 경사각) 단다. 스프링은 헤드 자리와 리테이너 사이
        const vs = [-1, 1].map((sz) => {
          const qv = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -sz * CANT);
          const qq = qa.clone().multiply(qv), va = new THREE.Vector3(0, 1, 0).applyQuaternion(qq);
          const vg = new THREE.Group(); vg.quaternion.copy(qq); root.add(vg);
          add(new THREE.CylinderGeometry(0.15, 0.05, 0.05, 20), M.valve, vg, 40).position.y = 0.025;
          add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), M.valve, vg, 40).position.y = 0.28;
          add(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 12), M.valve, vg, 40).position.y = 0.53;   // 리테이너
          const base = at(DECK - 0.03).addScaledVector(px, sz * 0.2);
          vg.userData.base = base; vg.userData.va = va;
          const spr = k === 'wire' ? new THREE.Line(HELIX_PTS, M.line) : new THREE.Mesh(HELIX, M.spring);
          spr.castShadow = k !== 'wire'; spr.quaternion.copy(qq); spr.position.copy(base).addScaledVector(va, 0.3); root.add(spr);
          vg.userData.spr = spr; spr.visible = !E.desmo;   // 데스모드로믹: 스프링 대신 닫힘 캠
          return vg;
        });
        if (E.vt === 'OHV' || E.vt === 'SOHC') vs.forEach((vg, j) => {
          const ret = vg.userData.base.clone().addScaledVector(vg.userData.va, 0.55);   // 밸브 리테이너 위
          if (E.vt === 'SOHC') { const cp = ax.clone().multiplyScalar(DECK + 0.72).addScaledVector(px, e).setZ(z + (j ? 0.14 : -0.14)); bar(cp, ret, 0.045, M.rod); return; }
          const d = E.inline ? px.clone().negate() : px.clone().multiplyScalar(-Math.sign(a) || -1);   // 골짜기(캠 쪽) 방향
          const top = ret.clone().addScaledVector(d, 0.42).addScaledVector(ax, 0.08);
          const bot = ohvCam().setZ(z + (j ? 0.11 : -0.11)).addScaledVector(d, -0.05);
          bar(top, ret, 0.05, M.rod);   // 로커암
          const pr = bar(bot, top, 0.028, M.valve);   // 푸시로드: 밸브가 열릴 때 위로 밀림
          vg.userData.pr = pr; pr.userData.base = pr.position.clone(); pr.userData.dir = top.clone().sub(bot).normalize();
        });
        cyls.push({ num, a, ax, px, e, z, qa, pg, gas, gasM, rod, be, se, vEx: vs[0], vIn: vs[1] });
      }
    }
    cams = [];
    const vrHead = (deg, vr, zc, len, h, y, mat) => {   // VR 블록 하나를 덮는 헤드(또는 외피)
      const a = deg * Math.PI / 180, ax = new THREE.Vector3(Math.sin(a), Math.cos(a), 0), span = 2 * (0.25 + (DECK + 0.2) * Math.sin(vr / 2 * Math.PI / 180)) + BORE + 0.35;
      return [new THREE.BoxGeometry(span, h, len), ax.multiplyScalar(y).setZ(zc), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), Math.cos(a), 0))];
    };
    const wz = (sv) => (GAP * 0.25 + (sv > 0 ? 0.26 : 0) - (GAP * 0.5 + 0.26) / 2);
    if (E.w) for (const sv of [-1, 1]) { const [g, p, q] = vrHead(sv * E.w.vee / 2, E.w.vr, wz(sv), nb * GAP + GAP * 0.5, 0.36, DECK + 0.22); const hd = add(g, M.head); hd.position.copy(p); hd.quaternion.copy(q); }
    if (E.narrow) {   // 두 뱅크를 덮는 헤드 1개 + 캠축 2개(DOHC)
      const span = 2 * (E.off + (DECK + 0.2) * Math.sin(E.v / 2 * Math.PI / 180)) + BORE + 0.35, len = nb * GAP + GAP * 0.5;
      const hd = add(new THREE.BoxGeometry(span, 0.36, len), M.head); hd.position.set(0, DECK + 0.22, 0);
      for (const sx of [-1, 1]) {
        const cg = new THREE.Group(); cg.position.set(sx * span * 0.26, DECK + 0.56, 0); root.add(cg);
        const cs = add(new THREE.CylinderGeometry(0.1, 0.1, len, 12), M.crank, cg); cs.rotation.x = Math.PI / 2;
        for (let j = 0; j < E.n; j++) { const lb = add(new THREE.BoxGeometry(0.34, 0.16, 0.12), M.crank, cg); lb.position.z = -len / 2 + 0.35 + j * (len - 0.7) / (E.n - 1); lb.rotation.z = j * Math.PI / 2; lb.position.x = 0.06; }
        cams.push(cg);
      }
    }
    if ((E.vt === 'DOHC' || E.vt === 'DESMO') && !E.narrow) {   // 뱅크마다 흡기·배기 캠축 2개
      for (const bk of BK) {
        const a = bk.deg * Math.PI / 180, ax = new THREE.Vector3(Math.sin(a), Math.cos(a), 0), px = new THREE.Vector3(Math.cos(a), -Math.sin(a), 0);
        const len = nb * GAP + 0.3;
        for (const s2 of [-1, 1]) {
          const cg = new THREE.Group(); cg.position.copy(ax.clone().multiplyScalar(DECK + 0.56).addScaledVector(px, s2 * 0.36 + bk.e)).setZ(bk.zs); root.add(cg);
          const cs = add(new THREE.CylinderGeometry(0.08, 0.08, len, 12), M.crank, cg); cs.rotation.x = Math.PI / 2;
          for (let j = 0; j < nb; j++) { const lb = add(new THREE.BoxGeometry(0.26, 0.13, 0.1), M.crank, cg); lb.position.z = -half + j * GAP; lb.rotation.z = j * Math.PI / 2; lb.position.x = 0.05; }
          cams.push(cg);
        }
      }
    }
    if (E.vt === 'SOHC') {   // 뱅크마다 가운데 캠축 1개(로커암은 실린더마다)
      for (const bk of BK) {
        const a = bk.deg * Math.PI / 180, ax = new THREE.Vector3(Math.sin(a), Math.cos(a), 0), px = new THREE.Vector3(Math.cos(a), -Math.sin(a), 0);
        const cg = new THREE.Group(); cg.position.copy(ax.clone().multiplyScalar(DECK + 0.72).addScaledVector(px, bk.e)).setZ(bk.zs); root.add(cg);
        const cs = add(new THREE.CylinderGeometry(0.09, 0.09, nb * GAP + 0.3, 12), M.crank, cg); cs.rotation.x = Math.PI / 2;
        for (let j = 0; j < nb * 2; j++) { const lb = add(new THREE.BoxGeometry(0.28, 0.14, 0.09), M.crank, cg); lb.position.z = -half + Math.floor(j / 2) * GAP + (j % 2 ? 0.14 : -0.14); lb.rotation.z = j * Math.PI / 2; lb.position.x = 0.05; }
        cams.push(cg);
      }
    }
    if (E.vt === 'OHV') {   // 블록 안 캠축 1개(V 골짜기 / 직렬은 옆)
      const cg = new THREE.Group(); cg.position.copy(ohvCam()); root.add(cg);
      const cs = add(new THREE.CylinderGeometry(0.11, 0.11, nb * GAP + 0.4, 12), M.crank, cg); cs.rotation.x = Math.PI / 2;
      for (let j = 0; j < E.n * 2; j++) { const lb = add(new THREE.BoxGeometry(0.3, 0.15, 0.08), M.crank, cg); lb.position.z = -half + Math.floor(j / (E.inline ? 2 : 4)) * GAP + ((j % 4) - 1.5) * 0.11; lb.rotation.z = j * Math.PI / 2.7; lb.position.x = 0.05; }
      cams.push(cg);
    }
    if (E.balance) {   // 크랭크 아래 밸런스 샤프트(크랭크와 반대로 1:1) + 앞쪽 기어 한 쌍
      const bg = new THREE.Group(); bg.position.set(0, -0.85, 0); root.add(bg);
      const bs = add(new THREE.CylinderGeometry(0.08, 0.08, shaftLen - 0.4, 12), M.crank, bg); bs.rotation.x = Math.PI / 2;
      for (const zz of [-shaftLen / 2 + 0.6, shaftLen / 2 - 0.6]) { const w = add(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 24, 1, false, 0, Math.PI), M.head, bg); w.rotation.x = Math.PI / 2; w.position.z = zz; }
      const g2 = add(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 20), M.head, bg); g2.rotation.x = Math.PI / 2; g2.position.z = shaftLen / 2 - 0.15;
      const g1 = add(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 24), M.head); g1.rotation.x = Math.PI / 2; g1.position.z = shaftLen / 2 - 0.15;
      spin.push([bg, 1]);
    }
    if (E.dry) {   // 두카티 V4R 건식 클러치: 클러치 판이 밖으로 드러나 크랭크와 함께 돈다
      const cl = new THREE.Group(); cl.position.set(0, -0.2, -shaftLen / 2 - 0.35); root.add(cl);
      for (let j = 0; j < 7; j++) { const d = add(new THREE.CylinderGeometry(0.62, 0.62, 0.035, 12), j % 2 ? M.crank : M.head, cl); d.rotation.x = Math.PI / 2; d.position.z = -j * 0.06; }
      spin.push([cl, 1, -1]);
    }
    if (E.race) {   // 포르쉐 919: V자 골짜기의 싱글 터보 + 플라이휠 뒤 MGU-K
      const tb = new THREE.Group(); tb.position.set(0, DECK * 0.78, 0); root.add(tb);
      add(new THREE.TorusGeometry(0.42, 0.2, 12, 32), M.head, tb);
      const wh = add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 10), M.crank, tb); wh.rotation.x = Math.PI / 2;
      const ex = add(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 12), M.head, tb); ex.rotation.x = Math.PI / 2; ex.position.z = -0.6;
      spin.push([wh, 0, 6]);
      const mg = add(new THREE.CylinderGeometry(0.75, 0.75, 0.55, 32), M.head); mg.rotation.x = Math.PI / 2; mg.position.z = -shaftLen / 2 - 0.45;
    }
    // 외피(실린더 블록·크랭크케이스): 가장자리만 빛나는 반투명 Fresnel 셰이더
    const fres = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(k === 'wire' ? 0x00FF41 : cfg.edge === 0x000000 ? 0x3355AA : cfg.edge) } },
      vertexShader: '#include <clipping_planes_pars_vertex>\nvarying vec3 n;varying vec3 v;void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-mvPosition.xyz);gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}',
      fragmentShader: '#include <clipping_planes_pars_fragment>\nuniform vec3 c;varying vec3 n;varying vec3 v;void main(){\n#include <clipping_planes_fragment>\nfloat f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(c,.06+.75*f);}',
      transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: true, clippingPlanes: CL });
    const shell = (geo, pos, q) => { const m = new THREE.Mesh(geo, fres); m.position.copy(pos); if (q) m.quaternion.copy(q); m.visible = showShell; m.renderOrder = 5; root.add(m); shells.push(m); };
    if (E.w) for (const sv of [-1, 1]) { const [g, p, q] = vrHead(sv * E.w.vee / 2, E.w.vr, wz(sv), nb * GAP + GAP * 0.5 + 0.1, L + 0.75, R + L * 0.5 + 0.55); shell(g, p, q); }
    else for (const side of (E.inline ? [0] : [-1, 1])) {
      const a = side * E.v / 2 * Math.PI / 180, ax = new THREE.Vector3(Math.sin(a), Math.cos(a), 0), px = new THREE.Vector3(Math.cos(a), -Math.sin(a), 0);
      const qa = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax), zc = E.inline ? 0 : (side > 0 ? st / 2 : -st / 2);
      if (E.narrow && side > 0) break;
      const w = E.narrow ? 2 * (E.off + DECK * Math.sin(E.v / 2 * Math.PI / 180)) + BORE + 0.3 : BORE + 0.3;
      shell(new THREE.BoxGeometry(w, L + 0.75, nb * GAP + (E.narrow ? GAP * 0.5 : 0.1)), E.narrow ? new THREE.Vector3(0, R + L * 0.5 + 0.55, 0) : ax.clone().multiplyScalar(R + L * 0.5 + 0.55).addScaledVector(px, side * (E.off || 0)).setZ(zc), E.narrow ? null : qa);
    }
    shell(new THREE.CylinderGeometry(1.05, 1.05, shaftLen - 0.5, 28, 1, false, -Math.PI / 2, Math.PI), new THREE.Vector3(0, 0, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
    finish(k);
  }

  function finish(k) {
    // 올드맥: 1비트 망점(4×4 베이어) 후처리
    if (post) { post.rt.dispose(); post.q.geometry.dispose(); post.q.material.dispose(); post = null; }
    if (k === 'dither') {
      const rt = new THREE.WebGLRenderTarget(2, 2);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { t: { value: rt.texture }, px: { value: Math.max(1, renderer.getPixelRatio()) } },
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'uniform sampler2D t;uniform float px;varying vec2 u;'
          + 'float b(vec2 p){int x=int(mod(p.x,4.)),y=int(mod(p.y,4.));int i=x+y*4;'
          + 'float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (m[i]+.5)/16.;}'
          + 'void main(){vec4 c=texture2D(t,u);float l=pow(dot(c.rgb,vec3(.299,.587,.114)),.55);l=mix(1.,l,c.a);'
          + 'float v=l>b(floor(gl_FragCoord.xy/px))?1.:0.;gl_FragColor=vec4(vec3(v),1.);}',
      }));
      post = { rt, q, scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
      post.scene.add(q);
    }
    view.dataset.kind = k;
    if (ui.note) { const ev = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); ui.note.innerHTML = ev(E.note || '') + '<br><b>밸브 구동</b> ' + ev(VTXT[E.vt] + (VTX[engName] || '')) + (E.snd.txt ? '<br><b>소리</b> ' + ev(E.snd.txt) : '')
      + '<br><b>점화 주파수</b> ' + ev(fireHzTxt(E)); }
    legend();
    resize();
    pose(); draw();
  }

  // ---------- 로터리(방켈): 편심축 θ, 로터는 같은 방향으로 θ/3, 하우징은 에피트로코이드 ----------
  const RG = 1.45, EC = 0.25, RW = 0.45;   // 로터 꼭짓점 반지름, 편심량(= 링기어 0.75 − 고정기어 0.5), 로터 두께
  const troch = (t) => new THREE.Vector2(EC * Math.cos(3 * t) + RG * Math.cos(t), EC * Math.sin(3 * t) + RG * Math.sin(t));
  const flank = (k2, n2) => {   // 로터 한 면(꼭짓점 k2 → k2+1)의 볼록한 곡선, 로터 중심 기준
    const a0 = k2 * 2 * Math.PI / 3, a1 = a0 + 2 * Math.PI / 3, am = (a0 + a1) / 2, pts = [];
    const p0 = new THREE.Vector2(Math.cos(a0) * RG, Math.sin(a0) * RG), p1 = new THREE.Vector2(Math.cos(a1) * RG, Math.sin(a1) * RG), cp = new THREE.Vector2(Math.cos(am) * RG * 0.78, Math.sin(am) * RG * 0.78);
    for (let j = 0; j <= n2; j++) { const t = j / n2; pts.push(new THREE.Vector2().addScaledVector(p0, (1 - t) ** 2).addScaledVector(cp, 2 * t * (1 - t)).addScaledVector(p1, t * t)); }
    return pts;
  };
  let rot = null;
  function buildRotary(root, add, M, k) {
    const asm = new THREE.Group(); asm.position.y = 0.75; asm.rotation.z = Math.PI / 2; root.add(asm);   // 긴 축을 세로로
    crank = new THREE.Group(); asm.add(crank);
    const zr = [-0.36, 0.36], shaftLen = 2.8;
    const sh = add(new THREE.CylinderGeometry(0.2, 0.2, shaftLen, 24), M.crank, crank); sh.rotation.x = Math.PI / 2;
    const hous = new THREE.Shape(), hole = new THREE.Path(), N = 96;
    for (let j = 0; j <= N; j++) { const t = j / N * Math.PI * 2, p = troch(t), o = p.clone().multiplyScalar(1 + 0.32 / p.length()); (j ? hous.lineTo(o.x, o.y) : hous.moveTo(o.x, o.y)); (j ? hole.lineTo(p.x, p.y) : hole.moveTo(p.x, p.y)); }
    hous.holes.push(hole);
    const rs = new THREE.Shape(); flank(0, 12).concat(flank(1, 12).slice(1), flank(2, 12).slice(1)).forEach((p, j) => (j ? rs.lineTo(p.x, p.y) : rs.moveTo(p.x, p.y)));
    const rgeo = new THREE.ExtrudeGeometry(rs, { depth: RW * 0.9, bevelEnabled: false }); rgeo.translate(0, 0, -RW * 0.45);
    const hgeo = new THREE.ExtrudeGeometry(hous, { depth: RW, bevelEnabled: false, curveSegments: 4 }); hgeo.translate(0, 0, -RW / 2);
    rot = { rotors: [], ch: [], asm };
    zr.forEach((z, ri) => {
      const hs = add(hgeo, M.liner, asm, 20); hs.position.z = z; hs.castShadow = false;
      const rg = new THREE.Group(); rg.position.z = z; asm.add(rg);
      add(rgeo, M.piston, rg, 20);
      add(new THREE.TorusGeometry(0.75, 0.05, 8, 40), M.ring, rg);   // 로터 안쪽 링기어
      const lobe = add(new THREE.CylinderGeometry(0.6, 0.6, RW * 0.8, 28), M.crank, crank); lobe.rotation.x = Math.PI / 2; lobe.position.set(ri ? -EC : EC, 0, z);   // 편심 로브(두 로터 180° 반대)
      const fg = add(new THREE.CylinderGeometry(0.5, 0.5, RW * 0.95, 24), M.rod, asm); fg.rotation.x = Math.PI / 2; fg.position.z = z;   // 고정 기어
      for (const yy of [-0.28, 0.28]) { const pl = add(new THREE.CylinderGeometry(0.07, 0.09, 0.42, 8), M.plug, asm); pl.position.set(yy, -(RG - EC) - 0.45, z); }   // 스파크 플러그 2개(리딩·트레일링)
      const chs = [0, 1, 2].map((f) => {
        const m = new THREE.MeshBasicMaterial({ clippingPlanes: CL, color: 0xffffff, transparent: true, opacity: k === 'wire' ? 0.35 : 0.62, depthWrite: false, side: THREE.DoubleSide, blending: k === 'wire' ? THREE.AdditiveBlending : THREE.NormalBlending });
        const me = new THREE.Mesh(new THREE.BufferGeometry(), m); me.position.z = z + RW * 0.46; asm.add(me);
        const c = { rotor: ri + 1, f, me, m, ph: undefined }; rot.ch.push(c); return c;
      });
      rot.rotors.push({ rg, ri, chs });
    });
    // 흡기·배기 포트(플러그 반대쪽)
    for (const sx of [-0.55, 0.55]) { const pt = add(new THREE.BoxGeometry(0.34, 0.6, RW * 2.4), M.head, asm); pt.position.set(sx, RG - EC + 0.55, 0); }
    zExt = shaftLen / 2 + 0.3; setClip();
  }
  function poseRotary() {
    const T = -theta * Math.PI / 180;   // 편심축 각(크랭크와 같은 방향)
    crank.rotation.z = T;
    let last = null, lastPh = 1e9, fireOn = null;
    for (const r of rot.rotors) {
      const Tr = T + (r.ri ? Math.PI : 0), phi = Tr / 3;
      r.rg.position.set(EC * Math.cos(Tr), EC * Math.sin(Tr), r.rg.position.z); r.rg.rotation.z = phi;
      for (const c of r.chs) {
        const t0 = phi + c.f * 2 * Math.PI / 3, pts = [];
        for (let j = 0; j <= 14; j++) pts.push(troch(t0 + j / 14 * 2 * Math.PI / 3));
        const fl = flank(c.f, 14).reverse().map((p) => p.clone().rotateAround(new THREE.Vector2(), phi).add(new THREE.Vector2(EC * Math.cos(Tr), EC * Math.sin(Tr))));
        const old = c.me.geometry; c.me.geometry = new THREE.ShapeGeometry(new THREE.Shape(pts.concat(fl))); old.dispose();
        const mid = troch(t0 + Math.PI / 3), psi = ((Math.atan2(mid.y, mid.x) * 180 / Math.PI) % 360 + 360) % 360;
        // 면의 위치 ψ(하우징 기준, 회전 방향은 −)로 행정: 플러그 쪽 단축(ψ=270°)이 압축 상사점
        const ph = ((((270 - psi) % 360) + 360) % 360) * 2;   // 0=점화 … 720, 실린더 엔진과 같은 눈금(폭발→배기→흡입→압축)
        c.ph = ph;
        const stk = Math.floor(ph / 180);
        if (ph >= 720 - ADV) c.m.color.setHex(0xffffff);
        else if (stk === 0 && ph < 30) c.m.color.setHex(0xffffff).lerp(flash.setHex(cfg.st[0]), ph / 30);
        else c.m.color.setHex(cfg.st[stk]);
        if (ph < lastPh) { lastPh = ph; last = c; }
        if ((stk === 0 && ph < 50) || ph >= 720 - ADV) fireOn = c;
      }
    }
    fireLight.intensity = fireOn ? (cfg.kind === 'metal' ? 6 : 3) : 0;
    if (fireOn) fireLight.position.set(0, -(RG - EC) - 0.2, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2).add(rot.asm.position);
    if (ui.order) ui.order.innerHTML = '<b>점화순서</b> ' + E.order.map((n) => '<span' + (last && n === last.rotor ? ' class="on"' : '') + '>' + n + '</span>').join('-');
    if (ui.info) ui.info.textContent = E.info + ' · 점화간격 ' + gapTxt() + ' · 편심축 ' + Math.floor(theta % 360) + '°';
  }

  function legend() {
    if (!ui.legend) return;
    ui.legend.innerHTML = STROKES.map((s, i) => '<span><i style="background:' + hex(cfg.st[i]) + '"></i>' + s + '</span>').join('');
  }

  const gapTxt = () => {
    if (E.gapTxt) return E.gapTxt;
    if (!E.fire) return Math.round(720 / E.n) + '°';
    const g = E.fire.map((t, i) => ((E.fire[(i + 1) % E.n] - t) % 720 + 720) % 720 || 720);
    return g.every((x) => x === g[0]) ? g[0] + '°' : g.join('/') + '° (불균등)';
  };
  const fireAt = (num) => (E.fire ? E.fire[E.order.indexOf(num)] : E.order.indexOf(num) * 720 / E.n);
  const Y = new THREE.Vector3(0, 1, 0);
  function pose() {
    if (E.rotary) { poseRotary(); shake.fx = shake.fy = shake.mx = shake.my = 0; shake.tp = 1; return; }   // 로터리: 왕복 질량이 없어 관성력이 거의 없음
    let last = null, lastPh = 1e9, fireOn = null, fx = 0, fy = 0, mx = 0, my = 0, gp = 0;
    for (const c of cyls) {
      const ph = ((theta - fireAt(c.num)) % 720 + 720) % 720, rel = ph * Math.PI / 180, pa = c.a + rel;
      const pinP = new THREE.Vector3(Math.sin(pa) * R, Math.cos(pa) * R, c.z);
      const d = R * Math.cos(rel) + Math.sqrt(L * L - (R * Math.sin(rel) - c.e) ** 2);
      const on = (s) => c.ax.clone().multiplyScalar(s).addScaledVector(c.px, c.e).setZ(c.z);
      const pp = on(d);
      c.pg.position.copy(on(d + PH / 2 - 0.08)); c.pg.quaternion.copy(c.qa);
      const dir = pp.clone().sub(pinP);
      c.be.position.copy(pinP);
      const rl = dir.length(); c.rod.quaternion.setFromUnitVectors(Y, dir.normalize()); c.rod.scale.y = rl;
      if (c.se) { c.rod.position.copy(pinP); c.be.quaternion.copy(c.rod.quaternion); c.se.position.copy(pp); c.se.quaternion.copy(c.rod.quaternion); }
      else c.rod.position.copy(pinP).add(pp).multiplyScalar(0.5);
      // 왕복 관성력(블록이 받는 힘 = 피스톤 가속도의 반대, 실린더 축 방향): 1차 cos θ + 2차 λ cos 2θ. 실린더 위치(z)만큼 우력도 생김
      const k1 = Math.cos(rel) + (R / L) * Math.cos(2 * rel) * (E.balance ? 0.15 : 1);
      fx += c.ax.x * k1; fy += c.ax.y * k1; mx -= c.z * c.ax.y * k1; my += c.z * c.ax.x * k1;
      gp += gasT(ph);
      const top = d + PH - 0.08, dh = DECK + 0.04 - top;
      c.gas.position.copy(on(top + dh / 2)); c.gas.scale.y = Math.max(0.02, dh); c.gas.quaternion.copy(c.qa);
      const stk = Math.floor(ph / 180);
      if (ph >= 720 - ADV) c.gasM.color.setHex(0xffffff);   // 상사점 15° 전(BTDC) 스파크 플러그 점화: 흰 섬광
      else if (stk === 0 && ph < 30) c.gasM.color.setHex(0xffffff).lerp(flash.setHex(cfg.st[0]), ph / 30);   // → 폭발색으로 팽창 발광
      else c.gasM.color.setHex(cfg.st[stk]);
      const LH = E.vtec ? (vt ? 0.13 : 0.085) : 0.11, LD = E.vtec ? (vt ? 280 : 220) : 240;   // VTEC: 고속 캠 전환
      const lift = (cen) => { const dd = ph - cen; return Math.abs(dd) <= LD / 2 ? LH * Math.cos(Math.PI * dd / LD) ** 2 : 0; };   // cos² 캠 양정
      for (const [v, h] of [[c.vEx, lift(270)], [c.vIn, lift(450)]]) {
        v.position.copy(v.userData.base).addScaledVector(v.userData.va, -h);
        v.userData.spr.scale.y = SPRING - h;   // 열릴수록 스프링이 눌린다
        if (v.userData.pr) v.userData.pr.position.copy(v.userData.pr.userData.base).addScaledVector(v.userData.pr.userData.dir, h * 0.9);   // OHV 푸시로드
      }
      c.ph = ph;
      if (ph < lastPh) { lastPh = ph; last = c; }
      if ((stk === 0 && ph < 50) || ph >= 720 - ADV) fireOn = c;
    }
    Object.assign(shake, { fx, fy, mx, my, tp: gp / (E.n * GAS_MEAN) });   // tp: 순간 가스 토크 ÷ 평균(기통이 적을수록 출렁임이 큼)
    cams.forEach((cg) => { cg.children.forEach((m, j) => { if (j) m.rotation.z = (j - 1) * Math.PI / 2 - theta * Math.PI / 360; }); });   // 캠은 크랭크의 절반 속도
    crank.rotation.z = -theta * Math.PI / 180;
    spin.forEach(([o, k2, f]) => { o.rotation[k2 ? 'z' : 'y'] = (f || 1) * theta * Math.PI / 180; });
    fireLight.intensity = fireOn ? (cfg.kind === 'metal' ? 6 : 3) : 0;
    if (fireOn) fireLight.position.copy(fireOn.ax.clone().multiplyScalar(DECK - 0.25).addScaledVector(fireOn.px, fireOn.e).setZ(fireOn.z));
    if (ui.order) ui.order.innerHTML = '<b>점화순서</b> ' + E.order.map((n) => '<span' + (last && n === last.num ? ' class="on"' : '') + '>' + n + '</span>').join('-');
    if (ui.info) ui.info.textContent = (E.info || (E.inline ? '직렬 ' + E.n + '기통' : 'V각 ' + E.v + '°')) + ' · 점화간격 ' + gapTxt() + ' · 크랭크 ' + Math.floor(theta % 720) + '°';
  }

  function draw() {
    if (post) { renderer.setRenderTarget(post.rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(post.scene, post.cam); }
    else renderer.render(scene, cam);
  }

  function resize() {
    const w = view.clientWidth || 240, h = view.clientHeight || 180;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    cam.aspect = w / h; cam.updateProjectionMatrix();
    if (post) { const p = renderer.getPixelRatio(); post.rt.setSize(Math.round(w * p), Math.round(h * p)); }
  }

  // 끌어서 돌리기·휠 확대
  const cv = renderer.domElement;
  cv.style.touchAction = 'none'; cv.style.cursor = 'grab';
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
    let x = e.clientX, y = e.clientY;
    const mv = (ev) => { orb.az -= (ev.clientX - x) * 0.012; orb.el = Math.max(-0.2, Math.min(1.25, orb.el + (ev.clientY - y) * 0.01)); x = ev.clientX; y = ev.clientY; placeCam(); if (paused) draw(); };
    const up = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.style.cursor = 'grab'; };
    cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); orb.dist = Math.max(6.5, Math.min(22, orb.dist * (e.deltaY > 0 ? 1.08 : 1 / 1.08))); placeCam(); if (paused) draw(); }, { passive: false });

  // 보일 때만 돈다 (위젯 숨김·탭 숨김·화면 밖이면 멈춤)
  let visible = false, raf = 0, prev = 0;
  // ---------- 소리 (업그레이드판): 서브프레임 예약, 비대칭 연소 파형+머플러 공명+배기통 IR, 실린더별 편차,
  // 엔진별 시그니처(V8 저음·로터리·건식 클러치·터보/기어 와인), 가속 시 필터 개방·감속 오버런 팝 ----------
  // ---------- 업그레이드된 엔진 사운드 엔진 ----------
  const snd = {
    on: false, ac: null, out: null, lp: null, muffler: null,
    air: null, turbo: null, tOsc: null, gear: null, gOsc: null,
    buf: {}, lastRpm: 0, load: 0,
  };
  const vol = () => {
    try {
      const v = (window.THEME ? window.THEME.get() : {}).vol;
      return (typeof v === 'number' ? v : 70) / 100;
    } catch (e) { return 0.7; }
  };

  function makeExhaustIR(ac) {
    // 55ms 짧은 배기통/엔진룸 임펄스 응답 (외부 파일 불필요)
    const len = Math.round(ac.sampleRate * 0.055);
    const ir = ac.createBuffer(1, len, ac.sampleRate);
    const d = ir.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / ac.sampleRate;
      const env = Math.exp(-t * 65);
      // 초기 금속 반사음 + 저중역 배기통 잔향
      d[i] = (i < 12 ? (1 - i / 12) * 0.8 : 0) + (Math.random() * 2 - 1) * env * 0.35;
    }
    return ir;
  }

  function sndInit() {
    if (snd.ac) return snd.ac;
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    const ac = snd.ac = new A();

    // 1) Soft-clipping WaveShaper
    const ws = ac.createWaveShaper();
    const cv = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) cv[i] = Math.tanh((i / 511.5 - 1) * 1.45);
    ws.curve = cv;

    // 2) 머플러 공명 필터 (저역 펀치 + 중저역 바디)
    const muf = snd.muffler = ac.createBiquadFilter();
    muf.type = 'peaking'; muf.frequency.value = 115; muf.Q.value = 1.6; muf.gain.value = 5.0;

    const body = ac.createBiquadFilter();
    body.type = 'peaking'; body.frequency.value = 460; body.Q.value = 1.1; body.gain.value = 2.5;

    // 3) 동적 Lowpass (스로틀 부하에 따라 900 ~ 4200 Hz 개방)
    const lp = snd.lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1800; lp.Q.value = 0.8;

    // 4) 배기통 공간감 Convolver (Dry 75% + Wet 25%)
    const conv = ac.createConvolver();
    conv.buffer = makeExhaustIR(ac);
    const dryG = ac.createGain(); dryG.gain.value = 0.75;
    const wetG = ac.createGain(); wetG.gain.value = 0.25;

    snd.out = ac.createGain();
    // 뱅크별 좌우 위치(왼쪽 뱅크·가운데·오른쪽 뱅크)
    snd.bus = [-0.45, 0, 0.45].map((pv) => { const g = ac.createGain(); if (ac.createStereoPanner) { const pn = ac.createStereoPanner(); pn.pan.value = pv; g.connect(pn); pn.connect(snd.out); } else g.connect(snd.out); return g; });
    snd.out.connect(ws);
    ws.connect(muf); muf.connect(body); body.connect(lp);
    lp.connect(dryG); dryG.connect(ac.destination);
    lp.connect(conv); conv.connect(wetG); wetG.connect(ac.destination);

    // 5) 흡·배기 공기 흐름 노이즈
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.65;
    snd.air = ac.createGain(); snd.air.gain.value = 0;
    ns.connect(bp); bp.connect(snd.air); snd.air.connect(snd.out); ns.start();

    // 6) 레이스 터보 스풀 & 직선 기어 와인
    const to = ac.createOscillator(); to.type = 'sine';
    snd.turbo = ac.createGain(); snd.turbo.gain.value = 0;
    to.connect(snd.turbo); snd.turbo.connect(snd.out); to.start(); snd.tOsc = to;

    const go = ac.createOscillator(); go.type = 'triangle';
    snd.gear = ac.createGain(); snd.gear.gain.value = 0;
    go.connect(snd.gear); snd.gear.connect(snd.out); go.start(); snd.gOsc = go;

    // 7) 물리 모델 합성기(AudioWorklet): 준비되면 위의 펄스 재생기 대신 이것이 소리를 낸다.
    //    AudioWorklet 을 못 쓰는 환경(오래된 브라우저·file://)이면 위의 재생기가 그대로 쓰인다
    if (ac.audioWorklet && typeof AudioWorkletNode === 'function') {
      ac.audioWorklet.addModule(new URL('./engine-worklet.js?v=20261206a', import.meta.url)).then(() => {
        const node = new AudioWorkletNode(ac, 'engine-synth', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
        snd.wkGain = ac.createGain(); snd.wkGain.gain.value = 0;
        node.connect(snd.wkGain); snd.wkGain.connect(ac.destination);
        snd.wk = node; snd.wkName = null;
        snd.out.gain.setTargetAtTime(0, ac.currentTime, 0.05);   // 옛 재생기는 끈다
      }).catch(() => {});
    }
    return ac;
  }

  // 물리 모델 합성기에 매 프레임 회전수·부하를 넘긴다
  function wkFrame() {
    const ac = snd.ac, now = ac.currentTime, P = snd.wk.parameters;
    if (snd.wkName !== engName) { snd.wkName = engName; snd.wk.port.postMessage({ cfg: synthConfig(engName) }); }
    const idle = E.idle || 700, top = E.lim || 7000, pedal = Math.max(0, Math.min(1, (thr - idle) / (top - idle)));
    // 부하: 가속 중(목표보다 낮음)·다이노는 풀 스로틀, 목표보다 높으면 스로틀 닫힘(오버런), 유지 중엔 페달만큼
    const load = lim ? 0 : dyno || real < thr - 150 ? 1 : real > thr + 250 ? 0.02 : 0.15 + 0.45 * pedal;
    P.get('rpm').setTargetAtTime(real, now, 0.012);
    P.get('load').setTargetAtTime(load, now, 0.03);
    P.get('cut').setValueAtTime(lim ? 1 : 0, now);
    P.get('vt').setValueAtTime(vt ? 1 : 0, now);
    snd.wkGain.gain.setTargetAtTime(paused || !snd.on ? 0 : 1.1 * vol(), now, 0.04);
  }

  function pulseBuf(f, isRotary) {
    // 비대칭 연소 압력 파형 (Sawtooth 유사 배음 롤오프 + 점화 초기 임펄스)
    const key = (isRotary ? 'R_' : 'P_') + Math.round(f);
    if (snd.buf[key]) return snd.buf[key];
    const ac = snd.ac, n = Math.round(ac.sampleRate * 0.28);
    const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    const dec = 26 + rpm * 0.015;
    const harmCount = isRotary ? 7 : 5;

    for (let i = 0; i < n; i++) {
      const t = i / ac.sampleRate;
      const attack = Math.min(1.0, t / 0.0025); // 2.5ms 급격한 압력 상승
      const env = attack * Math.exp(-t * dec);
      let wave = 0;
      for (let k = 1; k <= harmCount; k++) {
        wave += Math.sin(2 * Math.PI * f * k * t) / Math.pow(k, isRotary ? 0.95 : 1.18);
      }
      const burst = (Math.random() * 2 - 1) * Math.exp(-t * 110) * 0.38;
      d[i] = wave * env * 0.36 + burst;
    }
    return (snd.buf[key] = b);
  }

  let tick = null, clutchTick = null, popBuffer = null;
  function tickBuf() {
    if (tick) return tick;
    const ac = snd.ac, n = Math.round(ac.sampleRate * 0.025), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / ac.sampleRate * 280) * (i % 6 < 3 ? 1 : -1);
    return (tick = b);
  }
  function clutchBuf() {
    // 두카티 건식 클러치 특유의 금속성 찰랑거림 (2.4 kHz + 3.3 kHz)
    if (clutchTick) return clutchTick;
    const ac = snd.ac, n = Math.round(ac.sampleRate * 0.045), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const t = i / ac.sampleRate;
      d[i] = (Math.sin(2 * Math.PI * 2400 * t) + 0.7 * Math.sin(2 * Math.PI * 3350 * t)) * Math.exp(-t * 120) * 0.3;
    }
    return (clutchTick = b);
  }
  function popBuf() {
    // 감속 오버런 백파이어/팝콘음
    if (popBuffer) return popBuffer;
    const ac = snd.ac, n = Math.round(ac.sampleRate * 0.065), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const t = i / ac.sampleRate;
      d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 55) * 0.85 + Math.sin(2 * Math.PI * 95 * t) * Math.exp(-t * 45) * 0.4;
    }
    return (popBuffer = b);
  }

  function playAt(buf, g, rate = 1, when = 0, bus = null) {
    const s2 = snd.ac.createBufferSource(), gn = snd.ac.createGain();
    s2.buffer = buf; s2.playbackRate.value = rate; gn.gain.value = g;
    s2.connect(gn); gn.connect(bus || snd.out);
    s2.start(when || snd.ac.currentTime);
  }

  // 실제 폭발음: 배기 압력 펄스 한 번 = 급상승 후 감쇠하는 압력 + 머플러 공명(저음) + 헤더 울림(중음) + 가스 분출 잡음.
  // 실제 회전수로 1초에 수백 번 겹쳐 울리게 하면 점화 주파수가 곧 엔진 음높이가 된다(V8 6,500rpm = 433Hz 점화)
  function exVariants() {
    if (snd.exE === E) return snd.ex;
    const ac = snd.ac, sr = ac.sampleRate, n = Math.round(sr * 0.05);
    const S = E.snd || {}, pipe = S.pipe || 92, hdr = S.hdr || 600, tau = (S.tau || 20) / 1000, gasA = S.gas == null ? (E.rotary ? 0.9 : 0.6) : S.gas;   // 엔진별 머플러 공명·헤더 울림
    snd.ex = [0, 1, 2, 3].map(() => {
      const b = ac.createBuffer(1, n, sr), d = b.getChannelData(0); let lp = 0;
      const ph1 = Math.random() * 0.4, ph2 = Math.random() * 6;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const blow = (1 - Math.exp(-t / 0.0005)) * Math.exp(-t / 0.0055);                 // 압력 파열
        const ring = Math.sin(2 * Math.PI * pipe * t + ph1) * Math.exp(-t / tau);           // 머플러 공명
        const head = Math.sin(2 * Math.PI * hdr * t + ph2) * Math.exp(-t / 0.006);          // 헤더 울림
        lp += 0.25 * ((Math.random() * 2 - 1) - lp);                                        // 걸러진 가스 잡음
        d[i] = blow * 0.9 + ring * 0.5 + head * (E.rotary ? 0.35 : 0.22) + lp * Math.exp(-t / 0.004) * gasA;
      }
      return b;
    });
    snd.cylAmp = Array.from({ length: E.n }, () => 0.9 + Math.random() * 0.2);   // 실린더마다 연소가 조금씩 다름
    snd.exE = E; snd.ev = null;
    return snd.ex;
  }
  function fireEvents() {   // 한 사이클(720°) 안의 점화 각(BTDC 15° 진각) · 실린더 · 뱅크
    if (snd.ev && snd.evE === E) return snd.ev;
    const ev = E.rotary ? [0, 180, 360, 540].map((a, i) => ({ a, i: i % 2, b: i % 2 ? 2 : 0 }))
      : cyls.map((c, i) => ({ a: ((fireAt(c.num) - ADV) % 720 + 720) % 720, i, b: c.a < -1e-3 ? 0 : c.a > 1e-3 ? 2 : 1 }));
    ev.sort((x, y) => x.a - y.a);
    snd.evE = E; snd.aTh = snd.aTh || 0;
    return (snd.ev = ev);
  }
  function scheduleFires(now) {   // 실제 회전수로 앞으로 60ms 동안의 폭발을 정확한 시각에 예약
    const ex = exVariants(), ev = fireEvents(); if (!ev.length) return;
    if (!snd.aT || snd.aT < now) snd.aT = now;
    const horizon = now + 0.06, degS = Math.max(1, real * 6), idle = E.idle || 700, top = E.lim || 7000;
    const thrF = Math.max(0, Math.min(1, (thr - idle) / (top - idle))), overrun = thrF < 0.08 && real > idle * 1.6;
    const rate = real / 60 * (E.rotary ? 2 : E.n / 2), norm = 1 / Math.sqrt(Math.max(1, rate / 45));
    let guard = 0;
    while (snd.aT < horizon && guard++ < 400) {
      let nx = ev.find((x) => x.a > snd.aTh + 1e-6), wrap = 0;
      if (!nx) { nx = ev[0]; wrap = 720; }
      const dth = nx.a + wrap - snd.aTh, tEv = snd.aT + dth / degS;
      if (tEv > horizon) { snd.aTh = (snd.aTh + (horizon - snd.aT) * degS) % 720; snd.aT = horizon; break; }
      snd.aTh = nx.a; snd.aT = tEv;
      if (lim) continue;   // 리미터: 연료 차단 → 폭발 없음
      const S = E.snd || {}, rough = S.rough || 0;
      let jit = 0.85 + Math.random() * 0.3 * (real < idle * 1.3 ? 1.6 : 1) + (Math.random() - 0.5) * rough;   // 공회전·불균등 엔진은 더 거칠게
      if (S.idleBrap && real < idle * 1.5 && Math.random() < 0.35) jit *= 0.35 + Math.random() * 0.4;   // 로터리 공회전 브랍
      const dly = S.delay ? (S.delay[(cyls[nx.i] ? cyls[nx.i].num : 1) - 1] || 0) / degS : 0;   // 부등장 헤더: 배기 도착 지연
      if (S.tick && Math.random() < 0.8) playAt(tickBuf(), 0.03 * S.tick, 1.3 + Math.random() * 0.2, tEv - 0.004, snd.bus[nx.b]);   // 직분사 인젝터
      const g = 0.5 * norm * (0.45 + 0.65 * thrF + 0.3 * Math.max(0, snd.load)) * (overrun ? 0.4 : 1) * (snd.cylAmp[nx.i % snd.cylAmp.length] || 1) * jit;
      playAt(ex[(Math.random() * 4) | 0], g, 0.98 + (nx.i % 4) * 0.012 + Math.random() * 0.01, tEv + dly, snd.bus[nx.b]);
    }
  }

  function sndFrame(prevPh, dt) {
    const r240 = Math.min(1, real / (E.lim || 6000)) * 240;   // 엔진마다 리미터를 240 으로 맞춘 눈금
    if (!snd.on || !snd.ac) return;
    if (snd.wk) { wkFrame(); return; }   // 물리 모델 합성기가 준비됐으면 그쪽만 쓴다
    const v = vol(), now = snd.ac.currentTime;

    // 스로틀 가속/감속 부하 계산 (-1 ~ +1)
    const dRpm = (real - snd.lastRpm) * 0.04;
    snd.lastRpm = real;
    snd.load = snd.load * 0.88 + Math.max(-1, Math.min(1, dRpm * 0.25)) * 0.12;

    // 엔진 타입별 머플러 공명 튜닝
    const isV8 = (E.v === 90 && E.n === 8);
    snd.muffler.frequency.setTargetAtTime(isV8 ? 92 : E.rotary ? 160 : 115, now, 0.1);
    snd.muffler.gain.setTargetAtTime(isV8 ? 8.5 : E.rotary ? 2.0 : 5.0, now, 0.1);

    // 스로틀 부하에 따른 Lowpass 개방
    const SS = E.snd || {};
    const targetCutoff = Math.max(950, Math.min(5200, 1250 + r240 * 6.5 + Math.max(0, snd.load) * 1800 + (vt ? 900 : 0) + (SS.bright || 0)));   // VTEC: 흡기음이 날카로워짐
    snd.lp.frequency.setTargetAtTime(targetCutoff, now, 0.06);

    const loadBoost = 1.0 + Math.max(0, snd.load) * 0.35;
    snd.out.gain.setTargetAtTime(paused ? 0 : 0.9 * v * loadBoost, now, 0.04);
    snd.air.gain.setTargetAtTime(paused ? 0 : (0.02 + 0.06 * r240 / 240) * (SS.induct || 1) * (vt ? 1.8 : 1), now, 0.08);   // 흡기음(VTEC 때 커짐)

    // 레이스 터보 & 직선 기어 와인
    const tb = SS.turbo || 0;
    snd.turbo.gain.setTargetAtTime(paused || !tb ? 0 : tb * (0.006 + 0.05 * r240 / 240) * (0.4 + 0.6 * Math.max(0, snd.load + 0.5)), now, 0.08);   // 터보 휘슬: 부하가 걸릴수록
    snd.tOsc.frequency.setTargetAtTime(950 + r240 * 9, now, 0.15);
    snd.gear.gain.setTargetAtTime(paused || !SS.whine ? 0 : 0.006 + 0.015 * r240 / 240, now, 0.08);   // 기어·전기 모터 윙
    snd.gOsc.frequency.setTargetAtTime(1400 + r240 * 12, now, 0.15);

    if (paused) return;

    // 서브프레임 통과 비율 계산 (0..1)
    const crossedFrac = (a, b, x) => {
      if (a <= b) {
        if (a < x && x <= b) return (x - a) / Math.max(1e-6, b - a);
      } else {
        if (x > a || x <= b) {
          const span = (720 - a) + b;
          const dist = x > a ? (x - a) : (720 - a + x);
          return dist / Math.max(1e-6, span);
        }
      }
      return -1;
    };

    scheduleFires(now);
    // 건식 클러치(두카티 V4R): 낮은 회전에서 찰랑거림
    if (E.dry && real < 4000 && Math.random() < (dt || 0.016) * 9) playAt(clutchBuf(), 0.05, 0.95 + Math.random() * 0.12, now + Math.random() * 0.03);
    // 급감속(스로틀 닫고 회전 높음): 배기 오버런 팝·크래클
    if (snd.load < -0.12 && real > (E.idle || 700) * 1.8 && Math.random() < (dt || 0.016) * 7 * ((E.snd || {}).pops || 1)) playAt(popBuf(), 0.3, 0.85 + Math.random() * 0.35, now + Math.random() * 0.04);
  }

  function setSound(v) {
    if (v && !sndInit()) return false;
    snd.on = v;
    if (v) snd.ac.resume();
    else if (snd.ac) {
      snd.out.gain.setTargetAtTime(0, snd.ac.currentTime, 0.03);
      if (snd.wkGain) snd.wkGain.gain.setTargetAtTime(0, snd.ac.currentTime, 0.03);
      setTimeout(() => { if (!snd.on) snd.ac.suspend(); }, 200);
    }
    return v;
  }

  const loop = (t) => {
    raf = 0;
    if (!visible || document.hidden) { if (snd.wkGain) snd.wkGain.gain.setTargetAtTime(0, snd.ac.currentTime, 0.05); return; }   // 위젯이 안 보이면 소리도 끔
    const dt = prev ? Math.min(0.05, (t - prev) / 1000) : 0; prev = t;
    const prevPh = (E.rotary && rot ? rot.ch : cyls).map((c) => c.ph);
    if (!paused) {
      // 실제 회전수: 슬라이더는 스로틀(목표). 엔진 관성대로 오르고(가벼운 엔진일수록 빠름) 엔진 브레이크로 내려감.
      // 레드존에서 스로틀을 끝까지 열면 리미터에 닿아 연료 차단 → 회전이 떨어졌다 다시 오르며 튕긴다
      const idle = E.idle || 700, top = E.lim || 7000, k = (E.inertia || 4) * 0.5;   // 승용차 공회전→레드 약 1초, 바이크 약 0.4초
      if (dyno) {   // 다이노: 브레이크가 회전수를 잡고 스로틀은 끝까지 → 그 회전수의 최대 출력
        lim = false;
        if (dRun) { real += dRun.rate * dt; if (real >= dRun.end) { real = dRun.end; const d = dRun; dRun = null; if (ui.onDyno) ui.onDyno(null, d.pts); } }
        else real += (thr - real) * Math.min(1, 2.2 * dt);
      } else {
      const aim = lim ? idle : thr + (thr >= (E.red || top) ? 900 : 0);
      real += (aim - real) * Math.min(1, (aim > real ? k : lim ? 3.2 : 1.6) * dt);
      real += (Math.random() - 0.5) * idle * 0.006 * Math.min(1, idle * 1.6 / real);   // 공회전 떨림
      if (real >= top) { real = top; lim = true; } else if (lim && real < top - top * 0.035) lim = false;
      }
      real = Math.max(idle * 0.9, real);
      rpm = real * spd;   // 화면 속도 = 실제 × 비율(기본 4% = 1/25 슬로모션)
      theta = (theta + rpm * 6 * dt) % 720; pose();
    }
    // VTEC 전환(약간의 히스테리시스) · 지금 내는 출력: 최대 출력 곡선 × 스로틀(가속 중엔 풀 스로틀)
    if (E.vtec) vt = dyno ? real >= E.vtec : vt ? real > E.vtec - 300 : real >= E.vtec && thr > E.vtec;
    else vt = false;
    const pk = E.hpAt || 6000, wot = (E.hp || 150) * hpCurve(real / pk) * (E.vtec ? (vt ? 1 : 0.82) : 1);
    const idleR = E.idle || 700, pedal = Math.max(0, Math.min(1, (thr - idleR) / ((E.lim || 7000) - idleR)));
    const use = dyno ? 1 : lim ? 0 : real < thr - 150 ? 1 : 0.06 + 0.5 * pedal;
    hpNow = dRun ? wot : hpNow + ((wot * use) - hpNow) * Math.min(1, 6 * dt);
    if (dRun && real - dRun.last >= dRun.stepR) { dRun.last = real; const pt = { rpm: real, hp: wot, nm: wot * 7023.5 / real }; dRun.pts.push(pt); if (ui.onDyno) ui.onDyno(pt); }
    if (ui.onRpm) ui.onRpm(real, lim, { hp: hpNow, max: E.hp || 0, vtec: E.vtec ? vt : null });   // rpm × 360°/60초
    sndFrame(prevPh, dt);
    physStep(dt);
    draw();
    raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && visible && !document.hidden) { prev = 0; raf = requestAnimationFrame(loop); } };
  new IntersectionObserver((es) => { visible = es[0].isIntersecting && view.offsetParent !== null; kick(); }).observe(view);
  document.addEventListener('visibilitychange', () => { kick(); if (snd.ac && snd.on) { if (document.hidden) snd.ac.suspend(); else snd.ac.resume(); } });
  new ResizeObserver(() => { resize(); draw(); }).observe(view);
  new MutationObserver(() => build()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-variant'] });

  build();
  return {
    setEngine(n) { if (ENGS[n]) { engName = n; const e = ENGS[n], nb = e.rotary ? 3 : e.inline ? e.n : e.w ? e.n / 4 : e.n / 2; orb.dist = 9.5 + nb * 0.75 + (e.v >= 180 ? 1.5 : 0) + (e.w ? 1.5 : 0) - (e.stroke ? 2.2 : 0); placeCam(); build(); } },
    setRpm(v) { thr = v; },   // 스로틀(목표 rpm). 실제 rpm 은 loop 에서 관성대로 따라감
    resetRpm() { thr = real = E.idle || 700; lim = false; rpm = real * spd; },
    setDyno(on) { dyno = on ? 1 : 0; dRun = null; if (!on) thr = Math.min(thr, E.red || thr); return !!dyno; },
    dynoRun() {   // 풀 스로틀 스윕: 시작 회전수 → 리미터 직전까지 약 8초
      if (!dyno) return false;
      const st = Math.round(Math.max((E.idle || 700) * 1.5, (E.lim || 7000) * 0.2) / 100) * 100, end = (E.lim || 7000) - 50;
      real = st; dRun = { end, rate: (end - st) / 8, stepR: Math.max(25, (end - st) / 160), last: st - 1e9, pts: [] };
      return true;
    },
    dynoInfo() { return { name: engName, info: E.info || '', hp: E.hp || 0, hpAt: E.hpAt || 0, red: E.red, lim: E.lim, vtec: E.vtec || 0 }; },
    setSpeed(p) { spd = p / 100; rpm = real * spd; },
    setCut(v) { cut = v; setClip(); draw(); },
    setShell(v) { showShell = v; shells.forEach((m) => { m.visible = v; }); draw(); return v; },
    togglePause() { paused = !paused; kick(); return paused; },
    setSound,
    isPaused: () => paused,
    mountState: () => ({ ...phys, parts: !!(PARTS && cfg.real && cfg.kind === 'metal') }),   // 점검용: 엔진 마운트 위치·기울기
    step() { paused = true; theta = (Math.floor(theta / 30) * 30 + 30) % 720; pose(); draw(); },
  };
}
