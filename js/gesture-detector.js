const WRIST = 0;
const THUMB_TIP = 4, THUMB_MCP = 3, THUMB_IP = 2;
const INDEX_TIP = 8, INDEX_PIP = 7, INDEX_MCP = 5;
const MIDDLE_TIP = 12, MIDDLE_PIP = 11, MIDDLE_MCP = 9;
const RING_TIP = 16, RING_PIP = 15, RING_MCP = 13;
const PINKY_TIP = 20, PINKY_PIP = 19, PINKY_MCP = 17;

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

function angle(a, b, c) {
  const abx = a.x - b.x, aby = a.y - b.y, abz = (a.z || 0) - (b.z || 0);
  const cbx = c.x - b.x, cby = c.y - b.y, cbz = (c.z || 0) - (b.z || 0);
  const dot = abx * cbx + aby * cby + abz * cbz;
  const mag = Math.hypot(abx, aby, abz) * Math.hypot(cbx, cby, cbz);
  if (mag < 1e-6) return 0;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag)));
}

function isFingerExtended(lm, tipIdx, pipIdx, mcpIdx) {
  const wrist = lm[WRIST];
  const tip = lm[tipIdx];
  const pip = lm[pipIdx];
  const tipToWrist = dist(tip, wrist);
  const pipToWrist = dist(pip, wrist);
  const angleStraight = angle(lm[mcpIdx], lm[pipIdx], lm[tipIdx]);
  return tipToWrist > pipToWrist * 1.08 && angleStraight > 2.35;
}

function isThumbExtended(lm) {
  const tip = lm[THUMB_TIP];
  const ip = lm[THUMB_IP];
  const mcp = lm[THUMB_MCP];
  const wrist = lm[WRIST];
  return dist(tip, wrist) > dist(ip, wrist) * 1.08 && dist(tip, mcp) > dist(ip, mcp) * 1.04;
}

export class GestureDetector {
  constructor() {
    this.smoothLandmarks = null;
  }

  _smooth(landmarksList) {
    if (!this.smoothLandmarks || this.smoothLandmarks.length !== landmarksList.length) {
      this.smoothLandmarks = landmarksList.map(lm => lm.map(p => ({ x: p.x, y: p.y, z: p.z || 0 })));
      return this.smoothLandmarks;
    }
    const alpha = 0.22;
    for (let h = 0; h < landmarksList.length; h++) {
      for (let i = 0; i < landmarksList[h].length; i++) {
        const cur = landmarksList[h][i];
        const prev = this.smoothLandmarks[h][i];
        prev.x = prev.x * (1 - alpha) + cur.x * alpha;
        prev.y = prev.y * (1 - alpha) + cur.y * alpha;
        prev.z = prev.z * (1 - alpha) + (cur.z || 0) * alpha;
      }
    }
    return this.smoothLandmarks;
  }

  detect(landmarksList) {
    if (!landmarksList || landmarksList.length === 0) {
      this.smoothLandmarks = null;
      return null;
    }
    const lmList = this._smooth(landmarksList);
    for (let h = 0; h < lmList.length; h++) {
      const res = this._detectSingle(lmList[h]);
      if (res) return res;
    }
    return null;
  }

  _detectSingle(lm) {
    const wrist = lm[WRIST];
    const palmLen = dist(wrist, lm[MIDDLE_MCP]);
    if (palmLen < 0.02) return null;

    const thumbExt = isThumbExtended(lm);
    const indexExt = isFingerExtended(lm, INDEX_TIP, INDEX_PIP, INDEX_MCP);
    const middleExt = isFingerExtended(lm, MIDDLE_TIP, MIDDLE_PIP, MIDDLE_MCP);
    const ringExt = isFingerExtended(lm, RING_TIP, RING_PIP, RING_MCP);
    const pinkyExt = isFingerExtended(lm, PINKY_TIP, PINKY_PIP, PINKY_MCP);
    const extCount = [indexExt, middleExt, ringExt, pinkyExt].filter(Boolean).length;

    // 🫰比心 优先级1
    const thumbIndexDist = dist(lm[THUMB_TIP], lm[INDEX_TIP]);
    const heartAngle = angle(lm[THUMB_TIP], lm[INDEX_MCP], lm[INDEX_TIP]);
    if (
      thumbIndexDist < palmLen * 0.38 &&
      !middleExt && !ringExt && !pinkyExt &&
      heartAngle < 1.4
    ) {
      const mid = {
        x: (lm[THUMB_TIP].x + lm[INDEX_TIP].x) / 2,
        y: (lm[THUMB_TIP].y + lm[INDEX_TIP].y) / 2,
        z: ((lm[THUMB_TIP].z || 0) + (lm[INDEX_TIP].z || 0)) / 2,
      };
      return { gesture: 'heart', tipPos: mid };
    }

    // ⭕OK圆圈手势【新增】拇指食指靠近形成圆圈；中指、无名指、小指伸直
    const okThumbIndexDist = dist(lm[THUMB_TIP], lm[INDEX_TIP]);
    if(
      okThumbIndexDist < palmLen * 0.32
      && middleExt
      && ringExt
      && pinkyExt
    ){
      const mid = {
        x: (lm[THUMB_TIP].x + lm[INDEX_TIP].x)/2,
        y: (lm[THUMB_TIP].y + lm[INDEX_TIP].y)/2,
        z: ((lm[THUMB_TIP].z||0)+(lm[INDEX_TIP].z||0))/2
      };
      return { gesture:'ok_circle', tipPos:mid };
    }

    // 🖐张开手
    if (thumbExt && extCount >= 4) {
      const tips = [lm[THUMB_TIP], lm[INDEX_TIP], lm[MIDDLE_TIP], lm[RING_TIP], lm[PINKY_TIP]];
      let maxDist = 0;
      for (let i = 0; i < tips.length; i++) {
        for (let j = i + 1; j < tips.length; j++) {
          maxDist = Math.max(maxDist, dist(tips[i], tips[j]));
        }
      }
      if (maxDist > palmLen * 0.88) {
        return { gesture: 'open_palm', tipPos: this._handCenter(lm) };
      }
    }

    // ✊握拳放到最后
    if (!indexExt && !middleExt && !ringExt && !pinkyExt) {
      return { gesture: 'fist', tipPos: this._handCenter(lm) };
    }

    return null;
  }

  _handCenter(lm) {
    return {
      x: (lm[WRIST].x + lm[MIDDLE_MCP].x) / 2,
      y: (lm[WRIST].y + lm[MIDDLE_MCP].y) / 2,
      z: ((lm[WRIST].z || 0) + (lm[MIDDLE_MCP].z || 0)) / 2,
    };
  }
}