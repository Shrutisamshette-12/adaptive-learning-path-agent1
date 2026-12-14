from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class SourceRef(BaseModel):
    index: int
    topic_id: str
    title: str
    snippet: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: str = "demo-session"
    topic_id: Optional[str] = None
    level: str = "Beginner"
    last_score: Optional[int] = Field(default=None, ge=0, le=100)


class ChatVideo(BaseModel):
    video_id: str
    title: str
    channel: str = ""
    thumbnail: str = ""
    duration: str = ""
    url: str
    embed_url: str = ""


class ChatResponse(BaseModel):
    answer: str
    intent: str
    mode: str  # "llm" (Gemini + RAG) or "offline" (retrieval-only fallback)
    sources: List[SourceRef] = []
    blocked: bool = False
    trace: List[str] = []  # which agent nodes ran (shown to the user / examiner)
    videos: List[ChatVideo] = []
    search_url: Optional[str] = None


class ExplainRequest(BaseModel):
    topic_id: str
    level: str = "Beginner"
    last_score: Optional[int] = Field(default=None, ge=0, le=100)


class ExplainResponse(BaseModel):
    topic_id: str
    explanation: str
    mode: str
    sources: List[SourceRef] = []


class QuizQuestion(BaseModel):
    question: str
    options: List[str]
    correct_index: int
    explanation: str = ""

    @field_validator("options")
    @classmethod
    def four_options(cls, v: List[str]) -> List[str]:
        if len(v) != 4:
            raise ValueError("each question needs exactly 4 options")
        return v

    @field_validator("correct_index")
    @classmethod
    def index_in_range(cls, v: int) -> int:
        if not 0 <= v <= 3:
            raise ValueError("correct_index must be 0-3")
        return v


class QuizRequest(BaseModel):
    topic_id: str
    count: int = Field(default=3, ge=1, le=8)
    difficulty: str = "Beginner"


class QuizResponse(BaseModel):
    topic_id: str
    mode: str
    questions: List[QuizQuestion]
    sources: List[SourceRef] = []


class ReplanRequest(BaseModel):
    topic_id: str
    score: int = Field(..., ge=0, le=100)


class ReplanResponse(BaseModel):
    status: str
    score: int
    message: str
    focus_areas: List[str] = []
    study_tips: List[str] = []
    actions: List[str] = []
    recommended_resources: List[str] = []
    mode: str


class GenAIStatus(BaseModel):
    llm_enabled: bool
    model: str
    embeddings: str
    rag_chunks: int
    last_error: Optional[str] = None
    concepts: List[str]


class SkillScoreIn(BaseModel):
    skill: str = Field(..., max_length=80)
    percentage: int = Field(..., ge=0, le=100)
    correct: int = Field(default=0, ge=0)
    total: int = Field(default=0, ge=0)


class AnalyzeRequest(BaseModel):
    goal_id: str = "data-scientist"
    goal_title: str = "Data Scientist"
    overall_score: int = Field(..., ge=0, le=100)
    skills: List[SkillScoreIn] = Field(default_factory=list, max_length=30)
    start_topic: Optional[str] = None


class GapAdvice(BaseModel):
    skill: str
    advice: str


class AnalyzeResponse(BaseModel):
    level: str  # Beginner / Intermediate / Advanced (decided by rules)
    headline: str
    summary: str
    strengths: List[str] = []
    gaps: List[GapAdvice] = []
    why_roadmap: str
    first_steps: List[str] = []
    mode: str  # "llm" or "offline"
    sources: List[SourceRef] = []
