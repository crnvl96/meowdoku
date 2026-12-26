# Deploying on the VPS

The VPS keeps each service isolated under `/docker/<service>` and publishes only a localhost
port for Tailscale Serve. Meowdoku follows the same pattern with `/docker/meowdoku`:

- `docker-compose.yml`: `web` (Nginx serving the built PWA and proxying `/api/` to `api`) and
  `api` (Go API with the SQLite volume).
- `/docker/meowdoku/src`: clone of this repository used as the Compose build context.
- `meowdoku-net`: external fixed-subnet network (`172.16.5.0/24`).
- `meowdoku_api-data`: external named volume for `/data/meowdoku.db`.
- `127.0.0.1:8084`: localhost-only frontend port.
- Tailscale Serve: `https://vps.tail7f7b7f.ts.net:8445` → `http://127.0.0.1:8084`.

One-time setup on the VPS:

```sh
sudo docker network create --subnet=172.16.5.0/24 meowdoku-net
sudo docker volume create meowdoku_api-data
sudo mkdir -p /docker/meowdoku
sudo git clone https://github.com/crnvl96/meowdoku.git /docker/meowdoku/src
sudo cp /docker/meowdoku/src/deploy/vps/docker-compose.yml /docker/meowdoku/docker-compose.yml
cd /docker/meowdoku && sudo docker compose up -d --build
sudo tailscale serve --bg --https=8445 http://127.0.0.1:8084
```

Updates:

```sh
sudo git -C /docker/meowdoku/src pull
sudo bash -c 'cd /docker/meowdoku && docker compose up -d --build'
```

The SQLite database is persisted in the `meowdoku_api-data` volume. The frontend service worker
is served with `Cache-Control: no-cache`, and all `/api/` requests are proxied to the internal
`api` service only over `meowdoku-net`.
