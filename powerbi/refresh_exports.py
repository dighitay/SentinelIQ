"""
SentinelIQ Power BI Star-Schema Batch Refresh Script
Connects to the SentinelIQ database, validates fact and dimension tables,
exports clean CSV files into powerbi/exports/, and logs results/errors.
"""
import io
import logging
import os
import sys
import pandas as pd

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
sys.path.insert(0, BACKEND_DIR)

# Ensure relative sqlite:///./sentineliq.db resolves to backend/sentineliq.db regardless of CWD
if not os.getenv("DATABASE_URL"):
    os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(BACKEND_DIR, 'sentineliq.db').replace(os.sep, '/')}"

from app.database import SessionLocal
from app.services.powerbi_export_service import PowerBiExportService

LOG_DIR = os.path.join(os.path.dirname(__file__), "logs")
EXPORT_DIR = os.path.join(os.path.dirname(__file__), "exports")

os.makedirs(LOG_DIR, exist_ok=True)
os.makedirs(EXPORT_DIR, exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler(os.path.join(LOG_DIR, "refresh_exports.log"), encoding="utf-8"),
        logging.StreamHandler(sys.stdout),
    ],
)

EXPECTED_COLUMNS = {
    "fact_security_events.csv": ["event_id", "timestamp", "event_type", "severity", "is_suspicious"],
    "dim_assets.csv": ["asset_id", "name", "criticality"],
    "dim_vulnerabilities.csv": ["cve_id", "title", "cvss_score", "is_cisa_kev"],
    "bridge_asset_vulnerabilities.csv": ["asset_id", "cve_id", "status"],
    "fact_incidents.csv": ["incident_id", "title", "severity", "status", "risk_score"],
}


def validate_and_write(filename: str, csv_content: str) -> dict:
    if not csv_content or not csv_content.strip():
        logging.warning("Table %s returned empty content; writing headers-only placeholder.", filename)
        cols = EXPECTED_COLUMNS.get(filename, [])
        csv_content = ",".join(cols) + "\n"

    df = pd.read_csv(io.StringIO(csv_content))
    required_cols = EXPECTED_COLUMNS.get(filename, [])
    missing_cols = [c for c in required_cols if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Validation failed for {filename}: missing columns {missing_cols}")

    out_path = os.path.join(EXPORT_DIR, filename)
    df.to_csv(out_path, index=False, encoding="utf-8")
    logging.info("Exported %s (%d rows, %d cols) -> %s", filename, len(df), len(df.columns), out_path)
    return {"file": filename, "rows": len(df), "columns": len(df.columns), "path": out_path}


def refresh_all_exports() -> list[dict]:
    db = SessionLocal()
    results = []
    try:
        exporters = {
            "fact_security_events.csv": PowerBiExportService.export_events_csv,
            "dim_assets.csv": PowerBiExportService.export_assets_csv,
            "dim_vulnerabilities.csv": PowerBiExportService.export_vulnerabilities_csv,
            "bridge_asset_vulnerabilities.csv": PowerBiExportService.export_asset_vulnerabilities_csv,
            "fact_incidents.csv": PowerBiExportService.export_incidents_csv,
        }
        for filename, fn in exporters.items():
            try:
                csv_str = fn(db)
                results.append(validate_and_write(filename, csv_str))
            except Exception as exc:
                logging.error("Failed to export %s: %s", filename, exc)
                raise
    finally:
        db.close()
    return results


if __name__ == "__main__":
    summary = refresh_all_exports()
    logging.info("Power BI refresh completed successfully (%d tables exported).", len(summary))
