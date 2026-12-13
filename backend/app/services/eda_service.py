from datetime import datetime, timezone
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.entities import SecurityEvent, Vulnerability, Incident

class EdaService:
    @staticmethod
    def get_exploratory_analysis(
        db: Session,
        start_date: str | None = None,
        end_date: str | None = None,
        category: str | None = None,
        severity: str | None = None
    ) -> dict:
        """Executes deep exploratory data analysis with Pandas and statistical distributions."""
        query = db.query(SecurityEvent)
        if category:
            query = query.filter(SecurityEvent.category == category)
        if severity:
            query = query.filter(SecurityEvent.severity == severity)
        events_query = query.all()
        if start_date or end_date:
            filtered = []
            start_dt = pd.to_datetime(start_date, utc=True) if start_date else None
            end_dt = pd.to_datetime(end_date, utc=True) + pd.Timedelta(days=1) if end_date else None
            for e in events_query:
                if not e.timestamp:
                    continue
                ts = e.timestamp if e.timestamp.tzinfo else e.timestamp.replace(tzinfo=timezone.utc)
                if start_dt and ts < start_dt:
                    continue
                if end_dt and ts >= end_dt:
                    continue
                filtered.append(e)
            events_query = filtered
        if not events_query:
            return {
                "total_events": 0,
                "category_distribution": [],
                "severity_distribution": [],
                "events_by_hour": [],
                "events_by_day": [],
                "top_users": [],
                "top_assets": [],
                "numerical_stats": {},
                "insight_cards": []
            }

        # Convert to Pandas DataFrame for high-performance statistical profiling
        data = []
        for e in events_query:
            data.append({
                "event_id": e.event_id,
                "timestamp": e.timestamp,
                "username": e.username or "Unassigned",
                "asset_id": e.asset_id or "Unassigned",
                "category": e.category,
                "severity": e.severity,
                "severity_score": e.severity_score or 1.0,
                "event_type": e.event_type,
                "port": e.port if e.port is not None else 0,
                "is_suspicious": 1 if e.is_suspicious else 0
            })
        
        df = pd.DataFrame(data)
        df["timestamp"] = pd.to_datetime(df["timestamp"])
        df["hour"] = df["timestamp"].dt.hour
        df["day_name"] = df["timestamp"].dt.day_name()
        df["date"] = df["timestamp"].dt.strftime("%Y-%m-%d")

        # 1. Category Distribution
        cat_counts = df["category"].value_counts().reset_index()
        cat_counts.columns = ["category", "count"]
        cat_distribution = cat_counts.to_dict(orient="records")

        # 2. Severity Distribution
        sev_counts = df["severity"].value_counts().reset_index()
        sev_counts.columns = ["severity", "count"]
        sev_distribution = sev_counts.to_dict(orient="records")

        # 3. Events by Hour (0-23)
        hourly_counts = df["hour"].value_counts().sort_index().to_dict()
        events_by_hour = [{"hour": f"{h:02d}:00", "count": int(hourly_counts.get(h, 0))} for h in range(24)]

        # 4. Events by Day
        daily_counts = df.groupby("date").size().reset_index(name="count")
        events_by_day = daily_counts.to_dict(orient="records")

        # 5. Top 10 Users by event volume & suspicious events
        user_grouped = df.groupby("username").agg(
            total_events=("event_id", "count"),
            suspicious_events=("is_suspicious", "sum")
        ).reset_index().sort_values(by="total_events", ascending=False).head(10)
        top_users = user_grouped.to_dict(orient="records")

        # 6. Top 10 Assets
        asset_grouped = df.groupby("asset_id").agg(
            total_events=("event_id", "count"),
            suspicious_events=("is_suspicious", "sum")
        ).reset_index().sort_values(by="total_events", ascending=False).head(10)
        top_assets = asset_grouped.to_dict(orient="records")

        # 7. Numerical Summary Stats (Pandas & NumPy)
        sev_scores = df["severity_score"].to_numpy()
        ports = df[df["port"] > 0]["port"].to_numpy()

        numerical_stats = {
            "severity_score": {
                "mean": float(np.round(np.mean(sev_scores), 2)),
                "std": float(np.round(np.std(sev_scores), 2)),
                "median": float(np.median(sev_scores)),
                "min": float(np.min(sev_scores)),
                "max": float(np.max(sev_scores)),
                "p25": float(np.percentile(sev_scores, 25)),
                "p75": float(np.percentile(sev_scores, 75))
            },
            "active_ports_count": len(ports),
            "common_ports": df[df["port"] > 0]["port"].value_counts().head(5).to_dict()
        }

        # 8. Analytical Insight Cards (Evidence-based data findings)
        insight_cards = []
        
        # Check failed authentication concentration
        failed_auth = df[df["event_type"].str.contains("failed|failure|unauthorized", case=False, na=False)]
        if len(failed_auth) > 0:
            top_failed_user = failed_auth["username"].value_counts().index[0]
            top_failed_count = int(failed_auth["username"].value_counts().iloc[0])
            failed_pct = round((len(failed_auth) / len(df)) * 100, 1)
            insight_cards.append({
                "title": "Authentication Anomalies Detected",
                "metric": f"{len(failed_auth)} Failed Auth Events ({failed_pct}% of total)",
                "description": f"User '{top_failed_user}' accounts for {top_failed_count} repeated authentication failures.",
                "importance": "High" if failed_pct > 15 else "Medium",
                "evidence": f"{top_failed_count} events from user {top_failed_user}"
            })

        # Check peak hour concentration
        peak_hour_entry = max(events_by_hour, key=lambda x: x["count"])
        insight_cards.append({
            "title": "Peak Security Activity Window",
            "metric": f"Peak at {peak_hour_entry['hour']} UTC",
            "description": f"Highest concentration of security telemetry ({peak_hour_entry['count']} events) observed in this window.",
            "importance": "Medium",
            "evidence": f"{peak_hour_entry['count']} events recorded"
        })

        # Check critical asset concentration
        if len(top_assets) > 0 and top_assets[0]["asset_id"] != "Unassigned":
            highest_asset = top_assets[0]
            asset_pct = round((highest_asset["total_events"] / len(df)) * 100, 1)
            insight_cards.append({
                "title": "Host Telemetry Concentration",
                "metric": f"Asset {highest_asset['asset_id']} ({asset_pct}%)",
                "description": f"Asset {highest_asset['asset_id']} generates {highest_asset['total_events']} events ({highest_asset['suspicious_events']} flagged suspicious).",
                "importance": "High" if highest_asset["suspicious_events"] > 5 else "Medium",
                "evidence": f"Host {highest_asset['asset_id']} telemetry records"
            })

        return {
            "total_events": len(df),
            "suspicious_events_total": int(df["is_suspicious"].sum()),
            "category_distribution": cat_distribution,
            "severity_distribution": sev_distribution,
            "events_by_hour": events_by_hour,
            "events_by_day": events_by_day,
            "top_users": top_users,
            "top_assets": top_assets,
            "numerical_stats": numerical_stats,
            "insight_cards": insight_cards
        }
