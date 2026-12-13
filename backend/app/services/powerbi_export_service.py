import pandas as pd
from sqlalchemy.orm import Session
from app.models.entities import SecurityEvent, Asset, Vulnerability, AssetVulnerability, Incident

DAX_MEASURES_DOCUMENTATION = [
    {
        "measure_name": "Total Security Events",
        "dax_formula": "Total Security Events = COUNTROWS('fact_security_events')",
        "description": "Total volume of all validated telemetry and security events recorded."
    },
    {
        "measure_name": "Failed Auth Ratio %",
        "dax_formula": "Failed Auth Ratio % = DIVIDE(CALCULATE(COUNTROWS('fact_security_events'), SEARCH(\"Failed\", 'fact_security_events'[event_type], 1, 0) > 0), [Total Security Events], 0) * 100",
        "description": "Percentage of security events classified as authentication failures."
    },
    {
        "measure_name": "Suspicious Event Rate %",
        "dax_formula": "Suspicious Event Rate % = DIVIDE(CALCULATE(COUNTROWS('fact_security_events'), 'fact_security_events'[is_suspicious] = 1), [Total Security Events], 0) * 100",
        "description": "Share of total telemetry flagged as suspicious for investigation."
    },
    {
        "measure_name": "High & Critical Alert Count",
        "dax_formula": "High & Critical Alert Count = CALCULATE(COUNTROWS('fact_security_events'), 'fact_security_events'[severity] IN {\"High\", \"Critical\"})",
        "description": "Count of events with severity High or Critical requiring immediate operator attention."
    },
    {
        "measure_name": "Critical Asset Vulnerability Ratio",
        "dax_formula": "Critical Asset Vulnerability Ratio = CALCULATE(COUNTROWS('dim_vulnerabilities'), 'dim_vulnerabilities'[is_cisa_kev] = TRUE)",
        "description": "Count of known exploited vulnerabilities identified on enterprise infrastructure."
    },
    {
        "measure_name": "Unpatched Asset-CVE Exposure",
        "dax_formula": "Unpatched Asset-CVE Exposure = CALCULATE(COUNTROWS('bridge_asset_vulnerabilities'), 'bridge_asset_vulnerabilities'[status] = \"Unpatched\")",
        "description": "Number of open, unpatched asset-to-vulnerability exposures across managed infrastructure."
    },
    {
        "measure_name": "Average Fleet Risk Score",
        "dax_formula": "Average Fleet Risk Score = AVERAGE('fact_incidents'[risk_score])",
        "description": "Mean explainable risk score across all active and triaged incidents."
    },
    {
        "measure_name": "Open Investigations Count",
        "dax_formula": "Open Investigations Count = CALCULATE(COUNTROWS('fact_incidents'), NOT('fact_incidents'[status] IN {\"Closed\", \"Mitigated\"}))",
        "description": "Active open or investigating security cases requiring analyst review."
    },
    {
        "measure_name": "Mean Time to Resolve (Hours)",
        "dax_formula": "Mean Time to Resolve (Hours) = AVERAGEX(FILTER('fact_incidents', NOT(ISBLANK('fact_incidents'[closed_at]))), DATEDIFF('fact_incidents'[created_at], 'fact_incidents'[closed_at], MINUTE) / 60)",
        "description": "Average hours from incident creation to closure (only populated for closed incidents)."
    }
]

POWER_QUERY_M_SCRIPT = """// SentinelIQ Power Query Ingestion M-Script
let
    Source = Csv.Document(File.Contents("C:\\SentinelIQ\\powerbi\\exports\\fact_security_events.csv"),[Delimiter=",", Columns=14, Encoding=65001, QuoteStyle=QuoteStyle.None]),
    #"Promoted Headers" = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    #"Changed Type" = Table.TransformColumnTypes(#"Promoted Headers",{
        {"timestamp", type datetimezone},
        {"severity_score", type number},
        {"port", Int64.Type},
        {"is_suspicious", Int64.Type}
    })
in
    #"Changed Type"
"""


class PowerBiExportService:
    @staticmethod
    def get_dax_and_schema_docs() -> dict:
        return {
            "dax_measures": DAX_MEASURES_DOCUMENTATION,
            "power_query_script": POWER_QUERY_M_SCRIPT,
            "connection_guide": (
                "1. Open Microsoft Power BI Desktop.\n"
                "2. Click 'Get Data' -> 'Text/CSV' or 'PostgreSQL database' / 'ODBC (SQLite)'.\n"
                "3. Import the 5 prepared relational CSV files from the SentinelIQ Power BI export directory.\n"
                "4. Establish 1-to-Many relationships between dim_assets[asset_id] and fact_security_events[asset_id].\n"
                "5. Paste the provided DAX measures into your report modeling pane."
            )
        }

    @staticmethod
    def export_events_csv(db: Session) -> str:
        events = db.query(SecurityEvent).all()
        data = [{
            "event_id": e.event_id,
            "timestamp": e.timestamp.isoformat() if e.timestamp else "",
            "source_ip": e.source_ip or "",
            "dest_ip": e.dest_ip or "",
            "port": e.port or 0,
            "protocol": e.protocol or "TCP",
            "username": e.username or "Unassigned",
            "event_type": e.event_type,
            "category": e.category,
            "severity": e.severity,
            "severity_score": e.severity_score or 1.0,
            "action_taken": e.action_taken,
            "is_suspicious": 1 if e.is_suspicious else 0,
            "asset_id": e.asset_id or "Unassigned"
        } for e in events]
        df = pd.DataFrame(data)
        return df.to_csv(index=False)

    @staticmethod
    def export_assets_csv(db: Session) -> str:
        assets = db.query(Asset).all()
        data = [{
            "asset_id": a.asset_id,
            "name": a.name,
            "ip_address": a.ip_address,
            "asset_type": a.asset_type,
            "department": a.department,
            "criticality": a.criticality,
            "criticality_weight": a.criticality_weight,
            "status": a.status
        } for a in assets]
        df = pd.DataFrame(data)
        return df.to_csv(index=False)

    @staticmethod
    def export_vulnerabilities_csv(db: Session) -> str:
        vulns = db.query(Vulnerability).all()
        data = [{
            "cve_id": v.cve_id,
            "title": v.title,
            "cvss_score": v.cvss_score,
            "severity": v.severity,
            "is_cisa_kev": 1 if v.is_cisa_kev else 0,
            "remediation": v.remediation
        } for v in vulns]
        df = pd.DataFrame(data)
        return df.to_csv(index=False)

    @staticmethod
    def export_incidents_csv(db: Session) -> str:
        incidents = db.query(Incident).all()
        data = [{
            "incident_id": i.incident_id,
            "title": i.title,
            "severity": i.severity,
            "priority": i.priority,
            "status": i.status,
            "risk_score": i.risk_score,
            "assigned_to": i.assigned_to,
            "created_at": i.created_at.isoformat() if i.created_at else "",
            "closed_at": i.closed_at.isoformat() if i.closed_at else ""
        } for i in incidents]
        df = pd.DataFrame(data)
        return df.to_csv(index=False)

    @staticmethod
    def export_asset_vulnerabilities_csv(db: Session) -> str:
        links = db.query(AssetVulnerability).all()
        data = [{
            "asset_id": l.asset_id,
            "cve_id": l.cve_id,
            "status": l.status,
            "detected_at": l.detected_at.isoformat() if l.detected_at else ""
        } for l in links]
        df = pd.DataFrame(data)
        return df.to_csv(index=False)

    @staticmethod
    def get_star_schema_dictionary() -> dict:
        """Documents the Star Schema tables, grain, relationships, and column data dictionary."""
        return {
            "tables": [
                {
                    "table_name": "fact_security_events",
                    "role": "Fact Table",
                    "grain": "One row per validated security event",
                    "primary_key": "event_id",
                    "foreign_keys": ["asset_id -> dim_assets.asset_id"],
                    "columns": [
                        {"name": "event_id", "type": "Text (PK)", "nullable": False, "description": "Unique event identifier"},
                        {"name": "timestamp", "type": "DateTime (UTC)", "nullable": False, "description": "Normalized event occurrence time"},
                        {"name": "source_ip / dest_ip", "type": "Text", "nullable": True, "description": "Originating and target network IP addresses"},
                        {"name": "port / protocol", "type": "Integer / Text", "nullable": True, "description": "Network service port and transport protocol"},
                        {"name": "username", "type": "Text", "nullable": True, "description": "Associated user account (or Unassigned)"},
                        {"name": "event_type / category", "type": "Text", "nullable": False, "description": "Action classification (Authentication, Network, System)"},
                        {"name": "severity / severity_score", "type": "Text / Decimal", "nullable": False, "description": "Low (1.0) to Critical (4.0) numeric mapping"},
                        {"name": "is_suspicious", "type": "Integer (0/1)", "nullable": False, "description": "Binary flag indicating suspicious activity"},
                        {"name": "asset_id", "type": "Text (FK)", "nullable": True, "description": "Foreign key linking to dim_assets"}
                    ]
                },
                {
                    "table_name": "dim_assets",
                    "role": "Dimension Table",
                    "grain": "One row per managed enterprise host/device",
                    "primary_key": "asset_id",
                    "foreign_keys": [],
                    "columns": [
                        {"name": "asset_id", "type": "Text (PK)", "nullable": False, "description": "Unique host identifier (e.g., DC-PROD-01)"},
                        {"name": "name", "type": "Text", "nullable": False, "description": "Human-readable system name"},
                        {"name": "ip_address", "type": "Text", "nullable": True, "description": "Primary host IP address"},
                        {"name": "asset_type", "type": "Text", "nullable": True, "description": "Domain Controller, Server, Workstation, Firewall, Database"},
                        {"name": "department", "type": "Text", "nullable": True, "description": "Owning business unit"},
                        {"name": "criticality / criticality_weight", "type": "Text / Decimal", "nullable": False, "description": "Business criticality tier and multiplier (0.75 to 1.5)"}
                    ]
                },
                {
                    "table_name": "dim_vulnerabilities",
                    "role": "Dimension Table",
                    "grain": "One row per CVE record",
                    "primary_key": "cve_id",
                    "foreign_keys": [],
                    "columns": [
                        {"name": "cve_id", "type": "Text (PK)", "nullable": False, "description": "Official NVD CVE identifier"},
                        {"name": "title", "type": "Text", "nullable": False, "description": "Vulnerability summary title"},
                        {"name": "cvss_score", "type": "Decimal", "nullable": False, "description": "Base CVSS v3.1 severity score (0.0 - 10.0)"},
                        {"name": "severity", "type": "Text", "nullable": False, "description": "Critical, High, Medium, or Low"},
                        {"name": "is_cisa_kev", "type": "Integer (0/1)", "nullable": False, "description": "1 if present in CISA Known Exploited Vulnerabilities catalog"}
                    ]
                },
                {
                    "table_name": "bridge_asset_vulnerabilities",
                    "role": "Bridge Table",
                    "grain": "One row per asset-to-CVE exposure",
                    "primary_key": "(asset_id, cve_id)",
                    "foreign_keys": ["asset_id -> dim_assets.asset_id", "cve_id -> dim_vulnerabilities.cve_id"],
                    "columns": [
                        {"name": "asset_id", "type": "Text (FK)", "nullable": False, "description": "Target asset identifier"},
                        {"name": "cve_id", "type": "Text (FK)", "nullable": False, "description": "Associated CVE identifier"},
                        {"name": "status", "type": "Text", "nullable": False, "description": "Unpatched, Mitigated, or Patched"},
                        {"name": "detected_at", "type": "DateTime (UTC)", "nullable": True, "description": "Discovery timestamp"}
                    ]
                },
                {
                    "table_name": "fact_incidents",
                    "role": "Fact Table",
                    "grain": "One row per triaged security incident case",
                    "primary_key": "incident_id",
                    "foreign_keys": [],
                    "columns": [
                        {"name": "incident_id", "type": "Text (PK)", "nullable": False, "description": "Unique incident dossier ID"},
                        {"name": "severity / priority", "type": "Text", "nullable": False, "description": "Severity level and triage priority (P1-P4)"},
                        {"name": "status", "type": "Text", "nullable": False, "description": "Open, Investigating, Mitigated, or Closed"},
                        {"name": "risk_score", "type": "Decimal", "nullable": False, "description": "Calculated incident risk score (0-100)"},
                        {"name": "created_at", "type": "DateTime (UTC)", "nullable": False, "description": "Case creation timestamp"},
                        {"name": "closed_at", "type": "DateTime (UTC)", "nullable": True, "description": "Case closure timestamp (null if still open)"}
                    ]
                }
            ],
            "relationships": [
                {"from": "dim_assets[asset_id]", "to": "fact_security_events[asset_id]", "cardinality": "1 : Many", "cross_filter": "Single"},
                {"from": "dim_assets[asset_id]", "to": "bridge_asset_vulnerabilities[asset_id]", "cardinality": "1 : Many", "cross_filter": "Single"},
                {"from": "dim_vulnerabilities[cve_id]", "to": "bridge_asset_vulnerabilities[cve_id]", "cardinality": "1 : Many", "cross_filter": "Single"}
            ]
        }
