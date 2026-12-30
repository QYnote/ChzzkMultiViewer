[설계서](../README.md) › 개인정보처리방침 (Privacy Policy)

# MultiStream Privacy Policy · 개인정보처리방침

[English](#english) · [한국어](#한국어)

## English

**Effective date:** December 31, 2026 · **Applies to:** MultiStream v4.0.0 and later

MultiStream is a browser extension that shows several CHZZK, SOOP and Twitch streams on one screen. The developer runs no server for it and receives none of your data. What MultiStream handles stays in your browser or goes only to the streaming service it belongs to.

### 1. What is stored on your device

| Data | Why | How long it stays |
|---|---|---|
| Watch list, favorites and saved lists (channel IDs, channel names, folder and list names) | To show the channels you chose | Until you delete it or remove the extension |
| Settings, display language, screen layout, whether chat is hidden | To keep the screen the way you set it | Until you change it or remove the extension |
| CHZZK (NAVER) login cookies and SOOP cookies | To show streams while you are logged in | See [section 2](#2-login-cookies) |

Lists and settings are kept in the browser's storage for this extension. They are not synced to your other devices. Some values left by older versions, such as favorites in an older format, stay until you remove the extension.

### 2. Login cookies

Browsers do not attach some login cookies to streams opened inside an extension. MultiStream therefore handles them as follows.

| Service | What MultiStream does |
|---|---|
| CHZZK (NAVER) | Reads three NAVER login cookies and attaches them to requests to CHZZK |
| SOOP | Reads all cookies of the SOOP sites, including ones not related to login, and attaches them to SOOP stream and chat screens |
| Twitch | Only checks whether a login cookie exists. It does not use or store the value. The browser itself sends Twitch cookies to Twitch |

- **Where the values are kept:** To attach CHZZK and SOOP cookies, MultiStream puts their values in the browser's network rules. These rules are saved on your device and remain after you restart the browser. MultiStream does not add its own encryption to them.
- **Where they are sent:** CHZZK cookies go only to CHZZK, and SOOP cookies go only to SOOP. The rules can also apply when CHZZK or SOOP is loaded outside MultiStream, but the destination is still that same service.
- **When you log out:** The rules are rebuilt without the login cookies that were deleted. If MultiStream or its site access is turned off when you log out, the old values can remain until MultiStream rebuilds the rules or you remove the extension.

MultiStream never sees your password.

### 3. What is sent to the streaming services

| When | What is sent | Where |
|---|---|---|
| You open a stream or chat | The channel ID | That channel's service |
| MultiStream checks whether channels are live and gets profile pictures. This happens when lists are shown, and about once a minute while the dashboard is open | The channel ID. Login cookies may be included for CHZZK and SOOP, but not for Twitch live checks | That channel's service |
| You open the popup | A request for your SOOP following list, only to check whether you are logged in to SOOP | SOOP |
| You press the button to load your following list | A request for the list. For Twitch, MultiStream opens your Twitch following page out of view and reads the channels on it | The service you chose |

- Following lists are shown on the screen and not stored. Only channels you add to your watch list or favorites are stored.
- As with any website visit, the service can see connection information such as your IP address and browser type.
- On stream screens opened by MultiStream, the extension reads playback information such as delay and whether an ad is playing. It uses this only to control the screen. It does not store it or send it anywhere.
- These requests use encrypted connections (HTTPS).

### 4. What MultiStream does not do

- It does not send your data to the developer.
- It does not include analytics tools or advertising of its own.
- It does not sell your data, or give it to anyone other than the services in section 3.
- It does not collect your browsing history.

### 5. Information collected by the streaming services

NAVER, SOOP and Twitch may collect information through their own stream and chat screens, just as when you visit their sites. Their own privacy policies apply to that.

- SOOP: [Privacy policy (Korean)](https://www.sooplive.com/policy/policy2.html)
- Twitch: [Privacy Notice](https://legal.twitch.com/en/legal/privacy-notice/)
- CHZZK: see the privacy policy on the NAVER website

### 6. How to delete your data

- **Some of it:** Delete channels, folders and saved lists in the extension.
- **All of it:** Remove MultiStream from the browser. Chrome [clears the extension's stored data](https://developer.chrome.com/docs/extensions/reference/api/storage) when it is removed. The network rules stop working and are deleted as well. Chrome's documentation does not mention this last point; we confirmed it in Chrome's public source code.
- Removing MultiStream does not log you out of the streaming services or delete the data they hold.

### 7. Limited Use

MultiStream's use of user data, including information received from Google APIs, will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies#protecting_user_privacy), including the [Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use).

### 8. Changes and contact

When this policy changes, we update this page and the effective date. If MultiStream starts to handle new data or send data to a new place, we also note it in the [Changelog](Changelog.md). Earlier versions are in this page's edit history on GitHub.

Questions: [GitHub Issues](https://github.com/QYnote/ChzzkMultiViewer/issues). Issues are public, so please do not include personal information or cookie values.

---

## 한국어

**시행일:** 2026년 12월 31일 · **적용 대상:** MultiStream v4.0.0부터

MultiStream은 치지직, SOOP, 트위치 방송 여러 개를 한 화면에서 보는 브라우저 확장 프로그램입니다. 개발자는 서버를 운영하지 않으며 사용자의 데이터를 받지 않습니다. MultiStream이 다루는 데이터는 사용자의 브라우저 안에 있거나, 그 데이터와 관련된 방송 서비스로만 갑니다.

### 1. 기기에 저장하는 것

| 데이터 | 쓰는 까닭 | 남아 있는 기간 |
|---|---|---|
| 시청 목록, 즐겨찾기, 저장된 목록 (채널 ID, 채널 이름, 폴더와 목록 이름) | 고른 채널을 보여 주려고 | 직접 지우거나 확장을 삭제할 때까지 |
| 설정, 표시 언어, 화면 배치, 채팅창 숨김 여부 | 정해 둔 화면을 그대로 보여 주려고 | 바꾸거나 확장을 삭제할 때까지 |
| 치지직(네이버) 로그인 쿠키와 SOOP 쿠키 | 로그인한 상태로 방송을 보여 주려고 | [2. 로그인 쿠키](#2-로그인-쿠키) 참고 |

목록과 설정은 브라우저가 이 확장에 내준 저장소에 두며, 다른 기기와 동기화하지 않습니다. 예전 형식의 즐겨찾기처럼 옛 버전이 남긴 일부 값은 확장을 삭제할 때까지 남습니다.

### 2. 로그인 쿠키

쿠키는 웹사이트가 로그인 상태 등을 기억하려고 브라우저에 남기는 값입니다. 브라우저는 확장이 띄운 방송 화면에 일부 로그인 쿠키를 실어 주지 않습니다. 그래서 MultiStream은 쿠키를 아래와 같이 다룹니다.

| 서비스 | 하는 일 |
|---|---|
| 치지직(네이버) | 네이버 로그인 쿠키 3개를 읽어 치지직으로 가는 요청에 싣습니다 |
| SOOP | 로그인과 관계없는 것까지 SOOP 사이트의 쿠키를 모두 읽어 SOOP 방송과 채팅 화면에 싣습니다 |
| 트위치 | 로그인 쿠키가 있는지만 봅니다. 값은 쓰거나 저장하지 않습니다. 트위치 쿠키는 브라우저가 스스로 트위치에 보냅니다 |

- **두는 곳:** 치지직과 SOOP 쿠키를 실으려고 그 값을 브라우저의 네트워크 규칙에 넣어 둡니다. 이 규칙은 사용자의 기기에 저장되고 브라우저를 다시 켜도 남습니다. MultiStream이 따로 암호화하지는 않습니다.
- **보내는 곳:** 치지직 쿠키는 치지직에만, SOOP 쿠키는 SOOP에만 보냅니다. MultiStream 밖에서 치지직이나 SOOP을 불러올 때도 이 규칙이 적용될 수 있지만, 그때도 보내는 곳은 같은 서비스입니다.
- **로그아웃하면:** 지워진 로그인 쿠키를 빼고 규칙을 다시 만듭니다. MultiStream이나 사이트 접근 권한이 꺼진 상태에서 로그아웃하면, 규칙을 다시 만들거나 확장을 삭제할 때까지 예전 값이 남을 수 있습니다.

MultiStream은 비밀번호를 보지 않습니다.

### 3. 방송 서비스로 보내는 것

| 언제 | 보내는 것 | 받는 곳 |
|---|---|---|
| 방송이나 채팅을 띄울 때 | 채널 ID | 그 채널의 서비스 |
| 방송 중인지 확인하고 프로필 사진을 받아 올 때. 목록을 보여 줄 때와, 대시보드를 열어 둔 동안 약 1분마다 확인합니다 | 채널 ID. 치지직과 SOOP에는 로그인 쿠키가 함께 갈 수 있고, 트위치의 방송 중 확인에는 싣지 않습니다 | 그 채널의 서비스 |
| 팝업을 열 때 | SOOP에 로그인했는지 알아보려고 SOOP 팔로잉 목록을 요청합니다 | SOOP |
| 팔로잉 불러오기 버튼을 누를 때 | 팔로잉 목록 요청. 트위치는 사용자의 팔로잉 화면을 보이지 않게 띄워 채널을 읽습니다 | 고른 서비스 |

- 팔로잉 목록은 화면에 보여 주기만 하고 저장하지 않습니다. 사용자가 시청 목록이나 즐겨찾기에 더한 채널만 저장합니다.
- 다른 웹사이트에 접속할 때와 같이, 요청을 받는 서비스는 IP 주소와 브라우저 종류 같은 접속 정보를 볼 수 있습니다.
- MultiStream이 띄운 방송 화면에서는 딜레이, 광고 재생 여부 같은 재생 정보를 읽습니다. 화면을 조작하는 데만 쓰고, 저장하거나 다른 곳에 보내지 않습니다.
- 위 요청은 암호화된 연결(HTTPS)로 보냅니다.

### 4. 하지 않는 것

- 사용자의 데이터를 개발자에게 보내지 않습니다.
- 분석 도구나 자체 광고를 넣지 않습니다.
- 데이터를 팔지 않고, 3번에 적은 서비스 말고는 누구에게도 넘기지 않습니다.
- 인터넷 방문 기록을 모으지 않습니다.

### 5. 방송 서비스가 모으는 정보

네이버, SOOP, 트위치는 각 사이트에 직접 접속했을 때처럼 자기 방송과 채팅 화면에서 정보를 모을 수 있습니다. 이 정보에는 각 서비스의 처리방침이 적용됩니다.

- SOOP: [개인정보처리방침](https://www.sooplive.com/policy/policy2.html)
- 트위치: [개인정보 처리방침 (영어)](https://legal.twitch.com/en/legal/privacy-notice/)
- 치지직: 네이버 웹사이트의 개인정보처리방침을 확인해 주세요

### 6. 데이터를 지우는 방법

- **일부만:** 확장 안에서 채널, 폴더, 저장된 목록을 지웁니다.
- **모두:** 브라우저에서 MultiStream을 삭제합니다. 확장을 삭제하면 크롬이 [저장된 데이터를 지웁니다 (영어 문서)](https://developer.chrome.com/docs/extensions/reference/api/storage). 네트워크 규칙도 더는 적용되지 않고 함께 지워집니다. 네트워크 규칙이 지워진다는 내용은 크롬 문서에 없어, 크롬의 공개 소스 코드에서 확인했습니다.
- MultiStream을 삭제해도 방송 서비스에서 로그아웃되거나 그 서비스가 가진 정보가 지워지지는 않습니다.

### 7. 제한된 사용 (Limited Use)

MultiStream은 Google API에서 받은 정보를 포함한 사용자 데이터를 쓸 때, [제한된 사용 요건 (영어)](https://developer.chrome.com/docs/webstore/program-policies/limited-use)을 포함한 [크롬 웹 스토어 사용자 데이터 정책 (영어)](https://developer.chrome.com/docs/webstore/program-policies/policies#protecting_user_privacy)을 지킵니다.

### 8. 바뀔 때와 문의

처리방침이 바뀌면 이 문서와 시행일을 고칩니다. 새로운 데이터를 다루거나 새로운 곳으로 데이터를 보내게 되면 [Changelog](Changelog.md)에도 적습니다. 이전 내용은 GitHub에 남은 이 문서의 수정 기록에서 볼 수 있습니다.

문의: [GitHub Issues](https://github.com/QYnote/ChzzkMultiViewer/issues). 누구나 볼 수 있는 곳이므로 개인정보나 쿠키 값은 적지 말아 주세요.

---

> **다루는 내용:** MultiStream이 다루는 사용자 데이터와 두는 곳, 보내는 곳, 지우는 방법. 크롬 웹 스토어 등록 정보가 이 문서를 가리키므로 **파일을 옮기거나 이름을 바꾸지 않는다**
> **갱신 트리거:** 저장하거나 읽는 데이터, 데이터를 보내는 곳, 받는 권한이 바뀔 때. 영어와 한국어를 함께 고치고 시행일을 바꾼다. 웹 스토어의 데이터 사용 신고와도 맞는지 확인한다
