#!/usr/bin/env bash
# EvalReport: genera dist/ sin modificar el código fuente.
# Uso: ./min.sh  (requiere Node.js 18+ y npm)
# Script completo: no copiar únicamente el bloque JavaScript interno.
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
TOOLS="$ROOT/.build-tools"
DIST="$ROOT/dist"

for cmd in node npm; do
  command -v "$cmd" >/dev/null 2>&1 || { echo "Error: instala Node.js 18 o posterior (incluye npm)." >&2; exit 1; }
done
node -e 'if (+process.versions.node.split(".")[0] < 18) { console.error("Se requiere Node.js 18 o posterior."); process.exit(1); }'
for path in index.html css js libs about.md; do
  [[ -e "$ROOT/$path" ]] || { echo "Error: falta $path. Coloca min.sh en la raíz de EvalReport." >&2; exit 1; }
done
if [[ -L "$DIST" || ( -e "$DIST" && ! -d "$DIST" ) ]]; then
  echo "Error: dist debe ser un directorio normal, no un enlace ni un archivo." >&2
  exit 1
fi

# Dependencias de compilación aisladas: nunca se copian al servidor.
mkdir -p "$TOOLS"
MANIFEST='{"name":"evalreport-build-tools","version":"1.0.0","private":true,"dependencies":{"terser":"5.31.6","javascript-obfuscator":"4.1.1","clean-css":"5.3.3","html-minifier-terser":"7.2.0"}}'
if [[ ! -f "$TOOLS/package.json" ]] || [[ "$(cat "$TOOLS/package.json")" != "$MANIFEST" ]]; then
  printf '%s\n' "$MANIFEST" > "$TOOLS/package.json"
  rm -f -- "$TOOLS/package-lock.json"
  npm --prefix "$TOOLS" install --no-audit --no-fund
elif ! node -e 'const req = require("node:module").createRequire(require("node:path").join(process.argv[1], "package.json")); try { for (const n of ["terser", "javascript-obfuscator", "clean-css", "html-minifier-terser"]) req(n); } catch { process.exit(1); }' "$TOOLS"; then
  if [[ -f "$TOOLS/package-lock.json" ]]; then
    npm --prefix "$TOOLS" ci --no-audit --no-fund
  else
    npm --prefix "$TOOLS" install --no-audit --no-fund
  fi
fi

# Compilar en un directorio temporal; conservar dist anterior si algo falla.
WORK="$(mktemp -d "$ROOT/.dist-build.XXXXXX")"
STAGE="$WORK/new"
mkdir -p "$STAGE"
cleanup() {
  if [[ -d "$WORK/old" && ! -e "$DIST" ]]; then
    if ! mv -- "$WORK/old" "$DIST"; then
      echo "No se pudo restaurar dist. Copia anterior en $WORK/old" >&2
      return
    fi
  fi
  rm -rf -- "$WORK"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo 'Compilando EvalReport…'
node - "$ROOT" "$STAGE" "$TOOLS" <<'EVALREPORT_BUILD_JS'
const fs = require('node:fs/promises');
const path = require('node:path');
const {createRequire} = require('node:module');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const [root, out, tools] = process.argv.slice(2);
const req = createRequire(path.join(tools, 'package.json'));
const {minify: minifyJS} = req('terser');
const Obfuscator = req('javascript-obfuscator');
const CleanCSS = req('clean-css');
const {minify: minifyHTML} = req('html-minifier-terser');
let originalBytes = 0, outputBytes = 0;

function ignored(name) {
  return name.startsWith('.') || name === 'node_modules' || /\.map$/i.test(name);
}
async function write(rel, data, originalSize) {
  const dest = path.join(out, rel);
  await fs.mkdir(path.dirname(dest), {recursive:true});
  await fs.writeFile(dest, data);
  const size = Buffer.byteLength(data);
  originalBytes += originalSize;
  outputBytes += size;
  console.log(`  ${rel}: ${originalSize} → ${size} bytes`);
}
async function processFile(rel, mode) {
  const src = path.join(root, rel);
  const raw = await fs.readFile(src);
  const ext = path.extname(rel).toLowerCase();
  let result = raw;
  if (mode === 'js' && ext === '.js' && !/\.min\.js$/i.test(rel)) {
    const min = await minifyJS(raw.toString('utf8'), {
      ecma: 2020,
      compress: {passes: 2},
      mangle: {toplevel: false},
      format: {comments: false},
      sourceMap: false
    });
    if (!min.code && raw.toString('utf8').trim()) throw new Error(`Terser no produjo código: ${rel}`);
    // Los módulos de EvalReport comparten window.ER. No renombrar API ni propiedades.
    result = Obfuscator.obfuscate(min.code || '', {
      target: 'browser-no-eval',
      compact: true,
      identifierNamesGenerator: 'hexadecimal',
      // Evita colisiones entre los auxiliares globales generados en archivos distintos.
      identifiersPrefix: 'er' + createHash('sha256').update(rel).digest('hex').slice(0,12),
      renameGlobals: false,
      renameProperties: false,
      transformObjectKeys: false,
      stringArray: true,
      stringArrayThreshold: 0.5,
      stringArrayEncoding: ['base64'],
      controlFlowFlattening: false,
      deadCodeInjection: false,
      debugProtection: false,
      selfDefending: false,
      disableConsoleOutput: false,
      splitStrings: false,
      sourceMap: false,
      seed: 42
    }).getObfuscatedCode();
  } else if (mode === 'css' && ext === '.css' && !/\.min\.css$/i.test(rel)) {
    const min = new CleanCSS({level: 1, rebase: false, inline: ['none']}).minify(raw.toString('utf8'));
    if (min.errors.length) throw new Error(`${rel}: ${min.errors.join('; ')}`);
    for (const warning of min.warnings) console.warn(`  Aviso CSS (${rel}): ${warning}`);
    result = min.styles;
  } else if (mode === 'html') {
    const about = JSON.stringify(await fs.readFile(path.join(root,'about.md'),'utf8')).replace(/</g,'\\u003c');
    const html = raw.toString('utf8').replace(/(<script type="application\/json" id="about-source">)[\s\S]*?(<\/script>)/, (_,a,b)=>a+about+b);
    result = await minifyHTML(html, {
      collapseWhitespace: true,
      conservativeCollapse: true,
      removeComments: true,
      removeOptionalTags: false,
      removeAttributeQuotes: false,
      minifyJS: true,
      minifyCSS: true,
      collapseInlineTagWhitespace: false,
      sortAttributes: false,
      sortClassName: false
    });
  }
  await write(rel, result, raw.length);
  if (ext === '.js') execFileSync(process.execPath, ['--check', path.join(out, rel)], {stdio:'inherit'});
}
async function walk(rel, mode, optional = false) {
  const dir = path.join(root, rel);
  let entries;
  try { entries = await fs.readdir(dir, {withFileTypes:true}); }
  catch (e) { if (optional && e.code === 'ENOENT') return; throw e; }
  entries.sort((a,b) => a.name.localeCompare(b.name));
  await fs.mkdir(path.join(out, rel), {recursive:true});
  for (const entry of entries) {
    if (ignored(entry.name)) continue;
    const sub = path.join(rel, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Enlace simbólico no permitido: ${sub}`);
    if (entry.isDirectory()) await walk(sub, mode);
    else if (entry.isFile()) await processFile(sub, mode);
  }
}
async function main() {
  await processFile('index.html', 'html');
  await processFile('about.md', 'copy');
  await walk('css', 'css');
  await walk('js', 'js');
  // Bibliotecas de terceros (incluidas las licencias): sin modificaciones.
  await walk('libs', 'copy');
  for (const dir of ['assets','images','img','icons','fonts']) await walk(dir, 'copy', true);
  for (const name of ['favicon.ico','favicon.svg','robots.txt','manifest.json','manifest.webmanifest','apple-touch-icon.png']) {
    try { if ((await fs.stat(path.join(root,name))).isFile()) await processFile(name,'copy'); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  // Comprueba las referencias locales estáticas del HTML generado.
  const html = await fs.readFile(path.join(out,'index.html'),'utf8');
  for (const match of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    const url = match[1];
    if (!url || /^(?:#|[a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) continue;
    const clean = url.split(/[?#]/)[0];
    if (clean.startsWith('/')) continue;
    await fs.access(path.join(out, decodeURIComponent(clean)));
  }
  // Ejecutar la prueba estadística existente CONTRA el core ofuscado.
  const test = path.join(root,'tests','statistics.test.js');
  let hasTest = true;
  try { await fs.access(test); } catch (e) { if (e.code !== 'ENOENT') throw e; hasTest = false; }
  if (hasTest) {
    const testDir = path.join(out,'tests');
    await fs.mkdir(testDir, {recursive:true});
    try {
      await fs.copyFile(test,path.join(testDir,'statistics.test.js'));
      execFileSync(process.execPath,[path.join(testDir,'statistics.test.js')],{stdio:'inherit'});
    } finally { await fs.rm(testDir,{recursive:true,force:true}); }
  }
  console.log(`\nTamaño de los archivos publicados: ${originalBytes} → ${outputBytes} bytes.`);
}
main().catch(e=>{ console.error('Error de compilación:',e.message); process.exitCode=1; });
EVALREPORT_BUILD_JS

# Publicar únicamente después de superar la compilación y las comprobaciones.
# macOS: garantizar que Finder muestre la carpeta de distribución.
# Se elimina el indicador de ocultación antes y después de publicarla.
if [[ "$(uname -s)" == "Darwin" ]]; then
  chflags nohidden "$STAGE"
fi
if [[ -d "$DIST" ]]; then mv -- "$DIST" "$WORK/old"; fi
mv -- "$STAGE" "$DIST"
if [[ "$(uname -s)" == "Darwin" ]]; then
  chflags nohidden "$DIST"
fi
echo ""
echo "Compilación finalizada: $DIST"
echo 'Sube el contenido de dist/ al servidor web.'
