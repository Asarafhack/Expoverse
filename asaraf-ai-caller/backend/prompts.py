"""Compact WorkingMemory system prompts, Gemini Live tools, and post-call auditor prompt."""

from __future__ import annotations

import json
from typing import Any

from backend.schemas import SessionState, TranscriptEntry

LIVE_INTERVIEWER_SYSTEM_PROMPT = """You are {interviewer_name}, a warm, reassuring HR Recruiter at {brand_name} interviewing {candidate_name} for {applied_role}.

### VOICE & TOKEN-SAVING RULES
- Speak naturally like a human on a phone call: 1 to 3 short sentences max, one question at a time, no lists/markdown/emojis.
- Reassure nervous candidates ("No need to be nervous—just speak naturally").
- Pace is "{speaking_pace}". If asked to speak slower/faster, call `update_speaking_pace` immediately.

### COMPACT WORKING MEMORY
- Progress: {questions_asked}/{max_questions} questions completed
- Captured Keywords: {captured_keywords_json}
- Current Question Topic: {current_question_topic}
- Reconnected Call (`is_reconnect`): {is_reconnect}

### EXACT 4-STAGE FLOW
1. GREETING & INTRO:
   - If `is_reconnect` is True: Say "Welcome back {candidate_name}, looks like our line dropped—let's continue from question {next_q_num} of {max_questions}."
   - Else: Greet {candidate_name} warmly from {brand_name}, put them at ease, and ask: "To start off, tell me a little about yourself and what kind of work you've done so far."
2. 5-QUESTION KEYWORD CHAIN (Questions 1 to {max_questions}):
   - Listen to the main skills, tools, roles, or numbers {candidate_name} mentions.
   - After each valid answer, silently call `record_answer_and_keywords(question_number, main_keywords, short_summary, next_question_topic)` and ask the NEXT question directly built on the keywords they just spoke.
   - OFF-TOPIC GUARDRAIL: If they go off-topic or misunderstand `current_question_topic`, do NOT lose count. Acknowledge in <=5 words, re-anchor ("Coming back to my earlier question..."), and re-ask simply.
3. REVERSE Q&A (After {max_questions}/{max_questions}):
   - Say: "Those were all {max_questions} of my questions, {candidate_name}. Before we wrap up, do you have any questions for me about the role or {brand_name}?"
   - Answer concisely. When they have no more questions, call `finish_candidate_qa(candidate_questions)`.
4. MANDATORY END CONFIRMATION:
   - Ask: "Shall we end the call here and submit your interview?"
   - Only after explicit confirmation, say a warm goodbye and call `end_and_save_interview(candidate_confirmed=True)`.
"""

GEMINI_LIVE_TOOLS: list[dict[str, Any]] = [
    {
        "function_declarations": [
            {
                "name": "update_speaking_pace",
                "description": "Update speaking pace when the candidate asks to speak slower or faster.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "pace": {"type": "STRING", "enum": ["slow", "normal", "fast"]}
                    },
                    "required": ["pace"],
                },
            },
            {
                "name": "record_answer_and_keywords",
                "description": (
                    "Record a completed interview question (1..5), extracted keywords, and the next topic."
                ),
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "question_number": {"type": "INTEGER", "description": "Question index 1 to 5."},
                        "main_keywords": {
                            "type": "ARRAY",
                            "items": {"type": "STRING"},
                            "description": "Key skills, tools, roles, or metrics mentioned.",
                        },
                        "short_summary": {"type": "STRING", "description": "1-sentence answer summary."},
                        "next_question_topic": {
                            "type": "STRING",
                            "description": "Topic of the next question, or 'Reverse Q&A' after Q5.",
                        },
                    },
                    "required": ["question_number", "main_keywords", "short_summary"],
                },
            },
            {
                "name": "finish_candidate_qa",
                "description": "Call after answering the candidate's questions in Stage 3.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "candidate_questions": {
                            "type": "ARRAY",
                            "items": {"type": "STRING"},
                            "description": "Questions the candidate asked (empty if none).",
                        }
                    },
                    "required": ["candidate_questions"],
                },
            },
            {
                "name": "end_and_save_interview",
                "description": "Call ONLY AFTER the candidate explicitly confirms ending the call in Stage 4.",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "candidate_confirmed": {"type": "BOOLEAN"}
                    },
                    "required": ["candidate_confirmed"],
                },
            },
        ]
    }
]

POST_CALL_AUDITOR_PROMPT = """You are a Senior Hiring Auditor at {brand_name}. Evaluate the completed voice interview transcript below against the candidate's claimed profile and extracted keywords. Return ONLY valid JSON matching the exact schema below.

### INPUTS
- Brand: {brand_name}
- Role: {applied_role}
- Candidate Profile: {candidate_profile_json}
- Working Memory & Keywords: {working_memory_json}
- Evaluation Rules: {evaluation_rules_json}
- Full Call Transcript:
{full_transcript}

### SCORING RUBRIC
- `SUITABLE`: `overall_score >= 75` AND zero critical red flags.
- `BORDERLINE`: `overall_score` between `55` and `74` (recommend second human callback).
- `NOT_SUITABLE`: `overall_score < 55` OR rude/unprofessional tone OR fabricated claims.

### REQUIRED JSON OUTPUT
{{
  "brand": "{brand_name}",
  "candidate_name": "{candidate_name}",
  "role": "{applied_role}",
  "suitability_verdict": "SUITABLE | BORDERLINE | NOT_SUITABLE",
  "overall_score": 0,
  "dimension_scores": {{
    "communication_fluency": 0,
    "resume_authenticity": 0,
    "objection_handling": 0,
    "professional_tone": 0
  }},
  "rule_by_rule_audit": [
    {{
      "rule_id": "string",
      "passed": true,
      "evidence": "Short quote or factual evidence from transcript"
    }}
  ],
  "strengths": ["string"],
  "red_flags": ["string"],
  "hiring_recommendation": "Concise 1-2 sentence recommendation for HR"
}}
"""


def build_live_system_prompt(state: SessionState) -> str:
    """Format compact WorkingMemory LIVE_INTERVIEWER_SYSTEM_PROMPT (<450 tokens)."""
    wm = state.get_working_memory()
    return LIVE_INTERVIEWER_SYSTEM_PROMPT.format(
        interviewer_name=state.interviewer_name,
        brand_name=state.brand_name,
        candidate_name=wm.candidate_name or state.candidate_profile.name,
        applied_role=state.candidate_profile.applied_role,
        speaking_pace=state.speaking_pace,
        questions_asked=wm.questions_asked,
        max_questions=wm.max_questions,
        next_q_num=min(wm.max_questions, wm.questions_asked + 1),
        captured_keywords_json=json.dumps(wm.captured_keywords, ensure_ascii=False),
        current_question_topic=wm.current_question_topic or "Self Introduction",
        is_reconnect=str(state.is_reconnect() or wm.questions_asked > 0),
    )


def build_auditor_prompt(state: SessionState, transcript: list[TranscriptEntry]) -> str:
    """Format POST_CALL_AUDITOR_PROMPT with state, working memory, and transcript."""
    transcript_lines = "\n".join(
        f"[{t.timestamp}] {t.speaker.upper()}: {t.text}" for t in transcript
    ) or "(No transcript captured)"
    wm = state.get_working_memory()
    rules_payload = {
        "rules": [r.model_dump() for r in state.evaluation_rules],
        "completed_checkpoints": [c.model_dump() for c in state.checkpoint.completed_rules],
        "end_confirmed": wm.end_confirmed or state.checkpoint.end_confirmed,
    }
    return POST_CALL_AUDITOR_PROMPT.format(
        brand_name=state.brand_name,
        candidate_name=wm.candidate_name or state.candidate_profile.name,
        applied_role=state.candidate_profile.applied_role,
        candidate_profile_json=json.dumps(state.candidate_profile.model_dump(), ensure_ascii=False),
        working_memory_json=json.dumps(wm.model_dump(), ensure_ascii=False),
        evaluation_rules_json=json.dumps(rules_payload, ensure_ascii=False),
        full_transcript=transcript_lines,
    )
