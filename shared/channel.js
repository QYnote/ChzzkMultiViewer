// ── 채널 구별 ──
// 채널은 플랫폼과 채널 ID를 함께 봐야 구별된다. SOOP과 트위치는 ID가 같은 글자일 수 있다.
// 채널을 비교하거나 가리킬 때는 ID를 직접 쓰지 않고 이 열쇠를 쓴다.

// 플랫폼 없이 저장된 채널은 모두 치지직이다. SOOP은 처음부터 플랫폼과 함께 저장했다.
export function channelPlatform(channel) {
  return channel.platform || 'chzzk';
}

// 채널 하나를 가리키는 열쇠. 예: 'soop:abc'
export function channelKey(channel) {
  return `${channelPlatform(channel)}:${channel.channelId}`;
}
