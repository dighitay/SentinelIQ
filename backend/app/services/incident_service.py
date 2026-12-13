import uuid
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.entities import Incident, IncidentEvent, IncidentNote, SecurityEvent, Asset, Vulnerability, AssetVulnerability

class IncidentService:
    @staticmethod
    def get_incidents(db: Session) -> list[dict]:
        incidents = db.query(Incident).order_by(Incident.created_at.desc()).all()
        results = []
        for inc in incidents:
            event_count = db.query(IncidentEvent).filter(IncidentEvent.incident_id == inc.incident_id).count()
            results.append({
                "id": inc.id,
                "incident_id": inc.incident_id,
                "title": inc.title,
                "description": inc.description,
                "severity": inc.severity,
                "priority": inc.priority,
                "status": inc.status,
                "risk_score": inc.risk_score,
                "mitre_tactics": inc.mitre_tactics or [],
                "assigned_to": inc.assigned_to,
                "created_at": inc.created_at.isoformat() if inc.created_at else None,
                "closed_at": inc.closed_at.isoformat() if inc.closed_at else None,
                "event_count": event_count
            })
        return results

    @staticmethod
    def create_incident(
        db: Session,
        title: str,
        description: str,
        severity: str = "High",
        priority: str = "P2",
        event_ids: list[str] = None,
        mitre_tactics: list[str] = None,
        assigned_to: str = "Senior SOC Analyst"
    ) -> dict:
        incident_id = f"INC-{uuid.uuid4().hex[:8].upper()}"
        
        # Calculate initial risk score based on severity
        score_map = {"Critical": 90.0, "High": 75.0, "Medium": 50.0, "Low": 25.0}
        risk_score = score_map.get(severity, 75.0)

        incident = Incident(
            incident_id=incident_id,
            title=title,
            description=description,
            severity=severity,
            priority=priority,
            status="Open",
            risk_score=risk_score,
            mitre_tactics=mitre_tactics or ["Credential Access", "Discovery"],
            assigned_to=assigned_to
        )
        db.add(incident)
        db.flush()

        if event_ids:
            for eid in event_ids:
                db.add(IncidentEvent(
                    incident_id=incident_id,
                    event_id=eid,
                    relevance_notes="Associated via investigation triage."
                ))

        db.commit()
        return {"incident_id": incident_id, "status": "Created", "title": title}

    @staticmethod
    def get_incident_timeline(db: Session, incident_id: str) -> dict:
        """Reconstructs chronological attack timeline with MITRE ATT&CK mappings."""
        incident = db.query(Incident).filter(Incident.incident_id == incident_id).first()
        if not incident:
            return {"error": f"Incident {incident_id} not found"}

        inc_events = db.query(IncidentEvent).filter(IncidentEvent.incident_id == incident_id).all()
        event_ids = [ie.event_id for ie in inc_events]
        
        events = db.query(SecurityEvent).filter(SecurityEvent.event_id.in_(event_ids)).order_by(SecurityEvent.timestamp.asc()).all()

        timeline = []
        for e in events:
            # Map MITRE ATT&CK tactic & technique based on event behavior
            tactic = "Initial Access"
            technique = "T1190 - Exploit Public-Facing Application"
            ev_lower = (e.event_type or "").lower()

            if "scan" in ev_lower or "probe" in ev_lower or "discovery" in ev_lower:
                tactic = "Discovery"
                technique = "T1046 - Network Service Scanning"
            elif "fail" in ev_lower or "brute" in ev_lower:
                tactic = "Credential Access"
                technique = "T1110 - Brute Force"
            elif "success" in ev_lower or "logon" in ev_lower:
                tactic = "Persistence"
                technique = "T1078 - Valid Accounts"
            elif "privilege" in ev_lower or "escalat" in ev_lower or "exploit" in ev_lower:
                tactic = "Privilege Escalation"
                technique = "T1068 - Exploitation for Privilege Escalation"
            elif "lateral" in ev_lower or "smb" in ev_lower or "rdp" in ev_lower:
                tactic = "Lateral Movement"
                technique = "T1021 - Remote Services"
            elif "exfiltrat" in ev_lower or "upload" in ev_lower or "leak" in ev_lower:
                tactic = "Exfiltration"
                technique = "T1048 - Exfiltration Over Alternative Protocol"

            timeline.append({
                "event_id": e.event_id,
                "timestamp": e.timestamp.isoformat() if e.timestamp else None,
                "event_type": e.event_type,
                "severity": e.severity,
                "username": e.username,
                "source_ip": e.source_ip,
                "dest_ip": e.dest_ip,
                "asset_id": e.asset_id,
                "tactic": tactic,
                "technique": technique,
                "is_suspicious": e.is_suspicious,
                "action_taken": e.action_taken
            })

        notes = db.query(IncidentNote).filter(IncidentNote.incident_id == incident_id).order_by(IncidentNote.created_at.desc()).all()
        notes_list = [{"id": n.id, "author": n.author, "note": n.note, "created_at": n.created_at.isoformat()} for n in notes]

        return {
            "incident": {
                "incident_id": incident.incident_id,
                "title": incident.title,
                "description": incident.description,
                "severity": incident.severity,
                "priority": incident.priority,
                "status": incident.status,
                "risk_score": incident.risk_score,
                "assigned_to": incident.assigned_to,
                "created_at": incident.created_at.isoformat() if incident.created_at else None
            },
            "timeline": timeline,
            "notes": notes_list
        }

    @staticmethod
    def add_note(db: Session, incident_id: str, author: str, note_text: str) -> dict:
        note = IncidentNote(
            incident_id=incident_id,
            author=author,
            note=note_text
        )
        db.add(note)
        db.commit()
        return {"status": "Added note", "incident_id": incident_id}

    @staticmethod
    def update_status(db: Session, incident_id: str, status: str, priority: str = None) -> bool:
        incident = db.query(Incident).filter(Incident.incident_id == incident_id).first()
        if not incident:
            return False
        incident.status = status
        if priority:
            incident.priority = priority
        if status.lower() in ["closed", "mitigated"]:
            incident.closed_at = datetime.now(timezone.utc)
        db.commit()
        return True
