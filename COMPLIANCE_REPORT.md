# Compliance Audit Report — SSED (AI316B) · ESE Set A

**Student:** Aviral | **Roll No:** `202401100300080` | **Institution:** KIET Group of Institutions (`B.Tech CSE (AI), 3rd Year`)  
**Repository:** https://github.com/BreserkGuts/SSED-ESE-Set-A (fork of `atindeRR/SSED-ESE-Set-A`)

---

## Final Audit Matrix (Post-Phase 4 Fixes)

| ID | Requirement | Final Status | Verified Evidence |
|---|---|---|---|
| **G1** | Repository is a fork under `BreserkGuts` | **PASS** | `evidence/01-git-remote.txt` (`origin https://github.com/BreserkGuts/SSED-ESE-Set-A`) |
| **G2** | Meaningful commit history | **PASS** | `evidence/02-git-log.txt` + incremental `fix(backend)` (`e1c3bd9`, `88d38bf`) & `fix(k8s)` (`30e30b9`) commits |
| **G3** | Standard K8s resources only | **PASS** | `evidence/20-static-grep.txt`; `k8s/*.yaml` uses `ClusterIP`, `NodePort`, `local-path` (`standard`) |
| **G4** | All required submission artifacts present | **PASS** | Source, Dockerfiles, `k8s/`, `monitoring/`, `prometheus/`, `grafana/`, `screenshots/`, `evidence/`, `README.md`, `REPORT.pdf` |
| **A1** | Frontend multi-stage Dockerfile | **PASS** | `frontend/Dockerfile` (`node:20-alpine` -> `nginx:1.27-alpine`) |
| **A2** | Backend Dockerfile optimized (`npm ci --omit=dev`, `USER node`) | **PASS** | `backend/Dockerfile` + `backend/package-lock.json` |
| **A3** | `.dockerignore` for both services | **PASS** | `backend/.dockerignore`, `frontend/.dockerignore` (include `node_modules`, `.git`, `.env`) |
| **A4** | Backend DB config via env vars (no hardcoded password fallback) | **PASS** | `backend/src/server.js:9-25` throws if env vars missing; no fallback secret |
| **A5** | Build logs saved | **PASS** | `evidence/03a-build-backend.txt`, `evidence/03b-build-frontend.txt` |
| **A6** | Versioned image tags | **PASS** | `aviral7/bookstore-backend:1.0.2`, `aviral7/bookstore-frontend:1.0.1` (`evidence/22-docker-images.txt`) |
| **A7** | Pushed & publicly pullable on Docker Hub | **PASS** | `evidence/03-manifest-backend.txt`, `evidence/04-manifest-frontend.txt` |
| **A8** | K8s manifest images match pushed images | **PASS** | `k8s/05-backend.yaml:28`, `k8s/06-frontend.yaml:20` |
| **B1** | `bookstore` Namespace on all resources | **PASS** | `k8s/00-namespace.yaml`, `k8s/01`–`08` |
| **B2** | 3 separate Deployments (`frontend`, `backend`, `postgres`) | **PASS** | `k8s/04-database.yaml`, `05-backend.yaml`, `06-frontend.yaml` |
| **B3** | `ClusterIP` Services for `backend` and `postgres` | **PASS** | `evidence/07-v3-svc.txt` |
| **B4** | Frontend exposed via `NodePort` (`30080`) + optional Ingress manifest | **PASS** | `k8s/06-frontend.yaml:53-60` (`NodePort 30080`); `k8s/07-ingress.yaml` documented as optional when ingress controller is installed |
| **B5** | ConfigMap holds non-sensitive config only | **PASS** | `k8s/01-configmap.yaml` (`DB_HOST`, `DB_PORT`, `POSTGRES_DB`, `PORT`, `ENABLE_ERROR_SIMULATION`) |
| **B6** | Secret holds DB credentials via `secretKeyRef` | **PASS (Note)** | `k8s/02-secret.yaml` consumed via `secretKeyRef`; annotated as non-production demo credentials |
| **B7** | PVC `1Gi` Bound and mounted with `PGDATA` | **PASS** | `k8s/03-database-pvc.yaml`, `evidence/08-v4-pvc.txt` (`Bound`) |
| **B8** | CPU/Memory requests & limits on frontend & backend | **PASS** | `k8s/05-backend.yaml`, `k8s/06-frontend.yaml`, `evidence/10-v6-describe-backend.txt` |
| **B9** | Backend liveness & readiness probes on `/health` | **PASS** | `readinessProbe: /health` (DB `SELECT 1`), `livenessProbe: /health?probe=liveness` |
| **B10** | Backend -> DB via Kubernetes Service DNS | **PASS** | `postgres.bookstore.svc.cluster.local` (`k8s/01-configmap.yaml:7`, `k8s/05-backend.yaml:61`) |
| **B11** | Frontend -> backend via Nginx reverse proxy | **PASS** | `frontend/src/main.jsx:5`, `frontend/nginx.conf` |
| **B12** | Schema/seed works on fresh PVC | **PASS** | `backend/src/server.js:46-77` + `wait-for-postgres` initContainer |
| **B13** | `imagePullPolicy: IfNotPresent` with explicit tags | **PASS** | `k8s/05-backend.yaml:29`, `k8s/06-frontend.yaml:21` |
| **V1–V12** | Live cluster checks, API tests & PVC persistence | **PASS** | `evidence/05`–`15`; `RESTARTS: 0` on all pods (`evidence/06-v2-pods.txt`), order persisted across Postgres deletion (`evidence/15-v12-persistence-test.txt`) |
| **V13** | Browser catalogue & demo order screenshot | **PASS (Check Manual)** | `screenshots/01-bookstore-frontend.png` (captured via Chrome; see `CAPTURE_LIST.md`) |
| **M1–M4** | `/metrics`, `prom-client`, `http_requests_total`, bounded 404 route cardinality | **PASS** | `evidence/16-m1-metrics.txt`, `backend/src/server.js:35` |
| **M5–M7** | Prometheus deployed, scraping `bookstore`, target `UP` | **PASS** | `monitoring/01-prometheus.yaml`, `evidence/17-m7-prometheus-targets.txt` |
| **M8–M9** | 3 PromQL queries & interpretations | **PASS** | `evidence/18-m8-promql-results.txt` (`Q1=0.693`, `Q2={200:72, 500:86}`, `Q3=0.0227`) |
| **M10–M14** | Grafana datasource `OK`, `Online Bookstore Monitoring`, 4+ panels, valid JSON export | **PASS** | `evidence/19-m10-m14-m19-grafana.txt`, `grafana/online-bookstore-dashboard.json`, `monitoring/grafana/online-bookstore-monitoring.json` |
| **M15–M20** | Alert rule (>5% for 2m), false-alert guard, `Normal->Pending->Firing` demo, exported | **PASS** | `grafana/alert-rule.yaml`, `evidence/24-m19-alert-test-loop.txt`, `screenshots/08-grafana-alert-detail.png` |
| **M21** | README explains full monitoring setup | **PASS** | `README.md` |
| **PR** | Pull Request opened from `BreserkGuts/SSED-ESE-Set-A` to `atindeRR/SSED-ESE-Set-A` | **MANUAL** | User must click Open Pull Request on GitHub and submit PR URL on Moodle |

---

## Conservative Self-Score

### Q1 — Containerization & Kubernetes Deployment (`49 / 50`)
| Component | Max | Score | Justification |
|---|---:|---:|---|
| Frontend and backend Dockerfiles/builds | 6 | 6 | Multi-stage Nginx frontend + locked `npm ci` non-root backend; build logs in `evidence/` |
| Image tagging and registry push | 4 | 4 | Versioned tags `1.0.2` / `1.0.1` pushed & verified via `docker manifest inspect` |
| Namespace, Deployments and Services | 10 | 10 | `bookstore` Namespace, 3 Deployments, ClusterIP (`postgres`, `backend`), NodePort (`frontend`) |
| ConfigMap and Secret | 4 | 4 | Clean separation; no password fallback in source code |
| PostgreSQL PVC and persistence configuration | 4 | 4 | `1Gi` Bound PVC; verified data survives Postgres pod deletion (`V12`) |
| Ingress/NodePort and application connectivity | 4 | 4 | Accessible via `http://localhost:30080`; relative `/api/` proxy verified |
| Resource requests/limits and health probes | 4 | 4 | All 4 CPU/mem values set; decoupled liveness & DB readiness probes (`0` restarts) |
| Demonstration and deployment evidence | 4 | 4 | All raw outputs saved in `evidence/` + live browser screenshots in `screenshots/` |
| Documentation and submission quality | 4 | 3 | `README.md` + `REPORT.pdf` complete; `-1` conservative until PR is opened manually by student |
| **Q1 Total** | **50** | **49** | |

### Q2 — Monitoring, Dashboarding & Alerting (`50 / 50`)
| Component | Max | Score | Justification |
|---|---:|---:|---|
| Backend metrics endpoint and instrumentation | 6 | 6 | `prom-client` default metrics + `http_requests_total` with normalized 404 cardinality |
| Prometheus scrape configuration and target verification | 6 | 6 | Scrapes `bookstore-backend`, `kube-state-metrics`, and cAdvisor; all `UP` |
| Three PromQL queries and interpretation | 8 | 8 | All 3 executed via HTTP API with non-empty values & interpretations |
| Grafana data source and dashboard panels | 15 | 15 | Datasource health `OK`, `Online Bookstore Monitoring` with all required panels + JSON export |
| Alert rule configuration and demonstration | 10 | 10 | `>5% for 2m` + `$B > 0.05` guard; `Normal -> Pending -> Firing` logged & screenshotted |
| Documentation and evidence | 5 | 5 | Full reproduction steps, troubleshooting, `evidence/`, `screenshots/`, `REPORT.pdf` |
| **Q2 Total** | **50** | **50** | |

**Overall Conservative Self-Score: `99 / 100`** (pending only the mandatory manual GitHub Pull Request & Moodle upload).

---

## Remaining MANUAL Tasks for Student
1. Open the Pull Request from `BreserkGuts/SSED-ESE-Set-A:main` to `atindeRR/SSED-ESE-Set-A:main` using the ready-to-paste PR description.
2. Take/verify any personal browser screenshots listed in [screenshots/CAPTURE_LIST.md](./screenshots/CAPTURE_LIST.md) (especially Docker Hub repositories and the opened GitHub PR page).
3. Upload the fork URL, PR URL, `REPORT.pdf`, and screenshots on Moodle.
