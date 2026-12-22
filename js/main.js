import * as THREE from 'three';
import { CameraManager } from './camera.js';
import { GestureDetector } from './gesture-detector.js';
import { GestureStateMachine } from './gesture-state-machine.js';
import { FireworkSystem } from './firework-system.js';
import { UI } from './ui.js';

let renderer, scene, camera;
let cameraManager, detector, stateMachine, fireworkSystem, ui;
let paused = false;
let overlayVisible = true;
let quality = 'high';
let lastFrameTime = performance.now();
let fpsAccum = 0, fpsCount = 0, fpsTimer = 0;

async function init() {
  ui = new UI();
  const canvas = document.getElementById('three-canvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x040616, 1);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040616);
  scene.fog = new THREE.FogExp2(0x040616, 0.011);

  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 5);

  addStarfield();
  fireworkSystem = new FireworkSystem(scene, quality);

  detector = new GestureDetector();
  stateMachine = new GestureStateMachine();

  const video = document.getElementById('video');
  const overlayCanvas = document.getElementById('overlay-canvas');
  cameraManager = new CameraManager(video, overlayCanvas);

  try {
    await cameraManager.init();
    ui.hideLoading();
    ui.showMouseHint(false);
  } catch (err) {
    console.error('初始化失败:', err);
    ui.hideLoading();
    ui.showError('摄像头或模型加载失败，可使用鼠标点击画面触发烟花');
    ui.showMouseHint(true);
  }

  bindEvents();
  window.addEventListener('resize', onResize);
  requestAnimationFrame(animate);
}

function addStarfield() {
  const count = 800;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 22;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 16;
    pos[i * 3 + 2] = -6 - Math.random() * 14;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xb4c8ff,
    size: 0.035,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  scene.add(new THREE.Points(geo, mat));
}

function mapToWorld(nx, ny) {
  const x = (1 - nx - 0.5) * 2 * 2.5;
  const y = -(ny - 0.5) * 2 * 1.8;
  return { x, y, z: 0 };
}

function bindEvents() {
  ui.btnPause.addEventListener('click', () => {
    paused = !paused;
    ui.setPauseLabel(paused);
    ui.setStatus(paused ? '已暂停' : '运行中');
  });
  ui.btnClear.addEventListener('click', () => {
    fireworkSystem.clear();
    ui.setParticles(0);
  });
  ui.btnQuality.addEventListener('click', () => {
    quality = quality === 'high' ? 'low' : 'high';
    fireworkSystem.setQuality(quality);
    ui.setQualityLabel(quality);
    renderer.setPixelRatio(quality === 'high' ? Math.min(window.devicePixelRatio, 2) : 0.75);
  });
  ui.btnOverlay.addEventListener('click', () => {
    overlayVisible = !overlayVisible;
    ui.setOverlayLabel(overlayVisible);
    document.getElementById('overlay-canvas').style.display = overlayVisible ? 'block' : 'none';
  });

  document.getElementById('three-canvas').addEventListener('click', (e) => {
    if (cameraManager && cameraManager.running) return;
    const nx = e.clientX / window.innerWidth;
    const ny = e.clientY / window.innerHeight;
    const pos = mapToWorld(nx, ny);
    fireworkSystem.explode({ x: pos.x, y: pos.y, z: 0 }, 180, 1.2, 0.8);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      paused = true;
      ui.setPauseLabel(true);
    }
  });
  window.addEventListener('beforeunload', () => {
    if (cameraManager) cameraManager.stop();
    if (fireworkSystem) fireworkSystem.dispose();
    renderer.dispose();
  });
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

let lastGestureLabel = '';
function animate(now) {
  requestAnimationFrame(animate);
  if (paused) return;
  const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  fpsAccum += dt;
  fpsCount++;
  if (fpsAccum >= 0.5) {
    ui.setFps(fpsCount / fpsAccum);
    fpsAccum = 0;
    fpsCount = 0;
  }

  let detected = null;
  if (cameraManager && cameraManager.running) {
    const landmarksList = cameraManager.detect();
    if (overlayVisible) {
      cameraManager.drawOverlay(landmarksList);
    }
    if (landmarksList) {
      const raw = detector.detect(landmarksList);
      detected = raw;
    }
  }

  const event = stateMachine.update(detected, now);

  const gLabel = stateMachine.currentGesture
    ? (stateMachine.stopped ? '握拳（停止新增）' : getGestureLabel(stateMachine.currentGesture))
    : '无';
  if (gLabel !== lastGestureLabel) {
    ui.setGesture(gLabel);
    lastGestureLabel = gLabel;
  }

  if (stateMachine.stopped) {
    ui.setStatus('停止新增 · 已有粒子自然消散');
  } else if (paused) {
    ui.setStatus('已暂停');
  } else {
    ui.setStatus('运行中');
  }

  if (event && event.type !== 'fist') {
    const tp = event.tipPos;
    const world = mapToWorld(tp.x, tp.y);
    switch (event.type) {
      case 'heart':
        fireworkSystem.explodeHeart({ x: world.x, y: world.y, z: 0 }, 360);
        break;
      case 'ok_circle':
        fireworkSystem.explodeRing({ x: world.x, y: world.y, z:0 },320);
        break;
      case 'open_palm':
        fireworkSystem.explodeCluster({ x: world.x, y: world.y, z: 0 },4,200);
        break;
      case 'auto':
        fireworkSystem.explode({ x: world.x, y: world.y, z: 0 }, 140, 1.0, 0.7);
        break;
    }
  }

  fireworkSystem.update(dt);
  ui.setParticles(fireworkSystem.pool.activeCount);
  renderer.render(scene, camera);
}

function getGestureLabel(g) {
  const map = {
    heart: '比心 🫰',
    ok_circle: '圆圈 ⭕',
    open_palm: '张开手 🖐',
    fist: '握拳 ✊',
  };
  return map[g] || g;
}


init();