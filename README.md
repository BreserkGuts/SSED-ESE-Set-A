# Online Bookstore — Kubernetes Deployment & Monitoring (SSED AI316B · SET A)

| Field | Details |
|---|---|
| **Student Name** | Aviral |
| **University Roll No.** | `202401100300080` |
| **Class / Section** | CSE AI - B |
| **Forked GitHub Repository** | https://github.com/BreserkGuts/SSED-ESE-Set-A |
| **Docker Hub Backend Image** | [`aviral7/bookstore-backend:1.0.0`](https://hub.docker.com/r/aviral7/bookstore-backend) |
| **Docker Hub Frontend Image** | [`aviral7/bookstore-frontend:1.0.0`](https://hub.docker.com/r/aviral7/bookstore-frontend) |

---

## Live Application & Monitoring URLs

| Service | Namespace | Service Type / Port | Local Access URL |
|---|---|---|---|
| **Online Bookstore Frontend** | `bookstore` | `NodePort` (`80:30080`) | http://localhost:30080 |
| **Backend Health Endpoint** | `bookstore` | Proxied via Frontend `/health` | http://localhost:30080/health |
| **Backend Books API** | `bookstore` | Proxied via Frontend `/api/books` | http://localhost:30080/api/books |
| **Backend Orders API** | `bookstore` | Proxied via Frontend `/api/orders` | http://localhost:30080/api/orders |
| **Backend Prometheus Metrics** | `bookstore` | Proxied via Frontend `/metrics` | http://localhost:30080/metrics |
| **Prometheus UI & Targets** | `monitoring` | `NodePort` (`9090:30090`) | http://localhost:30090 |
| **Grafana Dashboard & Alerts** | `monitoring` | `NodePort` (`3000:30300`) | http://localhost:30300 (`admin` / `admin`) |

---

## Architecture & Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Optimized Node 20 Alpine non-root backend image
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express REST API, PostgreSQL persistence, /health, /metrics
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build -> Nginx 1.27 Alpine
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA and proxies /api, /health, /metrics -> backend:3000
│   ├── package.json
│   ├── vite.config.js
│   └── src/
├── k8s/                           # Q1 Kubernetes manifests (namespace: bookstore)
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   └── 08-hpa.yaml
├── monitoring/                    # Q2 Kubernetes monitoring stack (namespace: monitoring)
│   ├── 00-namespace.yaml
│   ├── 01-prometheus.yaml
│   ├── 02-kube-state-metrics.yaml
│   ├── 03-grafana.yaml
│   └── 04-grafana-dashboard-cm.yaml
├── prometheus/
│   └── prometheus.yml             # Scrape config for backend, kube-state-metrics, and cAdvisor
├── grafana/
│   ├── online-bookstore-dashboard.json
│   └── alert-rule.yaml
├── screenshots/                   # Live verification screenshots (Q1 & Q2)
├── docker-compose.yml             # Local container smoke testing
├── kind-config.yaml               # Kind cluster config exposing NodePorts 30080, 30090, 30300
└── REPORT.md                      # Complete ESE Q1 + Q2 evaluation report & evidence
```

---

## Setup & Reproduction Steps

### 1. Build and Push Docker Images

```powershell
docker build -t aviral7/bookstore-backend:1.0.0 -t aviral7/bookstore-backend:latest ./backend
docker build -t aviral7/bookstore-frontend:1.0.0 -t aviral7/bookstore-frontend:latest ./frontend

docker push aviral7/bookstore-backend:1.0.0
docker push aviral7/bookstore-backend:latest
docker push aviral7/bookstore-frontend:1.0.0
docker push aviral7/bookstore-frontend:latest
```

### 2. Create Kubernetes Cluster (Kind) & Deploy Bookstore (Q1)

```powershell
kind create cluster --config kind-config.yaml
kubectl apply -f k8s/

kubectl get pods,svc,pvc,ingress,hpa -n bookstore
```

### 3. Deploy Prometheus, kube-state-metrics, and Grafana (Q2)

```powershell
kubectl apply -f monitoring/
kubectl get pods,svc -n monitoring
```

---

## Verification Steps

### Q1 Application Verification

```powershell
# Health & PostgreSQL connectivity
Invoke-RestMethod http://localhost:30080/health

# Book catalogue
Invoke-RestMethod http://localhost:30080/api/books

# Submit demo order
Invoke-RestMethod -Method Post -Uri http://localhost:30080/api/orders `
  -ContentType "application/json" -Body '{"bookIds":[1,2]}'

# Verify persisted orders in PostgreSQL
Invoke-RestMethod http://localhost:30080/api/orders
```

### Q2 PromQL Queries

1. **HTTP Request Rate (`req/s`)**:
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP Requests Grouped by Status Code**:
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **CPU Usage for Containers in `bookstore` Namespace**:
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```

### Q2 Alert Rule Verification (Controlled 5xx Test)

Grafana provisions the alert rule **High HTTP 5xx Error Rate (>5% for 2m)** (`for: 2m`, evaluation interval `30s`) with a minimum-traffic condition (`$B > 0.05` req/s) so idle periods do not trigger false alerts:

```powershell
1..85 | ForEach-Object {
  try { Invoke-WebRequest http://localhost:30080/api/simulate-error -UseBasicParsing } catch {}
  Start-Sleep -Seconds 2
}
```

After ~2 minutes of elevated 5xx responses, the alert rule transitions from `Normal` -> `Pending` -> `Firing` in Grafana (`http://localhost:30300/alerting/list`).

---

## Full Evidence & Report

See [REPORT.md](./REPORT.md) for full CLI outputs, PromQL interpretations, dashboard panel breakdown, and all live screenshots under [`screenshots/`](./screenshots/).
