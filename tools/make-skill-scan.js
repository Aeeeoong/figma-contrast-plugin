const fs = require('fs');
const path = require('path');

const target = process.argv[2];
if (!target) {
  console.error('사용법: node tools/make-skill-scan.js <스킬 폴더의 scripts/scan.js 경로>');
  process.exit(1);
}

const code = fs.readFileSync(path.join(__dirname, '..', 'code.js'), 'utf8');
const marker = '// ---------- fix-color suggestions';
const end = code.indexOf(marker);
if (end < 0) {
  console.error('code.js에서 엔진 끝 표시를 찾지 못했습니다: ' + marker);
  process.exit(1);
}

const header = [
  '// figma-contrast-check scan — READ-ONLY. Never modifies the file.',
  '// GENERATED from figma-contrast-plugin/code.js by tools/make-skill-scan.js. Edit code.js, then regenerate.',
  "// Usage: replace __NODE_ID__ with the frame node id (e.g. '2602:82635') and pass the whole file as use_figma `code`.",
  "const ROOT = '__NODE_ID__';",
  '',
].join('\n');

const footer = [
  '',
  'let root=await figma.getNodeByIdAsync(ROOT);',
  "if(!root)return{error:'node not found: '+ROOT};",
  "let pg=root;while(pg&&pg.type!=='PAGE')pg=pg.parent;",
  'await figma.setCurrentPageAsync(pg);',
  'root=await figma.getNodeByIdAsync(ROOT);',
  'return await scanFrame(root);',
  '',
].join('\n');

fs.writeFileSync(target, header + code.slice(0, end).trimEnd() + '\n' + footer);
console.log('생성함: ' + target);
