# 명도 대비 점검 (사내) — 피그마 플러그인

피그마 시안의 글자 명도 대비를 WCAG 2.x AA(KWCAG 2.2 동일 기준)로 점검하는 사내용 개발 플러그인입니다.
외부 통신 없이 피그마 데스크톱 앱 안에서만 동작합니다.

## 파일

| 파일 | 내용 |
|---|---|
| `manifest.json` | 플러그인 설정(네트워크 접근 없음) |
| `code.js` | 판정 엔진 `scanFrame` + 수정 색 계산 + 피그마 연결부 |
| `ui.html` | 플러그인 화면 |
| `tools/make-skill-scan.js` | 클로드 스킬용 `scan.js` 생성 스크립트 |

사용자에게 나눠 줄 것은 `manifest.json`, `code.js`, `ui.html` 세 파일입니다.

## 유지보수 규칙

1. **판정 엔진의 원본은 `code.js`입니다.** 판정 규칙은 `code.js`의 `scanFrame`(파일 앞부분, `// ---------- fix-color suggestions` 표시 위)에서만 고칩니다.
2. **클로드 스킬(figma-contrast-check)의 `scripts/scan.js`는 직접 고치지 않습니다.** `code.js`를 고친 뒤 아래 명령으로 다시 만듭니다.
   ```
   node tools/make-skill-scan.js <스킬 폴더>/scripts/scan.js
   ```
3. **판정을 바꾸면 회귀 확인을 합니다.** 기준 프레임과 기대 결과는 스킬의 `references/method.md` 6절(검증 기록)에 있습니다. 결과가 바뀌었으면 그 표와 변경 기록도 같이 고칩니다.
4. 수정 색 계산, 화면, 결과 복사 형식은 플러그인 전용입니다. 스킬은 같은 계산을 `scripts/suggest_color.js`로 따로 합니다.
5. 화면을 바꾸면 헤드리스 브라우저로 확인하고, 실제 피그마 동작(선택·이동·클립보드)은 데스크톱 앱에서 확인합니다.
