// 팔로잉 · 생방송 여부 · 프로필 사진은 트위치 웹사이트가 스스로 쓰는 조회 주소에 묻는다.
// ⚠️ 트위치가 문서로 안내하지 않는 주소다. 셋이 한꺼번에 멈추면 여기부터 확인한다.
const QUERY_URL = 'https://gql.twitch.tv/gql';

// 트위치 웹사이트의 공개된 번호. 트위치 페이지를 여는 누구에게나 같고, 비밀 값이 아니다.
const WEB_CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';

export const TwitchAdapter = {
  id: 'twitch',

  buildStreamUrl(channelId) {
    return `https://www.twitch.tv/${channelId}?mv_ext=1`;
  },

  // 채팅만은 트위치가 다른 사이트에 넣으라고 내놓은 화면을 쓴다. parent에는 화면을 넣은 쪽의 주소를
  // 적어야 하고, 빠지면 열리지 않는다. darkpopout은 채팅을 어두운 화면으로 띄운다.
  buildChatSource(channelId) {
    return {
      url: `https://www.twitch.tv/embed/${channelId}/chat?parent=${chrome.runtime.id}&darkpopout`,
      openedByStream: false
    };
  },

  // 한 번에 100개씩 주므로 끝까지 이어서 받는다. data는 [{ channelId, name, isLive }]다
  async fetchFollowingList() {
    const cookie = await chrome.cookies.get({ url: 'https://www.twitch.tv/', name: 'auth-token' });
    if (!cookie) return { success: false };

    const channels = [];
    let after = null;
    do {
      const { response, data } = await askTwitch(`query($after: Cursor) {
        currentUser { follows(first: 100, after: $after) {
          pageInfo { hasNextPage }
          edges { cursor node { login displayName stream { type } } }
        } }
      }`, { after }, cookie.value);
      if (!response.ok) return { success: false, httpStatus: response.status };

      const follows = data?.currentUser?.follows;
      if (!follows) return { success: false };
      channels.push(...follows.edges.map(edge => edge.node).filter(Boolean));
      after = follows.pageInfo.hasNextPage ? follows.edges.at(-1)?.cursor : null;
    } while (after);

    return {
      success: true,
      data: channels.map(c => ({ channelId: c.login, name: c.displayName, isLive: isLive(c) }))
    };
  },

  async fetchLiveStatus(channelId) {
    const channel = await lookUpChannel(channelId);
    // 없는 채널도 방송 중이 아닌 것으로 본다
    return { openLive: isLive(channel), channelImageUrl: channel?.profileImageURL ?? null };
  }
};

function isLive(channel) {
  return channel?.stream?.type === 'live';
}

// ── 조회 보내기 ── token은 로그인 정보가 필요한 조회에만 준다
async function askTwitch(query, variables, token) {
  const headers = { 'Client-Id': WEB_CLIENT_ID, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `OAuth ${token}`;
  const response = await fetch(QUERY_URL, {
    method: 'POST', credentials: 'omit', headers, body: JSON.stringify({ query, variables })
  });
  let data = null;
  try { data = (await response.json()).data; } catch (e) {}
  return { response, data };
}

// ── 채널 상태 모아서 조회 ──
// 화면은 채널마다 따로 물어 온다. 잠깐 모아 한 번에 묻는다.
const LOOKUP_MAX = 100;
let lookup = null;

function lookUpChannel(channelId) {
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
  return result.then(found => found.get(channelId));
}

// 없는 채널은 결과에 들어 있지 않다
async function fetchChannels(logins) {
  const { response, data } = await askTwitch(`query($logins: [String!]!) {
    users(logins: $logins) { login profileImageURL(width: 300) stream { type } }
  }`, { logins });
  if (!Array.isArray(data?.users)) throw new Error(`트위치 조회 실패: HTTP ${response.status}`);
  return new Map(data.users.filter(Boolean).map(user => [user.login, user]));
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
