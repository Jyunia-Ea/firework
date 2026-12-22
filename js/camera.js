export class CameraManager {
  constructor(videoEl, canvasEl) {
    this.video = videoEl;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.stream = null;
    this.handLandmarker = null;
    this.running = false;
    this.lastVideoTime = -1;
  }

  async init() {
    // 1. 加载 MediaPipe 模型
    const { HandLandmarker, FilesetResolver } = window.__MP;
    const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdmirror.com/npm/@mediapipe/tasks-vision@0.10.3/wasm'
    );
    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: './libs/hand_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
      // =========修改这里，提高置信度=========
      minHandDetectionConfidence: 0.65,
      minHandPresenceConfidence: 0.65,
      minTrackingConfidence: 0.65,
    });


    // 2. 打开摄像头
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false,
    });
    this.video.srcObject = this.stream;
    await this.video.play();

    // 3. 设置叠加画布尺寸
    this.canvas.width = this.video.videoWidth || 640;
    this.canvas.height = this.video.videoHeight || 480;

    this.running = true;
  }

  // 每帧调用，返回 landmarks 数组或 null
  detect() {
    if (!this.running || !this.handLandmarker) return null;
    if (this.video.readyState < 2) return null;
    if (this.video.currentTime === this.lastVideoTime) return null;
    this.lastVideoTime = this.video.currentTime;

    const results = this.handLandmarker.detectForVideo(this.video, performance.now());
    if (results.landmarks && results.landmarks.length > 0) {
      return results.landmarks;
    }
    return null;
  }

  // 绘制关键点叠加
  drawOverlay(landmarksList) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!landmarksList) return;

    const connections = [
      [0,1],[1,2],[2,3],[3,4],       // 拇指
      [0,5],[5,6],[6,7],[7,8],       // 食指
      [0,9],[9,10],[10,11],[11,12],  // 中指
      [0,13],[13,14],[14,15],[15,16],// 无名指
      [0,17],[17,18],[18,19],[19,20],// 小指
      [5,9],[9,13],[13,17],          // 掌骨
    ];

    for (const lm of landmarksList) {
      // 连线
      ctx.strokeStyle = 'rgba(125, 249, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [a, b] of connections) {
        ctx.moveTo(lm[a].x * w, lm[a].y * h);
        ctx.lineTo(lm[b].x * w, lm[b].y * h);
      }
      ctx.stroke();

      // 关键点
      for (let i = 0; i < lm.length; i++) {
        const p = lm[i];
        ctx.fillStyle = i === 8 ? '#ff6b6b' : 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, i === 8 ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  stop() {
    this.running = false;
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    if (this.handLandmarker) {
      this.handLandmarker.close();
      this.handLandmarker = null;
    }
  }
}
