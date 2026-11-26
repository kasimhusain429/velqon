"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ScrollWalkthrough3D from "@/app/components/gallery/ScrollWalkthrough3D";
import { GalleryFloor } from "@/lib/galleryData";

interface Props {
  initialFloor: GalleryFloor;
}

export default function FloorWalkthroughClient({ initialFloor }: Props) {
  const router = useRouter();
  const [currentFloor, setCurrentFloor] = useState<GalleryFloor>(initialFloor);

  const handleSelectFloor = (floor: GalleryFloor) => {
    setCurrentFloor(floor);
    router.replace(`/floors/${floor.slug}`, { scroll: false });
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
