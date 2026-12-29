// 트위치는 공식 재생기와 공식 채팅 화면을 띄운다. 팔로잉 · 생방송 조회는 아직 없다.

export const TWITCH_PLAYER_ORIGIN = 'https://player.twitch.tv';

export const TwitchAdapter = {
  id: 'twitch',

  // parent에는 화면을 넣은 쪽의 주소를 적어야 한다. 빠지면 재생기도 채팅도 열리지 않는다.
  buildStreamUrl(channelId) {
    const params = new URLSearchParams({
      channel: channelId, parent: chrome.runtime.id, muted: 'true', autoplay: 'true'
    });
    return `${TWITCH_PLAYER_ORIGIN}/?${params}`;
  },

  // darkpopout은 채팅을 어두운 화면으로 띄운다
  buildChatSource(channelId) {
    return {
      url: `https://www.twitch.tv/embed/${channelId}/chat?parent=${chrome.runtime.id}&darkpopout`,
      openedByStream: false
    };
  },

  // 모른다는 뜻이다. 팝업은 방송 중 표시를 감춘 채로 둔다.
  async fetchLiveStatus() {
    return { openLive: null, channelImageUrl: null };
  }
};

// ── 입력한 글에서 채널 ID 꺼내기 ──
// 채널 ID를 그대로 넣어도, 채널 주소를 통째로 넣어도 받는다. 읽을 수 없으면 null을 준다.
// 트위치는 대소문자를 가리지 않으므로 소문자로 맞춘다. 그래야 같은 채널이 두 번 담기지 않는다.
export function parseTwitchChannelId(text) {
  const value = String(text || '').trim();
  const address = value.match(/^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\/([^/?#]+)\/?(?:[?#].*)?$/i);
  const id = address ? address[1] : value;
  return /^[a-z0-9_]+$/i.test(id) ? id.toLowerCase() : null;
}
