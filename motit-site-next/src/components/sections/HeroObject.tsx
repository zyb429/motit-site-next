"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Проверяет, доступен ли WebGL2 до создания рендерера.
 * На машинах без аппаратного ускорения (RDP, виртуалки, старые драйверы,
 * отключённый WebGL в браузере) контекст не создаётся, и three.js бросает
 * исключение — из-за него падал весь hero и редактор Puck.
 */
function supportsWebGL2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) return false;
    // Освобождаем пробный контекст: у браузера их ограниченное количество.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Анимированный 3D-объект для hero: иридицирующий тор-узел с орбитальными
 * источниками света в фирменной черно-зеленой палитре, кольцами и частицами.
 * Рендерится в прозрачный canvas, пауза вне вьюпорта и в скрытой вкладке,
 * статичный кадр при prefers-reduced-motion.
 *
 * Без WebGL показывает статичную CSS-заглушку вместо падения страницы.
 */
export default function HeroObject() {
  const hostRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Заглушка всегда в разметке, но скрыта CSS: включаем её классом,
    // чтобы не вызывать setState из эффекта лишний раз.
    const showFallback = () =>
      fallbackRef.current?.classList.add("hero-object-fallback--active");

    if (!supportsWebGL2()) {
      showFallback();
      return;
    }

    let cleanup: (() => void) | undefined;
    try {
      cleanup = initScene(host);
    } catch (error) {
      // Любая ошибка инициализации GPU (потеря контекста, лимит контекстов,
      // драйвер) не должна ронять страницу и редактор.
      host.querySelectorAll("canvas").forEach((canvas) => canvas.remove());
      showFallback();
      if (process.env.NODE_ENV !== "production") {
        console.warn(
          "[HeroObject] WebGL инициализировать не удалось, показываю статичную заглушку:",
          error,
        );
      }
    }

    return () => cleanup?.();
  }, []);

  return (
    <div ref={hostRef} className="h-full w-full" aria-hidden="true">
      <div ref={fallbackRef} className="hero-object-fallback">
        <span className="hero-object-fallback__ring" />
        <span className="hero-object-fallback__core" />
      </div>
    </div>
  );
}

/** Инициализирует сцену и возвращает функцию очистки. */
function initScene(host: HTMLDivElement): () => void {
  const reduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  // Студийное окружение даёт реалистичные отражения на металле
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;

  const group = new THREE.Group();
  scene.add(group);

  // Основной объект — иридицирующий тор-узел высокой детализации
  const knotGeo = new THREE.TorusKnotGeometry(2.1, 0.6, 420, 72);
  const knotMat = new THREE.MeshPhysicalMaterial({
    color: 0x14b8a6,
    metalness: 0.75,
    roughness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    iridescence: 0.9,
    iridescenceIOR: 1.7,
    envMapIntensity: 1.3,
  });
  const knot = new THREE.Mesh(knotGeo, knotMat);
  group.add(knot);

  // Тонкие кольца вокруг
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.3,
  });
  const ringGeo = new THREE.TorusGeometry(3.5, 0.015, 8, 160);
  const ring1 = new THREE.Mesh(ringGeo, ringMat);
  ring1.rotation.x = Math.PI / 2.4;
  const ring2 = new THREE.Mesh(ringGeo, ringMat);
  ring2.rotation.x = Math.PI / 1.7;
  ring2.rotation.y = Math.PI / 5;
  const ring3 = new THREE.Mesh(ringGeo, ringMat);
  ring3.rotation.x = Math.PI / 3.2;
  ring3.rotation.z = Math.PI / 4;
  group.add(ring1, ring2, ring3);

  // Металлические спутники на орбитах
  const satelliteGeo = new THREE.SphereGeometry(0.16, 32, 32);
  const satellites = [0x2dd4bf, 0x34d399, 0x7dfff0, 0x0b8f86].map(
    (color, i) => {
      const mat = new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.9,
        roughness: 0.2,
        envMapIntensity: 1.2,
      });
      const mesh = new THREE.Mesh(satelliteGeo, mat);
      group.add(mesh);
      return { mesh, phase: (i * Math.PI) / 2, radius: 3.5 + (i % 2) * 0.5 };
    },
  );

  // Частицы
  const particleCount = 220;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const r = 3.6 + Math.random() * 1.6;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(positions, 3),
  );
  const particleMat = new THREE.PointsMaterial({
    color: 0x5eead4,
    size: 0.06,
    transparent: true,
    opacity: 0.55,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  group.add(particles);

  // Свет: базовый + три зеленых орбитальных источника (фирменная палитра)
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(4, 6, 8);
  scene.add(key);

  const orbitLights: Array<{ light: THREE.PointLight; phase: number }> = [
    { light: new THREE.PointLight(0x14b8a6, 60, 30), phase: 0 },
    { light: new THREE.PointLight(0x34d399, 60, 30), phase: (Math.PI * 2) / 3 },
    { light: new THREE.PointLight(0x7dfff0, 60, 30), phase: (Math.PI * 4) / 3 },
  ];
  orbitLights.forEach(({ light }) => scene.add(light));

  // Параллакс от курсора
  const pointer = { x: 0, y: 0 };
  const onPointerMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener("pointermove", onPointerMove);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let inView = true;
  const io = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
    },
    { threshold: 0 },
  );
  io.observe(host);

  // THREE.Clock устарел в three 0.184 — используем Timer.
  const timer = new THREE.Timer();
  let raf = 0;
  let rendering = true;

  // Потеря GPU-контекста (сон ноутбука, перезагрузка драйвера) не должна
  // выбрасывать исключения в кадровом цикле — просто останавливаем рендер.
  const onContextLost = (event: Event) => {
    event.preventDefault();
    rendering = false;
  };
  renderer.domElement.addEventListener(
    "webglcontextlost",
    onContextLost as EventListener,
  );

  const renderFrame = (t: number) => {
    knot.rotation.x = t * 0.18;
    knot.rotation.y = t * 0.24;
    ring1.rotation.z = t * 0.3;
    ring2.rotation.z = -t * 0.22;
    ring3.rotation.y = t * 0.16;
    satellites.forEach(({ mesh, phase, radius }) => {
      mesh.position.set(
        Math.cos(t * 0.4 + phase) * radius,
        Math.sin(t * 0.3 + phase) * 1.2,
        Math.sin(t * 0.4 + phase) * radius,
      );
    });
    particles.rotation.y = t * 0.05;
    group.position.y = Math.sin(t * 0.6) * 0.25;
    group.rotation.y += (pointer.x * 0.25 - group.rotation.y) * 0.04;
    group.rotation.x += (pointer.y * 0.15 - group.rotation.x) * 0.04;

    orbitLights.forEach(({ light, phase }) => {
      light.position.set(
        Math.cos(t * 0.5 + phase) * 6,
        Math.sin(t * 0.35 + phase) * 4,
        Math.sin(t * 0.5 + phase) * 6,
      );
    });

    renderer.render(scene, camera);
  };

  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!rendering || !inView || document.hidden) return;
    timer.update();
    renderFrame(timer.getElapsed());
  };

  if (reduced) {
    renderFrame(1.2);
  } else {
    loop();
  }

  return () => {
    cancelAnimationFrame(raf);
    timer.dispose();
    ro.disconnect();
    io.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    renderer.domElement.removeEventListener(
      "webglcontextlost",
      onContextLost as EventListener,
    );
    knotGeo.dispose();
    knotMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    satelliteGeo.dispose();
    satellites.forEach(({ mesh }) =>
      (mesh.material as THREE.Material).dispose(),
    );
    particleGeo.dispose();
    particleMat.dispose();
    envTexture.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
