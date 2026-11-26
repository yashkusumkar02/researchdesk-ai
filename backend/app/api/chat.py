from typing import List
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    ConversationOut,
    ConversationDetail
)
from app.services.chat_service import ChatService
from app.api.deps import get_current_user

router = APIRouter(tags=["AI Research Chat"])

class RenameConversationRequest(BaseModel):
    title: str

@router.post("/chat", response_model=ChatResponse)
def execute_research_chat(
    req: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Execute an Agentic RAG research query.
    Orchestrated using a 7-node LangGraph state machine:
    Query Analyzer -> Document Retriever -> Relevance Grader -> (Query Rewriter loop / Fallback) -> Answer Generator -> Answer Verifier.
    """
    try:
        response = ChatService.execute_research_chat(
            db=db,
            user_id=current_user.id,
            message_text=req.message,
            conversation_id=req.conversation_id,
            collection_id=req.collection_id
        )
        return response
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Agentic research execution error: {str(e)}"
        )

@router.get("/conversations", response_model=List[ConversationOut])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all previous research sessions for the authenticated user."""
    return ChatService.get_conversations(db, current_user.id)

@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation_detail(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve complete message thread, citations, and execution traces for a conversation."""
    conv = ChatService.get_conversation_detail(db, current_user.id, conversation_id)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found."
        )
    return conv

@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_200_OK)
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a research conversation thread."""
    success = ChatService.delete_conversation(db, current_user.id, conversation_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found."
        )
    return {"message": "Conversation deleted successfully."}

@router.patch("/conversations/{conversation_id}", response_model=ConversationOut)
def rename_conversation(
    conversation_id: str,
    req: RenameConversationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Rename conversation title."""
    conv = ChatService.rename_conversation(db, current_user.id, conversation_id, req.title)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found."
        )
    return ConversationOut(
        id=conv.id,
        user_id=conv.user_id,
        collection_id=conv.collection_id,
        title=conv.title,
        message_count=len(conv.messages),
        first_question=conv.messages[0].content if conv.messages else None,
        created_at=conv.created_at,
        updated_at=conv.updated_at
    )
