import { Suspense } from "react";
import { notFound } from "next/navigation";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import { galleryFloors } from "@/lib/galleryData";
import FloorWalkthroughClient from "./FloorWalkthroughClient";

interface PageProps {
  params: Promise<{
    floor: string;
  }>;
}

export function generateStaticParams() {
  const params = galleryFloors.map((floor) => ({
    floor: floor.slug,
  }));
  params.push({ floor: "underground-floor" });
  return params;
}

export async function generateMetadata({ params }: PageProps) {
  const { floor: floorSlug } = await params;
  const normalizedSlug = floorSlug === "underground-floor" ? "underground" : floorSlug;
  const floor = galleryFloors.find((f) => f.slug === normalizedSlug || f.id === normalizedSlug);

  if (!floor) return { title: "Floor Walkthrough | VELQON" };

  return {
    title: `${floor.name} (${floor.level}) Walkthrough | VELQON`,
    description: floor.tagline,
  };
}

async function FloorLoader({ params }: PageProps) {
  const { floor: floorSlug } = await params;
  const normalizedSlug = floorSlug === "underground-floor" ? "underground" : floorSlug;
  const floor = galleryFloors.find((f) => f.slug === normalizedSlug || f.id === normalizedSlug);

  if (!floor) {
    notFound();
  }

  return <FloorWalkthroughClient initialFloor={floor} />;
}

export default function FloorPage({ params }: PageProps) {
  return (
    <main className="min-h-screen bg-[#08080a] text-[#fafafa] selection:bg-[#c5a880] selection:text-black">
      <Navbar />
      <Suspense
        fallback={
          <div className="min-h-[100dvh] bg-[#08080a] flex flex-col items-center justify-center gap-4 text-[#fafafa]">
            <div className="w-10 h-10 rounded-full border-2 border-[#c5a880]/20 border-t-[#c5a880] animate-spin" />
            <span className="text-xs font-mono uppercase tracking-[0.3em] text-[#c5a880]">
              Loading VELQON Floor Walkthrough...
            </span>
          </div>
        }
      >
        <FloorLoader params={params} />
      </Suspense>
      <Footer />
    </main>
  );
}
