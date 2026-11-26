import pytest
from app.agents.graph import (
    agentic_rag_app,
    question_analyzer_node,
    relevance_grader_node,
    query_rewriter_node,
    answer_generator_node,
    fallback_handler_node,
    route_after_grader
)
from app.agents.state import AgentState

def test_question_analyzer_node():
    state: AgentState = {
        "question": "What are the limitations of the Transformer model in long-context tasks?",
        "original_query": "What are the limitations of the Transformer model in long-context tasks?",
        "current_search_query": "What are the limitations of the Transformer model in long-context tasks?",
        "user_id": "usr-1",
        "collection_id": None,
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

    result = question_analyzer_node(state)
    assert "current_search_query" in result
    assert len(result["execution_trace"]) == 1
    assert result["execution_trace"][0]["step_name"] == "Question Analyzer"

def test_relevance_grader_empty_chunks():
    state: AgentState = {
        "question": "Explain quantum error correction",
        "original_query": "Explain quantum error correction",
        "current_search_query": "Explain quantum error correction",
        "user_id": "usr-1",
        "collection_id": None,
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

    result = relevance_grader_node(state)
    assert result["is_relevant"] is False
    assert result["relevance_confidence"] == 0.0

def test_route_after_grader():
    # 1. If relevant -> answer_generator
    assert route_after_grader({"is_relevant": True, "retry_count": 0, "max_retries": 2}) == "answer_generator"

    # 2. If not relevant and retries left -> query_rewriter
    assert route_after_grader({"is_relevant": False, "retry_count": 0, "max_retries": 2}) == "query_rewriter"
    assert route_after_grader({"is_relevant": False, "retry_count": 1, "max_retries": 2}) == "query_rewriter"

    # 3. If not relevant and retries exhausted -> fallback_handler
    assert route_after_grader({"is_relevant": False, "retry_count": 2, "max_retries": 2}) == "fallback_handler"

def test_fallback_handler_node():
    state: AgentState = {
        "question": "Unanswerable query",
        "original_query": "Unanswerable query",
        "current_search_query": "Unanswerable query",
        "user_id": "usr-1",
        "collection_id": None,
        "retrieved_chunks": [],
        "is_relevant": False,
        "relevance_confidence": 0.0,
        "relevance_reasoning": "",
        "retry_count": 2,
        "max_retries": 2,
        "generated_answer": None,
        "citations": [],
        "verification_status": None,
        "is_fallback": False,
        "execution_trace": [],
        "prompt_tokens": 0,
        "completion_tokens": 0
    }

    result = fallback_handler_node(state)
    assert result["is_fallback"] is True
    assert "couldn't find sufficient supporting information" in result["generated_answer"]
    assert result["citations"] == []

def test_full_agentic_workflow_fallback():
    # When user has zero documents in workspace, agent runs Analyzer -> Retriever (0 hits) -> Grader (False)
    # -> Rewriter (Attempt 1) -> Retriever (0 hits) -> Grader (False)
    # -> Rewriter (Attempt 2) -> Retriever (0 hits) -> Grader (False)
    # -> Fallback Handler -> Terminate at END
    state: AgentState = {
        "question": "What are the latest revenue numbers for XYZ corp?",
        "original_query": "What are the latest revenue numbers for XYZ corp?",
        "current_search_query": "What are the latest revenue numbers for XYZ corp?",
        "user_id": "empty-user-9999",
        "collection_id": None,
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

    final_state = agentic_rag_app.invoke(state)

    assert final_state["is_fallback"] is True
    assert "couldn't find sufficient supporting information" in final_state["generated_answer"]
    assert len(final_state["execution_trace"]) >= 4
    # Check that Fallback Handler was recorded in execution trace
    step_names = [s["step_name"] for s in final_state["execution_trace"]]
    assert "Question Analyzer" in step_names
    assert "Document Retriever" in step_names
    assert "Relevance Grader" in step_names
    assert "Fallback Handler" in step_names
