# SILO 上游补丁核对

[SILO 安全公告](https://silo.pgsty.com/blog/security/cve-2026-39414/)说明，CVE-2026-39414 的首轮修复与后续补全分别随 2026-04-17 和 2026-06-18 版本发布。SILO 仍使用 `github.com/minio/minio` 作为 Go 模块路径。检查工具可能按原模块名称报告此公告。

## 适用范围

只适用于 [Dockerfile](Dockerfile) 锁定的 [SILO 20261226](https://github.com/pgsty/silo/releases/tag/RELEASE.2026-12-26T00-00-00Z) 中的 `/usr/bin/silo`。可分别核对[首次修复](https://github.com/pgsty/silo/compare/3252d5b7f349e0ea41987761e4487972ea977e15...a5b4d63c3efe730caec33d0293b0bcc2d9197385)与[后续修复](https://github.com/pgsty/silo/compare/fd69c89d05d3205fb237c9603c638668f83c857a...a5b4d63c3efe730caec33d0293b0bcc2d9197385)到该发行提交的历史。

| Linux 平台 | 上游 SPDX 清单 | 文件 `silo` 的 SHA-256 |
| --- | --- | --- |
| arm64 | [发行物料清单](https://github.com/pgsty/silo/releases/download/RELEASE.2026-12-26T00-00-00Z/silo_20261226000000.0.0_linux_arm64.tar.gz.sbom.json) | `52ad6d0cd9b00ad01e056d99a96869eb1ab9c024d6dc4a5c6892c705714d0979` |
| amd64 | [发行物料清单](https://github.com/pgsty/silo/releases/download/RELEASE.2026-12-26T00-00-00Z/silo_20261226000000.0.0_linux_amd64.tar.gz.sbom.json) | `daca21050b79f3c7963da16a9af243a8af65dcee69beeed347de123dedbb9b7d` |

## 维护规则

[发布检查](../../qa/release_scan.py)保留原始告警。仅在平台、二进制摘要、文件路径、Go 模块、版本 `v0.0.0-20261225171949-a5b4d63c3efe`、公告编号和 HIGH 等级全部匹配时，单独列为上游已修复。其他版本或其他同名模块需独立复核。

存储维护者应在 **2027-03-26** 前或镜像更新时，以先到者为准，重新核对官方签名、发行清单、补丁是否仍然有效以及各目标平台的实际文件。过期后相同命中将重新阻止发布。更换制品时同步更新证据和测试。
