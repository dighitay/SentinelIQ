from datetime import datetime, timezone
import pandas as pd
from sqlalchemy.orm import Session
from app.models.entities import SecurityEvent, IngestionBatch, QuarantinedRecord

class DataQualityService:
    @staticmethod
    def calculate_scorecard(db: Session) -> dict:
        """Calculates 5-dimension enterprise Data Quality scorecard across all ingested records."""
        total_events = db.query(SecurityEvent).count()
        total_quarantined = db.query(QuarantinedRecord).count()
        total_records = total_events + total_quarantined

        if total_records == 0:
            return {
                "total_records_evaluated": 0,
                "completeness": 100.0,
                "validity": 100.0,
                "uniqueness": 100.0,
                "consistency": 100.0,
                "timeliness": 100.0,
                "overall_quality_score": 100.0,
                "dimension_breakdowns": {
                    "completeness": {"null_username_pct": 0, "null_asset_pct": 0, "null_port_pct": 0},
                    "validity": {"schema_errors_quarantined": 0},
                    "uniqueness": {"duplicate_rate_pct": 0},
                    "consistency": {"standardized_categories_pct": 100},
                    "timeliness": {"average_latency_hours": 0}
                },
                "column_missing_counts": [],
                "dimension_formulas": {},
                "quality_issues": []
            }

        events = db.query(SecurityEvent).all()
        quarantined = db.query(QuarantinedRecord).all()

        # Dimension 1: Completeness
        # Check non-null rate for username, asset_id, port, source_ip, dest_ip
        missing_username = sum(1 for e in events if not e.username)
        missing_asset = sum(1 for e in events if not e.asset_id)
        missing_port = sum(1 for e in events if e.port is None)
        missing_source_ip = sum(1 for e in events if not e.source_ip)
        missing_dest_ip = sum(1 for e in events if not e.dest_ip)
        missing_ips = sum(1 for e in events if not e.source_ip or not e.dest_ip)

        column_missing_counts = [
            {"column": "timestamp", "missing": 0, "total": total_events, "pct_missing": 0.0, "required": True},
            {"column": "event_type", "missing": 0, "total": total_events, "pct_missing": 0.0, "required": True},
            {"column": "username", "missing": missing_username, "total": total_events, "pct_missing": round((missing_username / max(total_events, 1)) * 100, 2), "required": False},
            {"column": "asset_id", "missing": missing_asset, "total": total_events, "pct_missing": round((missing_asset / max(total_events, 1)) * 100, 2), "required": False},
            {"column": "port", "missing": missing_port, "total": total_events, "pct_missing": round((missing_port / max(total_events, 1)) * 100, 2), "required": False},
            {"column": "source_ip", "missing": missing_source_ip, "total": total_events, "pct_missing": round((missing_source_ip / max(total_events, 1)) * 100, 2), "required": False},
            {"column": "dest_ip", "missing": missing_dest_ip, "total": total_events, "pct_missing": round((missing_dest_ip / max(total_events, 1)) * 100, 2), "required": False},
        ]

        field_checks_total = total_events * 4
        field_checks_passed = field_checks_total - (missing_username + missing_asset + missing_port + missing_ips)
        completeness = round((field_checks_passed / max(field_checks_total, 1)) * 100.0, 2)

        # Dimension 2: Validity
        # Quarantined due to schema or format errors indicates invalid input records
        validity = round((total_events / max(total_records, 1)) * 100.0, 2)

        # Dimension 3: Uniqueness
        duplicate_records = sum(1 for q in quarantined if "duplicate" in q.reason.lower())
        uniqueness = round(((total_records - duplicate_records) / max(total_records, 1)) * 100.0, 2)

        # Dimension 4: Consistency
        # Percentage of events conforming to standard categories & severities
        standard_categories = {"Authentication", "Network", "System", "Malware", "Access Control"}
        standard_severities = {"Low", "Medium", "High", "Critical"}
        consistent_events = sum(
            1 for e in events 
            if e.category in standard_categories and e.severity in standard_severities
        )
        consistency = round((consistent_events / max(total_events, 1)) * 100.0, 2)

        # Dimension 5: Timeliness
        now = datetime.now(timezone.utc)
        latencies = []
        for e in events:
            if e.timestamp:
                ts = e.timestamp
                if ts.tzinfo is None:
                    ts = ts.replace(tzinfo=timezone.utc)
                diff_hours = abs((now - ts).total_seconds()) / 3600.0
                latencies.append(diff_hours)
        
        avg_latency = round(sum(latencies) / len(latencies), 2) if latencies else 0.0
        # Score diminishes if events are older than 720 hours (30 days)
        timeliness = max(0.0, round(100.0 - min(avg_latency / 10.0, 40.0), 2))

        # Overall composite weighted score
        overall_score = round(
            (completeness * 0.25) +
            (validity * 0.25) +
            (uniqueness * 0.20) +
            (consistency * 0.15) +
            (timeliness * 0.15),
            2
        )

        quality_issues = []
        if missing_username > 0:
            quality_issues.append({
                "dimension": "Completeness",
                "severity": "Medium",
                "issue": f"{missing_username} records have unassigned username identifiers.",
                "remediation": "Enforce Active Directory user attribute enrichment at sensor ingestion."
            })
        if missing_asset > 0:
            quality_issues.append({
                "dimension": "Completeness",
                "severity": "Low",
                "issue": f"{missing_asset} records have unmapped asset IDs.",
                "remediation": "Cross-reference IP to CMDB device inventory table."
            })
        if duplicate_records > 0:
            quality_issues.append({
                "dimension": "Uniqueness",
                "severity": "High",
                "issue": f"{duplicate_records} duplicate records were rejected and quarantined.",
                "remediation": "Review log shipper retry deduplication intervals."
            })

        return {
            "total_records_evaluated": total_records,
            "completeness": completeness,
            "validity": validity,
            "uniqueness": uniqueness,
            "consistency": consistency,
            "timeliness": timeliness,
            "overall_quality_score": overall_score,
            "dimension_breakdowns": {
                "completeness": {
                    "null_username_pct": round((missing_username / max(total_events, 1)) * 100, 2),
                    "null_asset_pct": round((missing_asset / max(total_events, 1)) * 100, 2),
                    "null_port_pct": round((missing_port / max(total_events, 1)) * 100, 2)
                },
                "validity": {"schema_errors_quarantined": total_quarantined - duplicate_records},
                "uniqueness": {"duplicate_count": duplicate_records, "duplicate_rate_pct": round((duplicate_records / max(total_records, 1)) * 100, 2)},
                "consistency": {"conforming_records_pct": consistency},
                "timeliness": {"avg_latency_hours": avg_latency}
            },
            "column_missing_counts": column_missing_counts,
            "dimension_formulas": {
                "completeness": "Non-null checks across username, asset_id, port, and IP fields divided by total field checks",
                "validity": "Accepted valid events / (Accepted events + Quarantined invalid records) × 100",
                "uniqueness": "(Total records - Duplicate rejected records) / Total records × 100",
                "consistency": "Events matching standard categories & severities / Total accepted events × 100",
                "timeliness": "100 - min(average event latency in hours / 10, 40)",
                "overall": "0.25×Completeness + 0.25×Validity + 0.20×Uniqueness + 0.15×Consistency + 0.15×Timeliness"
            },
            "quality_issues": quality_issues
        }

    @staticmethod
    def get_batch_trends(db: Session) -> list[dict]:
        """Returns quality performance over recent ingestion batches."""
        batches = db.query(IngestionBatch).order_by(IngestionBatch.created_at.desc()).limit(10).all()
        return [
            {
                "batch_id": b.batch_id,
                "filename": b.filename,
                "total_records": b.total_records,
                "accepted_records": b.accepted_records,
                "rejected_records": b.rejected_records,
                "duplicate_records": b.duplicate_records,
                "completeness_score": b.completeness_score,
                "status": b.validation_status,
                "created_at": b.created_at.isoformat()
            }
            for b in reversed(batches)
        ]

    @staticmethod
    def export_quarantined_csv(db: Session) -> str:
        records = db.query(QuarantinedRecord).order_by(QuarantinedRecord.quarantined_at.desc()).all()
        rows = [{
            "id": q.id,
            "batch_id": q.batch_id,
            "row_index": q.row_index,
            "reason": q.reason,
            "validation_errors": str(q.validation_errors or ""),
            "raw_record": q.raw_record,
            "quarantined_at": q.quarantined_at.isoformat() if q.quarantined_at else ""
        } for q in records]
        return pd.DataFrame(rows).to_csv(index=False)
