import uuid
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from app.models.entities import (
    SecurityEvent, Asset, Vulnerability, AssetVulnerability, ThreatIndicator,
    DetectionRule, AuditLog, IngestionBatch
)
from app.services.detection_engine import DetectionEngine
from app.services.correlation_engine import CorrelationEngine
from app.services.risk_scoring_engine import RiskScoringEngine
from app.services.incident_service import IncidentService

class SimulationService:
    @staticmethod
    def run_synthetic_attack_scenario(db: Session) -> dict:
        """Injects a multi-stage synthetic attack scenario and runs the end-to-end detection pipeline."""
        now = datetime.now(timezone.utc)
        batch_id = f"SIM-SCENARIO-{uuid.uuid4().hex[:6].upper()}"

        # 1. Ensure Target Asset exists
        target_asset = db.query(Asset).filter(Asset.asset_id == "DC-PROD-01").first()
        if not target_asset:
            target_asset = Asset(
                asset_id="DC-PROD-01",
                name="Primary Domain Controller (Active Directory)",
                ip_address="10.0.1.5",
                asset_type="Domain Controller",
                department="Core Infrastructure",
                criticality="Critical",
                criticality_weight=1.5,
                owner="SecOps Infrastructure Team",
                status="Active"
            )
            db.add(target_asset)
            db.flush()

        # 2. Ensure CVE-2024-21413 exists in Vulnerability database
        vuln = db.query(Vulnerability).filter(Vulnerability.cve_id == "CVE-2024-21413").first()
        if not vuln:
            vuln = Vulnerability(
                cve_id="CVE-2024-21413",
                title="Microsoft Outlook Remote Code Execution Vulnerability (Moniker Link)",
                description="Allows remote unauthenticated attackers to bypass Office Protected View and execute code via crafted links.",
                cvss_score=9.8,
                severity="Critical",
                is_cisa_kev=True,
                remediation="Apply Microsoft February 2024 Security Update KB5034129 immediately."
            )
            db.add(vuln)
            db.flush()

        # Link asset to vulnerability
        av_link = db.query(AssetVulnerability).filter(
            AssetVulnerability.asset_id == "DC-PROD-01",
            AssetVulnerability.cve_id == "CVE-2024-21413"
        ).first()
        if not av_link:
            db.add(AssetVulnerability(
                asset_id="DC-PROD-01",
                cve_id="CVE-2024-21413",
                status="Unpatched"
            ))

        # 3. Ensure Threat Indicator IOC exists
        ioc = db.query(ThreatIndicator).filter(ThreatIndicator.indicator_value == "185.220.101.5").first()
        if not ioc:
            db.add(ThreatIndicator(
                indicator_value="185.220.101.5",
                indicator_type="IP",
                threat_type="APT29 Command & Control / Cobalt Strike Beacon",
                confidence=95,
                source="CISA KEV & AlienVault Threat Feed",
                cve_references="CVE-2024-21413",
                is_active=True
            ))

        # 4. Generate the 6 Synthetic Event Stages
        attacker_ip = "185.220.101.5"
        targeted_user = "adams.smith"

        scenario_events = [
            # Stage 1: Reconnaissance Port Scanning
            SecurityEvent(
                event_id=f"EVT-SIM-{uuid.uuid4().hex[:6].upper()}-01",
                batch_id=batch_id,
                timestamp=now - timedelta(minutes=45),
                source_ip=attacker_ip,
                dest_ip="10.0.1.5",
                port=445,
                protocol="TCP",
                username="anonymous",
                event_type="Port Scan Reconnaissance",
                category="Network",
                severity="Medium",
                severity_score=2.0,
                action_taken="Logged",
                is_suspicious=True,
                asset_id="DC-PROD-01",
                raw_payload={"scenario": "Synthetic Multi-Stage Intrusion", "stage": "Reconnaissance"}
            ),
            # Stage 2A: Brute Force Failed Attempt 1
            SecurityEvent(
                event_id=f"EVT-SIM-{uuid.uuid4().hex[:6].upper()}-02",
                batch_id=batch_id,
                timestamp=now - timedelta(minutes=30),
                source_ip=attacker_ip,
                dest_ip="10.0.1.5",
                port=389,
                protocol="LDAP",
                username=targeted_user,
                event_type="Failed Login Attempt",
                category="Authentication",
                severity="High",
                severity_score=3.0,
                action_taken="Logged",
                is_suspicious=True,
                asset_id="DC-PROD-01",
                raw_payload={"scenario": "Synthetic Multi-Stage Intrusion", "stage": "Brute Force Attempt 1"}
            ),
            # Stage 2B: Brute Force Failed Attempt 2
            SecurityEvent(
                event_id=f"EVT-SIM-{uuid.uuid4().hex[:6].upper()}-03",
                batch_id=batch_id,
                timestamp=now - timedelta(minutes=28),
                source_ip=attacker_ip,
                dest_ip="10.0.1.5",
                port=389,
                protocol="LDAP",
                username=targeted_user,
                event_type="Failed Login Attempt",
                category="Authentication",
                severity="High",
                severity_score=3.0,
                action_taken="Logged",
                is_suspicious=True,
                asset_id="DC-PROD-01",
                raw_payload={"scenario": "Synthetic Multi-Stage Intrusion", "stage": "Brute Force Attempt 2"}
            ),
            # Stage 2C: Brute Force Failed Attempt 3
            SecurityEvent(
                event_id=f"EVT-SIM-{uuid.uuid4().hex[:6].upper()}-04",
                batch_id=batch_id,
                timestamp=now - timedelta(minutes=26),
                source_ip=attacker_ip,
                dest_ip="10.0.1.5",
                port=389,
                protocol="LDAP",
                username=targeted_user,
                event_type="Failed Login Attempt",
                category="Authentication",
                severity="High",
                severity_score=3.0,
                action_taken="Logged",
                is_suspicious=True,
                asset_id="DC-PROD-01",
                raw_payload={"scenario": "Synthetic Multi-Stage Intrusion", "stage": "Brute Force Attempt 3"}
            ),
            # Stage 3: Successful Authentication after failures
            SecurityEvent(
                event_id=f"EVT-SIM-{uuid.uuid4().hex[:6].upper()}-05",
                batch_id=batch_id,
                timestamp=now - timedelta(minutes=22),
                source_ip=attacker_ip,
                dest_ip="10.0.1.5",
                port=389,
                protocol="LDAP",
                username=targeted_user,
                event_type="Successful Authentication Following Failures",
                category="Authentication",
                severity="Critical",
                severity_score=4.0,
                action_taken="Allowed",
                is_suspicious=True,
                asset_id="DC-PROD-01",
                raw_payload={"scenario": "Synthetic Multi-Stage Intrusion", "stage": "Compromise"}
            ),
            # Stage 4: Exploit Execution (CVE-2024-21413)
            SecurityEvent(
                event_id=f"EVT-SIM-{uuid.uuid4().hex[:6].upper()}-06",
                batch_id=batch_id,
                timestamp=now - timedelta(minutes=15),
                source_ip=attacker_ip,
                dest_ip="10.0.1.5",
                port=8080,
                protocol="HTTP",
                username=targeted_user,
                event_type="Exploit Execution: CVE-2024-21413 Moniker Link",
                category="System",
                severity="Critical",
                severity_score=4.0,
                action_taken="Logged",
                is_suspicious=True,
                asset_id="DC-PROD-01",
                raw_payload={"scenario": "Synthetic Multi-Stage Intrusion", "stage": "Privilege Escalation"}
            ),
            # Stage 5: C2 Beaconing to Malicious Threat Intel IP
            SecurityEvent(
                event_id=f"EVT-SIM-{uuid.uuid4().hex[:6].upper()}-07",
                batch_id=batch_id,
                timestamp=now - timedelta(minutes=8),
                source_ip="10.0.1.5",
                dest_ip=attacker_ip,
                port=4444,
                protocol="TCP",
                username="NT AUTHORITY\\SYSTEM",
                event_type="Command & Control Beaconing",
                category="Network",
                severity="Critical",
                severity_score=4.0,
                action_taken="Logged",
                is_suspicious=True,
                asset_id="DC-PROD-01",
                raw_payload={"scenario": "Synthetic Multi-Stage Intrusion", "stage": "C2 Communication"}
            )
        ]

        db.bulk_save_objects(scenario_events)
        db.flush()

        # Create Ingestion Batch Record
        batch_obj = IngestionBatch(
            batch_id=batch_id,
            filename="synthetic_apt_multi_stage_simulation.json",
            file_format="JSON",
            total_records=len(scenario_events),
            accepted_records=len(scenario_events),
            rejected_records=0,
            duplicate_records=0,
            completeness_score=100.0,
            validation_status="Synthetic Scenario Completed",
            error_summary="All 7 multi-stage attack lifecycle events injected successfully."
        )
        db.add(batch_obj)
        db.commit()

        # 5. Trigger Detection Engine
        DetectionEngine.run_all_detections(db)

        # 6. Trigger Correlation Engine
        CorrelationEngine.run_correlations(db)

        # 7. Recalculate Risk for the target asset
        risk_result = RiskScoringEngine.calculate_asset_risk(db, "DC-PROD-01")

        # 8. Automatically spawn Incident
        created_incident = IncidentService.create_incident(
            db=db,
            title="CRITICAL: Multi-Stage Domain Controller Breach Scenario [SYNTHETIC]",
            description="Synthetic simulation: External IP 185.220.101.5 executed credential brute-force, gained access as adams.smith, exploited CVE-2024-21413, and initiated C2 beaconing on DC-PROD-01.",
            severity="Critical",
            priority="P1",
            event_ids=[e.event_id for e in scenario_events],
            mitre_tactics=["Initial Access", "Credential Access", "Privilege Escalation", "Command and Control"],
            assigned_to="Senior Incident Commander"
        )

        # Record Audit Log
        db.add(AuditLog(
            action="SIMULATION_EXECUTED",
            entity_type="Simulation",
            entity_id=batch_id,
            user_email="soc_simulator@sentineliq.internal",
            details={"events_count": len(scenario_events), "incident_id": created_incident["incident_id"]}
        ))
        db.commit()

        return {
            "status": "Scenario Executed Successfully",
            "batch_id": batch_id,
            "events_injected": len(scenario_events),
            "affected_asset": "DC-PROD-01",
            "created_incident_id": created_incident["incident_id"],
            "calculated_risk": risk_result
        }
