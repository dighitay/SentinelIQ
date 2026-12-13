from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from app.models.entities import (
    Asset, Vulnerability, AssetVulnerability, ThreatIndicator,
    DetectionRule, SecurityEvent, Incident, IncidentEvent, IngestionBatch,
    DataSource, AuditLog, Recommendation
)

def seed_database(db: Session):
    """Populates authentic security baseline records and sample enterprise logs."""
    # Check if already seeded
    if db.query(Asset).count() > 0:
        return

    now = datetime.now(timezone.utc)

    # 1. Assets
    assets_data = [
        Asset(
            asset_id="DC-PROD-01",
            name="Primary Domain Controller",
            ip_address="10.0.1.5",
            asset_type="Domain Controller",
            department="Identity & Access Infrastructure",
            criticality="Critical",
            criticality_weight=1.5,
            owner="Active Directory Core Team",
            status="Active"
        ),
        Asset(
            asset_id="SRV-PAYMENT-01",
            name="PCI-DSS Payment Gateway API",
            ip_address="10.0.2.14",
            asset_type="Server",
            department="Financial Engineering",
            criticality="Critical",
            criticality_weight=1.5,
            owner="Payment Services",
            status="Active"
        ),
        Asset(
            asset_id="SRV-DB-CLUSTER",
            name="Customer Postgres Cluster Primary",
            ip_address="10.0.3.20",
            asset_type="Database",
            department="Data Platforms",
            criticality="High",
            criticality_weight=1.25,
            owner="DBA Team",
            status="Active"
        ),
        Asset(
            asset_id="FW-EDGE-01",
            name="Edge Perimeter Firewall",
            ip_address="198.51.100.1",
            asset_type="Firewall",
            department="Network Operations",
            criticality="High",
            criticality_weight=1.25,
            owner="NetSec Team",
            status="Active"
        ),
        Asset(
            asset_id="WS-EXEC-09",
            name="CFO Executive Laptop",
            ip_address="10.0.10.45",
            asset_type="Workstation",
            department="Finance",
            criticality="Medium",
            criticality_weight=1.0,
            owner="Executive Staff",
            status="Active"
        ),
        Asset(
            asset_id="WS-DEV-12",
            name="Lead Software Engineer Workstation",
            ip_address="10.0.10.88",
            asset_type="Workstation",
            department="Product Engineering",
            criticality="Low",
            criticality_weight=0.75,
            owner="DevOps",
            status="Active"
        )
    ]
    db.bulk_save_objects(assets_data)
    db.flush()

    # 2. Vulnerabilities (NVD / CISA KEV)
    vulns_data = [
        Vulnerability(
            cve_id="CVE-2024-21413",
            title="Microsoft Outlook Remote Code Execution Vulnerability (Moniker Link)",
            description="Allows remote unauthenticated attackers to bypass Office Protected View and execute code via crafted file:// links.",
            cvss_score=9.8,
            severity="Critical",
            is_cisa_kev=True,
            remediation="Apply Microsoft Security Update KB5034129 immediately."
        ),
        Vulnerability(
            cve_id="CVE-2023-4966",
            title="Citrix NetScaler ADC / Gateway Information Disclosure (Citrix Bleed)",
            description="Allows unauthenticated remote attacker to extract sensitive memory buffers containing session tokens.",
            cvss_score=9.4,
            severity="Critical",
            is_cisa_kev=True,
            remediation="Upgrade NetScaler firmware to fixed versions and invalidate all active sessions."
        ),
        Vulnerability(
            cve_id="CVE-2021-44228",
            title="Apache Log4j2 JNDI Remote Code Execution (Log4Shell)",
            description="JNDI features used in configuration, log messages, and parameters do not protect against attacker controlled LDAP.",
            cvss_score=10.0,
            severity="Critical",
            is_cisa_kev=True,
            remediation="Upgrade to Log4j 2.17.1 or remove JndiLookup class from classpath."
        ),
        Vulnerability(
            cve_id="CVE-2023-38606",
            title="Apple WebKit / Kernel State Operation Vulnerability",
            description="An app may be able to modify sensitive kernel state without proper authorization.",
            cvss_score=7.8,
            severity="High",
            is_cisa_kev=True,
            remediation="Update to macOS Sonoma 14.1 / iOS 17.1."
        ),
        Vulnerability(
            cve_id="CVE-2024-30078",
            title="Windows Wi-Fi Driver Remote Code Execution Vulnerability",
            description="Allows an unauthenticated attacker to send malicious packets to an adjacent Wi-Fi adapter.",
            cvss_score=8.8,
            severity="High",
            is_cisa_kev=False,
            remediation="Deploy June 2024 Windows cumulative update."
        )
    ]
    db.bulk_save_objects(vulns_data)
    db.flush()

    # Asset - Vulnerability Links
    av_links = [
        AssetVulnerability(asset_id="DC-PROD-01", cve_id="CVE-2024-21413", status="Unpatched"),
        AssetVulnerability(asset_id="FW-EDGE-01", cve_id="CVE-2023-4966", status="Mitigated"),
        AssetVulnerability(asset_id="SRV-PAYMENT-01", cve_id="CVE-2021-44228", status="Patched"),
        AssetVulnerability(asset_id="WS-EXEC-09", cve_id="CVE-2024-30078", status="Unpatched")
    ]
    db.bulk_save_objects(av_links)

    # 3. Threat Indicators (IOCs)
    indicators = [
        ThreatIndicator(
            indicator_value="185.220.101.5",
            indicator_type="IP",
            threat_type="APT29 Command & Control / Cobalt Strike",
            confidence=95,
            source="CISA Advisory & Mandiant Threat Intelligence",
            cve_references="CVE-2024-21413",
            is_active=True
        ),
        ThreatIndicator(
            indicator_value="45.154.255.89",
            indicator_type="IP",
            threat_type="Mirai Botnet Credential Stuffing Proxy",
            confidence=90,
            source="Spamhaus DROP / AlienVault OTX",
            is_active=True
        ),
        ThreatIndicator(
            indicator_value="update-microsoft-security-auth.com",
            indicator_type="Domain",
            threat_type="Phishing Credential Harvester",
            confidence=88,
            source="Google Safe Browsing & URLhaus",
            is_active=True
        ),
        ThreatIndicator(
            indicator_value="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            indicator_type="Hash",
            threat_type="Mimikatz Memory Dump Utility",
            confidence=99,
            source="VirusTotal & MITRE ATT&CK",
            is_active=True
        )
    ]
    db.bulk_save_objects(indicators)

    # 4. Detection Rules
    rules = [
        DetectionRule(
            rule_code="RULE_BRUTE_FORCE_01",
            name="Repeated Failed Authentication Anomaly",
            description="Triggers when a single user encounters 3 or more failed login attempts within 15 minutes.",
            event_type="Failed Login",
            threshold=3,
            time_window_mins=15,
            severity="High",
            mitre_technique="T1110 - Brute Force",
            mitre_tactic="Credential Access",
            recommended_action="Verify user identity, enforce MFA reset, and inspect source IP reputation.",
            is_active=True
        ),
        DetectionRule(
            rule_code="RULE_LOGIN_AFTER_FAIL_02",
            name="Successful Authentication Following Failed Clustered Attempts",
            description="Triggers when a successful logon follows two or more consecutive failed attempts.",
            event_type="Successful Login",
            threshold=1,
            time_window_mins=30,
            severity="Critical",
            mitre_technique="T1078 - Valid Accounts",
            mitre_tactic="Persistence",
            recommended_action="Confirm user legitimately logged on from location and examine subsequent command execution.",
            is_active=True
        ),
        DetectionRule(
            rule_code="RULE_IOC_MATCH_03",
            name="Network Communication with Known Threat Intelligence IOC",
            description="Triggers when ingress or egress traffic matches an active IP or domain in the threat indicator database.",
            event_type="Network Flow",
            threshold=1,
            time_window_mins=5,
            severity="Critical",
            mitre_technique="T1071 - Application Layer Protocol",
            mitre_tactic="Command and Control",
            recommended_action="Instantly quarantine host at firewall edge and initiate forensic memory acquisition.",
            is_active=True
        ),
        DetectionRule(
            rule_code="RULE_HIGH_RISK_ASSET_04",
            name="Multiple Suspicious Events on High-Value Enterprise Asset",
            description="Triggers when a critical asset encounters 3 or more suspicious activities.",
            event_type="Suspicious Activity",
            threshold=3,
            time_window_mins=60,
            severity="Critical",
            mitre_technique="T1068 - Exploitation for Privilege Escalation",
            mitre_tactic="Privilege Escalation",
            recommended_action="Isolate server from subnet and verify Active Directory replication integrity.",
            is_active=True
        )
    ]
    db.bulk_save_objects(rules)
    db.flush()

    # 5. Baseline Ingestion Batch & Historical Events
    batch_id = "BATCH-SEED-INITIAL"
    batch = IngestionBatch(
        batch_id=batch_id,
        filename="sentineliq_enterprise_baseline_logs.csv",
        file_format="CSV",
        total_records=18,
        accepted_records=18,
        rejected_records=0,
        duplicate_records=0,
        completeness_score=100.0,
        validation_status="Completed",
        error_summary="Baseline enterprise event collection loaded successfully."
    )
    db.add(batch)
    db.flush()

    # Initial events
    sample_events = [
        SecurityEvent(
            event_id=f"EVT-SEED-{i:03d}",
            batch_id=batch_id,
            timestamp=now - timedelta(hours=i*2 + 1),
            source_ip="192.168.1.50" if i % 2 == 0 else "45.154.255.89",
            dest_ip="10.0.1.5" if i % 3 == 0 else "10.0.2.14",
            port=443 if i % 2 == 0 else 389,
            protocol="TCP",
            username=f"analyst.user{i%4+1}" if i % 3 != 0 else "adams.smith",
            event_type="Failed Login" if i % 3 == 0 else "Successful Login" if i % 2 == 0 else "Network Port Query",
            category="Authentication" if i % 3 == 0 or i % 2 == 0 else "Network",
            severity="High" if i % 3 == 0 else "Low",
            severity_score=3.0 if i % 3 == 0 else 1.0,
            action_taken="Blocked" if i % 4 == 0 else "Logged",
            is_suspicious=bool(i % 3 == 0 or "45.154" in ("192.168.1.50" if i % 2 == 0 else "45.154.255.89")),
            asset_id="DC-PROD-01" if i % 3 == 0 else "SRV-PAYMENT-01",
            raw_payload={"source": "seed_telemetry", "index": i}
        )
        for i in range(1, 19)
    ]
    db.bulk_save_objects(sample_events)
    db.flush()

    # Initial Incident
    initial_incident = Incident(
        incident_id="INC-2026-001",
        title="Elevated Authentication Anomalies on Active Directory Subnet",
        description="Cluster of anomalous logins and untrusted source IP telemetry detected across Domain Controller infrastructure.",
        severity="High",
        priority="P2",
        status="Investigating",
        risk_score=78.5,
        mitre_tactics=["Credential Access", "Discovery"],
        assigned_to="Senior SOC Analyst"
    )
    db.add(initial_incident)
    db.flush()

    db.add(IncidentEvent(
        incident_id="INC-2026-001",
        event_id="EVT-SEED-003",
        relevance_notes="Initial failed authentication probe."
    ))

    # Audit Log
    db.add(AuditLog(
        action="DATABASE_SEED",
        entity_type="System",
        entity_id="INIT",
        user_email="system@sentineliq.internal",
        details={"assets": 6, "vulnerabilities": 5, "indicators": 4, "rules": 4, "events": 18}
    ))

    db.commit()
