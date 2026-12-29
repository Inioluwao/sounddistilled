"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

/**
 * 3D hero scene for the home page (Nix 2026-12-26: "apparently three.js is used in websites so i'd like that").
 * A speaker cabinet with a pulsing woofer sends violet sound-wave rings into the room.
 * - Decoration only: aria-hidden, every word on the page stays real HTML.
 * - three.js loads only after the page is up, and only when WebGL works and the visitor hasn't asked for less motion.
 *   Otherwise (and while loading) the CSS level meter passed as `fallback` shows instead.
 * - Light on phones: pixel ratio capped, fewer rings, and the loop stops while the hero is off screen or the tab is hidden.
 * - Pause / Play button (Nix 2026-12-26 15:12 Lagos: "add a way to pause the speaker animation"): stops the speaker, the
 *   sound-wave rings and the CSS level meter, and the browser remembers the choice (localStorage). Visitors who ask for
 *   less motion already get the still version, so they don't see the button.
 *   Icon only (Nix 2026-12-27: "just the button icon without text"); the name is there for screen readers and as a tooltip.
 */
const PAUSE_KEY = "sd-hero-paused";
export function HeroScene({ fallback }: { fallback: React.ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [canPause, setCanPause] = useState(false);
  const pausedRef = useRef(false);
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let saved = false;
    try {
      saved = localStorage.getItem(PAUSE_KEY) === "1";
    } catch {}
    pausedRef.current = saved;
    setPaused(saved);
    setCanPause(true);
  }, []);

  const toggle = () => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    try {
      if (next) localStorage.setItem(PAUSE_KEY, "1");
      else localStorage.removeItem(PAUSE_KEY);
    } catch {}
    if (!next) kick.current();
  };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(forced-colors: active)").matches) return;
    // Visitors on data saver (common on Nigerian mobile data) keep the light CSS meter instead of downloading three.js.
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return;

    let stop = () => {};
    let cancelled = false;
    (async () => {
      const THREE = await import("three");
      if (cancelled) return;
      const small = window.innerWidth < 700;
      const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
      renderer.setClearColor(0x000000, 0);
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-hidden", "true");
      canvas.className = "h2-scene-canvas";
      el.appendChild(canvas);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
      camera.position.set(0, 0.2, 10.5);

      scene.add(new THREE.AmbientLight(0x8899bb, 0.7));
      const key = new THREE.PointLight(0xe8b4ff, 60, 30);
      key.position.set(3, 4, 6);
      scene.add(key);
      const rim = new THREE.PointLight(0xff8fb1, 40, 30);
      rim.position.set(-4, -2, 3);
      scene.add(rim);

      const speaker = new THREE.Group();
      scene.add(speaker);
      const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x111a26, roughness: 0.6, metalness: 0.3 });
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.6, 1.6), cabinetMat);
      speaker.add(cabinet);
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(2.25, 3.45, 0.05), new THREE.MeshStandardMaterial({ color: 0x0a0f17, roughness: 0.9 }));
      baffle.position.z = 0.81;
      speaker.add(baffle);

      // Woofer: a cone made by spinning a curve, with a surround ring and a dust cap.
      const conePts = [new THREE.Vector2(0.25, -0.05), new THREE.Vector2(0.5, 0.05), new THREE.Vector2(0.75, 0.16), new THREE.Vector2(0.88, 0.22)];
      const coneMat = new THREE.MeshStandardMaterial({ color: 0x1c2533, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
      const woofer = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.LatheGeometry(conePts, 48), coneMat);
      cone.rotation.x = -Math.PI / 2;
      woofer.add(cone);
      const surround = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 12, 64), new THREE.MeshStandardMaterial({ color: 0x2a3444, roughness: 0.8 }));
      surround.position.z = 0.22;
      woofer.add(surround);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9400d3, emissive: 0x3a0055, roughness: 0.3, metalness: 0.5 }));
      cap.rotation.x = Math.PI / 2;
      cap.position.z = -0.02;
      woofer.add(cap);
      woofer.position.set(0, -0.6, 0.78);
      speaker.add(woofer);

      const tweeter = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9cfd8, roughness: 0.2, metalness: 0.9 }));
      tweeter.rotation.x = Math.PI / 2;
      tweeter.position.set(0, 1.1, 0.83);
      speaker.add(tweeter);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 40), new THREE.MeshStandardMaterial({ color: 0x2a3444 }));
      ring.position.set(0, 1.1, 0.84);
      speaker.add(ring);

      // Sound waves: rings that grow forward from the woofer and fade.
      const waveCount = small ? 4 : 6;
      const waves: { mesh: InstanceType<typeof THREE.Mesh>; mat: InstanceType<typeof THREE.MeshBasicMaterial>; offset: number }[] = [];
      const waveGeo = new THREE.TorusGeometry(1, 0.018, 6, 96);
      for (let i = 0; i < waveCount; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff8fb1 : 0xb14dff, transparent: true, opacity: 0, depthWrite: false });
        const mesh = new THREE.Mesh(waveGeo, mat);
        speaker.add(mesh);
        waves.push({ mesh, mat, offset: i / waveCount });
      }

      // A few floating specks of light for depth.
      const dots = new THREE.BufferGeometry();
      const n = small ? 120 : 260;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 14;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 8;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 2;
      }
      dots.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const specks = new THREE.Points(dots, new THREE.PointsMaterial({ color: 0xe8b4ff, size: 0.035, transparent: true, opacity: 0.6 }));
      scene.add(specks);

      speaker.rotation.y = -0.45;
      speaker.scale.setScalar(small ? 0.85 : 1);

      let px = 0;
      let py = 0;
      const onPointer = (e: PointerEvent) => {
        px = e.clientX / window.innerWidth - 0.5;
        py = e.clientY / window.innerHeight - 0.5;
      };
      window.addEventListener("pointermove", onPointer, { passive: true });

      const resize = () => {
        const w = el.clientWidth || 1;
        const h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      let visible = true;
      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !document.hidden) loop();
      });
      io.observe(el);
      const onVis = () => {
        if (!document.hidden && visible) loop();
      };
      document.addEventListener("visibilitychange", onVis);

      // Time only moves while playing, so Play carries on from where Pause stopped.
      let t = 0;
      let last = performance.now();
      let raf = 0;
      function frame(now: number) {
        raf = 0;
        if (!visible || document.hidden) return;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (pausedRef.current) {
          renderer.render(scene, camera);
          return;
        }
        t += dt;
        // A beat around 2 per second, with a softer off-beat.
        const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2)), 6) + 0.4 * Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 + 2.2)), 8);
        woofer.position.z = 0.78 + beat * 0.09;
        cap.scale.setScalar(1 + beat * 0.08);
        for (const w of waves) {
          const p = (t * 0.35 + w.offset) % 1;
          const s = 0.9 + p * 2.1;
          w.mesh.scale.set(s, s, s);
          w.mesh.position.set(0, -0.6, 0.85 + p * 2.6);
          w.mat.opacity = Math.sin(p * Math.PI) * (1 - p) * 0.9;
        }
        speaker.rotation.y += ((-0.45 + px * 0.5 + Math.sin(t * 0.3) * 0.12) - speaker.rotation.y) * 0.05;
        speaker.rotation.x += ((py * 0.25 + 0.05) - speaker.rotation.x) * 0.05;
        specks.rotation.y = t * 0.02;
        renderer.render(scene, camera);
        raf = requestAnimationFrame(frame);
      }
      function loop() {
        if (!raf) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      }
      kick.current = loop;
      loop();
      setLive(true);

      stop = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener("pointermove", onPointer);
        document.removeEventListener("visibilitychange", onVis);
        renderer.dispose();
        scene.traverse((o) => {
          const m = o as { geometry?: { dispose(): void }; material?: { dispose(): void } };
          m.geometry?.dispose();
          m.material?.dispose();
        });
        canvas.remove();
      };
    })().catch(() => {
      // If three.js can't start, the level meter simply stays.
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  const label = paused ? "Play animation" : "Pause animation";
  return (
    <div className={paused ? "h2-scene-wrap is-paused" : "h2-scene-wrap"}>
      <div ref={host} className={live ? "h2-scene is-live" : "h2-scene"} aria-hidden="true">
        {!live && fallback}
      </div>
      {canPause && (
        <button type="button" className="h2-pause" onClick={toggle} title={label}>
          <Icon name={paused ? "play" : "pause"} />
          <span className="visually-hidden">{label}</span>
        </button>
      )}
    </div>
  );
}
