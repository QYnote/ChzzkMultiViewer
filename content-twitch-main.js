(function () {
  // 대시보드가 띄운 트위치 방송 화면에서만 동작한다
  const dashboardOrigin = window.location.ancestorOrigins[0];
  if (!dashboardOrigin?.startsWith('chrome-extension://')) return;
  if (!new URLSearchParams(window.location.search).has('mv_ext')) return;

  // ── 트위치 페이지의 재생기 찾기 ──
  // 영상 요소만 보아서는 딜레이를 알 수 없다. 페이지가 화면을 만들며 영상을 감싼 요소에 달아 둔 정보(React)를
  // 위로 따라 올라가면 재생기가 나온다.
  // ⚠️ 트위치 문서에 없는 것이라 예고 없이 바뀔 수 있다. 딜레이 표시와 따라잡기가 함께 멈추면 여기부터 확인한다.
  function findPlayer(video) {
    const findKey = (el) => Object.keys(el).find(name => name.startsWith('__reactFiber$'));
    let el = video;
    while (el && !findKey(el)) el = el.parentElement;
    for (let node = el?.[findKey(el)]; node; node = node.return) {
      const player = node.memoizedProps?.mediaPlayerInstance;
      if (typeof player?.getLiveLatency === 'function') return player;
    }
    return null;
  }

  function findPlaying() {
    const video = document.querySelector('video');
    if (!video || video.paused) return null;
    return findPlayer(video);
  }

  // ── 딜레이 알리기 ──
  let lastLatency = null;

  setInterval(() => {
    const latency = findPlaying()?.getLiveLatency();
    // 값이 새로 들어올 때만 알린다. 광고처럼 방송이 아닌 것이 나오는 동안의 값은 믿을 수 없다.
    if (!(latency > 0) || latency === lastLatency) return;
    lastLatency = latency;
    judgeCatchUp(latency);
    window.parent.postMessage({ type: 'chzzk-mv-latency', v: latency }, dashboardOrigin);
  }, 1000);

  // ── 따라잡기 ──
  // 잠깐 멈췄다가 재생하면 트위치가 스스로 방송 끝 쪽에서 다시 시작한다. 페이지를 다시 읽지 않는다.
  const SETTLE_MS = 6000;   // 따라잡은 결과를 재기까지 기다리는 시간
  const MIN_GAIN  = 3;      // 따라잡아서 이만큼(초)도 줄지 않으면 원래 딜레이가 긴 방송이다

  let caughtUp = null;      // 따라잡은 시각과 그때의 딜레이 { at, from }. 결과를 재면 비운다
  let floor    = null;      // 더 줄지 않는 딜레이(초)

  function judgeCatchUp(latency) {
    if (!caughtUp || Date.now() - caughtUp.at < SETTLE_MS) return;
    floor = caughtUp.from - latency <= MIN_GAIN ? latency : null;
    caughtUp = null;
  }

  function catchUp() {
    const player = findPlaying();
    if (!player || lastLatency === null || caughtUp) return;
    if (floor !== null && lastLatency <= floor + MIN_GAIN) return;
    caughtUp = { at: Date.now(), from: lastLatency };
    player.pause();
    setTimeout(() => player.play(), 300);
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== dashboardOrigin) return;
    if (e.data?.type === 'chzzk-mv-catch-up') catchUp();
  });
})();
