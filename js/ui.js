export class UI {
  constructor() {
    this.elGesture = document.getElementById('hud-gesture');
    this.elStatus = document.getElementById('hud-status');
    this.elFps = document.getElementById('hud-fps');
    this.elParticles = document.getElementById('hud-particles');
    this.elLoading = document.getElementById('loading');
    this.elError = document.getElementById('error-toast');
    this.elMouseHint = document.getElementById('mouse-hint');

    this.btnPause = document.getElementById('btn-pause');
    this.btnClear = document.getElementById('btn-clear');
    this.btnQuality = document.getElementById('btn-quality');
    this.btnOverlay = document.getElementById('btn-overlay');
  }

  hideLoading() {
    this.elLoading.style.display = 'none';
  }

  showError(msg) {
    this.elError.textContent = msg;
    this.elError.classList.remove('hidden');
    setTimeout(() => this.elError.classList.add('hidden'), 5000);
  }

  setGesture(label) {
    this.elGesture.textContent = `手势：${label || '—'}`;
  }

  setStatus(text) {
    this.elStatus.textContent = `状态：${text}`;
  }

  setFps(fps) {
    this.elFps.textContent = `FPS：${Math.round(fps)}`;
  }

  setParticles(count) {
    this.elParticles.textContent = `粒子：${count}`;
  }

  setPauseLabel(paused) {
    this.btnPause.textContent = paused ? '继续' : '暂停';
    this.btnPause.classList.toggle('active', paused);
  }

  setQualityLabel(q) {
    this.btnQuality.textContent = `画质：${q === 'high' ? '高' : '低'}`;
  }

  setOverlayLabel(visible) {
    this.btnOverlay.textContent = visible ? '隐藏关键点' : '显示关键点';
  }

  showMouseHint(show) {
    this.elMouseHint.style.display = show ? 'block' : 'none';
  }
}