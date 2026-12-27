"""Package HBD using the two pinned, official Electron distributions."""
import argparse
import hashlib
import json
import plistlib
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CACHE = HERE / '.cache'
DIST = HERE / 'dist'
ELECTRON = '45.8.2'
SHA256 = {
    'darwin-arm64': '4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e',
    'win32-x64': '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3',
}
VERSION = (ROOT / 'VERSION').read_text().strip()


def run(*args, **kwargs):
    subprocess.run([str(x) for x in args], check=True, **kwargs)


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as src:
        for chunk in iter(lambda: src.read(1048576), b''):
            h.update(chunk)
    return h.hexdigest()


def runtime(target):
    archive = CACHE / (target + '.zip')
    if not archive.exists() or digest(archive) != SHA256[target]:
        url = f'https://github.com/electron/electron/releases/download/v{ELECTRON}/electron-v{ELECTRON}-{target}.zip'
        run('curl', '-fLsS', '--retry', '3', url, '-o', archive)
        if digest(archive) != SHA256[target]:
            raise RuntimeError(f'Bad checksum for {archive}')
    return archive


def mac_icon(resources):
    folder = CACHE / 'hbd.iconset'
    folder.mkdir(exist_ok=True)
    for size in (16, 32, 128, 256, 512):
        for ratio in (1, 2):
            suffix = '@2x' if ratio == 2 else ''
            pixels = size * ratio
            output = folder / f'icon_{size}x{size}{suffix}.png'
            run('sips', '-s', 'format', 'png', '-z', pixels, pixels,
                ROOT / 'favicon.svg', '--out', output, stdout=subprocess.DEVNULL)
    run('iconutil', '-c', 'icns', folder, '-o', resources / 'electron.icns')


def bundle_mac(folder):
    bundle = folder / 'HBD IV.app'
    (folder / 'Electron.app').rename(bundle)
    contents = bundle / 'Contents'
    plist = contents / 'Info.plist'
    info = plistlib.loads(plist.read_bytes())
    info.pop('ElectronAsarIntegrity', None)
    info.update(CFBundleIdentifier='dev.nerva0.hbd.iv', CFBundleName='HBD IV',
                CFBundleDisplayName='HBD IV', CFBundleExecutable='HBD IV',
                CFBundleShortVersionString=VERSION.split('-')[0],
                CFBundleVersion=VERSION.split('-')[0], LSApplicationCategoryType='public.app-category.games')
    plist.write_bytes(plistlib.dumps(info))
    mac_icon(contents / 'Resources')
    exe = contents / 'MacOS' / 'HBD IV'
    exe.with_name('Electron').rename(exe)
    return exe, contents / 'Resources'


def install(resources):
    (resources / 'default_app.asar').unlink()
    app = resources / 'app'
    site = app / 'v4'
    site.mkdir(parents=True)
    manifest = dict(name='hbd-iv', productName='HBD IV', version=VERSION, main='main.cjs')
    (app / 'package.json').write_text(json.dumps(manifest), encoding='utf-8')
    shutil.copyfile(HERE / 'main.cjs', app / 'main.cjs')
    for file in ('index.html', 'styles.css', 'VERSION', 'favicon.svg', 'docs/CREDITS.md'):
        shutil.copy(ROOT / file, site)
    for folder in ('src', 'vendor', 'assets'):
        shutil.copytree(ROOT / folder, site / folder, ignore=shutil.ignore_patterns('.DS_Store'))


def package(target, smoke):
    mac = target == 'darwin-arm64'
    if mac and sys.platform != 'darwin':
        raise RuntimeError('macOS required for code signing')
    archive = runtime(target)
    folder = DIST / ('HBD-IV-' + target)
    if folder.exists():
        shutil.rmtree(folder)
    folder.mkdir()
    if mac:
        run('ditto', '-x', '-k', archive, folder)
        exe, resources = bundle_mac(folder)
    else:
        with zipfile.ZipFile(archive) as source:
            source.extractall(folder)
        exe, resources = folder / 'HBD IV.exe', folder / 'resources'
        (folder / 'electron.exe').rename(exe)
    install(resources)
    if mac:
        bundle = folder / 'HBD IV.app'
        run('codesign', '--force', '--deep', '--sign', '-', bundle)
        run('codesign', '--verify', '--deep', '--strict', bundle)
    if smoke and ((mac and sys.platform == 'darwin') or (not mac and sys.platform == 'win32')):
        run(exe, '--hbd-smoke', timeout=100)
    output = DIST / f'HBD-IV-{VERSION}-{target}.zip'
    if mac:
        run('ditto', '-c', '-k', '--keepParent', '--norsrc', folder, output)
    else:
        shutil.make_archive(str(output.with_suffix('')), 'zip', DIST, folder.name)
    with zipfile.ZipFile(output) as product:
        if product.testzip() or not any(s.endswith('/app/v4/index.html') for s in product.namelist()):
            raise RuntimeError('Bad package')
    checksum = f'{digest(output)}  {output.name}\n'
    output.with_suffix('.zip.sha256').write_text(checksum)
    print(checksum, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('target', choices=[*SHA256, 'all'], nargs='?', default='all')
    parser.add_argument('--smoke', action='store_true', help='launch the matching host build before archiving')
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True)
    DIST.mkdir(exist_ok=True)
    for target in SHA256 if args.target == 'all' else [args.target]:
        package(target, args.smoke)
