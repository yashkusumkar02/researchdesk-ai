from datetime import datetime
from typing import Optional, List, Any, Dict
from pydantic import BaseModel, Field

class CitationOut(BaseModel):
    chunk_id: str
    document_id: str
    source_filename: str
    page_number: int
    text_snippet: str
    relevance_score: Optional[float] = None

class AgentStepTraceOut(BaseModel):
    step_name: str
    description: str
    duration_ms: Optional[int] = 0
    details: Optional[Dict[str, Any]] = None

class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    collection_id: Optional[str] = None
    message: str = Field(..., min_length=1)

class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    role: str = "assistant"
    content: str
    citations: List[CitationOut] = []
    execution_trace: List[AgentStepTraceOut] = []
    is_fallback: bool = False
    created_at: datetime

class MessageOut(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    citations: List[CitationOut] = []
    execution_trace: List[AgentStepTraceOut] = []
    created_at: datetime

    class Config:
        from_attributes = True

class ConversationOut(BaseModel):
    id: str
    user_id: str
    collection_id: Optional[str] = None
    title: str
    message_count: Optional[int] = 0
    first_question: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ConversationDetail(ConversationOut):
    messages: List[MessageOut] = []
