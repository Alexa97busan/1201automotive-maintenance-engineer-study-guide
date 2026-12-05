# V4 엔진 3D 시뮬레이션 구현 기술 명세서

> **Technical Design Document · 3D Mechanical Simulation**  
> 기구학(Kinematics) 수학 모델, 크랭크 위상 설계, 씬 그래프 계층 및 렌더링 아키텍처 가이드

| 항목 | 상세 내용 |
| :--- | :--- |
| **대상 환경** | Three.js / Blender / Unity |
| **기준 레퍼런스** | 90° V4 (Porsche 919 Hybrid LMP1) |
| **작성 기준일** | 2026년 12월 4일 |
| **핵심 구성 요약** | `4 Cyl / 2 Bank` · 뱅크각 옵션 `90° / 60° / 13°` · `720°` 4행정 주기 · `2 : 1` 크랭크–캠 감속비 |

---

## 1. V4 엔진 공학적 배경 및 3D 모델링 목표

V4 엔진은 4개의 실린더를 두 개의 뱅크(Bank)로 나누어 V자 형태로 배치한 내연기관입니다. 일반 양산 승용차에서는 직렬 4기통(Inline-4) 대비 실린더 헤드·밸브트레인·배기 매니폴드가 두 세트로 늘어나 원가와 복잡성이 상승하기 때문에 극히 제한적으로 채택되었습니다. 반면, **짧은 크랭크축 길이에서 비롯되는 높은 비틀림 강성**과 **극대화된 패키징 컴팩트성** 덕분에 모터사이클과 **포르쉐 919 하이브리드(LMP1)** 같은 고성능 프로토타입 레이스카에서 독보적인 가치를 발휘합니다.

본 기술 명세서는 단순한 외형 렌더링을 넘어, **크랭크축 회전각($\theta$) 단일 변수**를 기준으로 피스톤 왕복 운동, 커넥팅 로드 요동, 캠샤프트 및 밸브 개폐, 연소실 점화 사이클이 물리적 오차 없이 동기화되는 3D 시뮬레이션 구축 표준을 정의합니다.

---

## 2. V4 아키텍처별 3D 설계 스펙 비교

구현하고자 하는 엔진의 성격에 따라 실린더 뱅크각($\alpha$)과 내부 밸런스 기구 구성이 근본적으로 달라집니다. 3D 모델링 착수 전 아래 세 가지 대표 아키텍처 중 타겟 사양을 확정해야 합니다.

| 설계 구분 | 90° V4 (포르쉐 919 / 레이싱형) | 협각 V4 (~13°, 란치아 풀비아형) | 60° V4 (포드 타우누스 / 양산형) |
| :--- | :--- | :--- | :--- |
| **실린더 헤드 구성** | 좌·우 독립 헤드 **2개** (DOHC 기준 캠샤프트 총 4개) | **단일 실린더 헤드 1개** 공유 (지그재그 보어 배열) | 좌·우 독립 헤드 **2개** (SOHC/OHV 및 DOHC 구성) |
| **1차 관성 진동 특성** | 90° 뱅크각에 의해 1차 관성력 자체 상쇄 (밸런스 축 불필요) | 협각 구조 특유의 불균형 발생 (직렬 엔진과 V형 중간 특성) | 크랭크와 역회전($-\theta$)하는 **밸런스 샤프트 1개** 필수 |
| **3D 핵심 연출 포인트** | V자 중앙 공간(Valley)의 배기 집합 및 싱글 터보차저 패키징 | 단일 블록 내부에 4개 실린더가 엇갈려 박힌 고밀도 구조 | 크랭크케이스 하단 밸런스 샤프트 및 기어 트레인 맞물림 |

### 기준 기하 파라미터 (Standard Geometric Parameters)

* **크랭크 반경 ($r$):** 전체 스트로크($S$)의 절반($r = S / 2$)으로 피스톤 왕복 행정 거리를 결정합니다.
* **커넥팅 로드 길이 ($L$):** 빅엔드(Big-end) 중심과 스몰엔드(Small-end) 피스톤 핀 중심 간 거리이며, 일반적으로 연소실 간극비 $\lambda = r / L \approx 0.28 \sim 0.33$ 범위로 설정하여 피스톤 스커트와 크랭크 웨브 간 충돌을 방지합니다.
* **뱅크 간 축방향 오프셋 ($\Delta z$):** 동일 크랭크핀에 좌·우 뱅크의 커넥팅 로드 2개가 병렬 체결되므로, 우측 뱅크 전체를 크랭크축 길이 방향($Z$축)으로 커넥팅 로드 빅엔드 두께($t_{\text{rod}}$)만큼 이동 배치합니다.

---

## 3. 핵심 기구학(Kinematics) 수학 모델

3D 엔진 애니메이션에서는 개별 파츠에 키프레임을 수동으로 부여하지 않고, 매 프레임 업데이트되는 **크랭크축 회전각 $\theta$ (단위: $\text{rad}$)** 로부터 모든 하위 부품을 해석적으로 계산합니다.

### 기구학 좌표계 및 Z축 오프셋 구조 개요

```text
   [A] 정면 기구학 단면 (90° V4 Front View)          [B] 크랭크축 방향 오프셋 (Top Z-Offset)

         Bank Left (-α/2)    Bank Right (+α/2)          Z-Axis (크랭크 중심선) ───────────────▶
              \                   /
            [Piston L]       [Piston R]                 ┌── Crankpin #1 ──┐
                \               /                       │ [Cyl #1 (L)]    │  (z = 0)
                 \ L, β_L      / L, β_R                 │    [Cyl #2 (R)] │  (z = +Δz, Δz = t_rod)
                  \           /                         └─────────────────┘
                   ● Crankpin (r, θ)
                   │                                    ┌── Crankpin #2 ──┐
                   ○ Crank Center (0, 0)                │ [Cyl #3 (L)]    │  (z = z_rear)
                                                        │    [Cyl #4 (R)] │  (z = z_rear + Δz)
                                                        └─────────────────┘
```

### ① 실린더별 유효 위상각 ($\phi_i$)

각 실린더 $i \in \{1, 2, 3, 4\}$ 의 크랭크핀 위상 오프셋을 $\delta_i$, 뱅크 기울기 각도를 $\alpha$라고 할 때, 해당 실린더의 로컬 중심축을 기준으로 한 유효 크랭크 각도 $\phi_i$는 다음과 같습니다.

$$\phi_i = \theta + \delta_i \mp \frac{\alpha}{2}$$

* **좌측 뱅크 (`Bank_Left`):** $-\frac{\alpha}{2}$ 부호 적용
* **우측 뱅크 (`Bank_Right`):** $+\frac{\alpha}{2}$ 부호 적용

### ② 피스톤 왕복 변위 ($y_i$)

크랭크축 회전 중심으로부터 피스톤 핀(Small-end)까지의 로컬 실린더 축 방향 거리입니다. 이 값을 로컬 $Y$ 좌표에 직접 대입하면 상사점(TDC)과 하사점(BDC) 사이의 비대칭 가감속 운동이 정확히 재현됩니다.

$$y_i(\phi_i) = r \cos(\phi_i) + \sqrt{L^2 - r^2 \sin^2(\phi_i)}$$

* **상사점(TDC, $\phi_i = 0$):** 최대 높이 $r + L$
* **하사점(BDC, $\phi_i = \pi$):** 최소 높이 $L - r$

### ③ 커넥팅 로드 기울기 각도 ($\beta_i$)

커넥팅 로드가 로컬 실린더 중심축으로부터 좌우로 요동(Swing)하는 각도입니다. 벡터 기반 `lookAt` 제약을 사용하지 않고 오일러 각도로 직접 회전시킬 때 사용합니다.

$$\beta_i(\phi_i) = -\arcsin\left(\frac{r \sin(\phi_i)}{L}\right)$$

### ④ 캠샤프트 및 밸브 리프트 함수 ($\theta_{\text{cam}}, h_{\text{valve}}$)

4행정 기관의 캠샤프트는 크랭크축 회전 속도의 정확히 **0.5배 ($1 : 2$ 감속)** 로 회전합니다. 캠 로브(Lobe)의 최대 양정(Lift)을 $H_{\max}$, 밸브 개방 작용각(Duration)을 $\Delta \theta_{\text{dur}}$라 할 때 캠 위상각 $\psi$에 따른 밸브 하강 변위는 코사인 제곱 프로파일로 근사할 수 있습니다.

$$\theta_{\text{cam}, i} = 0.5\theta + \psi_{0, i}$$

$$h_{\text{valve}}(\psi) = \begin{cases} H_{\max} \cdot \cos^2\left(\dfrac{\pi \cdot \psi}{\Delta \theta_{\text{dur}}}\right), & |\psi| \le \dfrac{\Delta \theta_{\text{dur}}}{2} \\ 0, & |\psi| > \dfrac{\Delta \theta_{\text{dur}}}{2} \end{cases}$$

---

## 4. 크랭크핀 위상과 720° 4행정 점화 순서

90° V4 엔진에서 $180^\circ$ 위상차 크랭크축(전방 핀 $0^\circ$, 후방 핀 $180^\circ$)을 채택하고 점화 순서를 **`1 – 3 – 2 – 4`** 로 설정할 경우, 크랭크 2회전($720^\circ$) 동안 각 실린더의 행정 상태는 아래와 같이 순환합니다.

| 크랭크 각도 ($\theta$) | Cyl #1 (좌측 전방) | Cyl #2 (우측 전방) | Cyl #3 (좌측 후방) | Cyl #4 (우측 후방) |
| :--- | :--- | :--- | :--- | :--- |
| **0° ~ 180°** | **폭발 (Power)** | 흡입 (Intake) | 압축 (Compression) | 배기 (Exhaust) |
| **180° ~ 360°** | 배기 (Exhaust) | 압축 (Compression) | **폭발 (Power)** | 흡입 (Intake) |
| **360° ~ 540°** | 흡입 (Intake) | **폭발 (Power)** | 배기 (Exhaust) | 압축 (Compression) |
| **540° ~ 720°** | 압축 (Compression) | 배기 (Exhaust) | 흡입 (Intake) | **폭발 (Power)** |

---

## 5. 3D 씬 그래프(Scene Graph) 계층 및 리깅 구조

Three.js 및 Blender 환경에서 메쉬 간 좌표계 변환 오류를 방지하고 단면 절개(Clipping) 제어를 용이하게 하려면 아래 부모–자식(Parent–Child) 계층 트리로 노드를 구성해야 합니다.

### 노드 계층 다이어그램 (Mermaid)

```mermaid
graph TD
    Root["Engine_Root<br/>(실린더 블록 · 크랭크케이스 고정)"]
    Crank["Crankshaft<br/>(rotation.z = θ)"]
    BankL["Bank_Left<br/>(rotation.z = -α/2, position.z = 0)"]
    BankR["Bank_Right<br/>(rotation.z = +α/2, position.z = +Δz)"]
    Aux["Auxiliary_Modules<br/>(타이밍 기어 · 밸런스 축 · 터보 · MGU-K)"]

    Root --> Crank
    Root --> BankL
    Root --> BankR
    Root --> Aux

    Crank --> Webs["Crank_Webs & Counterweights"]
    Crank --> PinF["Crankpin_Front (0°)"]
    Crank --> PinR["Crankpin_Rear (180°)"]

    BankL --> PistonL["Piston_1, Piston_3<br/>(position.y = y_i)"]
    BankL --> RodL["ConRod_1, ConRod_3<br/>(IK / rotation.z = β_i)"]
    BankL --> HeadL["CylinderHead_Left"]

    HeadL --> CamL["Camshaft_In_L / Ex_L<br/>(rotation.z = 0.5θ + ψ_0)"]
    HeadL --> ValveL["Valves_In_L / Ex_L<br/>(position.y = -h_valve)"]
```

### 세부 계층 트리 및 바인딩 명세

* **`Engine_Root`** — 실린더 블록, 크랭크케이스 외피 (월드 좌표 고정 기준점)
  * **`Crankshaft`** — 로컬 $Z$축 회전: `rotation.z = θ`
    * `Crank_Webs_And_Counterweights` — 크랭크 암 및 균형추 메쉬
    * `Crankpin_Front` — 편심 위치 $(r \cos \delta_1,\; r \sin \delta_1,\; z_{\text{front}})$
    * `Crankpin_Rear` — 편심 위치 $(r \cos \delta_3,\; r \sin \delta_3,\; z_{\text{rear}})$
  * **`Bank_Left`** — 로컬 변환: `rotation.z = -α/2`, `position.z = 0`
    * `Piston_1`, `Piston_3` — 로컬 $Y$축 왕복 이동: `position.y = y_i`
    * `ConRod_1`, `ConRod_3` — 빅엔드(Crankpin) $\leftrightarrow$ 스몰엔드(Piston Pin) IK 또는 각도 $\beta_i$ 구속
    * `CylinderHead_Left` — 좌측 실린더 헤드 및 연소실
      * `Camshaft_In_L`, `Camshaft_Ex_L` — 회전: `rotation.z = 0.5 * θ + ψ_0`
      * `Valves_In_L`, `Valves_Ex_L` — 로컬 $Y$축 하강: `position.y = -h_valve`
  * **`Bank_Right`** — 로컬 변환: `rotation.z = +α/2`, `position.z = +Δz`
    * `Piston_2`, `Piston_4` / `ConRod_2`, `ConRod_4` / `CylinderHead_Right` — 좌측 뱅크와 동일 구조 미러링
  * **`Auxiliary_Modules`** — 타이밍 기어($2:1$), 밸런스 샤프트($-\theta$), V-밸리 터보 및 MGU-K

> **⚠️ 구현 시 핵심 주의사항: Bank Offset ($\Delta z$) 미적용 오류 방지**  
> 우측 뱅크(`Bank_Right`)에 축방향 오프셋 $\Delta z$를 부여하지 않으면, 동일 크랭크핀에 체결되는 좌·우 커넥팅 로드 빅엔드가 3D 공간상에서 100% 겹쳐 렌더링(Z-fighting 및 메쉬 관통)됩니다. 반드시 피스톤 보어 중심, 실린더 라이너, 헤드 밸브 위치까지 `Bank_Right` 그룹 단위로 일괄 이동시켜야 합니다.

---

## 6. 시각화 셰이더 및 레이싱 패키징 디테일

### ① 동적 단면 절개(Clipping Plane) 및 투과 재질
실린더 블록과 헤드 커버 메쉬에 로컬 클리핑 평면(Local Clipping Plane)을 바인딩하여 사용자가 슬라이더로 단면 깊이를 조절할 수 있게 구현합니다. 외피 투과 모드에서는 가장자리만 강조되는 반투명 Fresnel 셰이더를 적용해 내부 피스톤 링과 캠 로브의 궤적을 명확히 노출합니다.

### ② 연소실 행정별 Emissive 컬러 매핑
각 실린더 내부 연소실 볼륨 메쉬에 행정 상태에 따른 셰이더 유니폼(Uniform)을 전달하여 4행정 사이클을 직관적으로 시각화합니다.

| 행정 단계 | 크랭크 구간 (상대 위상) | 권장 Emissive 컬러 톤 | 시각 연출 포인트 |
| :--- | :--- | :--- | :--- |
| **흡입 (Intake)** | $0^\circ \sim 180^\circ$ | 청색 계열 (`#3B82F6`) | 흡기 밸브 개방 및 신기 유입 표현 |
| **압축 (Compression)** | $180^\circ \sim 360^\circ$ | 황색 계열 (`#F59E0B`) | 피스톤 상승에 따른 압력·온도 상승 그라데이션 |
| **폭발 (Power)** | $360^\circ \sim 540^\circ$ | 백색 섬광 $\rightarrow$ 주황·적색 (`#EF4444`) | 상사점 부근 스파크 플러그 점화 및 팽창 발광 |
| **배기 (Exhaust)** | $540^\circ \sim 720^\circ$ | 회색 계열 (`#64748B`) | 배기 밸브 개방 및 연소 가스 배출 |

### ③ 포르쉐 919 하이브리드 모듈 확장
90° V4의 V자 중앙 골짜기(Valley) 상단에 좌·우 배기 매니폴드가 합류하는 **싱글 터보차저**를 배치하고, 크랭크축 후방 플라이휠 하우징에 **운동에너지 회수 모터(MGU-K)** 어셈블리를 결합하면 고밀도 레이스카 파워트레인 패키징이 완성됩니다.
