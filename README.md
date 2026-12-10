# 하모니카 공방

계이름·음이름·숫자보를 하모니카 탭 악보로 바꿔 주는 정적 웹사이트입니다. 서버가 필요 없고, GitHub Pages에 파일을 그대로 올리면 동작합니다.

## 파일 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 악보 만들기 도구 (메인) |
| `guide.html` | 하모니카 입문 가이드 |
| `about.html` | 사이트 소개·문의 |
| `privacy.html` | 개인정보처리방침 (애드센스 고지 포함) |
| `partners.js` | 쿠팡 파트너스 상품 링크 설정 — 승인 후 링크만 붙여 넣기 |
| `stats.js` | 접속자 지표(현재 접속·오늘·전체) — Firebase 설정값 붙여 넣기 |
| `database.rules.json` | Firebase 데이터베이스 보안 규칙 |
| `vendor/abcjs-basic-min.js` | 오선지를 그리는 abcjs 라이브러리(MIT 라이선스, `vendor/abcjs-LICENSE.md`) |
| `ads.js` | 애드센스 설정 — 게시자 ID와 광고 단위 ID를 여기서 관리 |
| `site.css` | 가이드·소개·방침 페이지 공용 스타일 |
| `ads.txt` | 애드센스 판매자 인증 파일 |
| `robots.txt` | 검색엔진 수집 허용 |

## 1. GitHub Pages에 올리기

1. GitHub에서 새 저장소를 만듭니다 (공개 저장소).
2. 이 폴더의 파일을 모두 저장소 맨 위(루트)에 업로드합니다.
3. 저장소 **Settings → Pages**에서 Source를 `Deploy from a branch`, Branch를 `main` / `/(root)`로 저장합니다.
4. 몇 분 뒤 `https://아이디.github.io/저장소이름/` 에서 열립니다.

## 2. 내 도메인 연결 (애드센스 승인에 필요)

1. 도메인 등록업체(가비아, 후이즈, Cloudflare 등)에서 도메인을 삽니다.
2. 저장소 **Settings → Pages → Custom domain**에 도메인을 입력하고 저장합니다.
3. 등록업체의 DNS 설정에 GitHub 안내대로 레코드를 추가합니다.
   - `www.도메인` → CNAME → `아이디.github.io`
   - 맨 도메인(apex) → A 레코드 4개: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
4. 연결되면 같은 화면에서 **Enforce HTTPS**를 켭니다.

## 3. 애드센스 신청과 광고 켜기

1. **공개 연락처:** `about.html`, `privacy.html`에 적힌 이메일을 바꾸려면 두 파일에서 주소를 찾아 바꿉니다.
2. 애드센스에 내 도메인으로 사이트를 추가하면 `ca-pub-` 로 시작하는 게시자 ID를 받습니다.
3. **모든 파일에서 `0000000000000000`(0이 16개)을 내 게시자 ID 숫자로 바꿉니다.** 바꿀 곳:
   - `ads.js`의 `CLIENT`
   - 각 HTML의 `<meta name="google-adsense-account">`
   - `ads.txt`
4. 커밋하고 애드센스에서 사이트 확인 → 심사 요청을 누릅니다. 심사 중에도 사이트는 정상 동작합니다.
5. 승인 후 애드센스에서 **디스플레이 광고 단위**를 만들고, 받은 광고 단위 ID를 `ads.js`의 `SLOTS`에 넣습니다.
   - `tool-below`: 악보 만들기 아래
   - `songs-below`: 곡 찾기 아래
   - `article`: 가이드·소개 글 중간
   - 비워 둔 자리는 자동으로 숨겨집니다. 대신 애드센스의 **자동 광고**만 켜도 됩니다.
6. 유럽(EEA)·영국 방문자에게 광고를 보이려면 애드센스 **개인정보 보호 및 메시지**에서 동의 메시지를 켜야 합니다.

## 곡 추가하기

`index.html`의 `SONGS` 배열에 항목을 추가합니다. 저작권이 끝난 곡만 넣으세요.

```js
{t:'곡 제목', e:'영문 제목', g:'분류 · 작곡가', m:`C4 D4 E4:2 | ...`}
```

곡 링크는 `index.html#song-번호` (0부터 시작) 형식으로 걸 수 있습니다.

## 접속자 지표 켜기 (Firebase, 무료)

1. https://console.firebase.google.com 에서 **프로젝트 추가** (이름 예: harmonica-gongbang, Google 애널리틱스는 꺼도 됨)
2. 왼쪽 **빌드 → Realtime Database → 데이터베이스 만들기** — 위치는 **싱가포르(asia-southeast1)**, **잠금 모드**로 시작
3. 데이터베이스의 **규칙** 탭에 `database.rules.json` 내용을 그대로 붙여 넣고 **게시**
4. **프로젝트 설정(톱니바퀴) → 일반 → 내 앱 → 웹(</>)** 으로 앱 등록 → 나오는 `firebaseConfig`의 값을 `stats.js`의 `CONFIG`에 붙여 넣기
5. 커밋하면 모든 페이지 아래쪽에 `현재 접속 · 오늘 · 전체`가 표시됩니다.

무료(Spark) 요금제는 동시 접속 100명까지 셀 수 있고, 넘으면 그 이상은 연결이 거절됩니다(사이트 자체는 정상 동작).


## 음악·악보로 새 악보 만들기 (로그인 사용자 전용) — 현재 꺼 둠
`index.html`의 `CONV_ON`을 `true`로 바꾸면 다시 보입니다. 다시 켤 때는 개인정보처리방침에 음원(기기 내 처리)·악보 사진(Gemini 전송) 안내를 다시 넣으세요.

- **음원 → 악보** (`audio2tab.js`): Spotify Basic Pitch(Apache-2.0) 모델을 `vendor/basic-pitch/`, TensorFlow.js 3.21을 `vendor/tf.min.js`로 함께 배포합니다. 브라우저 안에서만 처리하며 처음 쓸 때만 약 2MB를 내려받습니다.
- **악보 사진·PDF → 악보** (`sheet2tab.js`): Firebase AI Logic + Gemini Developer API(무료 등급). 설정 값은 `fb.js`의 `AI_SDK`, `AI_MODEL`, `APPCHECK_SITE_KEY`, `AI_DAILY_LIMIT`.
  1. Firebase 콘솔 → AI 서비스 → AI Logic → 시작하기 → Gemini Developer API 선택
  2. Google Cloud Fraud Defense(reCAPTCHA Enterprise) 점수 기반 Web 키를 App Check에 등록하고, 사이트 키를 `fb.js`의 `APPCHECK_SITE_KEY`에 넣기
  3. `database.rules.json`(aiUse 규칙 포함)을 Realtime Database 규칙에 게시
