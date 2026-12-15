/* 엔진 3D 위젯 (three.js r170, vendor/three).
 * 직렬 3·4·5·6, V2·V4·협각V4·VR6·V6·V8·V12, 수평대향4 단면을 실시간으로 돌린다: 크랭크-커넥팅 로드 공식으로 피스톤 위치를 계산하고,
 * 점화 순서대로 연소실 색(행정)과 불빛을 바꾼다. 끌어서 돌려 보기, 휠로 확대.
 * 테마마다 재질이 다르다: 금속(아이폰·킬빌), 평면+윤곽(윈도95), 1비트 망점(올드맥), 빛나는 선(매트릭스), 파스텔 툰(디어·해안·자연).
 * widgets.js 가 처음 보일 때 import 해서 mount() 를 부른다.
 */
import * as THREE from '../vendor/three/three.module.min.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { createGate, PIXEL_RATIO } from './gl-gate.js?v=4';

// 블렌더로 만든 실사 부품(scripts/blender_engine_parts.py → assets/engine/parts.glb): 금속 테마에서 피스톤·로드·크랭크를 바꿔 끼운다.
// 질감(주조 알루미늄·그을음·가공 자국·단조강·청동 베어링)과 오목한 곳의 그늘(AO)은 텍스처에 구워져 있다.
let PARTS = null, partsP = null;
const edgeC = new Map();   // 테마 윤곽선 캐시(공유 지오메트리별)
function loadParts() {
  if (!partsP) partsP = new GLTFLoader().loadAsync(new URL('../assets/engine/parts.glb?v=20261206c', import.meta.url).href).then((g) => {
    const o = {};
    for (const ob of g.scene.children) {
      ob.traverse((m) => { if (m.isMesh) { m.geometry.userData.keep = 1; m.material.userData.keep = 1; m.material.envMapIntensity = 1.15; } });
      o[ob.name] = ob;
    }
    return (PARTS = ['piston', 'rod_big', 'rod_small', 'rod_beam', 'crank_web', 'crank_pin', 'head_unit', 'cam_lobe', 'valve', 'flywheel', 'pulley'].every((n) => o[n]) ? o : null);
  }).catch(() => null);
  return partsP;
}

// 부품을 누르면 뜨는 설명: 역할 + 정비·시험 기준값(교재에 흔히 나오는 값. 실제 정비는 차종별 정비지침서 기준)
const PART_INFO = {
  head: { n: '실린더 헤드', role: '연소실의 윗면을 덮고 밸브·점화 플러그·캠축을 지지한다. 냉각수 통로와 흡·배기 포트가 들어 있다.', chk: ['헤드 평면도(변형)는 직정규와 필러 게이지로 여러 방향에서 재고, 한계는 보통 0.05mm 안팎', '헤드 볼트는 안쪽(중앙)에서 바깥쪽으로 2~3회 나눠 규정 토크로 조이고, 풀 때는 바깥쪽에서 안쪽으로', '헤드 개스킷을 갈 때는 접촉면을 깨끗이 하고 균열·냉각수 누설을 점검'] },
  cam: { n: '캠축', role: '캠 로브가 밸브를 밀어 열고 스프링이 닫는다. 4행정 엔진은 크랭크축이 2회전할 때 캠축이 1회전한다(구동비 2:1).', chk: ['캠 높이(양정) 마모는 마이크로미터로 재서 한계값 이하면 교환', '캠축 휨은 V블록 위에서 다이얼 게이지로 재고, 지시값의 1/2이 휨 값', '축 방향 유격(엔드 플레이)과 저널 오일 간극(플라스틱 게이지) 점검'] },
  valve: { n: '흡·배기 밸브', role: '흡기·배기 통로를 열고 닫는다. 배기 밸브는 뜨거운 배기 가스에 노출돼 열 부담이 훨씬 크다.', chk: ['밸브 마진(헤드 가장자리 두께)이 약 0.8mm 이하면 교환', '시트 접촉 폭은 대략 1.4~2.0mm, 밸브 면 각도는 흔히 45°(30°도 있음)', '밸브 간극은 냉간에서 배기를 흡기보다 크게(예: 흡기 0.2·배기 0.3mm 안팎). 크면 소음·늦게 열림, 작으면 덜 닫혀 압축 누설과 후화(백파이어)', '스템 휨, 스템과 가이드 사이 간극 점검'] },
  spring: { n: '밸브 스프링', role: '열린 밸브를 되닫아 캠을 따라가게 한다. 고속에서 스프링 고유진동이 밸브 개폐 주기와 맞으면 서징(떨림)이 생겨 밸브가 제때 닫히지 않는다.', chk: ['자유 높이가 3% 이상 줄면 교환', '직각도(기울기)가 자유 높이의 3% 이상이면 교환', '장력이 규정값보다 15% 이상 약해지면 교환'] },
  rocker: { n: '푸시로드·로커암(OHV)', role: '캠 → 태핏 → 푸시로드 → 로커암 순으로 힘을 전달해 밸브를 연다. 캠축이 블록 안에 있어 구조가 단순하고 엔진 높이가 낮다. 대신 움직이는 질량이 커서 고회전에는 불리하다.', chk: ['푸시로드 휨, 로커암 팁 마모 점검', '밸브 간극은 로커암 조정 나사로 맞춤(냉간)'] },
  plug: { n: '점화 플러그', role: '압축된 혼합기에 전기 불꽃을 튀겨 점화한다(가솔린 엔진). 로터리는 로터마다 2개(리딩·트레일링).', chk: ['전극 간극은 보통 0.7~1.1mm(필러 게이지), 차종 규정값', '열가: 열을 빨리 내보내는 냉형은 고속·고부하용, 천천히 내보내는 열형은 저속용', '자기청정온도는 약 450~870℃(낮으면 카본이 쌓이고 높으면 조기점화)', '전극 색(검은 카본·흰 과열·오일 젖음)으로 연소 상태를 진단'] },
  piston: { n: '피스톤과 링', role: '연소 가스 압력을 받아 커넥팅 로드를 통해 크랭크축에 전달한다. 링 3개(압축 링 2·오일 링 1)가 기밀을 지키고 벽의 오일을 긁어 낸다. 크라운의 얕은 홈은 밸브와 부딪히지 않게 판 밸브 리세스.', chk: ['피스톤 간극(실린더와의 간격)은 스커트를 핀과 직각 방향으로 재며 대략 0.02~0.06mm', '링 이음 간극(엔드 갭): 링을 실린더에 수평으로 넣고 필러 게이지로 측정, 대략 0.2~0.5mm(한계 약 1mm)', '링 사이드 간극(링 홈과 링 사이)은 대략 0.03~0.1mm', '링 이음부는 120°(또는 180°)씩 엇갈려 장착, 한 방향으로 정렬 금지', '피스톤 핀 설치는 고정식·반부동식·전부동식 3가지'] },
  rod: { n: '커넥팅 로드', role: '피스톤의 왕복 운동을 크랭크축의 회전 운동으로 바꿔 전달한다. 단면은 가볍고 휨에 강한 I자형. 길이는 보통 행정의 1.5~2.3배.', chk: ['대단부 오일 간극은 플라스틱 게이지로 재며 대략 0.02~0.06mm', '휨·비틀림은 커넥팅 로드 얼라이너로 점검', '대단부 캡 볼트는 규정 토크, 캡의 방향·번호를 맞춰 조립', '실린더별 무게 차이는 진동을 키우므로 규정 이내로 맞춤'] },
  crank: { n: '크랭크축', role: '피스톤이 받은 힘을 회전력(토크)으로 바꿔 내보낸다. 크랭크 핀의 배치(위상)가 점화 간격과 진동 특성을 정하고, 평형추(밸런스 웨이트)가 왕복 질량의 관성력을 상쇄한다.', chk: ['휨은 V블록에 얹고 가운데 저널에 다이얼 게이지를 대 한 바퀴 돌려 재며, 지시값의 1/2이 휨 값', '저널 마모는 마이크로미터로 진원도·테이퍼를 재고, 한계를 넘으면 언더사이즈 베어링 + 연삭', '메인 저널 오일 간극은 플라스틱 게이지로 대략 0.02~0.07mm', '축 방향 유격(엔드 플레이)은 대략 0.05~0.25mm, 스러스트 베어링으로 조정'] },
  fly: { n: '플라이휠', role: '폭발 행정의 에너지를 저장해 회전을 고르게 하고 클러치의 접촉면이 된다. 바깥의 링기어에 시동 전동기 피니언이 맞물려 엔진을 돌린다. 기통 수가 적을수록 크고 무겁게 만든다.', chk: ['링기어 이가 마모·손상되면 교환(가열해서 끼우는 열박음)', '휠의 흔들림(런아웃)은 다이얼 게이지로, 클러치 면의 편마모·열 균열 점검', '크랭크축에 볼트로 고정할 때 위상 마크를 맞춤'] },
  pulley: { n: '댐퍼 풀리', role: '엔진 앞쪽에서 구동 벨트로 발전기·워터 펌프·에어컨 압축기를 돌린다. 고무로 묶인 관성 링이 크랭크축의 비틀림 진동을 흡수하는 댐퍼 역할도 한다.', chk: ['고무가 갈라지거나 관성 링이 밀려 타이밍 마크가 어긋나면 교환', '댐퍼가 불량하면 특정 회전수에서 비틀림 공진이 커져 크랭크축이 부러질 수 있다', '벨트 홈 마모, 벨트 장력(처짐량) 점검'] },
  exh: { n: '배기 매니폴드', role: '각 실린더의 배기 가스를 모아 배기관으로 보낸다. 고부하에서는 표면이 붉게 달아오른다(800℃ 안팎 이상).', chk: ['균열·개스킷 누설(배기음 변화, 배기 가스 냄새)', '길이를 맞춘 등장 헤더는 배기 간섭을 줄여 출력과 소리에 영향을 준다', '터보차저는 이 배기 에너지로 터빈을 돌린다'] },
  injector: { n: '인젝터·예열 플러그(디젤)', role: '디젤은 공기만 압축해(압축비 약 16~18:1, 압축 온도 500℃ 이상) 상사점 부근에서 연료를 고압으로 분사해 스스로 불이 붙는다(압축 착화). 점화 플러그가 없고, 예열 플러그는 찬 엔진 시동 때 연소실을 데워 준다. 커먼레일 방식은 레일에 모은 고압 연료를 ECU가 열고 닫는 인젝터로 여러 번 나눠 분사한다.', chk: ['커먼레일 압력은 공회전 약 300~500bar, 고부하 1,600~2,000bar 이상(차종별 규정)', '인젝터 리턴량(백리크) 시험으로 마모·누설을 점검 — 규정보다 많으면 교환', '예열 플러그는 저항·통전을 점검(단선되면 저온 시동 불량·백색 연기)', '연료 라인을 풀 때는 레일 압력이 빠진 뒤에 — 고압 분사는 피부를 뚫을 수 있다'] },
  rail: { n: '커먼레일(고압 연료 축압기)', role: '고압 펌프가 만든 연료를 모아 두는 관. 압력이 맥동 없이 일정해서 인젝터가 언제든 같은 압력으로 정밀하게 분사한다.', chk: ['레일 압력 센서값과 목표값 비교(스캐너)', '연결 파이프 누유·체결 토크 점검', '압력 조절 밸브 작동 점검'] },
  turbo: { n: '터보차저', role: '배기 가스로 터빈을 돌려 같은 축의 컴프레서가 흡입 공기를 압축해 넣는다. 같은 배기량에 더 많은 공기(산소)를 넣어 출력을 키운다. 압축된 공기는 뜨거워지므로 인터쿨러로 식혀 밀도를 높인다.', chk: ['과급압 점검(규정값 초과 시 웨이스트게이트·VGT 액추에이터 점검)', '터빈 축의 유격(축 방향·반경 방향)과 날개 손상 점검', '오일 공급·회수 관 막힘 점검 — 오일이 끊기면 순식간에 소손', '시동 직후 바로 고회전 금지, 고속 주행 직후 바로 시동 끄지 않기(냉각)'] },
  mg: { n: '모터 제너레이터(MG)', role: '하이브리드에서 전기 모터 겸 발전기. 가속을 돕고, 감속할 때는 발전기가 되어 운동 에너지를 배터리에 회수한다(회생 제동).', chk: ['고전압 계통은 반드시 안전 플러그 분리·절연 장갑·대기 시간 확인 후 작업', '절연 저항 점검', '냉각 계통(인버터·모터 전용 냉각수) 점검'] },
  port: { n: '소기·배기 포트(2행정)', role: '2행정은 밸브가 없다. 피스톤이 내려가며 실린더 벽의 구멍(포트)을 열어 배기 가스가 먼저 나가고, 이어 크랭크실에서 눌린 새 혼합기가 소기 포트로 밀려 들어와 가스를 밀어낸다(소기). 크랭크 1회전에 1번 폭발한다.', chk: ['포트 주변 카본 퇴적을 제거(출력·시동 저하의 원인)', '실린더·피스톤 마모는 4행정보다 윤활이 불리해 혼합 오일(또는 분리 급유) 비율 점검', '크랭크실 기밀(오일 실·리드 밸브) 누설 점검 — 새면 혼합기가 못 눌려 시동이 안 걸린다'] },
  rotor: { n: '로터', role: '삼각형 로터가 편심 운동하며 세 면에서 흡입·압축·폭발·배기를 동시에 진행한다. 꼭짓점의 아펙스 씰이 기밀을 지킨다.', chk: ['아펙스 씰의 마모·카본 퇴적은 압축 저하의 주원인(로터리의 약점)', '편심축 1회전에 로터 1개당 1회 폭발', '하우징(트로코이드) 내벽 크롬 도금 마모 점검'] },
};
const CAT_LABEL = { head: '실린더 헤드', cam: '캠축', valve: '밸브·스프링', plug: '점화 플러그', piston: '피스톤·링', rod: '커넥팅 로드', crank: '크랭크축', fly: '플라이휠(링기어)', pulley: '댐퍼 풀리', exh: '배기 매니폴드', injector: '인젝터·예열 플러그', rail: '커먼레일', turbo: '터보차저', mg: '모터 제너레이터' };
const CAT_DELAY = { plug: 0, rail: 0, turbo: 0.05, mg: 0.45, head: 0.02, exh: 0.05, cam: 0.05, valve: 0.05, piston: 0.16, rod: 0.24, crank: 0.32, fly: 0.4, pulley: 0.4 };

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
  NV6: { hp: 258, hpAt: 6400, inertia: 4.6, idle: 700, red: 6500, lim: 6700, n: 6, v: 60, order: [1, 2, 3, 4, 5, 6], dohc: true, info: '닛산 VQ35DE 3.5L 60° V6 · 95.5×81.4mm · 흡기 CVTC + VIAS · DOHC', note: '닛산·르노삼성 VQ35DE(SM7 노바 3.5): 258ps / 33.7kg·m · 3-체인 타이밍 · 크랭크핀 51.974mm · 점화순서 1-2-3-4-5-6 · 아래 \'VQ25·VQ35 가이드\' 참고' },
  NV25: { hp: 221, hpAt: 6400, inertia: 4.0, idle: 700, red: 7500, lim: 7700, vtec: 4500, vtecName: '듀얼흡기', n: 6, v: 60, order: [1, 2, 3, 4, 5, 6], dohc: true, info: '닛산 VQ25HR(인피니티 G25) 2.5L 60° V6 · 85.0×73.3mm · 듀얼 흡기 + 흡·배기 가변밸브 · DOHC', note: '인피니티 G25(VQ25HR): 221ps/6,400rpm · 25.8kg·m/4,800rpm · 레드존 약 7,500rpm · 점화순서 1-2-3-4-5-6 · 저속 토크는 두텁지 않아 4,500rpm 아래에서는 얌전하지만, 그 위에서 듀얼 흡기와 흡·배기 가변밸브가 본격적으로 작동해 레드존까지 힘이 꺾이지 않고 뻗어 나감 · 2.5L 자연흡기로는 드문 고회전형' },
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
Object.assign(ENGS, {
  FP8: { hp: 570, hpAt: 9000, inertia: 6, idle: 900, red: 8900, lim: 9000, n: 8, v: 90, order: [1, 5, 3, 7, 4, 8, 2, 6], pins: [0, 180, 180, 0], bankNum: true, dohc: true, info: '90° 플랫플레인 V8 · DOHC', note: '페라리 458·포드 GT350형 플랫플레인 크랭크(핀 0·180·180·0°를 한 평면에): 뱅크마다 180° 간격으로 번갈아 터져 배기 간섭이 없고 크로스플레인(0·90·270·180°)보다 크랭크가 가벼워 고회전에 유리 · 대신 2차 관성력이 상쇄되지 않아 위아래로 떨림(비교 모드의 진동 막대로 크로스플레인 V8과 비교)' },
  P2: { hp: 73, hpAt: 9000, inertia: 5, idle: 1200, red: 9500, lim: 10000, n: 2, v: 0, inline: true, order: [1, 2], fire: [0, 270], dohc: true, info: '270° 크랭크 병렬 2기통', note: '야마하 MT-07(CP2)형 270° 크랭크: 두 핀을 270° 벌려 폭발이 270°·450° 간격(불균등)으로 터지고 V트윈과 비슷한 "두두둥" 소리를 낸다 · 360° 병렬2보다 피스톤 가속도 합이 작아 진동이 줄고, 토크가 뒷바퀴에 고르게 전달' },
  D4: { hp: 150, hpAt: 3800, inertia: 2.2, idle: 800, red: 4600, lim: 5000, n: 4, v: 0, inline: true, order: [1, 3, 4, 2], diesel: true, turbo: true, dohc: true, info: '직렬4 커먼레일 터보 디젤 · 압축비 16:1', note: '디젤 직렬4: 공기만 압축(압축 온도 500℃↑)해 상사점 근처에서 연료를 분사하면 스스로 점화(압축 착화) · 점화 플러그 대신 인젝터+예열 플러그, 연료 압력은 커먼레일에 모아 둠 · 토크가 낮은 회전수에서 크지만 레드존이 낮음(약 4,500rpm) · 터보와 인터쿨러로 공기량을 늘리고, 공기가 항상 남아 있어(린번) 스로틀 없이 연료량으로 출력 조절' },
  PD20: { hp: 136, hpAt: 4000, inertia: 2.4, idle: 800, red: 4800, lim: 5000, n: 4, v: 0, inline: true, order: [1, 3, 4, 2], diesel: true, turbo: true, dohc: true, info: '푸조·시트로엥 DW10 2.0 HDi 직렬4 · 85×88mm · 1,997cc · DOHC 16밸브', note: 'DW10(2.0 HDi): 85×88mm, 1,997cc · 136ps/4,000rpm · 32.6kg·m(320Nm)/2,000rpm(BTED4형) · 압축비 약 16~17.6:1(버전마다 다름) · 점화순서 1-3-4-2 · 2000년대 푸조·시트로엥 승용차의 대표 커먼레일 디젤 · 인젝터 째깍과 묵직한 "두두두" 아이들' },
  PD16: { hp: 115, hpAt: 3600, inertia: 2.1, idle: 800, red: 4600, lim: 4900, n: 4, v: 0, inline: true, order: [1, 3, 4, 2], diesel: true, turbo: true, dohc: true, info: '푸조·시트로엥 DV6 1.6 HDi 직렬4 · 75×88.3mm · 1,560cc · SOHC 8밸브', note: 'DV6(1.6 HDi 8밸브형): 75×88.3mm, 1,560cc · 약 110~115ps · 24~27.5kg·m(240~270Nm) · 압축비 16:1(2010년 개량형) · 점화순서 1-3-4-2 · 배기량이 작은 소형 터보 디젤이라 아이들 노크가 가볍고 또렷' },
  RD15: { hp: 110, hpAt: 4000, inertia: 1.9, idle: 800, red: 4800, lim: 5000, n: 4, v: 0, inline: true, order: [1, 3, 4, 2], diesel: true, turbo: true, dohc: true, info: '르노(·르노삼성 QM3) K9K 1.5 dCi 직렬4 · 76×80.5mm · 1,461cc · SOHC 8밸브', note: 'K9K(1.5 dCi): 76×80.5mm, 1,461cc · 65~110ps(최고 110ps) · 최대 26.5kg·m(260Nm) · 압축비 약 15.2:1 · 점화순서 1-3-4-2 · 닛산·메르세데스에도 쓰인 소형 디젤의 대표주자, 가벼운 크랭크계라 "딸딸딸" 노크와 흔들림이 도드라짐' },
  RD20: { hp: 150, hpAt: 3750, inertia: 2.6, idle: 760, red: 4800, lim: 5000, n: 4, v: 0, inline: true, order: [1, 3, 4, 2], diesel: true, turbo: true, dohc: true, info: '르노(·르노삼성 QM5) M9R 2.0 dCi 직렬4 · 84×90mm · 1,995cc · DOHC 16밸브', note: 'M9R(2.0 dCi): 84×90mm, 1,995cc · 130~200ps(150ps형 3,750rpm) · 약 34.7kg·m(340Nm) · 압축비 16:1 · 점화순서 1-3-4-2 · 르노·닛산의 2.0 디젤, 배기량이 커서 DW10보다 낮고 거친 "그르릉" 질감' },
  HY4: { hp: 98, hpAt: 5200, inertia: 4, idle: 1000, red: 5200, lim: 5600, n: 4, v: 0, inline: true, order: [1, 3, 4, 2], atk: true, hyb: true, dohc: true, info: '1.8L 하이브리드 애트킨슨 직렬4 · 팽창비 13:1', note: '프리우스형 애트킨슨 사이클: 흡기 밸브를 압축 행정 초반까지 늦게 닫아 실제 압축비는 낮추고 팽창비는 그대로 높게 유지 → 열효율이 좋지만 저속 토크가 약해 모터(MG)가 보완 · 플라이휠 뒤에 모터 제너레이터가 붙어 가속을 돕고 감속 때 발전' },
  S2: { hp: 11, hpAt: 7500, inertia: 5, idle: 1600, red: 8500, lim: 9000, n: 1, v: 0, inline: true, order: [1], fire: [0], two: true, vt: 'PORT2', info: '2행정 단기통 · 크랭크 1회전에 1폭발', gapTxt: '360° (크랭크 1회전마다 1번)', note: '2행정 가솔린(스쿠터·예초기·옛 오토바이): 피스톤이 포트를 열고 닫아 흡기·배기를 하므로 밸브·캠축이 없음 · 크랭크 1회전(360°)마다 폭발해 같은 배기량의 4행정보다 출력이 크지만 연료·오일이 섞여 타고 소기 손실이 큼 · 배기관의 부푼 팽창실(탱크 모양)이 반사파로 새 혼합기가 빠져나가지 않게 막음' },
  RAD: { hp: 1200, hpAt: 2600, inertia: 1.5, idle: 500, red: 2700, lim: 2900, n: 9, v: 0, radial: true, order: [1, 3, 5, 7, 9, 2, 4, 6, 8], fire: [0, 80, 160, 240, 320, 400, 480, 560, 640], vt: 'SOHC', gapTxt: '80° (1-3-5-7-9-2-4-6-8)', info: '9기통 성형(레이디얼) · 크랭크핀 1개', note: '성형 엔진(옛 비행기 라이트 R-975식): 실린더 9개가 한 크랭크핀을 둘러싸고 마스터 로드 하나에 나머지 보조 로드가 붙는다 · 기통 수가 홀수여야 점화가 한 칸씩 건너뛰며 고르게 이어짐(1-3-5-7-9-2-4-6-8) · 공랭이라 냉각핀이 달리고, 크랭크가 짧아 비틀림 문제는 적음' },
  OP: { hp: 600, hpAt: 2200, inertia: 2, idle: 500, red: 2200, lim: 2400, n: 12, v: 0, op: true, two: true, diesel: true, order: [1, 5, 3, 6, 2, 4], fire: [0, 60, 120, 180, 240, 300], vt: 'PORT2', gapTxt: '60° (실린더 6개 · 2행정)', info: '대향 피스톤 2행정 디젤 · 실린더 6개 · 피스톤 12개', note: '융커스 Jumo 205형 대향 피스톤: 한 실린더 안에서 위·아래 피스톤이 마주 보고 움직여 가운데에서 만나 압축 → 실린더 헤드와 밸브가 필요 없다 · 아래 크랭크가 소기 포트, 위 크랭크가 배기 포트를 열며 배기 쪽이 약 12° 앞서 위상이 차이남(한 방향 소기, 유니플로) · 두 크랭크축을 기어로 묶어 한 출력축으로' },
});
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
  V4T: 'OHV', V4N: 'DOHC', VR6: 'DOHC', V6: 'DOHC', MB6: 'DOHC', AU6: 'DOHC', LX6: 'DOHC', NV6: 'DOHC', NV25: 'DOHC', V8: 'OHV', V10: 'DOHC', V12: 'DOHC', B4: 'DOHC', B6: 'DOHC', W12: 'DOHC', W16: 'DOHC', R2: 'PORT', FP8: 'DOHC', P2: 'DOHC', D4: 'DOHC', PD20: 'DOHC', PD16: 'SOHC', RD15: 'SOHC', RD20: 'DOHC', HY4: 'DOHC', S2: 'PORT2', RAD: 'SOHC', OP: 'PORT2' };
const VTXT = {
  OHV: 'OHV(푸시로드) — 캠축 1개가 블록 안(V 골짜기·옆)에 있고, 푸시로드가 헤드 위 로커암을 밀어 밸브를 엶 · 엔진이 낮고 단순하지만 고회전엔 불리',
  SOHC: 'SOHC — 헤드에 캠축 1개, 로커암으로 흡·배기 밸브를 함께 엶',
  DOHC: 'DOHC — 헤드(뱅크)마다 흡기 캠축·배기 캠축 2개가 밸브를 직접 눌러 엶 · 4밸브·고회전에 유리',
  DESMO: '데스모드로믹 DOHC — 캠이 밸브를 열 때도 닫을 때도 로커로 직접 움직임(밸브 스프링 없음) · 초고회전에서도 밸브가 안 뜸 · 두카티',
  PORT2: '밸브 없음(2행정 포트식) — 피스톤이 실린더 벽의 소기·배기 포트를 열고 닫음 · 크랭크 1회전에 1번 폭발',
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
  I2: { pipe: 68, hdr: 430, tau: 26, gas: 0.55, rough: 0.3, turbo: 0.5, bov: true, run: 0.5, tail: 1.0, mufF: 72, mufLP: 1700, mech: 0.45, lope: 0.3, induct: 1.2, intakeF: 260, txt: '피아트 트윈에어 0.9 2기통 터보: 크랭크 360° 두 실린더가 같이 오르내려 폭발이 한쪽으로 쏠리는 낮은 \"푸푸푸푸\" 박동 · 공회전이 뚝뚝 끊기듯 흔들리고 작은 터보의 휘슬·블로오프가 얹힘' },
  I3: { pipe: 92, hdr: 520, rough: 0.16, run: 0.4, tail: 1.2, mufF: 85, mufLP: 1900, tick: 0.25, mech: 0.5, mechF: 2600, induct: 1.3, intakeF: 300, txt: '직렬3기통: 2기통만큼 불균형이라 낮은 회전에서 \"부르르\" 떠는 거친 박동 · 흡기 \"우웅\"과 가는 밸브 째깍이 섞이고 고회전은 앙칼진 소리' },
  I4: { pipe: 110, hdr: 600, run: 0.45, mufF: 100, mufLP: 2100, txt: '180° 등간격 4기통: 점화가 2차(회전수×2) 하나로 고르게 쌓여 무난한 "웅—". 4-2-1 헤더·순정 머플러라 고회전은 얇고 윙윙' },
  VT: { pipe: 120, hdr: 760, bright: 700, induct: 2.0, intakeF: 420, run: 0.38, col: 0.8, tail: 0.9, mufF: 120, mufLP: 3600, evo: 112, mech: 0.5, mechF: 3600, howl: 1.4, howlK: 4, txt: '혼다 B16B VTEC: 낮은 캠에서는 평범한 \"웅—\", 약 5,700rpm 이상에서 높은 캠으로 넘어가며 흡기 \"크아—\" 하는 날카로운 하울이 터지는 고회전형' },
  I5: { pipe: 84, hdr: 560, turbo: 0.55, bov: true, pops: 0.9, tick: 0.3, run: 0.5, mufF: 85, mufLP: 2600, rough: 0.08, induct: 1.1, intakeF: 300, txt: '아우디 직렬5 터보: 점화순서 1-2-4-5-3의 어긋난 박자가 만드는 \"우르르\" 떨리는 음색 · 터보 휘슬, 감속 때 크래클과 블로오프' },
  I6: { pipe: 100, hdr: 620, gas: 0.35, grp: [0, 0, 0, 1, 1, 1], run: 0.55, mufF: 100, mufLP: 3000, mech: 0.15, induct: 1.3, intakeF: 340, howl: 0.5, howlK: 3, txt: '직렬6기통: 1차·2차 진동이 모두 상쇄된 완전 균형 · 군더더기 없는 부드러운 \"스으—\" 실크 질감, 고회전까지 매끈하게 오름' },
  BM6: { pipe: 95, hdr: 580, turbo: 0.45, bov: true, tick: 0.45, gas: 0.4, pops: 0.5, grp: [0, 0, 0, 1, 1, 1], run: 0.45, mufF: 92, mufLP: 2300, induct: 1.2, txt: 'BMW B58 직렬6 터보: 낮게 깔리는 직6 실크에 터보의 먹먹함이 얹히고 감속 때 \"퍽퍽\" 작은 버블, 직분사 째깍이 가늘게 들림' },
  I8: { pipe: 58, hdr: 360, gas: 0.3, tau: 30, run: 0.6, tail: 2.4, mufF: 60, mufLP: 1100, mech: 0.6, mechF: 1800, evo: 135, lope: 0.25, rough: 0.1, bass: 1.15, txt: '직렬8기통: 길쭉한 엔진과 긴 배기관이 만드는 느릿하고 굵은 \"부우우\" 저음 · 밸브 째깍이 크고 공회전이 한 박자씩 느긋하게 흔들림' },
  V2: { pipe: 64, hdr: 470, rough: 0.22, gas: 0.6, ex: 'single', run: 0.7, col: 0.5, tail: 0.5, mufF: 110, mufLP: 3800, induct: 1.7, intakeF: 240, mech: 0.6, mechF: 4200, lope: 0.35, dry: true, pops: 0.5, txt: '두카티식 90° L트윈: 간격이 270°/450°로 어긋난 \"두두두 둥— 두두두\" 박동 · 데스모 밸브 트레인 째깍과 건식 클러치 덜그럭, 흡기 \"푸우\" 소리가 크고 감속 때 팝' },
  V4: { pipe: 100, hdr: 900, turbo: 0.85, whine: 1, ex: 'single', run: 0.35, col: 0.6, tail: 0.5, mufF: 140, mufLP: 5000, evo: 118, mech: 0.5, howl: 1.2, howlK: 4, pops: 0.5, tick: 0.4, mechF: 5000, bright: 500, induct: 1.4, intakeF: 380, txt: '포르쉐 919 하이브리드 V4 터보(2.0L): 9,000rpm대까지 도는 레이스 엔진 — 터보가 배기를 먹어도 고음 "퀴이잉" 하울이 살아 있고, MGU-K 모터 윙과 인젝터 째깍이 얹힘 · 감속 때 팝' },
  DV4: { pipe: 118, hdr: 950, rough: 0.14, ex: 'single', run: 0.45, col: 0.4, tail: 0.45, mufF: 120, mufLP: 4000, induct: 1.7, intakeF: 300, mech: 0.65, mechF: 4600, pops: 0.6, evo: 120, howl: 1.5, howlK: 3, bright: 300, txt: '두카티 파니갈레 V4 1,103cc: 70° 크랭크핀의 "빅뱅식" 박동(불균등 점화)이 만드는 낮은 "두두두둥" 공회전 · 올라갈수록 MotoGP 같은 "카아아" 비명 · 데스모 밸브 트레인의 날카로운 째깍 · 감속 때 팝' },
  DV4R: { pipe: 125, hdr: 1050, rough: 0.1, bright: 650, ex: 'single', run: 0.42, col: 0.35, tail: 0.4, mufF: 125, mufLP: 6200, induct: 2.0, intakeF: 380, mech: 0.75, mechF: 5000, pops: 1.4, evo: 112, dry: true, howl: 1.9, howlK: 3, txt: '두카티 파니갈레 V4 R 998cc 16,500rpm: 가장 높게 올라가는 비명 · 레이스 캠으로 공회전은 거칠고, 건식 클러치 "차르르르" 덜그럭, 흡기 하울이 크고 감속 때 연발 팝' },
  V4T: { pipe: 66, hdr: 400, rough: 0.32, gas: 0.6, ex: 'single', run: 0.5, mufF: 75, mufLP: 1500, mech: 0.55, mechF: 1800, lope: 0.25, txt: '포드 타우누스 60° V4: 밸런스 샤프트로 겨우 진동을 잡은 거칠고 투박한 \"부르릉\" · 불규칙한 박동과 푸시로드 째깍' },
  V4N: { pipe: 92, hdr: 640, rough: 0.2, ex: 'single', run: 0.45, mufF: 95, mufLP: 2500, mech: 0.55, mechF: 2600, induct: 1.1, bright: 200, txt: '란치아식 협각 V4: 13° 좁은 V라 한 헤드가 같이 울려 \"치이이\" 하는 날카롭고 가는 톤, 불규칙한 박자에 밸브 째깍이 앞에 나옴' },
  VR6: { pipe: 84, hdr: 620, gas: 0.5, ex: 'single', grp: [0, 0, 0, 1, 1, 1], run: 0.4, mufF: 85, mufLP: 2500, rough: 0.2, induct: 1.4, intakeF: 280, mech: 0.4, evo: 126, howl: 1.0, howlK: 3, txt: '폭스바겐 VR6: 15° 협각 V6 특유의 자갈 굴러가는 듯한 \"그르릉\" 중저음 드론 · 흡기 하울이 낮게 깔림' },
  V6: { pipe: 95, hdr: 560, ex: 'x', run: 0.45, mufF: 95, mufLP: 2400, induct: 1.1, tick: 0.2, howl: 0.6, howlK: 3, txt: '60° 등간격 V6: 직6보다 살짝 짧고 투명한 \"우우웅\" · 중회전에서 약간 터지는 듯한 음색' },
  MB6: { pipe: 90, hdr: 560, gas: 0.3, tick: 0.3, ex: 'x', run: 0.5, mufF: 85, mufLP: 1600, induct: 0.9, txt: '벤츠 M276 V6: 방음이 잘 된 깊고 정제된 저음 · 직분사 째깍만 가늘게 들리는 고급 세단 질감' },
  AU6: { pipe: 84, hdr: 600, turbo: 0.7, bov: true, pops: 0.8, tick: 0.3, ex: 'x', run: 0.3, mufF: 84, mufLP: 2200, induct: 1.0, txt: '아우디 3.0 TFSI V6 터보: 뱅크 사이 터보가 소리를 먹어 먹먹하고 타이트한 저음 · 감속 때 \"팡팡\" 크래클과 블로오프' },
  NV6: { pipe: 100, hdr: 640, induct: 1.6, intakeF: 340, tick: 0.3, ex: 'x', run: 0.45, mufF: 95, mufLP: 1700, bright: 150, howl: 1.0, howlK: 3, txt: '닛산 VQ35DE: 정숙 세팅 속에서도 중회전 이상에서 올라오는 VQ 특유의 흡기 \"우우웅\" 하울 · 매끈하고 단단한 V6' },
  NV25: { pipe: 98, hdr: 700, induct: 1.7, intakeF: 430, tick: 0.3, ex: 'x', run: 0.42, mufF: 100, mufLP: 1900, bright: 350, evo: 118, mech: 0.3, mechF: 3000, vtBoost: 1.1, howl: 1.7, howlK: 3, txt: '닛산 VQ25HR(인피니티 G25): 4,500rpm 아래에서는 얇고 얌전한 V6 — 저속 토크가 두텁지 않아 소리도 매끈하고 가벼움 · 4,500rpm에서 듀얼 흡기와 가변밸브가 열리며 흡기 하울과 배기음이 한 번에 커지고, 7,500rpm 레드존까지 소리가 가라앉지 않고 날카롭게 뻗어 올라감' },
  LX6: { pipe: 100, hdr: 640, induct: 1.8, intakeF: 430, tick: 0.45, ex: 'x', run: 0.45, mufF: 95, mufLP: 1900, bright: 250, evo: 122, howl: 1.3, howlK: 3, txt: '렉서스 2GR-FSE: 고회전에서 날카롭게 올라가는 흡기 \"크으—\" 하울과 D-4S 직분사 째깍이 또렷한 도회적 V6' },
  V8: { pipe: 62, hdr: 420, rough: 0.14, gas: 0.6, tau: 24, ex: 'dual', run: 0.75, col: 0.9, tail: 1.8, mufF: 58, mufG: 8, mufLP: 1800, lope: 0.7, mech: 0.5, mechF: 1900, evo: 128, bass: 1.2, pops: 0.35, txt: '미국식 OHV V8: 큰 캠 오버랩에 의한 \"부르르릉 두구두구\" 공회전 박동과 깊은 저음 · 가속하면 굵은 \"우르릉\", 감속 때 버블' },
  V10: { pipe: 120, hdr: 1000, bright: 800, ex: 'x', run: 0.4, mufF: 120, mufLP: 4400, evo: 114, induct: 1.6, intakeF: 360, howl: 1.1, howlK: 4, txt: 'V10: 8기통과 12기통 사이, 높은 회전에서 갈라지는 듯 날카로운 \"카아아\" 비명 · 흡기 하울이 크게 섞임' },
  V12: { pipe: 110, hdr: 900, gas: 0.3, bright: 550, ex: 'dual', run: 0.45, mufF: 110, mufLP: 4500, induct: 1.6, evo: 116, intakeF: 330, rough: 0, howl: 0.9, howlK: 4, txt: '60° V12: 완전 균형이라 거친 틈이 없는 비단 같은 \"우아아—\" · 고회전까지 부드럽게 올라가는 고음 비명' },
  B4: { pipe: 74, hdr: 520, delay: [0, 60, 0, 60], run: [0.28, 1.15, 0.28, 1.15], ex: 'single', mufF: 80, mufLP: 1900, rough: 0.18, lope: 0.12, turbo: 0.35, bov: true, txt: '스바루식 수평대향4: 길이가 다른 배기관 때문에 폭발이 어긋나 나오는 \"부르르르 두두두\" 서브루 럼블 · 터보와 블로오프가 얹힘' },
  B6: { pipe: 105, hdr: 920, bright: 800, gas: 0.4, ex: 'x', run: 0.5, mufF: 115, mufLP: 4800, induct: 1.9, intakeF: 460, evo: 114, mech: 0.5, mechF: 3400, howl: 1.5, howlK: 3, txt: '포르쉐 911 수평대향6: 공랭 시절부터 이어진 \"카르르\" 갈라지는 고음 · 맑게 터지는 흡기 하울과 가는 밸브 째깍' },
  W12: { pipe: 78, hdr: 500, turbo: 0.65, bov: true, gas: 0.3, ex: 'dual', run: 0.4, mufF: 75, mufLP: 1350, bass: 1.3, induct: 1.2, intakeF: 250, tail: 1.9, pops: 0.25, mech: 0.15, howl: 0.4, howlK: 3, txt: 'W12 트윈터보(벤틀리·VW): 12기통이 만드는 매끈하고 깊은 "우우웅" 저음 위에 큰 터보의 "쉬이이" 바람 소리가 얹힘 · 두꺼운 머플러로 고음이 깎여 고급 대형 쿠페의 점잖은 박동' },
  W16: { pipe: 68, hdr: 470, turbo: 1.0, bov: true, gas: 0.4, ex: 'dual', run: 0.4, mufF: 65, mufLP: 1500, bass: 1.4, induct: 1.8, intakeF: 220, tail: 2.0, pops: 0.4, mech: 0.2, howl: 0.6, howlK: 4, txt: 'W16 쿼드터보(부가티): 16기통의 깊은 "구우우웅" 저음에 네 터보의 큰 "후와아" 흡기 바람과 감속 때 연속 블로오프 "치치치"가 겹침 · 매끈하고 압도적인 크기의 소리' },
  FP8: { pipe: 96, hdr: 900, bright: 800, gas: 0.45, ex: 'x', run: 0.42, mufF: 110, mufLP: 5200, evo: 112, induct: 1.7, intakeF: 400, mech: 0.3, howl: 1.4, howlK: 3, txt: '플랫플레인 V8: 폭발이 좌우 뱅크에서 번갈아 균등하게 와 \"카아아\" 비명처럼 올라가는 페라리식 고음 · 흡기 하울이 또렷' },
  P2: { pipe: 70, hdr: 520, rough: 0.17, gas: 0.65, ex: 'single', run: 0.55, tail: 0.6, mufF: 90, mufLP: 2800, induct: 1.4, intakeF: 300, mech: 0.45, lope: 0.2, txt: '야마하 CP2 270° 병렬2기통: 90° 트윈처럼 어긋난 \"두두둥 두두둥\" 박동 · 중저음 토크감이 크고 흡기가 두툼' },
  D4: { pipe: 100, hdr: 480, tau: 28, gas: 0.75, rough: 0.34, turbo: 0.4, tick: 1.3, mech: 0.9, mechF: 1900, knock: 1.4, knockF: 1700, pilot: 0.4, thump: 0.8, thumpF: 145, run: 0.5, tail: 1.4, mufF: 80, mufLP: 1500, evo: 126, bright: -250, shudder: 1.0, shudderF: 95, judder: 0.6, rip: 1.6, roar: 1.0, roarF: 1100, body: 1.0, bodyF: 650, txt: '디젤 직렬4: 압축비가 높아 연소가 급격(압력 상승이 가파름) → "딸딸딸" 디젤 노크. 인젝터 째깍과 터보 휘슬, 두꺼운 머플러와 DPF로 고음이 깎여 낮은 "두두두", 최고 5,000rpm이라 음정이 낮다' },
  PD20: { pipe: 100, hdr: 480, tau: 28, gas: 0.75, rough: 0.32, turbo: 0.3, tick: 1.0, tickF: 5200, mech: 0.8, mechF: 1600, knock: 1.1, knockF: 1300, knockQ: 0.9, pilot: 0.25, thump: 1.6, thumpF: 130, run: 0.5, tail: 1.5, mufF: 78, mufLP: 1350, evo: 126, bright: -250, shudder: 1.0, shudderF: 85, judder: 0.5, rip: 1.7, roar: 0.9, roarF: 1000, body: 1.0, bodyF: 600, txt: '푸조·시트로엥 DW10 2.0 HDi: 묵직한 "쿵쿵쿵" 저음 박동이 중심 · 노크는 둔탁하고 단발, 인젝터는 부드러운 째깍(낮은 톤) · 터보 휘슬은 거의 안 들림' },
  PD16: { pipe: 96, hdr: 460, tau: 28, gas: 0.75, rough: 0.4, turbo: 0.4, tick: 1.5, tickF: 6500, mech: 1.0, mechF: 2200, knock: 1.6, knockF: 2100, knockQ: 1.4, pilot: 0.6, thump: 0.5, thumpF: 170, run: 0.48, tail: 1.3, mufF: 85, mufLP: 1750, evo: 126, bright: -250, shudder: 0.8, shudderF: 110, judder: 0.5, rip: 1.5, roar: 1.0, roarF: 1250, body: 1.0, bodyF: 720, txt: '푸조·시트로엥 DV6 1.6 HDi: 가볍고 경쾌한 "타타타타" · 파일럿 분사의 작은 "타"가 앞서 "타-탁" 두 박자로 들림 · 저음은 얇고 소형 터보 휘슬이 살짝 들림' },
  RD15: { pipe: 94, hdr: 450, tau: 28, gas: 0.75, rough: 0.46, turbo: 0.35, tick: 1.7, tickF: 8000, mech: 1.2, mechF: 2400, knock: 2.0, knockF: 2500, knockQ: 1.6, pilot: 1.0, thump: 0.3, thumpF: 190, run: 0.46, tail: 1.2, mufF: 90, mufLP: 1850, evo: 126, bright: -250, shudder: 1.3, shudderF: 120, judder: 0.55, rip: 1.9, roar: 1.15, roarF: 1400, body: 1.1, bodyF: 780, txt: '르노 K9K 1.5 dCi: 가장 거친 "딸딸딸" · 높은 톤의 날카로운 노크가 "따-닥" 이중 박자로 쏟아지고 인젝터 째깍이 앞에 나옴 · 저음은 가볍고 공회전이 들쭉날쭉' },
  RD20: { pipe: 102, hdr: 490, tau: 28, gas: 0.75, rough: 0.36, turbo: 0.5, tick: 0.9, tickF: 4500, mech: 0.9, mechF: 1400, knock: 1.5, knockF: 1100, knockQ: 0.8, pilot: 0.1, thump: 2.0, thumpF: 115, run: 0.5, tail: 1.6, mufF: 76, mufLP: 1250, evo: 126, bright: -250, shudder: 1.2, shudderF: 80, judder: 0.5, rip: 1.8, roar: 0.95, roarF: 950, body: 1.0, bodyF: 560, txt: '르노 M9R 2.0 dCi: 가장 낮고 굵은 "그르르릉" · 저음 쿵쿵이 크고 노크 대역이 낮아 둔탁하며 인젝터 째깍은 멀리서 들림 · 터보 바람 소리는 또렷' },
  HY4: { pipe: 96, hdr: 480, gas: 0.35, rough: 0.02, whine: 0.9, tick: 0.2, run: 0.5, mufF: 85, mufLP: 1250, induct: 0.8, bass: 1.1, txt: '프리우스식 애트킨슨 하이브리드: 엔진이 순정 머플러 뒤에서 조용히 "후우우" 하고 도는 소리 위에 e-CVT 특유의 일정한 드론(모터·인버터의 가는 "위이잉")이 깔림 · 회전수가 변속 없이 매끈하게 따라 올라감' },
  S2: { pipe: 140, hdr: 1200, gas: 0.95, rough: 0.3, bright: 1200, ex: 'single', run: 0.3, col: 0.4, tail: 0.5, mufF: 180, mufLP: 6000, evo: 95, rise: 1.2, blow: 24, mech: 0, induct: 1.8, intakeF: 450, pops: 1.0, txt: '2행정 단기통: 크랭크 한 바퀴마다 터져 "링딩딩딩" 하는 날카롭고 빠른 박동 · 팽창 챔버 배기관의 쇳소리와 감속 때 "파파팍" 터지는 소리', roar: 0.8, roarF: 2400 },
  RAD: { pipe: 85, hdr: 380, gas: 0.55, tau: 30, rough: 0.32, ex: 'single', run: 0.4, tail: 2.2, mufF: 70, mufLP: 2400, lope: 0.6, mech: 0.7, mechF: 1000, bass: 1.2, pops: 0.3, txt: '9기통 성형 항공 엔진: 큰 실린더 아홉 개가 돌아가며 터지는 느릿하고 불규칙한 "파타타타 파타타타" 박동 · 큰 밸브 트레인의 둔탁한 째깍과 굵은 저음' },
  OP: { pipe: 70, hdr: 420, gas: 0.4, rough: 0.25, whine: 1, ex: 'single', run: 0.5, col: 0.6, tail: 1.0, mufF: 75, mufLP: 1600, tick: 0.6, mech: 0.5, mechF: 900, evo: 100, knock: 1.2, knockF: 1300, knockQ: 0.9, pilot: 0.2, thump: 1.8, thumpF: 120, roar: 0.7, roarF: 900, body: 0.9, bodyF: 520, judder: 0.45, shudder: 0.8, rip: 1.6, txt: '융커스 대향 피스톤 2행정 디젤: 항공용 디젤 특유의 거칠고 묵직한 "두두두두" 연소 박동에 슈퍼차저 윙과 인젝터 째깍이 섞임 · 크고 둔탁하게 흔들리는 공회전' },
  R2: { pipe: 150, hdr: 1100, gas: 0.9, idleBrap: true, ex: 'single', run: 0.3, col: 0.7, tail: 1.0, mufF: 140, mufLP: 5000, evo: 200, rise: 1.2, blow: 45, disp: 0.35, mech: 0, induct: 1.6, intakeF: 340, rough: 0.22, pops: 0.8, bright: 300, crk: 0.4, txt: '마쓰다 13B 2로터: 공회전은 불규칙한 "브랍 브랍" 맥동, 올라가면 모터처럼 매끈한 "삐이이" 고음 비명 · 감속 때 배기 후연소의 "파바방" 터지는 소리', roar: 0.4, roarF: 2600 }
};
for (const k in ENGS) { ENGS[k].vt = VTT[k] || 'DOHC'; ENGS[k].snd = SND[k] || {}; }

// 크랭크 1회전(×60 = 1초당 rpm)당 폭발 횟수: 4행정은 기통÷2, 2행정은 기통(대향 피스톤은 실린더 수 = 피스톤÷2), 로터리는 로터마다 1번
const perRev = (E) => E.rotary ? E.n : E.two ? (E.op ? E.n / 2 : E.n) : E.n / 2;
// 엔진 음높이의 바탕 = 1초에 터지는 횟수: 4행정은 회전수 ÷ 60 × 기통 수 ÷ 2, 로터리는 로터마다 편심축 1회전에 1번
export function fireHzTxt(E) {
  const per = perRev(E), hz = (r) => Math.round(r / 60 * per);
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
  const nCyl = E.op ? E.n / 2 : E.n;   // 대향 피스톤: 소리는 실린더(= 아래 피스톤) 기준
  for (let k = 1; k <= nCyl; k++) {
    const q = { num: k, f: ((fire(k) % 720) + 720) % 720, b: S.grp ? S.grp[k - 1] || 0 : E.inline || E.radial || E.op ? 0 : side[k] };
    cyl.push(q); if (E.two) cyl.push({ ...q, f: (q.f + 360) % 720 });   // 2행정: 720° 사이클 안에 같은 실린더가 두 번
  }   // grp: 다기관 묶음을 직접 지정(직6 3-1×2, VR6 앞·뒤)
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
  renderer.setPixelRatio(PIXEL_RATIO);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.prepend(renderer.domElement);
  // 화면 위에 얹는 층: 엔진 이름(비교용)·진동 막대·배기 온도·분해 이름표·부품 설명창
  const ov = document.createElement('div'); ov.className = 'wg-e-ov';
  ov.innerHTML = '<div class="wg-e-ovt"><span class="wg-e-ovn"></span><span class="wg-e-vib" title="엔진이 마운트 위에서 흔들리는 세기(왕복 관성력·토크 반력)"><em>진동</em><u><i></i></u></span><span class="wg-e-heat" hidden></span></div><div class="wg-e-labs"></div><div class="wg-e-pop" hidden></div>';
  view.appendChild(ov);
  const ovN = ov.querySelector('.wg-e-ovn'), ovV = ov.querySelector('.wg-e-vib i'), ovH = ov.querySelector('.wg-e-heat'), pop = ov.querySelector('.wg-e-pop');

  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const tgt = new THREE.Vector3(0, 1.25, 0);
  const orb = { az: 0.36, el: 0.25, dist: 12.5 };
  let exK = 0;
  const placeCam = () => {
    const D = orb.dist * (1 + 0.6 * exK);   // 분해하면 화면에 다 들어오게 물러난다
    cam.position.set(tgt.x + D * Math.cos(orb.el) * Math.sin(orb.az), tgt.y + D * Math.sin(orb.el), tgt.z + D * Math.cos(orb.el) * Math.cos(orb.az));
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
  // ---- 분해 보기: 부품 묶음(cat)마다 스프링-댐퍼로 떠올라(약간 출렁이며) 펼쳐지고, 접으면 중력에 떨어지듯 제자리로
  const exp = [], exS = {}, labEl = {};
  let explode = false, explT = 0, tqN = 0, heat = 0, damper = true, frac = 1, exh = [], exhM = null, throws = [], pulG = null, shaftL = 0, haze = null, vibPk = 0, vibT = 0;
  const reg = (o, cat, d, dyn) => { exp.push({ o, cat, d, dyn: !!dyn, p0: o.position.clone() }); if (!exS[cat]) exS[cat] = { x: 0, v: 0 }; return o; };
  const tag = (o, part) => { o.traverse((c) => { c.userData.part = part; }); return o; };
  function explStep(dt) {
    explT += dt;
    const k0 = exS.crank ? Math.max(0, Math.min(1, exS.crank.x)) : 0; if (Math.abs(k0 - exK) > 0.002) { exK = k0; placeCam(); }
    for (const c in exS) {
      const s = exS[c], w = 2 * Math.PI * 1.5, z = 0.38, tgt = explode && explT > (CAT_DELAY[c] || 0) ? 1 : 0;
      if (!explode && !tgt && Math.abs(s.x) < 1e-4 && Math.abs(s.v) < 1e-3) { s.x = s.v = 0; continue; }
      for (let t = 0; t < dt; t += 1 / 120) { const h = Math.min(1 / 120, dt - t); s.v += (w * w * (tgt - s.x) - 2 * z * w * s.v) * h; s.x += s.v * h; }
    }
  }
  function applyExplode() {
    for (const e of exp) {
      const x = exS[e.cat].x;
      if (e.dyn) { if (x) e.o.position.addScaledVector(e.d, x); }
      else e.o.position.copy(e.p0).addScaledVector(e.d, x);
    }
    const px = exS.piston ? exS.piston.x : 0;
    for (const c of cyls) if (c.gas) c.gas.visible = px < 0.05;
  }
  function labelStep() {   // 펼친 상태에서 부품 이름표를 3D 위치에 맞춰 띄운다
    const lb = ov.querySelector('.wg-e-labs'), on = explode && (exS.crank ? exS.crank.x > 0.6 : false), wv = view.clientWidth * frac, hv = view.clientHeight;
    if (!on) { if (lb.dataset.on) { lb.innerHTML = ''; lb.dataset.on = ''; for (const k in labEl) delete labEl[k]; } return; }
    lb.dataset.on = '1';
    const seen = {};
    for (const e of exp) {
      if (seen[e.cat]) continue; seen[e.cat] = 1;
      let el = labEl[e.cat];
      if (!el) { el = labEl[e.cat] = document.createElement('span'); el.textContent = E.rotary ? ({ piston: '로터', head: '로터 하우징' }[e.cat] || CAT_LABEL[e.cat]) : CAT_LABEL[e.cat]; lb.appendChild(el); }
      const p = e.o.getWorldPosition(new THREE.Vector3()).project(cam);
      el.style.transform = 'translate(' + ((p.x * 0.5 + 0.5) * wv + 6).toFixed(0) + 'px,' + ((-p.y * 0.5 + 0.5) * hv - 8).toFixed(0) + 'px)';
      el.hidden = p.z > 1;
    }
  }
  // 열: 풀 스로틀을 오래 잡을수록 배기관이 천천히(약 7초 시정수) 달아오르고, 놓으면 식는다. 어두운 금속 → 암적색 → 주황
  function heatStep(dt) {
    if (!exhM || !dt) { if (ovH) ovH.hidden = true; return; }
    const out = hpNow / Math.max(1, E.hp || 150), tgt = Math.max(0, Math.min(1, out * (0.3 + 0.9 * real / (E.lim || 7000)) * 1.15));
    heat += (tgt - heat) * (1 - Math.exp(-dt / (tgt > heat ? 7 : 4.5)));
    const h = Math.max(0, (heat - 0.12) / 0.88);
    if (!exhM.emissive) exhM.color.setRGB(Math.pow(h, 0.65) * 0.9, Math.pow(h, 2.1) * 0.25, 0); else exhM.emissive.setRGB(Math.pow(h, 0.65) * 1.7, Math.pow(h, 2.1) * 0.55, Math.pow(h, 5) * 0.12);
    ovH.hidden = false; ovH.textContent = '배기 ' + Math.round(110 + heat * 820) + '℃'; ovH.dataset.lv = heat > 0.55 ? 'hot' : heat > 0.25 ? 'warm' : '';
  }
  function physStep(dt) {
    if (!mountG || !dt) return;
    const sp = Math.min(1.3, real / (E.red || 7000)), amp = reduceMo ? 0 : 0.012 + 0.08 * sp * sp;   // 관성력 ∝ 회전수²
    const tqMax = (E.hp || 150) * 7023.5 / ((E.hpAt || 6000) * 0.75), tn = Math.min(1.2, hpNow * 7023.5 / Math.max(300, real) / tqMax);
    tqN = Math.max(0, Math.min(1, tn));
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
    const inst = Math.hypot(P.x, P.y - sag) * 2.2 + (Math.abs(P.rx) + Math.abs(P.ry)) * 9 + Math.abs(P.rz - roll) * 4 + vibPk * 0.02;
    vibT += (inst - vibT) * Math.min(1, dt * 4);
    if (ovV) ovV.style.width = Math.min(100, Math.round(vibT * 170)) + '%';
  }
  let dyno = 0, dRun = null, hpNow = 0, vt = false, spd = 0.04, lim = false, thr = 650, real = 650, theta = 40, rpm = 30, paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches, engName = 'V8';
  let drv = null;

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
    exp.length = 0; for (const c in exS) delete exS[c]; throws = []; exh = []; exhM = null; pulG = null; explT = 0; heat = 0;
    const k = cfg.kind, M = mats();
    renderer.shadowMap.enabled = k !== 'wire';
    if (k === 'metal') {
      if (!envTex) envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
    }
    // 금속 테마: 블렌더 부품을 쓰고, 오후 햇빛(따뜻한 색·낮은 고도)으로 긴 그림자를 드리워 깊이감을 낸다
    const RL = k === 'metal' && cfg.real;   // 질감까지 구운 실사 재질은 기본 금속 테마만. 다른 테마는 같은 형상에 자기 테마 재질을 입힌다
    const G = PARTS;
    if (!PARTS) loadParts().then((p) => { if (p && cfg) build(); });
    let headMat = M.head;   // 실사 테마: 헤드·블록은 주조 알루미늄 질감, 실린더 관은 같은 질감의 반투명 재질
    if (RL && G) {
      let hm; G.head_unit.traverse((c) => { if (c.isMesh) hm = c.material; });
      headMat = hm.clone(); headMat.clippingPlanes = CL; headMat.userData.keep = 0;
      M.liner.dispose();
      M.liner = new THREE.MeshStandardMaterial({ map: hm.map, color: 0xb9c6d6, metalness: 0.55, roughness: 0.75, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: CL });
      M.spring = new THREE.MeshStandardMaterial({ color: 0x2f4468, metalness: 0.85, roughness: 0.32, clippingPlanes: CL });   // 도장한 스프링 강
    }
    scene.add(new THREE.HemisphereLight(RL ? 0xdfe8ff : 0xffffff, RL ? 0x3a3128 : 0x334455, k === 'metal' ? (RL ? 0.35 : 0.5) : 1.2));
    const sun = new THREE.DirectionalLight(RL ? 0xfff0dc : 0xffffff, k === 'metal' ? (RL ? 2.4 : 1.6) : 1.7);
    sun.position.set(RL ? 5.5 : 4, RL ? 6.5 : 9, RL ? 4 : 6); sun.castShadow = k !== 'wire'; sun.shadow.mapSize.set(RL ? 2048 : 1024, RL ? 2048 : 1024);
    if (RL) { sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; }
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
    const TM = { piston: M.piston, rod_big: M.rod, rod_small: M.rod, rod_beam: M.rod, crank_web: M.crank, crank_pin: M.crank, head_unit: M.head, cam_lobe: M.crank, valve: M.valve, flywheel: M.crank, pulley: M.crank };
    const gmat = new Map();   // 블렌더 재질은 마운트마다 한 번 복제해 단면 슬라이더(clipping)를 붙인다
    const glb = (name, parent = root) => {
      const o = G[name].clone();
      o.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = m.receiveShadow = k !== 'wire';
        if (RL) {
          if (!gmat.has(m.material)) { const x = m.material.clone(); x.clippingPlanes = CL; x.userData.keep = 0; gmat.set(m.material, x); }
          m.material = gmat.get(m.material);
        } else {   // 다른 테마: 형상은 그대로, 재질·윤곽선은 테마 것
          m.material = TM[name];
          if (!edgeC.has(m.geometry)) { const eg = new THREE.EdgesGeometry(m.geometry, 30); eg.userData.keep = 1; edgeC.set(m.geometry, eg); }
          m.add(new THREE.LineSegments(edgeC.get(m.geometry), M.line));
        }
      });
      parent.add(o); return o;
    };

    if (E.rotary) { buildRotary(root, add, M, k); finish(k); return; }
    const down = new THREE.Vector3(0, -1, 0);
    const st = E.inline ? 0 : E.pins ? 0.24 : GAP * (E.narrow ? 0.5 : 0.42);
    // 뱅크 목록: 직렬 1줄, V·박서 2줄, W 4줄(VR 두 쌍을 큰 V각으로)
    const DK2 = 2 * DECK;   // 대향 피스톤: 위 크랭크의 높이(피스톤이 가운데 DECK 에서 만난다)
    const BK = E.radial ? Array.from({ length: E.n }, (_, i) => ({ idx: i, side: -1, deg: i * 360 / E.n, e: 0, zs: (i - (E.n - 1) / 2) * 0.05 }))
      : E.op ? [{ idx: 0, side: -1, deg: 0, e: 0, zs: 0, oy: 0 }, { idx: 1, side: 1, deg: 180, e: 0, zs: 0, oy: DK2 }]
      : E.w ? [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sv, r], idx) => ({ idx, side: sv, r, deg: sv * E.w.vee / 2 + r * E.w.vr / 2, e: r * 0.25, zs: (r > 0 ? GAP * 0.5 : 0) + (sv > 0 ? 0.26 : 0) - (GAP * 0.5 + 0.26) / 2 }))
      : E.inline ? [{ idx: 0, side: 0, deg: 0, e: 0, zs: 0 }] : [-1, 1].map((sv, idx) => ({ idx, side: sv, deg: sv * E.v / 2, e: sv * (E.off || 0), zs: sv > 0 ? st / 2 : -st / 2 }));
    const nb = E.n / BK.length, half = (nb - 1) * GAP / 2;   // 공유 핀: 오른쪽 뱅크를 로드 두께(Δz)만큼 비켜 놓음
    crank = new THREE.Group(); root.add(crank);
    // 크랭크축 본체·풀리·플라이휠
    const shaftLen = nb * GAP + 1.0;
    shaftL = shaftLen;
    const sh = add(new THREE.CylinderGeometry(0.2, 0.2, shaftLen, 24), M.crank, crank); sh.rotation.x = Math.PI / 2; tag(sh, 'crank');
    let pu, fw;
    if (G) {   // 블렌더 댐퍼 풀리(고무 링·벨트 홈)와 링기어 달린 플라이휠: 크랭크축과 함께 돈다
      pu = glb('pulley', crank); pu.position.z = shaftLen / 2 + 0.05; fw = glb('flywheel', crank); fw.position.z = -shaftLen / 2 - 0.05;
    } else {
      pu = add(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 40), M.crank); pu.rotation.x = Math.PI / 2; pu.position.z = shaftLen / 2 + 0.05;
      fw = add(new THREE.CylinderGeometry(1.05, 1.05, 0.14, 48), M.crank); fw.rotation.x = Math.PI / 2; fw.position.z = -shaftLen / 2 - 0.05;
    }
    pulG = pu; pu.userData.glb = !!G; tag(pu, 'pulley'); tag(fw, 'fly');
    reg(crank, 'crank', new THREE.Vector3(0, -1.15, 0)); reg(pu, 'pulley', new THREE.Vector3(0, 0, 1.0)); reg(fw, 'fly', new THREE.Vector3(0, 0, -1.0));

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
    const ports = [], injs = [], Y0 = new THREE.Vector3(0, 1, 0);
    let turboAt = null;
    if (E.op) {   // 위 크랭크축(아래와 기어로 연결)
      const c2 = new THREE.Group(); c2.position.y = DK2; root.add(c2); crank.userData.c2 = c2;
      const sh2 = add(new THREE.CylinderGeometry(0.2, 0.2, shaftLen, 24), M.crank, c2); sh2.rotation.x = Math.PI / 2; tag(c2, 'crank'); reg(c2, 'crank', new THREE.Vector3(0, 1.15, 0));
    }
    for (const bk of BK) {
      const side = bk.side, a = bk.deg * Math.PI / 180, ax = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
      const qa = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax);
      const px = new THREE.Vector3(Math.cos(a), -Math.sin(a), 0), e = bk.e;   // 협각·VR: 실린더 축을 옆으로 비켜 지그재그로 엇갈리게
      for (let i = 0; i < nb; i++) {
        const num = E.w ? bk.idx * nb + i + 1 : E.radial ? bk.idx + 1 : E.op ? bk.idx * nb + i + 1 : numOf(E, side, i), z = -half + i * GAP + bk.zs, oy = bk.oy || 0;
        const at = (s) => { const v = ax.clone().multiplyScalar(s).addScaledVector(px, e).setZ(z); v.y += oy; return v; };
        // 실린더(투명 관)·헤드·점화 플러그
        const ln = add(new THREE.CylinderGeometry(BORE / 2 + 0.05, BORE / 2 + 0.05, L + 0.9, 24, 1, true), M.liner, root, 40);
        ln.position.copy(at(R + L * 0.55 + 0.25)); ln.quaternion.copy(qa); ln.castShadow = false;
        const es = E.inline ? -1 : side > 0 ? 1 : -1;   // 배기 쪽(−1: 실린더 축에 수직인 px 반대, +1: px 쪽). V·박서는 바깥으로 낸다
        const exDir = px.clone().multiplyScalar(es);
        if (!E.narrow && !E.w && !E.op) {
          const hd = G ? glb('head_unit') : add(new THREE.BoxGeometry(BORE + 0.25, 0.32, GAP * 0.92), M.head);
          hd.position.copy(at(DECK + 0.2)); hd.quaternion.copy(qa); if (G && es > 0) hd.scale.x = -1;   // 포트: −x 가 배기, 반대쪽 뱅크는 거울상
          tag(hd, 'head'); reg(hd, 'head', ax.clone().multiplyScalar(1.7));
        }
        if (!E.op || !bk.oy) {   // 점화 플러그 / 디젤은 인젝터(+예열 플러그) / 대향 피스톤은 실린더 옆구리 인젝터
          const inj = E.diesel, pl = add(new THREE.CylinderGeometry(inj ? 0.05 : 0.07, inj ? 0.07 : 0.09, E.op ? 0.5 : 0.42, 8), inj ? M.valve : M.plug);
          if (E.op) { pl.position.copy(at(DECK).addScaledVector(px, BORE / 2 + 0.28)); pl.quaternion.setFromUnitVectors(Y0, px.clone().negate().multiplyScalar(-1)); }
          else { pl.position.copy(at(DECK + 0.48)); pl.quaternion.copy(qa); }
          tag(pl, inj ? 'injector' : 'plug'); reg(pl, inj ? 'injector' : 'plug', E.op ? px.clone().multiplyScalar(-1.5) : ax.clone().multiplyScalar(2.4));
          if (inj && !E.op) injs.push({ p: at(DECK + 0.72), z });
        }
        if (E.two) for (const sg of [-1, 1]) {   // 2행정: 실린더 벽의 소기·배기 포트(피스톤이 내려가며 열린다)
          const pt = add(new THREE.BoxGeometry(0.07, 0.3, 0.42), M.plug); pt.position.copy(at(L - R + PH + 0.1).addScaledVector(px, sg * (BORE / 2 + 0.05))); pt.quaternion.copy(qa);
          tag(pt, 'port'); reg(pt, 'port', px.clone().multiplyScalar(sg * 1.2));
        }
        if (!E.op || !bk.oy) ports.push({ bi: bk.idx, p0: E.op ? at(DECK * 0.92).addScaledVector(exDir, BORE / 2 + 0.15) : at(DECK + 0.22).addScaledVector(exDir, 0.7), exDir, z, ax });   // 배기 포트(헤드 옆 플랜지) 위치: 아래에서 뱅크별 매니폴드로 모은다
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
        tag(pg, 'piston'); reg(pg, 'piston', ax.clone().multiplyScalar(0.9), true); reg(gas, 'piston', ax.clone().multiplyScalar(0.9), true);
        for (const o of [rod, be, se]) if (o) { tag(o, 'rod'); reg(o, 'rod', ax.clone().multiplyScalar(0.3), true); }
        // 크랭크 스로: 암 2장 + 핀, 크랭크와 함께 돈다
        // 크랭크 스로(암 2장 + 핀): 크랭크축 그룹 안에 핀 위상 δ 로 고정. 공유 핀이면 왼쪽 뱅크 차례에 한 번만, 핀을 길게
        const dlt = a * 180 / Math.PI - fireAt(num);   // 핀 위상 δ: 공유 핀이면 fireFromPins 가 좌우가 같은 핀이 되게 맞춰 둠
        if ((!E.pins || side < 0) && (!E.radial || bk.idx === 0)) {
          const zc = E.radial ? 0 : E.pins ? -half + i * GAP : z, hw = E.radial ? 0.3 : E.pins ? st / 2 + 0.13 : 0.13;
          const thr = new THREE.Group(); thr.position.z = zc; thr.rotation.z = -dlt * Math.PI / 180; (E.op && bk.oy ? crank.userData.c2 : crank).add(thr); tag(thr, 'crank');
          throws.push({ g: thr, base: thr.rotation.z, z: zc });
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
        const vs = E.two ? [] : [-1, 1].map((sz) => {
          const qv = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -sz * CANT);
          const qq = qa.clone().multiply(qv), va = new THREE.Vector3(0, 1, 0).applyQuaternion(qq);
          const vg = new THREE.Group(); vg.quaternion.copy(qq); root.add(vg);
          if (G) glb('valve', vg);   // 포펫 밸브(넓은 면·좁은 목·스템·리테이너)
          else {
            add(new THREE.CylinderGeometry(0.15, 0.05, 0.05, 20), M.valve, vg, 40).position.y = 0.025;
            add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), M.valve, vg, 40).position.y = 0.28;
            add(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 12), M.valve, vg, 40).position.y = 0.53;   // 리테이너
          }
          const base = at(DECK - 0.03).addScaledVector(px, sz * 0.2);
          vg.userData.base = base; vg.userData.va = va;
          const spr = k === 'wire' ? new THREE.Line(HELIX_PTS, M.line) : new THREE.Mesh(HELIX, M.spring);
          spr.castShadow = k !== 'wire'; spr.quaternion.copy(qq); spr.position.copy(base).addScaledVector(va, 0.3); root.add(spr);
          vg.userData.spr = spr; spr.visible = !E.desmo;   // 데스모드로믹: 스프링 대신 닫힘 캠
          tag(vg, 'valve'); tag(spr, 'spring'); reg(vg, 'valve', ax.clone().multiplyScalar(1.7), true); reg(spr, 'valve', ax.clone().multiplyScalar(1.7));
          return vg;
        });
        if (E.vt === 'OHV' || E.vt === 'SOHC') vs.forEach((vg, j) => {
          const ret = vg.userData.base.clone().addScaledVector(vg.userData.va, 0.55);   // 밸브 리테이너 위
          if (E.vt === 'SOHC') { const cp = ax.clone().multiplyScalar(DECK + 0.72).addScaledVector(px, e).setZ(z + (j ? 0.14 : -0.14)); const rk = bar(cp, ret, 0.045, M.rod); tag(rk, 'rocker'); reg(rk, 'valve', ax.clone().multiplyScalar(1.7)); return; }
          const d = E.inline ? px.clone().negate() : px.clone().multiplyScalar(-Math.sign(a) || -1);   // 골짜기(캠 쪽) 방향
          const top = ret.clone().addScaledVector(d, 0.42).addScaledVector(ax, 0.08);
          const bot = ohvCam().setZ(z + (j ? 0.11 : -0.11)).addScaledVector(d, -0.05);
          const rk = bar(top, ret, 0.05, M.rod); tag(rk, 'rocker'); reg(rk, 'valve', ax.clone().multiplyScalar(1.7));   // 로커암
          const pr = bar(bot, top, 0.028, M.valve);   // 푸시로드: 밸브가 열릴 때 위로 밀림
          vg.userData.pr = pr; pr.userData.base = pr.position.clone(); pr.userData.dir = top.clone().sub(bot).normalize();
          tag(pr, 'rocker'); reg(pr, 'valve', ax.clone().multiplyScalar(1.2), true);
        });
        cyls.push({ num, a, ax, px, e, z, oy, qa, pg, gas, gasM, rod, be, se, vEx: vs[es < 0 ? 0 : 1], vIn: vs[es < 0 ? 1 : 0] });
      }
    }
    // 배기 매니폴드(헤더): 실린더마다 1차관이 포트에서 바깥→아래로 휘어 뱅크 컬렉터에 합류하고, 컬렉터는 플라이휠 쪽(뒤)으로 빠져나가 배기 파이프가 된다.
    // 고부하에서 붉게 달아오른다(열 표현). 관마다 따로 늘어지지 않고 한 줄로 모이는 실제 엔진의 헤더·사이드 배기 형태
    {
      exhM = RL ? new THREE.MeshStandardMaterial({ color: 0x57524b, metalness: 0.85, roughness: 0.46, emissive: 0x000000, clippingPlanes: CL }) : M.rod.clone();
      const mkTube = (pts, r, seg) => {
        const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), seg, r, 12), exhM);
        tb.castShadow = tb.receiveShadow = k !== 'wire'; root.add(tb); exh.push(tb); tag(tb, 'exh');
        if (k === 'wire') tb.add(new THREE.LineSegments(new THREE.WireframeGeometry(tb.geometry), M.line));
        return tb;
      };
      const rearZ = -shaftLen / 2 - 1.35;
      if (E.radial) {   // 성형: 실린더마다 짧은 배기 스터브 → 뒤쪽 집합 링 → 꼬리관
        const rr = DECK + 0.2, ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.12, 12, 72), exhM);
        ring.position.z = rearZ + 0.6; ring.castShadow = k !== 'wire'; root.add(ring); exh.push(ring); tag(ring, 'exh'); reg(ring, 'exh', new THREE.Vector3(0, 0, -1.4));
        for (const q of ports) {
          const rad = q.ax.clone(), p1 = q.p0.clone().addScaledVector(rad, 0.35);
          const t1 = mkTube([q.p0, p1, rad.clone().multiplyScalar(rr).setZ(rearZ + 0.6)], 0.07, 16); reg(t1, 'exh', rad.clone().multiplyScalar(1.2));
        }
        const tl = mkTube([new THREE.Vector3(0, -rr, rearZ + 0.6), new THREE.Vector3(0, -rr - 0.1, rearZ - 0.4), new THREE.Vector3(0, -rr - 0.1, rearZ - 1.6)], 0.15, 12); reg(tl, 'exh', new THREE.Vector3(0, -1, -1));
      }
      for (const bk of (E.radial ? [] : BK)) {
        const ps = ports.filter((q) => q.bi === bk.idx); if (!ps.length) continue;
        const ed = ps[0].exDir, xM = ps[0].p0.x + ed.x * 0.5 + (ed.x > 0 ? 0.35 : -0.35), yM = -0.62 - (E.tilt ? 0.1 : 0), zmax = Math.max(...ps.map((q) => q.z));
        const dir = new THREE.Vector3(ed.x > 0 ? 1 : -1, 0, 0).multiplyScalar(1);
        const away = ps[0].exDir.clone().setZ(0).normalize();
        // 1차관: 포트 → 바깥으로 짧게 → 아래로 크게 휘어 → 컬렉터 축에 뒤쪽(−z)으로 접선 합류
        for (const q of ps) {
          const o1 = q.p0.clone().addScaledVector(away, 0.2), o2 = o1.clone().addScaledVector(away, 0.2).add(new THREE.Vector3(0, -0.28, 0));
          const top = new THREE.Vector3(xM, Math.max(yM + 0.7, q.p0.y - 0.75), q.z), mid = new THREE.Vector3(xM, yM + 0.34, q.z - 0.12), j = new THREE.Vector3(xM, yM, q.z - 0.42);
          const t1 = mkTube([q.p0, o1, o2, top, mid, j], 0.072, 36);
          reg(t1, 'exh', q.ax.clone().multiplyScalar(1.7).addScaledVector(away, 0.5));
        }
        // 컬렉터 + 배기 파이프: 가장 앞 합류점에서 플라이휠 뒤까지, 조금 아래로 기울며 굵어진다
        const col = mkTube([new THREE.Vector3(xM, yM, zmax + 0.05), new THREE.Vector3(xM, yM, (zmax + rearZ) / 2), new THREE.Vector3(xM, yM - 0.05, rearZ)], 0.115, 24);
        reg(col, 'exh', away.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, -0.6, 0)));
        if (!turboAt) turboAt = { x: xM, y: yM - 0.05, z: rearZ, away };
        if (E.two && !E.op) {   // 팽창실(배기 중간의 부푼 통): 반사파로 새 혼합기가 빠져나가지 않게 막는다
          const zc = (zmax + rearZ) / 2, ex1 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.9, 24), exhM); ex1.rotation.x = Math.PI / 2; ex1.position.set(xM, yM, zc);
          const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.36, 0.45, 24), exhM); c1.rotation.x = Math.PI / 2; c1.position.set(xM, yM, zc + 0.67);
          const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.115, 0.45, 24), exhM); c2.rotation.x = Math.PI / 2; c2.position.set(xM, yM, zc - 0.67);
          for (const m of [ex1, c1, c2]) { m.castShadow = k !== 'wire'; root.add(m); exh.push(m); tag(m, 'exh'); reg(m, 'exh', away.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, -0.6, 0))); }
        }
        // 끝 단면(열린 배기구) 마감
        const cap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 8, 20), exhM); cap.position.set(xM, yM - 0.05, rearZ); cap.castShadow = k !== 'wire'; root.add(cap); tag(cap, 'exh'); reg(cap, 'exh', away.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, -0.6, 0)));
      }
    }
    cams = [];
    const vrHead = (deg, vr, zc, len, h, y, mat) => {   // VR 블록 하나를 덮는 헤드(또는 외피)
      const a = deg * Math.PI / 180, ax = new THREE.Vector3(Math.sin(a), Math.cos(a), 0), span = 2 * (0.25 + (DECK + 0.2) * Math.sin(vr / 2 * Math.PI / 180)) + BORE + 0.35;
      return [new THREE.BoxGeometry(span, h, len), ax.multiplyScalar(y).setZ(zc), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), Math.cos(a), 0))];
    };
    const wz = (sv) => (GAP * 0.25 + (sv > 0 ? 0.26 : 0) - (GAP * 0.5 + 0.26) / 2);
    const UP = new THREE.Vector3(0, 1, 0), px0 = new THREE.Vector3(1, 0, 0);
    const lobe = (cg, w, h, d, sc) => G ? glb('cam_lobe', cg) : add(new THREE.BoxGeometry(w, h, d), M.crank, cg);   // 실사: 기초원+노즈 캠 로브
    if (E.w) for (const sv of [-1, 1]) { const [g, p, q] = vrHead(sv * E.w.vee / 2, E.w.vr, wz(sv), nb * GAP + GAP * 0.5, 0.36, DECK + 0.22); const hd = add(g, headMat); hd.position.copy(p); hd.quaternion.copy(q); tag(hd, 'head'); reg(hd, 'head', UP.clone().applyQuaternion(q).multiplyScalar(1.7)); }
    if (E.narrow) {   // 두 뱅크를 덮는 헤드 1개 + 캠축 2개(DOHC)
      const span = 2 * (E.off + (DECK + 0.2) * Math.sin(E.v / 2 * Math.PI / 180)) + BORE + 0.35, len = nb * GAP + GAP * 0.5;
      const hd = add(new THREE.BoxGeometry(span, 0.36, len), headMat); hd.position.set(0, DECK + 0.22, 0); tag(hd, 'head'); reg(hd, 'head', new THREE.Vector3(0, 1.7, 0));
      for (const sx of [-1, 1]) {
        const cg = new THREE.Group(); cg.position.set(sx * span * 0.26, DECK + 0.56, 0); root.add(cg);
        const cs = add(new THREE.CylinderGeometry(0.1, 0.1, len, 12), M.crank, cg); cs.rotation.x = Math.PI / 2;
        for (let j = 0; j < E.n; j++) { const lb = lobe(cg, 0.34, 0.16, 0.12); lb.scale.setScalar(G ? 1.15 : 1); lb.position.z = -len / 2 + 0.35 + j * (len - 0.7) / (E.n - 1); lb.rotation.z = j * Math.PI / 2; lb.position.x = G ? 0 : 0.06; }
        tag(cg, 'cam'); reg(cg, 'cam', new THREE.Vector3(0, 1.7, 0));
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
          for (let j = 0; j < nb; j++) { const lb = lobe(cg, 0.26, 0.13, 0.1); lb.position.z = -half + j * GAP; lb.rotation.z = j * Math.PI / 2; lb.position.x = G ? 0 : 0.05; }
          tag(cg, 'cam'); reg(cg, 'cam', ax.clone().multiplyScalar(1.7));
          cams.push(cg);
        }
      }
    }
    if (E.vt === 'SOHC') {   // 뱅크마다 가운데 캠축 1개(로커암은 실린더마다)
      for (const bk of BK) {
        const a = bk.deg * Math.PI / 180, ax = new THREE.Vector3(Math.sin(a), Math.cos(a), 0), px = new THREE.Vector3(Math.cos(a), -Math.sin(a), 0);
        const cg = new THREE.Group(); cg.position.copy(ax.clone().multiplyScalar(DECK + 0.72).addScaledVector(px, bk.e)).setZ(bk.zs); root.add(cg);
        const cs = add(new THREE.CylinderGeometry(0.09, 0.09, nb * GAP + 0.3, 12), M.crank, cg); cs.rotation.x = Math.PI / 2;
        for (let j = 0; j < nb * 2; j++) { const lb = lobe(cg, 0.28, 0.14, 0.09); if (G) lb.scale.set(1.05, 1.05, 0.9); lb.position.z = -half + Math.floor(j / 2) * GAP + (j % 2 ? 0.14 : -0.14); lb.rotation.z = j * Math.PI / 2; lb.position.x = G ? 0 : 0.05; }
        tag(cg, 'cam'); reg(cg, 'cam', ax.clone().multiplyScalar(1.7));
        cams.push(cg);
      }
    }
    if (E.vt === 'OHV') {   // 블록 안 캠축 1개(V 골짜기 / 직렬은 옆)
      const cg = new THREE.Group(); cg.position.copy(ohvCam()); root.add(cg);
      const cs = add(new THREE.CylinderGeometry(0.11, 0.11, nb * GAP + 0.4, 12), M.crank, cg); cs.rotation.x = Math.PI / 2;
      for (let j = 0; j < E.n * 2; j++) { const lb = lobe(cg, 0.3, 0.15, 0.08); if (G) lb.scale.set(1.1, 1.1, 0.8); lb.position.z = -half + Math.floor(j / (E.inline ? 2 : 4)) * GAP + ((j % 4) - 1.5) * 0.11; lb.rotation.z = j * Math.PI / 2.7; lb.position.x = G ? 0 : 0.05; }
      tag(cg, 'cam'); reg(cg, 'cam', E.inline ? px0.clone().multiplyScalar(-0.9) : new THREE.Vector3(0, -0.9, 0));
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
    if (E.diesel && injs.length) {   // 커먼레일(고압 연료관)과 인젝터로 가는 짧은 연결관
      const zs = injs.map((q) => q.z), z0 = Math.min(...zs), z1 = Math.max(...zs), rl = add(new THREE.CylinderGeometry(0.09, 0.09, z1 - z0 + 0.7, 14), M.rod);
      rl.rotation.x = Math.PI / 2; rl.position.set(0.82, DECK + 0.78, (z0 + z1) / 2); tag(rl, 'rail'); reg(rl, 'rail', new THREE.Vector3(1, 1, 0));
      for (const q of injs) { const b = bar(new THREE.Vector3(0.82, DECK + 0.78, q.z), q.p.clone().setX(0.04), 0.03, M.rod); tag(b, 'rail'); reg(b, 'rail', new THREE.Vector3(1, 1.2, 0)); }
    }
    if (E.turbo && turboAt) {   // 터보: 배기 컬렉터 끝에 터빈(배기가 돌림) — 같은 축의 컴프레서가 흡입 공기를 압축
      const tb = new THREE.Group(); tb.position.set(turboAt.x, turboAt.y, turboAt.z - 0.45); tb.rotation.z = Math.PI / 2; root.add(tb);
      const hs = add(new THREE.SphereGeometry(0.36, 20, 14), M.head, tb); hs.scale.set(1, 0.7, 1);
      const ax2 = add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10), M.crank, tb); ax2.position.y = 0.4;
      const ch = add(new THREE.CylinderGeometry(0.27, 0.2, 0.34, 20), M.head, tb); ch.position.y = 0.72;
      const wt = add(new THREE.CylinderGeometry(0.25, 0.1, 0.1, 10), M.crank, tb); wt.position.y = -0.02;
      const wc = add(new THREE.CylinderGeometry(0.2, 0.08, 0.1, 10), M.crank, tb); wc.position.y = 0.72;
      spin.push([wt, 0, 8], [wc, 0, 8]); tag(tb, 'turbo'); reg(tb, 'turbo', new THREE.Vector3(turboAt.away.x * 1.4, -0.4, -1.1));
    }
    if (E.hyb) {   // 하이브리드: 플라이휠 뒤의 모터 제너레이터(고정자 + 돌아가는 회전자)
      const mg = new THREE.Group(); mg.position.set(0, 0, -shaftLen / 2 - 0.62); root.add(mg);
      const stt = add(new THREE.CylinderGeometry(0.98, 0.98, 0.5, 36, 1, true), M.head, mg); stt.rotation.x = Math.PI / 2; (stt.material.side !== undefined) && (stt.material = stt.material.clone(), stt.material.side = THREE.DoubleSide);
      const rt = new THREE.Group(); mg.add(rt);
      const rc = add(new THREE.CylinderGeometry(0.72, 0.72, 0.42, 28), M.crank, rt); rc.rotation.x = Math.PI / 2;
      for (let j = 0; j < 8; j++) { const mgn = add(new THREE.BoxGeometry(0.16, 0.1, 0.4), M.plug, rt); mgn.position.set(Math.cos(j * Math.PI / 4) * 0.74, Math.sin(j * Math.PI / 4) * 0.74, 0); mgn.rotation.z = j * Math.PI / 4; }
      spin.push([rt, 1, 1]); tag(mg, 'mg'); reg(mg, 'mg', new THREE.Vector3(0, 0, -1.3));
    }
    // 외피(실린더 블록·크랭크케이스): 가장자리만 빛나는 반투명 Fresnel 셰이더
    const fres = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(k === 'wire' ? 0x00FF41 : cfg.edge === 0x000000 ? 0x3355AA : cfg.edge) } },
      vertexShader: '#include <clipping_planes_pars_vertex>\nvarying vec3 n;varying vec3 v;void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-mvPosition.xyz);gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}',
      fragmentShader: '#include <clipping_planes_pars_fragment>\nuniform vec3 c;varying vec3 n;varying vec3 v;void main(){\n#include <clipping_planes_fragment>\nfloat f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(c,.06+.75*f);}',
      transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: true, clippingPlanes: CL });
    const shell = (geo, pos, q) => { const m = new THREE.Mesh(geo, fres); m.position.copy(pos); if (q) m.quaternion.copy(q); m.visible = showShell; m.renderOrder = 5; root.add(m); shells.push(m); };
    if (E.w) for (const sv of [-1, 1]) { const [g, p, q] = vrHead(sv * E.w.vee / 2, E.w.vr, wz(sv), nb * GAP + GAP * 0.5 + 0.1, L + 0.75, R + L * 0.5 + 0.55); shell(g, p, q); }
    else if (!E.radial && !E.op) for (const side of (E.inline ? [0] : [-1, 1])) {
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
    if (E.rotary && rot) { for (const r of rot.rotors) tag(r.rg, 'rotor'); if (crank) tag(crank, 'crank'); }
    // 실사 테마: 배기관이 달아오를 때 위로 피어오르는 아지랑이(열 굴절) 후처리
    if (haze) { haze.rt.dispose(); haze.q.geometry.dispose(); haze.q.material.dispose(); haze = null; }
    if (k !== 'dither' && exh.length) {
      const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { t: { value: rt.texture }, tm: { value: 0 }, hc: { value: new THREE.Vector2(0.5, 0.5) }, hr: { value: new THREE.Vector2(0.3, 0.4) }, h: { value: 0 } },
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'uniform sampler2D t;uniform float tm;uniform float h;uniform vec2 hc;uniform vec2 hr;varying vec2 u;'
          + 'void main(){vec2 d=(u-hc)/hr;float m=exp(-d.x*d.x*1.4)*smoothstep(-0.5,0.2,d.y)*exp(-max(d.y,0.)*max(d.y,0.)*0.9)*h;'
          + 'float y=u.y*46.-tm*5.;vec2 o=vec2(sin(y)+0.55*sin(y*2.3+1.7),cos(y*0.7+tm))*0.0042*m;'
          + 'gl_FragColor=texture2D(t,u+o);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      }));
      haze = { rt, q, scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
      haze.scene.add(q);
    }
    resize();
    poseAll(); draw();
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
  const fireAt = (num0) => { const num = E.op && num0 > E.n / 2 ? num0 - E.n / 2 : num0; return E.fire ? E.fire[E.order.indexOf(num)] : E.order.indexOf(num) * 720 / E.n; };   // 대향 피스톤: 위·아래 피스톤이 같은 실린더 박자
  const Y = new THREE.Vector3(0, 1, 0);
  function pose() {
    if (E.rotary) { poseRotary(); shake.fx = shake.fy = shake.mx = shake.my = 0; shake.tp = 1; return; }   // 로터리: 왕복 질량이 없어 관성력이 거의 없음
    let last = null, lastPh = 1e9, fireOn = null, fx = 0, fy = 0, mx = 0, my = 0, gp = 0;
    for (const c of cyls) {
      const ph360 = ((theta - fireAt(c.num)) % 360 + 360) % 360, ph = E.two ? ph360 * 2 : ((theta - fireAt(c.num)) % 720 + 720) % 720;   // 2행정은 360°가 한 사이클: 행정 색·가스 토크는 720 눈금(×2)에 맞춘다
      const rel = (E.two ? ph360 : ph) * Math.PI / 180, pa = c.a + rel;
      const pinP = new THREE.Vector3(Math.sin(pa) * R, Math.cos(pa) * R + c.oy, c.z);
      const d = R * Math.cos(rel) + Math.sqrt(L * L - (R * Math.sin(rel) - c.e) ** 2);
      const on = (s) => { const v = c.ax.clone().multiplyScalar(s).addScaledVector(c.px, c.e).setZ(c.z); v.y += c.oy; return v; };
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
      const lift = (cen, ld = LD) => { const dd = ph - cen; return Math.abs(dd) <= ld / 2 ? LH * Math.cos(Math.PI * dd / ld) ** 2 : 0; };   // cos² 캠 양정
      if (c.vEx) for (const [v, h] of [[c.vEx, lift(270)], [c.vIn, E.atk ? lift(490, LD + 60) : lift(450)]]) {   // 애트킨슨: 흡기 밸브를 압축 행정 초반까지 늦게 닫는다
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
    crank.rotation.z = -theta * Math.PI / 180; if (crank.userData.c2) crank.userData.c2.rotation.z = crank.rotation.z;
    // 크랭크축 비틀림 진동: 긴 축은 낮은 고유진동수(≈1500/스로 수 Hz)를 가져 폭발 가진(차수 n/2·m)이 이 진동수와 맞으면 공진.
    // 플라이휠 쪽은 거의 고정, 풀리 쪽으로 갈수록 크게 비틀린다. 댐퍼(고무 링)는 감쇠비를 0.022→0.13 으로 올려 공진 폭을 줄인다
    let twTxt = '';
    if (throws.length) {
      const nT = throws.length, fn = 1500 / nT, z = damper ? 0.13 : 0.022, hz = real / 60;
      let hs = 0;
      for (let m = 1; m <= 3; m++) { const r = hz * perRev(E) * m / fn; hs += 1 / (m * Math.sqrt((1 - r * r) ** 2 + (2 * z * r) ** 2)); }
      const a = Math.min(9, 0.4 * Math.pow(nT / 4, 1.5) * hs * (0.35 + 0.65 * tqN) * (reduceMo ? 0 : 1));
      const w = Math.sin(perRev(E) * theta * Math.PI / 180) * a * Math.PI / 180, L2 = shaftL || 1;
      for (const t of throws) { const s = Math.max(0, Math.min(1, (t.z + L2 / 2) / L2)); t.g.rotation.z = t.base - w * s; }
      if (pulG && pulG.userData.glb) pulG.rotation.z = -w;
      vibPk = a;
      if (a > 2.2) twTxt = ' · ⚠ 비틀림 공진 ' + a.toFixed(1) + '°' + (damper ? '' : ' (댐퍼 없음)');
      else if (!damper) twTxt = ' · 댐퍼 없음';
    }
    spin.forEach(([o, k2, f]) => { o.rotation[k2 ? 'z' : 'y'] = (f || 1) * theta * Math.PI / 180; });
    fireLight.intensity = fireOn ? (cfg.kind === 'metal' ? 6 : 3) : 0;
    if (fireOn) fireLight.position.copy(fireOn.ax.clone().multiplyScalar(DECK - 0.25).addScaledVector(fireOn.px, fireOn.e).setZ(fireOn.z));
    if (ui.order) ui.order.innerHTML = '<b>점화순서</b> ' + E.order.map((n) => '<span' + (last && n === (E.op && last.num > E.n / 2 ? last.num - E.n / 2 : last.num) ? ' class="on"' : '') + '>' + n + '</span>').join('-');
    if (ui.info) ui.info.textContent = (E.info || (E.inline ? '직렬 ' + E.n + '기통' : 'V각 ' + E.v + '°')) + ' · 점화간격 ' + gapTxt() + ' · 크랭크 ' + Math.floor(theta % 720) + '°' + twTxt;
  }
  function poseAll() { pose(); applyExplode(); }

  const hcv = new THREE.Vector3();
  function draw() {
    if (haze && heat > 0.1) {   // 엔진 윗면 위로 아지랑이: 화면 좌표의 타원 안에서 위로 흐르는 굴절
      hcv.set(0, DECK + 0.6, 0); mountG.localToWorld(hcv); hcv.project(cam);
      const u = haze.q.material.uniforms; u.h.value = Math.min(1, (heat - 0.1) / 0.6); u.tm.value = performance.now() / 1000;
      u.hc.value.set(hcv.x * 0.5 + 0.5, hcv.y * 0.5 + 0.5); u.hr.value.set(0.3, 0.28);
      renderer.setRenderTarget(haze.rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(haze.scene, haze.cam);
      return;
    }
    if (post) { renderer.setRenderTarget(post.rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(post.scene, post.cam); }
    else renderer.render(scene, cam);
  }

  function resize() {
    const w = view.clientWidth || 240, h = view.clientHeight || 180;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    cam.aspect = w / h; cam.updateProjectionMatrix();
    if (post) { const p = renderer.getPixelRatio(); post.rt.setSize(Math.round(w * p), Math.round(h * p)); }
    if (haze) { const p = renderer.getPixelRatio(); haze.rt.setSize(Math.round(w * p), Math.round(h * p)); }
  }

  // 부품 누르기: 레이캐스트로 가장 앞의 부품을 찾아 역할과 정비 기준값을 띄운다
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); ray.params.Line.threshold = 0.05;
    let part = null;
    for (const h of ray.intersectObjects(scene.children, true)) { if (h.object.visible === false || (h.object.material && h.object.material.opacity < 0.5 && h.object.material.transparent)) continue; if (h.object.userData.part) { part = h.object.userData.part; break; } }
    if (!part) { pop.hidden = true; return; }
    const I = PART_INFO[part]; if (!I) { pop.hidden = true; return; }
    pop.innerHTML = '<button type="button" class="wg-e-pop-x" aria-label="닫기">×</button><b>' + esc(I.n) + '</b><p>' + esc(I.role) + '</p><ul>' + I.chk.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul><small>※ 값은 교재 기준 예시이며 실제 정비는 해당 차종 정비지침서를 따르세요.</small>';
    pop.hidden = false; pop.scrollTop = 0;
  }
  pop.addEventListener('click', (e) => { if (e.target.closest('.wg-e-pop-x')) pop.hidden = true; });
  // 끌어서 돌리기·휠 확대
  const cv = renderer.domElement;
  cv.style.touchAction = 'none'; cv.style.cursor = 'grab';
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
    let x = e.clientX, y = e.clientY;
    const x0 = x, y0 = y;
    const mv = (ev) => { orb.az -= (ev.clientX - x) * 0.012; orb.el = Math.max(-0.2, Math.min(1.25, orb.el + (ev.clientY - y) * 0.01)); x = ev.clientX; y = ev.clientY; placeCam(); if (paused) draw(); };
    const up = (ev) => {
      cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.style.cursor = 'grab';
      if (ev.type === 'pointerup' && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) pick(ev);   // 드래그가 아니라 눌렀다 뗀 것 → 부품 설명
    };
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
      ac.audioWorklet.addModule(new URL('./engine-worklet.js?v=20261209h', import.meta.url)).then(() => {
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
    const k = snd.k ?? 1;
    P.get('rpm').setTargetAtTime(real * Math.max(0.25, k), now, 0.012);
    P.get('load').setTargetAtTime(load, now, 0.03);
    P.get('cut').setValueAtTime(lim ? 1 : 0, now);
    P.get('vt').setValueAtTime(vt ? 1 : 0, now);
    snd.wkGain.gain.setTargetAtTime(!snd.on ? 0 : 1.375 * vol() * k, now, 0.04);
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
    const cs = E.op ? cyls.filter((c) => c.num <= E.n / 2) : cyls;
    const ev = E.rotary ? [0, 180, 360, 540].map((a, i) => ({ a, i: i % 2, b: i % 2 ? 2 : 0 }))
      : (E.two ? cs.concat(cs) : cs).map((c, i) => ({ a: ((fireAt(c.num) + (E.two && i >= cs.length ? 360 : 0) - ADV) % 720 + 720) % 720, i: i % cs.length, b: c.a < -1e-3 ? 0 : c.a > 1e-3 ? 2 : 1 }));
    ev.sort((x, y) => x.a - y.a);
    snd.evE = E; snd.aTh = snd.aTh || 0;
    return (snd.ev = ev);
  }
  function scheduleFires(now) {   // 실제 회전수로 앞으로 60ms 동안의 폭발을 정확한 시각에 예약
    const ex = exVariants(), ev = fireEvents(); if (!ev.length) return;
    if (!snd.aT || snd.aT < now) snd.aT = now;
    const horizon = now + 0.06, degS = Math.max(1, real * 6), idle = E.idle || 700, top = E.lim || 7000;
    const thrF = Math.max(0, Math.min(1, (thr - idle) / (top - idle))), overrun = thrF < 0.08 && real > idle * 1.6;
    const rate = real / 60 * (E.rotary ? 2 : perRev(E)), norm = 1 / Math.sqrt(Math.max(1, rate / 45));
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
    const isV8 = (E.v === 90 && E.n === 8 && engName !== 'FP8');
    snd.muffler.frequency.setTargetAtTime(isV8 ? 92 : E.rotary ? 160 : 115, now, 0.1);
    snd.muffler.gain.setTargetAtTime(isV8 ? 8.5 : E.rotary ? 2.0 : 5.0, now, 0.1);

    // 스로틀 부하에 따른 Lowpass 개방
    const SS = E.snd || {};
    const targetCutoff = Math.max(950, Math.min(5200, 1250 + r240 * 6.5 + Math.max(0, snd.load) * 1800 + (vt ? 900 : 0) + (SS.bright || 0)));   // VTEC: 흡기음이 날카로워짐
    snd.lp.frequency.setTargetAtTime(targetCutoff, now, 0.06);

    const loadBoost = 1.0 + Math.max(0, snd.load) * 0.35;
    snd.out.gain.setTargetAtTime(paused ? 0 : 1.125 * v * loadBoost, now, 0.04);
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

  let gate = null, drawn = false;
  const loop = (t) => {
    raf = 0;
    if (!visible || document.hidden) { if (snd.wkGain) snd.wkGain.gain.setTargetAtTime(0, snd.ac.currentTime, 0.05); return; }   // 위젯이 안 보이면 소리도 끔
    const g = (gate || (gate = createGate(view, ui.gauge)))(t, paused, snd.on || !!dRun || Object.values(exS).some((s) => Math.abs(s.v) > 0.01));
    if (!g.tick) { raf = requestAnimationFrame(loop); return; }
    if (g.sleep && drawn) {   // 다 멈췄다: 누를 때까지 아무것도 갱신하지 않는다
      prev = 0; if (snd.wkGain) snd.wkGain.gain.setTargetAtTime(0, snd.ac.currentTime, 0.05); raf = requestAnimationFrame(loop); return;
    }
    snd.k = g.k;
    if (!g.on && drawn && !snd.on && !dyno && drv === null) {   // 가려졌거나 다른 3D 위젯을 쓰는 중: 멈춘 화면
      prev = 0; if (snd.wkGain) snd.wkGain.gain.setTargetAtTime(0, snd.ac.currentTime, 0.05); raf = requestAnimationFrame(loop); return;
    }
    const dt = prev ? Math.min(0.05, (t - prev) / 1000) : 0; prev = t;
    const prevPh = (E.rotary && rot ? rot.ch : cyls).map((c) => c.ph);
    if (!g.stop) {
      // 실제 회전수: 슬라이더는 스로틀(목표). 엔진 관성대로 오르고(가벼운 엔진일수록 빠름) 엔진 브레이크로 내려감.
      // 레드존에서 스로틀을 끝까지 열면 리미터에 닿아 연료 차단 → 회전이 떨어졌다 다시 오르며 튕긴다
      const idle = E.idle || 700, top = E.lim || 7000, k = (E.inertia || 4) * 0.5;   // 승용차 공회전→레드 약 1초, 바이크 약 0.4초
      if (dyno) {   // 다이노: 브레이크가 회전수를 잡고 스로틀은 끝까지 → 그 회전수의 최대 출력
        lim = false;
        if (dRun) { real += dRun.rate * dt; if (real >= dRun.end) { real = dRun.end; const d = dRun; dRun = null; if (ui.onDyno) ui.onDyno(null, d.pts); } }
        else real += (thr - real) * Math.min(1, 2.2 * dt);
      } else if (drv !== null) {   // 변속기가 물린 상태: 회전수는 바퀴 속도 × 기어비. 변속하면 뚝 떨어진다
        lim = drv >= top;
        real += (Math.min(drv, top) - real) * Math.min(1, 12 * dt);
      } else {
      const aim = lim ? idle : thr + (thr >= (E.red || top) ? 900 : 0);
      real += (aim - real) * Math.min(1, (aim > real ? k : lim ? 3.2 : 1.6) * dt);
      real += (Math.random() - 0.5) * idle * 0.006 * Math.min(1, idle * 1.6 / real);   // 공회전 떨림
      if (real >= top) { real = top; lim = true; } else if (lim && real < top - top * 0.035) lim = false;
      }
      real = Math.max(idle * 0.9, real);
      rpm = real * spd;   // 화면 속도 = 실제 × 비율(기본 4% = 1/25 슬로모션)
      theta = (theta + rpm * 6 * dt * g.k) % 720; poseAll();
    } else if (g.k > 0) {   // 시동을 끈 것처럼 관성으로 돌다가 선다
      theta = (theta + rpm * 6 * dt * g.k) % 720; poseAll();
    }
    explStep(dt);
    if (paused && (explode || Object.values(exS).some((s) => s.x || s.v))) poseAll();   // 멈춰 있어도 분해·조립은 계속 움직인다
    labelStep();
    // VTEC 전환(약간의 히스테리시스) · 지금 내는 출력: 최대 출력 곡선 × 스로틀(가속 중엔 풀 스로틀)
    if (E.vtec) vt = dyno ? real >= E.vtec : vt ? real > E.vtec - 300 : real >= E.vtec && thr > E.vtec;
    else vt = false;
    const pk = E.hpAt || 6000, wot = (E.hp || 150) * hpCurve(real / pk) * (E.vtec ? (vt ? 1 : 0.82) : 1);
    const idleR = E.idle || 700, pedal = Math.max(0, Math.min(1, (thr - idleR) / ((E.lim || 7000) - idleR)));
    const use = dyno ? 1 : lim ? 0 : drv !== null ? 0.06 + 0.94 * pedal : real < thr - 150 ? 1 : 0.06 + 0.5 * pedal;
    hpNow = dRun ? wot : hpNow + ((wot * use) - hpNow) * Math.min(1, 6 * dt);
    if (dRun && real - dRun.last >= dRun.stepR) { dRun.last = real; const pt = { rpm: real, hp: wot, nm: wot * 7023.5 / real }; dRun.pts.push(pt); if (ui.onDyno) ui.onDyno(pt); }
    if (ui.onRpm) ui.onRpm(real * g.k, lim && g.k === 1, { k: g.k, hp: hpNow * g.k, max: E.hp || 0, vtec: E.vtec ? vt : null, vtecName: E.vtecName || '' });   // rpm × 360°/60초
    sndFrame(prevPh, dt);
    physStep(dt);
    heatStep(dt);
    if (g.on || !drawn) { draw(); drawn = true; }   // 소리·다이노가 켜져 있으면 계산만 하고 그리지 않는다
    raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && visible && !document.hidden) { prev = 0; raf = requestAnimationFrame(loop); } };
  const seen = new Map();                       // 3D 화면이나 계기판 중 하나라도 보이면 돌린다
  const io = new IntersectionObserver((es) => { es.forEach((x) => seen.set(x.target, x.isIntersecting)); visible = [...seen.values()].some(Boolean) && view.offsetParent !== null; kick(); });
  io.observe(view); if (ui.gauge) io.observe(ui.gauge);
  document.addEventListener('visibilitychange', () => { kick(); if (snd.ac && snd.on) { if (document.hidden) snd.ac.suspend(); else snd.ac.resume(); } });
  new ResizeObserver(() => { resize(); draw(); }).observe(view);
  new MutationObserver(() => build()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-variant'] });

  build();
  return {
    setEngine(n) { if (ENGS[n]) { engName = n; const e = ENGS[n], nb = e.rotary ? 3 : e.inline ? e.n : e.w ? e.n / 4 : e.n / 2; orb.dist = 9.5 + nb * 0.75 + (e.v >= 180 ? 1.5 : 0) + (e.w ? 1.5 : 0) - (e.stroke ? 2.2 : 0) + (e.radial ? 4.5 : 0) + (e.op ? 6 : 0); tgt.y = e.op ? 3.2 : e.radial ? 0.3 : 1.25; placeCam(); build(); } },
    setDrive(v) { drv = v; },   // 변속기가 정한 회전수(null = 중립·공회전: 스로틀대로)
    setRpm(v) { thr = v; },   // 스로틀(목표 rpm). 실제 rpm 은 loop 에서 관성대로 따라감
    resetRpm() { thr = real = E.idle || 700; lim = false; rpm = real * spd; },
    setDyno(on) { dyno = on ? 1 : 0; dRun = null; if (!on) thr = Math.min(thr, E.red || thr); return !!dyno; },
    dynoRun() {   // 풀 스로틀 스윕: 시작 회전수 → 리미터 직전까지 약 8초
      if (!dyno) return false;
      const st = Math.round(Math.max((E.idle || 700) * 1.5, (E.lim || 7000) * 0.2) / 100) * 100, end = (E.lim || 7000) - 50;
      real = st; dRun = { end, rate: (end - st) / 8, stepR: Math.max(25, (end - st) / 160), last: st - 1e9, pts: [] };
      return true;
    },
    dynoInfo() { return { name: engName, info: E.info || '', hp: E.hp || 0, hpAt: E.hpAt || 0, red: E.red, lim: E.lim, vtec: E.vtec || 0, vtecName: E.vtecName || 'VTEC' }; },
    setSpeed(p) { spd = p / 100; rpm = real * spd; },
    setCut(v) { cut = v; setClip(); draw(); },
    setShell(v) { showShell = v; shells.forEach((m) => { m.visible = v; }); draw(); return v; },
    togglePause() { paused = !paused; kick(); return paused; },
    setSound,
    isPaused: () => paused,
    mountState: () => ({ ...phys, parts: !!PARTS }),   // 점검용: 엔진 마운트 위치·기울기
    step() { paused = true; if (gate) gate.halt(); theta = (Math.floor(theta / 30) * 30 + 30) % 720; poseAll(); draw(); },
    // 분해 보기: 헤드·피스톤·로드·크랭크가 스프링-댐퍼로 떠올라 펼쳐지고 이름표가 붙는다(로터리는 단일 로터라 제외)
    setExplode(v) { if (v && (E.rotary || !exp.length)) return false; explode = !!v; explT = 0; kick(); return explode; },
    setDamper(v) { damper = !!v; if (paused) poseAll(); return damper; },
    setLabel(t) { ovN.textContent = t || ''; },
    setCompare(on) { ov.classList.toggle('cmp', !!on); },
    setThrottleSync(r) { thr = r; },
    getState: () => ({ real, lim, thr, hp: hpNow, heat, vib: vibT, twist: vibPk, name: engName, paused }),
    setRealRpm(r) { real = r; },
    isExploded: () => explode,
    snOn: () => snd.on,
  };
}
