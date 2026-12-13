import uuid
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.entities import SecurityEvent, Correlation

class CorrelationEngine:
    @staticmethod
    def run_correlations(db: Session) -> dict:
        """Analyzes event clusters across temporal proximity, shared identity, IP, and multi-stage tactics."""
        events = db.query(SecurityEvent).order_by(SecurityEvent.timestamp.asc()).all()
        if len(events) < 2:
            return {"new_correlations": 0, "message": "Need at least 2 events for correlation"}

        existing_primary_keys = {c.primary_identifier + c.correlation_type for c in db.query(Correlation).all()}
        new_correlations = []

        # 1. Correlate by IP Address (Temporal Proximity & Activity Clustering)
        ip_clusters = {}
        for e in events:
            if e.source_ip:
                ip_clusters.setdefault(e.source_ip, []).append(e)

        for ip, cluster in ip_clusters.items():
            if len(cluster) >= 2:
                dedup_key = f"{ip}IP_CLUSTER"
                if dedup_key not in existing_primary_keys:
                    cluster_ev_ids = [e.event_id for e in cluster]
                    time_span = int(abs((cluster[-1].timestamp - cluster[0].timestamp).total_seconds())) if cluster[-1].timestamp and cluster[0].timestamp else 0
                    
                    # Compute confidence based on event variety and severity
                    unique_types = len({e.event_type for e in cluster})
                    has_suspicious = any(e.is_suspicious for e in cluster)
                    confidence = 0.85 if has_suspicious and unique_types > 1 else 0.70
                    strength = "High" if confidence >= 0.8 else "Moderate"

                    event_summary = ", ".join([f"{e.event_type} ({e.timestamp.strftime('%H:%M:%S') if e.timestamp else 'N/A'})" for e in cluster[:4]])
                    corr = Correlation(
                        correlation_id=f"CORR-{uuid.uuid4().hex[:8].upper()}",
                        correlation_type="IP_TEMPORAL_CLUSTER",
                        primary_identifier=ip,
                        event_ids=cluster_ev_ids,
                        event_count=len(cluster),
                        confidence_score=confidence,
                        evidence_strength=strength,
                        explanation=f"Observed {len(cluster)} coordinated activities from Source IP {ip} over {time_span} seconds. Sequence: {event_summary}",
                        time_span_seconds=time_span,
                        analyst_status="Pending Review"
                    )
                    new_correlations.append(corr)
                    existing_primary_keys.add(dedup_key)

        # 2. Correlate by User Account (Identity Pivoting / Credential Attack)
        user_clusters = {}
        for e in events:
            if e.username and e.username.lower() not in ["none", "system", "n/a", "unassigned"]:
                user_clusters.setdefault(e.username, []).append(e)

        for user, cluster in user_clusters.items():
            if len(cluster) >= 3:
                dedup_key = f"{user}USER_PIVOT"
                if dedup_key not in existing_primary_keys:
                    cluster_ev_ids = [e.event_id for e in cluster]
                    assets_touched = list({e.asset_id for e in cluster if e.asset_id})
                    time_span = int(abs((cluster[-1].timestamp - cluster[0].timestamp).total_seconds())) if cluster[-1].timestamp and cluster[0].timestamp else 0
                    
                    confidence = 0.90 if len(assets_touched) > 1 else 0.75
                    strength = "High" if len(assets_touched) > 1 else "Moderate"
                    asset_str = ", ".join(assets_touched) if assets_touched else "Local Host"

                    corr = Correlation(
                        correlation_id=f"CORR-{uuid.uuid4().hex[:8].upper()}",
                        correlation_type="USER_IDENTITY_PIVOT",
                        primary_identifier=user,
                        event_ids=cluster_ev_ids,
                        event_count=len(cluster),
                        confidence_score=confidence,
                        evidence_strength=strength,
                        explanation=f"User identity '{user}' linked across {len(cluster)} distinct actions spanning assets: [{asset_str}] within {time_span}s.",
                        time_span_seconds=time_span,
                        analyst_status="Pending Review"
                    )
                    new_correlations.append(corr)
                    existing_primary_keys.add(dedup_key)

        # 3. Multi-Stage Attack Pattern: Recon -> Exploitation -> Action
        types_in_stream = [e.event_type.lower() for e in events]
        has_recon = any("scan" in t or "probe" in t for t in types_in_stream)
        has_auth = any("failed" in t or "brute" in t for t in types_in_stream)
        has_exploit = any("exploit" in t or "privilege" in t or "cve" in t or "malware" in t for t in types_in_stream)

        if has_recon and has_auth and has_exploit:
            dedup_key = "MULTI_STAGE_KILLCHAIN"
            if dedup_key not in existing_primary_keys:
                key_events = [e.event_id for e in events if e.is_suspicious][:6]
                corr = Correlation(
                    correlation_id=f"CORR-{uuid.uuid4().hex[:8].upper()}",
                    correlation_type="MULTI_STAGE_KILLCHAIN",
                    primary_identifier="Multi-Stage Kill Chain",
                    event_ids=key_events,
                    event_count=len(key_events),
                    confidence_score=0.94,
                    evidence_strength="High",
                    explanation="Coordinated Cyber Kill Chain progression identified: Initial Reconnaissance followed by Credential Access and System Exploitation.",
                    time_span_seconds=3600,
                    analyst_status="Pending Review"
                )
                new_correlations.append(corr)
                existing_primary_keys.add(dedup_key)

        if new_correlations:
            db.bulk_save_objects(new_correlations)
            db.commit()

        return {"new_correlations": len(new_correlations)}

    @staticmethod
    def update_feedback(db: Session, correlation_id: str, status: str) -> bool:
        """Allows analyst to mark correlation as Confirmed, Rejected, or Pending Review."""
        corr = db.query(Correlation).filter(Correlation.correlation_id == correlation_id).first()
        if not corr:
            return False
        corr.analyst_status = status
        db.commit()
        return True
