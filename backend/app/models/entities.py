from datetime import datetime, timezone
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, Text, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from app.database import Base

def utcnow():
    return datetime.now(timezone.utc)

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="Cybersecurity Analyst") # Cybersecurity Analyst, Data Analyst, Admin, Viewer
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)

class Asset(Base):
    __tablename__ = "assets"
    id = Column(Integer, primary_key=True, index=True)
    asset_id = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(100), nullable=False)
    ip_address = Column(String(45), index=True)
    asset_type = Column(String(50)) # Server, Workstation, Domain Controller, Cloud VM, Firewall
    department = Column(String(100))
    criticality = Column(String(20), default="Medium") # Critical, High, Medium, Low
    criticality_weight = Column(Float, default=1.0) # 1.5 for Critical, 1.25 for High, 1.0 for Medium, 0.75 for Low
    owner = Column(String(100))
    status = Column(String(20), default="Active")
    created_at = Column(DateTime, default=utcnow)
    
    events = relationship("SecurityEvent", back_populates="asset")
    vulnerabilities = relationship("AssetVulnerability", back_populates="asset")

class DataSource(Base):
    __tablename__ = "data_sources"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    source_type = Column(String(50)) # Auth Log, Network Flow, EDR Alert, Vulnerability Scan, Threat Intel
    format = Column(String(20), default="CSV")
    status = Column(String(20), default="Operational") # Operational, Degraded, Stale, Offline
    total_records = Column(Integer, default=0)
    last_sync = Column(DateTime, default=utcnow)
    
    batches = relationship("IngestionBatch", back_populates="data_source")

class IngestionBatch(Base):
    __tablename__ = "ingestion_batches"
    id = Column(Integer, primary_key=True, index=True)
    batch_id = Column(String(50), unique=True, index=True, nullable=False)
    data_source_id = Column(Integer, ForeignKey("data_sources.id"), nullable=True)
    filename = Column(String(255), nullable=False)
    file_format = Column(String(20), default="CSV")
    total_records = Column(Integer, default=0)
    accepted_records = Column(Integer, default=0)
    rejected_records = Column(Integer, default=0)
    duplicate_records = Column(Integer, default=0)
    completeness_score = Column(Float, default=100.0)
    validation_status = Column(String(50), default="Completed")
    error_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow)
    
    data_source = relationship("DataSource", back_populates="batches")
    events = relationship("SecurityEvent", back_populates="batch")
    quarantined = relationship("QuarantinedRecord", back_populates="batch")

class QuarantinedRecord(Base):
    __tablename__ = "quarantined_records"
    id = Column(Integer, primary_key=True, index=True)
    batch_id = Column(String(50), ForeignKey("ingestion_batches.batch_id"), nullable=False)
    row_index = Column(Integer)
    raw_record = Column(Text)
    reason = Column(String(255))
    validation_errors = Column(JSON)
    quarantined_at = Column(DateTime, default=utcnow)
    
    batch = relationship("IngestionBatch", back_populates="quarantined")

class SecurityEvent(Base):
    __tablename__ = "security_events"
    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(String(50), unique=True, index=True, nullable=False)
    batch_id = Column(String(50), ForeignKey("ingestion_batches.batch_id"), nullable=True)
    timestamp = Column(DateTime, index=True, nullable=False)
    source_ip = Column(String(45), index=True)
    dest_ip = Column(String(45), index=True)
    port = Column(Integer, nullable=True)
    protocol = Column(String(20), default="TCP")
    username = Column(String(100), index=True, nullable=True)
    event_type = Column(String(100), index=True, nullable=False) # Failed Login, Successful Login, Privilege Escalation, Port Scan, Data Exfiltration, Malware Execution
    category = Column(String(50), default="Authentication") # Authentication, Network, System, Malware, Access Control
    severity = Column(String(20), default="Low") # Low, Medium, High, Critical
    severity_score = Column(Float, default=1.0) # 1.0 (Low) to 4.0 (Critical)
    action_taken = Column(String(50), default="Logged") # Logged, Blocked, Allowed, Quarantined
    is_suspicious = Column(Boolean, default=False, index=True)
    asset_id = Column(String(50), ForeignKey("assets.asset_id"), nullable=True)
    raw_payload = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=utcnow)
    
    batch = relationship("IngestionBatch", back_populates="events")
    asset = relationship("Asset", back_populates="events")

class DetectionRule(Base):
    __tablename__ = "detection_rules"
    id = Column(Integer, primary_key=True, index=True)
    rule_code = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(150), nullable=False)
    description = Column(Text)
    event_type = Column(String(100), nullable=False)
    threshold = Column(Integer, default=3)
    time_window_mins = Column(Integer, default=15)
    severity = Column(String(20), default="High")
    mitre_technique = Column(String(100)) # e.g., T1110 (Brute Force)
    mitre_tactic = Column(String(100)) # e.g., Credential Access
    recommended_action = Column(Text)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)

class Detection(Base):
    __tablename__ = "detections"
    id = Column(Integer, primary_key=True, index=True)
    rule_id = Column(Integer, ForeignKey("detection_rules.id"), nullable=True)
    rule_name = Column(String(150), nullable=False)
    rule_code = Column(String(50))
    severity = Column(String(20), default="High")
    evidence_event_ids = Column(JSON) # List of event_ids
    affected_user = Column(String(100), nullable=True)
    affected_asset = Column(String(50), nullable=True)
    affected_ip = Column(String(45), nullable=True)
    explanation = Column(Text)
    recommended_investigation = Column(Text)
    feedback_status = Column(String(50), default="Pending Review") # Pending Review, Confirmed Threat, False Positive, Ignored
    detected_at = Column(DateTime, default=utcnow)

class AnomalyRecord(Base):
    __tablename__ = "anomaly_records"
    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(String(50), ForeignKey("security_events.event_id"), index=True, nullable=False)
    anomaly_score = Column(Float, nullable=False) # e.g. -0.2 to 0.5 (lower is more anomalous in IsolationForest)
    normalized_score = Column(Float, default=0.0) # 0 to 100 scale for intuitive analyst reading
    is_outlier = Column(Boolean, default=True)
    features_json = Column(JSON) # Features used in vectorization
    explanation = Column(Text)
    detected_at = Column(DateTime, default=utcnow)

class Correlation(Base):
    __tablename__ = "correlations"
    id = Column(Integer, primary_key=True, index=True)
    correlation_id = Column(String(50), unique=True, index=True, nullable=False)
    correlation_type = Column(String(50)) # User-Asset Pivoting, Temporal Clustered Attack, Repeated IP Origin, Vulnerability Exploit Link
    primary_identifier = Column(String(100)) # IP or Username or Asset
    event_ids = Column(JSON) # List of correlated event_ids
    event_count = Column(Integer, default=2)
    confidence_score = Column(Float, default=0.85) # 0.0 to 1.0
    evidence_strength = Column(String(20), default="High") # High, Moderate, Weak
    explanation = Column(Text)
    time_span_seconds = Column(Integer, default=0)
    analyst_status = Column(String(50), default="Pending Review") # Confirmed, Rejected, Pending Review
    created_at = Column(DateTime, default=utcnow)

class ThreatIndicator(Base):
    __tablename__ = "threat_indicators"
    id = Column(Integer, primary_key=True, index=True)
    indicator_value = Column(String(255), unique=True, index=True, nullable=False)
    indicator_type = Column(String(20), nullable=False) # IP, Domain, Hash, URL
    threat_type = Column(String(50), default="Malware C2") # Command & Control, Phishing, Ransomware, Brute-Force Botnet
    confidence = Column(Integer, default=85) # 0 to 100
    source = Column(String(100), default="AlienVault OTX / CISA Advisory")
    cve_references = Column(String(255), nullable=True)
    last_seen = Column(DateTime, default=utcnow)
    is_active = Column(Boolean, default=True)

class Vulnerability(Base):
    __tablename__ = "vulnerabilities"
    id = Column(Integer, primary_key=True, index=True)
    cve_id = Column(String(50), unique=True, index=True, nullable=False) # e.g., CVE-2024-21413
    title = Column(String(255), nullable=False)
    description = Column(Text)
    cvss_score = Column(Float, default=7.5) # 0.0 to 10.0
    severity = Column(String(20), default="High") # Critical, High, Medium, Low
    is_cisa_kev = Column(Boolean, default=False) # Known Exploited Vulnerability catalog
    remediation = Column(Text)
    published_date = Column(DateTime, default=utcnow)

class AssetVulnerability(Base):
    __tablename__ = "asset_vulnerabilities"
    id = Column(Integer, primary_key=True, index=True)
    asset_id = Column(String(50), ForeignKey("assets.asset_id"), nullable=False)
    cve_id = Column(String(50), ForeignKey("vulnerabilities.cve_id"), nullable=False)
    status = Column(String(30), default="Unpatched") # Unpatched, Mitigated, Patched
    detected_at = Column(DateTime, default=utcnow)
    
    asset = relationship("Asset", back_populates="vulnerabilities")
    vulnerability = relationship("Vulnerability")

class Incident(Base):
    __tablename__ = "incidents"
    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(String(50), unique=True, index=True, nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(Text)
    severity = Column(String(20), default="High") # Low, Medium, High, Critical
    priority = Column(String(20), default="P2") # P1 (Urgent), P2 (High), P3 (Medium), P4 (Low)
    status = Column(String(30), default="Open") # Open, Investigating, Mitigated, Closed
    risk_score = Column(Float, default=75.0)
    mitre_tactics = Column(JSON, nullable=True)
    assigned_to = Column(String(100), default="Senior SOC Analyst")
    created_at = Column(DateTime, default=utcnow)
    closed_at = Column(DateTime, nullable=True)
    
    events = relationship("IncidentEvent", back_populates="incident")
    notes = relationship("IncidentNote", back_populates="incident")

class IncidentEvent(Base):
    __tablename__ = "incident_events"
    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(String(50), ForeignKey("incidents.incident_id"), nullable=False)
    event_id = Column(String(50), ForeignKey("security_events.event_id"), nullable=False)
    relevance_notes = Column(Text, nullable=True)
    added_at = Column(DateTime, default=utcnow)
    
    incident = relationship("Incident", back_populates="events")

class IncidentNote(Base):
    __tablename__ = "incident_notes"
    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(String(50), ForeignKey("incidents.incident_id"), nullable=False)
    author = Column(String(100), nullable=False)
    note = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utcnow)
    
    incident = relationship("Incident", back_populates="notes")

class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    id = Column(Integer, primary_key=True, index=True)
    target_type = Column(String(30), nullable=False) # Incident, Asset, User, System
    target_id = Column(String(100), index=True, nullable=False)
    overall_score = Column(Float, nullable=False) # 0 to 100
    risk_level = Column(String(20), nullable=False) # Low, Moderate, High, Critical
    severity_factor = Column(Float, default=0.0)
    frequency_factor = Column(Float, default=0.0)
    vulnerability_factor = Column(Float, default=0.0)
    threat_intel_factor = Column(Float, default=0.0)
    asset_criticality_factor = Column(Float, default=0.0)
    positive_adjusters = Column(JSON) # e.g. ["Repeated failed logins: +15", "CISA KEV detected: +20"]
    negative_adjusters = Column(JSON) # e.g. ["Asset has mitigating EDR agent: -10"]
    confidence_score = Column(Float, default=0.90)
    explanation = Column(Text)
    next_step = Column(Text)
    calculated_at = Column(DateTime, default=utcnow)

class Recommendation(Base):
    __tablename__ = "recommendations"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    reason = Column(Text)
    supporting_evidence = Column(JSON)
    associated_risk_factors = Column(JSON)
    priority = Column(String(20), default="High") # Urgent, High, Medium, Low
    category = Column(String(50), default="Investigation") # Investigation, Vulnerability Remediation, Account Security, Network Hardening
    suggested_action = Column(Text)
    status = Column(String(30), default="Active") # Active, Implemented, Dismissed
    created_at = Column(DateTime, default=utcnow)

class AnalystFeedback(Base):
    __tablename__ = "analyst_feedback"
    id = Column(Integer, primary_key=True, index=True)
    target_type = Column(String(30), nullable=False) # Detection, Correlation, RiskScore
    target_id = Column(String(100), nullable=False)
    feedback_type = Column(String(50), nullable=False) # Useful Alert, False Positive, Needs Further Investigation, Insufficient Evidence
    reason = Column(Text)
    analyst_name = Column(String(100), default="Security Analyst")
    created_at = Column(DateTime, default=utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    action = Column(String(100), nullable=False) # Ingestion, Rule Update, Incident Created, Risk Recalculated, Query Run
    entity_type = Column(String(50))
    entity_id = Column(String(100))
    user_email = Column(String(100), default="system@sentineliq.internal")
    details = Column(JSON)
    ip_address = Column(String(45), default="127.0.0.1")
    timestamp = Column(DateTime, default=utcnow)
