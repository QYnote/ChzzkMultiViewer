import { getPlatform } from './platforms/index.js';

// 설치·업데이트와 브라우저 시작 때 네트워크 규칙을 건다
chrome.runtime.onInstalled.addListener(() => {
  removeOldNetworkRules();
  allowChzzkFramingInDashboard();
  allowTwitchFramingInDashboard();
  registerMainWorldScripts();
});

chrome.runtime.onStartup.addListener(() => {
  removeOldNetworkRules();
  allowChzzkFramingInDashboard();
  allowTwitchFramingInDashboard();
});

// 방송 페이지의 코드와 같은 자리(MAIN 월드)에서 돌아야 하는 스크립트를 등록한다.
//   SOOP: iframe 내 127.0.0.1 연결 차단 · 트위치: 재생기에서 딜레이 읽기와 따라잡기
// manifest content_scripts의 world 속성은 실제 MAIN 월드 실행을 보장하지 않아 API 방식 사용
function registerMainWorldScripts() {
  if (!chrome.scripting) return;
  const scripts = [
    { id: 'soop-main-world',   matches: ['https://play.sooplive.com/*'], js: ['content-soop-main.js'] },
    { id: 'twitch-main-world', matches: ['https://www.twitch.tv/*'],     js: ['content-twitch-main.js'] }
  ];
  // 하나씩 따로 지운다. 한꺼번에 지우면 아직 없는 것이 섞였을 때 모두 지워지지 않아 다시 등록할 수 없다.
  scripts.forEach(script => {
    chrome.scripting.unregisterContentScripts({ ids: [script.id] })
      .catch(() => {})
      .then(() => chrome.scripting.registerContentScripts([{
        ...script,
        runAt: 'document_start',
        world: 'MAIN',
        allFrames: true
      }]));
  });
}

// 예전 버전이 남긴 규칙을 지운다. 동적 규칙은 확장을 업데이트해도 파일로 남는다.
//   1001·2002: Origin/Referer 변조. 걸려 있으면 game.naver.com 등 다른 도메인의 CORS가 깨진다
//   2003~2007: 로그인 쿠키 싣기(v3.4.0까지). 쿠키 값이 암호화되지 않은 채 들어 있다
// ⚠️ 로그인 쿠키를 규칙으로 다시 싣지 않는다. 사이트 접근 권한이 있는 주소에는 브라우저가 스스로 싣는다.
function removeOldNetworkRules() {
  if (!chrome.declarativeNetRequest) return;
  chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [1001, 2002, 2003, 2004, 2005, 2006, 2007]
  }).catch(e => console.error('예전 네트워크 규칙 정리 실패:', e));
}

// 치지직은 "네이버 주소 안에서만 끼워 넣을 수 있다"는 규칙(frame-ancestors)을 응답 헤더에 싣는다.
// 대시보드는 네이버 주소가 아니라서 이대로면 칸에 "차단되었습니다"가 뜬다.
// 그래서 대시보드가 띄운 방송 화면에서만 그 헤더를 걷어 낸다.
//
// ⚠️ 범위를 좁히는 조건 셋(칸으로 띄운 화면 · 치지직 주소 · 우리 확장이 연 것)을 빼지 않는다.
//    이 헤더는 다른 사이트가 치지직 화면을 몰래 덮어씌워 클릭을 가로채는 공격을 막는다.
//    조건을 풀면 확장을 설치한 사용자가 다른 사이트에서 그 보호를 잃는다.
// 늘 걸어 둔다. 로그아웃 상태에서도 방송 화면은 떠야 한다.
function allowChzzkFramingInDashboard() {
  if (!chrome.declarativeNetRequest) return;
  const CHZZK_FRAME_RULE_ID = 3001;
  chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [CHZZK_FRAME_RULE_ID],
    addRules: [{
      id: CHZZK_FRAME_RULE_ID,
      priority: 2,
      action: {
        type: 'modifyHeaders',
        responseHeaders: [{ header: 'Content-Security-Policy', operation: 'remove' }]
      },
      condition: {
        requestDomains: ['chzzk.naver.com'],
        initiatorDomains: [chrome.runtime.id],
        resourceTypes: ['sub_frame']
      }
    }]
  }).catch(e => console.error('치지직 끼워 넣기 규칙 등록 실패:', e));
}

// 트위치도 다른 사이트가 화면을 끼워 넣지 못하게 막는다. 막는 방식이 화면마다 다르다.
//   방송 화면: 트위치 안에서만 넣을 수 있다(X-Frame-Options). 다른 주소를 적을 수 없는 형식이라 걷어 낸다.
//   채팅 화면: https 주소 안에서만 넣을 수 있다(frame-ancestors). 확장 화면의 주소는 https가 아니라서
//             막히므로, 넣을 수 있는 곳을 우리 확장 하나로 바꾼다.
// 범위를 좁히는 조건은 치지직과 같은 까닭으로 빼지 않는다.
function allowTwitchFramingInDashboard() {
  if (!chrome.declarativeNetRequest) return;
  const targets = [
    {
      id: 3002, where: { requestDomains: ['www.twitch.tv'] },
      header: { header: 'X-Frame-Options', operation: 'remove' }
    },
    {
      id: 3003, where: { urlFilter: '||www.twitch.tv/embed/*/chat?' },
      header: {
        header: 'Content-Security-Policy',
        operation: 'set',
        value: `frame-ancestors chrome-extension://${chrome.runtime.id}`
      }
    }
  ];
  chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: targets.map(target => target.id),
    addRules: targets.map(({ id, where, header }) => ({
      id,
      priority: 2,
      action: { type: 'modifyHeaders', responseHeaders: [header] },
      condition: {
        ...where,
        initiatorDomains: [chrome.runtime.id],
        resourceTypes: ['sub_frame']
      }
    }))
  }).catch(e => console.error('트위치 끼워 넣기 규칙 등록 실패:', e));
}

// 팝업창 신호 수신 컨트롤러
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === 'checkSoopLogin') {
    fetch('https://myapi.sooplive.com/api/favorite', {
      credentials: 'include',
      headers: { 'Accept': 'application/json' }
    }).then(r => r.json())
      .then(data => sendResponse({ loggedIn: Array.isArray(data?.data) }))
      .catch(() => sendResponse({ loggedIn: false }));
    return true;
  }

  if (request.action === "fetchFollowingList") {
    const platform = getPlatform(request.platform);
    platform.fetchFollowingList()
      .then(result => sendResponse(result))
      .catch(error => {
        console.error('Background Following List Fetch Error:', error);
        sendResponse({ success: false, error: error.toString() });
      });

    return true; // 비동기 연결 보존
  }

  if (request.action === "fetchChannelLiveStatus") {
    const platform = getPlatform(request.platform);
    platform.fetchLiveStatus(request.channelId)
      .then(({ openLive, channelImageUrl }) => {
        sendResponse({ success: true, openLive, channelImageUrl });
      })
      .catch(error => {
        console.error('Background Live Status Fetch Error:', error);
        sendResponse({ success: false, openLive: null, channelImageUrl: null });
      });

    return true; // 비동기 연결 보존
  }
});