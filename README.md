Name: Aviral | Roll No: 202401100300080 | KIET Group of Institutions | B.Tech CSE (AI), 3rd Year | SSED (AI316B) | ESE Set A  
Date: 2026-12-18

> **Full Compiled Report (with all deliverables, evidence & screenshots):** [REPORT.pdf](./REPORT.pdf) | **Audit Score:** [COMPLIANCE_REPORT.md](./COMPLIANCE_REPORT.md)

# Online Bookstore — Kubernetes Deployment & Monitoring

## Architecture Overview

```mermaid
flowchart LR
  User["Browser / Student"] -->|NodePort 30080| FE["Frontend (React + Nginx :80)"]
  FE -->|/api, /health, /metrics| BE["Backend Service (ClusterIP :3000)"]
  BE -->|Service DNS: postgres.bookstore.svc.cluster.local:5432| DB["PostgreSQL (ClusterIP :5432 + 1Gi PVC)"]
  Prom["Prometheus (:30090)"] -->|Scrape /metrics| BE
  Prom -->|Scrape :8080| KSM["kube-state-metrics"]
  Prom -->|Scrape cAdvisor| K8s["Kubernetes Node API"]
  Graf["Grafana (:30300)"] -->|PromQL Datasource| Prom
```

```text
Browser ──► NodePort :30080 ──► Frontend (Nginx) ──► ClusterIP backend:3000 ──► ClusterIP postgres:5432 (1Gi PVC)
                                                            ▲                            │
Prometheus (:30090) ──── scrapes /metrics, KSM, cAdvisor ───┘                            │
         ▲                                                                               │
         └─── Grafana (:30300) ─► Online Bookstore Monitoring + 5xx Alert Rule (>5%, 2m) ─┘
```

---

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                     # Node 20 Alpine, npm ci --omit=dev, USER node
│   ├── .dockerignore
│   ├── package.json
│   ├── package-lock.json
│   └── src/server.js                  # Express API, PG persistence, /health, /metrics
├── frontend/
│   ├── Dockerfile                     # Multi-stage Vite build -> Nginx 1.27 Alpine
│   ├── .dockerignore
│   ├── nginx.conf                     # Serves SPA and proxies /api, /health, /metrics
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── src/
├── k8s/                               # Q1 Kubernetes manifests (namespace: bookstore)
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   └── 08-hpa.yaml
├── monitoring/                        # Q2 Kubernetes monitoring stack (namespace: monitoring)
│   ├── 00-namespace.yaml
│   ├── 01-prometheus.yaml
│   ├── 02-kube-state-metrics.yaml
│   ├── 03-grafana.yaml
│   ├── 04-grafana-dashboard-cm.yaml
│   └── grafana/online-bookstore-monitoring.json
├── prometheus/
│   └── prometheus.yml
├── grafana/
│   ├── online-bookstore-dashboard.json
│   └── alert-rule.yaml
├── evidence/                          # Raw CLI & API verification outputs
├── screenshots/                       # Live UI screenshots + CAPTURE_LIST.md
├── COMPLIANCE_REPORT.md               # Requirement-by-requirement audit & self-score
├── SUBMISSION_CHECKLIST.md            # Moodle & PR submission checklist
├── REPORT.pdf                         # Complete compiled submission report (Q1 + Q2)
├── docker-compose.yml
└── kind-config.yaml
```

---

## Prerequisites

Verified tool versions used for this deployment:
- **Docker**: `29.9.3` (build `5457199`)
- **kubectl**: `v1.36.1` (Kustomize `v5.8.1`)
- **kind**: `v0.33.0` (`kindest/node:v1.37.0`)
- **Helm**: Not required (deployed via standard Kubernetes YAML manifests)

---

## Q1 — Containerization & Kubernetes Deployment

### 1. Build, Tag, and Push Docker Images

- **Backend Image**: [`aviral7/bookstore-backend:1.0.2`](https://hub.docker.com/r/aviral7/bookstore-backend) (and `:latest`)
- **Frontend Image**: [`aviral7/bookstore-frontend:1.0.1`](https://hub.docker.com/r/aviral7/bookstore-frontend) (and `:latest`)

```powershell
docker build -t aviral7/bookstore-backend:1.0.2 -t aviral7/bookstore-backend:latest ./backend
docker build -t aviral7/bookstore-frontend:1.0.1 -t aviral7/bookstore-frontend:latest ./frontend

docker push aviral7/bookstore-backend:1.0.2
docker push aviral7/bookstore-backend:latest
docker push aviral7/bookstore-frontend:1.0.1
docker push aviral7/bookstore-frontend:latest
```

### 2. Create Cluster & Apply Kubernetes Manifests

```powershell
kind create cluster --config kind-config.yaml

kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

### 3. Q1 Verification Commands & Expected Output

```powershell
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
```

Expected state (observed in `evidence/06-v2-pods.txt`, `07-v3-svc.txt`, `08-v4-pvc.txt`):
- `postgres`, `backend`, `frontend` Pods all `1/1 Running` with `0` restarts
- `postgres` (`ClusterIP :5432`), `backend` (`ClusterIP :3000`), `frontend` (`NodePort 80:30080`)
- `postgres-pvc` `Bound` (`1Gi`, `RWO`, `standard`)

### 4. API & Persistence Verification

```powershell
# Health check
Invoke-RestMethod http://localhost:30080/health
# -> {"status":"ok","database":"connected"}

# List books
Invoke-RestMethod http://localhost:30080/api/books

# Submit demo order
Invoke-RestMethod -Method Post -Uri http://localhost:30080/api/orders `
  -ContentType "application/json" -Body '{"bookIds":[1,2]}'
# -> HTTP 201 {"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-..."}

# PVC Persistence test: delete Postgres pod and confirm orders remain intact
$pg = kubectl get pods -n bookstore -l app=postgres -o jsonpath='{.items[0].metadata.name}'
kubectl delete pod $pg -n bookstore
kubectl rollout status deployment/postgres -n bookstore
Invoke-RestMethod http://localhost:30080/api/orders
```

---

## Q2 — Monitoring, Dashboarding & Alerting

### 1. Deploy Prometheus, `kube-state-metrics`, and Grafana

```powershell
kubectl apply -f monitoring/00-namespace.yaml
kubectl apply -f monitoring/01-prometheus.yaml
kubectl apply -f monitoring/02-kube-state-metrics.yaml
kubectl apply -f monitoring/03-grafana.yaml
kubectl apply -f monitoring/04-grafana-dashboard-cm.yaml

kubectl get pods,svc -n monitoring
```

### 2. Verify Prometheus Scrape Targets

Open http://localhost:30090/targets or query the API:
```powershell
(Invoke-RestMethod http://localhost:30090/api/v1/targets).data.activeTargets |
  Select-Object @{n='job';e={$_.labels.job}}, health, scrapeUrl
```
`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus` all report `up`.

### 3. PromQL Queries & Interpretation

1. **HTTP Request Rate**:
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - *Observed*: `0.693 req/s` (`evidence/18-m8-promql-results.txt`).
   - *Interpretation*: Computes the per-second request throughput averaged over a 5-minute sliding window across all backend routes and status codes.

2. **HTTP Requests Grouped by Status Code**:
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - *Observed*: `status_code="200": 72`, `status_code="500": 86` during controlled fault test.
   - *Interpretation*: Aggregates cumulative HTTP responses by status code, separating healthy `2xx` traffic from `5xx` server errors.

3. **Container CPU Usage in `bookstore` Namespace**:
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - *Observed*: `0.0227 CPU cores`.
   - *Interpretation*: Measures total CPU cores consumed by active containers (`postgres`, `backend`, `frontend`) while excluding pause (`POD`) and cgroup parent entries.

### 4. Grafana Datasource, Dashboard & Alerting

- **Datasource Test**: `http://prometheus.monitoring.svc.cluster.local:9090` (`Successfully queried the Prometheus API.`, status `OK`).
- **Dashboard**: `Online Bookstore Monitoring` ([grafana/online-bookstore-dashboard.json](./grafana/online-bookstore-dashboard.json)) with panels for HTTP Request Rate Over Time, HTTP Requests Grouped by Status Code, Backend & Bookstore CPU Usage, Backend Pod Availability & Readiness, and HTTP 5xx Error Rate (%).
- **Alert Rule**: `High HTTP 5xx Error Rate (>5% for 2m)` ([grafana/alert-rule.yaml](./grafana/alert-rule.yaml)), evaluated every `30s` with `for: 2m`.
  - **False-alert protection**: Combines `clamp_min(..., 0.001)` and `or vector(0)` on the 5xx numerator with a minimum-traffic guard `$B > 0.05` (`sum(rate(http_requests_total[5m])) > 0.05`) so idle periods never fire false positives.
  - **Controlled Test**:
    ```powershell
    kubectl set env deployment/backend -n bookstore ENABLE_ERROR_SIMULATION=true
    1..85 | ForEach-Object {
      try { Invoke-WebRequest http://localhost:30080/api/simulate-error -UseBasicParsing } catch {}
      Start-Sleep -Seconds 2
    }
    # After testing, restore ConfigMap default (false):
    kubectl set env deployment/backend -n bookstore ENABLE_ERROR_SIMULATION-
    ```

---

## Application URLs

| Service | NodePort URL (Kind) | `kubectl port-forward` Alternative |
|---|---|---|
| **Bookstore Frontend** | http://localhost:30080 | `kubectl port-forward -n bookstore svc/frontend 8080:80` |
| **Backend Health** | http://localhost:30080/health | `kubectl port-forward -n bookstore svc/backend 3000:3000` |
| **Backend Metrics** | http://localhost:30080/metrics | `kubectl port-forward -n bookstore svc/backend 3000:3000` |
| **Prometheus** | http://localhost:30090 | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` |
| **Grafana** (`admin`/`admin`) | http://localhost:30300 | `kubectl port-forward -n monitoring svc/grafana 3001:3000` |

---

## Troubleshooting (Issues Encountered & Fixed)

1. **Browser calling `localhost:3000` instead of Nginx proxy**: The starter frontend used `import.meta.env.VITE_API_URL || 'http://localhost:3000'`, which fails when exposed via NodePort. Fixed in `frontend/src/main.jsx` using `?? ''` so requests hit `/api/*` through `frontend/nginx.conf`.
2. **Cold-start backend CrashLoop & restart on Postgres deletion**: `initDb()` originally timed out at 30s during initial Postgres pull, and `pg.Pool` crashed on unhandled idle client `'error'` events when Postgres restarted, while `livenessProbe` failed on `SELECT 1`. Fixed by adding `wait-for-postgres` `initContainer`, `pool.on('error', ...)`, and decoupling `/health?probe=liveness` from `/health` DB readiness (`0` restarts verified across Postgres deletion).
3. **PowerShell JSON quoting on `kubectl patch`**: `kubectl patch -p '{"data":...}'` failed in Windows PowerShell 5.1; switched to `kubectl set env` and clean `kubectl apply` for toggling `ENABLE_ERROR_SIMULATION`.
4. **404 route label cardinality**: Normalized unmatched 404 routes to `route="unmatched"` in Express Prometheus middleware so random URLs cannot inflate metric series.

---

## Screenshots Index

See [screenshots/CAPTURE_LIST.md](./screenshots/CAPTURE_LIST.md) for the complete screenshot checklist:
- [01-bookstore-frontend.png](./screenshots/01-bookstore-frontend.png) — Bookstore catalogue & demo order confirmation
- [02-backend-metrics.png](./screenshots/02-backend-metrics.png) & [02b-backend-metrics-http.png](./screenshots/02b-backend-metrics-http.png) — `/metrics` default & `http_requests_total` output
- [03-prometheus-targets.png](./screenshots/03-prometheus-targets.png) — Prometheus targets (`UP`)
- [04-promql-query1-request-rate.png](./screenshots/04-promql-query1-request-rate.png) — PromQL Query 1
- [05-promql-query2-status-codes.png](./screenshots/05-promql-query2-status-codes.png) — PromQL Query 2
- [06-promql-query3-cpu-usage.png](./screenshots/06-promql-query3-cpu-usage.png) — PromQL Query 3
- [07-grafana-dashboard.png](./screenshots/07-grafana-dashboard.png) — `Online Bookstore Monitoring` dashboard
- [08-grafana-alert-detail.png](./screenshots/08-grafana-alert-detail.png) & [09-grafana-alert-list.png](./screenshots/09-grafana-alert-list.png) — Alert rule `Firing` state
