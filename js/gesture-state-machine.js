const GESTURE_CONFIG = {
  heart:     { priority: 1, confirmFrames: 6, cooldown: 2600, label: '比心 🫰' },
  open_palm: { priority: 2, confirmFrames: 3, cooldown: 1800, label: '张开手 🖐' },
  fist:      { priority: 3, confirmFrames: 4, cooldown: 0,    label: '握拳 ✊' },
};

export class GestureStateMachine {
  constructor() {
    this.currentGesture = null;
    this.candidate = null;
    this.candidateCount = 0;
    this.lastTriggerTime = {};
    this.stopped = false;
    this.stopEnterTime = 0;
    this.nonFistFrames = 0;
    this.autoFireTimer = 0;
    this.autoFireInterval = 5000;
  }

  update(detected, now) {
    if (this.stopped) {
      if (detected && detected.gesture !== 'fist') {
        this.nonFistFrames++;
        if (this.nonFistFrames >= 12) {
          this.stopped = false;
          this.nonFistFrames = 0;
        }
      } else {
        this.nonFistFrames = 0;
      }
      if (now - this.stopEnterTime > 2500 && !detected) {
        this.stopped = false;
      }
      if (this.stopped) {
        this.currentGesture = 'fist';
        return null;
      }
    }

    if (!detected) {
      this.candidate = null;
      this.candidateCount = 0;
      this.currentGesture = null;
      if (now - this.autoFireTimer > this.autoFireInterval) {
        this.autoFireTimer = now;
        return { type: 'auto', tipPos: { x: (Math.random() - 0.5) * 2, y: 0.3 + Math.random() * 0.5 } };
      }
      return null;
    }

    const g = detected.gesture;
    const cfg = GESTURE_CONFIG[g];
    if (!cfg) return null;

    if (this.candidate === g) {
      this.candidateCount++;
    } else {
      this.candidate = g;
      this.candidateCount = 1;
    }

    if (this.candidateCount < cfg.confirmFrames) return null;
    this.currentGesture = g;

    if (g === 'fist') {
      if (!this.stopped) {
        this.stopped = true;
        this.stopEnterTime = now;
      }
      return { type: 'fist', tipPos: detected.tipPos };
    }

    const last = this.lastTriggerTime[g] || 0;
    if (now - last < cfg.cooldown) return null;
    this.lastTriggerTime[g] = now;
    return { type: g, tipPos: detected.tipPos };
  }

  reset() {
    this.candidate = null;
    this.candidateCount = 0;
    this.stopped = false;
    this.nonFistFrames = 0;
  }
}