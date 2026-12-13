import io
import json
import uuid
from datetime import datetime, timezone
import pandas as pd
from sqlalchemy.orm import Session
from app.models.entities import (
    DataSource, IngestionBatch, QuarantinedRecord, SecurityEvent, Asset, AuditLog
)

class IngestionService:
    @staticmethod
    def inspect_file(file_bytes: bytes, filename: str) -> dict:
        """Inspect a CSV/JSON upload and return a JSON-safe preview."""
        import math
        from datetime import date

        def make_json_safe(value):
            """Convert pandas/numpy missing or non-finite values to JSON-safe values."""
            if isinstance(value, dict):
                return {str(key): make_json_safe(item) for key, item in value.items()}

            if isinstance(value, (list, tuple)):
                return [make_json_safe(item) for item in value]

            if value is None or value is pd.NA or value is pd.NaT:
                return None

            # Convert numpy scalar types (for example np.int64 / np.float64)
            # into their native Python equivalents before JSON serialization.
            if hasattr(value, "item") and not isinstance(value, (str, bytes)):
                try:
                    value = value.item()
                except (ValueError, TypeError):
                    pass

            if isinstance(value, float) and not math.isfinite(value):
                return None

            if isinstance(value, (pd.Timestamp, datetime, date)):
                return value.isoformat()

            # Covers pd.NA-like scalar values while avoiding array truth-value errors.
            try:
                missing = pd.isna(value)
                if isinstance(missing, bool) and missing:
                    return None
            except (TypeError, ValueError):
                pass

            return value

        try:
            if not file_bytes:
                raise ValueError("The uploaded file is empty.")

            if filename.lower().endswith(".json"):
                data = json.loads(file_bytes.decode("utf-8-sig"))
                if isinstance(data, dict):
                    data = [data]
                if not isinstance(data, list):
                    raise ValueError("JSON file must contain an object or a list of objects.")
                df = pd.DataFrame(data)
            elif filename.lower().endswith(".csv"):
                df = pd.read_csv(io.BytesIO(file_bytes), encoding="utf-8-sig")
            else:
                raise ValueError("Unsupported file type. Please upload a CSV or JSON file.")

            columns_detected = [str(column) for column in df.columns]
            dtypes = {
                str(column): str(dtype)
                for column, dtype in df.dtypes.items()
            }

            # DataFrame.to_dict() preserves pandas NaN values. Convert the
            # preview recursively so FastAPI can serialize missing values as null.
            preview_records = df.head(5).to_dict(orient="records")
            preview = make_json_safe(preview_records)

            return {
                "filename": filename,
                "detected_rows": int(len(df)),
                "columns": columns_detected,
                "data_types": dtypes,
                "preview": preview,
                "suggested_mapping": IngestionService._suggest_mapping(columns_detected),
            }
        except Exception as e:
            raise ValueError(f"Failed to inspect file: {str(e)}") from e

    @staticmethod
    def _suggest_mapping(cols: list[str]) -> dict[str, str]:
        mapping = {}
        cols_lower = {c.lower(): c for c in cols}
        
        target_fields = {
            "event_id": ["event_id", "id", "log_id", "record_id"],
            "timestamp": ["timestamp", "time", "event_time", "date", "@timestamp", "log_time", "created_at"],
            "event_type": ["event_type", "type", "event_name", "action", "activity", "activity_name"],
            "category": ["category", "event_category", "log_type"],
            "severity": ["severity", "level", "priority", "threat_level", "severity_level"],
            "username": ["username", "user", "account", "user_id", "src_user", "user_name"],
            "source_ip": ["source_ip", "src_ip", "client_ip", "ip", "src_host", "src_addr"],
            "dest_ip": ["dest_ip", "dst_ip", "target_ip", "server_ip", "dst_addr"],
            "port": ["port", "dest_port", "dst_port", "service_port", "svc_port"],
            "action_taken": ["action_taken", "status", "result", "outcome"],
            "asset_id": ["asset_id", "host", "hostname", "device_id", "device_name", "host_name"]
        }
        
        for target, aliases in target_fields.items():
            for alias in aliases:
                if alias in cols_lower:
                    mapping[target] = cols_lower[alias]
                    break
        return mapping

    @staticmethod
    def process_and_ingest(
        db: Session,
        file_bytes: bytes,
        filename: str,
        source_name: str = "Enterprise Auth & Network Ingestion",
        column_mapping: dict = None
    ) -> dict:
        """Parses, validates, normalizes, detects duplicates, stores events and quarantines bad rows."""
        batch_id = f"BATCH-{uuid.uuid4().hex[:8].upper()}"
        
        # Ensure DataSource exists
        data_source = db.query(DataSource).filter(DataSource.name == source_name).first()
        if not data_source:
            data_source = DataSource(
                name=source_name,
                source_type="Hybrid Security Feed",
                format="JSON" if filename.endswith(".json") else "CSV",
                status="Operational",
                total_records=0
            )
            db.add(data_source)
            db.commit()
            db.refresh(data_source)

        try:
            if filename.endswith(".json"):
                raw_data = json.loads(file_bytes.decode("utf-8"))
                if isinstance(raw_data, dict):
                    raw_data = [raw_data]
                df = pd.DataFrame(raw_data)
            else:
                df = pd.read_csv(io.BytesIO(file_bytes))
        except Exception as e:
            raise ValueError(f"Corrupted or unreadable file format: {str(e)}")

        total_rows = len(df)
        if column_mapping:
            rename_dict = {orig: target for target, orig in column_mapping.items() if orig in df.columns}
            df = df.rename(columns=rename_dict)
            # Collapse any duplicate columns created by mapping
            df = df.loc[:, ~df.columns.duplicated()]

        accepted_count = 0
        rejected_count = 0
        duplicate_count = 0
        quarantined_records = []
        events_to_insert = []
        
        # Existing event IDs to prevent duplicate insertion
        existing_event_ids = {e[0] for e in db.query(SecurityEvent.event_id).all()}
        seen_batch_ids = set()

        for idx, row in df.iterrows():
            row_dict = row.to_dict()
            validation_errors = []

            # 1. Check duplicate
            event_id = str(row_dict.get("event_id") or f"EVT-{batch_id}-{idx:04d}")
            if event_id in existing_event_ids or event_id in seen_batch_ids:
                duplicate_count += 1
                rejected_count += 1
                quarantined_records.append(QuarantinedRecord(
                    batch_id=batch_id,
                    row_index=idx,
                    raw_record=json.dumps(row_dict, default=str),
                    reason="Duplicate Event ID detected",
                    validation_errors={"duplicate_id": event_id}
                ))
                continue
            seen_batch_ids.add(event_id)

            # 2. Validate timestamp
            raw_ts = row_dict.get("timestamp")
            parsed_timestamp = None
            if pd.isna(raw_ts) or not raw_ts:
                validation_errors.append("Missing required field 'timestamp'")
            else:
                try:
                    parsed_timestamp = pd.to_datetime(raw_ts).to_pydatetime()
                    if parsed_timestamp.tzinfo is None:
                        parsed_timestamp = parsed_timestamp.replace(tzinfo=timezone.utc)
                except Exception:
                    validation_errors.append(f"Invalid timestamp format: '{raw_ts}'")

            # 3. Validate event_type
            event_type = row_dict.get("event_type")
            if pd.isna(event_type) or not str(event_type).strip():
                validation_errors.append("Missing required field 'event_type'")
            else:
                event_type = str(event_type).strip()

            # 4. Validate port data type if provided
            raw_port = row_dict.get("port")
            parsed_port = None
            if raw_port is not None and not pd.isna(raw_port) and str(raw_port).strip() != "":
                try:
                    parsed_port = int(float(raw_port))
                    if parsed_port < 0 or parsed_port > 65535:
                        validation_errors.append(f"Port out of valid range (0-65535): '{raw_port}'")
                except Exception:
                    validation_errors.append(f"Invalid integer data type for 'port': '{raw_port}'")

            # If errors, quarantine
            if validation_errors:
                rejected_count += 1
                quarantined_records.append(QuarantinedRecord(
                    batch_id=batch_id,
                    row_index=idx,
                    raw_record=json.dumps(row_dict, default=str),
                    reason="Schema validation failed",
                    validation_errors={"errors": validation_errors}
                ))
                continue

            # Normalized values
            severity = str(row_dict.get("severity", "Low")).capitalize()
            if severity not in ["Low", "Medium", "High", "Critical"]:
                severity = "Low"
            
            sev_score_map = {"Low": 1.0, "Medium": 2.0, "High": 3.0, "Critical": 4.0}
            severity_score = sev_score_map.get(severity, 1.0)
            
            category = str(row_dict.get("category", "Authentication"))
            action_taken = str(row_dict.get("action_taken", "Logged"))
            
            username = None if pd.isna(row_dict.get("username")) else str(row_dict.get("username")).strip()
            source_ip = None if pd.isna(row_dict.get("source_ip")) else str(row_dict.get("source_ip")).strip()
            dest_ip = None if pd.isna(row_dict.get("dest_ip")) else str(row_dict.get("dest_ip")).strip()
            asset_id = None if pd.isna(row_dict.get("asset_id")) else str(row_dict.get("asset_id")).strip()
            
            port = parsed_port

            is_suspicious = bool(
                severity in ["High", "Critical"] or 
                "failed" in event_type.lower() or 
                "exploit" in event_type.lower() or 
                "scan" in event_type.lower() or 
                row_dict.get("is_suspicious", False)
            )

            # Auto-ensure asset exists if mentioned
            if asset_id:
                asset_obj = db.query(Asset).filter(Asset.asset_id == asset_id).first()
                if not asset_obj:
                    new_asset = Asset(
                        asset_id=asset_id,
                        name=f"Host-{asset_id}",
                        ip_address=dest_ip or source_ip or "192.168.1.100",
                        asset_type="Server" if "SRV" in asset_id or "DC" in asset_id else "Workstation",
                        department="Enterprise IT",
                        criticality="Critical" if "DC" in asset_id else "High" if "SRV" in asset_id else "Medium",
                        criticality_weight=1.5 if "DC" in asset_id else 1.25 if "SRV" in asset_id else 1.0
                    )
                    db.add(new_asset)

            event = SecurityEvent(
                event_id=event_id,
                batch_id=batch_id,
                timestamp=parsed_timestamp,
                source_ip=source_ip,
                dest_ip=dest_ip,
                port=port,
                protocol=str(row_dict.get("protocol", "TCP")),
                username=username,
                event_type=event_type,
                category=category,
                severity=severity,
                severity_score=severity_score,
                action_taken=action_taken,
                is_suspicious=is_suspicious,
                asset_id=asset_id,
                raw_payload=row_dict
            )
            events_to_insert.append(event)
            accepted_count += 1

        completeness_pct = round((accepted_count / max(total_rows, 1)) * 100.0, 2)
        
        # Save batch
        batch = IngestionBatch(
            batch_id=batch_id,
            data_source_id=data_source.id,
            filename=filename,
            file_format="JSON" if filename.endswith(".json") else "CSV",
            total_records=total_rows,
            accepted_records=accepted_count,
            rejected_records=rejected_count,
            duplicate_records=duplicate_count,
            completeness_score=completeness_pct,
            validation_status="Completed" if rejected_count == 0 else "Completed with Quarantine",
            error_summary=f"Accepted: {accepted_count}, Quarantined: {rejected_count}, Duplicates: {duplicate_count}"
        )
        db.add(batch)
        db.flush()

        if quarantined_records:
            db.bulk_save_objects(quarantined_records)
        if events_to_insert:
            db.bulk_save_objects(events_to_insert)

        # Update data source stats
        data_source.total_records = (data_source.total_records or 0) + accepted_count
        data_source.last_sync = datetime.now(timezone.utc)
        
        # Record Audit Log
        audit = AuditLog(
            action="BATCH_INGESTION",
            entity_type="IngestionBatch",
            entity_id=batch_id,
            user_email="ingestion_pipeline@sentineliq.internal",
            details={
                "filename": filename,
                "total": total_rows,
                "accepted": accepted_count,
                "quarantined": rejected_count,
                "duplicates": duplicate_count
            }
        )
        db.add(audit)
        db.commit()

        return {
            "batch_id": batch_id,
            "filename": filename,
            "total_records": total_rows,
            "accepted_records": accepted_count,
            "rejected_records": rejected_count,
            "duplicate_records": duplicate_count,
            "completeness_score": completeness_pct,
            "status": "Success"
        }
