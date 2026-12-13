from sqlalchemy.orm import Session
from app.models.entities import SecurityEvent, Asset, Detection, Vulnerability, AssetVulnerability, ThreatIndicator

class GraphService:
    @staticmethod
    def get_attack_graph(db: Session, max_nodes: int = 50) -> dict:
        """Constructs node-edge topology data structure optimized for React Flow visualization."""
        nodes = []
        edges = []
        seen_node_ids = set()

        # 1. Assets
        assets = db.query(Asset).limit(10).all()
        for idx, a in enumerate(assets):
            node_id = f"asset-{a.asset_id}"
            seen_node_ids.add(node_id)
            nodes.append({
                "id": node_id,
                "type": "assetNode",
                "position": {"x": 350 + (idx * 60), "y": 250 + (idx % 3 * 100)},
                "data": {
                    "label": a.name or a.asset_id,
                    "asset_id": a.asset_id,
                    "ip": a.ip_address,
                    "criticality": a.criticality,
                    "asset_type": a.asset_type
                }
            })

        # 2. Key Users
        events = db.query(SecurityEvent).order_by(SecurityEvent.timestamp.desc()).limit(30).all()
        user_list = list({e.username for e in events if e.username and e.username.lower() not in ["none", "system", "n/a"]})[:6]
        for idx, u in enumerate(user_list):
            node_id = f"user-{u}"
            seen_node_ids.add(node_id)
            nodes.append({
                "id": node_id,
                "type": "userNode",
                "position": {"x": 50, "y": 80 + (idx * 110)},
                "data": {
                    "label": u,
                    "username": u
                }
            })

        # 3. External Source IPs / Threat Actors
        ips = list({e.source_ip for e in events if e.source_ip})[:6]
        for idx, ip in enumerate(ips):
            node_id = f"ip-{ip}"
            seen_node_ids.add(node_id)
            is_malicious = db.query(ThreatIndicator).filter(ThreatIndicator.indicator_value == ip).first() is not None
            nodes.append({
                "id": node_id,
                "type": "ipNode",
                "position": {"x": 50, "y": 380 + (idx * 90)},
                "data": {
                    "label": ip,
                    "ip": ip,
                    "is_malicious": is_malicious
                }
            })

        # 4. Vulnerabilities
        vulns = db.query(Vulnerability).limit(5).all()
        for idx, v in enumerate(vulns):
            node_id = f"vuln-{v.cve_id}"
            seen_node_ids.add(node_id)
            nodes.append({
                "id": node_id,
                "type": "vulnNode",
                "position": {"x": 750, "y": 100 + (idx * 120)},
                "data": {
                    "label": v.cve_id,
                    "cvss": v.cvss_score,
                    "is_cisa_kev": v.is_cisa_kev,
                    "severity": v.severity
                }
            })

        # 5. Detections / Alerts
        detections = db.query(Detection).limit(6).all()
        for idx, d in enumerate(detections):
            node_id = f"alert-{d.id}"
            seen_node_ids.add(node_id)
            nodes.append({
                "id": node_id,
                "type": "alertNode",
                "position": {"x": 450 + (idx * 40), "y": 50 + (idx * 70)},
                "data": {
                    "label": d.rule_name,
                    "severity": d.severity,
                    "affected_user": d.affected_user
                }
            })

        # Edges Construction
        edge_id_counter = 1
        
        # Connect Users to Assets via events
        for e in events:
            user_node = f"user-{e.username}"
            asset_node = f"asset-{e.asset_id}"
            ip_node = f"ip-{e.source_ip}"
            
            if user_node in seen_node_ids and asset_node in seen_node_ids:
                edge_key = f"e-{user_node}-{asset_node}"
                if not any(ed["id"] == edge_key for ed in edges):
                    edges.append({
                        "id": edge_key,
                        "source": user_node,
                        "target": asset_node,
                        "label": "AUTHENTICATED_TO",
                        "animated": e.is_suspicious,
                        "style": {"stroke": "#f87171" if e.is_suspicious else "#38bdf8"}
                    })

            if ip_node in seen_node_ids and asset_node in seen_node_ids:
                edge_key = f"e-{ip_node}-{asset_node}"
                if not any(ed["id"] == edge_key for ed in edges):
                    edges.append({
                        "id": edge_key,
                        "source": ip_node,
                        "target": asset_node,
                        "label": "INGRESS_TRAFFIC",
                        "animated": True,
                        "style": {"stroke": "#fbbf24"}
                    })

        # Connect Assets to Vulnerabilities
        asset_vulns = db.query(AssetVulnerability).all()
        for av in asset_vulns:
            asset_node = f"asset-{av.asset_id}"
            vuln_node = f"vuln-{av.cve_id}"
            if asset_node in seen_node_ids and vuln_node in seen_node_ids:
                edge_key = f"e-{asset_node}-{vuln_node}"
                if not any(ed["id"] == edge_key for ed in edges):
                    edges.append({
                        "id": edge_key,
                        "source": asset_node,
                        "target": vuln_node,
                        "label": "VULNERABLE_TO",
                        "style": {"stroke": "#ef4444", "strokeDasharray": "5,5"}
                    })

        # Connect Alerts to Users or Assets
        for d in detections:
            alert_node = f"alert-{d.id}"
            if d.affected_user and f"user-{d.affected_user}" in seen_node_ids:
                edges.append({
                    "id": f"e-{alert_node}-user",
                    "source": alert_node,
                    "target": f"user-{d.affected_user}",
                    "label": "FLAGGED_USER",
                    "style": {"stroke": "#f43f5e"}
                })
            if d.affected_asset and f"asset-{d.affected_asset}" in seen_node_ids:
                edges.append({
                    "id": f"e-{alert_node}-asset",
                    "source": alert_node,
                    "target": f"asset-{d.affected_asset}",
                    "label": "FLAGGED_HOST",
                    "style": {"stroke": "#f43f5e"}
                })

        return {
            "nodes": nodes,
            "edges": edges,
            "total_nodes": len(nodes),
            "total_edges": len(edges)
        }
