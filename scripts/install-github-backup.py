"""Install the per-user Mac timer after github-backup.mjs init. No credentials in the plist."""
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys

os.umask(0o077)
base = Path.home() / 'Library/Application Support/Rhythm/Offsite'
worker = Path(__file__).resolve().with_name('github-backup.mjs')
label = 'personal.rhythm.github-backup'
domain = 'gui/' + str(os.getuid())
service = domain + '/' + label
agent = Path.home() / 'Library/LaunchAgents' / (label + '.plist')
if not (base / 'config.json').is_file():
    raise SystemExit('请先初始化 GitHub 备份。')
if agent.exists() and plistlib.loads(agent.read_bytes()).get('ProgramArguments', [None, None])[1] != str(worker):
    raise SystemExit('已有另一个安装位置，保留原任务。')
loaded = subprocess.run(['/bin/launchctl', 'print', service], capture_output=True).returncode == 0
if sys.argv[1:] == ['--remove']:
    if loaded:
        subprocess.run(['/bin/launchctl', 'bootout', service], check=True)
    agent.unlink(missing_ok=True)
    print('定时任务已移除。备份和恢复密钥均已保留。')
    raise SystemExit(0)
if sys.argv[1:]:
    raise SystemExit('只支持 --remove 或无参数。')
node = subprocess.check_output(['node', '-p', 'process.execPath'], text=True).strip()
paths = []
for binary in ('gh', 'age'):
    path = shutil.which(binary)
    if not path:
        raise SystemExit('缺少 ' + binary)
    paths.append(str(Path(path).parent))
env_path = ':'.join(dict.fromkeys(paths + ['/usr/bin', '/bin', '/usr/sbin', '/sbin']))
job = {'Label': label, 'ProgramArguments': [node, str(worker), 'sync'], 'RunAtLoad': True,
       'StartInterval': 900, 'ProcessType': 'Background', 'Umask': 0o077,
       'EnvironmentVariables': {'PATH': env_path}, 'StandardErrorPath': str(base / 'worker-errors.log')}
agent.parent.mkdir(parents=True, exist_ok=True)
if loaded:
    subprocess.run(['/bin/launchctl', 'bootout', service], check=True)
tmp = agent.with_suffix('.tmp')
tmp.write_bytes(plistlib.dumps(job))
tmp.replace(agent)
subprocess.run(['/bin/launchctl', 'bootstrap', domain, str(agent)], check=True)
print('定时备份已安装：登录时运行，之后每 15 分钟检查。')
