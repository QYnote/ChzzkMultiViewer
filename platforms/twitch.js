// 트위치는 공식 재생기와 공식 채팅 화면을 띄운다. 팔로잉 · 생방송 여부 · 프로필 사진은 로그인하면 공식 조회로
// 알아내고, 로그인하지 않았으면 생방송 여부만 방송 미리보기 그림으로 짐작한다.

import { twitchGet, getTwitchUserId, TwitchLoggedOutError } from './twitch-auth.js';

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

  // data는 [{ channelId, name, isLive }]다
  async fetchFollowingList() {
    try {
      const query = [['user_id', await getTwitchUserId()]];
      const [channels, streams] = await Promise.all([
        getAllPages('channels/followed', query),
        getAllPages('streams/followed', query)
      ]);
      const liveIds = new Set(streams.map(s => s.user_id));
      const data = channels.map(c => ({
        channelId: c.broadcaster_login, name: c.broadcaster_name, isLive: liveIds.has(c.broadcaster_id)
      }));
      return { success: true, data };
    } catch (error) {
      if (error instanceof TwitchLoggedOutError) return { success: false, loggedOut: true };
      throw error;
    }
  },

  async fetchLiveStatus(channelId) {
    if (await getTwitchUserId()) return lookUpChannel(channelId);
    return { openLive: await guessLiveByPreview(channelId), channelImageUrl: null };
  }
};

// ── 목록 끝까지 받기 ── 한 번에 최대 100개씩 준다
async function getAllPages(path, query) {
  const items = [];
  let cursor;
  do {
    const page = await twitchGet(path, [...query, ['first', 100], ...(cursor ? [['after', cursor]] : [])]);
    items.push(...page.data);
    cursor = page.pagination?.cursor;
  } while (cursor);
  return items;
}

// ── 채널 상태 모아서 조회 ──
// 팝업은 채널마다 따로 물어 온다. 트위치는 1분에 받는 횟수를 제한하므로 잠깐 모아 100개씩 한 번에 묻는다.
const UNKNOWN = { openLive: null, channelImageUrl: null };
const LOOKUP_MAX = 100;
let lookup = null;

function lookUpChannel(channelId) {
  // 형식에 어긋난 값이 하나라도 섞이면 함께 물은 채널까지 모두 거절된다
  if (!/^[a-z0-9_]{1,25}$/.test(channelId)) return UNKNOWN;

  if (!lookup) {
    const batch = lookup = { ids: new Set() };
    batch.result = new Promise(resolve => setTimeout(resolve, 50)).then(() => {
      if (lookup === batch) lookup = null;
      return fetchChannels([...batch.ids]);
    });
  }
  const { ids, result } = lookup;
  ids.add(channelId);
  if (ids.size === LOOKUP_MAX) lookup = null;   // 가득 찼다. 다음 채널부터는 새로 모은다
  return result.then(found => found.get(channelId) ?? UNKNOWN);
}

// 없는 채널은 결과에 들어 있지 않다
async function fetchChannels(ids) {
  const [users, streams] = await Promise.all([
    twitchGet('users', ids.map(id => ['login', id])),
    twitchGet('streams', ids.map(id => ['user_login', id]))
  ]);
  const live = new Set(streams.data.map(s => s.user_login));
  return new Map(users.data.map(u => [u.login, { openLive: live.has(u.login), channelImageUrl: u.profile_image_url }]));
}

// ── 미리보기 그림으로 짐작하기 ──
// 방송 중이면 그림이 오고, 아니면 "그림 없음" 주소로 넘긴다. 넘기는 곳은 따라가지 않는다.
async function guessLiveByPreview(channelId) {
  const response = await fetch(`https://static-cdn.jtvnw.net/previews-ttv/live_user_${channelId}-80x45.jpg`, {
    method: 'HEAD', redirect: 'manual', cache: 'no-store'
  });
  if (response.type === 'opaqueredirect') return false;
  return response.ok ? true : null;
}

// ── 입력한 글에서 채널 ID 꺼내기 ──
// 채널 ID를 그대로 넣어도, 채널 주소를 통째로 넣어도 받는다. 읽을 수 없으면 null을 준다.
// 트위치는 대소문자를 가리지 않으므로 소문자로 맞춘다. 그래야 같은 채널이 두 번 담기지 않는다.
export function parseTwitchChannelId(text) {
  const value = String(text || '').trim();
  const address = value.match(/^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\/([^/?#]+)\/?(?:[?#].*)?$/i);
  const id = address ? address[1] : value;
  return /^[a-z0-9_]+$/i.test(id) ? id.toLowerCase() : null;
}
