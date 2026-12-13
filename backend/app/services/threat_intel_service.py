from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.entities import ThreatIndicator, Vulnerability, AssetVulnerability, SecurityEvent

class ThreatIntelService:
    @staticmethod
    def get_indicators(db: Session, indicator_type: str = None) -> list[dict]:
        query = db.query(ThreatIndicator).filter(ThreatIndicator.is_active == True)
        if indicator_type:
            query = query.filter(ThreatIndicator.indicator_type == indicator_type)
        indicators = query.all()
        return [
            {
                "id": t.id,
                "indicator_value": t.indicator_value,
                "indicator_type": t.indicator_type,
                "threat_type": t.threat_type,
                "confidence": t.confidence,
                "source": t.source,
                "cve_references": t.cve_references,
                "last_seen": t.last_seen.isoformat() if t.last_seen else None,
                "is_active": t.is_active
            }
            for t in indicators
        ]

    @staticmethod
    def get_vulnerabilities(db: Session, cisa_kev_only: bool = False) -> list[dict]:
        query = db.query(Vulnerability)
        if cisa_kev_only:
            query = query.filter(Vulnerability.is_cisa_kev == True)
        vulns = query.order_by(Vulnerability.cvss_score.desc()).all()
        
        results = []
        for v in vulns:
            affected_assets = [
                av.asset_id for av in db.query(AssetVulnerability).filter(AssetVulnerability.cve_id == v.cve_id).all()
            ]
            results.append({
                "id": v.id,
                "cve_id": v.cve_id,
                "title": v.title,
                "description": v.description,
                "cvss_score": v.cvss_score,
                "severity": v.severity,
                "is_cisa_kev": v.is_cisa_kev,
                "remediation": v.remediation,
                "published_date": v.published_date.isoformat() if v.published_date else None,
                "affected_assets": affected_assets
            })
        return results

    @staticmethod
    def match_events_against_iocs(db: Session) -> list[dict]:
        """Cross-checks all ingested events with known threat indicators."""
        iocs = {t.indicator_value: t for t in db.query(ThreatIndicator).filter(ThreatIndicator.is_active == True).all()}
        events = db.query(SecurityEvent).all()
        
        matches = []
        for e in events:
            if e.source_ip in iocs:
                ioc = iocs[e.source_ip]
                matches.append({
                    "event_id": e.event_id,
                    "timestamp": e.timestamp.isoformat() if e.timestamp else None,
                    "matched_indicator": e.source_ip,
                    "ioc_type": ioc.indicator_type,
                    "threat_type": ioc.threat_type,
                    "confidence": ioc.confidence,
                    "asset_id": e.asset_id,
                    "username": e.username
                })
            elif e.dest_ip in iocs:
                ioc = iocs[e.dest_ip]
                matches.append({
                    "event_id": e.event_id,
                    "timestamp": e.timestamp.isoformat() if e.timestamp else None,
                    "matched_indicator": e.dest_ip,
                    "ioc_type": ioc.indicator_type,
                    "threat_type": ioc.threat_type,
                    "confidence": ioc.confidence,
                    "asset_id": e.asset_id,
                    "username": e.username
                })
        return matches
