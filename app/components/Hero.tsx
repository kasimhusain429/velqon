"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  ArrowDown,
} from "lucide-react";
import GalleryViewer3D from "./gallery/GalleryViewer3D";
import { lenisScrollTo } from "./SmoothScroll";
import { galleryFloors, GalleryFloor, GalleryHotspot } from "@/lib/galleryData";

interface HeroProps {
  initialFloorSlug?: string;
  initialMode?: "isometric" | "walkthrough";
}

export default function Hero({
  initialFloorSlug = "ground-floor",
}: HeroProps) {
  const [currentFloor, setCurrentFloor] = useState<GalleryFloor>(() => {
    return (
      galleryFloors.find((f) => f.slug === initialFloorSlug) || galleryFloors[0]
    );
  });

  const [activeHotspot, setActiveHotspot] = useState<GalleryHotspot | null>(null);

  const currentIndex = galleryFloors.findIndex((f) => f.id === currentFloor.id);
  const prevFloor =
    currentIndex > 0
      ? galleryFloors[currentIndex - 1]
      : galleryFloors[galleryFloors.length - 1];
  const nextFloor =
    currentIndex < galleryFloors.length - 1
      ? galleryFloors[currentIndex + 1]
      : galleryFloors[0];

  const playSfx = useCallback((soundFile: string) => {
    try {
      const audio = new Audio(`/audio/${soundFile}`);
      audio.volume = 0.35;
      audio.play().catch(() => { });
    } catch { }
  }, []);

  const handleSelectFloor = (floor: GalleryFloor) => {
    playSfx("click.mp3");
    setCurrentFloor(floor);
    setActiveHotspot(null);
  };

  const scrollToNextSection = () => {
    lenisScrollTo("#philosophy", { duration: 1.1 });
  };

  return (
    <div className="relative w-full min-h-[100dvh] lg:h-[100dvh] lg:max-h-[1080px] bg-[#08080a] text-[#fafafa] overflow-hidden select-none flex flex-col justify-between pt-20 sm:pt-24 pb-4 sm:pb-7 [@media(max-height:520px)]:pt-[70px] [@media(max-height:520px)]:pb-2">
      {/* 1. Live Three.js 3D WebGL Canvas (interactive isometric model) */}
      <div className="absolute inset-0 z-0">
        <GalleryViewer3D
          currentFloor={currentFloor}
          mode="isometric"
          activeHotspot={activeHotspot}
          onSelectHotspot={setActiveHotspot}
          onEnterWalkthrough={() => { }}
          onExitWalkthrough={() => { }}
        />
      </div>

      {/* 2. Architectural Framed Viewport Border */}
      <div className="absolute inset-2.5 sm:inset-5 border border-white/10 rounded-sm pointer-events-none z-20" />

      {/* 3. Luxury Atmospheric Scrim Overlays (strong top/bottom contrast over 3D geometry) */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/20 to-[#08080a]/85 pointer-events-none z-10" />
      <div className="absolute inset-x-0 top-0 h-64 sm:h-72 bg-[radial-gradient(ellipse_at_top,rgba(8,8,10,0.82)_0%,rgba(8,8,10,0.45)_55%,transparent_100%)] pointer-events-none z-10" />

      {/* 4. Top Header & Brand Presentation */}
      <div className="relative z-20 flex flex-col items-center text-center px-4 pt-2 sm:pt-4 [@media(max-height:520px)]:pt-1 pointer-events-none">
        <div className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-1 rounded-full bg-[#0c0c10]/85 border border-white/15 backdrop-blur-md shadow-lg pointer-events-auto max-w-full [@media(max-height:460px)]:hidden">
          <span className="w-1.5 h-1.5 rounded-full bg-[#c5a880] animate-pulse shrink-0" />
          <span className="text-[8.5px] sm:text-[10px] tracking-[0.16em] sm:tracking-[0.28em] text-[#c5a880] uppercase font-mono whitespace-nowrap">
            DUBAI ATELIER · 25.2048° N, 55.2708° E
          </span>
        </div>

        <h1 className="mt-3 sm:mt-4 font-serif text-4xl sm:text-6xl md:text-7xl lg:text-8xl tracking-[0.18em] text-[#fafafa] font-normal uppercase drop-shadow-[0_12px_32px_rgba(0,0,0,0.95)] leading-none [@media(max-height:520px)]:mt-1 [@media(max-height:520px)]:text-3xl">
          VELQON
        </h1>
        <p className="mt-1.5 sm:mt-2 font-serif italic text-xs sm:text-sm md:text-base text-[#f0efec] tracking-wider max-w-lg px-3 py-0.5 rounded-full bg-[#08080a]/55 backdrop-blur-[2px] drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] [@media(max-height:520px)]:mt-1 [@media(max-height:460px)]:hidden">
          A residence unfolding in the continuous space
        </p>

        {/* 3D Interaction Hint Badge */}
        <div className="mt-2 flex items-center gap-2 text-[8.5px] sm:text-[10px] font-mono tracking-[0.18em] sm:tracking-[0.22em] text-[#d4d4d8] uppercase bg-[#08080a]/80 px-3 py-1 rounded-full border border-white/15 backdrop-blur-md [@media(max-height:520px)]:hidden">
          <Compass className="w-3 h-3 text-[#c5a880] shrink-0" />
          <span className="whitespace-nowrap">Drag to inspect 3D structure</span>
        </div>
      </div>

      {/* 5. Architectural Bottom Navigation Dock + Scroll Prompt */}
      <div className="relative z-30 flex flex-col items-center justify-center px-3 sm:px-4 pt-4 [@media(max-height:520px)]:pt-1.5 pointer-events-none">
        <div className="pointer-events-auto flex flex-col items-center gap-2.5 sm:gap-3 bg-[#0c0c10]/90 border border-white/15 backdrop-blur-2xl p-3 sm:p-5 [@media(max-height:520px)]:p-2.5 [@media(max-height:520px)]:gap-2 rounded-sm shadow-[0_20px_50px_rgba(0,0,0,0.85)] max-w-md sm:max-w-lg w-full">
          {/* Level Row */}
          <div className="flex items-center justify-between w-full gap-1.5 sm:gap-3">
            <button
              onClick={() => handleSelectFloor(prevFloor)}
              aria-label={`Previous Floor: ${prevFloor.name}`}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/[0.04] hover:bg-white/15 border border-white/15 text-[#fafafa] hover:text-[#c5a880] flex items-center justify-center transition-all cursor-pointer shrink-0"
              title={`Switch to ${prevFloor.name}`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[9.5px] sm:text-[10px] font-mono tracking-[0.2em] sm:tracking-[0.25em] text-[#c5a880] uppercase whitespace-nowrap">
                  Level {currentFloor.level}
                </span>
                <span className="text-white/20">·</span>
                <h2 className="font-serif text-sm sm:text-base text-[#fafafa] font-normal truncate">
                  {currentFloor.name}
                </h2>
              </div>

              {/* Floor Switcher Pills */}
              <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 mt-1.5">
                {galleryFloors.map((floor) => {
                  const isActive = currentFloor.id === floor.id;
                  return (
                    <button
                      key={floor.id}
                      onClick={() => handleSelectFloor(floor)}
                      className={`px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[8.5px] sm:text-[10px] font-mono tracking-wider uppercase whitespace-nowrap transition-all cursor-pointer ${isActive
                        ? "bg-[#c5a880] text-black font-semibold shadow-[0_0_12px_rgba(197,168,128,0.45)]"
                        : "bg-white/[0.04] hover:bg-white/[0.1] text-[#8c8c94] hover:text-white border border-white/10"
                        }`}
                    >
                      <span>
                        {floor.name.split(" ")[0]} ({floor.level})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={() => handleSelectFloor(nextFloor)}
              aria-label={`Next Floor: ${nextFloor.name}`}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/[0.04] hover:bg-white/15 border border-white/15 text-[#fafafa] hover:text-[#c5a880] flex items-center justify-center transition-all cursor-pointer shrink-0"
              title={`Switch to ${nextFloor.name}`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Action Buttons Row */}
          <div className="flex items-center gap-2 sm:gap-2.5 w-full pt-0.5">
            <Link
              href={`/walkthrough?floor=${currentFloor.slug}`}
              className="flex-1 py-2.5 sm:py-3 px-3 sm:px-4 bg-[#f7f7f5] hover:bg-[#c5a880] text-black rounded-[2px] text-[10px] sm:text-xs font-mono tracking-[0.14em] sm:tracking-[0.2em] uppercase font-medium shadow-[0_8px_25px_rgba(255,255,255,0.12)] hover:shadow-[0_8px_25px_rgba(197,168,128,0.35)] transition-all duration-300 flex items-center justify-center gap-1.5 sm:gap-2 group cursor-pointer text-center whitespace-nowrap"
            >
              <span>Step Inside Walkthrough</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1 shrink-0" />
            </Link>

            <Link
              href="/projects"
              className="py-2.5 sm:py-3 px-3 sm:px-4 border border-white/20 hover:border-[#c5a880] bg-white/[0.03] hover:bg-white/[0.08] text-[#fafafa] rounded-[2px] text-[10px] sm:text-xs font-mono tracking-[0.16em] uppercase font-light transition-all duration-300 flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              title="View Completed Architectural Works"
            >
              <span className="hidden sm:inline">Portfolio</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#c5a880]" />
            </Link>
          </div>
        </div>

        {/* Scroll Prompt Indicator */}
        <button
          onClick={scrollToNextSection}
          aria-label="Scroll down to explore atelier"
          className="mt-2 sm:mt-3 [@media(max-height:520px)]:mt-1.5 flex flex-col items-center gap-0.5 sm:gap-1 group cursor-pointer pointer-events-auto"
        >
          <span className="text-[8.5px] sm:text-[9px] tracking-[0.26em] sm:tracking-[0.3em] text-[#8c8c94] group-hover:text-[#c5a880] uppercase font-mono transition-colors">
            Scroll To Explore Atelier
          </span>
          <ArrowDown className="w-3 h-3 text-[#c5a880] animate-bounce" />
        </button>
      </div>
    </div>
  );
}
