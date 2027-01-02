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

// スコア登録処理（単一レコードまたはマイグレーション用配列対応）
function handleScoreSubmission(payload) {
  const sheet = getOrCreateSheet();
  const entries = Array.isArray(payload.entries) ? payload.entries : (payload.score !== undefined ? [payload] : []);
  const now = new Date();
  const nowIso = now.toISOString();

  let addedCount = 0;
  for (let i = 0; i < entries.length; i++) {
    const it = entries[i];
    if (!it || typeof it.score !== 'number' || it.score < 0) continue;

    // 不正スコアの簡易ガード（999,999点超え等は除外）
    if (it.score > 999999) continue;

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

  return makeJsonResponse({
    status: 'ok',
    addedCount: addedCount,
    timestamp: Date.now()
  });
}

// スコア削除処理（本人確認: IDとinternal_user_idが一致するもののみ論理削除）
function handleScoreDeletion(id, internalUserId) {
  if (!id) return makeJsonResponse({ status: 'error', message: 'Missing record id' });
  const sheet = getOrCreateSheet();
  const data = sheet.getDataRange().getValues();

  let deleted = false;
  for (let i = 1; i < data.length; i++) {
    const rowId = String(data[i][0]);
    const rowUser = String(data[i][1]);
    if (rowId === id) {
      // ユーザーIDが指定されている場合は検証
      if (!internalUserId || rowUser === internalUserId) {
        sheet.getRange(i + 1, 11).setValue(true); // Deleted = true
        deleted = true;
      }
    }
  }

  return makeJsonResponse({ status: deleted ? 'ok' : 'not_found', deleted: deleted });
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

// ランキング抽出＆集計（5期間の暦境界フィルタ ＆ 各期間・各モード・1プレイヤー上位3件制御）
function queryRankings(mode, period, limit) {
  const sheet = getOrCreateSheet();
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return { rankings: [], deletedIds: [] };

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
      score: Number(r[4]) || 0,
      mode: rowMode,
      maxCombo: Number(r[6]) || 0,
      title: String(r[7]),
      played_at: playedAtStr instanceof Date ? playedAtStr.toISOString() : String(playedAtStr),
      played_time: isNaN(playedTime) ? 0 : playedTime,
      date: isNaN(playedTime) ? '' : formatDateRelative(playedTime, now)
    });
  }

  // 当該期間内における各モード(karei / hirame / hirai) × プレイヤーごとにハイスコア順（同スコアは最新優先）で上位3件のみ保持
  const playerMap = {};
  const seenIds = {};
  for (let i = 0; i < validEntries.length; i++) {
    const e = validEntries[i];
    if (e.id) {
      if (seenIds[e.id]) continue;
      seenIds[e.id] = true;
    }
    const cleanName = String(e.name || '').trim();
    const isAnon = !cleanName || cleanName === '名無し' || cleanName === 'Anonymous';
    const userKey = isAnon
      ? ('anon:' + String(e.internal_user_id || e.tag || e.id || 'unknown'))
      : ('name:' + cleanName.toLowerCase());
    const key = String(e.mode || 'karei') + '::' + userKey;
    if (!playerMap[key]) playerMap[key] = [];
    playerMap[key].push(e);
  }

  const result = [];
  Object.keys(playerMap).forEach(key => {
    const list = playerMap[key];
    list.sort((a, b) => b.score - a.score || (b.played_time || 0) - (a.played_time || 0));
    const seenScores = {};
    const deduped = [];
    for (let i = 0; i < list.length; i++) {
      const s = String(list[i].score);
      if (seenScores[s]) continue;
      seenScores[s] = true;
      deduped.push(list[i]);
    }
    result.push(...deduped.slice(0, 3));
  });

  result.sort((a, b) => b.score - a.score || (b.played_time || 0) - (a.played_time || 0));
  return {
    rankings: result.slice(0, limit),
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

