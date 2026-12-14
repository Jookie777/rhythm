# 谁在运行 GitHub 备份？

是你 Mac 上的 `launchd`（macOS 自带的任务管理器）。登录时系统会加载名为 `personal.rhythm.github-backup` 的用户任务。它在加载时运行一次，之后每 900 秒启动一次 **Node.js 进程**，执行：

```sh
node scripts/github-backup.mjs sync
```

这条命令检查一遍就退出。在两次检查之间，没有节律的上传进程常驻，也不需要打开 Chrome、终端或 `127.0.0.1:5173`。

```mermaid
flowchart LR
  browser["节律网页 · IndexedDB"] -->|提交改动| server["本机预览服务 :5173"]
  server -->|写入完整快照| file["桌面 · latest.json"]
  file -->|读取| worker["Node.js 备份脚本"]
  timer["macOS launchd"] -->|每 15 分钟启动| worker
  worker -->|有变化：压缩、加密、上传| repo["GitHub 私有仓库"]
```

**写桌面文件和上传到 GitHub 是两件事。** 例如，写完手记，看到「设备与备份」里的**本机备份**时间更新，就可以关掉网页和预览服务。届时后台脚本可以直接读桌面文件。反过来，如果改动还只在浏览器里，后台脚本读不到；需要用原来的浏览器重新打开本机版，让它补写文件。

| 代码 | 谁运行、具体做什么 |
| --- | --- |
| [install-github-backup.py](../scripts/install-github-backup.py) | 安装时运行一次。它生成 `~/Library/LaunchAgents/personal.rhythm.github-backup.plist`，写入本机 Node 和脚本的绝对路径、`RunAtLoad=true` 和 `StartInterval=900`，再用 `launchctl` 向 macOS 注册任务。Python 不参与每次上传。 |
| [local-backup.mjs](../scripts/local-backup.mjs) | 由[本机预览服务](../scripts/serve.mjs)调用。它校验浏览器交来的完整记录，写入 `~/Desktop/节律数据/<浏览器配置>/latest.json`，并保留历史版本。 |
| [github-backup.mjs](../scripts/github-backup.mjs) | 由 `launchd` 定时启动。它确认 GitHub 账号和目标私有仓库，比较 JSON 的 SHA-256 摘要以及远端文件版本。两者都与上次成功上传一致就退出；否则用 gzip 压缩、用 age 公钥加密，再用 `gh api` 提交密文。收到 GitHub 确认后才记下成功时间。 |

远端保存的是每次成功检查时的完整快照，之前上传过的版本可以在 GitHub 文件历史中找到。休眠、关机、退出 macOS 登录或断网都可能让间隔超过 15 分钟；恢复运行并联网后，下次检查会补传桌面上的最新版本。

## 怎么查看或停用？

查看 macOS 注册的任务，无需进入源码目录：

```sh
launchctl print "gui/$(id -u)/personal.rhythm.github-backup"
```

如果能看到任务，且显示 `state = not running`、`last exit code = 0`，表示**上次正常结束，现在空闲**。最近一次检查和成功上传的时间，可以在源码目录运行 `node scripts/github-backup.mjs status` 查看。想测试恢复，用 `node scripts/github-backup.mjs verify` 下载并解密核对，不会替换浏览器里的记录。

要停止自动上传，在源码目录运行 `python3 scripts/install-github-backup.py --remove`；要重新启用，运行同一脚本但不加 `--remove`。停用不会删除已有备份。安装器会记录绝对路径，因此移动源码目录前应先停用，移动后从新位置重新安装。

**仓库里保存的是可重建的代码和安装器。** 本机生成的 plist、运行状态、GitHub 凭据和恢复私钥都不需要提交。换电脑时，按[恢复说明](GitHub备份恢复.md)取回数据；要让新电脑也定时上传，再按 [README 的安装步骤](../README.md#可选自动备份到个人-github) 注册任务。仅克隆仓库不会启动任何后台进程。
