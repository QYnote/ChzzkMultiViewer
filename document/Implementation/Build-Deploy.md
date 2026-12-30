[설계서](../../README.md) › [구현](README.md) › 빌드·배포

# 빌드·배포

> **다루는 내용:** 빌드 환경, 배포 ZIP 만들기, 배포 경로와 설치 방식, 권한 선언, 확인과 진단
> **갱신 트리거:** 빌드·배포 절차나 환경, 권한 선언, 확인 방법이 바뀔 때

## 본문

### 빌드 환경

번들러·트랜스파일러 없이 순수 JS/HTML/CSS로 작성되어 있어 별도 빌드 과정이 없다. `source/` 폴더를 그대로 크롬에 "압축해제된 확장 프로그램"으로 로드해서 실행한다.

- 파일끼리는 브라우저 표준 모듈로 이어져 있어, `popup.html` · `dashboard.html`을 파일로 직접 열면(`file://`) 브라우저가 모듈을 막아 동작하지 않는다. 반드시 확장으로 불러와 확인한다.

### 배포 경로

| 경로 | 무엇이 나가나 |
|---|---|
| [크롬 웹 스토어](https://chromewebstore.google.com/detail/multistream/aapiemaagmikgejakejdlicklbdjhnal) | 배포 ZIP을 올린다. 사용자는 여기서 설치하고 자동으로 업데이트받는다 |
| GitHub 저장소 (`master` 갈래) | 소스 전체. 배포할 때마다 갱신된다 — [Git](Git.md) |
| `release/` 폴더 | 버전별 배포 ZIP 보관 |

- 버전 번호 기준은 [Git의 버전 규칙](Git.md#버전-규칙), 배포 실행 순서는 [Git의 배포](Git.md#배포)에 있다.

### 배포 ZIP 생성

- 위치: 저장소 폴더(`source/`) 바로 옆의 `release/` 폴더. 저장소 밖이라 Git으로 관리하지 않는다
- 파일명 규칙: `{manifest.json의 name}_v{manifest.json의 version}.zip` — 예: `MultiStream_v3.1.2.zip`
- 압축 대상: `source/` 폴더 안의 **실행에 필요한 것만** (폴더 자체가 아니라 내부 파일들)
  - 넣는 것: `manifest.json` · `popup.html` · `dashboard.html` · `background.js` · `content.js` · `content-soop-main.js` · `dashboard/` · `platforms/` · `popup/` · `resources/` · `shared/`
  - 빼는 것: `document/` · `README.md` · `.git` 등 실행과 무관한 것
- 버전 번호는 배포 시점에 `manifest.json`의 `version` 값을 먼저 올린 뒤, 그 값을 파일명에 반영한다
- 만드는 방법: `master`의 커밋된 내용에서 `git archive --format=zip`으로 넣는 것만 골라 만든다. 작업 중인 파일이 섞이지 않고, 경로 구분자가 표준대로 `/`가 된다[^zip]
  - [공식 파일](#공식-파일)은 커밋된 내용에 없으므로 `git archive`의 `--add-file`로 `resources/official/`에 **따로 더한다**
- 만든 뒤 확인: ZIP 안 `manifest.json`의 버전이 파일명과 같은지, 빼는 것이 들어가지 않았는지, 경로에 `\`가 없는지, `resources/official/`의 공식 파일이 모두 들어 있는지

### 공식 파일

플랫폼이 만든 로고처럼 **우리가 만들지 않은 파일**은 `resources/official/`에만 두고 Git에 올리지 않는다. 폴더째 `.gitignore`에 적어 두었으므로, 이런 파일을 새로 더할 때도 여기에 넣는다.[^official]

| 파일 | 내용 | 구하는 곳 |
|---|---|---|
| `chzzk_icon_16.jpg` | 치지직 아이콘 | 개발자가 보관한 것 |
| `soop_icon_16.jpg` | SOOP 아이콘 | 개발자가 보관한 것 |
| `twitch_icon.svg` | 트위치 아이콘 | [트위치 브랜드 페이지](https://brand.twitch.com)의 묶음에서 보라색 Glitch SVG(`glitch_flat_purple.svg`)를 고치지 않고 이름만 바꾼 것 |
| `github_logo.svg` · `x_logo.svg` | 설정 화면 링크 버튼의 로고 | 개발자가 보관한 것 |
| `twitch_client.json` | 트위치 앱 등록 번호. `{"clientId": "등록 번호"}` 모양이다 | [트위치 앱 등록](#트위치-앱-등록) |

- 앱 등록 번호는 비밀 값이 아니지만 저장소에 올리지 않기로 해서 이 폴더에 함께 둔다. 폴더 하나만 복사하면 되므로 빠뜨릴 일이 준다.
- 새로 받은 소스와 새 작업 폴더에는 이 폴더가 없다. 다른 폴더에서 `resources/official/`을 통째로 복사해 넣는다. 없어도 동작한다. 팝업의 플랫폼 아이콘 자리는 비어 보이고, 링크 버튼에는 로고 대신 이름이 글자로 보인다. 앱 등록 번호가 없으면 팝업이 트위치 로그인을 쓸 수 없다고 알린다.
- 작업 폴더를 지우면 그 안의 공식 파일도 함께 지워진다. 저장소 폴더에 늘 한 벌을 둔다.

### 트위치 앱 등록

개발자가 [트위치 개발자 콘솔](https://dev.twitch.tv/console/apps)에서 한 번 한다. 조건은 [제약](../Requirements/Constraints.md#4-트위치-앱-등록), 절차의 근거는 [앱 등록 문서 (영어)](https://dev.twitch.tv/docs/authentication/register-app/).

| 항목 | 넣을 값 |
|---|---|
| 계정 | 이메일 확인과 2단계 인증이 켜져 있어야 한다 |
| 이름 | 트위치 전체에서 겹치지 않는 이름. 사용자의 허용 화면에 보인다 |
| OAuth 리디렉션 URL | `http://localhost:3000`. 우리가 쓰는 로그인 방식은 이 주소를 쓰지 않지만 칸을 채워야 한다 |
| 클라이언트 유형 | **공개(Public)**. 기밀(Confidential)로 만들면 비밀 키가 있어야 한다 |

- 만든 뒤 나오는 클라이언트 ID를 `resources/official/twitch_client.json`에 넣는다. **비밀 키는 만들지 않는다.**

[^official]: 저작권과 상표권이 플랫폼에 있는 파일을 공개 저장소에서 나눠 주지 않기 위해서다. 탈락한 대안 — 파일마다 무시 목록에 적기: 새 파일을 더할 때 적는 것을 잊으면 그대로 올라간다.
[^zip]: v3.1.2까지는 Windows PowerShell의 압축 명령으로 만들어 경로가 `dashboard\main.js`처럼 `\`로 들어갔다. 웹 스토어에서는 문제없이 동작했지만 ZIP 표준은 `/`이므로, 압축을 푸는 쪽에 따라 하위 폴더가 사라질 수 있다. v3.2.0부터 바꿨다.

### 개발 중 설치

크롬의 **압축 해제된 확장 프로그램 불러오기**로 `source/` 폴더를 불러온다. 절차는 최상위 [README](../../README.md#설치-방법) 참고.

- 아직 `develop`에 병합하지 않은 작업을 확인할 때는 `source/`가 아니라 [그 작업의 폴더](Git.md#브랜치-구조)를 불러온다.
- 고른 폴더를 **그 자리에서 그대로** 읽는다. 폴더를 옮기거나 지우면 동작하지 않는다.
- 확장의 고유 식별값이 **불러온 폴더 경로로 정해진다** (`manifest.json`에 `key`가 없으므로). 같은 소스라도 다른 폴더에서 불러오면 다른 확장으로 취급되어, 저장해 둔 데이터가 이어지지 않는다. 웹 스토어로 설치한 것과도 다른 확장이다.

### 권한 선언

`manifest.json`에 선언한다. 요구사항의 권한 목록과 사유는 [제약](../Requirements/Constraints.md#2-설치-때-받는-권한).

| 선언 | 해당 요구 |
|---|---|
| `permissions`: `storage` | 브라우저 저장소 |
| `permissions`: `tabs` | 탭 조회 (주소로 대시보드 탭 찾기) |
| `permissions`: `declarativeNetRequest` | 네트워크 규칙 |
| `permissions`: `cookies` | 쿠키 읽기 |
| `permissions`: `scripting` | 스크립트 등록 (SOOP MAIN 월드) |
| `permissions`: `alarms` | 정해진 때에 깨우기 (트위치 로그인 확인). 브라우저가 사용자에게 경고를 띄우지 않는 권한이다 |
| `host_permissions`: 치지직·네이버·SOOP·트위치(재생기 · 채팅) 주소 | 사이트 접근 |

- 권한을 더하거나 넓히면 배포 보고에 **바뀐 항목과 웹 스토어 심사용 사유**를 함께 드러낸다.

### 확인과 진단

[검증](../Verification.md)을 실제로 돌릴 때 쓰는 방법이다.

| 하고 싶은 것 | 방법 |
|---|---|
| 고친 코드 반영 | `chrome://extensions`에서 확장 새로고침. 방송 화면 안 스크립트나 대시보드를 고쳤다면 **대시보드 탭을 닫고 다시 열어야** 한다. 이미 떠 있는 방송 화면에는 옛 코드가 그대로 돈다 |
| 서비스 워커 반영이 안 됨 | `chrome://extensions`에서 서비스 워커를 재시작하거나 확장을 다시 로드한다 |
| 네트워크 규칙이 걸렸는지 | 대시보드 탭 개발자 도구 콘솔에서 `chrome.declarativeNetRequest.getDynamicRules()`로 등록된 규칙을 보고, `testMatchOutcome`으로 대시보드에서 연 요청에 어느 규칙이 걸리는지 본다 |
| 방송 화면이 막힘 | 대시보드 콘솔의 빨간 줄로 어느 헤더에 막혔는지 본다. 응답 헤더는 명령줄로 직접 받아 확인한다 |
| 트위치 재생기 신호 보기 | 대시보드 탭 콘솔에서 창 메시지(`message`)를 듣고 출처가 `https://player.twitch.tv`인 것만 본다. 신호가 하나도 없으면 끼워 넣기 허용 규칙이, 신호는 오는데 준비 신호가 없으면 채널 ID가 의심된다 |
| 방송 화면 안 동작 추적 | 방송 화면 안 스크립트가 찍는 콘솔 기록도 대시보드 탭 콘솔에 함께 나온다. 필터로 골라 본다 |

- 네트워크 규칙은 설치·업데이트 처리에서 걸리므로, 규칙을 고쳤다면 확장 새로고침으로 그 처리가 다시 돌아야 한다.
- 대시보드는 확장 페이지라 콘솔에서 확장 기능을 그대로 부를 수 있다. 서비스 워커 창을 따로 열지 않아도 된다.
