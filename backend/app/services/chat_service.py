import time
from typing import List, Optional
from datetime import datetime
from sqlalchemy.orm import Session

from app.models.conversation import Conversation
from app.models.message import Message
from app.models.research_event import ResearchEvent
from app.agents.graph import agentic_rag_app
from app.agents.state import AgentState
from app.schemas.chat import ChatResponse, CitationOut, AgentStepTraceOut, ConversationOut, ConversationDetail, MessageOut

class ChatService:
    @staticmethod
    def _calculate_cost(prompt_tokens: int, completion_tokens: int) -> float:
        # Rates for gpt-4o-mini: ~$0.15 / 1M prompt, ~$0.60 / 1M completion
        return (prompt_tokens * 0.00000015) + (completion_tokens * 0.00000060)

    @classmethod
    def execute_research_chat(
        cls,
        db: Session,
        user_id: str,
        message_text: str,
        conversation_id: Optional[str] = None,
        collection_id: Optional[str] = None
    ) -> ChatResponse:
        start_overall = time.time()

        # 1. Fetch or create conversation
        if conversation_id:
            conv = db.query(Conversation).filter(
                Conversation.id == conversation_id,
                Conversation.user_id == user_id
            ).first()
            if not conv:
                conv = Conversation(
                    user_id=user_id,
                    collection_id=collection_id,
                    title=message_text[:80] + ("..." if len(message_text) > 80 else "")
                )
                db.add(conv)
                db.commit()
                db.refresh(conv)
        else:
            conv = Conversation(
                user_id=user_id,
                collection_id=collection_id,
                title=message_text[:80] + ("..." if len(message_text) > 80 else "")
            )
            db.add(conv)
            db.commit()
            db.refresh(conv)

        # 2. Persist User Message
        user_msg = Message(
            conversation_id=conv.id,
            role="user",
            content=message_text,
            citations=[],
            execution_trace=[]
        )
        db.add(user_msg)
        db.commit()

        # 3. Initialize Agentic RAG State
        initial_state: AgentState = {
            "question": message_text,
            "original_query": message_text,
            "current_search_query": message_text,
            "user_id": user_id,
            "collection_id": collection_id or conv.collection_id,
            "retrieved_chunks": [],
            "is_relevant": None,
            "relevance_confidence": 0.0,
            "relevance_reasoning": "",
            "retry_count": 0,
            "max_retries": 2,
            "generated_answer": None,
            "citations": [],
            "verification_status": None,
            "is_fallback": False,
            "execution_trace": [],
            "prompt_tokens": 0,
            "completion_tokens": 0
        }

        # 4. Invoke LangGraph Agentic Pipeline
        final_state = agentic_rag_app.invoke(initial_state)

        total_latency_ms = int((time.time() - start_overall) * 1000)
        p_tokens = final_state.get("prompt_tokens", 0)
        c_tokens = final_state.get("completion_tokens", 0)
        cost_usd = cls._calculate_cost(p_tokens, c_tokens)

        # 5. Log Research Event for Real Analytics
        event = ResearchEvent(
            user_id=user_id,
            conversation_id=conv.id,
            event_type="research_fallback" if final_state.get("is_fallback") else "research_success",
            latency_ms=total_latency_ms,
            prompt_tokens=p_tokens,
            completion_tokens=c_tokens,
            estimated_cost_usd=cost_usd,
            event_metadata={
                "retries": final_state.get("retry_count", 0),
                "is_relevant": final_state.get("is_relevant"),
                "verification_status": final_state.get("verification_status"),
                "citations_count": len(final_state.get("citations", [])),
                "question": message_text[:100]
            }
        )
        db.add(event)

        # 6. Persist Assistant Message
        assistant_content = final_state.get("generated_answer") or "No response could be synthesized."
        assistant_citations = final_state.get("citations", [])
        assistant_trace = final_state.get("execution_trace", [])

        assistant_msg = Message(
            conversation_id=conv.id,
            role="assistant",
            content=assistant_content,
            citations=assistant_citations,
            execution_trace=assistant_trace
        )
        db.add(assistant_msg)

        # Update conversation timestamp
        conv.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(assistant_msg)

        # Format Response
        citations_out = [CitationOut(**c) for c in assistant_citations]
        trace_out = [AgentStepTraceOut(**t) for t in assistant_trace]

        return ChatResponse(
            conversation_id=conv.id,
            message_id=assistant_msg.id,
            role="assistant",
            content=assistant_content,
            citations=citations_out,
            execution_trace=trace_out,
            is_fallback=final_state.get("is_fallback", False),
            created_at=assistant_msg.created_at
        )

    @staticmethod
    def get_conversations(db: Session, user_id: str) -> List[ConversationOut]:
        convs = db.query(Conversation).filter(Conversation.user_id == user_id).order_by(Conversation.updated_at.desc()).all()
        result = []
        for c in convs:
            first_msg = db.query(Message).filter(Message.conversation_id == c.id, Message.role == "user").order_by(Message.created_at.asc()).first()
            msg_count = db.query(Message).filter(Message.conversation_id == c.id).count()
            result.append(ConversationOut(
                id=c.id,
                user_id=c.user_id,
                collection_id=c.collection_id,
                title=c.title,
                message_count=msg_count,
                first_question=first_msg.content if first_msg else None,
                created_at=c.created_at,
                updated_at=c.updated_at
            ))
        return result

    @staticmethod
    def get_conversation_detail(db: Session, user_id: str, conversation_id: str) -> Optional[ConversationDetail]:
        c = db.query(Conversation).filter(Conversation.id == conversation_id, Conversation.user_id == user_id).first()
        if not c:
            return None
        messages = db.query(Message).filter(Message.conversation_id == c.id).order_by(Message.created_at.asc()).all()
        messages_out = [
            MessageOut(
                id=m.id,
                conversation_id=m.conversation_id,
                role=m.role,
                content=m.content,
                citations=[CitationOut(**cite) for cite in (m.citations or [])],
                execution_trace=[AgentStepTraceOut(**t) for t in (m.execution_trace or [])],
                created_at=m.created_at
            ) for m in messages
        ]
        return ConversationDetail(
            id=c.id,
            user_id=c.user_id,
            collection_id=c.collection_id,
            title=c.title,
            message_count=len(messages),
            first_question=messages[0].content if messages else None,
            created_at=c.created_at,
            updated_at=c.updated_at,
            messages=messages_out
        )

    @staticmethod
    def delete_conversation(db: Session, user_id: str, conversation_id: str) -> bool:
        c = db.query(Conversation).filter(Conversation.id == conversation_id, Conversation.user_id == user_id).first()
        if not c:
            return False
        db.delete(c)
        db.commit()
        return True

    @staticmethod
    def rename_conversation(db: Session, user_id: str, conversation_id: str, new_title: str) -> Optional[Conversation]:
        c = db.query(Conversation).filter(Conversation.id == conversation_id, Conversation.user_id == user_id).first()
        if not c:
            return None
        c.title = new_title
        db.commit()
        db.refresh(c)
        return c
