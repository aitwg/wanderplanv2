# WanderPlan VPS 部署與 GitHub CI/CD 指南（OpenResty 版）

本專案為純靜態前端 SPA（React + Vite + TypeScript），搭配 Supabase 作為後端資料庫與登入驗證。以下針對 **VPS 上使用 OpenResty** 提供 **GitHub Actions 自動部署（推薦）**、**VPS 本機腳本部署** 與 **Docker 反向代理** 三種方式。

---

## 事前準備

1. **設定 Supabase OAuth Redirect URLs（重要）**
   前往 Supabase Dashboard → **Authentication → URL Configuration**：
   - **Site URL**：設為您的正式網址（例如 `https://wanderplan.example.com`）
   - **Redirect URLs**：加入 `https://wanderplan.example.com/**`
   - 否則 Google 登入成功後無法正確導回您的 VPS 網站。

2. **確認 VPS 上的 OpenResty 設定目錄**
   依安裝方式不同，OpenResty 主設定檔通常位於：
   - 官方套件預設：`/usr/local/openresty/nginx/conf/nginx.conf`
   - 若透過自訂前綴或部分面板安裝：`/etc/openresty/nginx.conf`

   請先確認您的 `nginx.conf` 內的 `http { ... }` 區塊有載入子設定檔（若沒有，請加上一行）：
   ```nginx
   include /usr/local/openresty/nginx/conf/conf.d/*.conf;
   ```

---

## 方式一：使用 GitHub Actions 自動化 CI/CD 部署至 OpenResty（推薦）

每次 push 到 `main` 分支時，會在 GitHub 雲端執行 `npm run lint` 與 `npm run build`（將 `VITE_*` 編譯進 `dist/`），再透過 SSH + `rsync` 直接同步至 VPS 的 `/var/www/wanderplan`，**不佔用 VPS 記憶體與 CPU**，且不需每次重載 OpenResty。

### 1. 在 VPS 設定 OpenResty 站台與網站目錄
1. 建立網站目錄並將擁有權交給 SSH 部署帳號（例如 `ubuntu`、`deploy` 或 `root`）：
   ```bash
   sudo mkdir -p /var/www/wanderplan
   sudo chown -R $USER:$USER /var/www/wanderplan
   ```
2. 複製 [deploy/openresty-vps.conf](deploy/openresty-vps.conf) 至 OpenResty 的 `conf.d` 目錄並修改 `server_name`：
   ```bash
   sudo mkdir -p /usr/local/openresty/nginx/conf/conf.d
   sudo cp deploy/openresty-vps.conf /usr/local/openresty/nginx/conf/conf.d/wanderplan.conf
   sudo nano /usr/local/openresty/nginx/conf/conf.d/wanderplan.conf
   ```
3. 測試設定並重載 OpenResty：
   ```bash
   sudo openresty -t
   sudo systemctl reload openresty
   ```
   > 確認目錄權限：OpenResty worker（常見為 `nobody` 或 `www-data`）需要有權限讀取 `/var/www/wanderplan`（確保目錄權限至少為 `755`、檔案 `644`，例如 `chmod -R a+rX /var/www/wanderplan`）。

### 2. 產生 GitHub Actions 專用的 SSH Deploy Key
```bash
ssh-keygen -t ed25519 -C "github-actions-wanderplan" -f ~/.ssh/wanderplan_deploy -N ""
```
- 將 **公鑰**（`~/.ssh/wanderplan_deploy.pub`）加入 VPS 上的 `~/.ssh/authorized_keys`：
  ```bash
  cat ~/.ssh/wanderplan_deploy.pub >> ~/.ssh/authorized_keys
  chmod 600 ~/.ssh/authorized_keys
  ```
- 複製 **私鑰**（`~/.ssh/wanderplan_deploy` 完整內容，含 `BEGIN` 與 `END` 行）供下一步使用。

### 3. 在 GitHub Repository 設定 Secrets
前往 GitHub Repo → **Settings → Secrets and variables → Actions → New repository secret**，新增：

| Secret 名稱 | 必填 | 說明 / 範例 |
| :--- | :---: | :--- |
| `VITE_SUPABASE_URL` | ✅ | Supabase Project URL（例如 `https://xxx.supabase.co`） |
| `VITE_SUPABASE_ANON_KEY` | ✅ | Supabase Anon / Publishable Key |
| `VPS_HOST` | ✅ | VPS 的 IP 位址或網域 |
| `VPS_USER` | ✅ | SSH 登入帳號（例如 `ubuntu`、`deploy`、`root`） |
| `VPS_SSH_KEY` | ✅ | 上一步產生的 **私鑰** 完整內容 |
| `VPS_PORT` | 選填 | SSH 連接埠（預設 `22`） |
| `VPS_DEPLOY_PATH` | 選填 | OpenResty `root` 路徑（預設 `/var/www/wanderplan`） |

### 4. 推送更新觸發自動部署
```bash
git add .
git commit -m "chore: setup CI/CD for OpenResty"
git push origin main
```
在 GitHub 的 **Actions** 分頁即可看到 **CI & Deploy to VPS** 自動執行 `Lint & Build` → `Deploy to VPS (OpenResty)`。

---

## 方式二：在 VPS 本機直接建置並部署至 OpenResty

適合沒有使用 GitHub Actions、想直接在 VPS 上執行建置的情境。

1. 在 VPS 安裝 Node.js（v20+）與 `rsync`，並在專案目錄建立 `.env`：
   ```bash
   cp .env.example .env
   # 填入 VITE_SUPABASE_URL 與 VITE_SUPABASE_ANON_KEY
   ```
2. 依「方式一」步驟 1 設定好 OpenResty 的 `wanderplan.conf`（`root /var/www/wanderplan;`）。
3. 執行一鍵腳本（會自動偵測 `openresty -t` 並執行 `systemctl reload openresty`）：
   ```bash
   chmod +x deploy/deploy.sh
   ./deploy/deploy.sh
   ```

---

## 方式三：VPS 執行 Docker 容器 + 宿主機 OpenResty 反向代理

如果您想在容器內隔離執行，同時由宿主機的 OpenResty 統一管理網域與 SSL：

1. 在 VPS 專案目錄建立 `.env` 後啟動容器（預設監聽 `127.0.0.1` 或 `8080` 埠）：
   ```bash
   APP_PORT=8080 docker compose up -d --build
   ```
2. 在宿主機 OpenResty 的 `conf.d/wanderplan.conf` 將流量代理至容器：
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;

       location / {
           proxy_pass http://127.0.0.1:8080;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
3. 若要搭配 GitHub Actions 自動重建 Docker，可使用選用的 [.github/workflows/deploy-vps-docker.yml](.github/workflows/deploy-vps-docker.yml)（加上 `push: branches: [main]` 並停用 `deploy-vps.yml`）。

---

## OpenResty 啟用 HTTPS（Let's Encrypt / Certbot）

> **注意**：直接執行 `certbot --nginx` 會預設尋找 `/etc/nginx`，在 OpenResty 上通常會找不到設定檔。請改用 **`--webroot`** 或明確指定 OpenResty 路徑：

### 方法 A：使用 `--webroot`（最穩定，不改寫您的 OpenResty 設定）
[deploy/openresty-vps.conf](deploy/openresty-vps.conf) 已預先開放 `/.well-known/acme-challenge/`：
```bash
sudo apt install -y certbot
sudo certbot certonly --webroot -w /var/www/wanderplan -d your-domain.com -d www.your-domain.com
```
取得憑證後，取消註解 [deploy/openresty-vps.conf](deploy/openresty-vps.conf) 下方的 `443 ssl` 區塊並執行：
```bash
sudo openresty -t && sudo systemctl reload openresty
```
並設定續期後自動重載 OpenResty：
```bash
echo 'deploy-hook = systemctl reload openresty' | sudo tee -a /etc/letsencrypt/cli.ini
```

### 方法 B：指定 OpenResty 路徑給 `--nginx` 外掛
```bash
sudo certbot --nginx \
  --nginx-server-root /usr/local/openresty/nginx/conf \
  --nginx-ctl /usr/local/openresty/nginx/sbin/nginx \
  -d your-domain.com
```

---

## 相關檔案說明

| 檔案 | 用途 |
| :--- | :--- |
| `.github/workflows/deploy-vps.yml` | GitHub Actions CI/CD（Lint、Build 並透過 `rsync` 同步至 OpenResty 目錄） |
| `.github/workflows/deploy-vps-docker.yml` | GitHub Actions 選用流程（SSH 至 VPS 重新建置 Docker Compose） |
| `deploy/openresty-vps.conf` | **OpenResty** 站台設定範本（含 HTTP/HTTPS 與 ACME 驗證路徑） |
| `deploy/deploy.sh` | 本機建置與部署腳本（自動偵測 `openresty` / `nginx` 並重載） |
| `Dockerfile` / `docker-compose.yml` | Docker 容器建置與啟動設定 |
| `deploy/nginx.conf` | Docker 容器內部使用的靜態伺服器設定 |
