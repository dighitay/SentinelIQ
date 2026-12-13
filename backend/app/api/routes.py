import io
import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, Response
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.entities import (
    SecurityEvent, DetectionRule, Detection, AnomalyRecord, Correlation,
    ThreatIndicator, Vulnerability, Asset, AssetVulnerability, Incident,
    IncidentEvent, IngestionBatch, QuarantinedRecord, RiskAssessment,
    Recommendation, AnalystFeedback, AuditLog
)
from app.schemas.schemas import (
    DetectionRuleCreate, DetectionRuleSchema, IncidentCreate, IncidentUpdate,
    SqlQueryRequest, AnalystFeedbackCreate
)
from app.services.ingestion_service import IngestionService
from app.services.data_quality_service import DataQualityService
from app.services.eda_service import EdaService
from app.services.detection_engine import DetectionEngine
from app.services.correlation_engine import CorrelationEngine
from app.services.risk_scoring_engine import RiskScoringEngine
from app.services.threat_intel_service import ThreatIntelService
from app.services.incident_service import IncidentService
from app.services.graph_service import GraphService
from app.services.recommendations_service import RecommendationsService
from app.services.sql_analytics_service import SqlAnalyticsService
from app.services.powerbi_export_service import PowerBiExportService
from app.services.simulation_service import SimulationService
from app.services.advanced_analytics_service import AdvancedAnalyticsService

api_router = APIRouter()

# ----------------------------------------------------
# 1. System Health & Stats
# ----------------------------------------------------
@api_router.get("/health")
def health_check(db: Session = Depends(get_db)):
    events_count = db.query(SecurityEvent).count()
    assets_count = db.query(Asset).count()
    incidents_count = db.query(Incident).count()
    detections_count = db.query(Detection).count()
    return {
        "status": "Operational",
        "system": "SentinelIQ - Intelligent Risk Detection & Analytics System",
        "version": "2.0.0",
        "database": "Connected",
        "total_events": events_count,
        "total_assets": assets_count,
        "open_incidents": incidents_count,
        "active_detections": detections_count
    }

# ----------------------------------------------------
# 2. Ingestion & Data Quality
# ----------------------------------------------------

@api_router.post("/ingestion/inspect")
async def inspect_upload_file(file: UploadFile = File(...)):
    try:
        content = await file.read()

        if not file.filename:
            raise HTTPException(
                status_code=400,
                detail="No filename provided."
            )

        if not file.filename.lower().endswith((".csv", ".json")):
            raise HTTPException(
                status_code=400,
                detail="Only CSV and JSON files are supported."
            )

        if not content:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty."
            )

        return IngestionService.inspect_file(
            content,
            file.filename
        )

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    except Exception as exc:
        print(f"File inspection error: {exc}")
        raise HTTPException(
            status_code=500,
            detail="Internal file inspection error. Check backend terminal."
        )


@api_router.post("/ingestion/upload")
async def upload_and_process_dataset(
    file: UploadFile = File(...),
    source_name: str = Form("Enterprise Ingestion Feed"),
    column_mapping: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    content = await file.read()
    parsed_mapping = None
    if column_mapping:
        try:
            parsed_mapping = json.loads(column_mapping)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid column_mapping JSON")

    result = IngestionService.process_and_ingest(
        db=db,
        file_bytes=content,
        filename=file.filename,
        source_name=source_name,
        column_mapping=parsed_mapping
    )
    # Automatically execute detection and correlation triggers
    DetectionEngine.run_all_detections(db)
    CorrelationEngine.run_correlations(db)
    return result

@api_router.get("/ingestion/batches")
def get_ingestion_batches(db: Session = Depends(get_db)):
    batches = db.query(IngestionBatch).order_by(IngestionBatch.created_at.desc()).all()
    return batches

@api_router.get("/ingestion/quarantined")
def get_quarantined_records(batch_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(QuarantinedRecord)
    if batch_id:
        q = q.filter(QuarantinedRecord.batch_id == batch_id)
    return q.order_by(QuarantinedRecord.quarantined_at.desc()).limit(100).all()

@api_router.get("/ingestion/quarantined/export")
def export_quarantined_records(db: Session = Depends(get_db)):
    csv_str = DataQualityService.export_quarantined_csv(db)
    return Response(
        content=csv_str,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=quarantined_records.csv"}
    )

@api_router.get("/data-quality/scorecard")
def get_data_quality_scorecard(db: Session = Depends(get_db)):
    return DataQualityService.calculate_scorecard(db)

@api_router.get("/data-quality/trends")
def get_data_quality_trends(db: Session = Depends(get_db)):
    return DataQualityService.get_batch_trends(db)

# ----------------------------------------------------
# 3. Exploratory Data Analysis (EDA)
# ----------------------------------------------------
@api_router.get("/eda/summary")
def get_eda_summary(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    category: Optional[str] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db)
):
    return EdaService.get_exploratory_analysis(
        db,
        start_date=start_date,
        end_date=end_date,
        category=category,
        severity=severity
    )

@api_router.get("/eda/advanced")
def get_advanced_eda(
    rolling_window: int = Query(7, ge=2, le=30),
    z_threshold: float = Query(2.5, ge=0.5, le=5.0),
    outlier_field: str = Query("user_event_count"),
    period_a_start: Optional[str] = None,
    period_a_end: Optional[str] = None,
    period_b_start: Optional[str] = None,
    period_b_end: Optional[str] = None,
    db: Session = Depends(get_db)
):
    return AdvancedAnalyticsService.get_advanced_eda(
        db,
        rolling_window=rolling_window,
        z_threshold=z_threshold,
        outlier_field=outlier_field,
        period_a_start=period_a_start,
        period_a_end=period_a_end,
        period_b_start=period_b_start,
        period_b_end=period_b_end
    )

@api_router.get("/eda/outliers/export")
def export_outliers_csv(
    z_threshold: float = Query(2.5, ge=0.5, le=5.0),
    outlier_field: str = Query("user_event_count"),
    db: Session = Depends(get_db)
):
    csv_str = AdvancedAnalyticsService.export_outliers_csv(
        db, z_threshold=z_threshold, outlier_field=outlier_field
    )
    return Response(
        content=csv_str,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=statistical_outliers_{outlier_field}.csv"}
    )

@api_router.get("/eda/report")
def download_eda_report(db: Session = Depends(get_db)):
    html_report = AdvancedAnalyticsService.generate_eda_html_report(db)
    return Response(
        content=html_report,
        media_type="text/html",
        headers={"Content-Disposition": "attachment; filename=sentineliq_data_quality_eda_report.html"}
    )

@api_router.get("/analytics/operational-kpis")
def get_operational_kpis(db: Session = Depends(get_db)):
    return AdvancedAnalyticsService.get_operational_kpis(db)

@api_router.get("/analytics/kpi-drilldown/{kpi_key}")
def get_kpi_drilldown(kpi_key: str, db: Session = Depends(get_db)):
    try:
        return AdvancedAnalyticsService.get_kpi_drilldown(db, kpi_key)
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))

# ----------------------------------------------------
# 4. Security Events Explorer
# ----------------------------------------------------
@api_router.get("/events")
def get_security_events(
    search: Optional[str] = None,
    severity: Optional[str] = None,
    category: Optional[str] = None,
    event_type: Optional[str] = None,
    username: Optional[str] = None,
    asset_id: Optional[str] = None,
    is_suspicious: Optional[bool] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    db: Session = Depends(get_db)
):
    query = db.query(SecurityEvent)
    
    if search:
        search_fmt = f"%{search}%"
        query = query.filter(
            (SecurityEvent.event_id.ilike(search_fmt)) |
            (SecurityEvent.username.ilike(search_fmt)) |
            (SecurityEvent.source_ip.ilike(search_fmt)) |
            (SecurityEvent.dest_ip.ilike(search_fmt)) |
            (SecurityEvent.event_type.ilike(search_fmt))
        )
    if severity:
        query = query.filter(SecurityEvent.severity == severity)
    if category:
        query = query.filter(SecurityEvent.category == category)
    if event_type:
        query = query.filter(SecurityEvent.event_type.ilike(f"%{event_type}%"))
    if username:
        query = query.filter(SecurityEvent.username == username)
    if asset_id:
        query = query.filter(SecurityEvent.asset_id == asset_id)
    if is_suspicious is not None:
        query = query.filter(SecurityEvent.is_suspicious == is_suspicious)

    total_count = query.count()
    events = query.order_by(SecurityEvent.timestamp.desc()).offset((page - 1) * page_size).limit(page_size).all()

    return {
        "total": total_count,
        "page": page,
        "page_size": page_size,
        "total_pages": (total_count + page_size - 1) // page_size,
        "items": events
    }

@api_router.get("/events/{event_id}")
def get_event_detail(event_id: str, db: Session = Depends(get_db)):
    event = db.query(SecurityEvent).filter(SecurityEvent.event_id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Check related detections
    related_detections = db.query(Detection).all()
    matched_detections = [
        d for d in related_detections if event_id in (d.evidence_event_ids or [])
    ]

    return {
        "event": event,
        "related_detections": matched_detections
    }

# ----------------------------------------------------
# 5. Detections & Anomaly Detection
# ----------------------------------------------------
@api_router.get("/detections")
def get_detections(db: Session = Depends(get_db)):
    detections = db.query(Detection).order_by(Detection.detected_at.desc()).all()
    return detections

@api_router.post("/detections/run")
def trigger_detection_pipeline(db: Session = Depends(get_db)):
    return DetectionEngine.run_all_detections(db)

@api_router.get("/detections/anomalies")
def get_ml_anomalies(db: Session = Depends(get_db)):
    anomalies = db.query(AnomalyRecord).order_by(AnomalyRecord.normalized_score.desc()).all()
    return anomalies

# ----------------------------------------------------
# 6. Detection Rules Builder
# ----------------------------------------------------
@api_router.get("/rules")
def get_detection_rules(db: Session = Depends(get_db)):
    return db.query(DetectionRule).all()

@api_router.post("/rules", response_model=DetectionRuleSchema)
def create_detection_rule(rule_in: DetectionRuleCreate, db: Session = Depends(get_db)):
    existing = db.query(DetectionRule).filter(DetectionRule.rule_code == rule_in.rule_code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Rule code already exists")
    
    rule = DetectionRule(**rule_in.dict())
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule

@api_router.patch("/rules/{rule_id}/toggle")
def toggle_detection_rule(rule_id: int, db: Session = Depends(get_db)):
    rule = db.query(DetectionRule).filter(DetectionRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    rule.is_active = not rule.is_active
    db.commit()
    return {"id": rule.id, "rule_code": rule.rule_code, "is_active": rule.is_active}

# ----------------------------------------------------
# 7. Alert Correlation
# ----------------------------------------------------
@api_router.get("/correlations")
def get_correlations(db: Session = Depends(get_db)):
    return db.query(Correlation).order_by(Correlation.created_at.desc()).all()

@api_router.post("/correlations/run")
def run_correlations(db: Session = Depends(get_db)):
    return CorrelationEngine.run_correlations(db)

@api_router.post("/correlations/{correlation_id}/feedback")
def update_correlation_feedback(
    correlation_id: str,
    status: str = Query(..., regex="^(Confirmed|Rejected|Pending Review)$"),
    db: Session = Depends(get_db)
):
    success = CorrelationEngine.update_feedback(db, correlation_id, status)
    if not success:
        raise HTTPException(status_code=404, detail="Correlation not found")
    return {"correlation_id": correlation_id, "status": status}

# ----------------------------------------------------
# 8. Explainable Risk Scoring
# ----------------------------------------------------
@api_router.get("/risk/asset/{asset_id}")
def get_asset_risk(asset_id: str, db: Session = Depends(get_db)):
    res = RiskScoringEngine.calculate_asset_risk(db, asset_id)
    if "error" in res:
        raise HTTPException(status_code=404, detail=res["error"])
    return res

@api_router.get("/risk/summary")
def get_fleet_risk_summary(db: Session = Depends(get_db)):
    return RiskScoringEngine.get_system_risk_summary(db)

# ----------------------------------------------------
# 9. Threat Intelligence & Vulnerabilities
# ----------------------------------------------------
@api_router.get("/threat-intel/indicators")
def get_threat_indicators(indicator_type: Optional[str] = None, db: Session = Depends(get_db)):
    return ThreatIntelService.get_indicators(db, indicator_type)

@api_router.get("/threat-intel/matches")
def get_threat_matches(db: Session = Depends(get_db)):
    return ThreatIntelService.match_events_against_iocs(db)

@api_router.get("/vulnerabilities")
def get_vulnerabilities(cisa_kev_only: bool = False, db: Session = Depends(get_db)):
    return ThreatIntelService.get_vulnerabilities(db, cisa_kev_only)

# ----------------------------------------------------
# 10. Assets Inventory
# ----------------------------------------------------
@api_router.get("/assets")
def get_assets(db: Session = Depends(get_db)):
    assets = db.query(Asset).all()
    results = []
    for a in assets:
        ev_count = db.query(SecurityEvent).filter(SecurityEvent.asset_id == a.asset_id).count()
        vuln_count = db.query(AssetVulnerability).filter(AssetVulnerability.asset_id == a.asset_id).count()
        results.append({
            "id": a.id,
            "asset_id": a.asset_id,
            "name": a.name,
            "ip_address": a.ip_address,
            "asset_type": a.asset_type,
            "department": a.department,
            "criticality": a.criticality,
            "criticality_weight": a.criticality_weight,
            "owner": a.owner,
            "status": a.status,
            "event_count": ev_count,
            "vulnerability_count": vuln_count
        })
    return results

# ----------------------------------------------------
# 11. Incidents & Timeline Reconstruction
# ----------------------------------------------------
@api_router.get("/incidents")
def get_incidents(db: Session = Depends(get_db)):
    return IncidentService.get_incidents(db)

@api_router.post("/incidents")
def create_incident(inc_in: IncidentCreate, db: Session = Depends(get_db)):
    return IncidentService.create_incident(
        db=db,
        title=inc_in.title,
        description=inc_in.description,
        severity=inc_in.severity,
        priority=inc_in.priority,
        event_ids=inc_in.event_ids,
        mitre_tactics=inc_in.mitre_tactics,
        assigned_to=inc_in.assigned_to
    )

@api_router.get("/incidents/{incident_id}/timeline")
def get_incident_timeline(incident_id: str, db: Session = Depends(get_db)):
    res = IncidentService.get_incident_timeline(db, incident_id)
    if "error" in res:
        raise HTTPException(status_code=404, detail=res["error"])
    return res

@api_router.post("/incidents/{incident_id}/notes")
def add_incident_note(
    incident_id: str,
    note: str = Query(...),
    author: str = Query("Senior SOC Analyst"),
    db: Session = Depends(get_db)
):
    return IncidentService.add_note(db, incident_id, author, note)

@api_router.patch("/incidents/{incident_id}/status")
def update_incident_status(
    incident_id: str,
    status: str = Query(...),
    priority: Optional[str] = None,
    db: Session = Depends(get_db)
):
    success = IncidentService.update_status(db, incident_id, status, priority)
    if not success:
        raise HTTPException(status_code=404, detail="Incident not found")
    return {"incident_id": incident_id, "status": status, "priority": priority}

# ----------------------------------------------------
# 12. Attack Relationship Graph (React Flow)
# ----------------------------------------------------
@api_router.get("/graph/attack-graph")
def get_attack_graph(db: Session = Depends(get_db)):
    return GraphService.get_attack_graph(db)

# ----------------------------------------------------
# 13. Recommendations Engine
# ----------------------------------------------------
@api_router.get("/recommendations")
def get_recommendations(db: Session = Depends(get_db)):
    return RecommendationsService.generate_recommendations(db)

# ----------------------------------------------------
# 14. SQL Analytics Workspace (Data Analyst Sandbox)
# ----------------------------------------------------
@api_router.get("/sql/samples")
def get_sql_samples():
    return SqlAnalyticsService.get_sample_queries()

@api_router.post("/sql/execute")
def execute_sql_query(payload: SqlQueryRequest, db: Session = Depends(get_db)):
    try:
        return SqlAnalyticsService.execute_query(db, payload.query)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))

# ----------------------------------------------------
# 15. Power BI Integration & Exports
# ----------------------------------------------------
@api_router.get("/powerbi/docs")
def get_powerbi_documentation():
    return PowerBiExportService.get_dax_and_schema_docs()

@api_router.get("/powerbi/data-dictionary")
def get_powerbi_data_dictionary():
    return PowerBiExportService.get_star_schema_dictionary()

@api_router.get("/powerbi/export/{table_name}")
def export_table_csv(table_name: str, db: Session = Depends(get_db)):
    if table_name == "fact_security_events":
        csv_str = PowerBiExportService.export_events_csv(db)
    elif table_name == "dim_assets":
        csv_str = PowerBiExportService.export_assets_csv(db)
    elif table_name == "dim_vulnerabilities":
        csv_str = PowerBiExportService.export_vulnerabilities_csv(db)
    elif table_name == "bridge_asset_vulnerabilities":
        csv_str = PowerBiExportService.export_asset_vulnerabilities_csv(db)
    elif table_name == "fact_incidents":
        csv_str = PowerBiExportService.export_incidents_csv(db)
    else:
        raise HTTPException(status_code=400, detail="Invalid table name")

    return Response(
        content=csv_str,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={table_name}.csv"}
    )

# ----------------------------------------------------
# 16. Synthetic Scenario Simulator
# ----------------------------------------------------
@api_router.post("/simulation/run")
def run_simulation(db: Session = Depends(get_db)):
    return SimulationService.run_synthetic_attack_scenario(db)

# ----------------------------------------------------
# 17. Analyst Feedback & False Positive Tracking
# ----------------------------------------------------
@api_router.post("/feedback")
def submit_feedback(fb_in: AnalystFeedbackCreate, db: Session = Depends(get_db)):
    fb = AnalystFeedback(**fb_in.dict())
    db.add(fb)
    db.commit()
    return {"status": "Feedback recorded", "id": fb.id}

@api_router.get("/feedback/stats")
def get_feedback_stats(db: Session = Depends(get_db)):
    feedbacks = db.query(AnalystFeedback).all()
    counts = {}
    for fb in feedbacks:
        counts[fb.feedback_type] = counts.get(fb.feedback_type, 0) + 1
    
    total = len(feedbacks)
    false_positives = counts.get("False Positive", 0)
    fp_rate = round((false_positives / max(total, 1)) * 100, 1)

    return {
        "total_reviews": total,
        "feedback_counts": counts,
        "false_positive_rate_pct": fp_rate
    }

# ----------------------------------------------------
# 18. Audit Logs
# ----------------------------------------------------
@api_router.get("/audit-logs")
def get_audit_logs(db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(100).all()
    return logs
