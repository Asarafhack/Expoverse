"""Pydantic domain schemas for session state, checkpoints, transcripts, and verdicts."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal, Optional
from pydantic import BaseModel, Field


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


class CandidateProfile(BaseModel):
    name: str
    applied_role: str
    experience_summary: str
    languages: list[str] = Field(default_factory=lambda: ["English"])


class EvaluationRule(BaseModel):
    id: str
    topic: str
    required: bool = True


class CompletedRule(BaseModel):
    rule_id: str
    verified_summary: str
    completed_at: str = Field(default_factory=utc_now_iso)


class CheckpointState(BaseModel):
    current_stage: Literal[
        "GREETING",
        "RESUME_QA",
        "TELECALLER_ROLEPLAY",
        "CONFIRM_END",
        "COMPLETED",
    ] = "GREETING"
    completed_rules: list[CompletedRule] = Field(default_factory=list)
    roleplay_notes: Optional[str] = None
    end_confirmed: bool = False
    call_attempts: int = 0
    last_updated: str = Field(default_factory=utc_now_iso)


class WorkingMemory(BaseModel):
    candidate_name: str = ""
    questions_asked: int = 0
    max_questions: int = 5
    captured_keywords: list[str] = Field(default_factory=list)
    current_question_topic: Optional[str] = None
    question_summaries: list[str] = Field(default_factory=list)
    candidate_asked_questions: list[str] = Field(default_factory=list)
    end_confirmed: bool = False


class SessionState(BaseModel):
    session_id: str
    brand_name: Literal["Asaraf Academy", "Asaraf Pvt Ltd"] | str = "Asaraf Academy"
    interviewer_name: str = "Neha"
    candidate_phone: str = "+919876543210"
    speaking_pace: Literal["slow", "normal", "fast"] = "normal"
    candidate_profile: CandidateProfile
    evaluation_rules: list[EvaluationRule] = Field(default_factory=list)
    checkpoint: CheckpointState = Field(default_factory=CheckpointState)
    working_memory: Optional[WorkingMemory] = None
    call_sid: Optional[str] = None
    status: Literal["initialized", "ringing", "in_progress", "completed", "failed"] = "initialized"

    def get_working_memory(self) -> WorkingMemory:
        """Return initialized WorkingMemory synced with candidate_profile."""
        if self.working_memory is None:
            self.working_memory = WorkingMemory(candidate_name=self.candidate_profile.name)
        elif not self.working_memory.candidate_name:
            self.working_memory.candidate_name = self.candidate_profile.name
        return self.working_memory

    def remaining_rules(self) -> list[EvaluationRule]:
        """Return evaluation rules not yet recorded in checkpoint.completed_rules."""
        done_ids = {c.rule_id for c in self.checkpoint.completed_rules}
        return [r for r in self.evaluation_rules if r.id not in done_ids]

    def is_reconnect(self) -> bool:
        """True when resuming a previously started session with progress."""
        return len(self.checkpoint.completed_rules) > 0 or self.checkpoint.call_attempts > 1


class OutboundCallRequest(BaseModel):
    state: SessionState
    mode: Literal["pstn", "direct"] = "pstn"
    is_resume: bool = False


class TranscriptEntry(BaseModel):
    speaker: Literal["candidate", "interviewer", "system"]
    text: str
    timestamp: str = Field(default_factory=utc_now_iso)


class DimensionScores(BaseModel):
    communication_fluency: int = Field(ge=0, le=100)
    resume_authenticity: int = Field(ge=0, le=100)
    objection_handling: int = Field(ge=0, le=100)
    professional_tone: int = Field(ge=0, le=100)


class RuleAudit(BaseModel):
    rule_id: str
    passed: bool
    evidence: str


class SuitabilityVerdict(BaseModel):
    brand: str
    candidate_name: str
    role: str
    suitability_verdict: Literal["SUITABLE", "BORDERLINE", "NOT_SUITABLE"]
    overall_score: int = Field(ge=0, le=100)
    dimension_scores: DimensionScores
    rule_by_rule_audit: list[RuleAudit]
    strengths: list[str]
    red_flags: list[str]
    hiring_recommendation: str
