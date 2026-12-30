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

Lists and settings are kept in the browser's storage for this extension. They are not synced to your other devices. Some values left by older versions, such as favorites in an older format, stay until you remove the extension.

### 2. Login cookies

MultiStream does not store the values of your login cookies or put them into requests.

- **CHZZK (NAVER) and Twitch:** MultiStream only checks whether a login cookie exists, to tell whether you are logged in.
- **SOOP:** MultiStream does not read cookies. It asks SOOP whether you are logged in instead (see [section 3](#3-what-is-sent-to-the-streaming-services)).
- **Why streams open logged in:** When MultiStream opens a stream or chat, or asks CHZZK or SOOP for information, your browser attaches that service's cookies by itself, as it does when you open the site in a tab.
- **If you used v3.4.0 or earlier:** Those versions saved the values of CHZZK (NAVER) and SOOP cookies on your device. They are deleted when the updated extension is turned on. If the extension stays off because you have not accepted its new permission, the values remain until you accept it or remove the extension.

MultiStream never sees your password.

### 3. What is sent to the streaming services

| When | What is sent | Where |
|---|---|---|
| You open a stream or chat | The channel ID | That channel's service |
| MultiStream checks whether channels are live and gets profile pictures. This happens when lists are shown, and about once a minute while the dashboard is open | The channel ID. For CHZZK and SOOP, your browser may attach login cookies. Twitch live checks are sent without them | That channel's service |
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
- **All of it:** Remove MultiStream from the browser. Chrome [clears the extension's stored data](https://developer.chrome.com/docs/extensions/reference/api/storage) when it is removed.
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

목록과 설정은 브라우저가 이 확장에 내준 저장소에 두며, 다른 기기와 동기화하지 않습니다. 예전 형식의 즐겨찾기처럼 옛 버전이 남긴 일부 값은 확장을 삭제할 때까지 남습니다.

### 2. 로그인 쿠키

쿠키는 웹사이트가 로그인 상태 등을 기억하려고 브라우저에 남기는 값입니다. MultiStream은 로그인 쿠키의 값을 저장하거나 요청에 넣지 않습니다.

- **치지직(네이버)과 트위치:** 로그인했는지 알아보려고 로그인 쿠키가 있는지만 봅니다.
- **SOOP:** 쿠키를 읽지 않습니다. 대신 로그인했는지 SOOP에 물어봅니다([3. 방송 서비스로 보내는 것](#3-방송-서비스로-보내는-것) 참고).
- **로그인된 채로 방송이 뜨는 까닭:** MultiStream이 방송이나 채팅을 띄우거나 치지직과 SOOP에 정보를 요청할 때, 브라우저가 그 서비스의 쿠키를 스스로 싣습니다. 탭에서 그 사이트를 열 때와 같습니다.
- **v3.4.0 이하 버전을 썼다면:** 그 버전들은 치지직(네이버)과 SOOP 쿠키의 값을 기기에 저장했습니다. 업데이트한 확장이 켜지면 그 값을 지웁니다. 새 권한을 허용하지 않아 확장이 꺼져 있으면, 허용하거나 확장을 삭제할 때까지 남습니다.

MultiStream은 비밀번호를 보지 않습니다.

### 3. 방송 서비스로 보내는 것

| 언제 | 보내는 것 | 받는 곳 |
|---|---|---|
| 방송이나 채팅을 띄울 때 | 채널 ID | 그 채널의 서비스 |
| 방송 중인지 확인하고 프로필 사진을 받아 올 때. 목록을 보여 줄 때와, 대시보드를 열어 둔 동안 약 1분마다 확인합니다 | 채널 ID. 치지직과 SOOP에는 브라우저가 로그인 쿠키를 함께 실을 수 있고, 트위치의 방송 중 확인은 쿠키 없이 보냅니다 | 그 채널의 서비스 |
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
- **모두:** 브라우저에서 MultiStream을 삭제합니다. 확장을 삭제하면 크롬이 [저장된 데이터를 지웁니다 (영어 문서)](https://developer.chrome.com/docs/extensions/reference/api/storage).
- MultiStream을 삭제해도 방송 서비스에서 로그아웃되거나 그 서비스가 가진 정보가 지워지지는 않습니다.

### 7. 제한된 사용 (Limited Use)

MultiStream은 Google API에서 받은 정보를 포함한 사용자 데이터를 쓸 때, [제한된 사용 요건 (영어)](https://developer.chrome.com/docs/webstore/program-policies/limited-use)을 포함한 [크롬 웹 스토어 사용자 데이터 정책 (영어)](https://developer.chrome.com/docs/webstore/program-policies/policies#protecting_user_privacy)을 지킵니다.

### 8. 바뀔 때와 문의

처리방침이 바뀌면 이 문서와 시행일을 고칩니다. 새로운 데이터를 다루거나 새로운 곳으로 데이터를 보내게 되면 [Changelog](Changelog.md)에도 적습니다. 이전 내용은 GitHub에 남은 이 문서의 수정 기록에서 볼 수 있습니다.

문의: [GitHub Issues](https://github.com/QYnote/ChzzkMultiViewer/issues). 누구나 볼 수 있는 곳이므로 개인정보나 쿠키 값은 적지 말아 주세요.

---

> **다루는 내용:** MultiStream이 다루는 사용자 데이터와 두는 곳, 보내는 곳, 지우는 방법. 크롬 웹 스토어 등록 정보가 이 문서를 가리키므로 **파일을 옮기거나 이름을 바꾸지 않는다**
> **갱신 트리거:** 저장하거나 읽는 데이터, 데이터를 보내는 곳, 받는 권한이 바뀔 때. 영어와 한국어를 함께 고치고 시행일을 바꾼다. 웹 스토어의 데이터 사용 신고와도 맞는지 확인한다
