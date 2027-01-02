/**
 * ============================================================================
 * HoK！ ~華麗にヒラメいた！~ オンライン世界ランキング API (Google Apps Script)
 * ============================================================================
 * 
 * 【セットアップ手順】
 * 1. Google ドライブで新規「Google スプレッドシート」を作成します。
 *    （名前例: HoK_World_Rankings）
 * 2. メニュー「拡張機能」 > 「Apps Script」を開きます。
 * 3. 既存のコードを全て消去し、このスクリプトの内容をすべて貼り付けて保存（Ctrl+S）します。
 * 4. 画面右上の「デプロイ」 > 「新しいデプロイ」をクリックします。
 * 5. 歯車アイコン「種類の選択」で「ウェブアプリ」を選択します。
 *    - 説明: HoK Ranking API
 *    - 次のユーザーとして実行: 自分 (アクセス権限を持つユーザー)
 *    - アクセスできるユーザー: 全員 (Anyone)  ← ★必ず「全員」に設定してください
 * 6. 「デプロイ」をクリックし、初回のみ「アクセスを承認」を完了します。
 * 7. 発行された「ウェブアプリの URL」をコピーし、管理コンソールまたはゲーム設定に設定します。
 */

const SHEET_NAME = 'Rankings';
const CONFIG_SHEET_NAME = 'LiveConfig';

// ライブ設定シート取得・作成 (PC管理コンソール → スマホ等の全端末リアルタイム同期用)
function getOrCreateConfigSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG_SHEET_NAME);
    sheet.appendRow(['ChunkIndex', 'UpdatedAt', 'PayloadChunk']);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function handleSaveLiveConfig(payload) {
  const sheet = getOrCreateConfigSheet();
  const updatedAt = Number(payload.updatedAt) || Date.now();
  const record = JSON.stringify({
    updatedAt: updatedAt,
    bgmPlaylist: Array.isArray(payload.bgmPlaylist) ? payload.bgmPlaylist : null,
    ambientConfig: payload.ambientConfig || null,
    devConfig: payload.devConfig || null
  });

  // Googleスプレッドシートの1セル50,000文字上限を安全に回避するため40,000文字ずつ分割保存
  const CHUNK_SIZE = 40000;
  const rows = [];
  for (let i = 0; i < record.length; i += CHUNK_SIZE) {
    rows.push([Math.floor(i / CHUNK_SIZE), updatedAt, record.slice(i, i + CHUNK_SIZE)]);
  }
  if (rows.length === 0) {
    rows.push([0, updatedAt, '{}']);
  }

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, 3).clearContent();
  }
  sheet.getRange(2, 1, rows.length, 3).setValues(rows);

  return makeJsonResponse({ status: 'ok', updatedAt: updatedAt, chunks: rows.length });
}

function handleGetLiveConfig() {
  const sheet = getOrCreateConfigSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return makeJsonResponse({ status: 'ok', config: null, updatedAt: 0 });
  }
  const values = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
  values.sort((a, b) => Number(a[0]) - Number(b[0]));
  let joined = '';
  let updatedAt = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i][2]) joined += String(values[i][2]);
    if (values[i][1]) updatedAt = Math.max(updatedAt, Number(values[i][1]) || 0);
  }
  if (!joined) {
    return makeJsonResponse({ status: 'ok', config: null, updatedAt: 0 });
  }
  const parsed = JSON.parse(joined);
  return makeJsonResponse({
    status: 'ok',
    updatedAt: parsed.updatedAt || updatedAt,
    config: parsed
  });
}

// 初期化（シートがなければ自動作成してヘッダーを設定）
function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    const headers = [
      'ID', 'InternalUserID', 'PlayerName', 'PlayerTag',
      'Score', 'Mode', 'MaxCombo', 'Title',
      'PlayedAt', 'CreatedAt', 'Deleted'
    ];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0f172a').setFontColor('#38bdf8');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// レスポンス返却用ヘルパー
function makeJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// GETリクエスト処理（ランキング取得 / 接続テスト / フォールバック送信）
function doGet(e) {
  try {
    const params = e ? e.parameter : {};
    const action = params.action || 'get';

    // 1. 接続確認 ping
    if (action === 'ping') {
      return makeJsonResponse({ status: 'ok', message: 'HoK Ranking API is online!', timestamp: Date.now() });
    }

    // 2. GET経由でのスコア登録（CORSフォールバック用）
    if (action === 'submit') {
      const payload = params.data ? JSON.parse(decodeURIComponent(params.data)) : params;
      return handleScoreSubmission(payload);
    }

    // 3. GET経由での特定ID削除
    if (action === 'delete') {
      return handleScoreDeletion(params.id, params.internal_user_id);
    }

    // 3.5 ライブ設定取得 (全端末への強制同期用)
    if (action === 'get_config') {
      return handleGetLiveConfig();
    }

    // 4. ランキング取得 (action === 'get')
    const mode = params.mode || 'all';       // 'all' | 'karei' | 'hirame' | 'hirai'
    const period = params.period || 'all';   // 'all' | 'yearly' | 'monthly' | 'weekly' | 'daily'
    const limit = Math.min(100, Math.max(10, parseInt(params.limit, 10) || 50));

    const queryRes = queryRankings(mode, period, limit);
    return makeJsonResponse({
      status: 'ok',
      mode: mode,
      period: period,
      count: queryRes.rankings.length,
      rankings: queryRes.rankings,
      perModeRankings: queryRes.perModeRankings,
      deletedIds: queryRes.deletedIds,
      timestamp: Date.now()
    });
  } catch (err) {
    return makeJsonResponse({ status: 'error', message: err.toString() });
  }
}

// POSTリクエスト処理（スコア送信・マイグレーション・削除）
function doPost(e) {
  try {
    let body = {};
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }
    const action = body.action || 'submit';

    if (action === 'delete') {
      return handleScoreDeletion(body.id, body.internal_user_id);
    }

    if (action === 'save_config') {
      return handleSaveLiveConfig(body);
    }

    if (action === 'get_config') {
      return handleGetLiveConfig();
    }

    return handleScoreSubmission(body);
  } catch (err) {
    return makeJsonResponse({ status: 'error', message: err.toString() });
  }
}

// スコア登録処理（単一レコードまたはマイグレーション用配列対応 ＆ 排他ロック＋リアルタイム上位3件自動整理）
function handleScoreSubmission(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getOrCreateSheet();
    const entries = Array.isArray(payload.entries) ? payload.entries : (payload.score !== undefined ? [payload] : []);
    const now = new Date();
    const nowIso = now.toISOString();

    let addedCount = 0;
    for (let i = 0; i < entries.length; i++) {
      const it = entries[i];
      if (!it || typeof Number(it.score) !== 'number' || Number(it.score) <= 0) continue;

      // 不正スコアの簡易ガード（999,999点超え等は除外）
      if (Number(it.score) > 999999) continue;

      const id = it.id || ('lb_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6));
      const internalUserId = String(it.internal_user_id || '').slice(0, 60);
      const playerName = String(it.name || it.player_name || '名無し').slice(0, 16);
      const playerTag = String(it.tag || '').slice(0, 10);
      const score = Number(it.score);
      const mode = String(it.mode || 'karei').toLowerCase();
      const maxCombo = Number(it.maxCombo || 0);
      const title = String(it.title || '見習い').slice(0, 30);
      const playedAt = String(it.played_at || nowIso);

      sheet.appendRow([
        id, internalUserId, playerName, playerTag,
        score, mode, maxCombo, title,
        playedAt, nowIso, false // Deleted: false
      ]);
      addedCount++;
    }

    // 登録直後にリアルタイムで全5期間のモード別・個人上位3件から外れた超過行や0pt行を自動的に論理削除
    let prunedCount = 0;
    if (addedCount > 0) {
      prunedCount = autoPruneSheetExcessScores(sheet, now.getTime());
    }

    return makeJsonResponse({
      status: 'ok',
      addedCount: addedCount,
      prunedCount: prunedCount,
      timestamp: Date.now()
    });
  } finally {
    lock.releaseLock();
  }
}

// スコア削除処理（本人確認: IDとinternal_user_idが一致するもののみ論理削除）
function handleScoreDeletion(id, internalUserId) {
  if (!id) return makeJsonResponse({ status: 'error', message: 'Missing record id' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getOrCreateSheet();
    const data = sheet.getDataRange().getValues();

    let deleted = false;
    for (let i = 1; i < data.length; i++) {
      const rowId = String(data[i][0]);
      const rowUser = String(data[i][1]);
      if (rowId === id) {
        if (!internalUserId || rowUser === internalUserId) {
          sheet.getRange(i + 1, 11).setValue(true); // Deleted = true
          deleted = true;
        }
      }
    }

    return makeJsonResponse({ status: deleted ? 'ok' : 'not_found', deleted: deleted });
  } finally {
    lock.releaseLock();
  }
}

// 日本標準時 (JST: UTC+9) での暦期間境界算出 (うるう年計算対応)
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

function getDaysInMonth(year, monthIndex0) {
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[monthIndex0] || 30;
}

function getPeriodBoundsJST(period, refNowMs) {
  if (!period || period === 'all') {
    return { startMs: -Infinity, endMs: Infinity };
  }
  const jstNow = new Date(refNowMs + JST_OFFSET_MS);
  const y = jstNow.getUTCFullYear();
  const m = jstNow.getUTCMonth(); // 0..11
  const d = jstNow.getUTCDate();  // 1..31
  const dow = jstNow.getUTCDay(); // 0(日曜)..6(土曜)

  if (period === 'yearly') {
    return {
      startMs: Date.UTC(y, 0, 1, 0, 0, 0, 0) - JST_OFFSET_MS,
      endMs: Date.UTC(y, 11, 31, 23, 59, 59, 999) - JST_OFFSET_MS
    };
  }
  if (period === 'monthly') {
    const lastDay = getDaysInMonth(y, m);
    return {
      startMs: Date.UTC(y, m, 1, 0, 0, 0, 0) - JST_OFFSET_MS,
      endMs: Date.UTC(y, m, lastDay, 23, 59, 59, 999) - JST_OFFSET_MS
    };
  }
  if (period === 'weekly') {
    return {
      startMs: Date.UTC(y, m, d - dow, 0, 0, 0, 0) - JST_OFFSET_MS,
      endMs: Date.UTC(y, m, d - dow + 6, 23, 59, 59, 999) - JST_OFFSET_MS
    };
  }
  if (period === 'daily') {
    return {
      startMs: Date.UTC(y, m, d, 0, 0, 0, 0) - JST_OFFSET_MS,
      endMs: Date.UTC(y, m, d, 23, 59, 59, 999) - JST_OFFSET_MS
    };
  }
  return { startMs: -Infinity, endMs: Infinity };
}

// 多言語の匿名デフォルト名判定
function isAnonymousNameGAS(rawName) {
  const clean = String(rawName || '').trim().toLowerCase();
  return !clean || clean === '名無し' || clean === 'anonymous' || clean === 'unnamed' || clean === '이름 없음' || clean === '未命名' || clean === 'ゲスト' || clean === 'guest';
}

// 同一端末で「名無し」と「名前付き(1種類)」が混在した場合も同一ユーザーとして認識するリゾルバ
function buildUserKeyResolverGAS(entries) {
  const uidNames = {};
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const uid = String(e.internal_user_id || '').trim();
    const cleanName = String(e.name || '').trim();
    if (uid && !isAnonymousNameGAS(cleanName)) {
      if (!uidNames[uid]) uidNames[uid] = {};
      uidNames[uid][cleanName.toLowerCase()] = true;
    }
  }
  return function(e) {
    const uid = String(e.internal_user_id || '').trim();
    const cleanName = String(e.name || '').trim();
    if (!isAnonymousNameGAS(cleanName)) {
      return 'name:' + cleanName.toLowerCase();
    }
    if (uid && uidNames[uid]) {
      const names = Object.keys(uidNames[uid]);
      if (names.length === 1) return 'name:' + names[0];
    }
    return 'anon:' + String(uid || e.tag || e.id || 'unknown');
  };
}

// リストを (モード別 または 全モード合算) × ユーザーごとに上位3件へ集約（同スコアは最新日時優先）
function selectTop3EntriesGAS(entries, groupByMode) {
  const resolveUserKey = buildUserKeyResolverGAS(entries);
  const playerMap = {};
  const seenIds = {};
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e || Number(e.score) <= 0) continue;
    if (e.id) {
      if (seenIds[e.id]) continue;
      seenIds[e.id] = true;
    }
    const modePrefix = groupByMode ? String(e.mode || 'karei') : 'all';
    const key = modePrefix + '::' + resolveUserKey(e);
    if (!playerMap[key]) playerMap[key] = [];
    playerMap[key].push(e);
  }

  const result = [];
  Object.keys(playerMap).forEach(function(key) {
    const list = playerMap[key];
    list.sort(function(a, b) {
      return b.score - a.score || (b.played_time || 0) - (a.played_time || 0);
    });
    const seenScores = {};
    const deduped = [];
    for (let i = 0; i < list.length; i++) {
      const s = String(list[i].score);
      if (seenScores[s]) continue;
      seenScores[s] = true;
      deduped.push(list[i]);
    }
    for (let j = 0; j < Math.min(3, deduped.length); j++) {
      result.push(deduped[j]);
    }
  });

  result.sort(function(a, b) {
    return b.score - a.score || (b.played_time || 0) - (a.played_time || 0);
  });
  return result;
}

// スコア送信時に全5期間すべての派閥別上位3件から外れた古い超過行・0pt行をシート上で自動的に論理削除
function autoPruneSheetExcessScores(sheet, nowMs) {
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return 0;

  const activeEntries = [];
  const zeroScoreRowIndices = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!!r[10]) continue; // 既に Deleted=true
    const score = Number(r[4]) || 0;
    if (score <= 0) {
      zeroScoreRowIndices.push(i + 1);
      continue;
    }
    const playedAtStr = r[8] || r[9];
    const playedTime = new Date(playedAtStr).getTime();
    activeEntries.push({
      rowIndex1Based: i + 1,
      id: String(r[0] || ''),
      internal_user_id: String(r[1] || ''),
      name: String(r[2] || ''),
      tag: String(r[3] || ''),
      score: score,
      mode: String(r[5] || 'karei').toLowerCase(),
      played_time: isNaN(playedTime) ? 0 : playedTime
    });
  }

  const periods = ['all', 'yearly', 'monthly', 'weekly', 'daily'];
  const keptRowSet = {};
  for (let pIdx = 0; pIdx < periods.length; pIdx++) {
    const p = periods[pIdx];
    const b = getPeriodBoundsJST(p, nowMs);
    const subset = p === 'all'
      ? activeEntries
      : activeEntries.filter(function(e) {
          return e.played_time > 0 && e.played_time >= b.startMs && e.played_time <= b.endMs;
        });
    const top3PerMode = selectTop3EntriesGAS(subset, true);
    for (let k = 0; k < top3PerMode.length; k++) {
      keptRowSet[top3PerMode[k].rowIndex1Based] = true;
    }
  }

  let pruned = 0;
  for (let z = 0; z < zeroScoreRowIndices.length; z++) {
    sheet.getRange(zeroScoreRowIndices[z], 11).setValue(true);
    pruned++;
  }
  for (let a = 0; a < activeEntries.length; a++) {
    const rowNum = activeEntries[a].rowIndex1Based;
    if (!keptRowSet[rowNum]) {
      sheet.getRange(rowNum, 11).setValue(true);
      pruned++;
    }
  }
  return pruned;
}

// ランキング抽出＆集計（5期間の暦境界フィルタ ＆ 「全モード」でも各派閥でも1プレイヤー上位3件に厳格制御）
function queryRankings(mode, period, limit) {
  const sheet = getOrCreateSheet();
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return { rankings: [], perModeRankings: [], deletedIds: [] };

  const now = Date.now();
  const bounds = getPeriodBoundsJST(period, now);

  const validEntries = [];
  const deletedIds = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const rowId = String(r[0] || '');
    const isDeleted = !!r[10];
    if (isDeleted) {
      if (rowId) deletedIds.push(rowId);
      continue;
    }

    const score = Number(r[4]) || 0;
    if (score <= 0) continue;

    const rowMode = String(r[5] || '').toLowerCase();
    if (mode !== 'all' && rowMode !== mode) continue;

    const playedAtStr = r[8] || r[9];
    const playedTime = new Date(playedAtStr).getTime();
    if (period !== 'all') {
      if (isNaN(playedTime) || playedTime < bounds.startMs || playedTime > bounds.endMs) continue;
    }

    validEntries.push({
      id: rowId,
      internal_user_id: String(r[1]),
      name: String(r[2]),
      tag: String(r[3]),
      score: score,
      mode: rowMode,
      maxCombo: Number(r[6]) || 0,
      title: String(r[7]),
      played_at: playedAtStr instanceof Date ? playedAtStr.toISOString() : String(playedAtStr),
      played_time: isNaN(playedTime) ? 0 : playedTime,
      date: isNaN(playedTime) ? '' : formatDateRelative(playedTime, now)
    });
  }

  // 各派閥ごとの上位3件（クライアントの派閥別ローカルキャッシュ補完用）
  const perModeTop3 = selectTop3EntriesGAS(validEntries, true);
  // 表示カテゴリ用の上位3件（mode === 'all' [全モード] のときは全派閥合算で1人上位3件に制限！）
  const displayTop3 = (mode === 'all') ? selectTop3EntriesGAS(validEntries, false) : perModeTop3;

  return {
    rankings: displayTop3.slice(0, limit),
    perModeRankings: mode === 'all' ? perModeTop3.slice(0, limit * 3) : undefined,
    deletedIds: deletedIds
  };
}

function formatDateRelative(playedTime, now) {
  const diffHours = (now - playedTime) / (1000 * 60 * 60);
  if (diffHours < 1) return 'たった今';
  if (diffHours < 24) return Math.floor(diffHours) + '時間前';
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return '昨日';
  if (diffDays <= 7) return diffDays + '日前';
  return new Date(playedTime).toLocaleDateString('ja-JP');
}

