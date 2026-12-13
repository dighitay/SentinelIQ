import os
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models.entities import SecurityEvent, Asset, Vulnerability, AssetVulnerability, ThreatIndicator, DetectionRule
from app.seed_data.seed_generator import seed_database
from app.services.ingestion_service import IngestionService
from app.services.data_quality_service import DataQualityService
from app.services.eda_service import EdaService
from app.services.detection_engine import DetectionEngine
from app.services.correlation_engine import CorrelationEngine
from app.services.risk_scoring_engine import RiskScoringEngine
from app.services.sql_analytics_service import SqlAnalyticsService
from app.services.powerbi_export_service import PowerBiExportService
from app.services.advanced_analytics_service import AdvancedAnalyticsService

TEST_DB_URL = "sqlite:///:memory:"

@pytest.fixture(scope="function")
def db_session():
    engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()
    seed_database(session)
    yield session
    session.close()
    Base.metadata.drop_all(bind=engine)

# ==============================================================================
# DATA ANALYST TESTS (Profile B)
# ==============================================================================

def test_data_quality_scorecard(db_session):
    scorecard = DataQualityService.calculate_scorecard(db_session)
    assert scorecard["total_records_evaluated"] > 0
    assert 0 <= scorecard["completeness"] <= 100
    assert 0 <= scorecard["validity"] <= 100
    assert 0 <= scorecard["uniqueness"] <= 100
    assert 0 <= scorecard["consistency"] <= 100
    assert 0 <= scorecard["timeliness"] <= 100
    assert 0 <= scorecard["overall_quality_score"] <= 100
    assert "dimension_breakdowns" in scorecard

def test_eda_statistical_distributions(db_session):
    eda = EdaService.get_exploratory_analysis(db_session)
    assert eda["total_events"] > 0
    assert len(eda["category_distribution"]) > 0
    assert len(eda["events_by_hour"]) == 24
    assert "numerical_stats" in eda
    stats = eda["numerical_stats"]["severity_score"]
    assert stats["min"] <= stats["mean"] <= stats["max"]
    assert len(eda["insight_cards"]) > 0

def test_ingestion_validation_and_quarantine(db_session):
    # CSV with 1 valid row, 1 missing timestamp row (invalid), and 1 duplicate row
    sample_csv = (
        "event_id,timestamp,event_type,severity,username,source_ip,dest_ip,port\n"
        "EVT-TEST-001,2026-10-22T10:00:00Z,Failed Login,High,victim.user,192.168.1.10,10.0.1.5,443\n"
        "EVT-TEST-002,,Failed Login,High,victim.user,192.168.1.10,10.0.1.5,443\n"
        "EVT-TEST-001,2026-10-22T10:05:00Z,Failed Login,High,victim.user,192.168.1.10,10.0.1.5,443\n"
    ).encode("utf-8")

    result = IngestionService.process_and_ingest(
        db=db_session,
        file_bytes=sample_csv,
        filename="test_feed.csv"
    )
    assert result["total_records"] == 3
    assert result["accepted_records"] == 1
    assert result["rejected_records"] == 2
    assert result["duplicate_records"] == 1

def test_sql_analytics_read_only_safety(db_session):
    # Safe SELECT query
    res = SqlAnalyticsService.execute_query(db_session, "SELECT COUNT(*) AS total FROM security_events;")
    assert res["row_count"] == 1
    assert res["rows"][0]["total"] > 0

    # Destructive DROP / DELETE / INSERT must raise ValueError
    with pytest.raises(ValueError, match="Forbidden SQL keyword"):
        SqlAnalyticsService.execute_query(db_session, "DROP TABLE security_events;")

    with pytest.raises(ValueError, match="Forbidden SQL keyword"):
        SqlAnalyticsService.execute_query(db_session, "DELETE FROM security_events WHERE id=1;")

def test_powerbi_dataset_export(db_session):
    csv_events = PowerBiExportService.export_events_csv(db_session)
    assert "event_id" in csv_events
    assert "timestamp" in csv_events
    assert "severity_score" in csv_events

    docs = PowerBiExportService.get_dax_and_schema_docs()
    assert len(docs["dax_measures"]) >= 5
    assert "Average Fleet Risk Score" in [m["measure_name"] for m in docs["dax_measures"]]

# ==============================================================================
# CYBERSECURITY ANALYST TESTS (Profile A)
# ==============================================================================

def test_rule_based_brute_force_detection(db_session):
    # Run detection on seeded dataset
    res = DetectionEngine.run_rule_detections(db_session)
    assert "new_detections" in res

def test_isolation_forest_anomaly_detection(db_session):
    ml_res = DetectionEngine.run_ml_anomaly_detection(db_session)
    assert ml_res["evaluated_events"] > 0
    assert "Trained and Evaluated" in ml_res["status"]

def test_alert_correlation_engine(db_session):
    corr_res = CorrelationEngine.run_correlations(db_session)
    assert "new_correlations" in corr_res

def test_explainable_risk_scoring_formula(db_session):
    risk = RiskScoringEngine.calculate_asset_risk(db_session, "DC-PROD-01")
    assert 0 <= risk["overall_score"] <= 100
    assert risk["risk_level"] in ["Low", "Moderate", "High", "Critical"]
    assert "asset_criticality" in risk["breakdown"]
    assert "event_severity" in risk["breakdown"]
    assert "vulnerability_exposure" in risk["breakdown"]
    assert len(risk["explanation"]) > 20
    assert "next_step" in risk


# ==============================================================================
# ADVANCED DATA ANALYTICS & BI TESTS (Strictly Read-Only & Non-Breaking)
# ==============================================================================

def test_advanced_eda_period_comparison_and_correlation(db_session):
    adv = AdvancedAnalyticsService.get_advanced_eda(db_session, rolling_window=7)
    assert adv["total_events"] >= 18
    assert adv["period_comparison"]["sufficient_data"] is True
    assert len(adv["period_comparison"]["metrics"]) == 7
    assert adv["moving_average"]["sufficient_data"] is True
    assert adv["moving_average"]["window"] == 7
    assert len(adv["moving_average"]["series"]) > 0
    assert adv["correlation_matrix"]["sufficient_data"] is True
    assert len(adv["correlation_matrix"]["matrix"]) == 6


def test_statistical_outliers_zscore_and_iqr(db_session):
    adv = AdvancedAnalyticsService.get_advanced_eda(db_session, z_threshold=2.5, outlier_field="user_event_count")
    outliers = adv["statistical_outliers"]
    assert outliers["z_threshold"] == 2.5
    assert outliers["total_analyzed"] > 0
    assert "lower_bound" in outliers["iqr_stats"]
    assert "upper_bound" in outliers["iqr_stats"]
    assert len(outliers["records"]) > 0
    first_rec = outliers["records"][0]
    assert "z_score" in first_rec
    assert "iqr_outlier" in first_rec
    csv_out = AdvancedAnalyticsService.export_outliers_csv(db_session)
    assert "label,entity_type,value" in csv_out


def test_cte_sql_and_filtered_eda(db_session):
    samples = SqlAnalyticsService.get_sample_queries()
    cte_query = next(q for q in samples if q["id"] == "q6")
    res = SqlAnalyticsService.execute_query(db_session, cte_query["sql"])
    assert res["row_count"] > 0
    assert "unpatched_cves" in res["columns"]

    filtered = EdaService.get_exploratory_analysis(db_session, severity="High")
    assert filtered["total_events"] > 0
    scorecard = DataQualityService.calculate_scorecard(db_session)
    assert len(scorecard["column_missing_counts"]) >= 7


def test_operational_kpis_and_drilldown(db_session):
    op = AdvancedAnalyticsService.get_operational_kpis(db_session)
    assert len(op["kpis"]) >= 5
    drill = AdvancedAnalyticsService.get_kpi_drilldown(db_session, "suspicious_events")
    assert drill["count"] > 0
    assert "SELECT" in drill["sql_equivalent"]
    assert len(drill["records"]) == drill["count"]


def test_eda_html_report_generation(db_session):
    report_html = AdvancedAnalyticsService.generate_eda_html_report(db_session)
    assert "<!DOCTYPE html>" in report_html
    assert "5-Dimension Data Quality Scorecard" in report_html
    assert "Quarantined Records Log" in report_html


def test_powerbi_star_schema_dictionary(db_session):
    dictionary = PowerBiExportService.get_star_schema_dictionary()
    table_names = [t["table_name"] for t in dictionary["tables"]]
    assert "fact_security_events" in table_names
    assert "dim_assets" in table_names
    assert "bridge_asset_vulnerabilities" in table_names
    assert len(dictionary["relationships"]) >= 3
    bridge_csv = PowerBiExportService.export_asset_vulnerabilities_csv(db_session)
    assert "asset_id,cve_id,status,detected_at" in bridge_csv


def test_ingestion_with_custom_column_mapping(db_session):
    custom_csv = (
        "log_id,log_time,activity_name,priority_lvl,acct,src_addr,dst_addr,svc_port,host_name\n"
        "EVT-MAP-001,2026-10-22T14:00:00Z,Failed Login,High,mapped.user,198.51.100.77,10.0.1.5,443,DC-PROD-01\n"
    ).encode("utf-8")
    mapping = {
        "event_id": "log_id",
        "timestamp": "log_time",
        "event_type": "activity_name",
        "severity": "priority_lvl",
        "username": "acct",
        "source_ip": "src_addr",
        "dest_ip": "dst_addr",
        "port": "svc_port",
        "asset_id": "host_name",
    }
    res = IngestionService.process_and_ingest(
        db=db_session,
        file_bytes=custom_csv,
        filename="custom_mapped.csv",
        column_mapping=mapping
    )
    assert res["accepted_records"] == 1
    assert res["rejected_records"] == 0

    # Invalid integer data type for port should be quarantined
    bad_port_csv = (
        "event_id,timestamp,event_type,port\n"
        "EVT-BAD-PORT,2026-10-22T14:05:00Z,Failed Login,not_a_port\n"
    ).encode("utf-8")
    res_bad = IngestionService.process_and_ingest(
        db=db_session,
        file_bytes=bad_port_csv,
        filename="bad_port.csv"
    )
    assert res_bad["accepted_records"] == 0
    assert res_bad["rejected_records"] == 1
