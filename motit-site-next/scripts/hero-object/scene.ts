import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Сцена 3D-объекта для hero.
 *
 * Используется только офлайн-рендером (`bun run render:hero`), который
 * превращает её в зацикленный видеофайл `public/hero/hero-object.webm`.
 * В клиентский бандл three.js больше не попадает.
 *
 * Все движения кратны длительности цикла LOOP_SECONDS, поэтому кадр в
 * начале и в конце ролика совпадает и видео зацикливается без рывка.
 */
export const LOOP_SECONDS = 24;

export type HeroScene = {
    canvas: HTMLCanvasElement;
    /** Отрисовать кадр для момента времени `time` (в секундах). */
    renderAt: (time: number) => void;
    dispose: () => void;
};

export function createHeroScene(
    width: number,
    height: number,
    loopSeconds: number = LOOP_SECONDS,
): HeroScene {
    const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        // Нужно, чтобы canvas.toDataURL() отдавал уже отрисованный кадр
        // (буфер не очищается до выгрузки кадра в PNG).
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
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
            return {
                mesh,
                phase: (i * Math.PI) / 2,
                radius: 3.5 + (i % 2) * 0.5,
            };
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
        {
            light: new THREE.PointLight(0x34d399, 60, 30),
            phase: (Math.PI * 2) / 3,
        },
        {
            light: new THREE.PointLight(0x7dfff0, 60, 30),
            phase: (Math.PI * 4) / 3,
        },
    ];
    orbitLights.forEach(({ light }) => scene.add(light));

    // Скорости взяты из живой WebGL-версии (рад/с). Чтобы ролик бесшовно
    // зацикливался, каждая скорость округляется до целого числа оборотов
    // за цикл — при длинном цикле это почти не меняет темп анимации.
    const TAU = Math.PI * 2;
    const RAD_PER_SEC = {
        knotX: 0.18,
        knotY: 0.24,
        ring1: 0.3,
        ring2: -0.22,
        ring3: 0.16,
        satelliteOrbit: 0.4,
        satelliteBob: 0.3,
        particles: 0.05,
        float: 0.6,
        lightOrbit: 0.5,
        lightBob: 0.35,
    } as const;

    const turnsFor = (radPerSec: number) => {
        const raw = (radPerSec * loopSeconds) / TAU;
        const rounded = Math.round(raw);
        if (rounded === 0) return Math.sign(raw) || 1;
        return rounded;
    };
    const speed = (radPerSec: number) =>
        (turnsFor(radPerSec) * TAU) / loopSeconds;

    const renderAt = (time: number) => {
        const t = time;

        knot.rotation.x = speed(RAD_PER_SEC.knotX) * t;
        knot.rotation.y = speed(RAD_PER_SEC.knotY) * t;
        ring1.rotation.z = speed(RAD_PER_SEC.ring1) * t;
        ring2.rotation.z = speed(RAD_PER_SEC.ring2) * t;
        ring3.rotation.y = speed(RAD_PER_SEC.ring3) * t;
        satellites.forEach(({ mesh, phase, radius }) => {
            mesh.position.set(
                Math.cos(speed(RAD_PER_SEC.satelliteOrbit) * t + phase) *
                    radius,
                Math.sin(speed(RAD_PER_SEC.satelliteBob) * t + phase) * 1.2,
                Math.sin(speed(RAD_PER_SEC.satelliteOrbit) * t + phase) *
                    radius,
            );
        });
        particles.rotation.y = speed(RAD_PER_SEC.particles) * t;
        group.position.y = Math.sin(speed(RAD_PER_SEC.float) * t) * 0.25;

        orbitLights.forEach(({ light, phase }) => {
            light.position.set(
                Math.cos(speed(RAD_PER_SEC.lightOrbit) * t + phase) * 6,
                Math.sin(speed(RAD_PER_SEC.lightBob) * t + phase) * 4,
                Math.sin(speed(RAD_PER_SEC.lightOrbit) * t + phase) * 6,
            );
        });

        renderer.render(scene, camera);
    };

    const dispose = () => {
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
    };

    return { canvas: renderer.domElement, renderAt, dispose };
}
