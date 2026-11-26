"use client";

import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ScrollWalkthrough3D from "@/app/components/gallery/ScrollWalkthrough3D";
import { galleryFloors, GalleryFloor } from "@/lib/galleryData";

export default function WalkthroughClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const floorParam = searchParams.get("floor");

  const currentFloor = useMemo<GalleryFloor>(() => {
    if (floorParam) {
      const normalized = floorParam === "underground-floor" ? "underground" : floorParam;
      const match = galleryFloors.find(
        (f) => f.slug === normalized || f.id === normalized
      );
      if (match) return match;
    }
    return galleryFloors[0];
  }, [floorParam]);

  const handleSelectFloor = (floor: GalleryFloor) => {
    router.replace(`/walkthrough?floor=${floor.slug}`, { scroll: false });
  };

  const handleExit = () => {
    router.push("/");
  };

  return (
    <div className="relative w-full">
      <ScrollWalkthrough3D
        key={currentFloor.slug}
        currentFloor={currentFloor}
        onSelectFloor={handleSelectFloor}
        onExitToIsometric={handleExit}
      />
    </div>
  );
}
