from datetime import datetime, timezone
import html
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session

from app.models.entities import (
    SecurityEvent, Asset, Vulnerability, AssetVulnerability,
    Detection, AnomalyRecord, Correlation, Incident, IncidentEvent,
    AnalystFeedback, IngestionBatch, QuarantinedRecord
)
from app.services.data_quality_service import DataQualityService
from app.services.eda_service import EdaService


class AdvancedAnalyticsService:
    """
    Strictly read-only Data Analytics & Statistical Profiling service.
    Reads existing SentinelIQ cybersecurity tables without modifying original records.
    """

    @staticmethod
    def get_advanced_eda(
        db: Session,
        rolling_window: int = 7,
        z_threshold: float = 2.5,
        outlier_field: str = "user_event_count",
        period_a_start: str | None = None,
        period_a_end: str | None = None,
        period_b_start: str | None = None,
        period_b_end: str | None = None,
    ) -> dict:
        events = db.query(SecurityEvent).order_by(SecurityEvent.timestamp.asc()).all()
        assets = {a.asset_id: a for a in db.query(Asset).all()}
        vulns = {v.cve_id: v for v in db.query(Vulnerability).all()}
        asset_vulns = db.query(AssetVulnerability).all()
        incidents = db.query(Incident).all()
        anomaly_count = db.query(AnomalyRecord).filter(AnomalyRecord.is_outlier == True).count()

        asset_max_cvss = {}
        for av in asset_vulns:
            v = vulns.get(av.cve_id)
            if v:
                asset_max_cvss[av.asset_id] = max(asset_max_cvss.get(av.asset_id, 0.0), float(v.cvss_score or 0.0))

        if not events:
            return {
                "total_events": 0,
                "period_comparison": {
                    "sufficient_data": False,
                    "message": "No security events available yet for period-over-period comparison."
                },
                "moving_average": {
                    "sufficient_data": False,
                    "window": rolling_window,
                    "series": []
                },
                "correlation_matrix": {
                    "sufficient_data": False,
                    "features": [],
                    "matrix": [],
                    "note": "Insufficient records for Pearson correlation."
                },
                "statistical_outliers": {
                    "field": outlier_field,
                    "z_threshold": z_threshold,
                    "total_analyzed": 0,
                    "normal_count": 0,
                    "outlier_count": 0,
                    "outlier_pct": 0.0,
                    "iqr_stats": {},
                    "records": [],
                    "isolation_forest_outliers": anomaly_count,
                    "comparison_note": "Z-Score and IQR evaluate single-variable deviations from mean/quartiles, whereas Isolation Forest isolates multivariate combinations across 5 features.",
                    "security_note": "In security analytics, statistical outliers represent potential high-risk targets or automated scanners and must be investigated rather than dropped."
                }
            }

        rows = []
        for e in events:
            asset_obj = assets.get(e.asset_id) if e.asset_id else None
            crit_weight = float(asset_obj.criticality_weight) if asset_obj and asset_obj.criticality_weight else 1.0
            max_cvss = asset_max_cvss.get(e.asset_id, 0.0) if e.asset_id else 0.0
            ts = e.timestamp
            if ts and ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            rows.append({
                "event_id": e.event_id,
                "timestamp": ts,
                "date": ts.strftime("%Y-%m-%d") if ts else "Unknown",
                "username": e.username or "Unassigned",
                "asset_id": e.asset_id or "Unassigned",
                "event_type": e.event_type or "",
                "severity": e.severity or "Low",
                "severity_score": float(e.severity_score or 1.0),
                "port": float(e.port) if e.port is not None else 0.0,
                "hour": float(ts.hour) if ts else 12.0,
                "is_suspicious": 1.0 if e.is_suspicious else 0.0,
                "is_failed_auth": 1.0 if "failed" in (e.event_type or "").lower() else 0.0,
                "asset_criticality_weight": crit_weight,
                "asset_max_cvss": max_cvss,
            })

        df = pd.DataFrame(rows).sort_values("timestamp").reset_index(drop=True)

        # 1. Period-over-Period Comparison (custom dates OR automatic chronological 50/50 split)
        period_comparison = AdvancedAnalyticsService._compute_period_comparison(
            df, incidents, assets, period_a_start, period_a_end, period_b_start, period_b_end
        )

        # 2. Moving Average (Configurable rolling window, default 7)
        moving_average = AdvancedAnalyticsService._compute_moving_average(df, rolling_window)

        # 3. Pearson Correlation Matrix (excluding IDs)
        correlation_matrix = AdvancedAnalyticsService._compute_correlation_matrix(df)

        # 4. Classical Statistical Outliers (Z-Score & IQR)
        statistical_outliers = AdvancedAnalyticsService._compute_statistical_outliers(
            df, z_threshold=z_threshold, field=outlier_field, isolation_forest_count=anomaly_count
        )

        return {
            "total_events": len(df),
            "period_comparison": period_comparison,
            "moving_average": moving_average,
            "correlation_matrix": correlation_matrix,
            "statistical_outliers": statistical_outliers
        }

    @staticmethod
    def _compute_period_comparison(
        df: pd.DataFrame,
        incidents: list,
        assets: dict,
        a_start: str | None = None,
        a_end: str | None = None,
        b_start: str | None = None,
        b_end: str | None = None,
    ) -> dict:
        n = len(df)
        using_custom = bool(a_start and a_end and b_start and b_end)

        if using_custom:
            pa_s = pd.to_datetime(a_start, utc=True)
            pa_e = pd.to_datetime(a_end, utc=True) + pd.Timedelta(days=1)
            pb_s = pd.to_datetime(b_start, utc=True)
            pb_e = pd.to_datetime(b_end, utc=True) + pd.Timedelta(days=1)

            prev_df = df[(df["timestamp"] >= pa_s) & (df["timestamp"] < pa_e)]
            curr_df = df[(df["timestamp"] >= pb_s) & (df["timestamp"] < pb_e)]
            basis = f"Custom date windows: Period A ({a_start} to {a_end}) vs. Period B ({b_start} to {b_end})"
        else:
            if n < 4:
                return {
                    "sufficient_data": False,
                    "message": f"Only {n} events recorded; at least 4 chronological events are needed to compare two periods."
                }
            mid = n // 2
            prev_df = df.iloc[:mid]
            curr_df = df.iloc[mid:]
            basis = "Automatic chronological split: Earlier 50% of events vs. Most Recent 50% of events"

        def calc_metrics(sub: pd.DataFrame, start_bound=None, end_bound=None) -> dict:
            total = len(sub)
            suspicious = int(sub["is_suspicious"].sum()) if total > 0 else 0
            failed_auth = int(sub["is_failed_auth"].sum()) if total > 0 else 0
            high_crit = int((sub["severity_score"] >= 3.0).sum()) if total > 0 else 0
            avg_sev = round(float(sub["severity_score"].mean()), 2) if total > 0 else 0.0
            high_risk_assets = int(sub[sub["severity_score"] >= 3.0]["asset_id"].nunique()) if total > 0 else 0

            # Count incidents created in window
            inc_count = 0
            s_ts = start_bound or (sub["timestamp"].min() if total > 0 else None)
            e_ts = end_bound or (sub["timestamp"].max() if total > 0 else None)
            if s_ts is not None and e_ts is not None:
                for inc in incidents:
                    if inc.created_at:
                        its = inc.created_at if inc.created_at.tzinfo else inc.created_at.replace(tzinfo=timezone.utc)
                        if s_ts <= its <= e_ts:
                            inc_count += 1

            return {
                "total_events": total,
                "suspicious_events": suspicious,
                "failed_logins": failed_auth,
                "high_critical_events": high_crit,
                "high_risk_assets": high_risk_assets,
                "incidents_count": inc_count,
                "avg_severity_score": avg_sev,
                "window_start": sub["timestamp"].min().isoformat() if total > 0 else (start_bound.isoformat() if start_bound else None),
                "window_end": sub["timestamp"].max().isoformat() if total > 0 else (end_bound.isoformat() if end_bound else None)
            }

        prev_m = calc_metrics(prev_df, pd.to_datetime(a_start, utc=True) if using_custom else None, pd.to_datetime(a_end, utc=True) + pd.Timedelta(days=1) if using_custom else None)
        curr_m = calc_metrics(curr_df, pd.to_datetime(b_start, utc=True) if using_custom else None, pd.to_datetime(b_end, utc=True) + pd.Timedelta(days=1) if using_custom else None)

        def pct_delta(curr_val: float, prev_val: float) -> float | None:
            if prev_val == 0:
                return None
            return round(((curr_val - prev_val) / prev_val) * 100.0, 1)

        metric_defs = [
            ("Total Security Events", "total_events"),
            ("Failed Login Attempts", "failed_logins"),
            ("High / Critical Events", "high_critical_events"),
            ("Suspicious Events", "suspicious_events"),
            ("High-Risk Assets Touched", "high_risk_assets"),
            ("Incidents Created", "incidents_count"),
            ("Mean Severity Score", "avg_severity_score"),
        ]

        comparisons = []
        for label, key in metric_defs:
            p_val = prev_m[key]
            c_val = curr_m[key]
            abs_diff = round(c_val - p_val, 2) if isinstance(c_val, float) else (c_val - p_val)
            pct = pct_delta(c_val, p_val)
            direction = "up" if abs_diff > 0 else "down" if abs_diff < 0 else "flat"
            comparisons.append({
                "metric": label,
                "previous": p_val,
                "current": c_val,
                "abs_diff": abs_diff,
                "pct_change": pct,
                "direction": direction
            })

        return {
            "sufficient_data": True,
            "using_custom_dates": using_custom,
            "comparison_basis": basis,
            "previous_window": {"start": prev_m["window_start"], "end": prev_m["window_end"]},
            "current_window": {"start": curr_m["window_start"], "end": curr_m["window_end"]},
            "metrics": comparisons
        }

    @staticmethod
    def _compute_moving_average(df: pd.DataFrame, window: int = 7) -> dict:
        w = max(2, min(int(window), 30))
        daily = df.groupby("date").agg(
            raw_events=("event_id", "count"),
            suspicious_events=("is_suspicious", "sum")
        ).reset_index().sort_values("date")

        if daily.empty:
            return {"sufficient_data": False, "window": w, "series": []}

        # Fill continuous date range when multiple dates exist so rolling average reflects true daily cadence
        daily["date_dt"] = pd.to_datetime(daily["date"])
        if len(daily) > 1:
            full_range = pd.date_range(daily["date_dt"].min(), daily["date_dt"].max(), freq="D")
            daily = daily.set_index("date_dt").reindex(full_range, fill_value=0).reset_index()
            daily = daily.rename(columns={"index": "date_dt"})
            daily["date"] = daily["date_dt"].dt.strftime("%Y-%m-%d")

        # If dataset spans only 1 day (e.g., fresh demo seed), also provide hourly rolling series
        granularity = "daily"
        if len(daily) < 3:
            granularity = "hourly"
            hourly = df.copy()
            hourly["bucket"] = hourly["timestamp"].dt.strftime("%Y-%m-%d %H:00")
            series_df = hourly.groupby("bucket").agg(
                raw_events=("event_id", "count"),
                suspicious_events=("is_suspicious", "sum")
            ).reset_index().sort_values("bucket").rename(columns={"bucket": "label"})
        else:
            series_df = daily[["date", "raw_events", "suspicious_events"]].rename(columns={"date": "label"})

        series_df["moving_avg"] = series_df["raw_events"].rolling(window=min(w, len(series_df)), min_periods=1).mean().round(2)

        return {
            "sufficient_data": True,
            "window": w,
            "granularity": granularity,
            "note": (
                f"{w}-day rolling moving average across daily counts."
                if granularity == "daily"
                else f"Dataset spans fewer than 3 calendar days, so a {w}-bucket hourly rolling average is displayed."
            ),
            "series": [
                {
                    "label": str(r["label"]),
                    "raw_events": int(r["raw_events"]),
                    "suspicious_events": int(r["suspicious_events"]),
                    "moving_avg": float(r["moving_avg"]),
                }
                for _, r in series_df.iterrows()
            ]
        }

    @staticmethod
    def _compute_correlation_matrix(df: pd.DataFrame) -> dict:
        feature_cols = [
            ("severity_score", "Severity Score"),
            ("is_suspicious", "Suspicious Flag"),
            ("is_failed_auth", "Failed Login Flag"),
            ("asset_criticality_weight", "Asset Criticality"),
            ("asset_max_cvss", "Host Max CVSS"),
            ("hour", "Hour (UTC)"),
        ]

        if len(df) < 3:
            return {
                "sufficient_data": False,
                "features": [],
                "matrix": [],
                "note": "At least 3 events are required to compute Pearson correlations."
            }

        numeric_df = df[[c[0] for c in feature_cols]].copy()
        corr_df = numeric_df.corr(method="pearson").fillna(0.0).round(2)

        labels = [c[1] for c in feature_cols]
        keys = [c[0] for c in feature_cols]
        matrix_rows = []
        highlights = []

        for i, k_row in enumerate(keys):
            row_vals = {}
            for j, k_col in enumerate(keys):
                val = float(corr_df.loc[k_row, k_col])
                row_vals[labels[j]] = val
                if i < j and abs(val) >= 0.35:
                    direction = "positive" if val > 0 else "negative"
                    highlights.append({
                        "pair": f"{labels[i]} ↔ {labels[j]}",
                        "r": val,
                        "interpretation": f"Moderate/strong {direction} linear association (r = {val:+.2f}, n = {len(df)}). Correlation does not imply causation."
                    })
            matrix_rows.append({"feature": labels[i], "values": row_vals})

        return {
            "sufficient_data": True,
            "sample_size": len(df),
            "features": labels,
            "matrix": matrix_rows,
            "highlights": highlights,
            "note": "Pearson correlation coefficient (r from -1.0 to +1.0). Identifiers (IDs, IPs, ports) are excluded. Constant columns show 0.00. Correlation does not imply causation."
        }

    @staticmethod
    def _compute_statistical_outliers(
        df: pd.DataFrame,
        z_threshold: float = 2.5,
        field: str = "user_event_count",
        isolation_forest_count: int = 0,
    ) -> dict:
        z_thresh = max(0.5, min(float(z_threshold), 5.0))

        # Build target series based on selected numerical field
        if field == "asset_event_count":
            sub = df[df["asset_id"] != "Unassigned"].groupby("asset_id").agg(
                value=("event_id", "count"),
                suspicious_count=("is_suspicious", "sum"),
                mean_severity=("severity_score", "mean")
            ).reset_index().rename(columns={"asset_id": "label"})
            entity_type = "Asset / Device"
        elif field == "severity_score":
            sub = df[["event_id", "username", "asset_id", "severity_score", "is_suspicious"]].copy()
            sub["label"] = sub["event_id"] + " (" + sub["username"] + ")"
            sub["value"] = sub["severity_score"]
            sub["suspicious_count"] = sub["is_suspicious"]
            sub["mean_severity"] = sub["severity_score"]
            entity_type = "Event Severity Score"
        elif field == "port":
            sub = df[df["port"] > 0][["event_id", "username", "asset_id", "port", "severity_score", "is_suspicious"]].copy()
            sub["label"] = sub["event_id"] + " (Port " + sub["port"].astype(int).astype(str) + ")"
            sub["value"] = sub["port"]
            sub["suspicious_count"] = sub["is_suspicious"]
            sub["mean_severity"] = sub["severity_score"]
            entity_type = "Network Port"
        else:
            field = "user_event_count"
            sub = df[df["username"] != "Unassigned"].groupby("username").agg(
                value=("event_id", "count"),
                suspicious_count=("is_suspicious", "sum"),
                mean_severity=("severity_score", "mean")
            ).reset_index().rename(columns={"username": "label"})
            entity_type = "User Account"

        if sub.empty:
            return {
                "field": field,
                "entity_type": entity_type,
                "z_threshold": z_thresh,
                "total_analyzed": 0,
                "normal_count": 0,
                "outlier_count": 0,
                "outlier_pct": 0.0,
                "iqr_stats": {},
                "records": [],
                "isolation_forest_outliers": isolation_forest_count,
                "comparison_note": "No valid numerical observations found for the selected field.",
                "security_note": "In security datasets, statistical outliers are investigated as potential anomalies rather than automatically deleted."
            }

        vals = sub["value"].to_numpy(dtype=float)
        mean_v = float(np.mean(vals))
        std_v = float(np.std(vals))
        min_v = float(np.min(vals))
        max_v = float(np.max(vals))
        q1 = float(np.percentile(vals, 25))
        median_v = float(np.median(vals))
        q3 = float(np.percentile(vals, 75))
        iqr = q3 - q1
        lower_bound = round(q1 - 1.5 * iqr, 2)
        upper_bound = round(q3 + 1.5 * iqr, 2)

        records = []
        outlier_count = 0
        for _, r in sub.sort_values("value", ascending=False).iterrows():
            val = float(r["value"])
            z_score = round((val - mean_v) / std_v, 2) if std_v > 0 else 0.0
            is_z = abs(z_score) > z_thresh
            is_iqr = (val < lower_bound or val > upper_bound) and iqr > 0
            is_out = is_z or is_iqr
            if is_out:
                outlier_count += 1

            reasons = []
            if is_z:
                reasons.append(f"|Z-Score| ({abs(z_score)}) > {z_thresh}")
            if is_iqr:
                reasons.append(f"Outside IQR bounds [{lower_bound}, {upper_bound}]")

            records.append({
                "label": str(r["label"]),
                "entity_type": entity_type,
                "value": round(val, 2),
                "suspicious_count": int(r["suspicious_count"]),
                "mean_severity": round(float(r["mean_severity"]), 2),
                "z_score": z_score,
                "z_outlier": bool(is_z),
                "iqr_outlier": bool(is_iqr),
                "is_outlier": bool(is_out),
                "flag_reason": "; ".join(reasons) if reasons else "Within normal statistical bounds"
            })

        total_analyzed = len(records)
        normal_count = total_analyzed - outlier_count
        outlier_pct = round((outlier_count / max(total_analyzed, 1)) * 100.0, 1)

        return {
            "field": field,
            "entity_type": entity_type,
            "z_threshold": z_thresh,
            "total_analyzed": total_analyzed,
            "normal_count": normal_count,
            "outlier_count": outlier_count,
            "outlier_pct": outlier_pct,
            "iqr_stats": {
                "mean": round(mean_v, 2),
                "std": round(std_v, 2),
                "min": round(min_v, 2),
                "q1": round(q1, 2),
                "median": round(median_v, 2),
                "q3": round(q3, 2),
                "max": round(max_v, 2),
                "iqr": round(iqr, 2),
                "lower_bound": lower_bound,
                "upper_bound": upper_bound,
            },
            "records": records,
            "isolation_forest_outliers": isolation_forest_count,
            "comparison_note": (
                f"Classical statistics flagged {outlier_count} outlier(s) on '{entity_type}' (Z > {z_thresh} or outside IQR [{lower_bound}, {upper_bound}]), "
                f"while Scikit-Learn IsolationForest flagged {isolation_forest_count} multivariate event outlier(s) across 5 combined features. "
                "They measure different patterns and are meant to complement each other."
            ),
            "security_note": "Statistical outliers are NEVER auto-deleted—in security logs, extreme values often indicate brute-force spikes, unusual ports, or targeted hosts requiring analyst review."
        }

    @staticmethod
    def export_outliers_csv(db: Session, z_threshold: float = 2.5, outlier_field: str = "user_event_count") -> str:
        adv = AdvancedAnalyticsService.get_advanced_eda(db, z_threshold=z_threshold, outlier_field=outlier_field)
        recs = adv["statistical_outliers"]["records"]
        return pd.DataFrame(recs).to_csv(index=False)

    @staticmethod
    def get_operational_kpis(db: Session) -> dict:
        """Computes transparent Data Analyst & Operations KPIs with explicit numerators/denominators."""
        total_events = db.query(SecurityEvent).count()
        suspicious_events = db.query(SecurityEvent).filter(SecurityEvent.is_suspicious == True).count()
        failed_logins = db.query(SecurityEvent).filter(SecurityEvent.event_type.ilike("%failed%")).count()

        incidents = db.query(Incident).all()
        total_incidents = len(incidents)
        open_incidents = sum(1 for i in incidents if (i.status or "").lower() not in ["closed", "mitigated"])

        resolution_hours = []
        for inc in incidents:
            if inc.closed_at and inc.created_at:
                delta_h = abs((inc.closed_at - inc.created_at).total_seconds()) / 3600.0
                resolution_hours.append(delta_h)
        mttr_hours = round(sum(resolution_hours) / len(resolution_hours), 2) if resolution_hours else None

        detections = db.query(Detection).all()
        total_detections = len(detections)
        reviewed_detections = [d for d in detections if d.feedback_status and d.feedback_status != "Pending Review"]
        fb_records = db.query(AnalystFeedback).all()
        fp_count = sum(1 for f in fb_records if "false" in (f.feedback_type or "").lower())
        reviewed_count = len(fb_records) + len(reviewed_detections)
        fp_rate = round((fp_count / reviewed_count) * 100.0, 1) if reviewed_count > 0 else None

        # Alert-to-Incident Conversion Rate (%): Detections whose evidence event_ids appear in incident_events
        inc_event_ids = {ie.event_id for ie in db.query(IncidentEvent).all()}
        converted_detections = sum(
            1 for d in detections
            if any(eid in inc_event_ids for eid in (d.evidence_event_ids or []))
        )
        conversion_rate = round((converted_detections / total_detections) * 100.0, 1) if total_detections > 0 else None

        correlations = db.query(Correlation).all()
        confirmed_corr = sum(1 for c in correlations if c.analyst_status == "Confirmed")
        rejected_corr = sum(1 for c in correlations if c.analyst_status == "Rejected")

        vulns = db.query(Vulnerability).all()
        kev_count = sum(1 for v in vulns if v.is_cisa_kev)
        asset_vulns = db.query(AssetVulnerability).all()
        unpatched_links = sum(1 for av in asset_vulns if (av.status or "").lower() == "unpatched")

        high_risk_assets = db.query(Asset).filter(Asset.criticality.in_(["Critical", "High"])).count()
        total_assets = db.query(Asset).count()

        rule_counts = {}
        for d in detections:
            rule_counts[d.rule_name] = rule_counts.get(d.rule_name, 0) + 1
        detection_by_rule = [{"rule_name": k, "count": v} for k, v in sorted(rule_counts.items(), key=lambda x: -x[1])]

        return {
            "kpis": [
                {
                    "key": "total_events",
                    "label": "Total Security Events",
                    "definition": "Total validated telemetry records ingested into the security_events table.",
                    "value": f"{total_events}",
                    "numerator": total_events,
                    "denominator": total_events,
                    "formula": "COUNT(*) FROM security_events",
                    "drilldown_key": "all_events"
                },
                {
                    "key": "suspicious_rate",
                    "label": "Suspicious Event Rate",
                    "definition": "Percentage of all ingested security events flagged as suspicious.",
                    "value": f"{round((suspicious_events / max(total_events, 1)) * 100.0, 1)}%",
                    "numerator": suspicious_events,
                    "denominator": total_events,
                    "formula": "Suspicious Events / Total Security Events × 100",
                    "drilldown_key": "suspicious_events"
                },
                {
                    "key": "failed_login_rate",
                    "label": "Failed Login Attempts",
                    "definition": "Count and percentage share of authentication failure events across all logs.",
                    "value": f"{failed_logins} ({round((failed_logins / max(total_events, 1)) * 100.0, 1)}%)",
                    "numerator": failed_logins,
                    "denominator": total_events,
                    "formula": "Failed Login Events / Total Security Events × 100",
                    "drilldown_key": "failed_logins"
                },
                {
                    "key": "high_risk_assets",
                    "label": "Critical & High-Tier Assets",
                    "definition": "Managed infrastructure assets classified with Critical or High business criticality.",
                    "value": f"{high_risk_assets} / {total_assets}",
                    "numerator": high_risk_assets,
                    "denominator": total_assets,
                    "formula": "COUNT(assets WHERE criticality IN ('Critical', 'High')) / Total Assets",
                    "drilldown_key": "high_risk_assets"
                },
                {
                    "key": "open_incidents",
                    "label": "Security Incidents (Open / Total)",
                    "definition": "Active open or investigating incident cases compared to total recorded cases.",
                    "value": f"{open_incidents} / {total_incidents}",
                    "numerator": open_incidents,
                    "denominator": total_incidents,
                    "formula": "Incidents where status NOT IN ('Closed', 'Mitigated')",
                    "drilldown_key": "open_incidents"
                },
                {
                    "key": "cisa_kev",
                    "label": "Critical & KEV Vulnerabilities",
                    "definition": "Vulnerabilities listed in the CISA Known Exploited Vulnerabilities (KEV) catalog.",
                    "value": f"{kev_count} / {len(vulns)}",
                    "numerator": kev_count,
                    "denominator": len(vulns),
                    "formula": "Vulnerabilities with is_cisa_kev = True / Total CVEs",
                    "drilldown_key": "cisa_kev_vulns"
                },
                {
                    "key": "conversion_rate",
                    "label": "Alert-to-Incident Conversion",
                    "definition": "Percentage of rule detections whose evidence events escalated into a tracked Incident case.",
                    "value": f"{conversion_rate}%" if conversion_rate is not None else "No detections",
                    "numerator": converted_detections,
                    "denominator": total_detections,
                    "formula": "Detections linked via evidence_event_ids to incident_events / Total Detections × 100",
                    "drilldown_key": "detections_list"
                },
                {
                    "key": "mttr",
                    "label": "Mean Time to Resolve (MTTR)",
                    "definition": "Average hours between incident creation (created_at) and closure (closed_at).",
                    "value": f"{mttr_hours} hrs" if mttr_hours is not None else "No closed cases yet",
                    "numerator": len(resolution_hours),
                    "denominator": total_incidents,
                    "formula": "AVG(closed_at - created_at) for resolved/closed incidents",
                    "drilldown_key": "open_incidents"
                },
                {
                    "key": "mttt",
                    "label": "Mean Time to Triage (MTTT)",
                    "definition": "Average time from alert creation to initial analyst triage.",
                    "value": "Unavailable (Schema Gap)",
                    "numerator": 0,
                    "denominator": total_incidents,
                    "formula": "Requires triaged_at timestamp on incidents table (currently tracks created_at & closed_at only).",
                    "drilldown_key": "open_incidents"
                }
            ],
            "detection_quality": {
                "total_detections": total_detections,
                "reviewed_count": reviewed_count,
                "false_positive_rate_pct": fp_rate,
                "status_note": (
                    f"{fp_rate}% across {reviewed_count} reviewed detections."
                    if fp_rate is not None
                    else "Insufficient analyst review labels to compute False Positive Rate (%)."
                ),
                "correlations_total": len(correlations),
                "correlations_confirmed": confirmed_corr,
                "correlations_rejected": rejected_corr,
                "unpatched_asset_cves": unpatched_links,
                "detection_by_rule": detection_by_rule
            }
        }

    @staticmethod
    def get_kpi_drilldown(db: Session, kpi_key: str) -> dict:
        """Returns the exact formula, SQL definition, and underlying records for any KPI card."""
        if kpi_key == "all_events":
            rows = db.query(SecurityEvent).order_by(SecurityEvent.timestamp.desc()).limit(200).all()
            return {
                "kpi_key": kpi_key,
                "title": "All Validated Security Events",
                "definition": "Complete normalized event log stored in security_events.",
                "sql_equivalent": "SELECT event_id, timestamp, event_type, category, severity, username, source_ip, asset_id FROM security_events ORDER BY timestamp DESC LIMIT 200;",
                "count": len(rows),
                "columns": ["event_id", "timestamp", "event_type", "category", "severity", "username", "source_ip", "asset_id"],
                "records": [
                    {
                        "event_id": r.event_id,
                        "timestamp": r.timestamp.isoformat() if r.timestamp else "",
                        "event_type": r.event_type,
                        "category": r.category,
                        "severity": r.severity,
                        "username": r.username or "Unassigned",
                        "source_ip": r.source_ip or "-",
                        "asset_id": r.asset_id or "Unassigned",
                    }
                    for r in rows
                ]
            }

        if kpi_key == "suspicious_events":
            rows = db.query(SecurityEvent).filter(SecurityEvent.is_suspicious == True).order_by(SecurityEvent.timestamp.desc()).limit(100).all()
            return {
                "kpi_key": kpi_key,
                "title": "Suspicious Security Events",
                "definition": "Events flagged as suspicious during ingestion or detection analysis.",
                "sql_equivalent": "SELECT event_id, timestamp, event_type, severity, username, source_ip, asset_id FROM security_events WHERE is_suspicious = 1 ORDER BY timestamp DESC;",
                "count": len(rows),
                "columns": ["event_id", "timestamp", "event_type", "severity", "username", "source_ip", "asset_id"],
                "records": [
                    {
                        "event_id": r.event_id,
                        "timestamp": r.timestamp.isoformat() if r.timestamp else "",
                        "event_type": r.event_type,
                        "severity": r.severity,
                        "username": r.username or "Unassigned",
                        "source_ip": r.source_ip or "-",
                        "asset_id": r.asset_id or "Unassigned",
                    }
                    for r in rows
                ]
            }

        if kpi_key == "failed_logins":
            rows = db.query(SecurityEvent).filter(SecurityEvent.event_type.ilike("%failed%")).order_by(SecurityEvent.timestamp.desc()).limit(100).all()
            return {
                "kpi_key": kpi_key,
                "title": "Failed Authentication Events",
                "definition": "Authentication events containing 'failed' in event_type.",
                "sql_equivalent": "SELECT event_id, timestamp, event_type, username, source_ip, asset_id, action_taken FROM security_events WHERE LOWER(event_type) LIKE '%failed%' ORDER BY timestamp DESC;",
                "count": len(rows),
                "columns": ["event_id", "timestamp", "event_type", "username", "source_ip", "asset_id", "action_taken"],
                "records": [
                    {
                        "event_id": r.event_id,
                        "timestamp": r.timestamp.isoformat() if r.timestamp else "",
                        "event_type": r.event_type,
                        "username": r.username or "Unassigned",
                        "source_ip": r.source_ip or "-",
                        "asset_id": r.asset_id or "Unassigned",
                        "action_taken": r.action_taken,
                    }
                    for r in rows
                ]
            }

        if kpi_key == "high_risk_assets":
            rows = db.query(Asset).filter(Asset.criticality.in_(["Critical", "High"])).all()
            return {
                "kpi_key": kpi_key,
                "title": "Critical & High-Tier Assets",
                "definition": "Managed infrastructure assets marked Critical or High criticality.",
                "sql_equivalent": "SELECT asset_id, name, asset_type, department, criticality, ip_address, owner FROM assets WHERE criticality IN ('Critical', 'High');",
                "count": len(rows),
                "columns": ["asset_id", "name", "asset_type", "department", "criticality", "ip_address", "owner"],
                "records": [
                    {
                        "asset_id": a.asset_id,
                        "name": a.name,
                        "asset_type": a.asset_type,
                        "department": a.department or "-",
                        "criticality": a.criticality,
                        "ip_address": a.ip_address or "-",
                        "owner": a.owner or "-",
                    }
                    for a in rows
                ]
            }

        if kpi_key == "open_incidents":
            rows = db.query(Incident).order_by(Incident.created_at.desc()).all()
            return {
                "kpi_key": kpi_key,
                "title": "Security Incident Cases",
                "definition": "All triaged security incident dossiers tracked in SentinelIQ.",
                "sql_equivalent": "SELECT incident_id, title, severity, priority, status, risk_score, assigned_to FROM incidents ORDER BY created_at DESC;",
                "count": len(rows),
                "columns": ["incident_id", "title", "severity", "priority", "status", "risk_score", "assigned_to"],
                "records": [
                    {
                        "incident_id": r.incident_id,
                        "title": r.title,
                        "severity": r.severity,
                        "priority": r.priority,
                        "status": r.status,
                        "risk_score": r.risk_score,
                        "assigned_to": r.assigned_to,
                    }
                    for r in rows
                ]
            }

        if kpi_key == "detections_list":
            rows = db.query(Detection).order_by(Detection.detected_at.desc()).all()
            return {
                "kpi_key": kpi_key,
                "title": "Triggered Detection Rules",
                "definition": "Rule detections triggered across ingested security telemetry.",
                "sql_equivalent": "SELECT id, rule_code, rule_name, severity, affected_user, affected_asset, feedback_status FROM detections ORDER BY detected_at DESC;",
                "count": len(rows),
                "columns": ["id", "rule_code", "rule_name", "severity", "affected_user", "affected_asset", "feedback_status"],
                "records": [
                    {
                        "id": d.id,
                        "rule_code": d.rule_code or "-",
                        "rule_name": d.rule_name,
                        "severity": d.severity,
                        "affected_user": d.affected_user or "-",
                        "affected_asset": d.affected_asset or "-",
                        "feedback_status": d.feedback_status,
                    }
                    for d in rows
                ]
            }

        if kpi_key == "unpatched_vulnerabilities":
            rows = db.query(AssetVulnerability, Vulnerability).join(
                Vulnerability, AssetVulnerability.cve_id == Vulnerability.cve_id
            ).all()
            return {
                "kpi_key": kpi_key,
                "title": "Asset-to-Vulnerability Mapping Records",
                "definition": "Known CVE exposures linked to managed enterprise assets.",
                "sql_equivalent": "SELECT av.asset_id, av.cve_id, av.status, v.severity, v.cvss_score, v.is_cisa_kev FROM asset_vulnerabilities av JOIN vulnerabilities v ON av.cve_id = v.cve_id;",
                "count": len(rows),
                "columns": ["asset_id", "cve_id", "status", "severity", "cvss_score", "is_cisa_kev"],
                "records": [
                    {
                        "asset_id": av.asset_id,
                        "cve_id": av.cve_id,
                        "status": av.status,
                        "severity": v.severity,
                        "cvss_score": v.cvss_score,
                        "is_cisa_kev": "Yes" if v.is_cisa_kev else "No",
                    }
                    for av, v in rows
                ]
            }

        if kpi_key == "cisa_kev_vulns":
            rows = db.query(Vulnerability).filter(Vulnerability.is_cisa_kev == True).order_by(Vulnerability.cvss_score.desc()).all()
            return {
                "kpi_key": kpi_key,
                "title": "CISA Known Exploited Vulnerabilities (KEV)",
                "definition": "CVEs confirmed in the CISA KEV catalog as actively exploited in the wild.",
                "sql_equivalent": "SELECT cve_id, title, cvss_score, severity, is_cisa_kev FROM vulnerabilities WHERE is_cisa_kev = 1 ORDER BY cvss_score DESC;",
                "count": len(rows),
                "columns": ["cve_id", "title", "cvss_score", "severity", "is_cisa_kev"],
                "records": [
                    {
                        "cve_id": v.cve_id,
                        "title": v.title,
                        "cvss_score": v.cvss_score,
                        "severity": v.severity,
                        "is_cisa_kev": "Yes" if v.is_cisa_kev else "No",
                    }
                    for v in rows
                ]
            }

        raise ValueError(f"Unknown KPI drilldown key: {kpi_key}")

    @staticmethod
    def generate_eda_html_report(db: Session) -> str:
        """Generates a self-contained HTML Data Quality & Exploratory Data Analysis report."""
        scorecard = DataQualityService.calculate_scorecard(db)
        eda = EdaService.get_exploratory_analysis(db)
        adv = AdvancedAnalyticsService.get_advanced_eda(db)
        batches = db.query(IngestionBatch).order_by(IngestionBatch.created_at.desc()).limit(10).all()
        quarantined = db.query(QuarantinedRecord).order_by(QuarantinedRecord.quarantined_at.desc()).limit(25).all()

        stats = eda.get("numerical_stats", {}).get("severity_score", {})
        generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

        batch_rows_html = "".join(
            f"<tr><td>{html.escape(b.batch_id)}</td><td>{html.escape(b.filename)}</td>"
            f"<td>{b.total_records}</td><td>{b.accepted_records}</td><td>{b.rejected_records}</td>"
            f"<td>{b.completeness_score}%</td></tr>"
            for b in batches
        ) or "<tr><td colspan='6'>No ingestion batches recorded.</td></tr>"

        quar_rows_html = "".join(
            f"<tr><td>{html.escape(q.batch_id)}</td><td>{q.row_index}</td><td>{html.escape(q.reason)}</td>"
            f"<td><code>{html.escape((q.raw_record or '')[:120])}</code></td></tr>"
            for q in quarantined
        ) or "<tr><td colspan='4'>Zero quarantined records.</td></tr>"

        insight_html = "".join(
            f"<li><strong>{html.escape(c['title'])}:</strong> {html.escape(c['description'])} "
            f"<em>(Evidence: {html.escape(c['evidence'])})</em></li>"
            for c in eda.get("insight_cards", [])
        ) or "<li>No insights available.</li>"

        return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>SentinelIQ — Data Quality & EDA Report</title>
<style>
  body {{ font-family: Arial, sans-serif; margin: 32px; color: #0f172a; background: #f8fafc; }}
  h1, h2 {{ color: #0f172a; }}
  .meta {{ color: #475569; font-size: 13px; margin-bottom: 24px; }}
  .grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }}
  .card {{ background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; }}
  .card .val {{ font-size: 22px; font-weight: bold; color: #0284c7; margin-top: 4px; }}
  table {{ width: 100%; border-collapse: collapse; background: #fff; margin-bottom: 24px; font-size: 13px; }}
  th, td {{ border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }}
  th {{ background: #e2e8f0; }}
  code {{ font-size: 11px; color: #334155; }}
</style>
</head>
<body>
  <h1>SentinelIQ — Automated Data Quality & Exploratory Data Analysis Report</h1>
  <div class="meta">Generated on {generated_at} | Total Records Evaluated: {scorecard['total_records_evaluated']}</div>

  <h2>1. 5-Dimension Data Quality Scorecard</h2>
  <div class="grid">
    <div class="card"><div>Overall Quality Score</div><div class="val">{scorecard['overall_quality_score']}%</div></div>
    <div class="card"><div>Completeness</div><div class="val">{scorecard['completeness']}%</div></div>
    <div class="card"><div>Validity</div><div class="val">{scorecard['validity']}%</div></div>
    <div class="card"><div>Uniqueness</div><div class="val">{scorecard['uniqueness']}%</div></div>
    <div class="card"><div>Consistency</div><div class="val">{scorecard['consistency']}%</div></div>
    <div class="card"><div>Timeliness</div><div class="val">{scorecard['timeliness']}%</div></div>
  </div>

  <h2>2. Summary Statistics (Severity Score: 1=Low to 4=Critical)</h2>
  <table>
    <tr><th>Total Events</th><th>Suspicious Events</th><th>Mean</th><th>Std Dev</th><th>Median</th><th>25th Pct</th><th>75th Pct</th></tr>
    <tr>
      <td>{eda.get('total_events', 0)}</td>
      <td>{eda.get('suspicious_events_total', 0)}</td>
      <td>{stats.get('mean', 0)}</td>
      <td>{stats.get('std', 0)}</td>
      <td>{stats.get('median', 0)}</td>
      <td>{stats.get('p25', 0)}</td>
      <td>{stats.get('p75', 0)}</td>
    </tr>
  </table>

  <h2>3. Automated Data Analyst Insights</h2>
  <ul>{insight_html}</ul>

  <h2>4. Statistical Outlier Policy</h2>
  <p>{html.escape(adv['statistical_outliers']['security_note'])}</p>

  <h2>5. Ingestion Batch History</h2>
  <table>
    <tr><th>Batch ID</th><th>Filename</th><th>Total</th><th>Accepted</th><th>Rejected</th><th>Completeness</th></tr>
    {batch_rows_html}
  </table>

  <h2>6. Quarantined Records Log (Latest 25)</h2>
  <table>
    <tr><th>Batch ID</th><th>Row #</th><th>Reason</th><th>Raw Record Preview</th></tr>
    {quar_rows_html}
  </table>
</body>
</html>"""
