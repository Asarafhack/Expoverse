"""Post-call Gemini 2.5 Flash JSON suitability auditor."""

from __future__ import annotations

from google import genai
from google.genai import types

from backend.config import GEMINI_API_KEY, GEMINI_EVAL_MODEL
from backend.prompts import build_auditor_prompt
from backend.schemas import (
    DimensionScores,
    RuleAudit,
    SessionState,
    SuitabilityVerdict,
    TranscriptEntry,
)
from backend.storage import LocalSessionStorage, storage as default_storage


def evaluate_session(
    session_id: str,
    store: LocalSessionStorage = default_storage,
    api_key: str = GEMINI_API_KEY,
    use_heuristic_fallback: bool = False,
) -> SuitabilityVerdict:
    """Audit transcript + checkpoints and save verdict.json."""
    state = store.load_state(session_id)
    if state is None:
        raise FileNotFoundError(f"Cannot evaluate missing session: {session_id}")
    transcript = store.load_transcript(session_id)

    if use_heuristic_fallback or not api_key or api_key == "your_gemini_api_key_here":
        verdict = _heuristic_verdict(state, transcript)
        store.save_verdict(session_id, verdict)
        return verdict

    prompt = build_auditor_prompt(state, transcript)
    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=GEMINI_EVAL_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=SuitabilityVerdict,
            temperature=0.1,
        ),
    )
    verdict = SuitabilityVerdict.model_validate_json(response.text)
    store.save_verdict(session_id, verdict)
    return verdict


def _heuristic_verdict(
    state: SessionState, transcript: list[TranscriptEntry]
) -> SuitabilityVerdict:
    """Deterministic fallback auditor used in offline tests or when API key is unset."""
    completed_map = {c.rule_id: c.verified_summary for c in state.checkpoint.completed_rules}
    audits: list[RuleAudit] = []
    passed_count = 0
    for rule in state.evaluation_rules:
        passed = rule.id in completed_map
        if passed:
            passed_count += 1
        audits.append(
            RuleAudit(
                rule_id=rule.id,
                passed=passed,
                evidence=completed_map.get(rule.id, "Not verified during call."),
            )
        )

    wm = state.get_working_memory()
    if wm.questions_asked > 0 and passed_count == 0:
        q_ratio = min(1.0, wm.questions_asked / max(1, wm.max_questions))
        overall = int(round(q_ratio * 70 + (15 if wm.captured_keywords else 0) + (15 if transcript else 0)))
        if overall >= 75 and wm.questions_asked >= wm.max_questions:
            label = "SUITABLE"
        elif overall >= 55:
            label = "BORDERLINE"
        else:
            label = "NOT_SUITABLE"
        rule_ratio = q_ratio
        roleplay_ok = wm.questions_asked >= wm.max_questions
    else:
        total_rules = max(1, len(state.evaluation_rules))
        rule_ratio = passed_count / total_rules
        roleplay_ok = bool(state.checkpoint.roleplay_notes)
        overall = int(round(rule_ratio * 65 + (25 if roleplay_ok else 0) + (10 if transcript else 0)))

        if overall >= 75 and passed_count == len(state.evaluation_rules):
            label = "SUITABLE"
        elif overall >= 55:
            label = "BORDERLINE"
        else:
            label = "NOT_SUITABLE"

    return SuitabilityVerdict(
        brand=state.brand_name,
        candidate_name=state.candidate_profile.name,
        role=state.candidate_profile.applied_role,
        suitability_verdict=label,
        overall_score=overall,
        dimension_scores=DimensionScores(
            communication_fluency=min(100, overall + 5),
            resume_authenticity=int(round(rule_ratio * 100)),
            objection_handling=80 if roleplay_ok else 35,
            professional_tone=85 if state.checkpoint.end_confirmed else 60,
        ),
        rule_by_rule_audit=audits,
        strengths=["Completed structured rule verification"] if passed_count else [],
        red_flags=[] if passed_count == len(state.evaluation_rules) else ["Incomplete rule verification"],
        hiring_recommendation=(
            f"Candidate scored {overall}/100 for {state.candidate_profile.applied_role} at {state.brand_name}."
        ),
    )
