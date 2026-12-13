from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.entities import (
    SecurityEvent, Asset, Vulnerability, ThreatIndicator, RiskAssessment, AssetVulnerability
)

class RiskScoringEngine:
    @staticmethod
    def calculate_asset_risk(db: Session, asset_id: str) -> dict:
        """Calculates explainable risk score (0-100) for a given enterprise asset."""
        asset = db.query(Asset).filter(Asset.asset_id == asset_id).first()
        if not asset:
            return {"error": f"Asset {asset_id} not found"}

        events = db.query(SecurityEvent).filter(SecurityEvent.asset_id == asset_id).all()
        vulns = db.query(AssetVulnerability).filter(AssetVulnerability.asset_id == asset_id).all()
        
        # Factor 1: Asset Criticality (0 to 25 pts)
        crit_map = {"Critical": 25.0, "High": 18.0, "Medium": 10.0, "Low": 5.0}
        asset_crit_factor = crit_map.get(asset.criticality, 10.0)

        # Factor 2: Event Severity (0 to 30 pts)
        sev_scores = [e.severity_score or 1.0 for e in events]
        if sev_scores:
            avg_sev = sum(sev_scores) / len(sev_scores)
            max_sev = max(sev_scores)
            event_sev_factor = min(30.0, (avg_sev * 4.0) + (max_sev * 3.5))
        else:
            event_sev_factor = 5.0

        # Factor 3: Event Frequency / Anomaly Pressure (0 to 20 pts)
        suspicious_events = sum(1 for e in events if e.is_suspicious)
        frequency_factor = min(20.0, suspicious_events * 3.0)

        # Factor 4: Vulnerability & Threat Exposure (0 to 25 pts)
        vuln_factor = 0.0
        has_cisa_kev = False
        highest_cvss = 0.0

        for av in vulns:
            v_obj = db.query(Vulnerability).filter(Vulnerability.cve_id == av.cve_id).first()
            if v_obj:
                highest_cvss = max(highest_cvss, v_obj.cvss_score)
                if v_obj.is_cisa_kev:
                    has_cisa_kev = True
        
        vuln_factor = min(25.0, (highest_cvss * 2.0) + (8.0 if has_cisa_kev else 0.0))

        # Adjustments
        positive_adjusters = []
        negative_adjusters = []
        adjustment_delta = 0.0

        if has_cisa_kev:
            positive_adjusters.append("Active CISA Known Exploited Vulnerability (KEV) present: +15")
            adjustment_delta += 15.0

        failed_logins = sum(1 for e in events if "failed" in (e.event_type or "").lower())
        if failed_logins >= 3:
            positive_adjusters.append(f"Cluster of {failed_logins} authentication failures: +10")
            adjustment_delta += 10.0

        blocked_count = sum(1 for e in events if "block" in (e.action_taken or "").lower())
        if blocked_count >= 2:
            negative_adjusters.append(f"{blocked_count} hostile actions blocked by perimeter controls: -8")
            adjustment_delta -= 8.0

        # Base composite formula
        raw_score = asset_crit_factor + event_sev_factor + frequency_factor + vuln_factor + adjustment_delta
        overall_score = max(0.0, min(100.0, round(raw_score, 1)))

        # Categorization
        if overall_score >= 75:
            risk_level = "Critical"
            next_step = "Initiate immediate incident triage, isolate host from domain controller subnet, and capture triage dump."
        elif overall_score >= 50:
            risk_level = "High"
            next_step = "Prioritize vulnerability remediation and restrict privileged lateral account access."
        elif overall_score >= 25:
            risk_level = "Moderate"
            next_step = "Schedule vulnerability patch deployment and monitor authentication spikes."
        else:
            risk_level = "Low"
            next_step = "Routine operational monitoring; no urgent intervention required."

        explanation = (
            f"Asset risk evaluated at {overall_score}/100 ({risk_level}). "
            f"Key drivers: Criticality factor ({asset_crit_factor:.1f}/25), "
            f"Event severity ({event_sev_factor:.1f}/30), "
            f"Suspicious activity frequency ({frequency_factor:.1f}/20), and "
            f"Vulnerability exposure ({vuln_factor:.1f}/25). "
            f"Adjustments total {adjustment_delta:+.1f} pts."
        )

        assessment = RiskAssessment(
            target_type="Asset",
            target_id=asset_id,
            overall_score=overall_score,
            risk_level=risk_level,
            severity_factor=round(event_sev_factor, 1),
            frequency_factor=round(frequency_factor, 1),
            vulnerability_factor=round(vuln_factor, 1),
            threat_intel_factor=round(vuln_factor, 1),
            asset_criticality_factor=round(asset_crit_factor, 1),
            positive_adjusters=positive_adjusters,
            negative_adjusters=negative_adjusters,
            confidence_score=0.92,
            explanation=explanation,
            next_step=next_step
        )
        db.add(assessment)
        db.commit()

        return {
            "target_id": asset_id,
            "overall_score": overall_score,
            "risk_level": risk_level,
            "breakdown": {
                "asset_criticality": round(asset_crit_factor, 1),
                "event_severity": round(event_sev_factor, 1),
                "activity_frequency": round(frequency_factor, 1),
                "vulnerability_exposure": round(vuln_factor, 1)
            },
            "positive_adjusters": positive_adjusters,
            "negative_adjusters": negative_adjusters,
            "confidence_score": 0.92,
            "explanation": explanation,
            "next_step": next_step
        }

    @staticmethod
    def get_system_risk_summary(db: Session) -> dict:
        """Returns fleet-wide risk distribution and high-risk entities."""
        assets = db.query(Asset).all()
        risk_scores = []
        level_counts = {"Low": 0, "Moderate": 0, "High": 0, "Critical": 0}

        for a in assets:
            # Quick score assessment
            res = RiskScoringEngine.calculate_asset_risk(db, a.asset_id)
            if "overall_score" in res:
                risk_scores.append({"asset_id": a.asset_id, "name": a.name, "score": res["overall_score"], "level": res["risk_level"]})
                level_counts[res["risk_level"]] = level_counts.get(res["risk_level"], 0) + 1

        avg_score = round(sum(r["score"] for r in risk_scores) / max(len(risk_scores), 1), 1)

        return {
            "fleet_average_risk": avg_score,
            "total_assets_evaluated": len(risk_scores),
            "level_counts": level_counts,
            "top_risk_assets": sorted(risk_scores, key=lambda x: x["score"], reverse=True)[:5]
        }
