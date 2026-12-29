// ── 배치 트리 (순수 계산, DOM을 건드리지 않는다) ──
//
// 화면은 칸을 재귀적으로 쪼개서 만든다. 칸은 네 종류다.
//   나눔 칸: { type:'split', dir:'row'|'col', ratios:[...], children:[...] }
//   방송 칸: { type:'cell', channelId:'...', platform:'...' }  — v3.4.0까지 저장한 것에는 platform이 없다
//   빈 칸:   { type:'empty', id:'empty:...' }
//   채팅창:  { type:'chat' }  — 많아야 하나
//
// dir 'row' 는 좌우로 나눈 것, 'col' 은 위아래로 나눈 것이다.
// ratios 는 합이 1인 비율이라 창 크기가 바뀌어도 배치가 그대로 유지된다.
//
// 방송 칸 · 빈 칸 · 채팅창은 더 쪼개지지 않는 끝 칸이다. 끝 칸은 열쇠 하나로 가리킨다.
// 방송 칸은 채널 열쇠(플랫폼 이름으로 시작), 빈 칸은 'empty:'로 시작하는 ID, 채팅창은 'chat:'이다.
// 'empty'나 'chat'이라는 플랫폼은 없으므로 서로 겹치지 않는다.

import { channelPlatform, channelKey } from '../shared/channel.js';

export const LAYOUT_MIN_PX = 80;    // 칸 하나가 가질 수 있는 최소 크기
const EMPTY_ID_PREFIX = 'empty:';
export const LAYOUT_CHAT_KEY = 'chat:';   // 채팅창을 가리키는 열쇠
const CHAT_FIRST_WIDTH_PX = 402;          // 채팅창의 처음 너비(테두리 포함). 대시보드 폭의 절반은 넘지 않는다

function makeLayoutCell(channel) {
  return { type: 'cell', channelId: channel.channelId, platform: channelPlatform(channel) };
}

function makeLayoutEmpty() {
  return { type: 'empty', id: EMPTY_ID_PREFIX + crypto.randomUUID() };
}

function isLayoutLeaf(node) {
  return node.type === 'cell' || node.type === 'empty' || node.type === 'chat';
}

function layoutLeafKey(node) {
  if (node.type === 'cell') return channelKey(node);
  return node.type === 'chat' ? LAYOUT_CHAT_KEY : node.id;
}

function makeLayoutSplit(dir, children, ratios) {
  return {
    type: 'split',
    dir,
    children,
    ratios: ratios || children.map(() => 1 / children.length)
  };
}

// ── 채널 수에 맞춘 자동 배치 ──
function createAutoLayout(channels) {
  if (channels.length === 0) return null;
  if (channels.length === 1) return makeLayoutCell(channels[0]);
  if (channels.length === 2) {
    return makeLayoutSplit('row', channels.map(makeLayoutCell));
  }
  if (channels.length === 3) {
    // 왼쪽에 위아래 둘, 오른쪽에 큰 칸 하나. 목록 첫 채널이 큰 칸을 차지한다.
    return makeLayoutSplit('row', [
      makeLayoutSplit('col', [makeLayoutCell(channels[1]), makeLayoutCell(channels[2])]),
      makeLayoutCell(channels[0])
    ], [0.35, 0.65]);
  }

  // 넷 이상은 정사각형에 가까운 균등 격자로 깐다.
  const cols = Math.ceil(Math.sqrt(channels.length));
  const rowNodes = [];
  for (let i = 0; i < channels.length; i += cols) {
    const slice = channels.slice(i, i + cols);
    rowNodes.push(slice.length === 1
      ? makeLayoutCell(slice[0])
      : makeLayoutSplit('row', slice.map(makeLayoutCell)));
  }
  return rowNodes.length === 1 ? rowNodes[0] : makeLayoutSplit('col', rowNodes);
}

// ── 저장된 값이 배치 트리 모양인지 확인 ──
// 저장소가 손상되었거나 옛 버전 값이 남아 있을 때 그대로 쓰면 화면이 깨진다.
export function isValidLayout(node) {
  return isValidLayoutNode(node) && countLayoutChats(node) <= 1;
}

function isValidLayoutNode(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'cell') {
    return typeof node.channelId === 'string' && node.channelId.length > 0
      && (node.platform === undefined || typeof node.platform === 'string');
  }
  if (node.type === 'empty') return typeof node.id === 'string' && node.id.startsWith(EMPTY_ID_PREFIX);
  if (node.type === 'chat') return true;
  if (node.type !== 'split') return false;
  if (node.dir !== 'row' && node.dir !== 'col') return false;
  if (!Array.isArray(node.children) || !Array.isArray(node.ratios)) return false;
  if (node.children.length < 2 || node.children.length !== node.ratios.length) return false;
  if (node.ratios.some(r => typeof r !== 'number' || !(r > 0))) return false;
  return node.children.every(isValidLayoutNode);
}

function countLayoutChats(node) {
  if (isLayoutLeaf(node)) return node.type === 'chat' ? 1 : 0;
  return node.children.reduce((sum, child) => sum + countLayoutChats(child), 0);
}

// ── 트리에 들어 있는 채널의 열쇠 목록 (빈 칸과 채팅창은 빼고) ──
function collectLayoutChannelKeys(node, out) {
  const result = out || [];
  if (!node || node.type === 'empty' || node.type === 'chat') return result;
  if (node.type === 'cell') { result.push(channelKey(node)); return result; }
  node.children.forEach(child => collectLayoutChannelKeys(child, result));
  return result;
}

// ── 트리에 들어 있는 빈 칸 ID 목록 ──
export function collectLayoutEmptyIds(node, out) {
  const result = out || [];
  if (!node || node.type === 'cell' || node.type === 'chat') return result;
  if (node.type === 'empty') { result.push(node.id); return result; }
  node.children.forEach(child => collectLayoutEmptyIds(child, result));
  return result;
}

// ── 열쇠로 끝 칸 찾기 ──
function findLayoutLeaf(node, key) {
  if (!node) return null;
  if (isLayoutLeaf(node)) return layoutLeafKey(node) === key ? node : null;
  for (const child of node.children) {
    const found = findLayoutLeaf(child, key);
    if (found) return found;
  }
  return null;
}

// ── 끝 칸 하나를 열쇠로 찾아 트리에서 빼기 ──
// 형제가 하나만 남으면 나눔 칸을 없애고 그 형제가 자리를 통째로 흡수한다.
export function removeLayoutChannel(node, key) {
  if (!node) return null;
  if (isLayoutLeaf(node)) return layoutLeafKey(node) === key ? null : node;

  const keptChildren = [];
  const keptRatios   = [];
  node.children.forEach((child, i) => {
    const next = removeLayoutChannel(child, key);
    if (next) { keptChildren.push(next); keptRatios.push(node.ratios[i]); }
  });

  if (keptChildren.length === 0) return null;
  if (keptChildren.length === 1) return keptChildren[0];

  const sum = keptRatios.reduce((a, b) => a + b, 0);
  return makeLayoutSplit(node.dir, keptChildren, keptRatios.map(r => r / sum));
}

// ── 특정 끝 칸을 다른 칸으로 갈아 끼우기 ──
function replaceLayoutCell(node, key, replacement) {
  if (!node) return null;
  if (isLayoutLeaf(node)) return layoutLeafKey(node) === key ? replacement : node;
  return makeLayoutSplit(
    node.dir,
    node.children.map(child => replaceLayoutCell(child, key, replacement)),
    node.ratios.slice()
  );
}

// ── 가장 넓은 칸 찾기 ──
// 새 칸을 넣으려고 쪼갤 칸을 고르는 데 쓴다. 채팅창은 저절로 쪼개지지 않으므로 뺀다.
function findWidestLayoutCell(node, stageRect) {
  const { cells } = computeLayoutRects(node, stageRect);
  let target = null;
  for (const cell of cells) {
    if (cell.node.type === 'chat') continue;
    if (!target || cell.w * cell.h > target.w * target.h) target = cell;
  }
  return target;
}

// ── 끝 칸 하나를 트리에 넣기 ──
// 가장 넓은 칸을 반으로 쪼갠다. 가로로 긴 칸은 좌우로, 세로로 긴 칸은 위아래로 자른다.
function insertLayoutLeaf(node, leaf, stageRect) {
  if (!node) return leaf;

  const target = findWidestLayoutCell(node, stageRect);
  if (!target) return leaf;

  const dir = target.w >= target.h ? 'row' : 'col';
  return replaceLayoutCell(node, target.key, makeLayoutSplit(dir, [target.node, leaf]));
}

// ── 채널 하나를 트리에 넣기 ──
function addLayoutChannel(node, channel, stageRect) {
  return insertLayoutLeaf(node, makeLayoutCell(channel), stageRect);
}

// ── 빈 칸 하나를 트리에 넣기 ──
// 쪼갠 절반이 최소 크기보다 작아지면 넣지 않고 null을 돌려준다.
export function addLayoutEmpty(node, stageRect) {
  if (!node) return null;

  const target = findWidestLayoutCell(node, stageRect);
  if (!target) return null;

  const half = target.w >= target.h ? target.w / 2 : target.h / 2;
  if (half < LAYOUT_MIN_PX) return null;

  return insertLayoutLeaf(node, makeLayoutEmpty(), stageRect);
}

// ── 빈 칸을 모두 빼기 ──
function removeLayoutEmpties(node) {
  let tree = node;
  collectLayoutEmptyIds(node).forEach(id => { tree = removeLayoutChannel(tree, id); });
  return tree;
}

// ── 채팅창 ──
export function hasLayoutChat(node) {
  return !!findLayoutLeaf(node, LAYOUT_CHAT_KEY);
}

export function removeLayoutChat(node) {
  return removeLayoutChannel(node, LAYOUT_CHAT_KEY);
}

// 채팅창의 처음 너비를 바탕 폭에 대한 비율로 돌려준다
export function firstChatRatio(stageRect) {
  return stageRect.w > 0 ? Math.min(CHAT_FIRST_WIDTH_PX / stageRect.w, 0.5) : 0.5;
}

// 채팅창을 대시보드의 왼쪽·오른쪽 끝에 전체 높이로 넣는다. 맨 바깥을 좌우로 나눠 넣으므로
// 나머지 칸은 배치를 지킨 채 함께 좁아진다.
// side — 'left' | 'right'
export function addLayoutChat(node, side, ratio) {
  if (!node) return null;
  const chat = { type: 'chat' };
  return side === 'left'
    ? makeLayoutSplit('row', [chat, node], [ratio, 1 - ratio])
    : makeLayoutSplit('row', [node, chat], [1 - ratio, ratio]);
}

// 채팅창이 전체 높이로 놓인 대시보드 끝 ('left' | 'right'). 그런 자리가 아니면 null.
// 바깥에서부터 좌우 나눔만 따라가 만난 끝 칸은 위아래로 잘린 적이 없다.
export function findLayoutChatEnd(node) {
  const endLeaf = (pick) => {
    let n = node;
    while (n?.type === 'split' && n.dir === 'row') n = pick(n.children);
    return n;
  };
  if (!node || isLayoutLeaf(node)) return null;
  if (endLeaf(c => c[0])?.type === 'chat') return 'left';
  if (endLeaf(c => c[c.length - 1])?.type === 'chat') return 'right';
  return null;
}

// 채팅창을 대시보드 끝으로 옮기기. 이미 그 끝에 전체 높이로 있으면 그대로 둔다.
export function moveLayoutChatToEnd(node, side, stageRect) {
  if (findLayoutChatEnd(node) === side) return node;
  const trimmed = removeLayoutChat(node);
  return trimmed ? addLayoutChat(trimmed, side, firstChatRatio(stageRect)) : node;
}

// ── 채널 칸 닫기 ──
// 채널 칸이 하나도 남지 않으면 보여 줄 채팅이 없으므로 채팅창도 뺀다. 빈 칸은 남는다.
export function closeLayoutChannel(node, key) {
  const tree = removeLayoutChannel(node, key);
  return collectLayoutChannelKeys(tree).length === 0 ? removeLayoutChat(tree) : tree;
}

// ── 들어 있는 채널이 같은지 (순서는 보지 않는다) ──
export function hasSameLayoutChannels(keysA, keysB) {
  return keysA.length === keysB.length && keysA.every(key => keysB.includes(key));
}

// ── 예전 배치의 방송 칸에 플랫폼 채우기 ──
// v3.4.0까지는 방송 칸에 채널 ID만 저장했다. SOOP 칸도 그렇게 들어 있어 치지직으로 볼 수 없으므로,
// 시청 목록에서 ID가 같은 채널을 앞에서부터 하나씩 짝짓는다.
const NO_MATCH_PLATFORM = 'unmatched';   // 짝이 없는 칸. 목록에 없는 채널이 되어 곧이어 배치에서 빠진다

function fillLayoutPlatforms(node, channels) {
  const taken = new Set();
  forEachLayoutCell(node, cell => { if (cell.platform) taken.add(channelKey(cell)); });

  const fill = (n) => {
    if (n.type === 'split') return makeLayoutSplit(n.dir, n.children.map(fill), n.ratios.slice());
    if (n.type !== 'cell' || n.platform) return n;
    const match = channels.find(c => c.channelId === n.channelId && !taken.has(channelKey(c)));
    if (!match) return { ...n, platform: NO_MATCH_PLATFORM };
    taken.add(channelKey(match));
    return makeLayoutCell(match);
  };
  return node ? fill(node) : node;
}

function forEachLayoutCell(node, fn) {
  if (!node) return;
  if (node.type === 'cell') fn(node);
  else if (node.type === 'split') node.children.forEach(child => forEachLayoutCell(child, fn));
}

// ── 시청 목록과 배치 맞추기 ──
// 목록이 배치와 다르면 빈 칸을 모두 없앤다. 그다음 목록에서 빠진 채널의 칸은 없애고,
// 칸이 없는 채널은 새로 넣는다. 채팅창은 목록과 상관없이 showChat대로 있거나 없게 맞춘다.
export function syncLayoutWithList(saved, channels, stageRect, showChat) {
  const node  = fillLayoutPlatforms(saved, channels);
  const cells = syncLayoutCells(showChat ? node : removeLayoutChat(node), channels, stageRect);
  if (!showChat || !cells || hasLayoutChat(cells)) return cells;

  // 남은 방송 칸이 없어 새로 깔았으면, 채팅창이 있던 대시보드 끝과 너비를 지킨다
  const end = findLayoutChatEnd(node);
  if (!end) return addLayoutChat(cells, 'right', firstChatRatio(stageRect));
  const chat = computeLayoutRects(node, { x: 0, y: 0, w: 1, h: 1 }).cells.find(c => c.key === LAYOUT_CHAT_KEY);
  return addLayoutChat(cells, end, chat.w);
}

function syncLayoutCells(node, channels, stageRect) {
  if (!node) return createAutoLayout(channels);

  const keys = channels.map(channelKey);
  let tree = hasSameLayoutChannels(collectLayoutChannelKeys(node), keys)
    ? node
    : removeLayoutEmpties(node);
  if (!tree) return createAutoLayout(channels);

  collectLayoutChannelKeys(tree).forEach(key => {
    if (!keys.includes(key)) tree = removeLayoutChannel(tree, key);
  });
  // 채팅창만 남았을 때도 새로 깐다
  if (collectLayoutChannelKeys(tree).length === 0) return createAutoLayout(channels);

  channels.forEach(channel => {
    if (!collectLayoutChannelKeys(tree).includes(channelKey(channel))) {
      tree = addLayoutChannel(tree, channel, stageRect);
    }
  });
  return tree;
}

// ── 두 끝 칸을 맞바꾸기 ──
// 배치 구조는 그대로 두고 어느 자리에 어느 칸이 들어가는지만 바꾼다.
export function swapLayoutChannels(node, idA, idB) {
  const leafA = findLayoutLeaf(node, idA);
  const leafB = findLayoutLeaf(node, idB);
  if (!leafA || !leafB) return node;

  function swap(n) {
    if (isLayoutLeaf(n)) {
      const key = layoutLeafKey(n);
      if (key === idA) return leafB;
      if (key === idB) return leafA;
      return n;
    }
    return makeLayoutSplit(n.dir, n.children.map(swap), n.ratios.slice());
  }
  return swap(node);
}

// ── 끝 칸을 다른 칸의 가장자리로 옮기기 ──
// 옮길 칸을 원래 자리에서 먼저 뺀 뒤(형제 칸이 그 자리를 흡수한다),
// 목적지 칸을 둘로 쪼개 그 안에 넣는다. 새로 쪼갠 두 칸은 반반으로 시작한다.
// side — 'left' | 'right' | 'top' | 'bottom'
export function moveLayoutChannel(node, sourceId, targetId, side) {
  if (!node || sourceId === targetId) return node;

  const sourceLeaf = findLayoutLeaf(node, sourceId);
  const targetLeaf = findLayoutLeaf(node, targetId);
  if (!sourceLeaf || !targetLeaf) return node;

  const trimmed = removeLayoutChannel(node, sourceId);
  if (!trimmed) return node;

  const dir     = (side === 'left' || side === 'right') ? 'row' : 'col';
  const isFirst = (side === 'left' || side === 'top');
  const children = isFirst
    ? [sourceLeaf, targetLeaf]
    : [targetLeaf, sourceLeaf];

  return replaceLayoutCell(trimmed, targetId, makeLayoutSplit(dir, children));
}

// ── 트리를 실제 좌표로 펼치기 ──
// cells   — 끝 칸의 자리 { key, node, x, y, w, h }. key는 끝 칸의 열쇠
// handles — 칸 사이 경계 { node, index, dir, x, y, len, total }
//           node/index 는 "어느 나눔 칸의 몇 번째 경계인지"로, 드래그할 때 쓴다.
export function computeLayoutRects(node, rect) {
  const out = { cells: [], handles: [] };
  walkLayout(node, rect, out);
  return out;
}

function walkLayout(node, rect, out) {
  if (!node) return;
  if (isLayoutLeaf(node)) {
    out.cells.push({ key: layoutLeafKey(node), node, x: rect.x, y: rect.y, w: rect.w, h: rect.h });
    return;
  }

  const isRow = node.dir === 'row';
  const total = isRow ? rect.w : rect.h;
  let offset = 0;

  node.children.forEach((child, i) => {
    const size = total * node.ratios[i];
    walkLayout(child, isRow
      ? { x: rect.x + offset, y: rect.y, w: size, h: rect.h }
      : { x: rect.x, y: rect.y + offset, w: rect.w, h: size }, out);

    offset += size;
    if (i < node.children.length - 1) {
      out.handles.push({
        node, index: i, dir: node.dir,
        x:   isRow ? rect.x + offset : rect.x,
        y:   isRow ? rect.y : rect.y + offset,
        len: isRow ? rect.h : rect.w,
        total
      });
    }
  });
}

// ── 경계를 끌었을 때 비율 다시 계산 ──
// 경계 양쪽 두 칸만 서로 주고받는다. 나머지 칸은 건드리지 않는다.
// 어느 쪽도 최소 크기보다 작아지지 않도록 이동량을 잘라낸다.
export function resizeLayoutRatios(node, index, startRatios, deltaPx, total) {
  const before = startRatios[index];
  const after  = startRatios[index + 1];

  const minRatio = total > 0 ? LAYOUT_MIN_PX / total : 0;
  const lower = -(before - minRatio);
  const upper = after - minRatio;
  if (upper < lower) return;   // 둘 다 최소 크기라 더 조절할 수 없다

  const delta = Math.max(lower, Math.min(upper, total > 0 ? deltaPx / total : 0));

  node.ratios = startRatios.slice();
  node.ratios[index]     = before + delta;
  node.ratios[index + 1] = after  - delta;
}
