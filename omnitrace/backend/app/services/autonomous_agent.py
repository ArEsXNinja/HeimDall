import json
import traceback
from typing import Any
from app.modules.base import ModuleOutput
from app.config import settings
from app.core.logger import get_logger
from app.api.v1.investigations import MODULES_MAP, manager

logger = get_logger("autonomous_agent")

class AutonomousAgent:
    """
    An agent that uses Gemini's Function Calling to autonomously select OSINT tools
    based on previous findings.
    """
    def __init__(self, investigation_id: str):
        self.investigation_id = investigation_id
        if not settings.GEMINI_API_KEY:
            raise ValueError("GEMINI_API_KEY is required for Autonomous Agent.")
        
        import google.generativeai as genai
        genai.configure(api_key=settings.GEMINI_API_KEY)
        self.model = genai.GenerativeModel("gemini-1.5-pro")

    async def _broadcast(self, message: str, status: str = "thinking"):
        await manager.broadcast(self.investigation_id, {
            "type": "agent_thinking",
            "message": message,
            "status": status
        })

    def _get_available_tools(self, query_type: str) -> list[dict]:
        """Convert available modules into Gemini Tool schema."""
        tools = []
        # Expose all modules so the agent can pivot if needed, but we can restrict to query_type initially
        modules = set()
        for mod_list in MODULES_MAP.values():
            modules.update(mod_list)
            
        for mod_cls in modules:
            mod = mod_cls()
            tools.append({
                "name": mod.name.replace("-", "_"), # Function names can't have hyphens
                "description": f"{mod.description}. Required argument depends on tool category (domain, text, email, username, ip).",
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "query_key": {
                            "type": "STRING",
                            "description": "The key to search by (e.g., 'domain', 'email', 'username', 'ip')"
                        },
                        "query_value": {
                            "type": "STRING",
                            "description": "The actual value to search for"
                        }
                    },
                    "required": ["query_key", "query_value"]
                }
            })
            
        return [{"function_declarations": tools}]

    async def investigate(self, query: str, query_type: str, max_iterations: int = 5) -> dict:
        """Run the autonomous investigation loop."""
        await self._broadcast(f"Starting autonomous investigation for {query}...", "running")
        
        tools = self._get_available_tools(query_type)
        
        system_prompt = (
            "You are an elite OSINT autonomous agent. You have access to various tools to gather intelligence. "
            "You must investigate the target. You can call tools to find information, and use the results to call more tools. "
            "If you find an IP, run tools on that IP. If you find an email, run tools on that email. "
            "Stop when you have a complete picture or after exhausting relevant paths. "
            "Summarize your findings when finished."
        )
        
        chat = self.model.start_chat(
            history=[],
            # Note: The syntax for passing tools in older gemini SDK is slightly different, 
            # we will attempt to just use string prompts to act as a mock function caller if real function calling fails.
            # But let's try the real one if supported. For robust fallback we can just use manual prompting.
        )
        
        # We will implement a manual tool routing loop for maximum stability since SDK versions vary
        prompt = f"{system_prompt}\n\nTarget: {query}\nType: {query_type}\n\nAvailable Tools:\n"
        for t in tools[0]["function_declarations"]:
            prompt += f"- {t['name']}: {t['description']}\n"
            
        prompt += "\nTo call a tool, output exactly: `CALL: <tool_name> | <query_key> | <query_value>`\nTo finish, output: `FINISH: <executive summary>`"
        
        history_context = prompt
        all_findings = []
        
        for iteration in range(max_iterations):
            await self._broadcast(f"Agent thinking (iteration {iteration+1}/{max_iterations})...", "thinking")
            
            try:
                response = await self.model.generate_content_async(history_context)
                reply = response.text.strip()
            except Exception as e:
                logger.error(f"Agent LLM failed: {e}")
                await self._broadcast(f"Agent LLM failed: {e}", "error")
                break
                
            if reply.startswith("CALL:"):
                try:
                    parts = reply.replace("CALL:", "").split("|")
                    tool_name = parts[0].strip()
                    query_key = parts[1].strip()
                    query_value = parts[2].strip()
                except Exception:
                    history_context += "\nUser: Invalid CALL format. Please use `CALL: <tool_name> | <query_key> | <query_value>`"
                    continue
                    
                await self._broadcast(f"Agent chose tool: {tool_name} on {query_value}", "tool_execution")
                
                # Find tool
                target_mod = None
                for mod_list in MODULES_MAP.values():
                    for mod_cls in mod_list:
                        if mod_cls.name.replace("-", "_") == tool_name:
                            target_mod = mod_cls()
                            break
                    if target_mod:
                        break
                        
                if target_mod:
                    try:
                        out = await target_mod.execute({query_key: query_value})
                        all_findings.extend(out.findings)
                        history_context += f"\nAgent: CALL: {tool_name} | {query_key} | {query_value}\nSystem Result: {len(out.findings)} findings returned. Errors: {out.errors}"
                        await self._broadcast(f"Tool {tool_name} returned {len(out.findings)} findings.", "thinking")
                    except Exception as e:
                        history_context += f"\nAgent: CALL: {tool_name} | {query_key} | {query_value}\nSystem Result: ERROR: {str(e)}"
                else:
                    history_context += f"\nAgent: CALL: {tool_name} | {query_key} | {query_value}\nSystem Result: ERROR: Tool not found."
            
            elif reply.startswith("FINISH:"):
                summary = reply.replace("FINISH:", "").strip()
                await self._broadcast("Agent finished investigation.", "completed")
                return {"summary": summary, "findings": all_findings}
                
            else:
                # Agent provided text but didn't strictly format it
                if "FINISH" in reply:
                    return {"summary": reply, "findings": all_findings}
                history_context += f"\nAgent: {reply}\nSystem: Please use CALL or FINISH."
                
        await self._broadcast("Agent reached max iterations.", "completed")
        
        # Generate final summary
        final_summary = await self.model.generate_content_async(history_context + "\n\nYou reached the iteration limit. Provide a final summary.")
        return {"summary": final_summary.text, "findings": all_findings}
