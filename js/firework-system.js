import * as THREE from 'three';
import { vertexShader, fragmentShader } from './shaders.js';

const MAX_PARTICLES = 4500;

class ParticlePool {
  constructor(max) {
    this.max = max;
    this.positions = new Float32Array(max * 3);
    this.velocities = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.sizes = new Float32Array(max);
    this.lives = new Float32Array(max);
    this.maxLives = new Float32Array(max);
    this.active = new Uint8Array(max);
    this.freeList = [];
    for(let i = max -1; i >= 0; i--) this.freeList.push(i);
    this.activeCount = 0;
  }
  alloc() {
    if(this.freeList.length === 0) return -1;
    const idx = this.freeList.pop();
    this.active[idx] = 1;
    this.activeCount++;
    return idx;
  }
  free(idx) {
    if(!this.active[idx]) return;
    this.active[idx] = 0;
    this.activeCount--;
    this.freeList.push(idx);
  }
}

export class FireworkSystem {
  constructor(scene, quality = 'high') {
    this.scene = scene;
    this.quality = quality;
    this.pool = new ParticlePool(MAX_PARTICLES);
    this.qualityScale = quality === 'high' ? 1.0 : 0.52;

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pool.positions, 3));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.pool.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.pool.sizes, 1));
    this.geometry.setAttribute('aLife', new THREE.BufferAttribute(this.pool.lives, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);

    this._tmpColor = new THREE.Color();
    this.delayedQueue = [];
  }

  spawnParticle(pos, vel, color, size, life) {
    const idx = this.pool.alloc();
    if(idx < 0) return -1;
    const p = this.pool;
    const i3 = idx * 3;
    p.positions[i3] = pos.x;
    p.positions[i3+1] = pos.y;
    p.positions[i3+2] = pos.z;

    p.velocities[i3] = vel.x;
    p.velocities[i3+1] = vel.y;
    p.velocities[i3+2] = vel.z;

    p.colors[i3] = color.r;
    p.colors[i3+1] = color.g;
    p.colors[i3+2] = color.b;

    p.sizes[idx] = size * this.qualityScale;
    p.lives[idx] = 1.0;
    p.maxLives[idx] = life;
    return idx;
  }

  explode(pos, count = 220, speed = 1.3, radius = 0.9, hueBase = null) {
    const total = Math.floor(count * this.qualityScale);
    for(let i=0;i<total*0.3;i++){
      const {vx,vy,vz} = this._getSphereVel(speed*1.2, radius*0.4);
      const hue = hueBase!==null ? hueBase+(Math.random()-0.5)*0.12 : Math.random();
      this._tmpColor.setHSL(hue,0.95,0.7);
      this.spawnParticle(pos,{x:vx,y:vy,z:vz},this._tmpColor,0.13,1.8+Math.random()*1.2);
    }
    for(let i=0;i<total*0.5;i++){
      const {vx,vy,vz} = this._getSphereVel(speed, radius);
      const hue = hueBase!==null ? hueBase+(Math.random()-0.5)*0.15 : Math.random();
      this._tmpColor.setHSL(hue,0.9,0.55+Math.random()*0.25);
      this.spawnParticle(pos,{x:vx,y:vy,z:vz},this._tmpColor,0.09+Math.random()*0.1,2.0+Math.random()*1.4);
    }
    for(let i=0;i<total*0.2;i++){
      const {vx,vy,vz} = this._getSphereVel(speed*0.65, radius*1.3);
      const hue = hueBase!==null ? hueBase+(Math.random()-0.5)*0.2 : Math.random();
      this._tmpColor.setHSL(hue,0.85,0.45);
      this.spawnParticle(pos,{x:vx,y:vy,z:vz},this._tmpColor,0.05,2.6+Math.random()*1.6);
    }
  }

  explodeHeart(pos, count = 360) {
    const n = Math.floor(count * this.qualityScale);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const scale = 0.042 * (0.85 + 0.25*Math.random());
      const px = hx * scale;
      const py = hy * scale;
      const v = {
        x: px*0.75 + (Math.random()-0.5)*0.12,
        y: py*0.75 + (Math.random()-0.5)*0.12,
        z: (Math.random()-0.5)*0.25
      };
      this._tmpColor.setHSL(0.94 + (Math.random()-0.5)*0.07,0.88,0.58+Math.random()*0.22);
      this.spawnParticle(
        {x:pos.x+px,y:pos.y+py,z:pos.z+(Math.random()-0.5)*0.15},
        v,
        this._tmpColor,
        0.11+Math.random()*0.11,
        2.2+Math.random()*1.4
      );
    }
    this.explode(pos,120,0.9,0.45,0.96);
  }

  explodeLarge(pos, count = 650) {
    const n = Math.floor(count * this.qualityScale);
    for (let i = 0; i < n; i++) {
      const {vx,vy,vz} = this._getSphereVel(2.3,2.0);
      const hue = Math.random();
      this._tmpColor.setHSL(hue,0.95,0.55+Math.random()*0.3);
      this.spawnParticle(pos,{x:vx,y:vy,z:vz},this._tmpColor,0.13+Math.random()*0.16,3.0+Math.random()*2.0);
    }
  }

  // ⭕环形烟花（OK手势）
  explodeRing(pos, count = 320) {
    const n = Math.floor(count * this.qualityScale);
    for(let i=0;i<n;i++){
      const t = (i / n) * Math.PI * 2;
      const ringR = 1.0 + Math.random()*0.25;
      const vx = Math.cos(t) * ringR * (0.7 + Math.random()*0.45);
      const vy = Math.sin(t) * ringR * (0.7 + Math.random()*0.45);
      const vz = (Math.random()-0.5)*0.4;

      const hue = 0.12 + Math.random()*0.22; //金色/橙黄
      this._tmpColor.setHSL(hue,0.9,0.6+Math.random()*0.2);
      this.spawnParticle(
        {x:pos.x,y:pos.y,z:pos.z},
        {x:vx,y:vy,z:vz},
        this._tmpColor,
        0.09+Math.random()*0.11,
        2.0+Math.random()*1.3
      );
    }
    //中心小爆点
    this.explode(pos, 90, 0.8,0.35,0.15);
  }

  explodeCluster(centerPos, clusters = 4, perCluster = 200) {
    for(let c=0;c<clusters;c++){
      const angle = (c/clusters)*Math.PI*2 + Math.random()*0.4;
      const dist = 0.65 + Math.random()*0.55;
      const cx = centerPos.x + Math.cos(angle)*dist;
      const cy = centerPos.y + Math.sin(angle)*dist;
      const cz = centerPos.z + (Math.random()-0.5)*0.4;
      this.delayedQueue.push({
        delay: c * 0.22,
        pos:{x:cx,y:cy,z:cz},
        count:perCluster,
        hue:Math.random()
      });
    }
  }

  _getSphereVel(speed, rScale){
    const theta = Math.random()*Math.PI*2;
    const phi = Math.acos(2*Math.random()-1);
    const r = rScale * (0.35 + 0.65*Math.random());
    return {
      vx: Math.sin(phi)*Math.cos(theta)*speed*r,
      vy: Math.sin(phi)*Math.sin(theta)*speed*r,
      vz: Math.cos(phi)*speed*r
    }
  }

  update(dt) {
    for(let i=this.delayedQueue.length-1;i>=0;i--){
      const item = this.delayedQueue[i];
      item.delay -= dt;
      if(item.delay <= 0){
        this.explode(item.pos, item.count,1.1,0.75,item.hue);
        this.delayedQueue.splice(i,1);
      }
    }

    const p = this.pool;
    const posAttr = this.geometry.attributes.position;
    const colorAttr = this.geometry.attributes.aColor;
    const sizeAttr = this.geometry.attributes.aSize;
    const lifeAttr = this.geometry.attributes.aLife;

    const gravity = -0.55;
    const drag = 0.986;

    for(let i=0;i<p.max;i++){
      if(!p.active[i]) continue;
      p.lives[i] -= dt / p.maxLives[i];
      if(p.lives[i] <= 0){
        p.free(i);
        p.lives[i] = 0;
        continue;
      }
      const i3 = i*3;
      p.velocities[i3] *= drag;
      p.velocities[i3+1] = p.velocities[i3+1] * drag + gravity * dt;
      p.velocities[i3+2] *= drag;

      p.positions[i3] += p.velocities[i3] * dt;
      p.positions[i3+1] += p.velocities[i3+1] * dt;
      p.positions[i3+2] += p.velocities[i3+2] * dt;
    }

    posAttr.needsUpdate = true;
    colorAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    lifeAttr.needsUpdate = true;
  }

  clear() {
    const p = this.pool;
    this.delayedQueue.length = 0;
    for(let i=0;i<p.max;i++){
      if(p.active[i]){
        p.active[i] = 0;
        p.lives[i] = 0;
        p.freeList.push(i);
      }
    }
    p.activeCount = 0;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aLife.needsUpdate = true;
  }

  setQuality(q) {
    this.quality = q;
    this.qualityScale = q === 'high' ? 1.0 : 0.52;
  }

  dispose() {
    this.scene.remove(this.points);
    this.geometry.dispose();
    this.material.dispose();
  }
}