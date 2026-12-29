// ── 칸을 끌어 자리 옮기기 ──
//
// 방송 화면 위에서 누른 마우스는 방송 페이지가 먼저 가져가므로 우리에게 오지 않는다.
// 그래서 칸 전체가 아니라 조작 줄의 손잡이를 잡아야 끌기가 시작된다.
// 끌기가 시작되면 모든 방송 화면의 마우스 입력을 잠시 꺼서, 다른 칸 위를 지나가도
// 놓을 자리 표시가 끊기지 않게 한다.

import { stageEl } from './dom.js';
import { getCellBox } from './cell-boxes.js';
import {
  LAYOUT_MIN_PX, LAYOUT_CHAT_KEY, computeLayoutRects, swapLayoutChannels, moveLayoutChannel,
  moveLayoutChatToEnd, findLayoutChatEnd, firstChatRatio
} from './layout-tree.js';
import { getLayoutTree, commitLayout, getStageRect } from './layout-view.js';
import { t } from '../shared/i18n.js';

const DROP_EDGE_RATIO = 0.25;   // 칸 가장자리로 볼 범위 (나머지 가운데는 자리 교환)
const STAGE_END_PX    = 40;     // 대시보드의 왼쪽·오른쪽 끝으로 볼 범위 (채팅창만)
const DRAG_START_PX   = 5;      // 이만큼 움직여야 끌기로 본다

let draggingCell = false;   // 끄는 동안 이름표와 놓을 자리 표시가 칸을 가린다

export function isDraggingCell() {
  return draggingCell;
}

// ── 채팅창을 놓을 대시보드 끝 ──
// 끝에 놓으면 위아래 전체 높이를 차지한다. 이미 그 끝에 있으면 놓을 자리로 치지 않는다.
// 끝이 아니면 undefined를 돌려주어 칸을 기준으로 다시 찾게 한다.
function findStageEndDrop(x, y, stage, layoutTree) {
  if (y < 0 || y >= stage.h || x < 0 || x >= stage.w) return undefined;
  const end = x < STAGE_END_PX ? 'left' : x >= stage.w - STAGE_END_PX ? 'right' : null;
  if (!end) return undefined;
  if (findLayoutChatEnd(layoutTree) === end) return null;

  const w = stage.w * firstChatRatio(stage);
  return { cell: { x: end === 'left' ? 0 : stage.w - w, y: 0, w, h: stage.h }, side: 'stage-' + end, end };
}

// ── 마우스 위치로 놓을 자리 정하기 ──
function findDropTarget(clientX, clientY, sourceId) {
  const layoutTree = getLayoutTree();
  if (!layoutTree) return null;

  const stageBox = stageEl.getBoundingClientRect();
  const x = clientX - stageBox.left;
  const y = clientY - stageBox.top;

  // 칸의 가장자리와 겹치는 자리에서는 대시보드 끝이 이긴다
  if (sourceId === LAYOUT_CHAT_KEY) {
    const endDrop = findStageEndDrop(x, y, getStageRect(), layoutTree);
    if (endDrop !== undefined) return endDrop;
  }

  const { cells } = computeLayoutRects(layoutTree, getStageRect());
  const cell = cells.find(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h);
  if (!cell || cell.key === sourceId) return null;

  // 네 변까지의 거리를 비율로 재서 가장 가까운 변을 고른다.
  // 모서리에서는 더 가까운 쪽이 이긴다.
  const toLeft   = (x - cell.x) / cell.w;
  const toRight  = 1 - toLeft;
  const toTop    = (y - cell.y) / cell.h;
  const toBottom = 1 - toTop;

  const nearest = Math.min(toLeft, toRight, toTop, toBottom);
  let side = 'center';
  if (nearest < DROP_EDGE_RATIO) {
    if      (nearest === toLeft)  side = 'left';
    else if (nearest === toRight) side = 'right';
    else if (nearest === toTop)   side = 'top';
    else                          side = 'bottom';
  }

  // 쪼갠 결과가 최소 크기보다 작아지면 가장자리를 내주지 않는다.
  // 가운데(자리 교환)만 남으므로, 좁은 칸에 억지로 밀어 넣어 쓸 수 없는 칸이
  // 생기는 일이 없다.
  if (side !== 'center') {
    const half = (side === 'left' || side === 'right') ? cell.w / 2 : cell.h / 2;
    if (half < LAYOUT_MIN_PX) side = 'center';
  }

  return { cell, side };
}

// ── 놓을 자리 미리보기 ──
function updateDropIndicator(indicator, drop) {
  if (!drop) {
    indicator.style.display = 'none';
    return;
  }

  const { cell, side } = drop;
  let { x, y, w, h } = cell;

  if      (side === 'left')   { w = w / 2; }
  else if (side === 'right')  { x = x + w / 2; w = w / 2; }
  else if (side === 'top')    { h = h / 2; }
  else if (side === 'bottom') { y = y + h / 2; h = h / 2; }

  indicator.style.display = 'block';
  indicator.style.left   = x + 'px';
  indicator.style.top    = y + 'px';
  indicator.style.width  = w + 'px';
  indicator.style.height = h + 'px';
  indicator.classList.toggle('is-swap', side === 'center');
}

// ── 끌기 시작 ──
export function startCellDrag(e, sourceId) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();

  const startX = e.clientX;
  const startY = e.clientY;
  let dragging  = false;
  let drop      = null;
  let indicator = null;
  let ghost     = null;

  function begin() {
    dragging = true;
    draggingCell = true;

    // 방송 화면이 마우스를 가로채면 놓을 자리를 못 읽는다
    document.querySelectorAll('iframe').forEach(f => f.style.pointerEvents = 'none');
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';
    getCellBox(sourceId)?.classList.add('is-dragging');

    indicator = document.createElement('div');
    indicator.className = 'drop-indicator';
    indicator.style.display = 'none';
    stageEl.appendChild(indicator);

    ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    // 마우스를 따라다니는 이름표. 빈 칸과 채팅창은 끌 때의 표시 언어로 적는다
    const sourceBox = getCellBox(sourceId);
    if (sourceId === LAYOUT_CHAT_KEY) ghost.textContent = t('dash.chat');
    else ghost.textContent = sourceBox?.classList.contains('is-empty') ? t('dash.emptyCell') : (sourceBox?.dataset.name || '');
    document.body.appendChild(ghost);
  }

  function onMouseMove(mv) {
    if (!dragging) {
      if (Math.abs(mv.clientX - startX) < DRAG_START_PX
       && Math.abs(mv.clientY - startY) < DRAG_START_PX) return;
      begin();
    }
    ghost.style.left = (mv.clientX + 14) + 'px';
    ghost.style.top  = (mv.clientY + 14) + 'px';

    drop = findDropTarget(mv.clientX, mv.clientY, sourceId);
    updateDropIndicator(indicator, drop);
  }

  function cleanUp() {
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('keydown', onKeyDown);
    if (!dragging) return;
    draggingCell = false;

    indicator?.remove();
    ghost?.remove();
    getCellBox(sourceId)?.classList.remove('is-dragging');
    document.querySelectorAll('iframe').forEach(f => f.style.pointerEvents = '');
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  }

  function onMouseUp() {
    const applied = dragging && drop;
    const target  = drop;
    cleanUp();
    if (!applied) return;

    // 트리만 고치고 방송 화면 상자는 새 좌표로 옮겨질 뿐이라 영상이 끊기지 않는다
    const layoutTree = getLayoutTree();
    if (target.end) {
      commitLayout(moveLayoutChatToEnd(layoutTree, target.end, getStageRect()));
      return;
    }
    commitLayout(target.side === 'center'
      ? swapLayoutChannels(layoutTree, sourceId, target.cell.key)
      : moveLayoutChannel(layoutTree, sourceId, target.cell.key, target.side));
  }

  function onKeyDown(ke) {
    if (ke.key !== 'Escape') return;
    drop = null;
    cleanUp();
  }

  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('keydown', onKeyDown);
}
