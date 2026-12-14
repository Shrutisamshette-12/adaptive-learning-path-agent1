"""
YouTube video search (YouTube Data API v3).

The API key stays on the server (backend/.env); the app only calls our /videos/search endpoint.
Results are cached for a day because each search costs 100 of the free 10,000 daily quota units.
If no key is set (or YouTube fails) we return a plain YouTube search link instead, so the feature
never breaks.
"""
from __future__ import annotations

import logging
import re
import time
from typing import Any, Dict, List, Optional
from urllib.parse import quote_plus

import httpx

from app.core.config import settings

logging.getLogger("httpx").setLevel(logging.WARNING)  # httpx logs full URLs, which contain the key
logger = logging.getLogger("youtube")

SEARCH_URL = "https://www.googleapis.com/youtube/v3/search"
VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"

_cache: Dict[str, Any] = {}


def parse_duration(iso: Optional[str]) -> str:
    """PT1H2M3S -> 1:02:03, PT12M5S -> 12:05"""
    m = re.fullmatch(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso or "")
    if not m:
        return ""
    h, mi, se = (int(x or 0) for x in m.groups())
    return f"{h}:{mi:02d}:{se:02d}" if h else f"{mi}:{se:02d}"


def _link_only(query: str, message: str) -> Dict[str, Any]:
    return {"mode": "link", "query": query, "videos": [], "message": message,
            "search_url": f"https://www.youtube.com/results?search_query={quote_plus(query)}"}


def search_videos(query: str, max_results: int = 4) -> Dict[str, Any]:
    q = " ".join((query or "").split())[:100]
    if not q:
        return _link_only("", "Type what you want to learn.")
    key = settings.YOUTUBE_API_KEY
    if not key:
        return _link_only(q, "YouTube API key is not set, so here is a YouTube search link instead.")

    cache_key = f"{q.lower()}|{max_results}"
    hit = _cache.get(cache_key)
    if hit and time.time() - hit[0] < settings.YOUTUBE_CACHE_HOURS * 3600:
        return hit[1]

    try:
        with httpx.Client(timeout=10) as client:
            r = client.get(SEARCH_URL, params={
                "part": "snippet", "type": "video", "q": q, "maxResults": max_results,
                "videoEmbeddable": "true", "safeSearch": "strict", "relevanceLanguage": "en", "key": key})
            r.raise_for_status()
            items = r.json().get("items", [])
            ids = [i["id"]["videoId"] for i in items if i.get("id", {}).get("videoId")]
            durations: Dict[str, str] = {}
            if ids:
                r2 = client.get(VIDEOS_URL, params={"part": "contentDetails", "id": ",".join(ids), "key": key})
                if r2.status_code == 200:
                    durations = {v["id"]: parse_duration(v["contentDetails"].get("duration")) for v in r2.json().get("items", [])}
    except httpx.HTTPStatusError as exc:
        reason = ""
        try:
            reason = exc.response.json()["error"]["errors"][0]["reason"]
        except Exception:  # noqa: BLE001
            pass
        logger.warning("YouTube API error %s %s", exc.response.status_code, reason)
        hint = {"quotaExceeded": "The daily YouTube quota is used up.", "keyInvalid": "The YouTube API key is invalid.",
                "accessNotConfigured": "YouTube Data API v3 is not enabled for this key."}.get(reason, "YouTube could not be reached.")
        return _link_only(q, f"{hint} Here is a YouTube search link instead.")
    except Exception as exc:  # noqa: BLE001
        logger.warning("YouTube request failed: %s", type(exc).__name__)
        return _link_only(q, "YouTube could not be reached. Here is a YouTube search link instead.")

    videos: List[Dict[str, str]] = []
    for it in items:
        vid = it.get("id", {}).get("videoId")
        sn = it.get("snippet", {})
        if not vid:
            continue
        thumbs = sn.get("thumbnails", {})
        videos.append({
            "video_id": vid, "title": sn.get("title", ""), "channel": sn.get("channelTitle", ""),
            "thumbnail": (thumbs.get("medium") or thumbs.get("default") or {}).get("url", ""),
            "duration": durations.get(vid, ""), "published": (sn.get("publishedAt") or "")[:10],
            "url": f"https://www.youtube.com/watch?v={vid}", "embed_url": f"https://www.youtube.com/embed/{vid}"})
    result = {"mode": "youtube", "query": q, "videos": videos, "message": "",
              "search_url": f"https://www.youtube.com/results?search_query={quote_plus(q)}"}
    if videos:
        _cache[cache_key] = (time.time(), result)
    return result
