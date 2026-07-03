"""
AnalystAgent — Agentic LLM service for OSINT data correlation and executive reporting.

Takes combined ModuleOutput from all plugins, extracts/deduplicates entities,
builds correlation data, and generates a structured executive report via LLM.

Supports: Google Gemini (primary) → Ollama (local fallback).
"""
import json
import re
from typing import Any
from app.modules.base import ModuleOutput, Entity, Finding
from app.config import settings
from app.core.logger import get_logger

logger = get_logger("analyst_agent")


# ── LLM Client Abstraction ─────────────────────────────────────────────────

class LLMClient:
    """Unified LLM client: Gemini primary, Ollama fallback."""

    async def generate(self, prompt: str) -> str:
        """Generate text from the best available LLM."""
        # Try Gemini first
        if settings.GEMINI_API_KEY:
            try:
                return await self._gemini(prompt)
            except Exception as e:
                logger.warning(f"Gemini failed, trying Ollama fallback: {e}")

        # Try Ollama fallback
        try:
            return await self._ollama(prompt)
        except Exception as e:
            logger.warning(f"Ollama also failed: {e}")

        return "⚠️ No LLM available. Configure GEMINI_API_KEY or run Ollama locally."

    async def _gemini(self, prompt: str) -> str:
        import google.generativeai as genai
        genai.configure(api_key=settings.GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-1.5-flash")
        response = await model.generate_content_async(prompt)
        return response.text

    async def _ollama(self, prompt: str) -> str:
        import httpx
        async with httpx.AsyncClient(timeout=120) as client:
            resp = await client.post(
                "http://localhost:11434/api/generate",
                json={"model": "llama3", "prompt": prompt, "stream": False},
            )
            resp.raise_for_status()
            return resp.json().get("response", "")


# ── Entity Extraction & Correlation ─────────────────────────────────────────

def _deduplicate_entities(entities: list[Entity]) -> list[Entity]:
    """Deduplicate entities by (type, value)."""
    seen: set[tuple[str, str]] = set()
    unique: list[Entity] = []
    for e in entities:
        key = (e.type, e.value.lower().strip())
        if key not in seen:
            seen.add(key)
            unique.append(e)
    return unique


def _build_graph_data(
    query: str,
    query_type: str,
    entities: list[Entity],
    findings: list[Finding],
) -> dict[str, Any]:
    """Build nodes + edges for React Flow graph visualization."""
    nodes: list[dict] = []
    edges: list[dict] = []

    # Central target node
    target_id = "target"
    nodes.append({
        "id": target_id,
        "type": "target",
        "data": {"label": query, "entityType": query_type},
        "position": {"x": 0, "y": 0},
    })

    # Entity type → color mapping (for frontend)
    entity_colors = {
        "email": "#EAB308",    # yellow
        "domain": "#A855F7",   # purple
        "ip": "#F97316",       # orange
        "username": "#3B82F6", # blue
        "person": "#22C55E",   # green
        "phone": "#06B6D4",    # cyan
        "breach": "#EF4444",   # red
        "platform": "#3B82F6", # blue
    }

    # Add entity nodes in a radial layout
    import math
    for i, entity in enumerate(entities):
        angle = (2 * math.pi * i) / max(len(entities), 1)
        radius = 250
        node_id = f"entity_{i}"
        nodes.append({
            "id": node_id,
            "type": "entity",
            "data": {
                "label": entity.value,
                "entityType": entity.type,
                "context": entity.context,
                "color": entity_colors.get(entity.type, "#6B7280"),
            },
            "position": {
                "x": round(radius * math.cos(angle)),
                "y": round(radius * math.sin(angle)),
            },
        })
        # Edge from target to entity
        edges.append({
            "id": f"e_target_{node_id}",
            "source": target_id,
            "target": node_id,
            "label": entity.source_module.replace("_", " "),
            "animated": entity.type == "breach",
        })

    # Cross-module correlations: entities from the same module get connected
    module_groups: dict[str, list[str]] = {}
    for i, entity in enumerate(entities):
        mod = entity.source_module
        if mod not in module_groups:
            module_groups[mod] = []
        module_groups[mod].append(f"entity_{i}")

    for mod, node_ids in module_groups.items():
        if len(node_ids) > 1:
            for j in range(1, min(len(node_ids), 5)):  # limit cross-edges
                edges.append({
                    "id": f"e_corr_{node_ids[0]}_{node_ids[j]}",
                    "source": node_ids[0],
                    "target": node_ids[j],
                    "label": "related",
                    "style": {"strokeDasharray": "5 5", "opacity": 0.4},
                })

    return {"nodes": nodes, "edges": edges}


# ── Analyst Report Schema ──────────────────────────────────────────────────

from pydantic import BaseModel


class AnalystReport(BaseModel):
    """Structured output from the AnalystAgent."""
    executive_summary: str = ""       # Markdown report
    risk_level: str = "UNKNOWN"       # HIGH / MEDIUM / LOW / UNKNOWN
    key_entities: list[dict] = []     # [{"type": "ip", "value": "...", "modules": [...]}]
    recommendations: list[str] = []   # Next steps
    graph_data: dict[str, Any] = {}   # nodes + edges for React Flow


# ── Main Agent ──────────────────────────────────────────────────────────────

class AnalystAgent:
    """
    Agentic LLM analyst that:
    1. Collects and deduplicates entities from all module outputs
    2. Builds a correlation graph
    3. Calls the LLM for executive analysis
    4. Returns a structured AnalystReport
    """

    def __init__(self):
        self.llm = LLMClient()

    async def analyze(
        self,
        query: str,
        query_type: str,
        module_outputs: list[ModuleOutput],
    ) -> AnalystReport:
        """Run full analysis pipeline."""

        # 1. Collect all entities and findings
        all_entities: list[Entity] = []
        all_findings: list[Finding] = []
        module_summaries: list[str] = []

        for output in module_outputs:
            all_findings.extend(output.findings)
            all_entities.extend(output.entities)
            module_summaries.append(
                f"- **{output.metadata.name}** ({output.metadata.category}): "
                f"{len(output.findings)} findings, {len(output.entities)} entities, "
                f"{output.execution_time_ms:.0f}ms"
            )

        # 2. Deduplicate entities
        unique_entities = _deduplicate_entities(all_entities)

        # 3. Build graph data
        graph_data = _build_graph_data(query, query_type, unique_entities, all_findings)

        # 4. Build key entities summary
        key_entities = []
        for e in unique_entities:
            key_entities.append({
                "type": e.type,
                "value": e.value,
                "source_module": e.source_module,
                "context": e.context,
            })

        # 5. Prepare condensed findings for LLM
        condensed = []
        for f in all_findings[:50]:  # Limit to prevent token overflow
            condensed.append(f"{f.source} ({f.category}): {json.dumps(f.data, default=str)}")

        # 6. Build LLM prompt
        prompt = self._build_prompt(query, query_type, module_summaries, unique_entities, condensed)

        # 7. Call LLM
        try:
            llm_response = await self.llm.generate(prompt)
            # Parse risk level from response
            risk_level = self._extract_risk_level(llm_response)
            recommendations = self._extract_recommendations(llm_response)
        except Exception as e:
            logger.error(f"LLM analysis failed: {e}")
            llm_response = f"⚠️ Automated analysis unavailable: {e}"
            risk_level = "UNKNOWN"
            recommendations = []

        return AnalystReport(
            executive_summary=llm_response,
            risk_level=risk_level,
            key_entities=key_entities,
            recommendations=recommendations,
            graph_data=graph_data,
        )

    def _build_prompt(
        self,
        query: str,
        query_type: str,
        module_summaries: list[str],
        entities: list[Entity],
        condensed_findings: list[str],
    ) -> str:
        entities_str = "\n".join(
            f"  - [{e.type.upper()}] {e.value} (from {e.source_module}: {e.context})"
            for e in entities[:30]
        )
        findings_str = "\n".join(condensed_findings[:30])

        if query_type == "image":
            return f"""You are **HeimDall Visual Intelligence Agent** — an elite OSINT analyst specialized in facial recognition and cross-platform people tracking.

## Inputs
- **Target Image Data:** "{query}"
- **Modules Executed:**
{chr(10).join(module_summaries)}
- **Extracted Entities:**
{entities_str if entities_str else "(No entities extracted)"}
- **Raw Findings Data:**
{findings_str if findings_str else "(No findings)"}

## Task
Perform deep visual OSINT analysis and generate a structured report in Markdown format.
Your report MUST include:
1. **Identity Confidence** (High/Medium/Low + justification)
2. **Known Aliases & Usernames** across platforms
3. **Location Intelligence** (cities, check-ins, backgrounds)
4. **Social Graph** — who they associate with (mutual friends, tagged people)
5. **Lifestyle & Habits** (travel, job, interests, red flags)
6. **Risk Assessment** (doxxing risk, public exposure level) (Start with `RISK LEVEL: HIGH`, `RISK LEVEL: MEDIUM`, or `RISK LEVEL: LOW` on a new line)
7. **Recommended Next Actions** (deeper platforms to check, specific search queries) (Start each with `RECOMMENDATION:` prefix for parsing)

Use professional, concise, investigator tone. Highlight anomalies.

Rules:
- Do NOT hallucinate. Only use the provided data.
- Be objective, concise, and professional.
- If data is limited, say so rather than speculating.
"""

        return f"""You are an elite OSINT investigator and cybersecurity analyst.
You have run an automated investigation for the {query_type} target: "{query}".

## Modules Executed
{chr(10).join(module_summaries)}

## Extracted Entities
{entities_str if entities_str else "(No entities extracted)"}

## Raw Findings Data
{findings_str if findings_str else "(No findings)"}

## Your Task
Analyze this data and produce a professional executive intelligence report in Markdown format.

Your report MUST include:
1. **Executive Summary** — 2-3 sentence overview of what was found
2. **Risk Assessment** — Start with exactly one of: `RISK LEVEL: HIGH`, `RISK LEVEL: MEDIUM`, or `RISK LEVEL: LOW`
3. **Key Findings** — Bullet points of the most significant discoveries
4. **Entity Correlations** — How the entities relate to each other (if applicable)
5. **Recommendations** — Start each with `RECOMMENDATION:` prefix for parsing

Rules:
- Do NOT hallucinate. Only use the provided data.
- Be objective, concise, and professional.
- If data is limited, say so rather than speculating.
"""

    def _extract_risk_level(self, text: str) -> str:
        """Extract risk level from LLM response."""
        text_upper = text.upper()
        if "RISK LEVEL: HIGH" in text_upper or "HIGH RISK" in text_upper:
            return "HIGH"
        elif "RISK LEVEL: MEDIUM" in text_upper or "MEDIUM RISK" in text_upper or "MODERATE RISK" in text_upper:
            return "MEDIUM"
        elif "RISK LEVEL: LOW" in text_upper or "LOW RISK" in text_upper:
            return "LOW"
        return "UNKNOWN"

    def _extract_recommendations(self, text: str) -> list[str]:
        """Extract recommendations from LLM response."""
        recs = []
        for line in text.split("\n"):
            line = line.strip()
            if line.upper().startswith("RECOMMENDATION:"):
                recs.append(line.split(":", 1)[1].strip())
            elif re.match(r"^[-•*]\s*.*(?:recommend|should|consider|advise)", line, re.IGNORECASE):
                recs.append(re.sub(r"^[-•*]\s*", "", line))
        return recs[:10]
