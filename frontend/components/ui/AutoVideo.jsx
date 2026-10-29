"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/Icon";

// A muted, looping clip that plays only while it is on screen. Shows the poster
// instead when the visitor prefers reduced motion, and lets them pause it.
export default function AutoVideo({ clip, className = "", controls = true, label = "" }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || reduced) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !paused) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 }
    );
    io.observe(v);
    return () => io.disconnect();
  }, [reduced, paused]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      setPaused(false);
      v.play().catch(() => {});
    } else {
      setPaused(true);
      v.pause();
    }
  };

  return (
    <div className={`av ${playing ? "is-playing" : ""} ${className}`}>
      <video
        ref={ref}
        src={reduced ? undefined : clip.src}
        poster={clip.poster}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={label || undefined}
        aria-hidden={label ? undefined : true}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {controls && !reduced ? (
        <button type="button" className="av-btn" onClick={toggle} aria-label={playing ? "Pause video" : "Play video"}>
          <Icon name={playing ? "pause" : "play"} size={15} />
        </button>
      ) : null}
    </div>
  );
}
