# MultiStream — Chrome 확장 프로그램

> **다루는 내용:** 설치·사용 방법과 설계 문서 진입점  
> **갱신 트리거:** 설치/사용 절차가 바뀌거나 하위 설계 문서 구성이 바뀔 때

치지직(Chzzk), SOOP, 트위치(Twitch) 인터넷 방송 스트리머 여러 명을 동시에 한 화면에서 시청할 수 있는 Chrome MV3 확장 프로그램입니다.

> ⚠️ 치지직과 SOOP은 공식 개발자 API 대신 브라우저에 저장된 로그인 세션 쿠키를 사용합니다. 트위치는 트위치의 공식 재생기와 채팅 화면을 띄우고, 팔로잉은 트위치의 공식 로그인으로 불러옵니다.

---

## 설계 문서

설계 문서는 **완성본이 무엇을 하는가**(요구사항)와 **무엇으로 어떻게 만들었는가**(구현)를 폴더로 갈라 놓았습니다.[^1]

| 문서 | 다루는 내용 |
|---|---|
| [개요](document/Overview.md) | 목적 · 범위 · 사용자 · 용어 |
| [요구사항](document/Requirements/README.md) | 요소 분해 트리, 기능별 기대 동작, 외부 인터페이스, 데이터, 제약, 품질 속성 |
| [검증](document/Verification.md) | 무엇을 확인해야 완성으로 치는가 |
| [구현](document/Implementation/README.md) | 기술 선택, 모듈, 빌드·배포, Git |
| [Changelog](document/Changelog.md) | 버전별 바뀐 점 |

| 이럴 때 | 여기부터 |
|---|---|
| 이 프로그램이 무엇을 하는지 알고 싶다 | [개요](document/Overview.md) → [요구사항](document/Requirements/README.md)의 분해 트리 |
| 기능을 더하거나 고친다 | 해당 [기능](document/Requirements/Functions/README.md) 문서의 기대 동작 → [구현](document/Implementation/README.md)의 대응 표 |
| 플랫폼 쪽이 바뀌어 무언가 멈췄다 | [치지직](document/Requirements/External-Interfaces/Chzzk.md) · [SOOP](document/Requirements/External-Interfaces/Soop.md) · [트위치](document/Requirements/External-Interfaces/Twitch.md) → [확인과 진단](document/Implementation/Build-Deploy.md#확인과-진단) |
| 배포한다 | [검증](document/Verification.md) → [빌드·배포](document/Implementation/Build-Deploy.md) · [Git](document/Implementation/Git.md) |

**알려진 위험**

| 위험 | 대응 | 상태 |
|---|---|---|
| 트위치가 확장 프로그램 안의 재생기나 채팅을 막음 | 재생기는 칸에 안내를 띄운다. 채팅은 막힌 화면이 그대로 보인다. 다른 플랫폼은 그대로 쓴다 | 열림 |
| 트위치가 문서에 없는 재생기 신호를 바꿈 | 재생은 되지만 딜레이 표시 · 자동 동기화 · 이어서 재생이 멈춘다. [트위치](document/Requirements/External-Interfaces/Twitch.md#22-재생기가-알려-주는-것과-시킬-수-있는-것)의 표와 대조한다 | 열림 |
| 트위치가 미리보기 그림 주소를 바꾸거나 쓰지 못하게 함 | 로그인하지 않은 사용자의 트위치 방송 중 표시만 틀리거나 사라진다. 문제 삼으면 그 표시만 뺀다 | 열림 |
| 트위치가 앱 등록을 거둠 | 로그인 · 팔로잉 · 프로필 사진이 멈춘다. 방송과 채팅은 로그인 없이 그대로 쓴다 | 열림 |
| 배포본에 앱 등록 번호를 빠뜨림 | 팝업이 트위치 로그인을 쓸 수 없다고 알린다. 배포 전 기본 확인에서 로그인해 본다 | 열림 |
| 트위치 광고 중에 자동 동기화가 잘못 움직임 | 광고가 나오는 방송에서 신호를 확인한 뒤 배포한다 | 열림 |
| 새 권한 때문에 업데이트 뒤 확장이 꺼진 채 남음 | 트위치 기능을 모두 갖춘 뒤 한 번만 묻는다 | 열림 |

[^1]: 국제 표준 ISO/IEC/IEEE 29148(요구사항 명세)을 따른다. 요구사항 영역에는 언어·도구 이름을 쓰지 않아, 다른 언어로 다시 만들어도 그대로 맞는다. 2026-10-07 이전에는 ISO/IEC/IEEE 42010의 관점(Viewpoint) 다섯 개로 나눴으나, 이 규모에서는 관점 구조가 "무엇을"과 "어떻게"를 섞어 놓아 같은 내용이 여러 곳에 흩어지고 서로 어긋났다. 규모가 커지면 관점 구조를 구현 영역 안에 다시 들일 수 있다.

---

## 설치 방법

[크롬 웹 스토어 — MultiStream](https://chromewebstore.google.com/detail/multistream/aapiemaagmikgejakejdlicklbdjhnal)에서 **Chrome에 추가**를 누르면 됩니다. 업데이트는 자동으로 받습니다.

**개발 중인 소스로 설치하려면** (웹 스토어 버전과는 다른 확장으로 취급되어 저장한 데이터가 이어지지 않습니다)

1. 이 레포지토리를 다운로드(ZIP) 또는 클론합니다.
2. Chrome 주소창에 `chrome://extensions` 입력
3. 우측 상단 **개발자 모드** 토글 활성화
4. **압축해제된 확장 프로그램 로드** 클릭 → `source/` 폴더 선택
5. 확장 아이콘이 toolbar에 나타나면 완료

> 플랫폼 로고 파일은 이 레포지토리에 없습니다. 팝업의 플랫폼 아이콘 자리가 비어 보이고, 함께 두는 앱 등록 번호도 없어 트위치 로그인을 쓸 수 없습니다. 나머지 기능은 그대로입니다 — [공식 파일](document/Implementation/Build-Deploy.md#공식-파일)

> 팔로잉 목록 연동과 로그인 상태 시청은 **해당 플랫폼에 로그인된 상태**에서만 동작합니다.

---

## 사용 방법

1. 확장 아이콘을 눌러 팝업을 열고, 볼 스트리머를 고릅니다 — [볼 채널 정하기](document/Requirements/Functions/Channel-Selection.md)
2. `멀티뷰 대시보드 열기`로 대시보드를 엽니다
3. 칸을 나누고 크기와 자리를 조절해 시청합니다 — [여러 방송 동시 시청](document/Requirements/Functions/Multiview/README.md)

할 수 있는 일 전체는 [기능](document/Requirements/Functions/README.md)에 정리되어 있습니다.

---

## 업데이트 예정 기능

- [x] 트위치(Twitch) 플랫폼 채널 멀티뷰 지원 추가
- [x] 시청 목록에 SOOP 채널이 4개 이상이면 SOOP은 동시에 4개까지만 재생된다고 안내

**개발 제외 항목**

- 통나무 파워 자동 수령 — 채팅창에 수령 버튼이 나타나면 자동으로 클릭 (네이버에서 작업장(매크로)으로 판단할 수 있는 위험이 있어 보류)
- 치지직 "광고 차단 프로그램을 사용 중이신가요?" 창 자동으로 닫기 — 광고 차단 프로그램 때문에 뜨는 창이므로, 사용 중인 광고 차단 프로그램의 설정에서 해결하도록 안내한다

---

## 주의 및 면책

1. 본 확장프로그램은 Naver, Soop 및 Twitch의 정보수집 방해 또는 삭제 요청 시 삭제될 수 있습니다.
2. 본 프로그램 개발 목적은 단순히 '여러 동시화면 보기 위함'이며 그 외의 목적은 없습니다.
3. 본 프로그램은 웹개발을 모르는 타언어 개발자가 Claude Code를 이용하여 개발하였습니다. 처음으로 AI만을 이용하여 개발을 시도해 본 프로젝트입니다.
