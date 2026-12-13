import time
import re
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.models.entities import AuditLog

FORBIDDEN_KEYWORDS = [
    r"\bdrop\b", r"\bdelete\b", r"\binsert\b", r"\bupdate\b",
    r"\balter\b", r"\btruncate\b", r"\bcreate\b", r"\battach\b",
    r"\bgrant\b", r"\brevoke\b", r"\bexec\b", r"\bexecute\b"
]

SAMPLE_QUERIES = [
    {
        "id": "q1",
        "name": "Failed vs Successful Logins per User",
        "description": "Aggregates authentication status by account to reveal brute force pressure.",
        "sql": """SELECT username, 
       SUM(CASE WHEN LOWER(event_type) LIKE '%failed%' THEN 1 ELSE 0 END) AS failed_logins,
       SUM(CASE WHEN LOWER(event_type) LIKE '%success%' THEN 1 ELSE 0 END) AS successful_logins,
       COUNT(*) AS total_events
FROM security_events 
WHERE username IS NOT NULL 
GROUP BY username 
ORDER BY failed_logins DESC 
LIMIT 10;"""
    },
    {
        "id": "q2",
        "name": "Top Assets by Suspicious Event Frequency",
        "description": "Identifies host machines experiencing the highest volume of anomalies.",
        "sql": """SELECT a.asset_id, a.name, a.criticality, 
       COUNT(e.id) AS total_events,
       SUM(CASE WHEN e.is_suspicious = 1 THEN 1 ELSE 0 END) AS suspicious_count
FROM assets a
LEFT JOIN security_events e ON a.asset_id = e.asset_id
GROUP BY a.asset_id, a.name, a.criticality
ORDER BY suspicious_count DESC;"""
    },
    {
        "id": "q3",
        "name": "Active Assets with CISA KEV Vulnerabilities",
        "description": "Joins asset inventory with national vulnerability database for exploit exposure.",
        "sql": """SELECT av.asset_id, a.name, v.cve_id, v.title, v.cvss_score, v.is_cisa_kev
FROM asset_vulnerabilities av
JOIN assets a ON av.asset_id = a.asset_id
JOIN vulnerabilities v ON av.cve_id = v.cve_id
WHERE v.is_cisa_kev = 1
ORDER BY v.cvss_score DESC;"""
    },
    {
        "id": "q4",
        "name": "Hourly Event Concentration & Severity Analysis",
        "description": "Analyzes hourly volume to uncover off-hours operational spikes.",
        "sql": """SELECT strftime('%H', timestamp) AS hour_of_day, 
       COUNT(*) AS event_count,
       SUM(CASE WHEN severity IN ('High', 'Critical') THEN 1 ELSE 0 END) AS high_severity_count
FROM security_events
WHERE timestamp IS NOT NULL
GROUP BY hour_of_day
ORDER BY hour_of_day ASC;"""
    },
    {
        "id": "q5",
        "name": "Detection Rules Trigger Summary",
        "description": "Reviews the volume and severity of detections generated across all rules.",
        "sql": """SELECT rule_name, severity, feedback_status, COUNT(*) AS trigger_count
FROM detections
GROUP BY rule_name, severity, feedback_status
ORDER BY trigger_count DESC;"""
    },
    {
        "id": "q6",
        "name": "CTE: High-Risk Asset Exposure & Event Pressure",
        "description": "Uses a Common Table Expression (WITH) and JOINs to combine event pressure with unpatched CVEs.",
        "sql": """WITH asset_events AS (
    SELECT asset_id,
           COUNT(*) AS total_events,
           SUM(CASE WHEN is_suspicious = 1 THEN 1 ELSE 0 END) AS suspicious_events
    FROM security_events
    WHERE asset_id IS NOT NULL
    GROUP BY asset_id
)
SELECT a.asset_id, a.name, a.criticality,
       COALESCE(ae.total_events, 0) AS total_events,
       COALESCE(ae.suspicious_events, 0) AS suspicious_events,
       (SELECT COUNT(*) FROM asset_vulnerabilities av WHERE av.asset_id = a.asset_id AND av.status = 'Unpatched') AS unpatched_cves
FROM assets a
LEFT JOIN asset_events ae ON a.asset_id = ae.asset_id
ORDER BY suspicious_events DESC, unpatched_cves DESC;"""
    },
    {
        "id": "q7",
        "name": "Incident Resolution & Priority Summary",
        "description": "Analyzes incident status distribution and average risk score using CASE WHEN.",
        "sql": """SELECT priority,
       COUNT(*) AS total_incidents,
       SUM(CASE WHEN status IN ('Closed', 'Mitigated') THEN 1 ELSE 0 END) AS resolved_count,
       ROUND(AVG(risk_score), 2) AS avg_risk_score
FROM incidents
GROUP BY priority
ORDER BY priority ASC;"""
    }
]

class SqlAnalyticsService:
    @staticmethod
    def get_sample_queries() -> list[dict]:
        return SAMPLE_QUERIES

    @staticmethod
    def execute_query(db: Session, query_str: str, user_email: str = "analyst@sentineliq.internal") -> dict:
        """Safely executes a read-only SQL query, enforcing strict query limits and keyword rejection."""
        cleaned_query = query_str.strip()
        lower_query = cleaned_query.lower()

        # Enforce read-only constraint
        for pattern in FORBIDDEN_KEYWORDS:
            if re.search(pattern, lower_query):
                raise ValueError(f"Forbidden SQL keyword detected: Queries must be strictly READ-ONLY (SELECT statements only).")

        if not lower_query.startswith("select") and not lower_query.startswith("with"):
            raise ValueError("Query must start with SELECT or WITH clause.")

        start_time = time.perf_counter()
        
        try:
            result = db.execute(text(cleaned_query))
            keys = list(result.keys()) if result.returns_rows else []
            rows = [dict(zip(keys, row)) for row in result.fetchmany(500)]
            elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 2)
            
            # Log audit record
            audit = AuditLog(
                action="SQL_QUERY_EXECUTED",
                entity_type="SqlQuery",
                user_email=user_email,
                details={"query": cleaned_query[:200], "row_count": len(rows), "elapsed_ms": elapsed_ms}
            )
            db.add(audit)
            db.commit()

            return {
                "columns": keys,
                "rows": rows,
                "row_count": len(rows),
                "execution_time_ms": elapsed_ms,
                "query_explanation": f"Executed safely in {elapsed_ms}ms, returning {len(rows)} records."
            }
        except Exception as e:
            db.rollback()
            raise ValueError(f"SQL execution error: {str(e)}")
