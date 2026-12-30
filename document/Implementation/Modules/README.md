[설계서](../../../README.md) › [구현](../README.md) › 모듈

# 모듈

> **다루는 내용:** 모듈 구성 · 왜 이렇게 나뉘는가 · 의존 방향 · 통신 규칙, 모듈 문서 목록
> **갱신 트리거:** 모듈이 추가·제거되거나 모듈 사이 의존·통신 방식이 바뀔 때

## 본문

### 모듈 구성

| 모듈 | 실행 환경 | 맡은 일 |
|---|---|---|
| [Background](Background.md) | 서비스 워커 | 로그인 쿠키 싣기 · 끼워 넣기 제한 해제 규칙, 팔로잉·생방송 조회 대리, SOOP · 트위치 전용 스크립트 등록 |
| [Popup](Popup.md) | 확장 팝업 페이지 | 시청 목록·즐겨찾기·저장된 목록·설정 관리, 대시보드 열기 |
| [Dashboard](Dashboard.md) | 확장 페이지 탭 | 방송 칸 조립, 배치, 채팅창, 자동 동기화 |
| [ContentScript](ContentScript.md) | 방송 페이지 안 (콘텐츠 스크립트) | 딜레이 측정, 넓은 화면 전환, 채팅 접기, 광고 건너뛰기, SOOP 채팅 열기, SOOP · 트위치 따라잡기, 트위치 팔로잉 화면 읽기 |
| [Platforms](Platforms.md) | Background · Dashboard에 각각 로드되는 공유 코드 | 치지직·SOOP·트위치 차이를 같은 모양으로 감쌈 |

| 흐름 문서 | 다루는 내용 |
|---|---|
| [생명주기](Lifecycle.md) | 설치·브라우저 시작 때 하는 일, 실행 환경이 언제 생기고 사라지는지 |
| [조작 흐름](Interactions.md) | 사용자 조작 때 모듈들이 주고받는 순서 |

### 1. 왜 이렇게 나뉘는가

Background · Popup · Dashboard · ContentScript의 경계는 **우리가 나눈 것이 아니라 크롬 확장 프로그램(Manifest V3)이 강제하는 실행 환경 경계**다. 각 환경의 성질은 [제약](../../Requirements/Constraints.md#3-브라우저가-나눠-놓은-실행-환경)에 있다. 여기서는 그 성질 때문에 정한 것만 적는다.

- 팝업은 값을 들고 있지 못하고 서비스 워커도 언제든 꺼질 수 있으므로, Popup과 Dashboard가 함께 쓰는 상태는 **브라우저 저장소(`chrome.storage.local`)**를 매개로 삼는다 — 무엇을 저장하는지는 [데이터](../../Requirements/Data.md)
- 네트워크 규칙처럼 **늘 걸려 있어야 하는 것**은 설치·업데이트와 브라우저 시작 때 깨어나는 서비스 워커(Background)가 건다.
- Dashboard는 확장 페이지라 확장 기능을 쓸 수 있지만, 외부 조회는 직접 하지 않고 Background에 맡긴다.
- 이 중 **Platforms만 우리가 만든 분할**이다. Background와 Dashboard 양쪽이 필요로 해서 공유 코드로 뺐다.
- 실행 환경 넷은 위아래로 쌓인 계층이라기보다 **나란히 놓인 경계**에 가깝다. 위아래 의존이 있는 것은 Platforms뿐이다.
- 화면과 로직을 가르는 방식(MVC·MVP 등)은 이 경계와 별개의 축이라, 각 실행 환경 **안에서** 따로 정할 문제다. MVC 같은 틀은 두지 않았고, 파일을 맡은 일별로 나누되 [파일 규칙](#4-실행-환경-안의-파일-규칙)을 지킨다.

### 2. 의존 방향

```mermaid
graph LR
  Popup -->|요청| Background
  Popup -->|읽기·쓰기| Storage[(브라우저 저장소)]
  Popup -->|치지직 · 트위치 로그인 쿠키 확인| BrowserNet[(브라우저 쿠키 · 네트워크)]
  Popup -.->|탭 열기 · 변경 반영 요청| Dashboard

  Dashboard --> Platforms
  Dashboard -->|요청| Background
  Dashboard -->|읽기·쓰기 + 설정 변경 감지| Storage
  ContentScript -->|소식| Dashboard
  ContentScript -->|트위치 팔로잉| Popup

  Background --> Platforms
  Background -->|쿠키 조회 · 네트워크 규칙| BrowserNet
  Background -.->|스크립트 등록| SoopMain[SOOP · 트위치 전용 스크립트]
```

- Platforms는 역방향 의존이 없다. Popup은 어댑터를 쓰지 않고, 입력한 글에서 트위치 채널 ID를 꺼내는 계산과 트위치 팔로잉 화면의 주소만 가져다 쓴다.
- ContentScript는 Dashboard에 소식을 보낸다. Dashboard가 ContentScript에 보내는 지시는 **채팅 열기(SOOP)와 따라잡기(SOOP · 트위치)**뿐이고, 칸을 다시 읽을 때는 방송 화면의 주소를 다시 넣을 뿐이다.
- Popup은 치지직과 트위치의 로그인 여부를 판단하려고 쿠키를 **직접** 본다. 있는지만 보는 것이라 Background를 거치지 않는다.

### 3. 통신 규칙

| 구간 | 방식 | 용도 |
|---|---|---|
| Popup → Background | 확장 메시지 요청·응답 | 팔로잉 목록(치지직 · SOOP) · 생방송 상태 · SOOP 로그인 여부 조회 |
| 트위치 팔로잉 화면 → Popup | 창 사이 메시지 | 읽은 채널 |
| Popup ↔ 브라우저 저장소 | 읽기·쓰기 | 시청 목록 · 즐겨찾기 · 저장된 목록 · 설정 |
| Popup → Dashboard 탭 | 탭에 보내는 확장 메시지 | 대시보드 열기를 눌렀을 때 지금 시청 목록 전달 |
| Popup → 브라우저 쿠키 | 읽기 | 치지직 · 트위치 로그인 여부 판단 |
| Dashboard → Background | 확장 메시지 요청·응답 | 생방송 상태 · 프로필 사진 조회 |
| Dashboard ↔ 브라우저 저장소 | 읽기·쓰기 + 변경 감지 | 시청 목록·배치·채팅창 숨김 여부 읽기, 칸을 닫을 때 시청 목록·배치 쓰기, 채팅창을 숨기거나 다시 볼 때 숨김 여부 쓰기, 설정 변경 감지 |
| 방송 화면 → Dashboard | 창 사이 메시지 | 방송 페이지 열림 · 딜레이 · 넓은 화면 전환 결과 · 광고 상태 · 정지 상태(SOOP) · 살아 있음(트위치) |
| Dashboard → SOOP · 트위치 방송 화면 | 창 사이 메시지 | 채팅창 자리에 채팅 열기(SOOP), 따라잡기 |
| Background ↔ 브라우저 | 쿠키 조회 · 선언적 네트워크 규칙 | 로그인 쿠키 싣기, 끼워 넣기 제한 걷어 내기 |
| Background → 브라우저 | 스크립트 등록 | SOOP · 트위치 전용 스크립트를 페이지와 같은 실행 영역에 등록 |

### 4. 실행 환경 안의 파일 규칙

한 실행 환경 안에서 여러 파일이 서로를 쓰는 규칙이다. Popup · Dashboard · Background · Platforms에 적용하고, 파일 하나뿐인 ContentScript는 해당하지 않는다. 각 모듈 안의 실제 구성은 [Popup](Popup.md#내부-구성) · [Dashboard](Dashboard.md#4-내부-구성)에 있다.

| 규칙 | 내용 | 까닭 |
|---|---|---|
| 시작 파일 하나 | 페이지(또는 서비스 워커)가 직접 읽는 파일은 하나다. 나머지는 거기서부터 가져다 쓴다 | 페이지에 적힌 파일 순서에 기대지 않는다 |
| 쓰는 것을 밝힌다 | 다른 파일의 것은 파일 맨 위에서 가져온다고 적고 쓴다 | 파일 하나만 열어도 무엇에 기대는지 보인다 |
| 고리 금지 | 파일끼리 서로를 부르는 고리를 만들지 않는다. 아래쪽 파일이 위쪽 기능을 불러야 하면, **위쪽이 함수를 넘겨준다** | 고리가 있으면 한쪽만 떼어 이해하거나 고칠 수 없다 |
| 값의 주인 | 여러 파일이 쓰는 값은 **맡는 파일 하나만 바꾼다.** 다른 파일은 그 파일의 함수를 부른다 | 값이 엉뚱해졌을 때 바꾼 곳을 한 곳에서 찾는다 |
| 화면 요소 | 한 파일만 쓰는 요소는 그 파일이 직접 찾는다. 여러 파일이 쓰는 요소만 한곳에 모으고, 바꿀 수 없는 값으로 내놓는다 | 요소를 쓰는 곳과 찾는 곳이 멀어지지 않게 한다 |
| 저장소와 화면 | 저장소를 읽고 쓰는 파일은 화면을 만지지 않는다. 다 쓴 뒤 화면을 다시 그리는 일은 부른 쪽이 한다 | 화면을 바꾸려고 저장소 파일을 고칠 일이 없게 한다 |

### 참고: 구현 파일 위치

아래는 모듈이 현재 어느 파일에 있는지 보여주는 색인이다. 책임과 입출력은 위 본문과 모듈 문서를 기준으로 하고, **이 트리는 파일이 바뀌어도 갱신 의무가 없는 참고용**이다.

```
source/
├── manifest.json          권한 선언, content_scripts 등록
├── background.js          [Background] 쿠키 주입 규칙, 끼워 넣기 제한 해제 규칙, 팔로잉·생방송 API fetch 대리
├── content.js             [ContentScript · 격리 월드] 음소거로 시작(SOOP은 소리 버튼), 열림 알림, 딜레이 측정, 와이드 모드, 채팅 접기, 광고 건너뛰기, SOOP 채팅 열기 · 따라잡기
├── content-soop-main.js   [ContentScript · MAIN 월드] SOOP 로컬 앱 연결 요청 차단
├── content-twitch-main.js [ContentScript · MAIN 월드] 트위치 딜레이 읽기, 따라잡기
├── shared/                [Popup·Dashboard 공용]
│   ├── channel.js         채널 구별 (플랫폼과 ID로 열쇠 만들기)
│   ├── site-access.js     사이트 접근 권한 주소 모으기·확인
│   ├── i18n.js            표시 언어 정하기, 문구 꺼내기, 그려진 글자 다시 옮기기
│   └── messages/          ko.js · en.js · ja.js — 언어별 번역 표 (열쇠가 셋 다 같아야 한다)
├── platforms/             [Platforms]
│   ├── chzzk.js           치지직 어댑터 (생방송 상태, 프로필, 팔로잉, 방송·채팅 주소)
│   ├── soop.js            SOOP 어댑터 (생방송 상태, 프로필, 팔로잉, 방송 주소, 채팅 자리를 잡아 둘 주소)
│   ├── twitch.js          트위치 어댑터 (생방송 상태, 프로필, 방송·채팅 주소), 팔로잉 화면 주소, 입력한 글에서 채널 ID 꺼내기
│   └── index.js           어댑터 진입점 (getPlatform만 내놓는다)
├── popup.html             [Popup] 팝업 UI (시청목록 / 기타설정 2탭)
├── popup/                 (괄호 안은 Popup 문서의 부분 이름)
│   ├── main.js            (시작) 탭 전환, 대시보드 열기, 전체 다시 그리기
│   ├── storage.js         (저장소) 시청 목록·즐겨찾기·설정 읽기/쓰기
│   ├── favorite-model.js  (즐겨찾기 트리 계산) 채널 모으기, 폴더 찾기·빼기
│   ├── ui.js              (공통 화면 도구) 짧은 알림, 작은 버튼 모양
│   ├── site-access.js     (사이트 접근 권한) 허용 요청, 안내 줄 (확인은 shared/)
│   ├── watchlist.js       (시청 목록 화면) 목록 그리기, 직접 추가
│   ├── favorite-tree.js   (즐겨찾기 화면) 폴더 트리 그리기, 드래그앤드롭
│   ├── following.js       (팔로잉 화면) 팔로잉 불러오기·그리기, 로그인 확인
│   ├── settings.js        (설정 화면) 설정 값 보이기·저장
│   ├── list-store.js      (저장된 목록 저장소) 저장·삭제·이름 바꾸기, 시청 목록 갈아끼우기
│   ├── list-format.js     (공유 글 형식) 공유 글 만들기·읽기
│   ├── saved-lists.js     (저장 목록 화면) 저장된 목록 화면, 받은 글 덮어쓰기
│   └── dashboard-sync.js  (대시보드 알림) 열린 대시보드 찾기·변경 알리기
├── dashboard.html         [Dashboard] 멀티뷰 대시보드 UI
├── dashboard/             (괄호 안은 Dashboard 문서의 부분 이름)
│   ├── main.js            (시작) 방송 화면 소식·팝업 알림·설정 변경 받아 넘기기
│   ├── dom.js             (공용 화면 요소) 바탕, 빈 화면 안내, 채널 수, 동기화 표시
│   ├── cell-boxes.js      (칸 상자 목록) 방송 칸·빈 칸·채팅창 상자 등록·찾기
│   ├── layout-tree.js     (배치 계산) 자동 배치, 칸 추가/제거/교환, 좌표, 비율
│   ├── layout-view.js     (배치 반영) 지금 배치를 가지고 화면 반영·경계 드래그·저장
│   ├── layout-drag.js     (자리 옮기기) 손잡이 드래그로 자리 옮기기·쪼개기
│   ├── empty-cell.js      (빈 칸) 빈 칸 상자, 빈 칸 추가 버튼, 빈 칸 닫기
│   ├── chat-panel.js      (채팅창) 채팅창 상자, 채널 고르기, 숨기기·다시 보기
│   ├── panel.js           (칸 조작 줄) 조작 줄과 메뉴, 영역 확대, 좁은 칸 축소
│   ├── frame.js           (방송 화면) 방송 화면 만들기, 주소
│   ├── notices.js         (칸 안 안내) 초기화·수동 최대화·방송 꺼짐 안내
│   ├── block-check.js     (막힌 칸 알아채기) 열림 소식 기다리기, 원인 판별, 가운데 안내 창
│   ├── player.js          (칸 불러오기) 시청 목록 읽기, 방송 칸 만들기·닫기, 생방송 조회
│   └── control.js         (자동 동기화 · 표시 방식) 딜레이 판정, 무신호 확인, 채널 표시 방식
└── resources/
    ├── main_icon_16.png   툴바 아이콘
    ├── main_icon_32.png   HiDPI 툴바 아이콘
    ├── main_icon_48.png   확장 관리 페이지 아이콘
    ├── main_icon_128.png  웹스토어 아이콘
    ├── icon.png           원본 아이콘
    └── official/          다른 회사의 로고. Git에 올리지 않는다 (치지직 · SOOP · 트위치 · GitHub · X)
```
