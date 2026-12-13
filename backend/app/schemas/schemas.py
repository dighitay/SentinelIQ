from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel, Field

# Ingestion Schemas
class BatchSummary(BaseModel):
    batch_id: str
    filename: str
    file_format: str
    total_records: int
    accepted_records: int
    rejected_records: int
    duplicate_records: int
    completeness_score: float
    validation_status: str
    created_at: datetime
    error_summary: Optional[str] = None

class QuarantinedRecordSchema(BaseModel):
    id: int
    batch_id: str
    row_index: int
    raw_record: str
    reason: str
    validation_errors: Optional[dict[str, Any]] = None
    quarantined_at: datetime

# Security Events
class SecurityEventSchema(BaseModel):
    id: int
    event_id: str
    batch_id: Optional[str] = None
    timestamp: datetime
    source_ip: Optional[str] = None
    dest_ip: Optional[str] = None
    port: Optional[int] = None
    protocol: Optional[str] = "TCP"
    username: Optional[str] = None
    event_type: str
    category: str
    severity: str
    severity_score: float
    action_taken: str
    is_suspicious: bool
    asset_id: Optional[str] = None
    raw_payload: Optional[dict[str, Any]] = None
    created_at: datetime

    class Config:
        from_attributes = True

class EventFilterParams(BaseModel):
    search: Optional[str] = None
    severity: Optional[str] = None
    event_type: Optional[str] = None
    category: Optional[str] = None
    username: Optional[str] = None
    asset_id: Optional[str] = None
    is_suspicious: Optional[bool] = None
    page: int = 1
    page_size: int = 25

# Detection Rules
class DetectionRuleCreate(BaseModel):
    rule_code: str
    name: str
    description: str
    event_type: str
    threshold: int = Field(default=3, ge=1)
    time_window_mins: int = Field(default=15, ge=1)
    severity: str = "High"
    mitre_technique: Optional[str] = None
    mitre_tactic: Optional[str] = None
    recommended_action: Optional[str] = None
    is_active: bool = True

class DetectionRuleSchema(DetectionRuleCreate):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class DetectionSchema(BaseModel):
    id: int
    rule_id: Optional[int] = None
    rule_name: str
    rule_code: Optional[str] = None
    severity: str
    evidence_event_ids: list[str]
    affected_user: Optional[str] = None
    affected_asset: Optional[str] = None
    affected_ip: Optional[str] = None
    explanation: str
    recommended_investigation: Optional[str] = None
    feedback_status: str
    detected_at: datetime

    class Config:
        from_attributes = True

class AnomalySchema(BaseModel):
    id: int
    event_id: str
    anomaly_score: float
    normalized_score: float
    is_outlier: bool
    features_json: Optional[dict[str, Any]] = None
    explanation: str
    detected_at: datetime

    class Config:
        from_attributes = True

# Correlations
class CorrelationSchema(BaseModel):
    id: int
    correlation_id: str
    correlation_type: str
    primary_identifier: str
    event_ids: list[str]
    event_count: int
    confidence_score: float
    evidence_strength: str
    explanation: str
    time_span_seconds: int
    analyst_status: str
    created_at: datetime

    class Config:
        from_attributes = True

# Assets & Vulnerabilities
class AssetSchema(BaseModel):
    id: int
    asset_id: str
    name: str
    ip_address: Optional[str] = None
    asset_type: str
    department: Optional[str] = None
    criticality: str
    criticality_weight: float
    owner: Optional[str] = None
    status: str
    event_count: Optional[int] = 0
    vulnerability_count: Optional[int] = 0

    class Config:
        from_attributes = True

class VulnerabilitySchema(BaseModel):
    id: int
    cve_id: str
    title: str
    description: str
    cvss_score: float
    severity: str
    is_cisa_kev: bool
    remediation: Optional[str] = None
    published_date: datetime

    class Config:
        from_attributes = True

class ThreatIndicatorSchema(BaseModel):
    id: int
    indicator_value: str
    indicator_type: str
    threat_type: str
    confidence: int
    source: str
    cve_references: Optional[str] = None
    last_seen: datetime
    is_active: bool

    class Config:
        from_attributes = True

# Incidents
class IncidentCreate(BaseModel):
    title: str
    description: str
    severity: str = "High"
    priority: str = "P2"
    event_ids: list[str] = []
    mitre_tactics: list[str] = []
    assigned_to: str = "Senior SOC Analyst"

class IncidentUpdate(BaseModel):
    title: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    severity: Optional[str] = None
    assigned_to: Optional[str] = None
    notes: Optional[str] = None

class IncidentSchema(BaseModel):
    id: int
    incident_id: str
    title: str
    description: str
    severity: str
    priority: str
    status: str
    risk_score: float
    mitre_tactics: Optional[list[str]] = None
    assigned_to: str
    created_at: datetime
    closed_at: Optional[datetime] = None
    event_count: Optional[int] = 0

    class Config:
        from_attributes = True

class IncidentNoteSchema(BaseModel):
    id: int
    incident_id: str
    author: str
    note: str
    created_at: datetime

# Risk & Recommendations
class RiskAssessmentSchema(BaseModel):
    id: int
    target_type: str
    target_id: str
    overall_score: float
    risk_level: str
    severity_factor: float
    frequency_factor: float
    vulnerability_factor: float
    threat_intel_factor: float
    asset_criticality_factor: float
    positive_adjusters: list[str]
    negative_adjusters: list[str]
    confidence_score: float
    explanation: str
    next_step: Optional[str] = None
    calculated_at: datetime

    class Config:
        from_attributes = True

class RecommendationSchema(BaseModel):
    id: int
    title: str
    description: str
    reason: Optional[str] = None
    supporting_evidence: Optional[list[str]] = None
    associated_risk_factors: Optional[list[str]] = None
    priority: str
    category: str
    suggested_action: Optional[str] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

# Data Quality & EDA
class DataQualityScorecard(BaseModel):
    total_records_evaluated: int
    completeness: float
    validity: float
    uniqueness: float
    consistency: float
    timeliness: float
    overall_quality_score: float
    dimension_breakdowns: dict[str, Any]
    quality_issues: list[dict[str, Any]]

class SqlQueryRequest(BaseModel):
    query: str

class SqlQueryResponse(BaseModel):
    columns: list[str]
    rows: list[dict[str, Any]]
    row_count: int
    execution_time_ms: float
    query_explanation: Optional[str] = None

class AnalystFeedbackCreate(BaseModel):
    target_type: str
    target_id: str
    feedback_type: str
    reason: str
    analyst_name: Optional[str] = "Security Analyst"

class AuditLogSchema(BaseModel):
    id: int
    action: str
    entity_type: Optional[str] = None
    entity_id: Optional[str] = None
    user_email: str
    details: Optional[dict[str, Any]] = None
    ip_address: str
    timestamp: datetime

    class Config:
        from_attributes = True
