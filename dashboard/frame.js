// ── 방송 화면 ──
// 칸 안에 띄울 방송 화면(iframe)을 만들고 주소를 정한다.

import { getPlatform } from '../platforms/index.js';

export function buildIframeSrc(iframe) {
  return getPlatform(iframe.dataset.platform).buildStreamUrl(iframe.dataset.channelId);
}

export function createIframe(channelId, platform) {
  const iframe = document.createElement('iframe');
  iframe.dataset.channelId = channelId;
  iframe.dataset.platform = platform || 'chzzk';
  iframe.src = buildIframeSrc(iframe);
  iframe.setAttribute('allowfullscreen', '');
  iframe.setAttribute('allow', 'autoplay; encrypted-media');
  return iframe;
}
