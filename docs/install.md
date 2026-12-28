# 在 macOS、Windows 和 Linux 上部署 IAM

[返回首页](../README.md) · [macOS](#macos) · [Windows](#windows) · [Linux](#linux) · [完整 Docker 部署](docker.md) · [验证登录与权限](#验证登录与权限)

第一次体验建议选**完整 Docker 部署**。要在 IDE 中调试 Java 服务，选**本机开发**。两种方式都启动两个 IAM 实例、订单微服务、管理端网关和 OIDC，均使用 Docker 运行 MySQL、Redis、Nacos 和兼容 MinIO 的 SILO。

| 选择 | 宿主机还需准备 | 运行方式 | 默认 Compose 项目 |
| --- | --- | --- | --- |
| [完整 Docker 部署](docker.md#首次运行) | Git、Bash、OpenSSL、curl、Docker 与 Compose | Java、Node.js 构建和服务都在容器中运行 | `iam-demo` |
| [本机开发](#本机开发启动) | 在上述基础上安装 JDK 21、Maven 3.9.x、Node.js 24、pnpm 11.29.1 | Java 和 Node.js 进程由 `platform.sh` 管理 | `iam-local` |

两套环境使用不同的数据卷，但会占用相同的网页端口。请一次只启动一套。这里的演示账号和模拟验证码只用于隔离环境。上线前请阅读[微服务部署参数](deployment.md#启动前配置)和[安全说明](../SECURITY.md)。

> **已有数据或刚换过源码目录？** Docker 根据项目名复用命名卷。复制仓库不会复制凭据，也不会隔离旧数据。先看[复用已有环境](#复用已有环境)，再执行启动命令。

## macOS

1. 按芯片类型安装 [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/)，启动 Docker Desktop，等待引擎就绪。
2. 打开“终端”。以下命令使用 [Homebrew](https://brew.sh/)，已有对应工具可跳过安装。项目调用 Bash 脚本，终端可以继续使用 zsh。

```bash
brew install git openssl@3
export PATH="$(brew --prefix openssl@3)/bin:$PATH"
docker version
docker compose version
```

3. **完整 Docker 部署**直接进入[获取源码和检查环境](#获取源码和检查环境)。如果提示挂载被拒绝，在 Docker Desktop 的文件共享设置中允许项目所在目录。
4. **本机开发**先安装 JDK 和 Node.js。通过 `brew --prefix` 获取实际安装路径，适用于 Apple 芯片与 Intel。随后[安装 Maven 和 pnpm](#安装-maven-和-pnpm)。

```bash
brew install openjdk@21 node@24
export JAVA_HOME="$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home"
export PATH="$JAVA_HOME/bin:$(brew --prefix node@24)/bin:$PATH"
```

## Windows

使用 **WSL 2 + Ubuntu + Docker Desktop**。项目依赖 Bash、Unix 进程管理和文件权限。PowerShell 只用来准备 WSL，所有项目命令在 Ubuntu 终端中执行。

1. 在管理员 PowerShell 中按[微软 WSL 安装指南](https://learn.microsoft.com/zh-cn/windows/wsl/install)安装 Ubuntu。已有 WSL 2 的用户可跳过安装。按提示重启 Windows，首次打开 Ubuntu 时创建 Linux 用户。

```powershell
wsl --install -d Ubuntu
```

2. 回到 PowerShell，确认 Ubuntu 对应的 `VERSION` 为 `2`。如果名称不同，使用列表中的实际名称。

```powershell
wsl --list --verbose
```

3. 安装 [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/)，选择 Linux 容器和 WSL 2 引擎。在 **Settings → Resources → WSL Integration** 启用该 Ubuntu 发行版并应用设置，详见 [Docker 的 WSL 集成说明](https://docs.docker.com/desktop/features/wsl/)。使用此方案时无需在 Ubuntu 内另装 Docker Engine。
4. 打开 **Ubuntu 终端**，执行以下命令。源码建议放在 Linux 家目录下，如 `~/src/iam`，避免跨文件系统的权限、换行符和依赖安装问题。参见[微软文件存储建议](https://learn.microsoft.com/zh-cn/windows/wsl/filesystems)。

```bash
sudo apt update
sudo apt install -y git curl ca-certificates openssl procps
docker version
docker compose version
```

5. **完整 Docker 部署**进入[获取源码和检查环境](#获取源码和检查环境)。**本机开发**继续[安装 Ubuntu 开发工具](#安装-ubuntu-开发工具)。请使用 WSL 内的 Java、Node.js 和 Git。
6. 启动成功后，用 Windows 浏览器访问 [IAM 登录页](http://127.0.0.1:18080/user/login)。在 Ubuntu 中执行状态、日志和停止命令，保留 WSL 会话直到本机开发进程停止。

## Linux

以下以 **Ubuntu 24.04 LTS** 为例。其他发行版请按 [Docker Engine 安装指南](https://docs.docker.com/engine/install/)选择对应发行版，安装 Docker Engine、Buildx 和 Compose 插件。

1. 安装基础工具。已有可用 Docker 环境可跳过引擎安装。

```bash
sudo apt update
sudo apt install -y git curl ca-certificates openssl procps
```

2. 首次安装先按 [Docker 官方 Ubuntu 指南](https://docs.docker.com/engine/install/ubuntu/#install-using-the-apt-repository)检查冲突包并配置官方 APT 软件源，然后执行以下命令。

```bash
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

3. 以运行项目的普通用户执行 `docker version`，确认同时显示 Client 和 Server。若访问被拒绝，请按[官方权限说明](https://docs.docker.com/engine/install/linux-postinstall/)配置访问。不要给 Docker 套接字开放所有用户写权限。
4. **完整 Docker 部署**进入[获取源码和检查环境](#获取源码和检查环境)。**本机开发**继续下一节。远程服务器可通过 [SSH 端口转发](#远程访问)访问演示页面。

### 安装 Ubuntu 开发工具

适用于 Linux 和 Windows 的 Ubuntu 终端。先按 [nvm 安装说明](https://github.com/nvm-sh/nvm#installing-and-updating)安装并加载 nvm，再运行以下命令。安装多个 JDK 时，选择 OpenJDK 21 的 `javac` 后再设置 `JAVA_HOME`。

```bash
sudo apt install -y openjdk-21-jdk
export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")"
export PATH="$JAVA_HOME/bin:$PATH"
nvm install 24
nvm use 24
```

### 安装 Maven 和 pnpm

仅本机开发需要。若 `mvn -v` 已显示 Maven 3.9.x 和 Java 21，跳过 Maven 安装。否则从 [Apache Maven](https://maven.apache.org/download.cgi) 获取 3.9.x 的二进制压缩包，按官网说明校验签名或摘要，解压到 `$HOME/.local/opt/maven`，确保该目录下有 `bin/mvn`。下例假定已将校验过的压缩包保存为 `$HOME/maven-bin.tar.gz`，目标目录为空。

```bash
mkdir -p "$HOME/.local/opt/maven"
tar -xzf "$HOME/maven-bin.tar.gz" -C "$HOME/.local/opt/maven" --strip-components=1
export PATH="$HOME/.local/opt/maven/bin:$PATH"
```

在同一终端安装仓库锁定的 pnpm，检查各工具实际版本。新终端需要重新加载版本和路径设置，可将所需的 `export` 行保存在个人的 `~/.zshrc` 或 `~/.bashrc` 中。

```bash
npm install --global --prefix "$HOME/.local" --ignore-scripts pnpm@11.29.1
export PATH="$HOME/.local/bin:$PATH"
java -version
mvn -v
node -v
pnpm --version
```

## 获取源码和检查环境

三种系统都在准备好的终端中执行。已取得源码时直接进入含 `pom.xml` 和 `scripts/` 的仓库根目录，跳过克隆。首次克隆若需要验证身份，使用已有读取权限的 GitHub 账号。

```bash
mkdir -p "$HOME/src"
cd "$HOME/src"
git clone --config core.autocrlf=false https://github.com/Unfish57/iam.git
cd iam
```

确认 Docker 正在运行 Linux 容器，Compose 支持 `up --wait`，并检查准备使用的项目是否已有数据卷。

```bash
docker info --format '{{.OSType}} {{.Architecture}}'
docker compose version
docker compose up --help | grep -- --wait
docker volume ls --filter name=iam-demo
docker volume ls --filter name=iam-local
```

- **完整 Docker 部署**预留 `18080`、`18082`、`18084–18086`、`18088`。在仓库根目录执行 `bash scripts/stack.sh up` 和 `bash scripts/stack.sh status`，再[验证登录与权限](#验证登录与权限)。详见 [Docker 服务清单](docker.md#首次运行)。
- **本机开发**另需 `18081`、`18083`、`18104–18106`、`18114–18116`、`13316`、`16389`、`18848`、`19848`、`19000`。停止已占用这些端口的同一套演示服务，再继续下一节。

## 本机开发启动

在项目根目录执行。第一次启动会打包 Java、安装前端和 OIDC 依赖、构建页面、启动基础组件并初始化 Nacos，完成后显示登录地址。无需另外运行 IDEA 或网页开发服务器。

```bash
bash scripts/platform.sh up
bash scripts/platform.sh status
node scripts/nacos.mjs --ha
curl -fsS http://127.0.0.1:18081/actuator/health
curl -fsS http://127.0.0.1:18083/actuator/health
```

两次健康检查都应返回 `UP`，Nacos 检查应列出 `iam-service` 的 18081、18083 和 `orders-example` 的 18082。若某个进程未启动，查看 `target/platform/` 中的 `iam-a.log`、`iam-b.log`、`orders.log`、`gateway.log` 或 `identity.log`。若要在 IDE 里调试，先停掉脚本托管的进程，再按 [IDEA 联调](deployment.md#本机-idea-联调)启动。

## 验证登录与权限

以下命令适用于两种方式。登录页应可访问，OIDC 的 `ready` 应包含 A 和 B。匿名访问订单接口应返回 `401`，表示未登录请求被拒绝。

```bash
curl -fsS -o /dev/null -w '登录页 HTTP %{http_code}\n' http://127.0.0.1:18080/user/login
curl -fsS http://127.0.0.1:18084/healthz
curl -sS -o /dev/null -w '匿名订单 HTTP %{http_code}\n' http://127.0.0.1:18082/orders
```

1. 打开 [IAM 登录页](http://127.0.0.1:18080/user/login)，使用[体验账号](../README.md#体验账号)。输入账号和密码后先点「获取验证码」，再输入 `123456`。
2. 用 `reader` 查看销售报表，确认无法导出。退出后用 `warehouse` 进入 WMS，确认可以拣货但不能复核。首次安装应加载演示数据，旧库沿用原有授权。
3. 打开 [Nacos 控制台](http://127.0.0.1:18088/)，在 public 命名空间核对两个 IAM 实例和一个订单实例。账号为 `nacos`，密码取自本机开发的 `.env.nacos` 或完整 Docker 部署的 `.env.stack` 中的 `NACOS_PASSWORD`。

## 停止和重启

| 部署方式 | 查看状态 | 停止 | 重新启动 |
| --- | --- | --- | --- |
| 完整 Docker 部署 | `bash scripts/stack.sh status` | `bash scripts/stack.sh down` | `bash scripts/stack.sh up` |
| 本机开发 | `bash scripts/platform.sh status` | `bash scripts/platform.sh down` | `bash scripts/platform.sh up` |

完整 Docker 部署停止后保留命名卷。本机开发停止后仍保留基础组件，确认其他应用没有使用这些组件时，可再执行以下命令。切换部署方式前也要释放 Nacos 控制台端口。

```bash
docker compose --env-file .env.nacos -f compose.yaml -f compose.nacos.yaml stop
```

## 复用已有环境

1. 在原目录停止应用写入，按[已有数据库](platform.md#已有数据库)检查卷名、备份和迁移状态。发现只有 MySQL 8.0 的旧卷时，先在原环境完成逻辑备份与迁移。
2. 按部署方式安全保留原目录中的配置。本机开发使用 `.env.nacos`、`.env.iam-jwt` 和 `.iam-secrets/`，完整 Docker 部署使用 `.env.stack` 和签名密钥卷。请用受限权限恢复到对应环境，不要提交凭据。换目录时在新目录重新构建，避免复用原路径的依赖、进程记录或绑定挂载。
3. 检查原目录中的应用与容器都已停止，再从新目录按原方式启动。凭据缺失时先恢复备份。不要通过删除卷或重建密钥排查登录错误。

## 远程访问

Linux 服务器上的演示端口只绑定回环地址。可在客户端另开终端，通过 SSH 转发门户、独立 OIDC 应用和 Nacos 控制台。将 `user@server` 替换为实际 SSH 登录地址，保持连接并用浏览器访问上文的 `127.0.0.1` 地址。远程验证订单接口时，在服务器终端执行 curl 命令。

```bash
ssh -N -o ExitOnForwardFailure=yes \
  -L 127.0.0.1:18080:127.0.0.1:18080 \
  -L 127.0.0.1:18084:127.0.0.1:18084 \
  -L 127.0.0.1:18085:127.0.0.1:18085 \
  -L 127.0.0.1:18086:127.0.0.1:18086 \
  -L 127.0.0.1:18088:127.0.0.1:18088 user@server
```

## 常见问题

| 现象 | 检查与处理 |
| --- | --- |
| Windows 上出现 `bash\r`、`$'\r'` 或挂载权限错误 | 在 WSL 的 Linux 家目录用 Git 克隆，确认脚本使用 LF 换行。已有改动先备份 |
| WSL 内找不到 Docker 或无法连接 | 确认 Docker Desktop 已启动，该发行版已启用 WSL Integration，在 Ubuntu 中重试 `docker version` |
| macOS 上 Maven 使用了其他 Java 版本 | 在当前终端重新设置 `JAVA_HOME` 和 `PATH`，以 `mvn -v` 显示的 Java 版本为准 |
| Linux 无法写入构建目录 | 核对项目及 `target/` 的所有者和挂载权限，使用同一个普通用户构建和启动 |
| 数据库或 Nacos 登录失败 | 先核对卷与配置是否配套。查看[运维手册](operations.md)和 [Docker 故障定位](docker.md#故障定位) |
