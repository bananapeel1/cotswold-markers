"use client";

import { useState, useRef, useEffect, useCallback } from "react";

interface AudioPlayerProps {
  storyTitle: string;
  audioUrl?: string;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function AudioPlayer({
  storyTitle,
  audioUrl,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [speed, setSpeed] = useState(1);
  const progressRef = useRef<HTMLDivElement>(null);

  const SPEEDS = [1, 1.5, 2];

  const togglePlay = useCallback(async () => {
    if (!audioUrl) return;

    // A failed element is discarded so a retry starts from a fresh request.
    const fail = () => {
      audioRef.current?.pause();
      audioRef.current = null;
      setLoading(false);
      setPlaying(false);
      setCurrentTime(0);
      setError(true);
    };

    if (!audioRef.current) {
      setError(false);
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      setLoading(true);

      audio.addEventListener("loadedmetadata", () => {
        setTotalDuration(audio.duration);
        setLoading(false);
      });
      audio.addEventListener("timeupdate", () => {
        setCurrentTime(audio.currentTime);
      });
      audio.addEventListener("ended", () => {
        setPlaying(false);
        setCurrentTime(0);
      });
      audio.addEventListener("error", fail);

      audio.playbackRate = speed;
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        // Autoplay blocked is not a broken file; only a media error is.
        if (audio.error) fail();
        else setLoading(false);
      }
      return;
    }

    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      try {
        await audioRef.current.play();
        setPlaying(true);
      } catch {
        // playback blocked
      }
    }
  }, [audioUrl, playing, speed]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  function cycleSpeed() {
    const nextIdx = (SPEEDS.indexOf(speed) + 1) % SPEEDS.length;
    const newSpeed = SPEEDS[nextIdx];
    setSpeed(newSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = newSpeed;
    }
  }

  function handleSeek(e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) {
    if (!audioRef.current || !progressRef.current) return;
    const rect = progressRef.current.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    audioRef.current.currentTime = ratio * totalDuration;
    setCurrentTime(audioRef.current.currentTime);
  }

  // No audioUrl — show placeholder
  if (!audioUrl) {
    return (
      <div className="flex items-center gap-4 bg-surface-container rounded-full px-5 py-3 opacity-50">
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-surface-variant text-secondary flex items-center justify-center">
          <span aria-hidden="true" className="material-symbols-outlined text-lg">headphones</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate">{storyTitle}</p>
          <p className="text-[10px] text-secondary">Audio coming soon</p>
        </div>
      </div>
    );
  }

  const progress = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

  return (
    <div className="flex items-center gap-4 bg-surface-container rounded-full px-5 py-3">
      <button
        onClick={togglePlay}
        disabled={loading}
        aria-label={loading ? "Loading story audio" : playing ? "Pause story" : "Play story"}
        className="flex-shrink-0 w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center active:scale-90 transition-transform disabled:opacity-60"
      >
        {loading ? (
          <span aria-hidden="true" className="material-symbols-outlined text-lg animate-spin">progress_activity</span>
        ) : (
          <span aria-hidden="true" className="material-symbols-outlined text-lg">
            {playing ? "pause" : "play_arrow"}
          </span>
        )}
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold truncate">{storyTitle}</p>
        {error && (
          <p role="alert" className="text-[10px] text-error mt-0.5">
            Audio unavailable right now. Tap play to try again.
          </p>
        )}
        <div className="flex items-center gap-3 mt-1">
          <div
            ref={progressRef}
            className="flex-1 h-1.5 bg-surface-variant rounded-full overflow-hidden cursor-pointer"
            onClick={handleSeek}
            onTouchStart={handleSeek}
          >
            <div
              className="h-full bg-primary rounded-full transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-[10px] text-secondary font-mono flex-shrink-0">
            {totalDuration > 0 ? `${formatTime(currentTime)} / ${formatTime(totalDuration)}` : "0:00"}
          </span>
          <button
            onClick={cycleSpeed}
            className="text-[10px] font-bold text-secondary bg-surface-variant rounded-full px-1.5 py-0.5 flex-shrink-0 active:scale-90 transition-transform"
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
}
