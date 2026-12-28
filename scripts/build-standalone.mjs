import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const assetsDir = path.join(distDir, 'assets');
const files = fs.readdirSync(assetsDir);

const cssFile = files.find((f) => f.endsWith('.css'));
const jsFile = files.find((f) => f.endsWith('.js'));

if (!cssFile || !jsFile) {
  throw new Error('Built CSS/JS files not found in dist/assets. Run npm run build first.');
}

const css = fs
  .readFileSync(path.join(assetsDir, cssFile), 'utf8')
  .replace(/<\/style/gi, '<\\/style');
const js = fs
  .readFileSync(path.join(assetsDir, jsFile), 'utf8')
  .replace(/<\/script/gi, '<\\/script');

const html = `<!doctype html>
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>QUAD-X | 8-DOF Quadruped Robot Control System</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
      rel="stylesheet"
    />
    <style>${css}</style>
  </head>
  <body class="bg-[#070a0f] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200">
    <div id="root"></div>
    <script>${js}</script>
  </body>
</html>
`;

const outPath = path.join(root, 'quad-x-standalone.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Generated ${outPath} (${html.length} bytes)`);
