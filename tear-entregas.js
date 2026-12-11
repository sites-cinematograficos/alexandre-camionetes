// Adaptado de Unwoven, de Clément Grellier (MIT). Veja THIRD_PARTY_NOTICES.md.
import * as THREE from './tear-three.js';
const VERTICE = `
attribute float aThread;
attribute float aRim;
uniform float uTime;
uniform float uHalfWidth;
uniform float uZone;
uniform float uStrength;
uniform float uWobble;
uniform float uSeed;
varying vec2  vUv;
varying float vTear;
varying float vRim;
varying float vRandom;
float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
void main() {
  vUv = uv;
  vRim = aRim;
  vec4 world = modelMatrix * vec4(position, 1.0);
  float x = world.x;
  float left  = 1.0 - smoothstep(-uHalfWidth, -uHalfWidth + uZone, x);
  float right = smoothstep(uHalfWidth - uZone, uHalfWidth, x);
  float tear  = max(left, right) * uStrength;
  float direction = x < 0.0 ? -1.0 : 1.0;
  float randomA = hash(aThread + uSeed * 57.0);
  float randomB = hash(aThread * 3.7 + uSeed * 91.0);
  vRandom = randomA;
  float t = pow(tear, 1.4);
  float run = t * (60.0 + randomA * 420.0);
  run *= 0.85 + 0.15 * sin(uTime * (1.0 + randomB * 2.0) + randomA * 6.2831);
  world.x += direction * run;
  world.y += (randomA - 0.5) * 170.0 * t * t;
  world.y += sin(world.x * 0.02 + uTime * (1.6 + randomA * 2.2) + randomA * 6.2831) * (5.0 + 13.0 * randomA) * t * uWobble;
  vTear = tear;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const FRAGMENTO = `
precision highp float;
uniform sampler2D uMap;
uniform vec2  uCardSize;
uniform float uRadius;
uniform float uImageAspect;
uniform vec3  uBleach;
varying vec2  vUv;
varying float vTear;
varying float vRim;
varying float vRandom;
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  float tear = vTear;
  float rim  = abs(vRim);
  float coreWidth = mix(0.8, 0.16 + vRandom * 0.12, smoothstep(0.0, 0.85, tear));
  float threadAlpha = 1.0 - smoothstep(coreWidth - 0.10, coreWidth + 0.06, rim);
  threadAlpha = mix(1.0, threadAlpha, smoothstep(0.03, 0.30, tear));
  vec2 p = (vUv - 0.5) * uCardSize;
  float cardAlpha = 1.0 - smoothstep(-1.5, 0.5, sdRoundBox(p, uCardSize * 0.5, uRadius));
  float fade  = 1.0 - smoothstep(0.75, 1.0, tear) * 0.65;
  float alpha = cardAlpha * threadAlpha * fade;
  if (alpha < 0.003) discard;
  float cardAspect = uCardSize.x / uCardSize.y;
  vec2 scale = cardAspect > uImageAspect ? vec2(1.0, uImageAspect / cardAspect) : vec2(cardAspect / uImageAspect, 1.0);
  vec3 color = texture2D(uMap, (vUv - 0.5) * scale + 0.5).rgb;
  color *= 1.0 - tear * 0.4 * rim * rim;
  color += tear * 0.18 * (1.0 - smoothstep(0.0, 0.45, rim));
  color = mix(color, uBleach, smoothstep(0.55, 1.0, tear) * 0.8);
  gl_FragColor = vec4(color, alpha);
}`;
function geometriaFitas(largura, altura, fitas, segmentos) {
    const colunas = segmentos + 1;
    const porFita = colunas * 2;
    const total = fitas * porFita;
    const pos = new Float32Array(total * 3);
    const uvs = new Float32Array(total * 2);
    const bordas = new Float32Array(total);
    const ids = new Float32Array(total);
    const idx = [];
    let v = 0;
    for (let t = 0; t < fitas; t++) {
        for (let linha = 0; linha < 2; linha++) {
            const vy = (t + linha) / fitas;
            for (let c = 0; c < colunas; c++) {
                const ux = c / segmentos;
                pos[v * 3] = (ux - 0.5) * largura;
                pos[v * 3 + 1] = (vy - 0.5) * altura;
                uvs[v * 2] = ux;
                uvs[v * 2 + 1] = vy;
                bordas[v] = linha === 0 ? -1 : 1;
                ids[v] = t;
                v++;
            }
        }
        const base = t * porFita;
        for (let c = 0; c < segmentos; c++) {
            const bl = base + c;
            const br = base + c + 1;
            const tl = base + colunas + c;
            const tr = base + colunas + c + 1;
            idx.push(bl, br, tl, br, tr, tl);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    g.setAttribute("aRim", new THREE.BufferAttribute(bordas, 1));
    g.setAttribute("aThread", new THREE.BufferAttribute(ids, 1));
    g.setIndex(idx);
    return g;
}
const mural = document.querySelector('#entregas .mural');
const desktop = matchMedia('(min-width: 1025px) and (prefers-reduced-motion: no-preference)');
if (mural) {
    let dispose;
    let starting = false;
    const observer = new IntersectionObserver(([entry]) => {
        dispose?.setVisible(entry.isIntersecting);
        if (entry.isIntersecting && desktop.matches && !dispose && !starting) {
            starting = true;
            mount(mural).then(effect => {
                if (!desktop.matches)
                    effect.destroy();
                else {
                    dispose = effect;
                    const bounds = mural.getBoundingClientRect();
                    effect.setVisible(bounds.bottom > 0 && bounds.top < innerHeight);
                }
            }).catch(error => console.warn('Mural WebGL indisponível:', error))
                .finally(() => { starting = false; });
        }
    });
    observer.observe(mural);
    desktop.addEventListener('change', () => {
        dispose?.destroy();
        dispose = undefined;
        observer.unobserve(mural);
        if (desktop.matches)
            observer.observe(mural);
    });
}
async function mount(mural) {
    const images = Array.from(mural.querySelectorAll('.foto img'));
    const loader = new THREE.TextureLoader();
    const loaded = await Promise.allSettled(images.map(image => loader.loadAsync(image.dataset.tearSrc || image.src).catch(() => loader.loadAsync(image.src))));
    const textures = loaded.filter(result => result.status === 'fulfilled').map(result => result.value);
    let renderer;
    try {
        if (textures.length !== images.length || !textures.length)
            throw new Error('Fotos de entrega indisponíveis');
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    }
    catch (error) {
        textures.forEach(texture => texture.dispose());
        throw error;
    }
    const layer = document.createElement('div');
    layer.className = 'tear-entregas';
    layer.setAttribute('aria-hidden', 'true');
    const hint = document.createElement('span');
    hint.textContent = 'Arraste para explorar as entregas';
    layer.append(renderer.domElement, hint);
    mural.append(layer);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    const uniforms = {
        uTime: { value: 0 },
        uHalfWidth: { value: 1 },
        uZone: { value: 1 },
        uStrength: { value: 1 },
        uWobble: { value: 0.65 },
        uCardSize: { value: new THREE.Vector2() },
        uRadius: { value: 9 },
        uBleach: { value: new THREE.Color().setRGB(4 / 255, 11 / 255, 19 / 255) },
    };
    const materials = textures.map((texture, index) => new THREE.ShaderMaterial({
        vertexShader: VERTICE,
        fragmentShader: FRAGMENTO,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
            ...uniforms,
            uMap: { value: texture },
            uSeed: { value: (index + 1) * 0.731 },
            uImageAspect: { value: texture.image.width / texture.image.height },
        },
    }));
    const cards = [];
    let geometry;
    let step = 1;
    let offset = 0;
    let pointer;
    let lastFrame = 0;
    const draw = (now = performance.now()) => {
        const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0;
        lastFrame = now;
        uniforms.uTime.value += dt;
        if (!pointer)
            offset += dt * 35;
        const span = step * cards.length;
        cards.forEach((card, index) => {
            card.position.x = ((index * step - offset) % span + span) % span - span / 2;
        });
        renderer.render(scene, camera);
    };
    const resize = () => {
        const width = mural.clientWidth;
        const height = mural.clientHeight;
        if (!width || !height)
            return;
        renderer.setSize(width, height, false);
        camera.left = -width / 2;
        camera.right = width / 2;
        camera.top = height / 2;
        camera.bottom = -height / 2;
        camera.updateProjectionMatrix();
        const h = Math.min(height * 0.78, 430);
        const w = h * 0.88;
        step = w + 18;
        uniforms.uHalfWidth.value = width / 2;
        uniforms.uZone.value = Math.min(width * 0.24, 220);
        uniforms.uCardSize.value.set(w, h);
        geometry?.dispose();
        geometry = geometriaFitas(w, h, 26, 20);
        scene.clear();
        cards.length = 0;
        const count = Math.ceil((width + 4 * step) / (step * materials.length)) * materials.length;
        for (let index = 0; index < count; index++) {
            const card = new THREE.Mesh(geometry, materials[index % materials.length]);
            card.frustumCulled = false;
            scene.add(card);
            cards.push(card);
        }
        draw();
        mural.classList.add('tear-entregas-ativo');
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mural);
    layer.addEventListener('pointerdown', event => {
        if (pointer || event.button !== 0)
            return;
        pointer = { id: event.pointerId, x: event.clientX };
        layer.setPointerCapture(event.pointerId);
    });
    layer.addEventListener('pointermove', event => {
        if (pointer?.id !== event.pointerId)
            return;
        offset -= event.clientX - pointer.x;
        pointer.x = event.clientX;
    });
    layer.addEventListener('lostpointercapture', () => { pointer = undefined; });
    const setVisible = visible => {
        lastFrame = 0;
        renderer.setAnimationLoop(visible && !destroyed ? draw : null);
    };
    let destroyed = false;
    const destroy = () => {
        if (destroyed) return;
        destroyed = true;
        setVisible(false);
        resizeObserver.disconnect();
        mural.classList.remove('tear-entregas-ativo');
        layer.remove();
        geometry?.dispose();
        textures.forEach(texture => texture.dispose());
        materials.forEach(material => material.dispose());
        renderer.dispose();
    };
    renderer.domElement.addEventListener('webglcontextlost', destroy, { once: true });
    resize();
    return { setVisible, destroy };
}
