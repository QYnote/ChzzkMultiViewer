import { getPlatform } from './platforms/index.js';
import {
  getTwitchLoginState, startTwitchLogin, reopenTwitchLogin, cancelTwitchLogin, logoutTwitch,
  checkTwitchLogin, waitForApproval
} from './platforms/twitch-auth.js';

// 서비스 워커 가동 시 SameSite 쿠키 제한을 무력화하는 브라우저 네트워크 규칙 강제 바인딩
chrome.runtime.onInstalled.addListener(() => {
  setupNetworkCookieRules();
  allowChzzkFramingInDashboard();
  allowTwitchFramingInDashboard();
  injectSessionCookies();
  registerSoopMainWorldScript();
  scheduleTwitchLoginCheck();
});

chrome.runtime.onStartup.addListener(() => {
  setupNetworkCookieRules();
  allowChzzkFramingInDashboard();
  allowTwitchFramingInDashboard();
  injectSessionCookies();
  scheduleTwitchLoginCheck();
});

// ── 트위치 로그인 ──
// 방송 페이지 안에서 도는 코드는 저장소를 쓰지 않는다. 로그인 정보가 새지 않도록 읽지 못하게 막아 둔다.
chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

// 허용을 기다리던 중에 배경 작업이 꺼졌다 깨어났으면 이어서 기다린다
waitForApproval();

// 트위치는 앱이 켜질 때와 그 뒤 1시간마다 로그인이 유효한지 확인하도록 요구한다
const TWITCH_CHECK_ALARM = 'twitch-login-check';

function scheduleTwitchLoginCheck() {
  checkTwitchLogin();
  chrome.alarms.create(TWITCH_CHECK_ALARM, { periodInMinutes: 60 });
}

chrome.alarms.onAlarm.addListener(({ name }) => {
  if (name === TWITCH_CHECK_ALARM) checkTwitchLogin();
});

const TWITCH_LOGIN_ACTIONS = {
  getTwitchLogin:    getTwitchLoginState,
  startTwitchLogin,
  reopenTwitchLogin,
  cancelTwitchLogin,
  logoutTwitch
};

// 사이트 접근 권한이 새로 생기면(팝업의 허용 버튼 등) 로그인 쿠키 규칙을 다시 만든다.
// 권한이 없던 동안에는 쿠키를 읽지 못해 규칙을 만들지 못했으므로, 이대로면 브라우저를
// 다시 켜거나 쿠키가 바뀔 때까지 방송 화면이 로그인 안 된 상태로 뜬다.
chrome.permissions.onAdded.addListener(() => {
  injectSessionCookies();
});

// 네이버/SOOP 로그인·로그아웃 감지 → 쿠키 규칙 갱신
chrome.cookies.onChanged.addListener(({ cookie }) => {
  if (cookie.domain.includes('naver.com') || cookie.domain.includes('sooplive')) {
    injectSessionCookies();
  }
});

// SOOP iframe 내 127.0.0.1 연결 차단 스크립트를 MAIN 월드에 등록
// manifest content_scripts의 world 속성은 실제 MAIN 월드 실행을 보장하지 않아 API 방식 사용
function registerSoopMainWorldScript() {
  if (!chrome.scripting) return;
  chrome.scripting.unregisterContentScripts({ ids: ['soop-main-world'] })
    .catch(() => {})
    .then(() => chrome.scripting.registerContentScripts([{
      id: 'soop-main-world',
      matches: ['https://play.sooplive.com/*'],
      js: ['content-soop-main.js'],
      runAt: 'document_start',
      world: 'MAIN',
      allFrames: true
    }]));
}

function setupNetworkCookieRules() {
  if (!chrome.declarativeNetRequest) return;
  // 이전 버전에서 등록된 Origin/Referer 변조 규칙 일괄 제거 (레거시 1001 포함)
  // 규칙이 활성화된 상태에서는 game.naver.com 등 타 도메인의 CORS가 깨지는 부작용 존재
  chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [1001, 2002] });
}

// 치지직은 "네이버 주소 안에서만 끼워 넣을 수 있다"는 규칙(frame-ancestors)을 응답 헤더에 싣는다.
// 대시보드는 네이버 주소가 아니라서 이대로면 칸에 "차단되었습니다"가 뜬다.
// 그래서 대시보드가 띄운 방송 화면에서만 그 헤더를 걷어 낸다.
//
// ⚠️ 범위를 좁히는 조건 셋(칸으로 띄운 화면 · 치지직 주소 · 우리 확장이 연 것)을 빼지 않는다.
//    이 헤더는 다른 사이트가 치지직 화면을 몰래 덮어씌워 클릭을 가로채는 공격을 막는다.
//    조건을 풀면 확장을 설치한 사용자가 다른 사이트에서 그 보호를 잃는다.
// 로그인 쿠키와 묶지 않고 늘 걸어 둔다. 로그아웃 상태에서도 방송 화면은 떠야 한다.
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

// 트위치 재생기와 채팅은 "https 주소 안에서만 끼워 넣을 수 있다"는 규칙을 응답 헤더에 싣는다.
// 확장 화면의 주소는 https가 아니라서 이대로면 막힌다. 헤더를 걷어 내지 않고, 끼워 넣을 수
// 있는 곳을 우리 확장 하나로 바꾼다. 범위를 좁히는 조건은 치지직과 같은 까닭으로 빼지 않는다.
// 권한은 www.twitch.tv 전체로 받을 수밖에 없지만, 규칙은 채팅 주소에만 건다.
function allowTwitchFramingInDashboard() {
  if (!chrome.declarativeNetRequest) return;
  const targets = [
    { id: 3002, requestDomains: ['player.twitch.tv'] },
    { id: 3003, urlFilter: '||www.twitch.tv/embed/*/chat?' }
  ];
  chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: targets.map(target => target.id),
    addRules: targets.map(({ id, ...where }) => ({
      id,
      priority: 2,
      action: {
        type: 'modifyHeaders',
        responseHeaders: [{
          header: 'Content-Security-Policy',
          operation: 'set',
          value: `frame-ancestors chrome-extension://${chrome.runtime.id}`
        }]
      },
      condition: {
        ...where,
        initiatorDomains: [chrome.runtime.id],
        resourceTypes: ['sub_frame']
      }
    }))
  }).catch(e => console.error('트위치 끼워 넣기 규칙 등록 실패:', e));
}

// 브라우저의 로그인 쿠키를 읽어 iframe 및 API 요청에 직접 주입
// (chrome-extension:// 오리진에서 SameSite=Lax 쿠키가 차단되는 문제 우회)
async function injectSessionCookies() {
  if (!chrome.cookies || !chrome.declarativeNetRequest) return;

  const CHZZK_IFRAME_RULE_ID = 2003; // chzzk.naver.com iframe 쿠키 주입
  const CHZZK_API_RULE_ID    = 2004; // api.chzzk.naver.com fetch 쿠키 주입
  const SOOP_IFRAME_RULE_ID  = 2005; // play.sooplive.com iframe 쿠키 주입
  const SOOP_API_RULE_ID     = 2006; // live.sooplive.com fetch 쿠키 주입

  try {
    const CHZZK_AUTH_COOKIE_NAMES = ['NID_AUT', 'NID_SES', 'nid_inf'];
    const [chzzkAuthResults, soopComCookies, soopCoKrCookies] = await Promise.all([
      Promise.all(CHZZK_AUTH_COOKIE_NAMES.map(name => chrome.cookies.get({ url: 'https://chzzk.naver.com/', name }))),
      chrome.cookies.getAll({ url: 'https://www.sooplive.com/' }),
      chrome.cookies.getAll({ url: 'https://www.sooplive.co.kr/' })
    ]);

    // 치지직: 인증 쿠키 3개만 핀포인트 수집
    const chzzkCookieMap = new Map();
    chzzkAuthResults.filter(Boolean).forEach(c => chzzkCookieMap.set(c.name, c.value));

    // SOOP: 이름 기준 중복 제거 (.com 쿠키 우선)
    const soopCookieMap = new Map();
    soopCoKrCookies.forEach(c => soopCookieMap.set(c.name, c.value));
    soopComCookies.forEach(c => soopCookieMap.set(c.name, c.value));

    const rulesToRemove = [CHZZK_IFRAME_RULE_ID, CHZZK_API_RULE_ID, SOOP_IFRAME_RULE_ID, SOOP_API_RULE_ID, SOOP_API_RULE_ID + 1]; // 2006·2007은 이제 추가하지 않고 제거만 함
    const rulesToAdd = [];

    if (chzzkCookieMap.size > 0) {
      const chzzkCookieStr = [...chzzkCookieMap.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
      rulesToAdd.push(
        {
          id: CHZZK_IFRAME_RULE_ID,
          priority: 2,
          action: { type: 'modifyHeaders', requestHeaders: [{ header: 'Cookie', operation: 'set', value: chzzkCookieStr }] },
          condition: { urlFilter: 'https://chzzk.naver.com/*', resourceTypes: ['sub_frame'] }
        },
        {
          id: CHZZK_API_RULE_ID,
          priority: 2,
          action: { type: 'modifyHeaders', requestHeaders: [{ header: 'Cookie', operation: 'set', value: chzzkCookieStr }] },
          condition: { urlFilter: 'https://api.chzzk.naver.com/*', resourceTypes: ['xmlhttprequest', 'other'] }
        }
      );
    }

    if (soopCookieMap.size > 0) {
      const soopCookieStr = [...soopCookieMap.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
      rulesToAdd.push(
        {
          id: SOOP_IFRAME_RULE_ID,
          priority: 2,
          action: { type: 'modifyHeaders', requestHeaders: [{ header: 'Cookie', operation: 'set', value: soopCookieStr }] },
          condition: { urlFilter: 'https://play.sooplive.com/*', resourceTypes: ['sub_frame'] }
        }
      );
    }

    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: rulesToRemove, addRules: rulesToAdd });
  } catch (e) {
    console.error('세션 쿠키 주입 실패:', e);
  }
}

// 팝업창 신호 수신 컨트롤러
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  const twitchAction = TWITCH_LOGIN_ACTIONS[request.action];
  if (twitchAction) {
    twitchAction()
      .then(result => sendResponse({ success: true, ...result }))
      .catch(error => {
        console.error('트위치 로그인 처리 실패:', error);
        sendResponse({ success: false });
      });
    return true;
  }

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