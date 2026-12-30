(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);

  // 트위치 팔로잉 화면은 방송 화면이 아니다. 채널만 읽고 아래 방송 처리는 하지 않는다.
  if (params.has('mv_follow')) {
    reportTwitchFollowing();
    return;
  }

  // 확장프로그램이 로드한 iframe에서만 동작
  if (!params.has('mv_ext')) return;

  // ── 방송 페이지가 열렸다고 알리기 ──
  // 대시보드는 이 알림이 정해진 시간 안에 오지 않는 칸을 막힌 칸으로 본다.
  // 칸이 막히면 브라우저가 대신 띄운 오류 페이지가 들어가 이 스크립트가 아예 돌지 않는다.
  window.parent.postMessage({ type: 'chzzk-mv-page-open' }, '*');

  // ── 딜레이 측정 ──
  let latencyTimer = null;

  function startLatencyReporting(v) {
    if (latencyTimer) return;
    latencyTimer = setInterval(() => {
      try {
        if (v.seekable.length > 0) {
          const liveEdge = v.seekable.end(v.seekable.length - 1);
          const latency  = liveEdge - v.currentTime;
          if (latency >= 0) {
            window.parent.postMessage({ type: 'chzzk-mv-latency', v: latency }, '*');
          }
        }
      } catch (e) {}
    }, 1000);
  }

  // ── 영상 하나를 맡을 때 하는 일 ──
  const guardedVideos = new WeakSet();

  function handleVideo(v) {
    if (guardedVideos.has(v) || isTwitchConfirming()) return;
    guardedVideos.add(v);

    // 소리 크기는 건드리지 않는다. 크기를 덮어쓰면 방송 페이지가 그 값을 채널별 상태로
    // 저장해, 다시 불러올 때 화면에 보이는 상태와 어긋난다. 음소거 여부만 정한다.
    //
    // 방송 화면을 읽을 때마다(대시보드 열기·칸 새로고침·자동 동기화) 소리 없이 시작한다.
    // 여러 칸의 소리가 한꺼번에 나지 않게 하려는 것이다. 사용자는 칸의 소리 버튼으로 칸마다 켠다.
    //
    // 치지직은 소리 버튼이 음소거 값을 바꾸므로 음소거 값을 직접 건다.
    // SOOP은 음소거 값을 직접 걸면 소리 버튼 모양이 따라오지 않아 사용자가 두 번 눌러야 풀린다.
    // 그래서 SOOP은 값을 건드리지 않고 SOOP 소리 버튼을 대신 눌러 SOOP이 스스로 끄게 한다.
    // 트위치는 치지직처럼 소리 버튼이 음소거 값을 따라온다.
    if (!isSoop) v.muted = true;

    // 딜레이는 재생이 시작된 뒤부터 잰다. 막 열린 순간은 재생 위치가 0이라
    // 방송 끝 지점과의 차이가 수십 초로 나오고, 대시보드가 그 값을 보고 칸을 쓸데없이 다시 읽는다.
    const onPlaying = () => {
      // 재생기가 준비되면서 자기가 기억한 소리 상태로 되돌릴 수 있어 재생 시작 때 한 번 더 건다
      if (isSoop) muteSoopByButton();
      else v.muted = true;
      if (!isTwitch) startLatencyReporting(v);   // 트위치의 딜레이는 content-twitch-main.js가 잰다
      setTimeout(triggerWideMode, 2000);
    };
    if (!v.paused && v.currentTime > 0) {
      onPlaying();
    } else {
      v.addEventListener('playing', onPlaying, { once: true });
    }
  }

  // ── 플랫폼 감지 ──
  const isSoop   = window.location.hostname === 'play.sooplive.com';
  const isTwitch = window.location.hostname === 'www.twitch.tv';

  // ── 대시보드의 지시 (SOOP) ──
  // 다른 사이트가 방송 화면을 끼워 넣고 흉내 낼 수 있으므로 이 확장의 대시보드가 보낸 것만 받는다.
  const dashboardOrigin = new URL(chrome.runtime.getURL('')).origin;

  window.addEventListener('message', (e) => {
    if (!isSoop || e.source !== window.parent || e.origin !== dashboardOrigin) return;
    if (e.data?.type === 'chzzk-mv-open-chat') openSoopChat(e.data.frameName);
    if (e.data?.type === 'chzzk-mv-catch-up') catchUpSoop();
  });

  // ── SOOP 채팅 열기 ──
  // SOOP 채팅 페이지는 방송 페이지가 열어 줘야 돌아서, 대시보드가 시키면 여기서 연다.
  function openSoopChat(frameName) {
    const [, channelId, broadcastNo] = window.location.pathname.match(/^\/([^/]+)\/(\d+)/) || [];
    if (!broadcastNo) return;

    // ⚠️ 채팅창 자리가 없거나 SOOP 페이지가 아니면 아래 window.open이 새 창을 띄운다.
    //    그런 자리는 주소를 읽을 때 오류가 나므로, 먼저 읽어 보고 오류가 나면 열지 않는다.
    try {
      void window.parent[frameName].location.href;
    } catch (err) {
      return;
    }
    window.open(`https://play.sooplive.com/${channelId}/${broadcastNo}?vtype=chat`, frameName);
  }

  // ── SOOP 따라잡기 ──
  // SOOP은 다시 읽으면 광고가 또 나오므로, 페이지는 그대로 두고 재생 위치만 앞으로 옮긴다.
  // ⚠️ 방송 끝(seekable)이 아니라 받아 둔 영상의 끝(buffered)을 기준으로 삼는다. 방송 끝은 아직
  //    받지 않았거나 실제로는 없는 자리일 수 있어, 그쪽으로 옮기면 재생이 멈춘다.
  const CATCH_UP_BEHIND   = 6;   // 받아 둔 끝에서 이만큼 앞(초). SOOP이 스스로 잡는 자리와 같다
  const CATCH_UP_MIN_GAIN = 3;   // 이보다 적게 당겨지면 옮기지 않는다(초)

  function catchUpSoop() {
    const v = document.getElementById('livePlayer');
    if (!v || v.paused || isAdPlaying() || v.buffered.length === 0) return;
    const last   = v.buffered.length - 1;
    const target = Math.max(v.buffered.end(last) - CATCH_UP_BEHIND, v.buffered.start(last));
    if (target - v.currentTime >= CATCH_UP_MIN_GAIN) v.currentTime = target;
  }

  // ── SOOP 정지 상태 알리기 ──
  // 정지하면 영상 신호가 끊긴다. 대시보드가 신호 없음으로 보고 다시 읽지 않도록 정지해 있는 동안 계속 알린다.
  // 비밀번호를 기다리거나 동시 시청 제한으로 멈춘 칸도 재생 버튼이 같은 모양이다.
  function reportSoopStopped() {
    if (!isSoop || !document.querySelector('#play.play')) return;
    window.parent.postMessage({ type: 'chzzk-mv-stopped' }, '*');
  }

  // ── 트위치 칸이 살아 있다고 알리기 ──
  // 재생 중이라면서 영상이 나아가지 않거나 연결 오류로 멈췄을 때만 알리지 않는다. 그러면 대시보드가 신호 없음으로
  // 보고 다시 읽는다. 연결 오류는 인터넷이 돌아와도 트위치가 스스로 잇지 못한다.
  // 정지했거나 시청 확인을 기다리거나 영상을 아직 불러오는 칸은 다시 읽어도 달라지지 않는다.
  let lastTwitchTime = -1;

  function reportTwitchAlive() {
    if (!isTwitch) return;
    const v = document.querySelector('video');
    const stalled = !!v && !v.paused && v.currentTime === lastTwitchTime;
    lastTwitchTime = v ? v.currentTime : -1;
    // 2000은 트위치가 정한 연결 오류 번호다. 구독자 전용 같은 다른 안내는 다시 읽어도 그대로라 가려낸다
    const gate = document.querySelector('[data-a-target="player-overlay-content-gate"]');
    const disconnected = !!gate && gate.textContent.includes('#2000');
    if (stalled || disconnected) return;
    window.parent.postMessage({ type: 'chzzk-mv-alive', needsConfirm: isTwitchConfirming() }, '*');
  }

  // ── 트위치 시청 확인 창 ──
  // 확인 창 뒤에서도 영상은 소리 없이 돌지만 넓은 화면 버튼이 없고, 사용자가 확인하면 트위치가 소리를 켠다.
  // 그래서 창이 떠 있는 동안은 영상에서 손을 떼고, 창이 사라지면 처음 나타난 영상처럼 다시 맡는다.
  function isTwitchConfirming() {
    return isTwitch && !!document.querySelector('[data-a-target="content-classification-gate-overlay"]');
  }

  function guardTwitchVideos() {
    if (!isTwitch) return;
    const videos = document.querySelectorAll('video');
    if (!isTwitchConfirming()) {
      videos.forEach(handleVideo);
      return;
    }
    videos.forEach(v => guardedVideos.delete(v));
    if (wideModeTimer) { clearInterval(wideModeTimer); wideModeTimer = null; }
    wideModeTriggered = false;
  }

  // ── SOOP 소리 버튼으로 음소거 ──
  // 이미 음소거 모양이면 누르지 않는다(누르면 도리어 켜진다). 버튼이 늦게 그려질 수 있어
  // 0.5초마다 몇 번 더 찾아본다.
  // ⚠️ SOOP은 음소거 여부를 채널 구분 없이 하나로 기억해, 다음에 여는 SOOP 페이지가
  //    그 값으로 시작한다. 대시보드 밖에서 나중에 여는 SOOP도 음소거로 시작할 수 있다.
  function muteSoopByButton(triesLeft = 10) {
    const btn = document.getElementById('btn_sound');
    if (!btn) {
      if (triesLeft > 0) setTimeout(() => muteSoopByButton(triesLeft - 1), 500);
      return;
    }
    if (!btn.classList.contains('mute')) btn.click();
  }

  // ── 넓은 화면 전환 ──
  let wideModeTriggered = false;

  function isWideMode() {
    if (isSoop) return document.body.classList.contains('screen_mode');
    if (isTwitch) return !!document.querySelector('.persistent-player--theatre');
    const layout = document.querySelector('#live_player_layout');
    return !!layout && layout.classList.contains('is_large');
  }

  function pressWide() {
    if (isSoop) {
      const btn = document.querySelector('.btn_screen_mode');
      if (btn) btn.click();
      return;
    }
    // 트위치 버튼의 설명은 표시 언어를 따라가지만 단축키(alt+t)는 늘 들어 있다
    const wideBtn = isTwitch
      ? document.querySelector('.player-controls button[aria-label*="alt+t" i]')
      : document.querySelector('[aria-label="넓은 화면"]');
    if (wideBtn) wideBtn.click();
  }

  let wideModeTimer = null;

  function triggerWideMode() {
    if (wideModeTriggered || isTwitchConfirming()) return;
    wideModeTriggered = true;

    // 즉시 판단하지 않음 — 새로고침 직후 렌더링 지연 대응
    let attempts = 0;
    wideModeTimer = setInterval(() => {
      if (isWideMode()) {
        clearInterval(wideModeTimer);
        wideModeTimer = null;
        collapseTwitchChat();
        window.parent.postMessage({ type: 'chzzk-mv-wide-done', success: true }, '*');
        return;
      }
      pressWide();
      if (++attempts >= 60) {
        clearInterval(wideModeTimer);
        wideModeTimer = null;
        window.parent.postMessage({ type: 'chzzk-mv-wide-done', success: false }, '*');
      }
    }, 300);
  }

  // ── 탭 복귀 시 와이드 모드 재시도 ──
  // 비활성 탭에서는 pressT()가 동작하지 않아 와이드 모드 전환이 실패할 수 있음
  // 탭으로 돌아왔을 때 와이드 모드가 안 된 상태면 다시 시도
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (!wideModeTriggered || isWideMode()) return;
    if (wideModeTimer) { clearInterval(wideModeTimer); wideModeTimer = null; }
    wideModeTriggered = false;
    triggerWideMode();
  });

  // ── 채팅 패널 접기 ──
  let chatCollapsed = false;

  function collapseChat() {
    if (isTwitch || chatCollapsed) return;
    const btn = document.querySelector('[aria-label="채팅 접기"]');
    if (!btn) return;
    chatCollapsed = true;
    btn.click();
  }

  // ── 트위치 채팅 접기 ──
  // 넓은 화면으로 바꾼 뒤에도 채팅은 옆에 남아 있어 따로 접는다. 같은 버튼이 펼치기도 하므로 펼쳐져 있을 때만 누른다.
  function collapseTwitchChat() {
    if (!isTwitch || !document.querySelector('.right-column:not(.right-column--collapsed)')) return;
    document.querySelector('[data-a-target="right-column__toggle-collapse-btn"]')?.click();
  }

  // ── SOOP 고화질 스트리머 연결 안내 팝업 자동 닫기 ──
  function dismissSoopAgentPopup() {
    if (!isSoop) return;
    const btn = document.querySelector('.no_agent_install');
    if (btn) btn.click();
  }

  // ── SOOP 채팅 영역 자동 닫기 ──
  function collapseSoopChat() {
    if (!isSoop) return;
    const area = document.querySelector('#chatting_area');
    if (!area || area.style.display === 'none') return;
    const btn = document.querySelector('#setbox_close a');
    if (!btn) return;
    // href="javascript:;" 클릭 시 CSP 위반 에러 방지: 클릭 전 href 제거
    btn.removeAttribute('href');
    btn.click();
  }

  // ── 광고 감지 + 스킵 ──
  let lastAdState = null;
  let adSkipAttempted = false;

  // SOOP의 건너뛰기 버튼은 광고가 없어도 숨은 채 늘 있으므로, 광고 동안에만 있는 광고 영상을 본다
  function isAdPlaying() {
    return isSoop
      ? !!document.getElementById('da_video')
      : !!document.querySelector('[data-role="skipInfo"]');
  }

  function reportAdState() {
    const isAd = isAdPlaying();
    if (isAd !== lastAdState) {
      lastAdState = isAd;
      if (!isAd) adSkipAttempted = false;
      try { window.parent.postMessage({ type: 'chzzk-mv-ad', isAd }, '*'); } catch (e) {}
    }
  }

  function skipAdIfPossible() {
    if (isSoop) {
      const btn = document.querySelector('#da_btn_skip.skip_on');
      const pressable = !!btn && btn.style.display !== 'none';
      // 광고가 연달아 나오면 광고 끝을 못 볼 수 있어, 버튼을 누를 수 없게 된 것으로도 다음 광고를 준비한다
      if (!pressable) adSkipAttempted = false;
      else if (!adSkipAttempted) {
        adSkipAttempted = true;
        btn.click();
      }
    } else {
      if (adSkipAttempted) return;
      const btn = document.querySelector('[data-role="skipBtn"]:not(.hide)');
      if (btn) {
        adSkipAttempted = true;
        btn.click();
      }
    }
  }

  // ── 통합 실행 ──
  function run() {
    document.querySelectorAll('video').forEach(handleVideo);
    collapseChat();
    dismissSoopAgentPopup();
    collapseSoopChat();
    reportAdState();
    skipAdIfPossible();
  }

  function init() {
    run();
    [300, 800, 1500, 3000].forEach(ms => setTimeout(run, ms));

    const observer = new MutationObserver(run);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 15000);

    // 광고는 칸이 열려 있는 동안 언제든 나오므로 위 감시가 끝난 뒤에도 계속 본다.
    // 광고가 끝난 것을 알아야 다음 광고를 다시 누를 수 있어, 상태 확인을 먼저 한다.
    setInterval(() => {
      reportAdState();
      skipAdIfPossible();
      reportSoopStopped();
      reportTwitchAlive();
      guardTwitchVideos();
    }, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ── 트위치 팔로잉 화면에 나온 채널 읽기 ──
  // 화면은 끝까지 내릴 때마다 채널을 조금씩 더 보여 준다. 더 나오지 않을 때까지 내리며 읽어 팝업에 알린다.
  function reportTwitchFollowing() {
    const popupOrigin = `chrome-extension://${chrome.runtime.id}`;
    if (window.location.ancestorOrigins?.[0] !== popupOrigin) return;

    const TICK_MS = 250;
    const DONE_TICKS = 5000 / TICK_MS;       // 이만큼 새 채널이 없으면 다 읽은 것으로 본다
    const GIVE_UP_TICKS = 25000 / TICK_MS;   // 이만큼 아무것도 나오지 않으면 읽지 못한 것으로 본다
    const channels = new Map();
    let quietTicks = 0;

    const timer = setInterval(() => {
      const before = channels.size;
      const cards = document.querySelectorAll('.channel-follow-listing--card');
      cards.forEach(card => {
        const link = card.querySelector('.user-card a[href^="/"]');
        const channelId = link?.getAttribute('href').split(/[/?]/)[1];
        if (channelId) channels.set(channelId.toLowerCase(), link.getAttribute('aria-label') || channelId);
      });
      cards[cards.length - 1]?.scrollIntoView({ block: 'end' });

      quietTicks = channels.size > before ? 0 : quietTicks + 1;
      const isEmpty = !channels.size && !!document.querySelector('[data-test-selector="no-follow-users"]');
      const failed = !channels.size && !isEmpty && quietTicks >= GIVE_UP_TICKS;
      const done = isEmpty || failed || (channels.size > 0 && quietTicks >= DONE_TICKS);
      if (done) clearInterval(timer);

      window.parent.postMessage({
        type: 'mv-twitch-following', done, failed,
        channels: [...channels].map(([channelId, name]) => ({ channelId, name }))
      }, popupOrigin);
    }, TICK_MS);
  }
})();
