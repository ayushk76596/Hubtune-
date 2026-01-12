import React, { useMemo } from 'react';
import { useAudioPlayer } from '../context/AudioPlayerContext';

const formatTime = (secs) => {
  if (!secs && secs !== 0) return '0:00';
  const minutes = Math.floor(secs / 60);
  const seconds = Math.floor(secs % 60);
  return `${minutes}:${seconds < 10 ? `0${seconds}` : seconds}`;
};

export default function GlobalAudioPlayer() {
  const { currentTrack, isPlaying, pause, resume, progress, volume, setVolume } = useAudioPlayer();

  const percent = useMemo(() => {
    if (!progress.duration) return 0;
    return Math.min(100, (progress.currentTime / progress.duration) * 100);
  }, [progress]);

  if (!currentTrack) {
    return null;
  }

  return (
    <div className="global-audio-player">
      {currentTrack.artwork ? (
        <img src={currentTrack.artwork} alt={currentTrack.title} className="global-audio-player__art" />
      ) : (
        <div className="global-audio-player__art global-audio-player__art--placeholder">
          {(currentTrack.title || 'S').charAt(0)}
        </div>
      )}
      <div className="global-audio-player__details">
        <div className="global-audio-player__meta">
          <div className="global-audio-player__title">{currentTrack.title}</div>
          <div className="global-audio-player__artist">{currentTrack.artistName}</div>
        </div>
        <div className="global-audio-player__progress">
          <div className="global-audio-player__progress-bar">
            <div className="global-audio-player__progress-fill" style={{ width: `${percent}%` }} />
          </div>
          <div className="global-audio-player__time">
            <span>{formatTime(progress.currentTime)}</span>
            <span>{formatTime(progress.duration)}</span>
          </div>
        </div>
      </div>
      <div className="global-audio-player__controls">
        <button
          type="button"
          className="global-audio-player__play"
          onClick={isPlaying ? pause : resume}
        >
          {isPlaying ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
          aria-label="Volume"
        />
      </div>
    </div>
  );
}


