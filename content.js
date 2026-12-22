(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);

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
    if (guardedVideos.has(v)) return;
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
    if (!isSoop) v.muted = true;

    // 딜레이는 재생이 시작된 뒤부터 잰다. 막 열린 순간은 재생 위치가 0이라
    // 방송 끝 지점과의 차이가 수십 초로 나오고, 대시보드가 그 값을 보고 칸을 쓸데없이 다시 읽는다.
    const onPlaying = () => {
      // 재생기가 준비되면서 자기가 기억한 소리 상태로 되돌릴 수 있어 재생 시작 때 한 번 더 건다
      if (isSoop) muteSoopByButton();
      else v.muted = true;
      startLatencyReporting(v);
      setTimeout(triggerWideMode, 2000);
    };
    if (!v.paused && v.currentTime > 0) {
      onPlaying();
    } else {
      v.addEventListener('playing', onPlaying, { once: true });
    }
  }

  // ── 플랫폼 감지 ──
  const isSoop = window.location.hostname === 'play.sooplive.com';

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
    const layout = document.querySelector('#live_player_layout');
    return !!layout && layout.classList.contains('is_large');
  }

  function pressWide() {
    if (isSoop) {
      const btn = document.querySelector('.btn_screen_mode');
      if (btn) btn.click();
      return;
    }
    const wideBtn = document.querySelector('[aria-label="넓은 화면"]');
    if (wideBtn) wideBtn.click();
  }

  let wideModeTimer = null;

  function triggerWideMode() {
    if (wideModeTriggered) return;
    wideModeTriggered = true;

    // 즉시 판단하지 않음 — 새로고침 직후 렌더링 지연 대응
    let attempts = 0;
    wideModeTimer = setInterval(() => {
      if (isWideMode()) {
        clearInterval(wideModeTimer);
        wideModeTimer = null;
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
    if (chatCollapsed) return;
    const btn = document.querySelector('[aria-label="채팅 접기"]');
    if (!btn) return;
    chatCollapsed = true;
    btn.click();
  }

  // ── SOOP 고화질 스트리머 연결 안내 팝업 자동 닫기 ──
  function dismissSoopAgentPopup() {
    if (!isSoop) return;
    const btn = document.querySelector('.no_agent_install');
    if (btn) btn.click();
  }

  // ── 치지직 광고차단 안내 창의 확인 누르기 ──
  // 창은 지우지 않고 버튼만 누른다. 지우면 치지직은 창이 떠 있는 줄 알고 방송을 멈춰 둘 수 있다.
  // 눌러도 닫히지 않으면 1초 간격으로 모두 5번까지만 누른다. 창이 닫히면 횟수를 처음부터 센다.
  const NOTICE_PRESS_LIMIT = 5;
  const NOTICE_PRESS_GAP   = 900; // 0.5초마다 도는 확인이 조금 일찍 돌아도 1초 간격이 지켜지게 1초보다 짧게 둔다
  let noticePresses   = 0;
  let noticePressedAt = 0;

  // 문구의 띄어쓰기와 조사가 자료마다 달라, 띄어쓰기를 빼고 꼭 들어가는 말만 본다
  function findAdblockNotice() {
    return [...document.querySelectorAll('[role="alertdialog"]')].find(el => {
      const text = el.textContent.replace(/\s/g, '');
      return text.includes('광고차단프로그램') && text.includes('사용중')
        && el.checkVisibility({ visibilityProperty: true });
    });
  }

  function confirmAdblockNotice() {
    if (isSoop) return;
    const notice = findAdblockNotice();
    if (!notice) {
      noticePresses = 0;
      noticePressedAt = 0;
      return;
    }
    if (noticePresses >= NOTICE_PRESS_LIMIT) return;
    if (Date.now() - noticePressedAt < NOTICE_PRESS_GAP) return;
    const btn = [...notice.querySelectorAll('button')].find(b => b.textContent.trim() === '확인');
    if (!btn) return;
    noticePresses++;
    noticePressedAt = Date.now();
    btn.click();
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

  function reportAdState() {
    const isAd = isSoop
      ? !!document.getElementById('da_btn_skip')
      : !!document.querySelector('[data-role="skipInfo"]');
    if (isAd !== lastAdState) {
      lastAdState = isAd;
      if (!isAd) adSkipAttempted = false;
      try { window.parent.postMessage({ type: 'chzzk-mv-ad', isAd }, '*'); } catch (e) {}
    }
  }

  function skipAdIfPossible() {
    if (adSkipAttempted) return;
    if (isSoop) {
      const btn = document.querySelector('#da_btn_skip.skip_on');
      if (btn && btn.style.display !== 'none') {
        adSkipAttempted = true;
        btn.click();
      }
    } else {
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

    setInterval(skipAdIfPossible, 500);
    setInterval(confirmAdblockNotice, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
