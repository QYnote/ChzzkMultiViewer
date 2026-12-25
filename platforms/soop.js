export const SoopAdapter = {
  id: 'soop',

  async fetchFollowingList() {
    const url = 'https://myapi.sooplive.com/api/favorite';
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Accept': 'application/json' }
    });
    const status = response.status;
    let data = null;
    try { data = await response.json(); } catch (e) {}
    if (!response.ok) return { success: false, httpStatus: status, data };
    if (!Array.isArray(data?.data)) return { success: false, data };
    return { success: true, data };
  },

  buildStreamUrl(channelId) {
    return `https://play.sooplive.com/${channelId}?mv_ext=1`;
  },

  // SOOP 채팅은 주소를 넣어 띄울 수 없고 방송 화면이 열어 줘야 한다. 여기서 주는 것은 그 전에
  // 자리를 잡아 둘 페이지다. 연 창이 없어 빈 채팅 화면만 나오지만, 방송 화면과 출처가 같아
  // 방송 화면이 그 자리에 채팅을 열 수 있다.
  buildChatSource(channelId) {
    return { url: `https://play.sooplive.com/${channelId}?vtype=chat`, openedByStream: true };
  },

  async fetchLiveStatus(channelId) {
    const url = `https://live.sooplive.com/afreeca/player_live_api.php?bjid=${channelId}`;
    const body = `bid=${channelId}&bno=&type=live&pwd=&player_type=html5&stream_type=common&quality=HD&mode=landing&from_api=0&is_revive=false`;
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body
    });
    if (!response.ok) return { openLive: null, channelImageUrl: null };
    const data = await response.json();
    const openLive = data?.CHANNEL?.RESULT === 1;
    const channelImageUrl = `https://stimg.sooplive.com/LOGO/${channelId.substring(0, 2)}/${channelId}/m/${channelId}.webp`;
    return { openLive, channelImageUrl };
  }
};
