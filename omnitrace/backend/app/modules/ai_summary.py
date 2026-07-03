"""
AI Summary Module
Now a thin wrapper around the AnalystAgent service.
Kept as a module for backward compatibility — the real work happens in AnalystAgent.
"""
from typing import Any
from app.modules.base import BaseModule, Finding


class AiSummaryModule(BaseModule):
    name = "ai_summary"
    description = "Generates an intelligent summary of all investigation findings."
    category = "summary"
    version = "2.0.0"

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        """
        This module is now invoked directly by the AnalystAgent in investigations.py.
        Keeping this as a no-op fallback — the AnalystAgent handles the LLM calls.
        """
        # If called directly (legacy path), return a placeholder
        findings_data = query.get("findings", [])
        if not findings_data:
            return [Finding(
                source="System",
                category="summary",
                module=self.name,
                data={"summary": "AI Summary is now handled by the AnalystAgent service."},
                confidence=1.0,
                label="See AI Summary tab",
            )]

        return [Finding(
            source="System",
            category="summary",
            module=self.name,
            data={"summary": "Analysis handled by AnalystAgent. Check the AI Summary tab."},
            confidence=1.0,
            label="AnalystAgent active",
        )]
