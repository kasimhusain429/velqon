"use client";

import { useMemo, useEffect } from "react";
import { X, Compass, ArrowRight } from "lucide-react";
import { GalleryFloor, WalkthroughStation } from "@/lib/galleryData";
import { architecturalCameraPaths } from "@/lib/cameraPaths";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentFloor: GalleryFloor;
  activeStationIndex: number;
  currentProgress: number;
  onSelectStation: (station: WalkthroughStation) => void;
}

export default function WalkthroughRouteMapModal({
  isOpen,
  onClose,
  currentFloor,
  activeStationIndex,
  currentProgress,
  onSelectStation,
}: Props) {
  const stations = useMemo(() => currentFloor.stations || [], [currentFloor.stations]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  const { pathSvgString, stationSvgPoints, userDot } = useMemo(() => {
    const rawPath =
      architecturalCameraPaths[currentFloor.slug] ||
      architecturalCameraPaths["ground-floor"];

    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    rawPath.positions.forEach(([x, , z]) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    });

    const padX = 28;
    const padTop = 32;
    const padBottom = 24;
    const rangeX = maxX - minX || 1;
    const rangeZ = maxZ - minZ || 1;
    const mapW = 400;
    const mapH = 320;

    const toSvg = (x: number, z: number) => {
      const sx = padX + ((x - minX) / rangeX) * (mapW - padX * 2);
      const sy = padTop + ((z - minZ) / rangeZ) * (mapH - padTop - padBottom);
      return [sx, sy];
    };

    const pts = rawPath.positions.map(([x, , z]) => toSvg(x, z));
    const pathD = pts.reduce((acc, [px, py], i) => {
      return i === 0
        ? `M ${px.toFixed(1)} ${py.toFixed(1)}`
        : `${acc} L ${px.toFixed(1)} ${py.toFixed(1)}`;
    }, "");

    const sPoints = stations.map((st, idx) => {
      const [sx, sy] = toSvg(st.cameraPos[0], st.cameraPos[2]);
      return {
        station: st,
        x: sx,
        y: sy,
        isActive: idx === activeStationIndex,
      };
    });

    const uIdx = Math.min(
      rawPath.positions.length - 1,
      Math.max(0, Math.floor(currentProgress * (rawPath.positions.length - 1)))
    );
    const uPos = rawPath.positions[uIdx];
    const [ux, uy] = toSvg(uPos[0], uPos[2]);

    return {
      pathSvgString: pathD,
      stationSvgPoints: sPoints,
      userDot: { x: ux, y: uy },
    };
  }, [currentFloor.slug, stations, activeStationIndex, currentProgress]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-xl animate-fade-in select-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${currentFloor.name} Complete Walkthrough Route`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl max-h-[92dvh] bg-[#0c0c10] border border-white/15 rounded-sm shadow-2xl flex flex-col text-[#fafafa] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-8 py-4 sm:py-5 border-b border-white/10 flex items-center justify-between gap-3 bg-white/[0.02] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#c5a880] animate-pulse shrink-0" />
            <div className="min-w-0">
              <span className="text-[10px] tracking-[0.25em] sm:tracking-[0.3em] text-[#c5a880] uppercase font-mono block">
                Architectural Navigation Blueprint
              </span>
              <h2 className="font-serif text-sm sm:text-xl text-[#fafafa] leading-snug line-clamp-2 sm:truncate">
                {currentFloor.name} · Complete Walkthrough Route
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Route Map"
            className="w-9 h-9 rounded-full border border-white/15 hover:border-white flex items-center justify-center text-[#a3a3a8] hover:text-white transition-all cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-white/10">
            {/* Left: 2D Blueprint Schematic Map */}
            <div className="lg:col-span-6 p-5 sm:p-8 flex flex-col justify-between bg-[#08080a]">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="text-[10px] tracking-[0.2em] sm:tracking-[0.25em] text-[#8c8c94] uppercase font-mono">
                    Continuous Spatial Trajectory
                  </span>
                  <div className="flex items-center gap-3 text-[10px] font-mono">
                    <span className="flex items-center gap-1 text-[#8c8c94] uppercase">
                      <Compass className="w-3.5 h-3.5 text-[#c5a880]" />
                      <span>N · Dubai</span>
                    </span>
                    <span className="text-[#c5a880]">
                      {Math.round(currentProgress * 100)}% Explored
                    </span>
                  </div>
                </div>

                {/* Blueprint Canvas Container */}
                <div className="relative bg-[#050507] border border-white/10 rounded-sm overflow-hidden shadow-inner">
                  <div className="relative aspect-[4/3] w-full p-3 sm:p-4 flex items-center justify-center">
                    <div
                      className="absolute inset-0 opacity-15"
                      style={{
                        backgroundImage: `
                        linear-gradient(to right, rgba(255,255,255,0.15) 1px, transparent 1px),
                        linear-gradient(to bottom, rgba(255,255,255,0.15) 1px, transparent 1px)
                      `,
                        backgroundSize: "24px 24px",
                      }}
                    />

                    <svg viewBox="0 0 400 320" className="w-full h-full relative z-10">
                      <path
                        d={pathSvgString}
                        fill="none"
                        stroke="#c5a880"
                        strokeWidth="8"
                        strokeOpacity="0.12"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d={pathSvgString}
                        fill="none"
                        stroke="#c5a880"
                        strokeWidth="2.5"
                        strokeDasharray="5 3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      <circle
                        cx={userDot.x}
                        cy={userDot.y}
                        r="12"
                        fill="#c5a880"
                        fillOpacity="0.25"
                        className="animate-ping"
                      />
                      <circle
                        cx={userDot.x}
                        cy={userDot.y}
                        r="5"
                        fill="#ffffff"
                        stroke="#c5a880"
                        strokeWidth="2"
                      />

                      {stationSvgPoints.map(({ station, x, y, isActive }) => (
                        <g
                          key={station.id}
                          onClick={() => {
                            onSelectStation(station);
                            onClose();
                          }}
                          className="cursor-pointer group"
                        >
                          {isActive && (
                            <circle
                              cx={x}
                              cy={y}
                              r="14"
                              fill="none"
                              stroke="#c5a880"
                              strokeWidth="1.5"
                              strokeOpacity="0.7"
                              className="animate-pulse"
                            />
                          )}
                          <circle
                            cx={x}
                            cy={y}
                            r={isActive ? "7" : "5.5"}
                            fill={isActive ? "#c5a880" : "#1a1a24"}
                            stroke={isActive ? "#ffffff" : "#c5a880"}
                            strokeWidth="1.5"
                            className="transition-all duration-300"
                          />
                          <text
                            x={x}
                            y={y - 11}
                            textAnchor="middle"
                            fill={isActive ? "#c5a880" : "#a3a3a8"}
                            fontSize="10"
                            fontFamily="monospace"
                            fontWeight={isActive ? "bold" : "normal"}
                            className="select-none transition-colors group-hover:fill-white"
                          >
                            {station.step}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>

                  {/* Legend bar outside SVG coordinates */}
                  <div className="px-3 py-2 border-t border-white/10 bg-[#08080c] flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono text-[#8c8c94] uppercase">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#c5a880]" />
                        <span>Active Station</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-0.5 bg-[#c5a880] inline-block" />
                        <span>Corridor Path</span>
                      </div>
                    </div>
                    <span className="text-[#c5a880]">Click node to jump</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-[#8c8c94]">
                <span>Select any station to traverse smoothly</span>
                <span className="text-[#c5a880] font-mono shrink-0">01 → 0{stations.length}</span>
              </div>
            </div>

            {/* Right: Sequential Spaces Directory List */}
            <div className="lg:col-span-6 p-5 sm:p-8 flex flex-col bg-[#0c0c10]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="text-[10px] tracking-[0.22em] text-[#8c8c94] uppercase font-mono">
                  Architectural Spaces Directory
                </span>
                <span className="text-[10px] tracking-[0.2em] text-[#8c8c94] uppercase font-mono">
                  {stations.length} Key Vantage Points
                </span>
              </div>

              <div className="space-y-2 overflow-y-auto max-h-[380px] sm:max-h-[420px] pr-1 sm:pr-2 scrollbar-thin">
                {stations.map((st, idx) => {
                  const isActive = activeStationIndex === idx;
                  return (
                    <div
                      key={st.id}
                      onClick={() => {
                        onSelectStation(st);
                        onClose();
                      }}
                      className={`p-3 sm:p-4 rounded-sm border transition-all cursor-pointer flex items-center justify-between gap-3 group ${isActive
                        ? "bg-[#c5a880]/15 border-[#c5a880] shadow-[0_4px_20px_rgba(197,168,128,0.15)]"
                        : "bg-white/[0.02] border-white/10 hover:border-white/30 hover:bg-white/[0.05]"
                        }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`font-mono text-xs w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${isActive
                            ? "bg-[#c5a880] text-black font-bold"
                            : "bg-white/10 text-white/70 group-hover:text-white"
                            }`}
                        >
                          {st.step}
                        </span>
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4
                              className={`font-serif text-sm tracking-wide transition-colors ${isActive
                                ? "text-[#c5a880] font-medium"
                                : "text-[#fafafa] group-hover:text-white"
                                }`}
                            >
                              {st.spaceName}
                            </h4>
                            {isActive && (
                              <span className="text-[9px] tracking-wider uppercase font-mono px-1.5 py-0.5 rounded bg-[#c5a880]/20 text-[#c5a880]">
                                Current
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#8c8c94] font-light line-clamp-1">
                            {st.subtitle}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 text-[10px] text-[#73737a] font-mono">
                            <span>{st.featuredMaterial}</span>
                            <span>·</span>
                            <span className="text-[#a3a3a8]">{st.dimension}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-label={`Jump to ${st.spaceName}`}
                        className={`p-2 rounded-full transition-all shrink-0 ${isActive
                          ? "bg-[#c5a880] text-black"
                          : "text-white/40 group-hover:text-white group-hover:bg-white/10"
                          }`}
                      >
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <button
                  onClick={() => {
                    if (stations[0]) onSelectStation(stations[0]);
                    onClose();
                  }}
                  className="px-3.5 py-2 text-xs tracking-wider uppercase font-mono rounded bg-white/5 hover:bg-white/10 text-[#fafafa] border border-white/10 transition-colors cursor-pointer"
                >
                  ↺ Start From 01
                </button>

                <button
                  onClick={() => {
                    const nextIdx = (activeStationIndex + 1) % stations.length;
                    onSelectStation(stations[nextIdx]);
                    onClose();
                  }}
                  className="px-4 sm:px-5 py-2 text-xs tracking-wider uppercase font-mono rounded bg-[#c5a880] hover:bg-[#d6b991] text-black font-medium transition-colors cursor-pointer flex items-center gap-2"
                >
                  <span>Next Space →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
