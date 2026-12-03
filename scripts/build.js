#!/usr/bin/env node
/**
 * src/ 폴더의 HTML·CSS·JS를 합쳐서 dist/index.html 한 파일로 만듭니다.
 * 외부 패키지 없이 Node.js만 있으면 동작해요.
 *
 *   node scripts/build.js
 *
 * - src/styles/*.css → 이름 순서대로 합쳐 <!-- @css --> 자리에 <style>로 넣음
 * - src/js/*.js      → 이름 순서대로(01-, 02- …) 합쳐 <!-- @js --> 자리에 <script>로 넣음
 *   JS는 { … } 블록 하나로 감싸서 전역 변수를 만들지 않아요.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'src');
const out = path.join(root, 'dist');

const readDir = (dir, ext) =>
  fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(ext))
    .sort()
    .map((f) => ({ name: f, code: fs.readFileSync(path.join(dir, f), 'utf8') }));

const template = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
const styles = readDir(path.join(src, 'styles'), '.css');
const scripts = readDir(path.join(src, 'js'), '.js');

if (!template.includes('<!-- @css -->') || !template.includes('<!-- @js -->')) {
  console.error('src/index.html에 <!-- @css --> 와 <!-- @js --> 자리표시가 있어야 해요.');
  process.exit(1);
}

const css = styles.map((f) => `/* ===== ${f.name} ===== */\n${f.code.trim()}`).join('\n\n');
const js = scripts.map((f) => `/* ===== ${f.name} ===== */\n${f.code.trim()}`).join('\n\n');

// 초성퀴즈 사운드: JS에 적힌 'xxx.wav' 파일만 sound/sounds/ 또는 sound/에서 찾아 base64로 넣어요.
// index.html 한 파일만 옮겨도 소리가 나요. 파일이 없으면 앱이 합성음으로 대신 울려요.
const soundDir = path.join(root, 'sound');
const soundData = {};
for (const [, rel] of js.matchAll(/'([\w/]+\.wav)'/g)) {
  const file = [path.join(soundDir, 'sounds', rel), path.join(soundDir, rel)].find((p) => fs.existsSync(p));
  if (file) soundData[rel] = fs.readFileSync(file).toString('base64');
}
const soundScript = `<script>self.SOUND_DATA = ${JSON.stringify(soundData)};</script>\n`;

// 문자열 치환에서 $ 패턴이 해석되지 않도록 함수로 넘겨요.
const html = template
  .replace('<!-- @css -->', () => `<style>\n${css}\n</style>`)
  .replace('<!-- @js -->', () => `${soundScript}<script>\n{\n${js}\n}\n</script>`);

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);

const kb = (Buffer.byteLength(html) / 1024).toFixed(1);
console.log(
  `✔ dist/index.html 생성 (${kb} KB · CSS ${styles.length}개 · JS ${scripts.length}개 · 사운드 ${Object.keys(soundData).length}개)`
);

// 정답표는 앱과 같은 문제 은행·세트 코드로 만들어서 번호가 늘 맞아요.
const quizCode = scripts
  .filter((f) => /^11-quiz-(bank|sets)\.js$/.test(f.name))
  .map((f) => f.code)
  .join('\n');
const quiz = new Function(`${quizCode}\nreturn { catalog: QUIZ, sets: QUIZ_SETS, cho, makeSets };`)();
const { quizSheet, relaySheet } = require('./answer-sheet');
fs.writeFileSync(path.join(out, '사회자-정답표.html'), quizSheet(quiz));
console.log(`✔ dist/사회자-정답표.html 생성 (카테고리 ${quiz.catalog.length}개)`);

const words = fs
  .readFileSync(path.join(src, 'relay-words.txt'), 'utf8')
  .split(/\r?\n/)
  .map((w) => w.trim())
  .filter(Boolean);
fs.writeFileSync(path.join(out, '이어말하기-정답표.html'), relaySheet({ sets: quiz.makeSets(words, '이어말하기') }));
console.log(`✔ dist/이어말하기-정답표.html 생성 (단어 ${words.length}개)`);
