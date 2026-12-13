from datetime import datetime, timedelta, timezone
import json
import numpy as np
from sqlalchemy.orm import Session
from sklearn.ensemble import IsolationForest
from app.models.entities import (
    SecurityEvent, DetectionRule, Detection, AnomalyRecord, ThreatIndicator, Asset
)

class DetectionEngine:
    @staticmethod
    def run_all_detections(db: Session) -> dict:
        """Executes both deterministic rules and machine-learning anomaly detection."""
        rule_results = DetectionEngine.run_rule_detections(db)
        ml_results = DetectionEngine.run_ml_anomaly_detection(db)
        return {
            "rule_detections_count": rule_results["new_detections"],
            "anomalies_detected_count": ml_results["anomalies_detected"],
            "model_status": ml_results["status"]
        }

    @staticmethod
    def run_rule_detections(db: Session) -> dict:
        """Evaluates active detection rules against the event database."""
        rules = db.query(DetectionRule).filter(DetectionRule.is_active == True).all()
        events = db.query(SecurityEvent).order_by(SecurityEvent.timestamp.asc()).all()

        new_detections_count = 0
        existing_det_codes = {d.rule_code + str(d.affected_user or '') + str(d.affected_asset or '') for d in db.query(Detection).all()}

        # 1. Rule Evaluation: Group by user & IP & asset
        for rule in rules:
            if "BRUTE_FORCE" in rule.rule_code:
                # Detect >= threshold failed logins for a user within time_window_mins
                user_failures = {}
                for e in events:
                    if "failed" in e.event_type.lower() or "failure" in e.event_type.lower():
                        user = e.username or "unknown_user"
                        user_failures.setdefault(user, []).append(e)

                for user, user_events in user_failures.items():
                    if len(user_events) >= rule.threshold:
                        dedup_key = f"{rule.rule_code}{user}"
                        if dedup_key not in existing_det_codes:
                            ev_ids = [e.event_id for e in user_events[-rule.threshold:]]
                            detection = Detection(
                                rule_id=rule.id,
                                rule_name=rule.name,
                                rule_code=rule.rule_code,
                                severity=rule.severity,
                                evidence_event_ids=ev_ids,
                                affected_user=user,
                                affected_ip=user_events[0].source_ip,
                                affected_asset=user_events[0].asset_id,
                                explanation=f"User '{user}' incurred {len(user_events)} failed authentication attempts, exceeding rule threshold of {rule.threshold}.",
                                recommended_investigation=rule.recommended_action or "Verify user IP geolocation, reset credentials, and inspect authentication logs for credential stuffing.",
                                feedback_status="Pending Review"
                            )
                            db.add(detection)
                            existing_det_codes.add(dedup_key)
                            new_detections_count += 1

            elif "LOGIN_AFTER_FAIL" in rule.rule_code:
                # Check for successful login following failed attempts
                user_sequence = {}
                for e in events:
                    if e.username:
                        user_sequence.setdefault(e.username, []).append(e)
                
                for user, u_events in user_sequence.items():
                    consecutive_fails = 0
                    for ev in u_events:
                        if "failed" in ev.event_type.lower():
                            consecutive_fails += 1
                        elif "success" in ev.event_type.lower() and consecutive_fails >= 2:
                            dedup_key = f"{rule.rule_code}{user}"
                            if dedup_key not in existing_det_codes:
                                detection = Detection(
                                    rule_id=rule.id,
                                    rule_name=rule.name,
                                    rule_code=rule.rule_code,
                                    severity=rule.severity,
                                    evidence_event_ids=[ev.event_id],
                                    affected_user=user,
                                    affected_ip=ev.source_ip,
                                    affected_asset=ev.asset_id,
                                    explanation=f"Successful login for user '{user}' occurred immediately following {consecutive_fails} failed login attempts.",
                                    recommended_investigation="Validate whether MFA was satisfied and check if the IP matches the user's habitual work profile.",
                                    feedback_status="Pending Review"
                                )
                                db.add(detection)
                                existing_det_codes.add(dedup_key)
                                new_detections_count += 1
                            break

            elif "IOC_MATCH" in rule.rule_code:
                # Match against Threat Indicators
                indicators = {t.indicator_value: t for t in db.query(ThreatIndicator).filter(ThreatIndicator.is_active == True).all()}
                for e in events:
                    matched_ioc = None
                    if e.source_ip in indicators:
                        matched_ioc = indicators[e.source_ip]
                    elif e.dest_ip in indicators:
                        matched_ioc = indicators[e.dest_ip]
                    
                    if matched_ioc:
                        dedup_key = f"{rule.rule_code}{matched_ioc.indicator_value}"
                        if dedup_key not in existing_det_codes:
                            detection = Detection(
                                rule_id=rule.id,
                                rule_name=rule.name,
                                rule_code=rule.rule_code,
                                severity="Critical",
                                evidence_event_ids=[e.event_id],
                                affected_ip=matched_ioc.indicator_value,
                                affected_asset=e.asset_id,
                                affected_user=e.username,
                                explanation=f"Observed network traffic matching verified Threat Intelligence IOC: {matched_ioc.indicator_value} ({matched_ioc.threat_type}, confidence {matched_ioc.confidence}%).",
                                recommended_investigation="Immediately quarantine host at the firewall boundary and capture memory triage image.",
                                feedback_status="Pending Review"
                            )
                            db.add(detection)
                            existing_det_codes.add(dedup_key)
                            new_detections_count += 1

            elif "HIGH_RISK_ASSET" in rule.rule_code:
                # Check critical assets experiencing suspicious activity
                critical_assets = {a.asset_id for a in db.query(Asset).filter(Asset.criticality == "Critical").all()}
                asset_events = {}
                for e in events:
                    if e.asset_id in critical_assets and e.is_suspicious:
                        asset_events.setdefault(e.asset_id, []).append(e)

                for asset_id, a_events in asset_events.items():
                    if len(a_events) >= rule.threshold:
                        dedup_key = f"{rule.rule_code}{asset_id}"
                        if dedup_key not in existing_det_codes:
                            detection = Detection(
                                rule_id=rule.id,
                                rule_name=rule.name,
                                rule_code=rule.rule_code,
                                severity="Critical",
                                evidence_event_ids=[ev.event_id for ev in a_events[:5]],
                                affected_asset=asset_id,
                                explanation=f"Critical Enterprise Asset '{asset_id}' encountered {len(a_events)} suspicious events within monitoring scope.",
                                recommended_investigation="Review host process execution logs and isolate asset if unauthorized lateral movement is indicated.",
                                feedback_status="Pending Review"
                            )
                            db.add(detection)
                            existing_det_codes.add(dedup_key)
                            new_detections_count += 1

        db.commit()
        return {"new_detections": new_detections_count}

    @staticmethod
    def run_ml_anomaly_detection(db: Session) -> dict:
        """Applies Scikit-Learn Isolation Forest on engineered feature matrices."""
        events = db.query(SecurityEvent).all()
        if len(events) < 5:
            return {"status": "Insufficient data (minimum 5 events required for Isolation Forest)", "anomalies_detected": 0}

        # Feature matrix extraction
        # Features: [hour_of_day, port, severity_score, is_failed_auth, is_external_ip]
        feature_rows = []
        event_map = []

        for e in events:
            hour = e.timestamp.hour if e.timestamp else 12
            port = float(e.port) if e.port is not None else 80.0
            sev = float(e.severity_score) if e.severity_score is not None else 1.0
            is_failed = 1.0 if "failed" in (e.event_type or "").lower() else 0.0
            
            # External IP detection
            src_ip = e.source_ip or ""
            is_external = 1.0 if not (src_ip.startswith("10.") or src_ip.startswith("192.168.") or src_ip.startswith("172.16.") or src_ip.startswith("127.")) else 0.0

            feature_rows.append([hour, port, sev, is_failed, is_external])
            event_map.append(e)

        X = np.array(feature_rows)

        # Fit Isolation Forest
        contamination_rate = min(0.15, max(0.05, 5.0 / len(events)))
        clf = IsolationForest(
            n_estimators=100,
            contamination=contamination_rate,
            random_state=42
        )
        clf.fit(X)

        # Anomaly scoring: clf.decision_function gives continuous score (lower is more anomalous)
        decision_scores = clf.decision_function(X)
        predictions = clf.predict(X) # -1 for outlier, 1 for inlier

        # Clear existing anomaly records to ensure freshness
        db.query(AnomalyRecord).delete()

        min_score = float(np.min(decision_scores))
        max_score = float(np.max(decision_scores))
        score_range = max(max_score - min_score, 0.001)

        anomalies_count = 0
        records_to_insert = []

        for i, pred in enumerate(predictions):
            if pred == -1: # Outlier detected
                e = event_map[i]
                raw_score = float(decision_scores[i])
                
                # Invert and normalize to 0 - 100 (where 100 = most anomalous)
                norm_score = round(((max_score - raw_score) / score_range) * 100.0, 1)
                
                features_dict = {
                    "hour": int(X[i][0]),
                    "port": int(X[i][1]),
                    "severity_score": float(X[i][2]),
                    "is_failed_auth": bool(X[i][3]),
                    "is_external_ip": bool(X[i][4])
                }

                # Generate explainable narrative
                explanation_points = []
                if X[i][0] < 6 or X[i][0] > 22:
                    explanation_points.append(f"Unusual temporal activity during off-hours ({int(X[i][0]):02d}:00)")
                if X[i][1] not in [80, 443, 22, 53, 3389]:
                    explanation_points.append(f"Anomalous destination port ({int(X[i][1])})")
                if X[i][2] >= 3.0:
                    explanation_points.append("Elevated security severity score")
                if X[i][3] == 1.0:
                    explanation_points.append("Authentication failure signature")
                if X[i][4] == 1.0:
                    explanation_points.append("Untrusted external source IP")

                explanation = "; ".join(explanation_points) if explanation_points else "Multivariate outlier deviation from baseline cluster."

                rec = AnomalyRecord(
                    event_id=e.event_id,
                    anomaly_score=round(raw_score, 4),
                    normalized_score=norm_score,
                    is_outlier=True,
                    features_json=features_dict,
                    explanation=f"Isolation Forest flagged event {e.event_id} (Score: {norm_score}/100). Key contributing signals: {explanation}"
                )
                records_to_insert.append(rec)
                anomalies_count += 1

        db.bulk_save_objects(records_to_insert)
        db.commit()

        return {
            "status": "Trained and Evaluated Isolation Forest",
            "evaluated_events": len(events),
            "anomalies_detected": anomalies_count,
            "contamination_parameter": contamination_rate
        }
