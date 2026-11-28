"use client";

import React, { useState } from "react";

export type RobotMood = "idle" | "listening" | "thinking" | "speaking";

interface ClayRobotProps {
  mood: RobotMood;
  cursorLine: number;
  modelLabel?: string;
}

export default function ClayRobot({
  mood,
  cursorLine,
  modelLabel = "auto:fast",
}: ClayRobotProps) {
  const [hopping, setHopping] = useState(false);

  const triggerHop = () => {
    if (hopping) return;
    setHopping(true);
    setTimeout(() => setHopping(false), 550);
  };

  // Subtle horizontal shift based on cursor line so the mascot "watches" your code
  const lookOffset = Math.max(-18, Math.min(18, (cursorLine - 5) * 2.5));

  const statusText =
    mood === "listening"
      ? "Listening to your voice..."
      : mood === "thinking"
        ? "Tracing your logic..."
        : mood === "speaking"
          ? "Speaking hint..."
          : `Watching Ln ${cursorLine} · ${modelLabel}`;

  return (
    <div
      onClick={triggerHop}
      title="Click robot to hop"
      className="relative flex h-44 w-full cursor-pointer select-none items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-b from-[#172033] via-[#1c263b] to-[#111827] shadow-inner"
    >
      {/* Top status badges matching studio stage */}
      <div className="pointer-events-none absolute left-3 top-2.5 flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0b111e]/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur">
        <span
          className={`h-2 w-2 rounded-full ${
            mood === "listening"
              ? "animate-ping bg-emerald-400"
              : mood === "speaking"
                ? "animate-pulse bg-amber-400"
                : mood === "thinking"
                  ? "animate-bounce bg-sky-400"
                  : "bg-sky-400"
          }`}
        />
        <span>{statusText}</span>
      </div>

      <div className="pointer-events-none absolute right-3 top-2.5 rounded-full border border-white/10 bg-[#0b111e]/70 px-2.5 py-1 text-[10px] text-slate-400">
        Click robot to hop
      </div>

      {/* Subtle studio floor grid & spotlight */}
      <div
        className="pointer-events-none absolute bottom-0 h-14 w-full opacity-35"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(250, 204, 21, 0.25) 0%, transparent 70%)",
        }}
      />

      {/* Clay-styled 3D SVG Mascot */}
      <div
        style={{
          transform: `translateX(${lookOffset}px) translateY(${hopping ? "-18px" : "0px"}) scale(${hopping ? 1.05 : 1})`,
        }}
        className={`relative z-10 transition-transform duration-300 ease-out ${
          mood === "speaking"
            ? "animate-bounce"
            : mood === "listening"
              ? "scale-105"
              : ""
        }`}
      >
        <svg
          width="116"
          height="128"
          viewBox="0 0 120 135"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_14px_18px_rgba(0,0,0,0.55)]"
        >
          <defs>
            <radialGradient id="clayYellow" cx="35%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#ca8a04" />
            </radialGradient>
            <radialGradient id="visorDark" cx="40%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#090d16" />
            </radialGradient>
            <radialGradient id="bodySuit" cx="35%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="70%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#a16207" />
            </radialGradient>
          </defs>

          {/* Ground Shadow */}
          <ellipse cx="60" cy="126" rx="26" ry="5" fill="rgba(0,0,0,0.45)" />

          {/* Antenna */}
          <rect x="57" y="6" width="6" height="12" rx="3" fill="#ca8a04" />
          <circle
            cx="60"
            cy="6"
            r="5"
            fill={
              mood === "listening"
                ? "#34d399"
                : mood === "speaking"
                  ? "#fbbf24"
                  : "#38bdf8"
            }
          />

          {/* Left & Right Arms */}
          <rect
            x="22"
            y="72"
            width="13"
            height="28"
            rx="6.5"
            transform={
              mood === "speaking" || hopping
                ? "rotate(-28 28 75)"
                : "rotate(10 28 75)"
            }
            fill="url(#bodySuit)"
          />
          <rect
            x="85"
            y="72"
            width="13"
            height="28"
            rx="6.5"
            transform={
              mood === "listening" || hopping
                ? "rotate(28 91 75)"
                : "rotate(-10 91 75)"
            }
            fill="url(#bodySuit)"
          />

          {/* Legs */}
          <rect x="42" y="102" width="13" height="20" rx="6" fill="#1e293b" />
          <rect x="65" y="102" width="13" height="20" rx="6" fill="#1e293b" />

          {/* Torso */}
          <rect
            x="35"
            y="68"
            width="50"
            height="40"
            rx="18"
            fill="url(#bodySuit)"
          />
          {/* Chest badge */}
          <rect x="49" y="80" width="22" height="10" rx="5" fill="#0f172a" />
          <circle cx="55" cy="85" r="2" fill="#facc15" />
          <circle cx="65" cy="85" r="2" fill="#38bdf8" />

          {/* Helmet / Head */}
          <rect
            x="26"
            y="16"
            width="68"
            height="54"
            rx="26"
            fill="url(#clayYellow)"
          />

          {/* Ear Pods */}
          <rect x="20" y="34" width="8" height="18" rx="4" fill="#1e293b" />
          <rect x="92" y="34" width="8" height="18" rx="4" fill="#1e293b" />

          {/* Dark Glass Visor */}
          <rect
            x="34"
            y="25"
            width="52"
            height="36"
            rx="17"
            fill="url(#visorDark)"
          />

          {/* Expressive Happy Eyes */}
          {mood === "thinking" ? (
            <>
              <circle cx="49" cy="43" r="3.5" fill="#38bdf8" />
              <circle cx="71" cy="43" r="3.5" fill="#38bdf8" />
            </>
          ) : (
            <>
              <path
                d="M44 44 C46 39, 52 39, 54 44"
                stroke="#38bdf8"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M66 44 C68 39, 74 39, 76 44"
                stroke="#38bdf8"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Animated Mouth when Speaking */}
          {mood === "speaking" ? (
            <ellipse cx="60" cy="52" rx="5.5" ry="3.5" fill="#facc15" />
          ) : mood === "listening" ? (
            <circle cx="60" cy="52" r="2.5" fill="#34d399" />
          ) : null}
        </svg>
      </div>
    </div>
  );
}