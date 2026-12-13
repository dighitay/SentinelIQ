# SentinelIQ – Intelligent Risk Detection and Analytics System

[![System Status](https://img.shields.io/badge/System-Operational-06B6D4?style=for-the-badge&logo=shield)](http://127.0.0.1:5173)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi)](http://127.0.0.1:8000/docs)
[![React](https://img.shields.io/badge/React-18.3+-61DAFB?style=for-the-badge&logo=react)](http://127.0.0.1:5173)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.5+-F7931E?style=for-the-badge&logo=scikitlearn)](https://scikit-learn.org)
[![Power BI](https://img.shields.io/badge/Microsoft_Power_BI-Integrated-F2C811?style=for-the-badge&logo=powerbi)](http://127.0.0.1:5173)

---

## 1. System Overview & Objective

**SentinelIQ** is a unified enterprise security operations and analytics platform that ingests telemetry across multiple sources, detects suspicious anomalies using machine learning and deterministic rules, correlates related events across temporal and identity vectors, evaluates vulnerability exposures (NVD/CVE & CISA KEV), computes explainable risk scores (0–100), and provides an interactive command center with a dynamic attack relationship graph.

Rather than fragmenting workflows across disconnected tools, SentinelIQ provides a **single, cohesive, professional security analytics platform** covering:
- **Threat Detection & AI:** Scikit-Learn Isolation Forest multivariate anomaly detection, configurable threshold rules, and threat feed cross-referencing.
- **Incident Investigation & Timelines:** Chronological attack reconstruction mapped to the MITRE ATT&CK framework and interactive `@xyflow/react` attack graphs.
- **Data Engineering & Governance:** Multi-format ingestion (CSV/JSON), automated schema validation, quarantine tracking, and 5-dimension Data Quality scorecards (Completeness, Validity, Uniqueness, Consistency, Timeliness).
- **Analytics & Business Intelligence:** Pandas/NumPy statistical profiling (EDA), safe read-only SQL query sandbox, and direct Microsoft Power BI integration with star-schema dataset exports and DAX calculated measures.

---

## 2. Logical Architecture

```
   [ DATA SOURCES: Auth Logs, Network Flows, EDR, CISA KEV, IOCs ]
                                  │
                                  ▼
                [ INGESTION & DATA CLEANING ENGINE ]
            (Schema Validation, Deduplication, Quarantine)
                                  │
                                  ▼
               [ NORMALIZED RELATIONAL DATABASE LAYER ]
            (SQLite default / PostgreSQL production-ready)
                                  │
                 ┌────────────────┴────────────────┐
                 ▼                                 ▼
   [ THREAT DETECTION & AI ENGINE ]     [ DATA ANALYTICS & GOVERNANCE ]
   • Deterministic Threshold Rules      • 5-Dimension DQ Scorecards
   • Isolation Forest ML Anomalies     • Pandas / NumPy Statistical EDA
   • Multi-Signal Alert Correlation     • Safe Read-Only SQL Sandbox
   • MITRE ATT&CK Tactic Mapping        • Star-Schema Datasets for BI
                 │                                 │
                 └────────────────┬────────────────┘
                                  ▼
                [ EXPLAINABLE RISK ENGINE (0-100) ]
          (Asset Weight + Severity + Anomaly + KEV Exploit)
                                  │
                                  ▼
                 ┌────────────────┴────────────────┐
                 ▼                                 ▼
    [ REACT FLOW COMMAND CENTER ]       [ POWER BI WORKSPACE ]
    • Unified Executive Dashboard       • Fact / Dimension CSVs
    • Interactive Attack Graph          • Curated DAX Library
    • Incident Timeline Triage          • Power Query M-Scripts
```

---

## 3. Technology Stack

- **Backend:** Python 3.13, FastAPI 0.115, Pydantic v2, SQLAlchemy 2.0, Uvicorn.
- **Data Science & ML:** Pandas 2.2, NumPy 2.4, Scikit-learn 1.5 (`IsolationForest`), SciPy.
- **Database:** SQLite (portable zero-config default) with full native PostgreSQL support via `DATABASE_URL`.
- **Frontend Command Center:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts, `@xyflow/react` (React Flow).
- **Business Intelligence:** Microsoft Power BI direct connector, Power Query M-scripts, DAX calculated measures.
- **Cybersecurity Standards:** MITRE ATT&CK Framework, NVD CVE database, CISA Known Exploited Vulnerabilities (KEV) Catalog.

---

## 4. Getting Started & Installation

### Prerequisites
- Python 3.10+ (Tested on Python 3.13.7)
- Node.js 18+ and npm 10+ (Tested on Node v22.19.0)

### 1. Clone & Set Up Directory
```bash
git clone https://github.com/your-repo/sentineliq.git
cd sentineliq
```

### 2. Backend Setup
```bash
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
*The database automatically creates and seeds authentic baseline enterprise assets, vulnerabilities, detection rules, and telemetry on startup.*
- API Documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- Health Check: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)

### 3. Frontend Setup
In a new terminal window:
```bash
cd frontend
npm install
npm run dev
```
- Web Application: [http://127.0.0.1:5173](http://127.0.0.1:5173)

---

## 5. End-to-End Demonstration Walkthrough

SentinelIQ includes a built-in multi-stage synthetic attack simulator that executes a full intrusion lifecycle in one click:

1. **Launch Attack Simulator:** Click the red **"Simulate Attack"** button in the top navigation header.
2. **Reconnaissance Stage:** Attacker IP `185.220.101.5` executes port scans against gateway hosts.
3. **Credential Access:** 3 clustered failed authentications target account `adams.smith`, triggering `RULE_BRUTE_FORCE_01`.
4. **Successful Logon:** Attacker achieves authentication, triggering `RULE_LOGIN_AFTER_FAIL_02`.
5. **Vulnerability Exploitation:** Attacker targets Domain Controller `DC-PROD-01` exploiting `CVE-2024-21413` (CISA KEV catalog).
6. **Command & Control Beaconing:** Telemetry detects traffic to confirmed threat indicator `185.220.101.5`.
7. **Incident Creation & Risk Scoring:** An incident (`P1 - Critical`) is spawned, the chronological attack timeline is reconstructed, MITRE ATT&CK techniques are mapped, and host risk is calculated at `85.0/100 (Critical)`.
8. **Attack Graph Inspection:** Navigate to **"Interactive Attack Map"** to inspect interactive visual connections between `adams.smith`, `185.220.101.5`, `DC-PROD-01`, and `CVE-2024-21413`.
9. **Power BI & SQL Analytics:** Navigate to **"SQL Query Sandbox"** or **"Power BI & Datasets"** to query and model the resulting data.

---

## 6. Power BI Integration & DAX Library

Connect Microsoft Power BI Desktop to SentinelIQ using either:
1. Direct CSV Import via `/api/powerbi/export/{table_name}`:
   - `fact_security_events.csv`
   - `dim_assets.csv`
   - `dim_vulnerabilities.csv`
   - `fact_incidents.csv`
2. Direct Database Connection (PostgreSQL or SQLite ODBC).

### Key DAX Measures Provided:
- **Total Security Events:**
  ```dax
  Total Security Events = COUNTROWS('fact_security_events')
  ```
- **Failed Auth Ratio %:**
  ```dax
  Failed Auth Ratio % = DIVIDE(CALCULATE(COUNTROWS('fact_security_events'), SEARCH("Failed", 'fact_security_events'[event_type], 1, 0) > 0), [Total Security Events], 0) * 100
  ```
- **High & Critical Alert Count:**
  ```dax
  High & Critical Alert Count = CALCULATE(COUNTROWS('fact_security_events'), 'fact_security_events'[severity] IN {"High", "Critical"})
  ```
- **Average Fleet Risk Score:**
  ```dax
  Average Fleet Risk Score = AVERAGE('fact_incidents'[risk_score])
  ```

---

## 7. Automated Test Suite

Run the comprehensive pytest test suite validating all platform components:
```bash
cd backend
python -m pytest tests -v
```
All 9 core tests validate:
- 5-Dimension data quality calculations
- Pandas / NumPy EDA distribution statistics
- Ingestion schema validation and record quarantine
- Safe read-only SQL execution blocking destructive statements
- Power BI star-schema export integrity
- Deterministic brute-force detection rules
- Isolation Forest anomaly detection feature vectors
- Multi-signal alert correlation engine
- Explainable risk scoring formula (0–100)

---

## 8. License & Responsible Disclosure
This project is built for defensive security research, academic demonstration, and technical interviews. All sample telemetry, attack simulations, and threat indicators are synthetic or safely sourced from public knowledge bases.
