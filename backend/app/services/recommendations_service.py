from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.entities import Recommendation, SecurityEvent, AssetVulnerability, Vulnerability, Detection

class RecommendationsService:
    @staticmethod
    def generate_recommendations(db: Session) -> list[dict]:
        """Dynamically scans detections, vulnerabilities, and high-risk assets to formulate actionable recommendations."""
        recommendations = []
        
        # 1. Check for CISA KEV Exploited vulnerabilities on active assets
        kev_matches = db.query(AssetVulnerability, Vulnerability).join(
            Vulnerability, AssetVulnerability.cve_id == Vulnerability.cve_id
        ).filter(Vulnerability.is_cisa_kev == True).all()

        for av, v in kev_matches:
            recommendations.append({
                "title": f"Urgent Remediation: {v.cve_id} on {av.asset_id}",
                "description": f"Vulnerability {v.cve_id} has been verified by CISA as actively exploited in the wild (CVSS: {v.cvss_score}).",
                "reason": f"Active exploitation campaign targeting asset {av.asset_id}.",
                "supporting_evidence": [f"Asset: {av.asset_id}", f"CVE: {v.cve_id}", f"CVSS Score: {v.cvss_score}", "CISA KEV Catalog Match"],
                "associated_risk_factors": ["Known Exploitation Status", "Asset Criticality"],
                "priority": "Urgent",
                "category": "Vulnerability Remediation",
                "suggested_action": v.remediation or "Apply emergency security hotfix from vendor advisory immediately.",
                "status": "Active"
            })

        # 2. Check for repeated brute force detections
        brute_detections = db.query(Detection).filter(Detection.rule_code.like("%BRUTE%")).all()
        for d in brute_detections:
            recommendations.append({
                "title": f"Enforce Credential Hardening for {d.affected_user}",
                "description": f"Multiple brute-force authentication anomalies targeted account '{d.affected_user}'.",
                "reason": "Risk of credential compromise and subsequent lateral movement.",
                "supporting_evidence": [f"User: {d.affected_user}", f"Detections: {d.rule_name}", f"Severity: {d.severity}"],
                "associated_risk_factors": ["Repeated Failed Logins", "Identity Exposure"],
                "priority": "High",
                "category": "Account Security",
                "suggested_action": "Force credential reset, review MFA challenges, and verify no new sessions originated from abnormal IPs.",
                "status": "Active"
            })

        # 3. Check for Malicious IOC Traffic
        ioc_detections = db.query(Detection).filter(Detection.rule_code.like("%IOC%")).all()
        for d in ioc_detections:
            recommendations.append({
                "title": f"Block Threat Intelligence IOC: {d.affected_ip}",
                "description": f"Egress or ingress traffic identified to confirmed malicious indicator {d.affected_ip}.",
                "reason": "Host telemetry indicates communication with known C2 infrastructure.",
                "supporting_evidence": [f"IP: {d.affected_ip}", "Threat Feed Match", f"Host: {d.affected_asset}"],
                "associated_risk_factors": ["C2 Beaconing", "Data Exfiltration Risk"],
                "priority": "Urgent",
                "category": "Network Hardening",
                "suggested_action": "Apply firewall egress drop rule for IP block and execute endpoint EDR containment.",
                "status": "Active"
            })

        # Save or update in database
        existing_titles = {r.title for r in db.query(Recommendation).all()}
        new_recs = []
        for r_dict in recommendations:
            if r_dict["title"] not in existing_titles:
                rec_obj = Recommendation(
                    title=r_dict["title"],
                    description=r_dict["description"],
                    reason=r_dict["reason"],
                    supporting_evidence=r_dict["supporting_evidence"],
                    associated_risk_factors=r_dict["associated_risk_factors"],
                    priority=r_dict["priority"],
                    category=r_dict["category"],
                    suggested_action=r_dict["suggested_action"],
                    status="Active"
                )
                new_recs.append(rec_obj)
                existing_titles.add(r_dict["title"])

        if new_recs:
            db.bulk_save_objects(new_recs)
            db.commit()

        # Return all active recommendations
        all_recs = db.query(Recommendation).order_by(Recommendation.created_at.desc()).all()
        return [
            {
                "id": r.id,
                "title": r.title,
                "description": r.description,
                "reason": r.reason,
                "supporting_evidence": r.supporting_evidence or [],
                "associated_risk_factors": r.associated_risk_factors or [],
                "priority": r.priority,
                "category": r.category,
                "suggested_action": r.suggested_action,
                "status": r.status,
                "created_at": r.created_at.isoformat() if r.created_at else None
            }
            for r in all_recs
        ]
