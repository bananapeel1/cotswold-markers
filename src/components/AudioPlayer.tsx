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
  }, [audioUrl, playing]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  function seek(seconds: number) {
    if (!audioRef.current) return;
    audioRef.current.currentTime = seconds;
    setCurrentTime(seconds);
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

  return (
    <div className="flex items-center gap-3 rounded-full bg-surface-container p-2 pr-5">
      <button
        type="button"
        onClick={togglePlay}
        disabled={loading}
        aria-label={`${loading ? "Loading" : playing ? "Pause" : "Listen to"} ${storyTitle}`}
        className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-transform active:scale-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true" className={`material-symbols-outlined text-2xl ${loading ? "animate-spin" : ""}`}>
          {loading ? "progress_activity" : playing ? "pause" : "play_arrow"}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        {error ? (
          <p role="alert" className="text-sm text-error">The sound didn&apos;t load. Tap play to try again.</p>
        ) : totalDuration > 0 ? (
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={1}
              value={currentTime}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Place in the story"
              aria-valuetext={`${formatTime(currentTime)} of ${formatTime(totalDuration)}`}
              className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
            />
            <span className="flex-shrink-0 text-xs tabular-nums text-secondary">
              {formatTime(currentTime)} / {formatTime(totalDuration)}
            </span>
          </div>
        ) : (
          <p className="text-sm font-bold text-primary">Listen to this story</p>
        )}
      </div>
    </div>
  );
}
