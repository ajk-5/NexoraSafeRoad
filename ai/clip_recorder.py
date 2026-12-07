"""Keeps a rolling buffer of recent frames so we can save the footage from
`seconds` before an accident until `seconds` after it."""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass
import logging
from pathlib import Path
import sys
from typing import Any

import cv2
import numpy as np

# Each entry is (apiPreference | None, fourcc). On Windows, CAP_MSMF uses the OS-built-in
# Media Foundation H.264 (avc1) encoder directly so browsers can play clips inline without
# needing Cisco's external openh264 DLL; mp4v remains a fallback (e.g. Windows N editions).
WINDOWS_ENCODERS: tuple[tuple[int | None, str], ...] = ((cv2.CAP_MSMF, "H264"), (None, "mp4v"))
POSIX_ENCODERS: tuple[tuple[int | None, str], ...] = ((None, "avc1"), (None, "mp4v"))
log = logging.getLogger("saferoad.ai")


@dataclass
class _Clip:
    path: Path
    frames: list[bytes]
    remaining: int
    payload: Any


class ClipRecorder:
    def __init__(self, fps: float, seconds: float = 10.0, jpeg_quality: int = 85):
        self.fps = fps
        self._window = max(1, round(fps * seconds))
        # Frames are kept JPEG-encoded: 10 s of raw 1080p video would take ~2 GB of RAM.
        self._recent: deque[bytes] = deque(maxlen=self._window)
        self._pending: list[_Clip] = []
        self._jpeg_params = [cv2.IMWRITE_JPEG_QUALITY, jpeg_quality]
        self._size: tuple[int, int] | None = None
        self._encoder: tuple[int | None, str] | None = None

    def push(self, image: np.ndarray) -> list[tuple[Path, Any]]:
        """Add a frame. Returns (path, payload) for every clip completed by it."""
        ok, buf = cv2.imencode(".jpg", image, self._jpeg_params)
        if not ok:
            return []
        data = buf.tobytes()
        self._size = (image.shape[1], image.shape[0])
        self._recent.append(data)
        for clip in self._pending:
            clip.frames.append(data)
            clip.remaining -= 1
        done = [c for c in self._pending if c.remaining <= 0]
        self._pending = [c for c in self._pending if c.remaining > 0]
        return [self._write(c) for c in done]

    def start(self, path: Path, payload: Any = None) -> None:
        """Begin a clip around the most recently pushed frame."""
        self._pending.append(_Clip(path, list(self._recent), self._window, payload))

    def flush(self) -> list[tuple[Path, Any]]:
        """Write unfinished clips with the frames collected so far (e.g. end of video)."""
        done, self._pending = self._pending, []
        return [self._write(c) for c in done if c.frames]

    def _write(self, clip: _Clip) -> tuple[Path, Any]:
        clip.path.parent.mkdir(parents=True, exist_ok=True)
        writer = self._open_writer(clip.path)
        try:
            for data in clip.frames:
                frame = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
                if frame is not None:  # we encoded it ourselves, so decoding should not fail
                    writer.write(frame)
        finally:
            writer.release()
        return clip.path, clip.payload

    def _open_writer(self, path: Path) -> cv2.VideoWriter:
        if self._size is None:
            raise RuntimeError("No frame has been pushed yet")
        defaults = WINDOWS_ENCODERS if sys.platform == "win32" else POSIX_ENCODERS
        # A previously working encoder can fail later; still try the alternatives.
        candidates = list(dict.fromkeys(([self._encoder] if self._encoder else []) + list(defaults)))
        for api, codec in candidates:
            fourcc = cv2.VideoWriter_fourcc(*codec)
            writer = (
                cv2.VideoWriter(str(path), fourcc, self.fps, self._size)
                if api is None
                else cv2.VideoWriter(str(path), api, fourcc, self.fps, self._size)
            )
            if writer.isOpened():
                if (api, codec) != self._encoder:
                    log.info("Recording clips with %s", f"{codec} (MSMF)" if api == cv2.CAP_MSMF else codec)
                    if codec == "mp4v":
                        log.warning("MPEG-4 clips may require downloading to play in your browser")
                self._encoder = (api, codec)
                return writer
            writer.release()
        raise RuntimeError(f"Cannot open a video writer for {path}")
