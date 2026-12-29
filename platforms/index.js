// ── 플랫폼 어댑터 진입점 ──
// 어댑터를 찾는 함수 하나만 내놓는다. 각 어댑터는 이 함수를 거쳐서만 쓴다.

import { ChzzkAdapter } from './chzzk.js';
import { SoopAdapter } from './soop.js';
import { TwitchAdapter } from './twitch.js';

const PLATFORMS = {
  chzzk: ChzzkAdapter,
  soop: SoopAdapter,
  twitch: TwitchAdapter,
};

export function getPlatform(id) {
  return PLATFORMS[id] || PLATFORMS.chzzk;
}
