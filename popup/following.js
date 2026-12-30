// ── 팔로잉 화면 ──
// 치지직·SOOP·트위치 팔로잉 목록을 불러와 보여 주고, 즐겨찾기·시청 목록에 더한다.

import { getFavoriteTree, addToFavoriteRoot, getCurrentViewList, addToCurrentView } from './storage.js';
import { collectAllChannelKeys } from './favorite-model.js';
import { setMiniButtonStyle } from './ui.js';
import { t, setText } from '../shared/i18n.js';
import { channelKey } from '../shared/channel.js';
import { TWITCH_FOLLOWING_PAGE_URL } from '../platforms/twitch.js';

const btnLoadFollowing           = document.getElementById('btn-load-following');
const loginRequiredGuide         = document.getElementById('login-required-guide');
const linkGoLogin                = document.getElementById('link-go-login');
const followingSyncContainer     = document.getElementById('following-sync-container');
const followingApiListDiv        = document.getElementById('following-api-list');
const btnLoadSoopFollowing       = document.getElementById('btn-load-soop-following');
const soopLoginRequiredGuide     = document.getElementById('soop-login-required-guide');
const linkGoSoopLogin            = document.getElementById('link-go-soop-login');
const soopFollowingSyncContainer = document.getElementById('soop-following-sync-container');
const soopFollowingApiListDiv    = document.getElementById('soop-following-api-list');
const btnLoadTwitchFollowing       = document.getElementById('btn-load-twitch-following');
const twitchLoginRequiredGuide     = document.getElementById('twitch-login-required-guide');
const linkGoTwitchLogin            = document.getElementById('link-go-twitch-login');
const twitchFollowingSyncContainer = document.getElementById('twitch-following-sync-container');
const twitchFollowingApiListDiv    = document.getElementById('twitch-following-api-list');

// 시작 부분이 넘겨주는 전체 다시 그리기
let refreshAll = () => {};

// ── 목록 칸에 한 줄 안내 띄우기 ──
// 서버가 돌려준 글이 섞일 수 있어 HTML로 넣지 않고 글자로만 넣는다
function showListMessage(container, color, key, params) {
  container.innerHTML = '';
  const p = document.createElement('p');
  p.style.cssText = `color:${color}; text-align:center; padding:20px; font-size:12px;`;
  setText(p, key, params);
  container.appendChild(p);
}

// ── 치지직 로그인 상태 확인 및 UI 표시 ──
function checkLoginStatus() {
  Promise.all([
    chrome.cookies.get({ url: 'https://chzzk.naver.com/', name: 'NID_AUT' }),
    chrome.cookies.get({ url: 'https://chzzk.naver.com/', name: 'NID_SES' })
  ]).then(([nidAut, nidSes]) => {
    const isLoggedIn = !!nidAut && !!nidSes;
    if (btnLoadFollowing) btnLoadFollowing.style.display = isLoggedIn ? '' : 'none';
    if (loginRequiredGuide) loginRequiredGuide.style.display = isLoggedIn ? 'none' : 'block';
  });
}

// ── SOOP 로그인 상태 확인 및 UI 표시 ──
function checkSoopLoginStatus() {
  chrome.runtime.sendMessage({ action: 'checkSoopLogin' }, (response) => {
    const isLoggedIn = response?.loggedIn === true;
    if (btnLoadSoopFollowing) btnLoadSoopFollowing.style.display = isLoggedIn ? '' : 'none';
    if (soopLoginRequiredGuide) soopLoginRequiredGuide.style.display = isLoggedIn ? 'none' : 'block';
  });
}

// ── 트위치 로그인 상태 확인 및 UI 표시 ──
function checkTwitchLoginStatus() {
  chrome.cookies.get({ url: 'https://www.twitch.tv/', name: 'auth-token' }).then((authToken) => {
    const isLoggedIn = !!authToken;
    if (btnLoadTwitchFollowing) btnLoadTwitchFollowing.style.display = isLoggedIn ? '' : 'none';
    if (twitchLoginRequiredGuide) twitchLoginRequiredGuide.style.display = isLoggedIn ? 'none' : 'block';
  });
}

// ── SOOP · 트위치 팔로잉 목록 렌더링 ── streamerList는 [{ channelId, name, isLive }]다
function renderStreamerList(container, platform, streamerList) {
  container.innerHTML = '';

  if (streamerList.length === 0) {
    showListMessage(container, '#999', 'popup.noFollowing');
    return;
  }

  streamerList.sort((a, b) => {
    if (a.isLive !== b.isLive) return b.isLive ? 1 : -1;
    return (a.name || '').localeCompare(b.name || '', 'ko');
  });

  const liveCount = streamerList.filter(item => item.isLive).length;

  const header = document.createElement('div');
  header.style.cssText = 'padding:0 2px 6px; font-size:11px; color:#999; border-bottom:1px solid #eee; margin-bottom:2px;';
  setText(header, 'popup.followingSummary', { total: streamerList.length, live: liveCount });
  container.appendChild(header);

  getCurrentViewList((currentList) => {
    getFavoriteTree((tree) => {
      const allFavKeys = collectAllChannelKeys(tree);

      streamerList.forEach(item => {
        const { channelId, name: channelName, isLive } = item;
        if (!channelId || !channelName) return;

        const channel    = { channelId, name: channelName, platform };
        const key        = channelKey(channel);
        const inCurrent  = currentList.some(s => channelKey(s) === key);
        const inFavorite = allFavKeys.has(key);

        const row = document.createElement('div');
        row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:6px 2px; border-bottom:1px solid #f2f2f2; font-size:12px;';

        const leftGroup = document.createElement('div');
        leftGroup.style.cssText = 'display:flex; align-items:center; gap:5px; overflow:hidden; flex:1; min-width:0;';

        const nameSpan = document.createElement('span');
        nameSpan.style.cssText = 'font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;';
        nameSpan.textContent = channelName;

        const badge = document.createElement('span');
        badge.style.cssText = 'font-size:9px; padding:1px 4px; border-radius:3px; font-weight:bold; flex-shrink:0;';
        if (isLive) {
          badge.textContent = 'LIVE';
          badge.style.cssText += 'background:#e50914; color:#fff;';
        } else {
          badge.textContent = 'OFF';
          badge.style.cssText += 'background:#e1e4e6; color:#767c82;';
        }

        leftGroup.appendChild(badge);
        leftGroup.appendChild(nameSpan);
        row.appendChild(leftGroup);

        const rightGroup = document.createElement('div');
        rightGroup.style.cssText = 'display:flex; gap:4px; flex-shrink:0; margin-left:6px;';

        const btnFav = document.createElement('button');
        setText(btnFav, inFavorite ? 'popup.favOn' : 'popup.favOff');
        setMiniButtonStyle(btnFav, inFavorite ? '#e6a817' : '#bbb');
        btnFav.disabled = inFavorite;
        btnFav.addEventListener('click', () => {
          addToFavoriteRoot(channel, (added) => {
            if (!added) return;
            setText(btnFav, 'popup.favOn');
            btnFav.style.backgroundColor = '#e6a817';
            btnFav.disabled = true;
            refreshAll();
          });
        });

        const btnAdd = document.createElement('button');
        setText(btnAdd, inCurrent ? 'popup.added' : 'popup.watchAdd');
        setMiniButtonStyle(btnAdd, inCurrent ? '#bbb' : '#3B9ED6');
        btnAdd.disabled = inCurrent;
        btnAdd.addEventListener('click', () => {
          addToCurrentView(channel, (added) => {
            if (!added) return;
            setText(btnAdd, 'popup.added');
            btnAdd.style.backgroundColor = '#bbb';
            btnAdd.disabled = true;
            refreshAll();
          });
        });

        rightGroup.appendChild(btnFav);
        rightGroup.appendChild(btnAdd);
        row.appendChild(rightGroup);
        container.appendChild(row);
      });
    });
  });
}

// ── SOOP 팔로잉 목록 불러오기 이벤트 ──
// ── 사이트 접근 권한에 따라 불러오기 버튼 정하기 ──
// 권한이 없으면 로그인 여부를 판단할 수 없다(쿠키도 조회도 막힌다). 그때 로그인 확인을 돌리면
// "로그인이 필요합니다"가 잘못 뜨므로, 확인을 건너뛰고 버튼을 보이되 누를 수 없게 둔다.
export function applyFollowingSiteAccess(granted) {
  [btnLoadFollowing, btnLoadSoopFollowing, btnLoadTwitchFollowing].forEach(btn => {
    if (!btn) return;
    btn.disabled = !granted;
    if (!granted) btn.style.display = '';
  });

  if (granted) {
    checkLoginStatus();
    checkSoopLoginStatus();
    checkTwitchLoginStatus();
  } else {
    if (loginRequiredGuide) loginRequiredGuide.style.display = 'none';
    if (soopLoginRequiredGuide) soopLoginRequiredGuide.style.display = 'none';
    if (twitchLoginRequiredGuide) twitchLoginRequiredGuide.style.display = 'none';
  }
}

export function initSoopFollowingEvents(deps) {
  refreshAll = deps.refreshAll;

  if (linkGoSoopLogin) {
    linkGoSoopLogin.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.tabs.create({ url: 'https://www.sooplive.com' });
      window.close();
    });
  }

  if (!btnLoadSoopFollowing) return;
  btnLoadSoopFollowing.addEventListener('click', () => {
    soopFollowingSyncContainer.style.display = 'block';
    showListMessage(soopFollowingApiListDiv, '#666', 'popup.loadingSoop');

    chrome.runtime.sendMessage({ action: 'fetchFollowingList', platform: 'soop' }, (response) => {
      if (chrome.runtime.lastError) {
        showListMessage(soopFollowingApiListDiv, '#dc3545', 'popup.runtimeError', { msg: chrome.runtime.lastError.message });
        return;
      }
      if (!response?.success) {
        showListMessage(soopFollowingApiListDiv, '#dc3545', 'popup.loadFailedWith', { msg: response?.error || t('popup.unknownError') });
        return;
      }
      const streamerList = response.data?.data;
      if (!Array.isArray(streamerList)) {
        showListMessage(soopFollowingApiListDiv, '#dc3545', 'popup.badResponse');
        return;
      }
      renderStreamerList(soopFollowingApiListDiv, 'soop', streamerList.map(item => ({
        channelId: item.user_id, name: item.user_nick, isLive: item.is_live === true
      })));
    });
  });
}

// ── 트위치 팔로잉 목록 불러오기 이벤트 ──
export function initTwitchFollowingEvents(deps) {
  refreshAll = deps.refreshAll;

  if (linkGoTwitchLogin) {
    linkGoTwitchLogin.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.tabs.create({ url: 'https://www.twitch.tv' });
      window.close();
    });
  }

  if (!btnLoadTwitchFollowing) return;
  btnLoadTwitchFollowing.addEventListener('click', async () => {
    btnLoadTwitchFollowing.disabled = true;
    twitchFollowingSyncContainer.style.display = 'block';
    const showCount = count => showListMessage(twitchFollowingApiListDiv, '#666', 'popup.loadingTwitch', { count });

    try {
      showCount(0);
      const channels = await readTwitchFollowing(showCount);
      renderStreamerList(twitchFollowingApiListDiv, 'twitch', await Promise.all(channels.map(addLiveStatus)));
    } catch (error) {
      showErrorUI(error.message, twitchFollowingApiListDiv, 'https://www.twitch.tv', 'popup.openTwitchHome');
    } finally {
      btnLoadTwitchFollowing.disabled = false;
    }
  });
}

// ── 트위치 팔로잉 화면에서 채널 읽기 ──
// 화면을 팝업 뒤에 보이지 않게 띄운다. 읽는 일은 그 화면 안의 content.js가 하고, 여기서는 소식을 받는다.
// ⚠️ display:none이나 팝업 바깥 자리로 숨기지 않는다. 브라우저가 화면을 그리지 않아 채널이 더 나오지 않는다.
function readTwitchFollowing(onCount) {
  const SILENCE_LIMIT_MS = 15000;   // 로그인 화면으로 넘어가는 등 화면이 막히면 소식이 오지 않는다
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed; left:0; top:0; width:1600px; height:2400px; border:0; opacity:0; z-index:-1; pointer-events:none;';
    frame.src = TWITCH_FOLLOWING_PAGE_URL;

    let silenceTimer;
    let shownCount = 0;
    const finish = (settle, value) => {
      clearTimeout(silenceTimer);
      window.removeEventListener('message', onMessage);
      frame.remove();
      settle(value);
    };
    const waitForNext = () => {
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => finish(reject, new Error(t('popup.twitchFollowingFailed'))), SILENCE_LIMIT_MS);
    };
    const onMessage = ({ source, origin, data }) => {
      if (source !== frame.contentWindow || origin !== 'https://www.twitch.tv' || data?.type !== 'mv-twitch-following') return;
      if (data.failed) return finish(reject, new Error(t('popup.twitchFollowingFailed')));
      if (data.done) return finish(resolve, data.channels);
      waitForNext();
      if (data.channels.length !== shownCount) onCount(shownCount = data.channels.length);
    };

    window.addEventListener('message', onMessage);
    waitForNext();
    document.body.appendChild(frame);
  });
}

async function addLiveStatus(channel) {
  const status = await chrome.runtime.sendMessage({ action: 'fetchChannelLiveStatus', platform: 'twitch', channelId: channel.channelId });
  return { ...channel, isLive: status?.openLive === true };
}

// ── 치지직 팔로잉 목록 불러오기 이벤트 ──
export function initFollowingEvents(deps) {
  refreshAll = deps.refreshAll;

  if (linkGoLogin) {
    linkGoLogin.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.tabs.create({ url: 'https://chzzk.naver.com' });
      window.close();
    });
  }

  if (!btnLoadFollowing) return;
  btnLoadFollowing.addEventListener('click', () => {
    followingSyncContainer.style.display = 'block';
    showListMessage(followingApiListDiv, '#666', 'popup.loadingChzzk');

    chrome.runtime.sendMessage({ action: "fetchFollowingList", platform: 'chzzk' }, (response) => {
      if (chrome.runtime.lastError) {
        showErrorUI(t('popup.runtimeError', { msg: chrome.runtime.lastError.message }));
        return;
      }
      if (!response) {
        showErrorUI(t('popup.noResponse'));
        return;
      }
      if (!response.success) {
        const hint = response.httpStatus
          ? `HTTP ${response.httpStatus} — ${JSON.stringify(response.data).substring(0, 120)}`
          : (response.error || t('popup.unknownError'));
        showErrorUI(hint);
        return;
      }

      const data = response.data;
      if (!data?.content) {
        showErrorUI(t('popup.badResponseWith', { detail: JSON.stringify(data).substring(0, 200) }));
        return;
      }

      let followList = data.content.followingList
        || data.content.followings
        || data.content.data
        || data.content.list
        || data.content.channels
        || data.content.channelList;

      if (!Array.isArray(followList)) {
        followList = Object.values(data.content).find(v => Array.isArray(v));
      }
      if (!Array.isArray(followList) && Array.isArray(data.content)) {
        followList = data.content;
      }
      if (!Array.isArray(followList)) {
        showErrorUI(t('popup.listKeyFailed', { keys: Object.keys(data.content).join(', ') }));
        return;
      }

      renderFollowingApiList(followList);
    });
  });
}

// ── 오류 UI ──
// 자세한 내용(debugInfo)에는 서버가 돌려준 글이 섞이므로 HTML이 아니라 글자로만 넣는다
function showErrorUI(debugInfo, container = followingApiListDiv, homeUrl = 'https://chzzk.naver.com', homeKey = 'popup.openChzzkHome') {
  container.innerHTML = '';
  const box = document.createElement('div');
  box.style.cssText = 'text-align:center; padding:16px; font-size:12px; color:#555;';

  const title = document.createElement('p');
  title.style.cssText = 'color:#dc3545; font-weight:bold; margin-bottom:6px;';
  setText(title, 'popup.loadFailed');
  box.appendChild(title);

  const reason = document.createElement('p');
  reason.style.cssText = 'color:#999; font-size:11px; margin-bottom:8px;';
  setText(reason, 'popup.sessionExpired');
  box.appendChild(reason);

  if (debugInfo) {
    const detail = document.createElement('p');
    detail.style.cssText = 'color:#bbb; font-size:10px; word-break:break-all; margin-bottom:8px; text-align:left; background:#f5f5f5; padding:6px; border-radius:3px;';
    detail.textContent = debugInfo;
    box.appendChild(detail);
  }

  const link = document.createElement('a');
  link.href = homeUrl;
  link.target = '_blank';
  link.style.cssText = 'color:#3B9ED6; text-decoration:underline; font-weight:bold;';
  setText(link, homeKey);
  box.appendChild(link);

  container.appendChild(box);
}

// ── 팔로잉 목록 렌더링 ──
function renderFollowingApiList(followList) {
  followingApiListDiv.innerHTML = '';

  if (followList.length === 0) {
    showListMessage(followingApiListDiv, '#999', 'popup.noFollowing');
    return;
  }

  followList.sort((a, b) => {
    const aLive = a.openLive ?? a.streamer?.openLive ?? false;
    const bLive = b.openLive ?? b.streamer?.openLive ?? false;
    if (aLive !== bLive) return bLive ? 1 : -1;
    const aName = a.channelName ?? a.channel?.channelName ?? '';
    const bName = b.channelName ?? b.channel?.channelName ?? '';
    return aName.localeCompare(bName, 'ko');
  });

  const liveCount = followList.filter(item => item.streamer?.openLive).length;

  const header = document.createElement('div');
  header.style.cssText = 'padding:0 2px 6px; font-size:11px; color:#999; border-bottom:1px solid #eee; margin-bottom:2px;';
  setText(header, 'popup.followingSummary', { total: followList.length, live: liveCount });
  followingApiListDiv.appendChild(header);

  getCurrentViewList((currentList) => {
    getFavoriteTree((tree) => {
      const allFavKeys = collectAllChannelKeys(tree);

      followList.forEach(item => {
        const channelId   = item.channelId   ?? item.channel?.channelId;
        const channelName = item.channelName ?? item.channel?.channelName;
        const isLive      = item.openLive    ?? item.streamer?.openLive ?? false;
        if (!channelId || !channelName) return;

        const channel    = { channelId, name: channelName, platform: 'chzzk' };
        const key        = channelKey(channel);
        const inCurrent  = currentList.some(s => channelKey(s) === key);
        const inFavorite = allFavKeys.has(key);

        const row = document.createElement('div');
        row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:6px 2px; border-bottom:1px solid #f2f2f2; font-size:12px;';

        const leftGroup = document.createElement('div');
        leftGroup.style.cssText = 'display:flex; align-items:center; gap:5px; overflow:hidden; flex:1; min-width:0;';

        const nameSpan = document.createElement('span');
        nameSpan.style.cssText = 'font-weight:bold; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;';
        nameSpan.textContent = channelName;

        const badge = document.createElement('span');
        badge.style.cssText = 'font-size:9px; padding:1px 4px; border-radius:3px; font-weight:bold; flex-shrink:0;';
        if (isLive) {
          badge.textContent = 'LIVE';
          badge.style.cssText += 'background:#e50914; color:#fff;';
        } else {
          badge.textContent = 'OFF';
          badge.style.cssText += 'background:#e1e4e6; color:#767c82;';
        }

        leftGroup.appendChild(badge);
        leftGroup.appendChild(nameSpan);
        row.appendChild(leftGroup);

        const rightGroup = document.createElement('div');
        rightGroup.style.cssText = 'display:flex; gap:4px; flex-shrink:0; margin-left:6px;';

        const btnFav = document.createElement('button');
        setText(btnFav, inFavorite ? 'popup.favOn' : 'popup.favOff');
        setMiniButtonStyle(btnFav, inFavorite ? '#e6a817' : '#bbb');
        btnFav.disabled = inFavorite;
        btnFav.addEventListener('click', () => {
          addToFavoriteRoot(channel, (added) => {
            if (!added) return;
            setText(btnFav, 'popup.favOn');
            btnFav.style.backgroundColor = '#e6a817';
            btnFav.disabled = true;
            refreshAll();
          });
        });

        const btnAdd = document.createElement('button');
        setText(btnAdd, inCurrent ? 'popup.added' : 'popup.watchAdd');
        setMiniButtonStyle(btnAdd, inCurrent ? '#bbb' : '#3B9ED6');
        btnAdd.disabled = inCurrent;
        btnAdd.addEventListener('click', () => {
          addToCurrentView(channel, (added) => {
            if (!added) return;
            setText(btnAdd, 'popup.added');
            btnAdd.style.backgroundColor = '#bbb';
            btnAdd.disabled = true;
            refreshAll();
          });
        });

        rightGroup.appendChild(btnFav);
        rightGroup.appendChild(btnAdd);
        row.appendChild(rightGroup);
        followingApiListDiv.appendChild(row);
      });
    });
  });
}
