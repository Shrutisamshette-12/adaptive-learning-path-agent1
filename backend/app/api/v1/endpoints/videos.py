from typing import List

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app.services.youtube_service import search_videos

router = APIRouter()


class VideoItem(BaseModel):
    video_id: str
    title: str
    channel: str = ""
    thumbnail: str = ""
    duration: str = ""
    published: str = ""
    url: str
    embed_url: str


class VideoSearchResponse(BaseModel):
    mode: str  # "youtube" (real results) or "link" (no key / YouTube unavailable)
    query: str
    videos: List[VideoItem] = []
    search_url: str
    message: str = ""


@router.get("/search", response_model=VideoSearchResponse)
def search(q: str = Query(..., min_length=2, max_length=100), max_results: int = Query(4, ge=1, le=8)):
    """Find YouTube video explanations for any concept."""
    return VideoSearchResponse(**search_videos(q, max_results))
