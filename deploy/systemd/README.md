# systemd units

Production-style supervision for the API + Web processes.

## Install

```bash
sudo cp deploy/systemd/smartloop-*.service /etc/systemd/system/
sudo mkdir -p /var/log/smartloop
sudo systemctl daemon-reload
sudo systemctl enable --now smartloop-api smartloop-web
```

## Operate

```bash
# Status / logs
systemctl status smartloop-api smartloop-web
journalctl -u smartloop-api -f
tail -f /var/log/smartloop/api.log

# Reload after schema / env change
sudo systemctl restart smartloop-api smartloop-web
```

## Behaviour

- `Restart=always` + `RestartSec=5` — crash recovery
- `After=docker.service` — won't start until docker (and therefore Postgres/Redis) is up
- Logs to `/var/log/smartloop/{api,web}.{log,err}` — rotate with logrotate as you'd normally configure
- Web runs `next dev` (hot-reload friendly for the hackathon).
  For production switch `ExecStart` to `bun run build && bun run start`.

## Paths

These assume the repo lives at `/home/jump/smartloop` and bun at
`/root/.bun/bin/bun`. Edit the unit files if your install differs.
