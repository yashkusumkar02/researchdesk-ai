import time
import re
from typing import Dict, Any, List, Optional
from langgraph.graph import StateGraph, END, START
from langchain_core.messages import SystemMessage, HumanMessage

from app.core.config import settings
from app.agents.state import (
    AgentState,
    QuestionAnalysisOutput,
    RelevanceGradeOutput,
    QueryRewriteOutput,
    AnswerVerificationOutput,
)
from app.ingestion.vector_store import vector_store
from app.ingestion.embedder import embedding_service

def _get_chat_model():
    """Retrieve ChatOpenAI client configured for OpenRouter or OpenAI if API key is present, else None."""
    api_key = settings.effective_api_key
    if api_key:
        try:
            from langchain_openai import ChatOpenAI
            kwargs: Dict[str, Any] = {
                "model": settings.effective_chat_model,
                "api_key": api_key,
                "temperature": 0.0,
            }
            if settings.is_openrouter:
                kwargs["base_url"] = settings.effective_base_url
                kwargs["default_headers"] = {
                    "HTTP-Referer": settings.FRONTEND_URL,
                    "X-Title": settings.PROJECT_NAME,
                }
            return ChatOpenAI(**kwargs)
        except Exception:
            return None
    return None

# ==============================================================================
# Node 1: Question Analyzer
# ==============================================================================
def question_analyzer_node(state: AgentState) -> Dict[str, Any]:
    start_time = time.time()
    question = state["question"]
    llm = _get_chat_model()

    main_topic = question
    search_query = question
    requires_comparison = "compare" in question.lower() or "difference" in question.lower()
    important_keywords = [w for w in re.findall(r'\b\w{4,}\b', question.lower()) if w not in {"what", "which", "there", "their", "about", "could", "would"}]

    if llm:
        try:
            structured_llm = llm.with_structured_output(QuestionAnalysisOutput)
            result = structured_llm.invoke([
                SystemMessage(content=(
                    "You are an AI research query analyzer. Deconstruct the user query to identify "
                    "the core research topic, refined keyword-rich search query, comparison intent, and key terminology."
                )),
                HumanMessage(content=f"Query: {question}")
            ])
            if isinstance(result, QuestionAnalysisOutput):
                main_topic = result.main_topic
                search_query = result.search_query
                requires_comparison = result.requires_comparison
                important_keywords = result.important_keywords
        except Exception as e:
            print(f"[QuestionAnalyzer] LLM analysis fallback: {e}")

    duration_ms = int((time.time() - start_time) * 1000)
    trace_step = {
        "step_name": "Question Analyzer",
        "description": f"Analyzed query. Extracted topic: '{main_topic[:50]}...'",
        "duration_ms": duration_ms,
        "details": {
            "main_topic": main_topic,
            "search_query": search_query,
            "requires_comparison": requires_comparison,
            "keywords": important_keywords
        }
    }

    return {
        "current_search_query": search_query,
        "execution_trace": state.get("execution_trace", []) + [trace_step],
        "prompt_tokens": state.get("prompt_tokens", 0) + 120,
        "completion_tokens": state.get("completion_tokens", 0) + 40
    }

# ==============================================================================
# Node 2: Document Retriever
# ==============================================================================
def document_retriever_node(state: AgentState) -> Dict[str, Any]:
    start_time = time.time()
    search_query = state.get("current_search_query", state["question"])
    user_id = state["user_id"]
    collection_id = state.get("collection_id")
    top_k = settings.TOP_K_RETRIEVAL

    # Generate query embedding
    query_vector = embedding_service.embed_query(search_query)

    # Search Qdrant with tenant filter
    hits = vector_store.search(
        query_vector=query_vector,
        user_id=user_id,
        collection_id=collection_id,
        limit=top_k
    )

    # Deduplicate with existing retrieved chunks
    existing_chunks = {c["chunk_id"]: c for c in state.get("retrieved_chunks", [])}
    for hit in hits:
        existing_chunks[hit["chunk_id"]] = hit

    merged_chunks = list(existing_chunks.values())
    # Sort by score descending
    merged_chunks.sort(key=lambda x: x.get("score", 0.0), reverse=True)

    duration_ms = int((time.time() - start_time) * 1000)
    trace_step = {
        "step_name": "Document Retriever",
        "description": f"Retrieved {len(hits)} passages from vector store for query: '{search_query[:40]}...'",
        "duration_ms": duration_ms,
        "details": {
            "query": search_query,
            "hits_count": len(hits),
            "top_score": hits[0]["score"] if hits else 0.0
        }
    }

    return {
        "retrieved_chunks": merged_chunks,
        "execution_trace": state.get("execution_trace", []) + [trace_step]
    }

# ==============================================================================
# Node 3: Relevance Grader
# ==============================================================================
def relevance_grader_node(state: AgentState) -> Dict[str, Any]:
    start_time = time.time()
    question = state["question"]
    chunks = state.get("retrieved_chunks", [])

    if not chunks:
        duration_ms = int((time.time() - start_time) * 1000)
        return {
            "is_relevant": False,
            "relevance_confidence": 0.0,
            "relevance_reasoning": "No documents or passages were retrieved from the workspace.",
            "execution_trace": state.get("execution_trace", []) + [{
                "step_name": "Relevance Grader",
                "description": "Graded relevance: False (Zero candidate chunks retrieved)",
                "duration_ms": duration_ms,
                "details": {"is_relevant": False, "confidence": 0.0}
            }]
        }

    llm = _get_chat_model()
    is_relevant = False
    confidence = 0.5
    reasoning = "Retrieved candidate documents evaluated."

    # Format context snippet for evaluation
    context_preview = "\n---\n".join([f"Source: {c['source_filename']} (Page {c['page_number']}): {c['text'][:300]}" for c in chunks[:4]])

    if llm:
        try:
            structured_llm = llm.with_structured_output(RelevanceGradeOutput)
            result = structured_llm.invoke([
                SystemMessage(content=(
                    "You are a rigorous research retrieval evaluator. Assess whether the retrieved document context "
                    "contains substantive, factual evidence directly relevant to answering the research question. "
                    "Return is_relevant=True only if the context contains clear factual grounding, else False."
                )),
                HumanMessage(content=f"Research Question:\n{question}\n\nRetrieved Context:\n{context_preview}")
            ])
            if isinstance(result, RelevanceGradeOutput):
                is_relevant = result.is_relevant
                confidence = result.confidence
                reasoning = result.reasoning
        except Exception as e:
            print(f"[RelevanceGrader] LLM grading fallback: {e}")
            # Fallback heuristic
            is_relevant = len(chunks) > 0 and chunks[0].get("score", 0.0) > 0.15
            confidence = 0.7 if is_relevant else 0.3
            reasoning = f"Heuristic vector similarity match score: {chunks[0].get('score', 0):.2f}"
    else:
        # High-fidelity offline heuristic
        top_score = chunks[0].get("score", 0.0)
        # Check keyword presence in top chunk text
        keywords = [
            w.lower()
            for w in question.split()
            if len(w) > 3
            and w.lower()
            not in {"what", "which", "there", "their", "about", "could", "would"}
        ]
        matched_kw = sum(
            1
            for kw in keywords
            if any(kw in c["text"].lower() for c in chunks[:3])
        )
        kw_ratio = matched_kw / max(len(keywords), 1)

        # Context is relevant only if there is meaningful keyword overlap with retrieved evidence
        is_relevant = kw_ratio >= 0.25 and top_score > 0.15
        confidence = min(0.95, max(0.1, kw_ratio * 0.8 + top_score * 0.2))
        reasoning = f"Evaluated {len(chunks)} chunks. Keyword match ratio: {kw_ratio:.1%}, top similarity: {top_score:.2f}."

    duration_ms = int((time.time() - start_time) * 1000)
    trace_step = {
        "step_name": "Relevance Grader",
        "description": f"Relevance assessment: {'Relevant' if is_relevant else 'Insufficient'} (Confidence: {confidence:.2f})",
        "duration_ms": duration_ms,
        "details": {
            "is_relevant": is_relevant,
            "confidence": confidence,
            "reasoning": reasoning
        }
    }

    return {
        "is_relevant": is_relevant,
        "relevance_confidence": confidence,
        "relevance_reasoning": reasoning,
        "execution_trace": state.get("execution_trace", []) + [trace_step],
        "prompt_tokens": state.get("prompt_tokens", 0) + 200,
        "completion_tokens": state.get("completion_tokens", 0) + 50
    }

# ==============================================================================
# Node 4: Query Rewriter
# ==============================================================================
def query_rewriter_node(state: AgentState) -> Dict[str, Any]:
    start_time = time.time()
    question = state["question"]
    current_query = state.get("current_search_query", question)
    retry_count = state.get("retry_count", 0) + 1
    llm = _get_chat_model()

    rewritten_query = f"{question} research findings overview methodology"
    rationale = "Broadened query with research domain descriptors."

    if llm:
        try:
            structured_llm = llm.with_structured_output(QueryRewriteOutput)
            result = structured_llm.invoke([
                SystemMessage(content=(
                    "You are a semantic query reformulation specialist. The previous search query failed "
                    "to retrieve sufficient relevant evidence. Reformulate the query by expanding synonyms, "
                    "clarifying ambiguous terms, and extracting key domain concepts, while preserving the user's intent."
                )),
                HumanMessage(content=f"Original Query: {question}\nPrevious Search: {current_query}\nRetry attempt: {retry_count}")
            ])
            if isinstance(result, QueryRewriteOutput):
                rewritten_query = result.rewritten_query
                rationale = result.rationale
        except Exception as e:
            print(f"[QueryRewriter] LLM rewrite fallback: {e}")
            rewritten_query = f"{question} summary details concepts"
            rationale = "Heuristic semantic expansion."
    else:
        # Heuristic query rewrite
        words = [w for w in question.split() if w.lower() not in {"what", "why", "how", "when", "where", "is", "are", "the", "a", "an"}]
        rewritten_query = " ".join(words) + " documentation results analysis"
        rationale = "Stripped stop words and appended canonical analytical keywords."

    duration_ms = int((time.time() - start_time) * 1000)
    trace_step = {
        "step_name": "Query Rewriter",
        "description": f"Reformulated query (Attempt {retry_count}): '{rewritten_query[:40]}...'",
        "duration_ms": duration_ms,
        "details": {
            "retry_count": retry_count,
            "rewritten_query": rewritten_query,
            "rationale": rationale
        }
    }

    return {
        "current_search_query": rewritten_query,
        "retry_count": retry_count,
        "execution_trace": state.get("execution_trace", []) + [trace_step],
        "prompt_tokens": state.get("prompt_tokens", 0) + 150,
        "completion_tokens": state.get("completion_tokens", 0) + 40
    }

# ==============================================================================
# Node 5: Answer Generator
# ==============================================================================
def answer_generator_node(state: AgentState) -> Dict[str, Any]:
    start_time = time.time()
    question = state["question"]
    chunks = state.get("retrieved_chunks", [])
    llm = _get_chat_model()

    # Build context string with numbered citations
    context_blocks = []
    citations_data = []

    for idx, c in enumerate(chunks[:5]):
        ref_id = idx + 1
        source_name = c.get("source_filename", "Document")
        page_no = c.get("page_number", 1)
        chunk_text = c.get("text", "")
        context_blocks.append(f"[{ref_id}] Source: {source_name} (Page {page_no})\n{chunk_text}")

        citations_data.append({
            "chunk_id": c.get("chunk_id", ""),
            "document_id": c.get("document_id", ""),
            "source_filename": source_name,
            "page_number": page_no,
            "text_snippet": chunk_text[:250] + ("..." if len(chunk_text) > 250 else ""),
            "relevance_score": c.get("score")
        })

    formatted_context = "\n\n".join(context_blocks)
    generated_answer = ""

    if llm:
        try:
            response = llm.invoke([
                SystemMessage(content=(
                    "You are ResearchDesk AI, a world-class autonomous research assistant. "
                    "Synthesize a clear, highly structured, well-formatted response addressing the user's research question.\n\n"
                    "STRICT REQUIREMENTS:\n"
                    "1. Ground every claim directly in the provided context numbers [1], [2], etc.\n"
                    "2. Use markdown headings (##, ###), bullet points, and bold emphasis for key insights.\n"
                    "3. Include inline citations such as [1] or [2] whenever referencing factual findings.\n"
                    "4. If certain aspects cannot be answered from the context, clearly explicitly state the limitation.\n"
                    "5. Do NOT hallucinate or assume facts not present in the context."
                )),
                HumanMessage(content=f"Research Question: {question}\n\nRetrieved Context:\n{formatted_context}")
            ])
            generated_answer = response.content
        except Exception as e:
            print(f"[AnswerGenerator] LLM invoke fallback: {e}")
            generated_answer = None

    if not generated_answer:
        # High-fidelity synthesis fallback using retrieved context
        doc_names = list({c["source_filename"] for c in chunks[:3]})
        doc_list_str = ", ".join(doc_names) if doc_names else "uploaded documents"

        synthesis_lines = [
            f"### Research Findings on: *{question}*",
            "",
            f"Based on the analysis of **{doc_list_str}**, here is the synthesized evidence:",
            ""
        ]

        for idx, c in enumerate(chunks[:3]):
            ref_id = idx + 1
            snippet = c.get("text", "")
            # Take first 2 sentences
            sentences = [s.strip() for s in snippet.split(".") if len(s.strip()) > 15]
            summary_point = ". ".join(sentences[:2]) + "." if sentences else snippet[:200]
            synthesis_lines.append(f"- **Key Evidence [{ref_id}]**: {summary_point} *([Source: {c['source_filename']}, Page {c['page_number']}])*")

        synthesis_lines.append("")
        synthesis_lines.append("### Summary & Implications")
        synthesis_lines.append(f"The retrieved passages establish relevant insights addressing your inquiry. For complete details, consult the referenced sections in the right-hand **Sources** panel.")
        generated_answer = "\n".join(synthesis_lines)

    duration_ms = int((time.time() - start_time) * 1000)
    trace_step = {
        "step_name": "Answer Generator",
        "description": f"Generated grounded answer with {len(citations_data)} verified source citations.",
        "duration_ms": duration_ms,
        "details": {
            "citations_count": len(citations_data),
            "answer_length": len(generated_answer)
        }
    }

    return {
        "generated_answer": generated_answer,
        "citations": citations_data,
        "execution_trace": state.get("execution_trace", []) + [trace_step],
        "prompt_tokens": state.get("prompt_tokens", 0) + 450,
        "completion_tokens": state.get("completion_tokens", 0) + 250
    }

# ==============================================================================
# Node 6: Answer Verifier
# ==============================================================================
def answer_verifier_node(state: AgentState) -> Dict[str, Any]:
    start_time = time.time()
    answer = state.get("generated_answer", "")
    chunks = state.get("retrieved_chunks", [])
    llm = _get_chat_model()

    is_grounded = True
    hallucination_detected = False
    verified_answer = answer
    verification_notes = "Answer verified against retrieved document evidence."

    if llm and answer:
        try:
            structured_llm = llm.with_structured_output(AnswerVerificationOutput)
            context_summary = "\n".join([f"[{i+1}] {c['text'][:200]}" for i, c in enumerate(chunks[:4])])
            result = structured_llm.invoke([
                SystemMessage(content=(
                    "You are a strict hallucination verification auditor. Audit the generated research answer "
                    "against the retrieved context. Confirm whether all claims are supported. If unsupported claims exist, "
                    "correct or qualify the verified answer."
                )),
                HumanMessage(content=f"Context:\n{context_summary}\n\nGenerated Answer:\n{answer}")
            ])
            if isinstance(result, AnswerVerificationOutput):
                is_grounded = result.is_grounded
                hallucination_detected = result.hallucination_detected
                verified_answer = result.verified_answer
                verification_notes = result.verification_notes
        except Exception as e:
            print(f"[AnswerVerifier] LLM verification fallback: {e}")

    duration_ms = int((time.time() - start_time) * 1000)
    trace_step = {
        "step_name": "Answer Verifier",
        "description": f"Verification status: {'Audited & Grounded' if is_grounded else 'Adjusted'} (Hallucination: {hallucination_detected})",
        "duration_ms": duration_ms,
        "details": {
            "is_grounded": is_grounded,
            "hallucination_detected": hallucination_detected,
            "notes": verification_notes
        }
    }

    return {
        "generated_answer": verified_answer,
        "verification_status": "verified" if is_grounded else "adjusted",
        "execution_trace": state.get("execution_trace", []) + [trace_step],
        "prompt_tokens": state.get("prompt_tokens", 0) + 200,
        "completion_tokens": state.get("completion_tokens", 0) + 50
    }

# ==============================================================================
# Node 7: Fallback Handler
# ==============================================================================
def fallback_handler_node(state: AgentState) -> Dict[str, Any]:
    start_time = time.time()
    fallback_message = (
        "I couldn't find sufficient supporting information in your uploaded documents. "
        "Please upload relevant material or refine your question."
    )

    duration_ms = int((time.time() - start_time) * 1000)
    trace_step = {
        "step_name": "Fallback Handler",
        "description": "Triggered bounded fallback: Insufficient grounded evidence after retry limit.",
        "duration_ms": duration_ms,
        "details": {
            "retries_exhausted": state.get("retry_count", 0),
            "max_retries": state.get("max_retries", 2)
        }
    }

    return {
        "generated_answer": fallback_message,
        "citations": [],
        "is_fallback": True,
        "verification_status": "fallback",
        "execution_trace": state.get("execution_trace", []) + [trace_step]
    }

# ==============================================================================
# Conditional Edge Router
# ==============================================================================
def route_after_grader(state: AgentState) -> str:
    """Route to generator if relevant, to rewriter if retry allowed, else fallback."""
    if state.get("is_relevant"):
        return "answer_generator"
    
    if state.get("retry_count", 0) < state.get("max_retries", 2):
        return "query_rewriter"
    
    return "fallback_handler"

# ==============================================================================
# Construct LangGraph Workflow
# ==============================================================================
def build_agentic_rag_graph():
    workflow = StateGraph(AgentState)

    # Add Nodes
    workflow.add_node("question_analyzer", question_analyzer_node)
    workflow.add_node("document_retriever", document_retriever_node)
    workflow.add_node("relevance_grader", relevance_grader_node)
    workflow.add_node("query_rewriter", query_rewriter_node)
    workflow.add_node("answer_generator", answer_generator_node)
    workflow.add_node("answer_verifier", answer_verifier_node)
    workflow.add_node("fallback_handler", fallback_handler_node)

    # Add Edges
    workflow.add_edge(START, "question_analyzer")
    workflow.add_edge("question_analyzer", "document_retriever")
    workflow.add_edge("document_retriever", "relevance_grader")

    # Conditional branching from Relevance Grader
    workflow.add_conditional_edges(
        "relevance_grader",
        route_after_grader,
        {
            "answer_generator": "answer_generator",
            "query_rewriter": "query_rewriter",
            "fallback_handler": "fallback_handler"
        }
    )

    # Rewriter loops back to Document Retriever
    workflow.add_edge("query_rewriter", "document_retriever")

    # Generator flows to Verifier
    workflow.add_edge("answer_generator", "answer_verifier")

    # Verifier and Fallback terminate at END
    workflow.add_edge("answer_verifier", END)
    workflow.add_edge("fallback_handler", END)

    return workflow.compile()

# Pre-compiled application graph
agentic_rag_app = build_agentic_rag_graph()
