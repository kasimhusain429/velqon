"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import GalleryViewer3D from "./GalleryViewer3D";
import ScrollWalkthrough3D from "./ScrollWalkthrough3D";
import GalleryHeader from "./GalleryHeader";
import GalleryFloorSelector from "./GalleryFloorSelector";
import GalleryAudioPlayer from "./GalleryAudioPlayer";
import GalleryAsideDrawer from "./GalleryAsideDrawer";
import LocationsModal from "./LocationsModal";
import MaterialLibraryModal from "./MaterialLibraryModal";
import { galleryFloors, GalleryFloor, GalleryHotspot } from "@/lib/galleryData";

interface Props {
  initialFloorSlug?: string;
  initialMode?: "isometric" | "walkthrough";
  hideHeader?: boolean;
}

export default function GalleryExperience({
  initialFloorSlug = "ground-floor",
  initialMode = "isometric",
  hideHeader = false,
}: Props) {
  const router = useRouter();
  const [currentFloor, setCurrentFloor] = useState<GalleryFloor>(() => {
    return (
      galleryFloors.find((f) => f.slug === initialFloorSlug) || galleryFloors[0]
    );
  });

  const [mode, setMode] = useState<"isometric" | "walkthrough">(initialMode);
  const [activeHotspot, setActiveHotspot] = useState<GalleryHotspot | null>(null);
  const [locationsOpen, setLocationsOpen] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(false);

  const currentIndex = galleryFloors.findIndex((f) => f.id === currentFloor.id);
  const prevFloor =
    currentIndex > 0 ? galleryFloors[currentIndex - 1] : galleryFloors[galleryFloors.length - 1];
  const nextFloor =
    currentIndex < galleryFloors.length - 1 ? galleryFloors[currentIndex + 1] : galleryFloors[0];

  const playSfx = useCallback((soundFile: string) => {
    try {
      const audio = new Audio(`/audio/${soundFile}`);
      audio.volume = 0.35;
      audio.play().catch(() => {});
    } catch {}
  }, []);

  const handleSelectFloor = (floor: GalleryFloor) => {
    playSfx("click.mp3");
    setCurrentFloor(floor);
    setActiveHotspot(null);
  };

  const handleEnterWalkthrough = () => {
    playSfx("floor.mp3");
    setMode("walkthrough");
  };

  const handleExitWalkthrough = () => {
    playSfx("click.mp3");
    setMode("isometric");
    setActiveHotspot(null);
  };

  const handleSelectHotspot = (hotspot: GalleryHotspot) => {
    setActiveHotspot(hotspot);
  };

  const handleCloseDrawer = () => {
    setActiveHotspot(null);
  };

  if (mode === "walkthrough") {
    return (
      <ScrollWalkthrough3D
        key={currentFloor.slug}
        currentFloor={currentFloor}
        onSelectFloor={handleSelectFloor}
        onExitToIsometric={handleExitWalkthrough}
      />
    );
  }

  return (
    <div className="relative w-full h-[100dvh] min-h-[580px] max-h-[1080px] bg-[#08080a] text-[#fafafa] overflow-hidden select-none">
      <div className="absolute inset-0 z-0">
        <GalleryViewer3D
          currentFloor={currentFloor}
          mode={mode}
          activeHotspot={activeHotspot}
          onSelectHotspot={handleSelectHotspot}
          onEnterWalkthrough={handleEnterWalkthrough}
          onExitWalkthrough={handleExitWalkthrough}
        />
      </div>

      <div className="absolute inset-3 sm:inset-5 border border-white/10 rounded-sm pointer-events-none z-20 transition-opacity duration-500" />

      {!hideHeader && (
        <GalleryHeader
          onOpenContact={() => router.push("/contact")}
          onOpenMaterials={() => setMaterialsOpen(true)}
          onOpenLocations={() => setLocationsOpen(true)}
        />
      )}

      <div className="absolute bottom-12 sm:bottom-16 left-0 right-0 z-30 flex flex-col items-center justify-center px-4 pointer-events-none animate-fade-in">
        <div className="flex items-center justify-between w-full max-w-4xl px-4 pointer-events-auto">
          <button
            onClick={() => handleSelectFloor(prevFloor)}
            className="group flex items-center gap-2 text-xs md:text-sm font-mono tracking-[0.2em] uppercase text-[#fafafa] hover:text-[#c5a880] transition-all bg-[#0c0c10]/80 hover:bg-[#14141a] backdrop-blur-md px-4 py-2.5 rounded-full border border-white/15 shadow-lg hover:scale-105 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1 text-[#c5a880]" />
            <span className="hidden sm:inline">{prevFloor.name}</span>
          </button>

          <div className="flex flex-col items-center text-center max-w-md mx-2">
            <span className="text-[10px] md:text-xs font-mono tracking-[0.3em] uppercase text-[#c5a880] mb-1">
              Level {currentFloor.level}
            </span>
            <h1 className="font-serif text-2xl md:text-4xl lg:text-5xl text-[#fafafa] tracking-tight font-normal drop-shadow-[0_10px_25px_rgba(0,0,0,0.8)]">
              {currentFloor.name}
            </h1>
            <p className="text-xs md:text-sm font-serif italic text-[#a3a3a8] mt-1 line-clamp-1">
              {currentFloor.tagline}
            </p>

            <button
              onClick={handleEnterWalkthrough}
              className="mt-5 px-8 py-3.5 bg-[#f7f7f5] hover:bg-[#c5a880] text-black rounded-full text-xs md:text-sm font-medium tracking-[0.25em] uppercase shadow-[0_10px_35px_rgba(255,255,255,0.15)] hover:shadow-[0_10px_35px_rgba(197,168,128,0.35)] transition-all duration-300 hover:scale-105 flex items-center gap-3 border border-white/20 group cursor-pointer"
            >
              <span>Step Inside</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          <button
            onClick={() => handleSelectFloor(nextFloor)}
            className="group flex items-center gap-2 text-xs md:text-sm font-mono tracking-[0.2em] uppercase text-[#fafafa] hover:text-[#c5a880] transition-all bg-[#0c0c10]/80 hover:bg-[#14141a] backdrop-blur-md px-4 py-2.5 rounded-full border border-white/15 shadow-lg hover:scale-105 cursor-pointer"
          >
            <span className="hidden sm:inline">{nextFloor.name}</span>
            <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1 text-[#c5a880]" />
          </button>
        </div>
      </div>

      <GalleryFloorSelector
        currentFloor={currentFloor}
        onSelectFloor={handleSelectFloor}
      />

      <GalleryAudioPlayer />

      <GalleryAsideDrawer
        hotspot={activeHotspot}
        onClose={handleCloseDrawer}
        onOpenMaterials={() => setMaterialsOpen(true)}
        onOpenContact={() => router.push("/contact")}
      />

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
