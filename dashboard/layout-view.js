// ── 배치 반영 ──
//
// 지금 배치의 주인이다. 다른 파일은 새 배치를 계산해 넘기기만 하고,
// 화면에 반영하고 저장하고 지우는 일은 여기서 한다.
//
// 방송 화면 상자는 만들 때 한 번만 화면에 넣고, 그 뒤로는 위치와 크기만 바꾼다.
// 상자를 다른 부모 밑으로 옮기면 브라우저가 그 안의 방송을 버리고 다시 읽어들이기
// 때문이다. 자리만 옮기면 영상이 끊기지 않는다.

import { stageEl, emptyNotice } from './dom.js';
import { getCellBox, forEachChannelBox, forEachEmptyBox } from './cell-boxes.js';
import { isValidLayout, computeLayoutRects, resizeLayoutRatios } from './layout-tree.js';

const LAYOUT_HANDLE_PX = 8;               // 경계를 잡을 수 있는 두께

let layoutTree = null;                    // 지금 배치 트리

// 배치가 통째로 바뀔 때마다 부를 함수들. 빈 칸과 채팅창 쪽이 자기 상자를 트리에 맞추려고 넘겨준다.
const replacedListeners = [];

export function onLayoutReplaced(fn) {
  replacedListeners.push(fn);
}

export function getLayoutTree() {
  return layoutTree;
}

// ── 새 배치 받기 ──
// 칸이 남아 있으면 화면에 반영해 저장하고, 하나도 없으면 저장된 배치를 지우고 안내를 띄운다.
// 채널 칸을 모두 닫아도 빈 칸이 남아 있으면 안내를 띄우지 않는다. 안내가 빈 칸을 가린다.
export function commitLayout(tree) {
  layoutTree = tree;
  replacedListeners.forEach(fn => fn());
  if (layoutTree) {
    applyLayout();
    saveLayoutTree();
  } else {
    stageEl.querySelectorAll('.layout-handle').forEach(el => el.remove());
    chrome.storage.local.remove('dashboardLayoutTree');
  }
  emptyNotice.style.display = layoutTree ? 'none' : 'flex';
}

// ── 시청 목록이 비었을 때 화면만 비우기 ──
// 저장된 배치는 남겨 둔다. 다음에 채널이 들어오면 그 배치에 맞춰 넣는다.
export function resetLayoutView() {
  layoutTree = null;
  replacedListeners.forEach(fn => fn());
  stageEl.querySelectorAll('.layout-handle').forEach(el => el.remove());
}

// ── 배치 저장/읽기 ──
function saveLayoutTree() {
  if (!layoutTree) return;
  chrome.storage.local.set({ dashboardLayoutTree: layoutTree });
}

export function readLayoutTree(callback) {
  chrome.storage.local.get(['dashboardLayoutTree'], (result) => {
    const saved = result.dashboardLayoutTree;
    callback(isValidLayout(saved) ? saved : null);
  });
}

// ── 바탕 크기 ──
export function getStageRect() {
  return { x: 0, y: 0, w: stageEl.clientWidth, h: stageEl.clientHeight };
}

// ── 트리대로 상자와 경계를 배치 ──
function applyLayout() {
  if (!stageEl || !layoutTree) return;

  const rect = getStageRect();
  if (rect.w <= 0 || rect.h <= 0) return;

  const { cells, handles } = computeLayoutRects(layoutTree, rect);

  const placed = new Set();
  cells.forEach(cell => {
    const box = getCellBox(cell.key);
    if (!box) return;
    placed.add(cell.key);
    box.style.display = '';
    box.style.left   = cell.x + 'px';
    box.style.top    = cell.y + 'px';
    box.style.width  = cell.w + 'px';
    box.style.height = cell.h + 'px';
  });

  // 트리에 자리가 없는 상자는 숨긴다 (정상 상태에서는 생기지 않는다)
  const hideUnplaced = (box, key) => {
    if (!placed.has(key)) box.style.display = 'none';
  };
  forEachChannelBox(hideUnplaced);
  forEachEmptyBox(hideUnplaced);

  renderLayoutHandles(handles);
}

// ── 경계 다시 그리기 ──
// 경계는 끌 때마다 자리가 달라지므로 매번 새로 만든다. 개수가 적어 부담이 없다.
function renderLayoutHandles(handles) {
  stageEl.querySelectorAll('.layout-handle').forEach(el => el.remove());

  handles.forEach(handle => {
    const el = document.createElement('div');
    el.className = 'layout-handle ' + (handle.dir === 'row' ? 'is-vertical' : 'is-horizontal');

    if (handle.dir === 'row') {
      el.style.left   = (handle.x - LAYOUT_HANDLE_PX / 2) + 'px';
      el.style.top    = handle.y + 'px';
      el.style.width  = LAYOUT_HANDLE_PX + 'px';
      el.style.height = handle.len + 'px';
    } else {
      el.style.left   = handle.x + 'px';
      el.style.top    = (handle.y - LAYOUT_HANDLE_PX / 2) + 'px';
      el.style.width  = handle.len + 'px';
      el.style.height = LAYOUT_HANDLE_PX + 'px';
    }

    el.addEventListener('mousedown', (e) => startHandleDrag(e, handle));
    stageEl.appendChild(el);
  });
}

// ── 경계 끌기 ──
function startHandleDrag(e, handle) {
  if (e.button !== 0) return;
  e.preventDefault();

  const isRow       = handle.dir === 'row';
  const startPos    = isRow ? e.clientX : e.clientY;
  const startRatios = handle.node.ratios.slice();

  // 방송 화면 위로 마우스가 지나가면 그쪽이 입력을 가로채 드래그가 끊긴다.
  document.querySelectorAll('iframe').forEach(f => f.style.pointerEvents = 'none');
  document.body.style.cursor     = isRow ? 'col-resize' : 'row-resize';
  document.body.style.userSelect = 'none';

  function onMouseMove(mv) {
    const delta = (isRow ? mv.clientX : mv.clientY) - startPos;
    resizeLayoutRatios(handle.node, handle.index, startRatios, delta, handle.total);
    applyLayout();
  }

  function onMouseUp() {
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    document.querySelectorAll('iframe').forEach(f => f.style.pointerEvents = '');
    document.body.style.cursor     = '';
    document.body.style.userSelect = '';
    saveLayoutTree();
  }

  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', onMouseUp);
}

// ── 창 크기 변경 ──
// 비율은 그대로 두고 좌표만 다시 계산하므로 방송이 다시 읽히지 않는다.
export function initLayoutResize() {
  window.addEventListener('resize', applyLayout);
}
