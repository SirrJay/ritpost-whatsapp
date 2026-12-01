// Renders build/icon.svg to the 1024 px PNG that electron-builder turns into the Windows .ico and the Mac .icns,
// plus the 256 px copy the app window uses. Uses the Chrome or Edge already installed on this computer.
import { execFileSync } from 'node:child_process';
import { existsSync, copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const svg = path.join(root, 'build', 'icon.svg');
const browsers = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
];
const browser = browsers.find(existsSync);
if (!browser) throw new Error('Install Google Chrome or Microsoft Edge to render the icon.');

function render(size, out) {
  const profile = mkdtempSync(path.join(tmpdir(), 'rpicon-'));
  const page = path.join(profile, 'icon.html');
  writeFileSync(page, `<!doctype html><style>html,body{margin:0;background:transparent;overflow:hidden}</style><img src="${pathToFileURL(svg)}" width="${size}" height="${size}" style="display:block">`);
  execFileSync(browser, ['--headless=new', '--disable-gpu', `--user-data-dir=${path.join(profile, 'u')}`, '--allow-file-access-from-files', '--hide-scrollbars', '--default-background-color=00000000', `--window-size=${size},${size}`, `--screenshot=${out}`, pathToFileURL(page).toString()], { stdio: 'ignore' });
  rmSync(profile, { recursive: true, force: true });
  if (!existsSync(out)) throw new Error(`Could not render ${out}`);
}

render(1024, path.join(root, 'build', 'icon.png'));
render(256, path.join(root, 'src', 'ui', 'icon.png'));
copyFileSync(path.join(root, 'src', 'ui', 'icon.png'), path.join(root, 'build', 'icon-256.png'));
console.log('icons ready: build/icon.png (1024), src/ui/icon.png (256)');
