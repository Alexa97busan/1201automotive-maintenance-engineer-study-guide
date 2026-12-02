# 학습 기록 스키마 (통합 앱)

`js/state.js` 가 이 문서의 단일 구현체다. 스키마를 바꿀 때는
**이 문서 → `SCHEMA_VERSION` 상향 → `normalizeCbt()` / 마이그레이션 보강** 순서로 고친다.

## 저장 위치

| 키 | 내용 | 비고 |
|---|---|---|
| `study-unified-v1` | 통합 기록 `{ version, notes, cbt }` | 현재 쓰는 키 |
| `anq-state-v1` | 옛 정리노트 기록 | 읽기 전용. 지우지 않는다 |
| `auto_mech_cbt_v1` | 옛 CBT 기록 `{ version, progress }` | 읽기 전용. 지우지 않는다 |
| `study-unified-exam-draft` | 모의고사 진행 중 임시 답안 | 제출하면 지운다 |

옛 키는 **첫 실행 때 한 번 읽어 옮기고 그대로 둔다.** 통합 키가 이미 있으면 옛 키는 다시 보지 않는다.

## 통합 구조

```jsonc
{
  "version": 1,
  "notes": {
    "results": { "<qid>": { "r": "ok" | "no", "c": 2 } },   // 정리노트: 정답 여부, 고른 번호(1..4)
    "srs":     { "<qid>": { "lv": 0..4, "due": 20000 } },   // 복습 간격 단계, 다음 복습일(epoch day)
    "legacyPending": false                                   // 옛 qid 재매핑이 끝났는지
  },
  "cbt": {                                                   // 아래 CBT 스키마 (v2)
    "version": 2, "attempts": {}, "wrongIds": {}, "bookmarks": {}, "examHistory": {}
  }
}
```

### 정리노트 qid

- 형식: `<카드 id>.<하위 문항 번호>`, 예 `part1-001.1`
- 옛 qid 는 `notes.json` 의 `qid_source` 로 찾는다. 숫자(`0`..`88`)와 `P1-01` 형식이다.
- `legacyPending` 이 `true` 면 정리노트 데이터를 처음 불러올 때 옛 qid 를 새 qid 로 옮긴다.

## CBT 스키마 (v2)

```jsonc
{
  "version": 2,
  "attempts": {
    "<questionId>": {                 // 예 exam1-q01
      "selected": 3, "correct": true, "ts": 1764720000000,
      "srs": { "due": 0, "interval": 0, "ease": 2.5, "streak": 0, "lapses": 0 }
    }
  },
  "wrongIds": { "<questionId>": true },    // 오답노트 (맞히면 삭제)
  "bookmarks": { "<questionId>": true },
  "examHistory": {
    "<examNo>": { "score": 85, "correctCount": 51, "answers": { "<questionId>": 1 }, "ts": 0 }
  }
}
```

## 마이그레이션 규칙

| 입력 | 처리 |
|---|---|
| 옛 CBT 저장본 (`progress` 감싸기 유무 둘 다) | `progress || 그대로` 를 `normalizeCbt()` 에 넣는다 |
| `attempts[qid]` 가 객체가 아님 | 그 항목만 버린다 |
| `wrongIds` / `bookmarks` 값이 falsy | 삭제 (v1 에서 `false` 가 남아 있을 수 있음) |
| `examHistory[no]` 가 객체가 아님 | 그 회차만 버린다 |
| `srs` 하위 필드 누락 | 기본값 보충 |

## 백업

- 파일 형식: `{ app: "auto-mech-unified", version, exportedAt, state: { notes, cbt } }`
- 가져오기는 `state` 가 없으면 파일 자체를 상태로 본다 (옛 백업 호환을 위해 `notes`/`cbt` 키만 확인).
- 복원 시 `normalizeCbt()` 를 거친다. 새 필드를 추가하면 이 함수에만 넣으면 백업·복원에 자동 포함된다.
