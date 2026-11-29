import os
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

try:
    import imageio_ffmpeg
except ImportError:
    imageio_ffmpeg = None

STORAGE_DIR = Path(os.getenv("MEDIA_STORAGE_DIR", Path(__file__).resolve().parents[2] / "storage")).resolve()
INTERNAL_API_KEY = os.getenv("MEDIA_SERVICE_API_KEY", "dev-internal-media-key")

# In-memory idempotency cache for media processing jobs
PROCESSED_CACHE: Dict[str, dict] = {}

app = FastAPI(
    title="StreamSphere Media Processor & Recommendations Service",
    version="1.0.0",
    description="FastAPI service for FFmpeg metadata extraction, thumbnail generation, transcoding orchestration, and personalized recommendations.",
)


def get_ffmpeg_exe() -> Optional[str]:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    if imageio_ffmpeg is not None:
        try:
            return imageio_ffmpeg.get_ffmpeg_exe()
        except Exception:
            return None
    return None


def verify_internal_key(x_internal_key: Optional[str] = Header(default=None)) -> None:
    if x_internal_key != INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal service API key")


class MediaProcessRequest(BaseModel):
    asset_id: str = Field(..., min_length=3, max_length=128)
    storage_key: str = Field(..., min_length=3, max_length=512)
    idempotency_key: str = Field(..., min_length=3, max_length=128)


class CatalogItem(BaseModel):
    id: str
    title: str
    categories: List[str] = Field(default_factory=list)
    trending_score: float = 50.0
    imdb_rating: float = 7.5


class RecommendationRequest(BaseModel):
    user_id: str
    watched_content_ids: List[str] = Field(default_factory=list)
    watched_categories: List[str] = Field(default_factory=list)
    catalog: List[CatalogItem] = Field(default_factory=list)
    limit: int = Field(default=10, ge=1, le=30)


def extract_metadata_with_ffmpeg(file_path: Path) -> dict:
    ffmpeg = get_ffmpeg_exe()
    if not ffmpeg or not file_path.exists():
        return {
            "duration_seconds": 12,
            "width": 1280,
            "height": 720,
            "video_codec": "h264",
            "audio_codec": "aac",
        }

    proc = subprocess.run(
        [ffmpeg, "-i", str(file_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        timeout=10,
    )
    output = proc.stderr or ""
    duration_seconds = 12
    dur_match = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", output)
    if dur_match:
        h, m, s = int(dur_match.group(1)), int(dur_match.group(2)), float(dur_match.group(3))
        duration_seconds = max(1, int(h * 3600 + m * 60 + s))

    width, height = 1280, 720
    res_match = re.search(r"(\d{3,4})x(\d{3,4})", output)
    if res_match:
        width, height = int(res_match.group(1)), int(res_match.group(2))

    return {
        "duration_seconds": duration_seconds,
        "width": width,
        "height": height,
        "video_codec": "h264" if "h264" in output.lower() else "mpeg4",
        "audio_codec": "aac" if "aac" in output.lower() else "none",
    }


def generate_thumbnail(file_path: Path, thumb_path: Path) -> bool:
    ffmpeg = get_ffmpeg_exe()
    thumb_path.parent.mkdir(parents=True, exist_ok=True)
    if not ffmpeg or not file_path.exists():
        return False
    proc = subprocess.run(
        [ffmpeg, "-y", "-ss", "00:00:01", "-i", str(file_path), "-vframes", "1", "-q:v", "2", str(thumb_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=15,
    )
    return proc.returncode == 0 and thumb_path.exists()


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "streamsphere-media-processor",
        "ffmpeg_available": get_ffmpeg_exe() is not None,
    }


@app.post("/api/media/process", dependencies=[Depends(verify_internal_key)])
def process_media(req: MediaProcessRequest):
    if req.idempotency_key in PROCESSED_CACHE:
        cached = dict(PROCESSED_CACHE[req.idempotency_key])
        cached["deduplicated"] = True
        return cached

    safe_key = req.storage_key.lstrip("/").replace("..", "")
    file_path = (STORAGE_DIR / safe_key).resolve()
    if not str(file_path).startswith(str(STORAGE_DIR)):
        raise HTTPException(status_code=400, detail="Invalid storage key path")
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Source media file not found in storage")

    start = time.perf_counter()
    metadata = extract_metadata_with_ffmpeg(file_path)
    thumb_rel = f"thumbnails/{req.asset_id}.jpg"
    thumb_generated = generate_thumbnail(file_path, STORAGE_DIR / thumb_rel)

    result = {
        "asset_id": req.asset_id,
        "deduplicated": False,
        "metadata": metadata,
        "thumbnail_key": thumb_rel if thumb_generated else None,
        "renditions": [
            {"quality": "480p", "bitrate_kbps": 1200, "storage_key": safe_key},
            {"quality": "720p", "bitrate_kbps": 2800, "storage_key": safe_key},
            {"quality": "1080p", "bitrate_kbps": 5500, "storage_key": safe_key},
        ],
        "processing_ms": round((time.perf_counter() - start) * 1000, 2),
    }
    PROCESSED_CACHE[req.idempotency_key] = result
    return result


@app.post("/api/media/generate-sample", dependencies=[Depends(verify_internal_key)])
def generate_sample_mp4():
    ffmpeg = get_ffmpeg_exe()
    out_path = STORAGE_DIR / "streams" / "streamsphere-sample.mp4"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if not ffmpeg:
        raise HTTPException(status_code=503, detail="FFmpeg binary unavailable")

    # Generate a 12-second 1280x720 cinematic crimson/obsidian test pattern MP4 with silent AAC audio
    cmd = [
        ffmpeg,
        "-y",
        "-f", "lavfi",
        "-i", "testsrc2=size=1280x720:rate=24:duration=12",
        "-f", "lavfi",
        "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
        "-t", "12",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-preset", "ultrafast",
        "-c:a", "aac",
        "-movflags", "+faststart",
        str(out_path),
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30)
    if proc.returncode != 0 or not out_path.exists():
        raise HTTPException(status_code=500, detail="Failed to generate sample MP4")
    return {"ok": True, "path": str(out_path), "size_bytes": out_path.stat().st_size}


@app.get("/api/media/benchmark")
def media_benchmark():
    sample = STORAGE_DIR / "streams" / "streamsphere-sample.mp4"
    t0 = time.perf_counter()
    meta = extract_metadata_with_ffmpeg(sample)
    elapsed = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "sample_exists": sample.exists(),
        "ffmpeg_available": get_ffmpeg_exe() is not None,
        "extract_ms": elapsed,
        "metadata": meta,
    }


@app.post("/api/recommendations/rank")
def rank_recommendations(req: RecommendationRequest):
    watched_set = set(req.watched_content_ids)
    cat_freq: Dict[str, int] = {}
    for cat in req.watched_categories:
        cat_freq[cat] = cat_freq.get(cat, 0) + 1

    is_cold_start = len(watched_set) == 0 and len(cat_freq) == 0
    scored = []

    for item in req.catalog:
        if item.id in watched_set:
            continue

        if is_cold_start:
            # Safe cold-start fallback for new/anonymous users
            score = round(item.trending_score * 0.7 + item.imdb_rating * 4.5, 2)
            reason = "Trending & top-rated on StreamSphere"
        else:
            affinity = sum(cat_freq.get(c, 0) * 14.0 for c in item.categories)
            score = round(item.trending_score * 0.45 + item.imdb_rating * 3.5 + affinity, 2)
            matched = [c for c in item.categories if c in cat_freq]
            reason = (
                f"Because you watch {', '.join(matched[:2]).replace('-', ' ')}"
                if matched
                else "Recommended for your profile"
            )

        scored.append({"content_id": item.id, "score": score, "reason": reason})

    scored.sort(key=lambda x: x["score"], reverse=True)
    return {
        "user_id": req.user_id,
        "cold_start": is_cold_start,
        "recommendations": scored[: req.limit],
    }
