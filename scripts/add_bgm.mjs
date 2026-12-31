#!/usr/bin/env node
/**
 * BGM追加・軽量化・登録・ビルド・デプロイ自動化ツール
 *
 * 使い方:
 *   npm run bgm:add -- "C:\path\to\song.mp3" --title "曲名" --weight 15
 *   npm run bgm:add -- "C:\path\to\song.mp3" --title "曲名" --bitrate 128k --push
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_BGM_DIR = path.join(ROOT, 'public', 'bgm');
const BACKUP_DIR = path.join(ROOT, '_bgm_originals');
const AUDIO_JS = path.join(ROOT, 'src', 'audio.js');

function parseArgs(argv) {
  const opts = {
    input: null,
    title: null,
    id: null,
    weight: 15,
    bitrate: '128k',
    noCompress: false,
    noBuild: false,
    push: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--title' && argv[i + 1]) opts.title = argv[++i];
    else if (a === '--id' && argv[i + 1]) opts.id = argv[++i];
    else if (a === '--weight' && argv[i + 1]) opts.weight = Math.max(1, Math.min(100, parseInt(argv[++i], 10) || 15));
    else if (a === '--bitrate' && argv[i + 1]) opts.bitrate = argv[++i];
    else if (a === '--no-compress') opts.noCompress = true;
    else if (a === '--no-build') opts.noBuild = true;
    else if (a === '--push') opts.push = true;
    else if (!a.startsWith('--') && !opts.input) opts.input = a;
  }
  return opts;
}

function run(cmd, args, cwd = ROOT) {
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if (res.status !== 0) {
    throw new Error(`Command failed (${res.status}): ${cmd} ${args.join(' ')}`);
  }
}

function makeTrackId(title, fileName) {
  const base = path.basename(fileName, path.extname(fileName))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `track_${Date.now()}`;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.input) {
    console.log([
      '使い方:',
      '  npm run bgm:add -- <MP3ファイルパス> [--title "表示曲名"] [--weight 15] [--bitrate 128k] [--push]',
      '',
      'オプション:',
      '  --title "曲名"     プレイリストに表示する曲名 (省略時はファイル名)',
      '  --id track_id      内部ID (省略時は自動生成)',
      '  --weight 15        ランダム再生の割合 (1-100, 既定: 15)',
      '  --bitrate 128k     軽量化ビットレート (例: 96k, 128k, 192k)',
      '  --no-compress      ffmpeg軽量化をスキップ',
      '  --no-build         npm run build をスキップ',
      '  --push             コミット＆origin/main へ自動プッシュ'
    ].join('\n'));
    process.exit(1);
  }

  const inputPath = path.resolve(opts.input);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`ファイルが見つかりません: ${inputPath}`);
  }

  const fileName = path.basename(inputPath);
  const title = opts.title || path.basename(fileName, path.extname(fileName));
  const id = opts.id || makeTrackId(title, fileName);
  const destPath = path.join(PUBLIC_BGM_DIR, fileName);
  const backupPath = path.join(BACKUP_DIR, fileName);

  fs.mkdirSync(PUBLIC_BGM_DIR, { recursive: true });
  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  // 1. 元ファイルをローカルにバックアップ (Git対象外)
  if (path.resolve(inputPath) !== path.resolve(backupPath)) {
    fs.copyFileSync(inputPath, backupPath);
    console.log(`✅ 元ファイルをバックアップ: ${backupPath}`);
  }

  // 2. ffmpegで軽量化しつつ public/bgm/ に配置
  const origMb = (fs.statSync(inputPath).size / (1024 * 1024)).toFixed(2);
  if (opts.noCompress) {
    fs.copyFileSync(inputPath, destPath);
    console.log(`📁 コピー完了 (軽量化なし): ${destPath} (${origMb} MB)`);
  } else {
    const tmpPath = `${destPath}.tmp.mp3`;
    console.log(`🎧 軽量化中 (${opts.bitrate})...`);
    const ff = spawnSync(
      'ffmpeg',
      ['-y', '-hide_banner', '-loglevel', 'error', '-i', backupPath, '-vn', '-c:a', 'libmp3lame', '-b:a', opts.bitrate, '-ar', '44100', tmpPath],
      { stdio: 'inherit' }
    );
    if (ff.status !== 0 || !fs.existsSync(tmpPath)) {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      throw new Error('ffmpeg による軽量化に失敗しました。--no-compress で再試行できます。');
    }
    fs.renameSync(tmpPath, destPath);
    const newMb = (fs.statSync(destPath).size / (1024 * 1024)).toFixed(2);
    console.log(`✅ 軽量化完了: ${origMb} MB -> ${newMb} MB (${destPath})`);
  }

  // 3. src/audio.js の DEFAULT_BGM_PLAYLIST に自動登録
  const audioSrc = fs.readFileSync(AUDIO_JS, 'utf8');
  const trackSrc = `./bgm/${fileName}`;
  const entryEscapedTitle = title.replace(/'/g, "\\'");
  const entryEscapedSrc = trackSrc.replace(/'/g, "\\'");
  const newEntry = `  { id: '${id}', title: '${entryEscapedTitle}', src: '${entryEscapedSrc}', enabled: true, weight: ${opts.weight} }`;

  if (audioSrc.includes(`src: '${entryEscapedSrc}'`) || audioSrc.includes(`id: '${id}'`)) {
    console.log(`ℹ️ src/audio.js にはすでに登録済みです: ${title}`);
  } else {
    const markerRe = /(export const DEFAULT_BGM_PLAYLIST = \[[\s\S]*?)(\r?\n\];)/;
    if (!markerRe.test(audioSrc)) {
      throw new Error('src/audio.js 内の DEFAULT_BGM_PLAYLIST 配列が見つかりません。');
    }
    const updated = audioSrc.replace(markerRe, (_, head, tail) => {
      const trimmedHead = head.trimEnd();
      const needsComma = !trimmedHead.endsWith(',') && !trimmedHead.endsWith('[');
      return `${trimmedHead}${needsComma ? ',' : ''}\n${newEntry}${tail}`;
    });
    fs.writeFileSync(AUDIO_JS, updated, 'utf8');
    console.log(`✅ src/audio.js に登録完了: ${title} (id=${id}, weight=${opts.weight})`);
  }

  // 3.5 public/default_game_data.json にも自動反映 & updatedAt 更新（スマホ強制同期用）
  const DEFAULT_DATA_JSON = path.join(ROOT, 'public', 'default_game_data.json');
  if (fs.existsSync(DEFAULT_DATA_JSON)) {
    try {
      const bundle = JSON.parse(fs.readFileSync(DEFAULT_DATA_JSON, 'utf8'));
      const now = Date.now();
      bundle.exportedAt = new Date(now).toISOString();
      if (bundle.devConfig) bundle.devConfig.updatedAt = now;
      if (!Array.isArray(bundle.bgmPlaylist)) bundle.bgmPlaylist = [];
      const existsInBundle = bundle.bgmPlaylist.some(t => t.id === id || t.src === trackSrc || t.title === title);
      if (!existsInBundle) {
        bundle.bgmPlaylist.push({ id, title, src: trackSrc, enabled: true, weight: opts.weight });
      }
      fs.writeFileSync(DEFAULT_DATA_JSON, JSON.stringify(bundle, null, 2) + '\n', 'utf8');
      console.log(`✅ public/default_game_data.json を最新タイムスタンプ(${now})で更新しました`);
    } catch (e) {
      console.warn('⚠️ default_game_data.json の更新をスキップ:', e.message);
    }
  }

  // 4. ビルド
  if (!opts.noBuild) {
    console.log('🔨 npm run build を実行中...');
    run('npm', ['run', 'build']);
  }

  // 5. --push 指定時は自動で commit & push
  if (opts.push) {
    console.log('🚀 コミット＆プッシュ中...');
    const filesToStage = [path.relative(ROOT, destPath), path.relative(ROOT, AUDIO_JS)];
    if (fs.existsSync(DEFAULT_DATA_JSON)) filesToStage.push(path.relative(ROOT, DEFAULT_DATA_JSON));
    run('git', ['add', ...filesToStage]);
    run('git', ['commit', '-m', `feat(bgm): add ${title} to server library`]);
    run('git', ['push', 'origin', 'main']);
    console.log('✅ デプロイプッシュ完了！');
  } else {
    console.log('');
    console.log('次のコマンドで本番反映できます（または次回から --push を付けてください）:');
    console.log(`  git add "public/bgm/${fileName}" src/audio.js && git commit -m "feat(bgm): add ${title}" && git push origin main`);
  }
}

try {
  main();
} catch (err) {
  console.error('❌ エラー:', err.message);
  process.exit(1);
}
