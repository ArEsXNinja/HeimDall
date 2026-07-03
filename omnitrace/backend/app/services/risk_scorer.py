from typing import Any

def calculate_risk_score(results: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Deterministic weighted scoring model.
    Analyzes raw OSINT results and calculates a risk score from 0 to 100.
    """
    score = 0
    factors = []

    for item in results:
        plugin = item.get("plugin", "")
        data = item.get("data", {})

        if plugin == "haveibeenpwned" and data.get("breaches"):
            penalty = len(data["breaches"]) * 10
            score += penalty
            factors.append(f"Found in {len(data['breaches'])} data breaches (+{penalty})")

        if plugin == "virustotal":
            positives = data.get("positives", 0)
            if positives > 0:
                penalty = positives * 20
                score += penalty
                factors.append(f"Flagged by {positives} security vendors on VirusTotal (+{penalty})")

        if plugin == "shodan" and data.get("ports"):
            ports = data["ports"]
            dangerous_ports = [21, 22, 23, 3389, 445]
            found_dangerous = [p for p in ports if p in dangerous_ports]
            if found_dangerous:
                penalty = len(found_dangerous) * 15
                score += penalty
                factors.append(f"Exposed dangerous ports: {found_dangerous} (+{penalty})")

    # Cap score at 100
    final_score = min(score, 100)

    # Determine risk level
    if final_score < 25:
        level = "LOW"
    elif final_score < 50:
        level = "MEDIUM"
    elif final_score < 75:
        level = "HIGH"
    else:
        level = "CRITICAL"

    return {
        "score": final_score,
        "level": level,
        "factors": factors
    }
