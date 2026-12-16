const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { buildStaticDist } = require('./build');
const { resolveApkVersion, injectApkVersionIntoHtml } = require('../lib/apk-config');
const { patchAndroidManifestWidgets, configureAndroidWidgets } = require('../lib/android-widgets');

function normalizeApiOrigin(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

function escapeAttr(val) {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectApiOriginIntoHtml(html, apiOrigin) {
  const cleanOrigin = normalizeApiOrigin(apiOrigin);
  if (!cleanOrigin || typeof html !== 'string') return html;
  const metaTag = `<meta name="zad-api-origin" content="${escapeAttr(cleanOrigin)}">`;
  if (/<meta\s+name="zad-api-origin"\s+content="[^"]*"\s*>/i.test(html)) {
    return html.replace(/<meta\s+name="zad-api-origin"\s+content="[^"]*"\s*>/i, metaTag);
  }
  return html.replace('</head>', `${metaTag}\n</head>`);
}

function patchAndroidManifestXml(xml) {
  if (typeof xml !== 'string' || !xml.trim()) return xml;
  let next = xml;

  const permissions = [
    'android.permission.INTERNET',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.SCHEDULE_EXACT_ALARM',
    'android.permission.USE_EXACT_ALARM',
    'android.permission.RECEIVE_BOOT_COMPLETED',
    'android.permission.WAKE_LOCK',
  ];

  const missingPerms = permissions.filter((perm) => !next.includes(perm));
  if (missingPerms.length > 0) {
    const permBlock = missingPerms
      .map((perm) => `    <uses-permission android:name="${perm}" />`)
      .join('\n');
    if (next.includes('</manifest>')) {
      next = next.replace('</manifest>', `${permBlock}\n</manifest>`);
    }
  }

  if (!/android:supportsRtl\s*=/.test(next)) {
    next = next.replace(/<application(\s)/, '<application android:supportsRtl="true"$1');
  }

  next = patchAndroidManifestWidgets(next);

  return next;
}

function patchAndroidBuildGradle(gradle, options = {}) {
  if (typeof gradle !== 'string' || !gradle.trim()) return gradle;
  let next = gradle;
  const rawRun = options.versionCode != null ? options.versionCode : (process.env.HASSANA_APK_VERSION_CODE || process.env.GITHUB_RUN_NUMBER || '');
  const parsed = Number.parseInt(String(rawRun).trim(), 10);
  if (Number.isFinite(parsed) && parsed > 0) {
    const code = Math.max(1, 100 + parsed);
    const verName = `1.0.${parsed}`;
    next = next.replace(/(\bversionCode\s+)\d+/, `$1${code}`);
    next = next.replace(/(\bversionName\s+["'])[^"']*(["'])/, `$1${verName}$2`);
  }

  const releaseSigning =
    options.releaseSigning !== undefined
      ? Boolean(options.releaseSigning)
      : process.env.HASSANA_RELEASE_SIGNING === 'true';
  if (releaseSigning) {
    if (!/\bsigningConfigs\s*\{/.test(next) && /\bbuildTypes\s*\{/.test(next)) {
      const signingBlock = `    signingConfigs {\n        release {\n            storeFile file("hassana-release.keystore")\n            storePassword System.getenv("HASSANA_KEYSTORE_PASSWORD")\n            keyAlias System.getenv("HASSANA_KEY_ALIAS")\n            keyPassword System.getenv("HASSANA_KEY_PASSWORD")\n        }\n    }\n`;
      next = next.replace(/(\s*buildTypes\s*\{)/, `\n${signingBlock}$1`);
    }
    if (!/signingConfig\s+signingConfigs\.release/.test(next)) {
      next = next.replace(
        /(buildTypes\s*\{[\s\S]*?\brelease\s*\{)/,
        `$1\n            signingConfig signingConfigs.release`
      );
    }
  }

  return next;
}

function prepareApkDist(
  rootDir = path.resolve(__dirname, '..'),
  apiOrigin = process.env.HASSANA_API_ORIGIN || '',
  apkVersion = ''
) {
  const distDir = buildStaticDist(rootDir);
  const cleanOrigin = normalizeApiOrigin(apiOrigin);
  const cleanVersion = apkVersion ? String(apkVersion).trim() : resolveApkVersion({ rootDir });
  const indexPath = path.join(distDir, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');
  if (cleanOrigin) {
    html = injectApiOriginIntoHtml(html, cleanOrigin);
  }
  if (cleanVersion) {
    html = injectApkVersionIntoHtml(html, cleanVersion);
  }
  fs.writeFileSync(indexPath, html, 'utf8');
  return { distDir, apiOrigin: cleanOrigin, apkVersion: cleanVersion };
}

function resizePng(srcPath, destPath, size) {
  try {
    execFileSync('convert', [srcPath, '-resize', `${size}x${size}`, destPath], { stdio: 'ignore' });
    return true;
  } catch {}
  try {
    execFileSync(
      'python3',
      [
        '-c',
        'import sys; from PIL import Image; im = Image.open(sys.argv[1]); im.resize((int(sys.argv[3]), int(sys.argv[3])), Image.LANCZOS).save(sys.argv[2])',
        srcPath,
        destPath,
        String(size),
      ],
      { stdio: 'ignore' }
    );
    return true;
  } catch {}
  fs.copyFileSync(srcPath, destPath);
  return false;
}

function configureAndroidProject(rootDir = path.resolve(__dirname, '..')) {
  const androidDir = path.join(rootDir, 'android');
  const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(manifestPath)) {
    const current = fs.readFileSync(manifestPath, 'utf8');
    const patched = patchAndroidManifestXml(current);
    if (patched !== current) {
      fs.writeFileSync(manifestPath, patched, 'utf8');
    }
  }

  const gradlePath = path.join(androidDir, 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    const currentGradle = fs.readFileSync(gradlePath, 'utf8');
    const patchedGradle = patchAndroidBuildGradle(currentGradle);
    if (patchedGradle !== currentGradle) {
      fs.writeFileSync(gradlePath, patchedGradle, 'utf8');
    }
  }

  const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
  const icon512 = path.join(rootDir, 'public', 'icons', 'icon-512.png');
  const icon192 = path.join(rootDir, 'public', 'icons', 'icon-192.png');
  const iconSrc = fs.existsSync(icon512) ? icon512 : icon192;

  if (fs.existsSync(resDir) && fs.existsSync(iconSrc)) {
    const anydpiDir = path.join(resDir, 'mipmap-anydpi-v26');
    if (fs.existsSync(anydpiDir)) {
      fs.rmSync(anydpiDir, { recursive: true, force: true });
    }
    const densities = [
      ['mipmap-mdpi', 48],
      ['mipmap-hdpi', 72],
      ['mipmap-xhdpi', 96],
      ['mipmap-xxhdpi', 144],
      ['mipmap-xxxhdpi', 192],
    ];
    for (const [folder, size] of densities) {
      const targetDir = path.join(resDir, folder);
      fs.mkdirSync(targetDir, { recursive: true });
      const launcherPath = path.join(targetDir, 'ic_launcher.png');
      const roundPath = path.join(targetDir, 'ic_launcher_round.png');
      const fgPath = path.join(targetDir, 'ic_launcher_foreground.png');
      resizePng(iconSrc, launcherPath, size);
      fs.copyFileSync(launcherPath, roundPath);
      fs.copyFileSync(launcherPath, fgPath);
    }

    const drawableDir = path.join(resDir, 'drawable');
    fs.mkdirSync(drawableDir, { recursive: true });
    const smallIconXml = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M14.5,3.2C9.7,3.8 6,7.9 6,12.8c0,5.3 4.3,9.6 9.6,9.6c1.9,0 3.7,-0.6 5.2,-1.6c-4,-0.3 -7.2,-3.6 -7.2,-7.7c0,-3.6 2.5,-6.6 5.8,-7.5C17.9,3.9 16.3,3 14.5,3.2z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M18.2,7.2l0.6,1.6l1.6,0.6l-1.6,0.6l-0.6,1.6l-0.6,-1.6L16,9.4l1.6,-0.6z" />
</vector>
`;
    fs.writeFileSync(path.join(drawableDir, 'ic_stat_hassana.xml'), smallIconXml, 'utf8');
  }

  configureAndroidWidgets(androidDir);

  if (fs.existsSync(manifestPath)) {
    const finalManifest = fs.readFileSync(manifestPath, 'utf8');
    for (const cls of ['PrayerWidgetProvider', 'CalendarWidgetProvider', 'DuaWidgetProvider', 'AdhkarWidgetProvider']) {
      if (!finalManifest.includes(cls)) {
        throw new Error(`Missing widget receiver ${cls} in ${manifestPath}`);
      }
    }
    const exportedCount = (finalManifest.match(/android:exported="true"/g) || []).length;
    if (exportedCount < 4) {
      throw new Error(`Expected exported=true on widget receivers in ${manifestPath}`);
    }
  }

  const pluginsJsonPath = path.join(androidDir, 'app', 'src', 'main', 'assets', 'capacitor.plugins.json');
  if (fs.existsSync(pluginsJsonPath)) {
    const pluginsList = JSON.parse(fs.readFileSync(pluginsJsonPath, 'utf8'));
    const hasLocalNotif = Array.isArray(pluginsList) && pluginsList.some((p) => p && p.pkg === '@capacitor/local-notifications');
    if (!hasLocalNotif) {
      throw new Error('Capacitor @capacitor/local-notifications plugin was not synced into android/app/src/main/assets/capacitor.plugins.json');
    }
  }

  return androidDir;
}

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  const rootDir = path.resolve(__dirname, '..');
  if (args.has('--configure-android')) {
    const out = configureAndroidProject(rootDir);
    console.log(`Configured Android project at ${out}`);
  } else {
    const { distDir, apiOrigin } = prepareApkDist(rootDir, process.env.HASSANA_API_ORIGIN || '');
    console.log(`Prepared APK dist at ${distDir}${apiOrigin ? ` (API origin: ${apiOrigin})` : ''}`);
  }
}

module.exports = {
  normalizeApiOrigin,
  injectApiOriginIntoHtml,
  patchAndroidManifestXml,
  patchAndroidBuildGradle,
  prepareApkDist,
  configureAndroidProject,
};
