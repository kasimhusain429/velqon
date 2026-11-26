"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  Compass,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Sparkles,
  ArrowRight,
  Eye,
  Map,
} from "lucide-react";
import { GalleryFloor, GalleryHotspot, WalkthroughStation, galleryFloors } from "@/lib/galleryData";
import { evaluateCameraTransform } from "@/lib/cameraPaths";
import { lenisScrollTo } from "@/app/components/SmoothScroll";
import { disposeSceneResources } from "@/lib/threeDispose";
import GalleryAsideDrawer from "./GalleryAsideDrawer";
import GalleryAudioPlayer from "./GalleryAudioPlayer";
import GalleryFloorSelector from "./GalleryFloorSelector";
import LocationsModal from "./LocationsModal";
import MaterialLibraryModal from "./MaterialLibraryModal";
import WalkthroughRouteMapModal from "./WalkthroughRouteMapModal";

interface Props {
  currentFloor: GalleryFloor;
  onSelectFloor: (floor: GalleryFloor) => void;
  onExitToIsometric: () => void;
}

export default function ScrollWalkthrough3D({
  currentFloor,
  onSelectFloor,
  onExitToIsometric,
}: Props) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHolderRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(true);
  const [containerWidth, setContainerWidth] = useState(1440);
  const [activeStationIndex, setActiveStationIndex] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [freeLookMode, setFreeLookMode] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState<GalleryHotspot | null>(null);

  const [routeMapOpen, setRouteMapOpen] = useState(false);
  const [storyCardCollapsed, setStoryCardCollapsed] = useState(false);
  const [locationsOpen, setLocationsOpen] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const activeModelRef = useRef<THREE.Group | null>(null);

  const targetProgressRef = useRef(0);
  const smoothedProgressRef = useRef(0);
  const programmaticTargetRef = useRef<{ progress: number; until: number } | null>(null);

  const freeLookModeRef = useRef(freeLookMode);
  useEffect(() => {
    freeLookModeRef.current = freeLookMode;
  }, [freeLookMode]);

  const mouseOffsetRef = useRef({ x: 0, y: 0 });
  const mouseTargetRef = useRef({ x: 0, y: 0 });

  const isDraggingRef = useRef(false);
  const prevMouseRef = useRef({ x: 0, y: 0 });
  const freeLookEulerRef = useRef(new THREE.Euler(0, 0, 0, "YXZ"));
  const freeLookTargetEulerRef = useRef(new THREE.Euler(0, 0, 0, "YXZ"));

  const [screenHotspots, setScreenHotspots] = useState<
    { hotspot: GalleryHotspot; x: number; y: number; visible: boolean }[]
  >([]);

  const stations = useMemo(() => currentFloor.stations || [], [currentFloor.stations]);
  const currentStation = stations[activeStationIndex] || stations[0];

  const playSfx = useCallback((soundFile: string) => {
    try {
      const audio = new Audio(`/audio/${soundFile}`);
      audio.volume = 0.35;
      audio.play().catch(() => { });
    } catch { }
  }, []);

  // Reset scroll cleanly when component mounts for a floor
  useEffect(() => {
    targetProgressRef.current = 0;
    smoothedProgressRef.current = 0;
    programmaticTargetRef.current = null;
    lenisScrollTo(0, { immediate: true });
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [currentFloor.slug]);

  // Initialize Three.js Scene, Camera, Lighting, Model (never tears down on freeLookMode toggle)
  useEffect(() => {
    const mount = canvasHolderRef.current;
    if (!mount) return;

    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;
    setContainerWidth(width);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141312);
    sceneRef.current = scene;

    const getDeviceFov = (w: number, floorSlug?: string) => {
      if (floorSlug === "ground-floor") {
        if (w < 640) return 32;
        if (w < 1024) return 28;
        return 23;
      }
      if (w < 640) return 68;
      if (w < 1024) return 56;
      return 45;
    };

    const camera = new THREE.PerspectiveCamera(
      getDeviceFov(width, currentFloor.slug),
      width / Math.max(height, 1),
      0.1,
      150
    );
    const initialPos = new THREE.Vector3();
    const initialQuat = new THREE.Quaternion();
    evaluateCameraTransform(
      currentFloor.slug,
      targetProgressRef.current || 0,
      initialPos,
      initialQuat
    );
    camera.position.copy(initialPos);
    camera.quaternion.copy(initialQuat);
    freeLookEulerRef.current.setFromQuaternion(camera.quaternion);
    freeLookTargetEulerRef.current.copy(freeLookEulerRef.current);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setLoading(false);
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost, false);

    const texLoader = new THREE.TextureLoader();
    texLoader.load("/pov_env.jpg", (envTex) => {
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = envTex;
    });

    const ambientLight = new THREE.AmbientLight(0xfff3e2, 1.4);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffedd5, 1.9);
    keyLight.position.set(10, 20, 10);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xced8e8, 1.1);
    fillLight.position.set(-15, 12, -15);
    scene.add(fillLight);

    let cancelled = false;
    const loader = new GLTFLoader();
    loader.load(
      currentFloor.modelPath,
      (gltf) => {
        if (cancelled) return;
        const model = gltf.scene;
        model.position.set(0, 0, 0);
        model.scale.set(1, 1, 1);

        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            if (mesh.material) {
              const mat = mesh.material as THREE.MeshStandardMaterial;
              mat.roughness = Math.min(Math.max(mat.roughness, 0.15), 0.9);
              mat.envMapIntensity = 1.25;
            }
          }
        });

        scene.add(model);
        activeModelRef.current = model;

        if (currentFloor.slug === "ground-floor") {
          const extGroup = new THREE.Group();
          extGroup.name = "gf_portal_enclosure";

          const floorGeo = new THREE.PlaneGeometry(70, 24);
          const floorMat = new THREE.MeshStandardMaterial({
            color: 0xded7c8,
            roughness: 0.72,
            metalness: 0.05,
            side: THREE.DoubleSide,
          });
          const floorMesh = new THREE.Mesh(floorGeo, floorMat);
          floorMesh.rotation.x = -Math.PI / 2;
          floorMesh.position.set(0, 0, 27);
          floorMesh.receiveShadow = true;
          extGroup.add(floorMesh);

          const ceilGeo = new THREE.PlaneGeometry(70, 24);
          const ceilMat = new THREE.MeshStandardMaterial({
            color: 0xe4dfd4,
            roughness: 0.88,
            metalness: 0.0,
            side: THREE.DoubleSide,
          });
          const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
          ceilMesh.rotation.x = Math.PI / 2;
          ceilMesh.position.set(0, 4.3, 27);
          ceilMesh.receiveShadow = true;
          extGroup.add(ceilMesh);

          const wallMat = new THREE.MeshStandardMaterial({
            color: 0xd6cdbf,
            roughness: 0.82,
            metalness: 0.05,
            side: THREE.DoubleSide,
          });

          const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.3), wallMat);
          leftWall.rotation.y = Math.PI / 2;
          leftWall.position.set(-26.1, 2.15, 27);
          extGroup.add(leftWall);

          const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.3), wallMat);
          rightWall.rotation.y = -Math.PI / 2;
          rightWall.position.set(32.0, 2.15, 27);
          extGroup.add(rightWall);

          const rearWall = new THREE.Mesh(new THREE.PlaneGeometry(70, 4.3), wallMat);
          rearWall.position.set(0, 2.15, 38.0);
          extGroup.add(rearWall);

          model.add(extGroup);
        }

        // Immediate eager render after adding model
        renderer.render(scene, camera);
        setLoading(false);
      },
      undefined,
      (err) => {
        if (cancelled) return;
        console.warn("Failed to load model:", currentFloor.modelPath, err);
        setLoading(false);
      }
    );

    let animId: number;
    const tempPos = new THREE.Vector3();
    const tempQuat = new THREE.Quaternion();
    let lastReportedProgress = -1;
    let lastStationIdx = -1;
    let lastHotspotSig = "";

    const renderLoop = () => {
      animId = requestAnimationFrame(renderLoop);
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;

      smoothedProgressRef.current +=
        (targetProgressRef.current - smoothedProgressRef.current) * 0.12;
      const progress = Math.max(0, Math.min(1, smoothedProgressRef.current));

      if (Math.abs(progress - lastReportedProgress) > 0.002) {
        lastReportedProgress = progress;
        setScrollProgress(progress);
      }

      mouseOffsetRef.current.x += (mouseTargetRef.current.x - mouseOffsetRef.current.x) * 0.05;
      mouseOffsetRef.current.y += (mouseTargetRef.current.y - mouseOffsetRef.current.y) * 0.05;

      const isFreeLook = freeLookModeRef.current;
      evaluateCameraTransform(
        currentFloor.slug,
        progress,
        tempPos,
        tempQuat,
        !isFreeLook ? mouseOffsetRef.current : undefined
      );

      camera.position.copy(tempPos);

      if (!isFreeLook) {
        camera.quaternion.copy(tempQuat);
        freeLookEulerRef.current.setFromQuaternion(camera.quaternion);
        freeLookTargetEulerRef.current.copy(freeLookEulerRef.current);
      } else {
        freeLookEulerRef.current.x +=
          (freeLookTargetEulerRef.current.x - freeLookEulerRef.current.x) * 0.08;
        freeLookEulerRef.current.y +=
          (freeLookTargetEulerRef.current.y - freeLookEulerRef.current.y) * 0.08;
        camera.quaternion.setFromEuler(freeLookEulerRef.current);
      }

      if (stations.length > 0) {
        let bestIdx = 0;
        let minDiff = 999;
        stations.forEach((st, idx) => {
          const diff = Math.abs(st.progress - progress);
          if (diff < minDiff) {
            minDiff = diff;
            bestIdx = idx;
          }
        });
        if (bestIdx !== lastStationIdx) {
          lastStationIdx = bestIdx;
          setActiveStationIndex(bestIdx);
        }
      }

      if (currentFloor.hotspots.length > 0) {
        const tempV = new THREE.Vector3();
        const updated = currentFloor.hotspots.map((hs) => {
          tempV.set(hs.position[0], hs.position[1], hs.position[2]);
          tempV.project(camera);
          const isVisible = tempV.z < 1;
          const x = (tempV.x * 0.5 + 0.5) * w;
          const y = (-(tempV.y * 0.5) + 0.5) * h;
          return { hotspot: hs, x, y, visible: isVisible };
        });
        const sig = updated
          .map((u) => `${u.hotspot.id}:${Math.round(u.x)}:${Math.round(u.y)}:${u.visible ? 1 : 0}`)
          .join("|");
        if (sig !== lastHotspotSig) {
          lastHotspotSig = sig;
          setScreenHotspots(updated);
        }
      }

      renderer.render(scene, camera);
    };

    renderLoop();

    const handleResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      setContainerWidth(w);
      camera.fov = getDeviceFov(w, currentFloor.slug);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      cancelAnimationFrame(animId);
      disposeSceneResources(scene);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [currentFloor, stations]);

  const jumpToStation = useCallback(
    (station: WalkthroughStation) => {
      playSfx("click.mp3");
      targetProgressRef.current = station.progress;
      programmaticTargetRef.current = {
        progress: station.progress,
        until: performance.now() + 1000,
      };
      const container = containerRef.current;
      if (!container) return;

      const totalScrollable = container.scrollHeight - window.innerHeight;
      if (totalScrollable <= 0) return;
      const targetScrollY = container.offsetTop + station.progress * totalScrollable;
      lenisScrollTo(targetScrollY, { duration: 0.75 });
    },
    [playSfx]
  );

  const handlePrevSpace = useCallback(() => {
    if (!stations.length) return;
    const prevIdx = (activeStationIndex - 1 + stations.length) % stations.length;
    jumpToStation(stations[prevIdx]);
  }, [activeStationIndex, stations, jumpToStation]);

  const handleNextSpace = useCallback(() => {
    if (!stations.length) return;
    const nextIdx = (activeStationIndex + 1) % stations.length;
    jumpToStation(stations[nextIdx]);
  }, [activeStationIndex, stations, jumpToStation]);

  // Dual Scroll Listener: Native Scroll + Wheel/Touch/Keyboard
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (
        programmaticTargetRef.current &&
        performance.now() < programmaticTargetRef.current.until
      ) {
        return;
      }
      const rect = container.getBoundingClientRect();
      const totalScrollable = container.scrollHeight - window.innerHeight;
      if (totalScrollable <= 0) return;

      const currentScroll = -rect.top;
      const p = Math.max(0, Math.min(1, currentScroll / totalScrollable));
      targetProgressRef.current = p;
    };

    const handleWheel = (e: WheelEvent) => {
      if (activeHotspot || locationsOpen || materialsOpen || routeMapOpen) return;
      programmaticTargetRef.current = null;
      const delta = e.deltaY;
      targetProgressRef.current = Math.max(
        0,
        Math.min(1, targetProgressRef.current + delta * 0.0006)
      );
    };

    let touchStartY = 0;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) touchStartY = e.touches[0].clientY;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (activeHotspot || locationsOpen || materialsOpen || routeMapOpen || e.touches.length === 0)
        return;
      programmaticTargetRef.current = null;
      const touchY = e.touches[0].clientY;
      const deltaY = touchStartY - touchY;
      touchStartY = touchY;
      targetProgressRef.current = Math.max(
        0,
        Math.min(1, targetProgressRef.current + deltaY * 0.0015)
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeHotspot || locationsOpen || materialsOpen || routeMapOpen) return;
      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "ArrowRight") {
        e.preventDefault();
        handleNextSpace();
      } else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrevSpace();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", handleWheel, { passive: true });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeHotspot, locationsOpen, materialsOpen, routeMapOpen, handleNextSpace, handlePrevSpace]);

  const handleMouseMove = (e: React.MouseEvent) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = -(e.clientY / window.innerHeight) * 2 + 1;
    mouseTargetRef.current = { x: nx, y: ny };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!freeLookMode) return;
    isDraggingRef.current = true;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!freeLookMode || !isDraggingRef.current) return;
    const deltaX = e.clientX - prevMouseRef.current.x;
    const deltaY = e.clientY - prevMouseRef.current.y;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };

    freeLookTargetEulerRef.current.y -= deltaX * 0.003;
    freeLookTargetEulerRef.current.x -= deltaY * 0.0025;
    freeLookTargetEulerRef.current.x = Math.max(
      -Math.PI / 3,
      Math.min(Math.PI / 3, freeLookTargetEulerRef.current.x)
    );
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  useEffect(() => {
    if (!isAutoPlaying) return;

    const interval = setInterval(() => {
      const container = containerRef.current;
      if (!container) return;

      const totalScrollable = container.scrollHeight - window.innerHeight;
      const nextProgress = targetProgressRef.current + 0.0025;

      if (nextProgress >= 1.0) {
        targetProgressRef.current = 1.0;
        setIsAutoPlaying(false);
        return;
      }

      targetProgressRef.current = nextProgress;
      lenisScrollTo(container.offsetTop + nextProgress * totalScrollable, { immediate: true });
    }, 30);

    return () => clearInterval(interval);
  }, [isAutoPlaying]);

  const handleHotspotClick = (hs: GalleryHotspot) => {
    playSfx("pin.mp3");
    setActiveHotspot(hs);
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      style={{ height: `${Math.max(4, stations.length) * 80}vh` }}
      className="relative w-full bg-[#08080a] text-[#e8e4dc]"
    >
      {/* Sticky Viewport Container */}
      <div className="sticky top-0 h-[100dvh] w-full overflow-hidden select-none">
        {/* Full-bleed Three.js Canvas */}
        <div
          ref={canvasHolderRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`absolute inset-0 z-0 ${freeLookMode ? "cursor-grab active:cursor-grabbing" : "cursor-default"
            }`}
        />

        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 bg-[#141312]/95 backdrop-blur-xl flex flex-col items-center justify-center gap-4 z-50">
            <div className="w-10 h-10 rounded-full border-2 border-[#c9a96e]/20 border-t-[#c9a96e] animate-spin" />
            <span className="text-xs tracking-[0.3em] text-[#d4cdc0] uppercase font-serif text-center px-4">
              Loading 3D Architectural Walkthrough...
            </span>
          </div>
        )}

        {/* Architectural Framed Border */}
        <div className="absolute inset-2.5 sm:inset-5 border border-white/10 rounded-sm pointer-events-none z-20" />

        {/* 2D Projected Hotspot Eye Pins */}
        {screenHotspots.map(({ hotspot, x, y, visible }) => {
          if (!visible || x < 24 || x > containerWidth - 24) return null;
          const isSelected = activeHotspot?.id === hotspot.id;

          return (
            <div
              key={hotspot.id}
              style={{
                transform: `translate3d(${x}px, ${y}px, 0)`,
              }}
              className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-auto"
            >
              <div className="relative group">
                <span className="absolute -inset-2.5 rounded-full bg-white/40 animate-ping opacity-60 pointer-events-none" />
                <button
                  onClick={() => handleHotspotClick(hotspot)}
                  aria-label={`Inspect ${hotspot.name}`}
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 backdrop-blur-sm cursor-pointer ${isSelected
                    ? "bg-[#c5a880] text-black scale-110"
                    : "bg-white/95 text-black hover:scale-115 hover:bg-white"
                    }`}
                >
                  <Eye className="w-5 h-5 stroke-[2.2]" />
                </button>

                <div className="hidden md:group-hover:block absolute left-14 top-1/2 -translate-y-1/2 w-64 bg-black/90 border border-white/20 p-3 rounded shadow-2xl text-left pointer-events-none backdrop-blur-md">
                  <span className="text-[9px] tracking-[0.25em] text-[#c5a880] uppercase block">
                    Spatial Detail
                  </span>
                  <p className="text-xs font-serif text-[#fafafa] font-medium leading-snug">
                    {hotspot.name}
                  </p>
                  <p className="text-[10px] text-[#888888] tracking-wider mt-0.5">
                    Click to view photography & specs →
                  </p>
                </div>
              </div>
            </div>
          );
        })}

        {/* Structured Non-Overlapping HUD Layout */}
        <div className="absolute inset-0 z-30 pointer-events-none flex flex-col justify-between pt-20 sm:pt-24 pb-5 px-3 sm:px-8 md:px-12 [@media(max-height:520px)]:pt-[70px] [@media(max-height:520px)]:pb-3">
          {/* Top Walkthrough Controls Bar */}
          <header className="flex flex-wrap [@media(max-height:520px)]:flex-nowrap items-center justify-between gap-2 pointer-events-none shrink-0">
            {/* Left: Exit & Tour Route */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 pointer-events-auto">
              <Link
                href="/"
                onClick={() => {
                  if (onExitToIsometric) onExitToIsometric();
                }}
                className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-[#08080a]/85 hover:bg-[#c5a880] text-white hover:text-black border border-white/20 text-[10px] sm:text-xs font-mono tracking-[0.14em] sm:tracking-[0.2em] uppercase backdrop-blur-md transition-all duration-300 cursor-pointer shadow-lg whitespace-nowrap"
                title="Return to VELQON Atelier 3D Model Overview"
              >
                <span>← 3D Overview</span>
              </Link>

              <button
                onClick={() => {
                  setRouteMapOpen(true);
                  playSfx("click.mp3");
                }}
                aria-label="Open Tour Route Map"
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-[#0c0c10]/85 hover:bg-[#1a1a24] text-[#c5a880] border border-[#c5a880]/40 hover:border-[#c5a880] text-[10px] sm:text-xs font-mono tracking-wider uppercase backdrop-blur-md transition-all cursor-pointer shadow-lg group whitespace-nowrap"
                title="Open Interactive Floor Plan Blueprint Route Map"
              >
                <Map className="w-3.5 h-3.5 transition-transform group-hover:scale-110" />
                <span className="hidden lg:inline">Tour Route</span>
              </button>
            </div>

            {/* Center: Quick Space Navigator */}
            <div className="flex items-center gap-1 sm:gap-1.5 p-1 rounded-full bg-[#0c0c10]/90 border border-white/15 backdrop-blur-xl pointer-events-auto shadow-2xl">
              <button
                onClick={handlePrevSpace}
                aria-label="Previous Space"
                className="p-1.5 sm:p-2 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Go to Previous Space"
              >
                <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              <button
                onClick={() => setRouteMapOpen(true)}
                className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10.5px] sm:text-xs font-mono tracking-wider text-[#fafafa] hover:text-[#c5a880] transition-colors cursor-pointer whitespace-nowrap"
                title="Click to view all spaces on the route"
              >
                <span className="text-[#c5a880] font-bold">0{activeStationIndex + 1}</span>
                <span className="text-white/30">/</span>
                <span className="text-white/50">0{stations.length}</span>
                <span className="hidden xl:inline font-serif text-xs border-l border-white/15 pl-2 ml-1 text-white/90">
                  {currentStation?.spaceName?.split("&")[0]?.trim()}
                </span>
              </button>

              <button
                onClick={handleNextSpace}
                aria-label="Next Space"
                className="p-1.5 sm:p-2 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Go to Next Space"
              >
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>

            {/* Right: Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
              <button
                onClick={() => {
                  setFreeLookMode(!freeLookMode);
                  playSfx("click.mp3");
                }}
                aria-label="Toggle 360 Free Look"
                aria-pressed={freeLookMode}
                className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full border text-[10px] sm:text-xs font-mono tracking-wider uppercase backdrop-blur-md transition-all cursor-pointer whitespace-nowrap ${freeLookMode
                  ? "bg-[#c5a880] text-black border-[#c5a880] font-medium"
                  : "bg-[#0c0c10]/80 text-white border-white/20 hover:bg-white/20"
                  }`}
                title="Toggle 360° Free Look"
              >
                <Compass className={`w-3.5 h-3.5 ${freeLookMode ? "text-black" : "text-[#c5a880]"}`} />
                <span className="hidden lg:inline">
                  {freeLookMode ? "Free Look" : "360° Look"}
                </span>
              </button>

              <button
                onClick={() => {
                  setIsAutoPlaying(!isAutoPlaying);
                  playSfx("click.mp3");
                }}
                aria-label={isAutoPlaying ? "Pause Auto Tour" : "Start Auto Tour"}
                aria-pressed={isAutoPlaying}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-[#0c0c10]/80 hover:bg-white/20 text-white border border-white/20 text-[10px] sm:text-xs font-mono tracking-wider uppercase backdrop-blur-md transition-all cursor-pointer whitespace-nowrap"
                title={isAutoPlaying ? "Pause Cinematic Auto-Tour" : "Play Cinematic Auto-Tour"}
              >
                {isAutoPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[#c5a880]" />
                    <span className="hidden lg:inline">Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#c5a880]" />
                    <span className="hidden lg:inline">Auto Tour</span>
                  </>
                )}
              </button>
            </div>
          </header>

          {/* Middle Section: Storytelling Card (Left) + Vertical Route Timeline (Desktop Right) */}
          <div className="flex-1 min-h-0 flex items-start justify-between gap-4 py-2 sm:py-4 [@media(max-height:520px)]:py-1.5 overflow-hidden">
            {/* Editorial Architectural Storytelling Card */}
            {currentStation && (
              <div className="w-full sm:max-w-md [@media(max-height:520px)]:max-w-sm max-h-full flex flex-col pointer-events-none transition-all duration-300">
                {storyCardCollapsed ? (
                  <button
                    onClick={() => setStoryCardCollapsed(false)}
                    className="pointer-events-auto self-start flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0c0c10]/90 border border-[#c5a880]/50 text-white backdrop-blur-xl shadow-2xl text-xs font-serif cursor-pointer hover:border-[#c5a880]"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#c5a880] animate-pulse" />
                    <span className="font-mono text-[10px] text-[#c5a880]">
                      0{activeStationIndex + 1}
                    </span>
                    <span className="line-clamp-1">{currentStation.spaceName}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#c5a880] ml-1 shrink-0" />
                  </button>
                ) : (
                  <div className="bg-[#0c0c10]/90 border border-white/15 p-3.5 sm:p-6 [@media(max-height:520px)]:p-2.5 rounded-sm backdrop-blur-xl shadow-2xl space-y-2.5 sm:space-y-3.5 [@media(max-height:520px)]:space-y-1.5 pointer-events-auto overflow-y-auto scrollbar-thin max-h-full">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 [@media(max-height:520px)]:pb-1">
                      <span className="text-[10px] sm:text-[11px] font-mono tracking-[0.2em] sm:tracking-[0.25em] text-[#c5a880] uppercase font-bold">
                        Station {currentStation.step} of 0{stations.length}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono tracking-widest text-white/50 uppercase">
                          {Math.round(scrollProgress * 100)}% Explored
                        </span>
                        <button
                          onClick={() => setStoryCardCollapsed(true)}
                          className="p-1 text-white/40 hover:text-white transition-colors cursor-pointer"
                          aria-label="Minimize Space Details"
                          title="Minimize Space Details"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h2 className="font-serif text-lg sm:text-2xl md:text-3xl [@media(max-height:520px)]:text-base text-white font-normal tracking-tight leading-snug">
                        {currentStation.spaceName}
                      </h2>
                      <p className="text-[11px] sm:text-xs font-serif italic text-[#c5a880] mt-0.5 [@media(max-height:520px)]:hidden">
                        {currentStation.subtitle}
                      </p>
                    </div>

                    <p className="text-xs sm:text-sm text-[#b8b4ab] font-light leading-relaxed line-clamp-2 sm:line-clamp-none [@media(max-height:520px)]:hidden">
                      {currentStation.architecturalThesis}
                    </p>

                    <div className="pt-2 border-t border-white/10 space-y-1 text-[10.5px] sm:text-xs text-[#8c887e] [@media(max-height:520px)]:hidden">
                      <div className="flex justify-between gap-3">
                        <span className="text-white/40 shrink-0">Featured Material:</span>
                        <span className="text-white font-medium text-right truncate">
                          {currentStation.featuredMaterial}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-white/40 shrink-0">Surface Finish:</span>
                        <span className="text-[#c5a880] font-mono text-right truncate">
                          {currentStation.finish}
                        </span>
                      </div>
                      <div className="hidden sm:flex justify-between gap-3">
                        <span className="text-white/40 shrink-0">Architectural Metric:</span>
                        <span className="text-white/80 font-mono text-right truncate">
                          {currentStation.dimension}
                        </span>
                      </div>
                    </div>

                    <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-2">
                      {currentStation.hotspotId && (
                        <button
                          onClick={() => {
                            const hs = currentFloor.hotspots.find(
                              (h) => h.id === currentStation.hotspotId
                            );
                            if (hs) handleHotspotClick(hs);
                          }}
                          className="flex-1 py-2 px-3 rounded bg-white/10 hover:bg-white text-white hover:text-black border border-white/20 text-[10.5px] sm:text-[11px] font-serif tracking-[0.15em] uppercase transition-all duration-300 flex items-center justify-center gap-1.5 group cursor-pointer whitespace-nowrap"
                        >
                          <span>Inspect Palette</span>
                          <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
                        </button>
                      )}

                      <button
                        onClick={() => setRouteMapOpen(true)}
                        className="py-2 px-3 rounded bg-white/5 hover:bg-white/15 text-[#c5a880] border border-white/10 text-[10.5px] sm:text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                        title="View Route Map Blueprint"
                      >
                        <Map className="w-3 h-3" />
                        <span>Route Map</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Desktop Right Vertical Station Scrubber Timeline */}
            <div className="hidden lg:flex flex-col items-end gap-2 self-center pointer-events-auto shrink-0 bg-[#0c0c10]/78 border border-white/10 backdrop-blur-md px-3.5 py-3 rounded-sm shadow-xl">
              <div className="flex items-center gap-2 mb-1.5 border-b border-white/10 pb-1.5 w-full justify-end">
                <span className="text-[9px] font-mono tracking-[0.25em] text-[#c5a880] uppercase">
                  Tour Route
                </span>
                <button
                  onClick={() => setRouteMapOpen(true)}
                  className="text-[9px] font-mono text-white/75 hover:text-white underline cursor-pointer"
                >
                  Map
                </button>
              </div>
              {stations.map((st, idx) => {
                const isActive = activeStationIndex === idx;
                return (
                  <button
                    key={st.id}
                    onClick={() => jumpToStation(st)}
                    className={`group flex items-center gap-3 py-1 text-right transition-all duration-300 cursor-pointer ${isActive ? "text-[#c5a880]" : "text-white/75 hover:text-white"
                      }`}
                  >
                    <span
                      className={`text-xs font-serif tracking-wider transition-all duration-300 ${isActive
                        ? "opacity-100 translate-x-0 font-medium"
                        : "opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0"
                        }`}
                    >
                      {st.spaceName.split("&")[0].trim()}
                    </span>
                    <span className="font-mono text-[11px] tracking-wider w-5">{st.step}</span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${isActive
                        ? "bg-[#c5a880] scale-125 ring-4 ring-[#c5a880]/20"
                        : "bg-white/35 group-hover:bg-white/80"
                        }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Zone: Completion Card + Mobile Pills + Floor/Audio Bar */}
          <div className="flex flex-col gap-2.5 [@media(max-height:520px)]:gap-1.5 shrink-0 pointer-events-none">
            {scrollProgress >= 0.95 && (
              <div className="self-center flex flex-col items-center gap-2 bg-[#0c0c10]/95 border border-[#c5a880]/50 p-3 sm:p-5 rounded-sm shadow-2xl backdrop-blur-2xl animate-fade-in pointer-events-auto max-w-sm sm:max-w-md w-full text-center">
                <div className="flex items-center gap-2 text-[10px] sm:text-xs font-mono tracking-widest text-[#c5a880] uppercase">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Complete Floor Explored · {currentFloor.name}</span>
                </div>
                <p className="hidden sm:block text-xs text-[#a3a3a8] font-light">
                  You have traversed the entire architectural corridor sequence on this level.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    onClick={() => jumpToStation(stations[0])}
                    className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-[2px] bg-white/10 hover:bg-white/20 border border-white/15 text-[10.5px] sm:text-xs font-mono uppercase tracking-wider text-white transition-colors cursor-pointer"
                  >
                    ↺ Replay
                  </button>
                  <button
                    onClick={() => {
                      const nextFloor =
                        currentFloor.slug === "ground-floor"
                          ? galleryFloors.find((f) => f.slug === "first-floor")
                          : galleryFloors.find((f) => f.slug === "ground-floor");
                      if (nextFloor) onSelectFloor(nextFloor);
                    }}
                    className="px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-[2px] bg-[#c5a880] hover:bg-[#d6b991] border border-[#c5a880] text-[10.5px] sm:text-xs font-mono uppercase tracking-wider text-black font-medium transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <span>
                      {currentFloor.slug === "ground-floor"
                        ? "First Floor (+1) →"
                        : "Explore Next Floor →"}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Mobile & Tablet Horizontal Station Pill Strip */}
            <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-0.5 pointer-events-auto scrollbar-none">
              {stations.map((st, idx) => {
                const isActive = activeStationIndex === idx;
                return (
                  <button
                    key={st.id}
                    onClick={() => jumpToStation(st)}
                    className={`px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-serif whitespace-nowrap transition-all border shrink-0 cursor-pointer ${isActive
                      ? "bg-[#c5a880] text-black border-[#c5a880] font-medium"
                      : "bg-black/75 text-white/75 border-white/15 hover:bg-black/90"
                      }`}
                  >
                    {st.step}. {st.spaceName.split("&")[0].trim()}
                  </button>
                );
              })}
            </div>

            {/* Bottom Controls Row: Floor Selector (Left) + Audio Player (Right) */}
            <div className="flex items-center justify-between gap-3 pointer-events-none">
              <GalleryFloorSelector
                currentFloor={currentFloor}
                onSelectFloor={onSelectFloor}
                embedded
              />
              <GalleryAudioPlayer embedded />
            </div>
          </div>
        </div>

        {/* Global Interactive Route Scrubber along Bottom Edge */}
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const ratio = Math.max(0, Math.min(1, clickX / rect.width));
            targetProgressRef.current = ratio;
            programmaticTargetRef.current = {
              progress: ratio,
              until: performance.now() + 1000,
            };
            const container = containerRef.current;
            if (container) {
              const total = container.scrollHeight - window.innerHeight;
              if (total > 0) {
                lenisScrollTo(container.offsetTop + ratio * total, { duration: 0.75 });
              }
            }
          }}
          className="absolute bottom-0 left-0 right-0 h-3 bg-white/5 hover:bg-white/15 transition-colors cursor-pointer group z-40"
          title="Click anywhere along the timeline to scrub through the walkthrough route"
        >
          <div
            style={{ width: `${scrollProgress * 100}%` }}
            className="h-full bg-gradient-to-r from-[#c5a880] via-[#e6d5b8] to-[#c5a880] transition-all duration-75 relative"
          >
            <span className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-lg border border-[#c5a880] scale-0 group-hover:scale-100 transition-transform" />
          </div>

          {stations.map((st) => (
            <div
              key={st.id}
              style={{ left: `${st.progress * 100}%` }}
              className="absolute top-0 bottom-0 w-[2px] bg-white/20 group-hover:bg-white/50 pointer-events-none"
            />
          ))}
        </div>
      </div>

      {/* Interactive 2D Blueprint Route Map Modal */}
      <WalkthroughRouteMapModal
        isOpen={routeMapOpen}
        onClose={() => setRouteMapOpen(false)}
        currentFloor={currentFloor}
        activeStationIndex={activeStationIndex}
        currentProgress={scrollProgress}
        onSelectStation={(st) => jumpToStation(st)}
      />

      {/* Slide-Over Detailed Drawer */}
      <GalleryAsideDrawer
        hotspot={activeHotspot}
        onClose={() => setActiveHotspot(null)}
        onOpenMaterials={() => setMaterialsOpen(true)}
        onOpenContact={() => router.push("/contact")}
      />

      {/* Modals */}
      <LocationsModal
        isOpen={locationsOpen}
        onClose={() => setLocationsOpen(false)}
        onSelectContact={() => router.push("/contact")}
      />

      <MaterialLibraryModal
        isOpen={materialsOpen}
        onClose={() => setMaterialsOpen(false)}
      />
    </div>
  );
}
