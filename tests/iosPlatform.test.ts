import { describe, expect, it } from 'vitest';

const loadNodeModule = <T>(id: string): Promise<T> =>
  import(/* @vite-ignore */ id) as Promise<T>;

interface FsPromisesApi {
  readFile: {
    (path: string, encoding: 'utf8'): Promise<string>;
    (path: string): Promise<Uint8Array>;
  };
}

interface PathApi {
  dirname: (p: string) => string;
  resolve: (...segments: string[]) => string;
}

interface UrlApi {
  fileURLToPath: (url: string) => string;
}

async function resolveProjectFile(...segments: string[]): Promise<string> {
  const path = await loadNodeModule<PathApi>('node:path');
  const { fileURLToPath } = await loadNodeModule<UrlApi>('node:url');
  const testsDir = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(testsDir, '..', ...segments);
}

describe('iOS platform configuration & assets', () => {
  it('configures Capacitor iOS WKWebView defaults cleanly', async () => {
    const fs = await loadNodeModule<FsPromisesApi>('node:fs/promises');
    const configPath = await resolveProjectFile('capacitor.config.ts');
    const text = await fs.readFile(configPath, 'utf8');

    expect(text).toContain("appId: 'com.aceacademy.baseball'");
    expect(text).toContain("contentInset: 'never'");
    expect(text).toContain('scrollEnabled: false');
    expect(text).toContain("backgroundColor: '#0f2942'");
    expect(text).toContain('allowsLinkPreview: false');
  });

  it('locks Info.plist to landscape orientations and full screen mode', async () => {
    const fs = await loadNodeModule<FsPromisesApi>('node:fs/promises');
    const plistPath = await resolveProjectFile('ios', 'App', 'App', 'Info.plist');
    const plist = await fs.readFile(plistPath, 'utf8');

    expect(plist).toContain('<string>UIInterfaceOrientationLandscapeLeft</string>');
    expect(plist).toContain('<string>UIInterfaceOrientationLandscapeRight</string>');
    expect(plist).not.toContain('<string>UIInterfaceOrientationPortrait</string>');
    expect(plist).not.toContain('<string>UIInterfaceOrientationPortraitUpsideDown</string>');
    expect(plist).toContain('<key>UIRequiresFullScreen</key>');
    expect(plist).toContain('<key>UIStatusBarHidden</key>');
    expect(plist).toContain('<string>青春全垒打</string>');
  });

  it('aligns Xcode project versions with package.json and a positive build number', async () => {
    const fs = await loadNodeModule<FsPromisesApi>('node:fs/promises');
    const pkgPath = await resolveProjectFile('package.json');
    const pkg = JSON.parse(await fs.readFile(pkgPath, 'utf8')) as { version: string };
    const pbxPath = await resolveProjectFile(
      'ios',
      'App',
      'App.xcodeproj',
      'project.pbxproj'
    );
    const pbx = await fs.readFile(pbxPath, 'utf8');

    const escapedVersion = pkg.version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const marketingMatches =
      pbx.match(new RegExp(`MARKETING_VERSION = ${escapedVersion};`, 'g')) ?? [];
    const buildMatches = Array.from(
      pbx.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g),
      (m) => Number(m[1])
    );
    expect(marketingMatches.length).toBeGreaterThanOrEqual(2);
    expect(buildMatches.length).toBeGreaterThanOrEqual(2);
    for (const buildNum of buildMatches) {
      expect(buildNum).toBeGreaterThan(0);
    }
  });

  it('provides a valid landscape PWA manifest and PNG icons including iOS AppIcon', async () => {
    const fs = await loadNodeModule<FsPromisesApi>('node:fs/promises');
    const manifestPath = await resolveProjectFile('public', 'manifest.webmanifest');
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')) as {
      display: string;
      orientation: string;
      icons: Array<{ src: string; sizes: string; type: string }>;
    };

    expect(manifest.display).toBe('fullscreen');
    expect(manifest.orientation).toBe('landscape');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);

    const iconPaths = await Promise.all(
      manifest.icons.map((icon) =>
        resolveProjectFile('public', ...icon.src.replace(/^\//, '').split('/'))
      )
    );
    const pngPaths = [
      await resolveProjectFile('public', 'apple-touch-icon.png'),
      await resolveProjectFile(
        'ios',
        'App',
        'App',
        'Assets.xcassets',
        'AppIcon.appiconset',
        'AppIcon-512@2x.png'
      ),
      ...iconPaths,
    ];

    for (const filePath of pngPaths) {
      const bytes = await fs.readFile(filePath);
      expect(bytes.length).toBeGreaterThan(100);
      expect(Array.from(bytes.slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
    }
  });

  it('includes macOS GitHub Actions iOS workflow supporting unsigned and signed IPA builds', async () => {
    const fs = await loadNodeModule<FsPromisesApi>('node:fs/promises');
    const wfPath = await resolveProjectFile('.github', 'workflows', 'ios-build.yml');
    const wf = await fs.readFile(wfPath, 'utf8');

    expect(wf).toContain('macos-latest');
    expect(wf).toContain('pod install');
    expect(wf).toContain('xcodebuild');
    expect(wf).toContain('Payload/App.app');
    expect(wf).toContain('APPLE_P12_BASE64');
  });
});
