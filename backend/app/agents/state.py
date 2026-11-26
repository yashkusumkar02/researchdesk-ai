from typing import List, Dict, Any, Optional, TypedDict
from pydantic import BaseModel, Field

class RetrievedChunkData(BaseModel):
    chunk_id: str
    document_id: str
    source_filename: str
    page_number: int
    chunk_index: int
    text: str
    score: float

class CitationData(BaseModel):
    chunk_id: str
    document_id: str
    source_filename: str
    page_number: int
    text_snippet: str
    relevance_score: Optional[float] = None

class AgentStepTrace(BaseModel):
    step_name: str
    description: str
    duration_ms: int = 0
    details: Dict[str, Any] = Field(default_factory=dict)

# Structured Output Models for LLM calls
class QuestionAnalysisOutput(BaseModel):
    main_topic: str = Field(description="Main topic or subject of the research query")
    search_query: str = Field(description="Refined keyword-rich search query for vector retrieval")
    requires_comparison: bool = Field(description="Whether the query compares multiple entities or documents")
    important_keywords: List[str] = Field(description="Key domain-specific terms extracted from query")

class RelevanceGradeOutput(BaseModel):
    is_relevant: bool = Field(description="True if context contains substantive evidence addressing query, False otherwise")
    confidence: float = Field(description="Confidence score between 0.0 and 1.0")
    reasoning: str = Field(description="Brief explanation of why evidence is or is not sufficient")

class QueryRewriteOutput(BaseModel):
    rewritten_query: str = Field(description="Alternative reformulated search query to uncover missing evidence")
    rationale: str = Field(description="Explanation of why this query variant will yield better retrieval")

class AnswerVerificationOutput(BaseModel):
    is_grounded: bool = Field(description="Whether all assertions are strictly supported by retrieved context")
    hallucination_detected: bool = Field(description="Whether unsupported facts or fabricated claims were detected")
    verified_answer: str = Field(description="The finalized answer with unsupported claims removed or qualified")
    verification_notes: str = Field(description="Brief notes on verification adjustments")

# LangGraph State Schema
class AgentState(TypedDict):
    question: str
    original_query: str
    current_search_query: str
    user_id: str
    collection_id: Optional[str]
    retrieved_chunks: List[Dict[str, Any]]
    is_relevant: Optional[bool]
    relevance_confidence: float
    relevance_reasoning: str
    retry_count: int
    max_retries: int
    generated_answer: Optional[str]
    citations: List[Dict[str, Any]]
    verification_status: Optional[str]
    is_fallback: bool
    execution_trace: List[Dict[str, Any]]
    prompt_tokens: int
    completion_tokens: int
