# Screenshot Capture List

Live Chrome screenshots were already captured in `screenshots/` (`01`–`09`). Verify each image or capture fresh manual ones before final Moodle upload, plus add Docker Hub and GitHub PR screenshots:

| # | Filename | Page / Command | What Must Be Visible | Status |
|---|---|---|---|---|
| 1 | `00-k8s-pods-svc-pvc.png` | Terminal: `kubectl get pods,svc,pvc -n bookstore` | All 3 pods `1/1 Running` (`0` restarts), Services (`ClusterIP`/`NodePort`), PVC `Bound` | Optional terminal capture (`evidence/06`–`08` saved) |
| 2 | `01-bookstore-frontend.png` | Browser: `http://localhost:30080` | Campus Bookstore catalogue + green confirmation notice after clicking **Place demo order** | Captured |
| 3 | `02-backend-metrics.png` & `02b-backend-metrics-http.png` | Browser: `http://localhost:30080/metrics` | `process_*`, `nodejs_*`, and `http_requests_total{method,route,status_code}` | Captured |
| 4 | `02c-dockerhub-repos.png` | Browser: `https://hub.docker.com/u/aviral7` | Public repositories `aviral7/bookstore-backend` and `aviral7/bookstore-frontend` with tags | **MANUAL** |
| 5 | `03-prometheus-targets.png` | Browser: `http://localhost:30090/targets` | `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus` all **`UP`** | Captured |
| 6 | `04-promql-query1-request-rate.png` | Browser: `http://localhost:30090/graph` | Query `sum(rate(http_requests_total[5m]))` graph with data | Captured |
| 7 | `05-promql-query2-status-codes.png` | Browser: `http://localhost:30090/graph` | Query `sum by (status_code) (http_requests_total)` table (`200`, `500`, etc.) | Captured |
| 8 | `06-promql-query3-cpu-usage.png` | Browser: `http://localhost:30090/graph` | Query `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | Captured |
| 9 | `07-grafana-dashboard.png` | Browser: `http://localhost:30300/d/online-bookstore-monitoring` | `Online Bookstore Monitoring` with all panels showing real data | Captured |
| 10 | `08-grafana-alert-detail.png` & `09-grafana-alert-list.png` | Browser: `http://localhost:30300/alerting/list` | Rule `High HTTP 5xx Error Rate (>5% for 2m)` with `$A > 5 && $B > 0.05` and **`Firing`** badge | Captured |
| 11 | `10-github-pr.png` | Browser: GitHub PR (`BreserkGuts` -> `atindeRR`) | Opened Pull Request showing Name, Roll No, URLs, and summary | **MANUAL** |
