// 顶点着色器
export const vertexShader = `
  attribute float aSize;
  attribute float aLife;
  attribute vec3 aColor;
  varying float vLife;
  varying vec3 vColor;
  void main() {
    vLife = aLife;
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float sizeAtten = 280.0 / -mvPosition.z;
    gl_PointSize = aSize * sizeAtten * mix(0.25,1.0,aLife);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

// 片段着色器：软圆+径向辉光，烟花粒子效果
export const fragmentShader = `
  varying float vLife;
  varying vec3 vColor;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float dist = length(uv);
    if(dist > 0.5) discard;

    float core = 1.0 - smoothstep(0.0,0.5,dist);
    float glow = pow(core,1.8);
    float alpha = glow * pow(vLife,1.2);

    vec3 final = vColor * (0.6 + 0.8 * core);
    gl_FragColor = vec4(final, alpha);
  }
`;