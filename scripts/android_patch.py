"""Sesuaikan proyek Android buatan `cap add android`: layar penuh mendatar, ikon, splash, versi."""
import glob, os, re, sys
from PIL import Image

APP = 'android/app'
RES = APP + '/src/main/res'
BG = (4, 26, 44, 255)
build = int(sys.argv[1])


def edit(path, old, new):
    s = open(path).read()
    if old not in s:
        sys.exit(f'{path}: tidak menemukan {old!r}')
    open(path, 'w').write(s.replace(old, new, 1))


manifest = APP + '/src/main/AndroidManifest.xml'
edit(manifest, 'android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"')

gradle = APP + '/build.gradle'
s = open(gradle).read()
s = re.sub(r'versionCode \d+', f'versionCode {build}', s)
s = re.sub(r'versionName "[^"]*"', f'versionName "1.0.{build}"', s)
s = s.replace('minifyEnabled true', 'minifyEnabled false')
open(gradle, 'w').write(s)

main = glob.glob(APP + '/src/main/java/**/MainActivity.java', recursive=True)[0]
package = re.search(r'package ([\w.]+);', open(main).read()).group(1)
open(main, 'w').write(f'''package {package};

import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {{
    @Override
    protected void onCreate(Bundle savedInstanceState) {{
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        fullscreen();
    }}

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {{
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) fullscreen();
    }}

    private void fullscreen() {{
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }}
}}
''')

icon = Image.open('public/icons/icon-512.png').convert('RGBA')


def centered(width, height, size):
    canvas = Image.new('RGBA', (width, height), BG)
    small = icon.resize((size, size), Image.LANCZOS)
    canvas.paste(small, ((width - size) // 2, (height - size) // 2), small)
    return canvas


for path in glob.glob(RES + '/mipmap-*/ic_launcher*.png'):
    w, h = Image.open(path).size
    if path.endswith('foreground.png'):
        # ikon adaptif: isi aman ada di dua pertiga bagian tengah
        layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        small = icon.resize((w * 2 // 3, h * 2 // 3), Image.LANCZOS)
        layer.paste(small, ((w - small.width) // 2, (h - small.height) // 2))
        layer.save(path)
    else:
        icon.resize((w, h), Image.LANCZOS).save(path)

for path in glob.glob(RES + '/values/ic_launcher_background.xml'):
    s = open(path).read()
    open(path, 'w').write(re.sub(r'>#[0-9A-Fa-f]+<', '>#041A2C<', s))

for path in glob.glob(RES + '/drawable*/splash.png'):
    w, h = Image.open(path).size
    centered(w, h, min(w, h) // 2).convert('RGB').save(path)
print('proyek Android disesuaikan, versi', build)
