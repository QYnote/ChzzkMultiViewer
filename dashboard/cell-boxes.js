// ── 칸 상자 목록 ──
// 방송 칸 · 빈 칸 · 채팅창 상자 목록의 주인이다. 다른 파일은 아래 함수로만 넣고 빼고 찾는다.
// 상자를 화면에 붙이고 떼는 일은 상자를 만든 쪽이 한다.

const channelBoxes = new Map();   // 채널 ID → 방송 화면 상자
const emptyBoxes   = new Map();   // 빈 칸 ID → 빈 칸 상자
const chatBoxes    = new Map();   // 채팅창 열쇠 → 채팅창 상자. 많아야 하나다

// ── 방송 칸 ──
export function setChannelBox(channelId, box) {
  channelBoxes.set(channelId, box);
}

export function getChannelBox(channelId) {
  return channelBoxes.get(channelId);
}

export function deleteChannelBox(channelId) {
  channelBoxes.delete(channelId);
}

export function forEachChannelBox(fn) {
  channelBoxes.forEach(fn);
}

export function channelBoxCount() {
  return channelBoxes.size;
}

// ── 빈 칸 ──
export function setEmptyBox(emptyId, box) {
  emptyBoxes.set(emptyId, box);
}

export function hasEmptyBox(emptyId) {
  return emptyBoxes.has(emptyId);
}

export function deleteEmptyBox(emptyId) {
  emptyBoxes.delete(emptyId);
}

export function forEachEmptyBox(fn) {
  emptyBoxes.forEach(fn);
}

// ── 채팅창 ──
export function setChatBox(key, box) {
  chatBoxes.set(key, box);
}

export function deleteChatBox(key) {
  chatBoxes.delete(key);
}

// ── 끝 칸 열쇠로 상자 찾기 (방송 칸 · 빈 칸 · 채팅창 가리지 않고) ──
export function getCellBox(key) {
  return channelBoxes.get(key) || emptyBoxes.get(key) || chatBoxes.get(key);
}

// ── 어느 칸에서 온 소식인지 찾기 ──
export function findChannelBoxByWindow(source) {
  for (const box of channelBoxes.values()) {
    if (box._iframe?.contentWindow === source) return box;
  }
  return null;
}
