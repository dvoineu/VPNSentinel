# Tunnel Whisper for macOS

[Website (EN)](https://dvoineu.github.io/VPNSentinel/) · [Русская версия](https://dvoineu.github.io/VPNSentinel/?lang=ru) · [Downloads & Release Notes](https://github.com/dvoineu/VPNSentinel/releases)

A macOS 14+ menu bar guard for the direct internet exit: when your VPN or proxy drops, Tunnel Whisper is designed to keep direct traffic closed and tell you once.

> **Honest status (`UNPROVEN`):** Overall wire-level leak protection remains `UNPROVEN` until external two-Mac hardware captures finish. The public demo archive in Releases simulates the interface only and does not block traffic; build 35 (`0.6.7`) is currently in hardware acceptance.

## What’s New in `0.6.7 (build 35)` / Что нового

- **Menu Bar First redesign & Control Center tiles (`#153`, `#166`–`#173`):** unified status hero card with embedded tunnel scene, compact Disable pill, single-row Blocked actions, Control Center tiles (*Home nearby*, *AirDrop*, *Auto-reconnect*), compact tunnel rows, and a 5-section Settings window (`⌘,`).
- **Opt-in AirDrop & Apple P2P (`awdl0` / `llw0`, `#174`–`#176`):** independent of Trusted LAN (off by default, `fullBarrier` only) with a hardened IPv6 link-local allowlist (`NDP NS/NA`, `MLDv1/v2`, `mDNS 5353`, `fe80::/10`), fail-closed proxy scope isolation, and DNS `53`/`853` blocked.
- **Binary protection model (ADR 0010, `#133`):** 15-minute temporary pause removed in favor of explicit Enable / Disable; legacy pause settings are stripped fail-closed on migration.
- **Auto-reconnect, backup uplink failover & wake recovery (`#142`–`#146`, `#158`–`#162`):** opt-in `AutoReconnectScheduler` for IKEv2 and PureVPN WireGuard, up to 2 approved backup physical interfaces with atomic Trusted LAN revocation, wake backoff reset, and async peer-resolver self-heal.
- **Local Servers, IPv6 LAN & `TunnelWhisper.app`:** targeted Local Server host/CIDR + port exceptions, IPv6 LAN support, and unified `TunnelWhisper.app` bundle naming.
- **Zero-PII OSLog telemetry (`TWLog`, ADR 0011, `#164`) & Product Contract v1.0 (`#177`):** structured local diagnostics with hashed correlation IDs and mechanical IP/MAC redaction.

| Protected (Menu Bar Popover) | Blocked + Auto-Reconnect | Compact Settings (`⌘,`) |
| :---: | :---: | :---: |
| <img src="site/assets/ui-popover-protected-en.png" alt="Tunnel Whisper 0.6.7 Protected popover" width="240"> | <img src="site/assets/ui-popover-blocked-en.png" alt="Tunnel Whisper 0.6.7 Blocked popover" width="240"> | <img src="site/assets/ui-settings-en.png" alt="Tunnel Whisper 0.6.7 Compact Settings" width="420"> |

## Verification

Every published archive in [GitHub Releases](https://github.com/dvoineu/VPNSentinel/releases) is signed with Developer ID Application, notarized by Apple, and accompanied by `SHA256SUMS` and `INSTALL.txt`.

```bash
shasum -a 256 -c SHA256SUMS
```

## Maintaining the site

Preview locally with `python3 -m http.server --directory site 8080` and run `python3 Tests/site_test.py` before publishing changes.
