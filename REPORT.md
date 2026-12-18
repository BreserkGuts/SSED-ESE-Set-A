# ESE Evaluation Report — SSED (AI316B) · SET A
## Deployment and Monitoring of an Online Bookstore in Kubernetes

| Particular | Details |
|---|---|
| **Student Name** | Aviral |
| **University Roll Number** | `202401100300080` |
| **Class / Section** | CSE AI - B |
| **Subject** | Software Systems Engineering & Deployment (AI316B) |
| **GitHub Fork URL** | https://github.com/BreserkGuts/SSED-ESE-Set-A |
| **Docker Hub Registry** | `aviral7/bookstore-backend:1.0.0` · `aviral7/bookstore-frontend:1.0.0` |
| **Kubernetes Cluster** | Kind (`kind-bookstore`, Kubernetes `v1.37.0`) |

---

## Q1. Containerization and Kubernetes Deployment (50 Marks)

### Part A — Docker Containerization

1. **Backend (`backend/Dockerfile` & `backend/src/server.js`)**:
   - Built on `node:20-alpine` with production-only dependencies (`npm install --omit=dev && npm cache clean --force`) and non-root execution (`USER node`).
   - Reads `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`) via environment variables.
   - Implements automatic PostgreSQL startup retry (`initDb`), `GET /health` with `SELECT 1` DB readiness check, `GET/POST /api/books`, `GET/POST /api/orders` persisted in PostgreSQL, `GET /metrics` via `prom-client`, and `GET /api/simulate-error` for controlled 5xx alert verification.
2. **Frontend (`frontend/Dockerfile` & `frontend/nginx.conf`)**:
   - Multi-stage Docker build:
     - **Stage 1 (`builder`)**: `node:20-alpine` compiles React + Vite assets (`npm run build`).
     - **Stage 2 (runtime)**: `nginx:1.27-alpine` serves the compiled bundle on port `80` and reverse-proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
3. **Image Tagging & Registry Push**:
   - `docker.io/aviral7/bookstore-backend:1.0.0` (and `:latest`) — pushed to Docker Hub (`sha256:981641e15daf3182f1c84b6e3a36f5b511eadf6fa6e8b95bad5af5b6ba03988b`)
   - `docker.io/aviral7/bookstore-frontend:1.0.0` (and `:latest`) — pushed to Docker Hub (`sha256:752479f845dbde4449fff3e6494dd14d329cba7add1ea6083027f7288d738b8b`)

### Part B — Kubernetes Deployment (`k8s/`)

All resources were deployed into the `bookstore` Namespace using standard Kubernetes YAML manifests:
- **Namespace**: `k8s/00-namespace.yaml` (`bookstore`)
- **ConfigMap**: `k8s/01-configmap.yaml` (`bookstore-config`: `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`)
- **Secret**: `k8s/02-secret.yaml` (`bookstore-secret`: `POSTGRES_USER`, `POSTGRES_PASSWORD`)
- **PVC**: `k8s/03-database-pvc.yaml` (`postgres-pvc`, `1Gi`, `ReadWriteOnce`, dynamically bound via `standard` StorageClass)
- **PostgreSQL**: `k8s/04-database.yaml` (Deployment + `ClusterIP` Service `postgres:5432` + `pg_isready` probes)
- **Backend**: `k8s/05-backend.yaml` (Deployment + `ClusterIP` Service `backend:3000`, CPU/Memory requests & limits, `/health` liveness and readiness probes, `DATABASE_URL` assembled using Service DNS `postgres.bookstore.svc.cluster.local`)
- **Frontend**: `k8s/06-frontend.yaml` (Deployment + `NodePort` Service `frontend` on `80:30080`, CPU/Memory requests & limits)
- **Ingress & HPA**: `k8s/07-ingress.yaml` (`bookstore.local`) and `k8s/08-hpa.yaml` (`backend-hpa`)

#### Q1 CLI Verification Output

```text
$ kubectl get all,pvc,configmap,secret,ingress -n bookstore
NAME                            READY   STATUS    RESTARTS      AGE
pod/backend-84cc4cf458-mp2lf    1/1     Running   1 (16m ago)   17m
pod/frontend-7c99fcbd9-h2tsw    1/1     Running   0             17m
pod/postgres-58886669d9-gvnfh   1/1     Running   0             17m

NAME               TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.217.77   <none>        3000/TCP       17m
service/frontend   NodePort    10.96.59.110   <none>        80:30080/TCP   17m
service/postgres   ClusterIP   10.96.8.177    <none>        5432/TCP       17m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-93deef0f-d144-44d2-b3d6-4554bcdc836d   1Gi        RWO            standard       17m
```

#### API Verification Output

- **Health Check** (`GET http://localhost:30080/health`):
  ```json
  {"status":"ok","database":"connected"}
  ```
- **Book Catalogue** (`GET http://localhost:30080/api/books`):
  ```json
  [
    {"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99"},
    {"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00"},
    {"id":3,"title":"Site Reliability Engineering","author":"Betsy Beyer et al.","price":"39.50"},
    {"id":4,"title":"Prometheus: Up & Running","author":"Brian Brazil","price":"34.99"}
  ]
  ```
- **Demo Order Submission** (`POST http://localhost:30080/api/orders`):
  ```json
  {"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-1797568262822"}
  ```

#### Live Frontend Screenshot (Catalogue + Placed Demo Order)

![Online Bookstore Frontend](./screenshots/01-bookstore-frontend.png)

---

## Q2. Monitoring, Dashboarding, and Alerting (50 Marks)

### Part A — Application Metrics & Prometheus

- **Backend Instrumentation**: `prom-client` exposes Node.js/process default metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_eventloop_lag_seconds`, etc.) and custom counter `http_requests_total{method, route, status_code}` at `/metrics`.
- **Prometheus Stack (`monitoring/`)**:
  - `monitoring/01-prometheus.yaml`: Prometheus `v2.54.1` scraping `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`), `kube-state-metrics`, and Kubernetes node cAdvisor (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`), exposed at `http://localhost:30090`.
  - `monitoring/02-kube-state-metrics.yaml`: `kube-state-metrics:v2.13.0` providing pod readiness and deployment replica availability metrics.

#### Backend `/metrics` Endpoint Evidence

![Backend Metrics Top](./screenshots/02-backend-metrics.png)
![Backend Metrics HTTP Counter](./screenshots/02b-backend-metrics-http.png)

#### Prometheus Targets Verification (`UP`)

All 4 targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) report state **`UP`**:

![Prometheus Targets UP](./screenshots/03-prometheus-targets.png)

#### PromQL Queries — Results & Interpretation

1. **Query 1 — HTTP Request Rate**:
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Observed Output**: `0.4316` req/s during steady load, rising to `0.736` req/s during test traffic.
   - **Interpretation**: Calculates the per-second rate of change of the `http_requests_total` counter averaged over a 5-minute sliding window and sums across all routes and status codes to measure total API throughput.

   ![PromQL Query 1](./screenshots/04-promql-query1-request-rate.png)

2. **Query 2 — HTTP Requests Grouped by Status Code**:
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Observed Output**: `status_code="200"` (`339`), `status_code="201"` (`1`), `status_code="500"` (`85`).
   - **Interpretation**: Aggregates total cumulative requests by HTTP response `status_code` label, enabling immediate visibility into successful `2xx` responses versus server-side `5xx` failures.

   ![PromQL Query 2](./screenshots/05-promql-query2-status-codes.png)

3. **Query 3 — CPU Usage for Containers in `bookstore` Namespace**:
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Observed Output**: `~0.013` to `0.020` CPU cores across active containers in `bookstore`.
   - **Interpretation**: Measures cumulative CPU time consumed by real application containers (`postgres`, `backend`, `frontend`) while filtering out pause (`POD`) and cgroup summary entries (`container=""`), summed in CPU cores/second.

   ![PromQL Query 3](./screenshots/06-promql-query3-cpu-usage.png)

---

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

- Connected Grafana (`http://localhost:30300`) to `http://prometheus.monitoring.svc.cluster.local:9090` via provisioned datasource (`monitoring/03-grafana.yaml`).
- Exported dashboard JSON: [`grafana/online-bookstore-dashboard.json`](./grafana/online-bookstore-dashboard.json).
- Panels included:
  1. **HTTP Request Rate Over Time** (`timeseries`, `req/s`) — `sum(rate(http_requests_total[5m]))`
  2. **HTTP Requests Grouped by Status Code** (`timeseries` bars) — `sum by (status_code) (http_requests_total)`
  3. **Backend & Bookstore CPU Usage** (`timeseries`, `cores`) — `container_cpu_usage_seconds_total` for `bookstore` and `backend`
  4. **Backend Pod Availability & Readiness** (`stat`) — `kube_deployment_status_replicas_available` and `kube_pod_status_ready`
  5. **HTTP 5xx Error Rate (%) — Alert Threshold 5%** (`timeseries`, `%`)

![Grafana Dashboard](./screenshots/07-grafana-dashboard.png)

---

### Part C — Alerting (`High HTTP 5xx Error Rate (>5% for 2m)`)

- **Alert Rule Config**: [`grafana/alert-rule.yaml`](./grafana/alert-rule.yaml)
- **Evaluation Interval**: `30s` | **Pending Period (`for`)**: `2m`
- **Expressions**:
  - **Query A (5xx Error Rate %)**:
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
    ```
  - **Query B (Minimum-Traffic Guard, req/s)**:
    ```promql
    sum(rate(http_requests_total[5m])) or vector(0)
    ```
  - **Condition C (Math)**:
    ```text
    $A > 5 && $B > 0.05
    ```
- **False-Alert Prevention**: Requiring `$B > 0.05` ensures the alert cannot fire when no requests (or negligible probe-only traffic) are being served, and `or vector(0)` guarantees `0%` (not `NoData`) when zero 5xx errors exist.
- **Controlled Firing Demonstration**: Sent 85 requests to `/api/simulate-error` over ~170 seconds (`1 req / 2s`). Query A rose to `38.97%` (`> 5%`) with Query B at `0.73 req/s` (`> 0.05`), transitioning the rule from `Normal` -> `Pending` -> **`Firing`**.

![Grafana Alert Detail Firing](./screenshots/08-grafana-alert-detail.png)
![Grafana Alert List Firing](./screenshots/09-grafana-alert-list.png)

---

## Pull Request Description Template

Copy and paste the block below when opening your PR from `BreserkGuts/SSED-ESE-Set-A` (`main`) to the instructor's upstream repository:

```markdown
### Student Submission — SET A (SSED AI316B)

- **Name:** Aviral
- **University Roll Number:** 202401100300080
- **Class:** CSE AI - B
- **Forked Repository:** https://github.com/BreserkGuts/SSED-ESE-Set-A
- **Docker Hub Images:**
  - `aviral7/bookstore-backend:1.0.0`
  - `aviral7/bookstore-frontend:1.0.0`

### Deployment & Application URLs (Local Kind Cluster)
- **Bookstore Frontend:** http://localhost:30080
- **Backend Health / API / Metrics:** http://localhost:30080/health, `/api/books`, `/api/orders`, `/metrics`
- **Prometheus UI:** http://localhost:30090
- **Grafana Dashboard (`Online Bookstore Monitoring`):** http://localhost:30300

### Summary of Completed Tasks
- **Q1 (Containerization & Kubernetes Deployment):**
  - Created optimized `backend/Dockerfile` (`node:20-alpine`, non-root) and multi-stage `frontend/Dockerfile` (`node:20-alpine` -> `nginx:1.27-alpine`), tagged and pushed to Docker Hub (`aviral7`).
  - Deployed `bookstore` Namespace with ConfigMap, Secret, 1Gi PVC (`postgres-pvc`), PostgreSQL Deployment/ClusterIP, Backend Deployment/ClusterIP (using Kubernetes Service DNS, resource requests/limits, `/health` probes), Frontend Deployment/NodePort (`30080`), Ingress, and HPA.
  - Verified live catalogue retrieval and PostgreSQL-persisted demo orders.
- **Q2 (Monitoring, Dashboarding & Alerting):**
  - Verified `/metrics` instrumentation (`http_requests_total` + Node default metrics) and deployed Prometheus, `kube-state-metrics`, and Grafana in `monitoring` Namespace.
  - Verified all 4 Prometheus targets `UP` and executed the 3 PromQL queries (`rate`, `status_code` breakdown, and `container_cpu_usage_seconds_total`).
  - Built & exported Grafana dashboard `Online Bookstore Monitoring` and verified `High HTTP 5xx Error Rate (>5% for 2m)` alert rule with minimum-traffic guard transitioning to `Firing` under controlled 5xx testing.
- **Evidence:** Complete report and live screenshots committed in `REPORT.md`, `README.md`, and `screenshots/`.
```
