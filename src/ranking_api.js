// ============================================================================
// HoK！ オンライン世界ランキング クライアントAPIモジュール (ranking_api.js)
// ============================================================================

export const STORAGE_KEYS = {
  API_URL: 'hirame_ranking_api_url',
  CACHE_PREFIX: 'hirame_online_cache_',
  LAST_SYNC: 'hirame_ranking_last_sync',
  DELETED_IDS: 'hirame_deleted_ranking_ids'
};

/**
 * 削除済みIDリストを取得
 */
export function getDeletedRankingIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_IDS);
    if (raw) return new Set(JSON.parse(raw));
  } catch (e) { }
  return new Set();
}

/**
 * 削除済みIDをローカルに永久記録（復活防止）
 */
export function addDeletedRankingIds(ids) {
  if (!ids || ids.length === 0) return;
  try {
    const set = getDeletedRankingIds();
    ids.forEach(id => { if (id) set.add(id); });
    localStorage.setItem(STORAGE_KEYS.DELETED_IDS, JSON.stringify(Array.from(set)));
  } catch (e) { }
}

// デフォルトのオンラインランキングAPI URL（管理画面でいつでも変更・設定可能）
export const DEFAULT_ONLINE_RANKING_API_URL = 'https://script.google.com/macros/s/AKfycbzER9ZtozR_YyLvtStJ_KXhkyJxqiXsJjRLDZYieXfGbK-ZKefpQQqQTT_mUMe44mHHtg/exec';

/**
 * 設定されたオンラインAPIのURLを取得
 */
export function getOnlineRankingApiUrl() {
  try {
    const custom = localStorage.getItem(STORAGE_KEYS.API_URL);
    if (custom && custom.trim().startsWith('http')) {
      return custom.trim();
    }
    // dev_config 内に保存されている場合も参照
    const devCfg = localStorage.getItem('hirame_dev_config');
    if (devCfg) {
      const parsed = JSON.parse(devCfg);
      if (parsed?.onlineRankingApiUrl && parsed.onlineRankingApiUrl.startsWith('http')) {
        return parsed.onlineRankingApiUrl.trim();
      }
    }
  } catch (e) { }
  return DEFAULT_ONLINE_RANKING_API_URL;
}

/**
 * オンラインAPIのURLを保存
 */
export function setOnlineRankingApiUrl(url) {
  try {
    const clean = (url || '').trim();
    localStorage.setItem(STORAGE_KEYS.API_URL, clean);
    const devCfg = localStorage.getItem('hirame_dev_config');
    if (devCfg) {
      const parsed = JSON.parse(devCfg);
      parsed.onlineRankingApiUrl = clean;
      localStorage.setItem('hirame_dev_config', JSON.stringify(parsed));
    }
    return true;
  } catch (e) {
    console.warn('[RankingAPI] Failed to save API URL', e);
    return false;
  }
}

/**
 * 接続テスト（ping）
 */
export async function testOnlineRankingConnection(apiUrl = getOnlineRankingApiUrl()) {
  if (!apiUrl) return { success: false, message: 'URLが未設定です' };
  try {
    const sep = apiUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${apiUrl}${sep}action=ping&_t=${Date.now()}`, {
      method: 'GET',
      mode: 'cors'
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { success: data.status === 'ok', data };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

/**
 * ランキングエントリーの比較用タイムスタンプを取得 (最新優先判定用)
 */
export function getRankingTimestamp(item) {
  if (!item) return 0;
  if (item.played_at) {
    const t = Date.parse(item.played_at);
    if (!Number.isNaN(t)) return t;
  }
  if (item.played_time && Number.isFinite(Number(item.played_time))) {
    return Number(item.played_time);
  }
  if (item.id && typeof item.id === 'string') {
    const m = item.id.match(/lb_(\d{10,})/);
    if (m) return Number(m[1]) || 0;
  }
  return 0;
}

// 日本標準時 (JST: UTC+9) オフセット — クライアント・GASサーバー間で暦境界を完全一致させる
export const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * グレゴリオ暦うるう年判定
 */
export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/**
 * 指定年・月(0〜11)の最終日（うるう年計算対応）を取得
 */
export function getDaysInMonth(year, monthIndex0) {
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[monthIndex0] || 30;
}

/**
 * 5つのランキング期間の厳密な開始〜終了タイムスタンプ(ms)を算出 (JST基準 00:00:00.000 〜 23:59:59.999)
 * - all     (総合): すべての過去〜現在（2年前などの過去最高スコアも維持）
 * - yearly  (年間): その年の 1月1日 00:00:00.000 〜 12月31日 23:59:59.999
 * - monthly (マンスリー): その月の初日 00:00:00.000 〜 その月の最終日(うるう年計算) 23:59:59.999
 * - weekly  (ウィークリー): その週の初日(日曜) 00:00:00.000 〜 週の最終日(土曜) 23:59:59.999
 * - daily   (デイリー): その日の 00:00:00.000 〜 その日の 23:59:59.999
 */
export function getPeriodBounds(period = 'all', refNowMs = Date.now()) {
  if (!period || period === 'all') {
    return { startMs: -Infinity, endMs: Infinity };
  }

  const jstNow = new Date(refNowMs + JST_OFFSET_MS);
  const y = jstNow.getUTCFullYear();
  const m = jstNow.getUTCMonth(); // 0..11
  const d = jstNow.getUTCDate();  // 1..31
  const dow = jstNow.getUTCDay(); // 0(日曜) .. 6(土曜)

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

/**
 * 指定タイムスタンプ(ms)が該当期間の暦範囲内に含まれるか判定
 */
export function isTimestampInPeriod(ts, period = 'all', refNowMs = Date.now()) {
  if (!period || period === 'all') return true;
  if (!Number.isFinite(ts) || ts <= 0) return false;
  const { startMs, endMs } = getPeriodBounds(period, refNowMs);
  return ts >= startMs && ts <= endMs;
}

const ANONYMOUS_PLAYER_NAMES = new Set([
  '', '名無し', 'anonymous', 'unnamed', '이름 없음', '未命名', 'ゲスト', 'guest'
]);

/**
 * 匿名（デフォルト名）プレイヤーかどうか判定（多言語対応）
 */
export function isAnonymousPlayerName(rawName) {
  const clean = (rawName || '').toString().trim().toLowerCase();
  return ANONYMOUS_PLAYER_NAMES.has(clean);
}

/**
 * リスト内の各エントリーに対する正規化ユーザー識別キーを構築
 * - 名前付きプレイヤーは表示名単位で集約（別端末からの同名プレイでも3件を超えない）
 * - 同一 internal_user_id で「名無し」と「名前付き(1種類)」が混在する場合は同一人物として集約（自分の記録が4件以上並ぶのを防止）
 * - 匿名プレイヤー同士は internal_user_id / tag 単位で区別
 */
export function buildCanonicalUserKeyResolver(list) {
  const uidToNamedSet = new Map();
  if (Array.isArray(list)) {
    for (const item of list) {
      if (!item) continue;
      const uid = (item.internal_user_id || '').toString().trim();
      const cleanName = (item.name || '').toString().trim();
      if (uid && !isAnonymousPlayerName(cleanName)) {
        if (!uidToNamedSet.has(uid)) uidToNamedSet.set(uid, new Set());
        uidToNamedSet.get(uid).add(cleanName.toLowerCase());
      }
    }
  }

  return (item) => {
    const uid = (item?.internal_user_id || '').toString().trim();
    const cleanName = (item?.name || '').toString().trim();
    const isAnon = isAnonymousPlayerName(cleanName);
    if (!isAnon) {
      return `name:${cleanName.toLowerCase()}`;
    }
    if (uid && uidToNamedSet.has(uid) && uidToNamedSet.get(uid).size === 1) {
      const singleName = Array.from(uidToNamedSet.get(uid))[0];
      return `name:${singleName}`;
    }
    return `anon:${(uid || item?.tag || item?.id || 'unknown').toString().trim()}`;
  };
}

/**
 * 各カテゴリ × 各ユーザーごとに「自己記録上位3件」だけを保持する共通ロジック
 * - groupByMode=true  (各派閥モード別保存・派閥タブ表示時): カレイ派・ヒラメ派・ヒライ派それぞれ1人最大3件
 * - groupByMode=false (「🌐 全モード」タブ表示時): 全派閥合算の中でも1人最大3件に制限（同一ユーザーが4〜9件並ぶのを防止）
 * - 同スコアの場合は最新(タイムスタンプが大きい方)で上書き更新
 * - 4件目以降の記録は removed として返す
 */
export function enforceTop3PerUserPerMode(list, maxPerUserMode = 3, { groupByMode = true } = {}) {
  if (!Array.isArray(list)) return { kept: [], removed: [] };

  const resolveUserKey = buildCanonicalUserKeyResolver(list);
  const groups = new Map();
  const seenIds = new Set();
  const removed = [];
  for (const item of list) {
    if (!item || typeof Number(item.score) !== 'number' || Number(item.score) <= 0) continue;
    if (item.id) {
      if (seenIds.has(item.id)) {
        removed.push(item);
        continue;
      }
      seenIds.add(item.id);
    }
    const modeKey = groupByMode
      ? (item.mode || 'karei').toString().trim().toLowerCase()
      : 'all';
    const userKey = resolveUserKey(item);
    const groupKey = `${modeKey}::${userKey}`;
    if (!groups.has(groupKey)) groups.set(groupKey, []);
    groups.get(groupKey).push(item);
  }

  const kept = [];

  for (const items of groups.values()) {
    // スコア降順、同スコアなら最新日時(played_at / timestamp)降順
    items.sort((a, b) => {
      const scoreDiff = Number(b.score) - Number(a.score);
      if (scoreDiff !== 0) return scoreDiff;
      return getRankingTimestamp(b) - getRankingTimestamp(a);
    });

    // 同スコアは最新の1件だけを残し、古い同スコア記録は removed へ
    const seenScores = new Set();
    const deduped = [];
    for (const it of items) {
      const s = Number(it.score);
      if (seenScores.has(s)) {
        removed.push(it);
      } else {
        seenScores.add(s);
        deduped.push(it);
      }
    }

    // 上位 maxPerUserMode 件を残し、それ以降は removed へ
    kept.push(...deduped.slice(0, maxPerUserMode));
    if (deduped.length > maxPerUserMode) {
      removed.push(...deduped.slice(maxPerUserMode));
    }
  }

  kept.sort((a, b) => {
    const scoreDiff = Number(b.score) - Number(a.score);
    if (scoreDiff !== 0) return scoreDiff;
    return getRankingTimestamp(b) - getRankingTimestamp(a);
  });

  return { kept, removed };
}

/**
 * 5つの全有効期間（総合・年間・マンスリー・ウィークリー・デイリー）のいずれかで
 * 各モード×各ユーザーの上位3件に入る記録をすべて保護して保持する
 * - 2年前の過去最高スコア（総合）を維持しつつ、今年・今月・今週・今日の自己ベスト上位3件も破棄せず保持する
 */
export function pruneLeaderboardAcrossPeriods(list, refNowMs = Date.now(), maxPerUserMode = 3) {
  if (!Array.isArray(list)) return { kept: [], removed: [] };

  const uniqueById = [];
  const seenIds = new Set();
  const duplicateRemoved = [];

  for (const item of list) {
    if (!item || typeof Number(item.score) !== 'number' || Number(item.score) <= 0) continue;
    if (item.id) {
      if (seenIds.has(item.id)) {
        duplicateRemoved.push(item);
        continue;
      }
      seenIds.add(item.id);
    }
    uniqueById.push(item);
  }

  const periods = ['all', 'yearly', 'monthly', 'weekly', 'daily'];
  const keptIdSet = new Set();
  const keptObjects = new Set();

  for (const p of periods) {
    const subset = p === 'all'
      ? uniqueById
      : uniqueById.filter(it => isTimestampInPeriod(getRankingTimestamp(it), p, refNowMs));
    const { kept: pKept } = enforceTop3PerUserPerMode(subset, maxPerUserMode);
    for (const k of pKept) {
      if (k.id) keptIdSet.add(k.id);
      keptObjects.add(k);
    }
  }

  const kept = [];
  const removed = [...duplicateRemoved];
  for (const item of uniqueById) {
    const isKept = (item.id && keptIdSet.has(item.id)) || keptObjects.has(item);
    if (isKept) {
      kept.push(item);
    } else {
      removed.push(item);
    }
  }

  kept.sort((a, b) => {
    const scoreDiff = Number(b.score) - Number(a.score);
    if (scoreDiff !== 0) return scoreDiff;
    return getRankingTimestamp(b) - getRankingTimestamp(a);
  });

  return { kept, removed };
}

/**
 * オンラインから取得したランキングデータをローカルストレージ (hirame_leaderboard) に同期保存
 * - authoritative=true の場合、当該期間スコープ内でサーバー側から削除された古い順位をローカルからも除去する
 * - より狭い期間（例: 総合取得時の「今年/今月/今週/今日」のスコア）は勝手に消去しないよう保護する
 * @param {Array} onlineEntries 
 * @param {Object} options
 */
export function mergeOnlineEntriesToLocal(onlineEntries, { period = 'all', mode = 'all', authoritative = false, forceRefresh = false, deletedIdsFromServer = [] } = {}) {
  if (!Array.isArray(onlineEntries)) return;
  if (Array.isArray(deletedIdsFromServer) && deletedIdsFromServer.length > 0) {
    addDeletedRankingIds(deletedIdsFromServer);
  }
  if (!authoritative && onlineEntries.length === 0) return;
  try {
    const deletedIds = getDeletedRankingIds();
    let localList = [];
    const raw = localStorage.getItem('hirame_leaderboard');
    if (raw) {
      try { localList = JSON.parse(raw); } catch (e) { }
    }
    if (!Array.isArray(localList)) localList = [];

    const now = Date.now();
    const onlineIdSet = new Set();
    const normalizedOnline = [];

    for (const onlineItem of onlineEntries) {
      if (!onlineItem || typeof Number(onlineItem.score) !== 'number' || Number(onlineItem.score) <= 0) continue;
      if (onlineItem.id && deletedIds.has(onlineItem.id)) continue;

      const newEntry = {
        id: onlineItem.id || ('lb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7)),
        internal_user_id: onlineItem.internal_user_id || '',
        name: onlineItem.name || '名無し',
        tag: onlineItem.tag || '---',
        score: Number(onlineItem.score),
        mode: onlineItem.mode || 'karei',
        maxCombo: Number(onlineItem.maxCombo || 0),
        title: onlineItem.title || '見習い',
        played_at: onlineItem.played_at || new Date().toISOString(),
        date: onlineItem.date || 'たった今',
        synced: true
      };
      if (newEntry.id) onlineIdSet.add(newEntry.id);
      normalizedOnline.push(newEntry);
    }

    // 広い期間(例: all)のTop3取得結果には、狭い期間(例: daily)専用の下位スコアが含まれないため保護する
    const narrowerPeriodMap = {
      all: 'yearly',
      yearly: 'monthly',
      monthly: 'weekly',
      weekly: 'daily',
      daily: null
    };
    const protectedSubPeriod = narrowerPeriodMap[period] || null;

    let baseList = [];
    if (authoritative) {
      baseList = localList.filter(item => {
        if (!item) return false;
        if (String(item.id || '').startsWith('mock_')) return false;
        if (item.id && deletedIds.has(item.id)) return false;
        if (item.id && onlineIdSet.has(item.id)) return false; // サーバー最新値で上書き

        const itemMode = (item.mode || 'karei').toString().toLowerCase();
        const inModeScope = (mode === 'all' || !mode || itemMode === mode);
        const ts = getRankingTimestamp(item) || now;
        const inPeriodScope = isTimestampInPeriod(ts, period, now);
        const inProtectedSubPeriod = protectedSubPeriod ? isTimestampInPeriod(ts, protectedSubPeriod, now) : false;

        if (inModeScope && inPeriodScope && !inProtectedSubPeriod) {
          if (forceRefresh) return false;
          const isJustPlayedUnsynced = item.synced === false && ts > 0 && (now - ts < 120000);
          return isJustPlayedUnsynced;
        }

        return true;
      });
    } else {
      const existingIds = new Set(onlineIdSet);
      baseList = localList.filter(item => {
        if (!item) return false;
        if (String(item.id || '').startsWith('mock_')) return false;
        if (item.id && deletedIds.has(item.id)) return false;
        if (item.id && existingIds.has(item.id)) return false;
        return true;
      });
    }

    const combined = [...normalizedOnline, ...baseList];
    const { kept } = pruneLeaderboardAcrossPeriods(combined, now, 3);
    localStorage.setItem('hirame_leaderboard', JSON.stringify(kept));
    console.log(`[RankingAPI] 🌐 オンラインランキング同期完了 (period=${period}, server=${normalizedOnline.length}件 -> local保持=${kept.length}件)`);
  } catch (err) {
    console.warn('[RankingAPI] mergeOnlineEntriesToLocal failed', err);
  }
}

/**
 * 既存ローカルスコアをオンラインへ自動マイグレーション（1回のみ自動実行）
 * - 既に遊んでくれたプレイヤーの端末内スコア（mock_以外）をGASへ一括送信
 */
export async function migrateLocalScoresToOnline() {
  const apiUrl = getOnlineRankingApiUrl();
  if (!apiUrl) return false;

  try {
    const raw = localStorage.getItem('hirame_leaderboard');
    if (!raw) return false;
    const list = JSON.parse(raw);
    if (!Array.isArray(list) || list.length === 0) return false;

    // mock_ 以外の実記録で、かつ未同期(synced !== true)のものを抽出
    const unSyncedEntries = list.filter(item => {
      const isMock = String(item.id || '').startsWith('mock_');
      const isDeleted = !!item.deleted;
      const isSynced = item.synced === true;
      return !isMock && !isDeleted && !isSynced && typeof item.score === 'number' && item.score > 0;
    });

    if (unSyncedEntries.length === 0) return false;

    console.log(`[RankingAPI] 既存ローカルスコア ${unSyncedEntries.length}件 をオンラインへ同期中...`);

    const payload = {
      action: 'submit',
      entries: unSyncedEntries
    };

    let success = false;
    // 1. POST送信
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        mode: 'cors'
      });
      const data = await res.json();
      if (data && data.status === 'ok') success = true;
    } catch (postErr) {
      // 2. GETフォールバック
      try {
        const sep = apiUrl.includes('?') ? '&' : '?';
        const encoded = encodeURIComponent(JSON.stringify(payload));
        const res = await fetch(`${apiUrl}${sep}action=submit&data=${encoded}`, { method: 'GET', mode: 'cors' });
        const data = await res.json();
        if (data && data.status === 'ok') success = true;
      } catch (getErr) { }
    }

    if (success) {
      // 同期完了フラグをローカルに記録
      const updatedList = list.map(item => {
        if (unSyncedEntries.some(u => u.id === item.id)) {
          return { ...item, synced: true };
        }
        return item;
      });
      localStorage.setItem('hirame_leaderboard', JSON.stringify(updatedList));
      localStorage.setItem(STORAGE_KEYS.LAST_SYNC, Date.now().toString());
      console.log('[RankingAPI] 🎉 既存ローカルスコアのオンライン同期が完了しました！');
      return true;
    }
  } catch (e) {
    console.warn('[RankingAPI] Migration failed', e);
  }
  return false;
}

export function clearRankingResponseCache() {
  try {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith(STORAGE_KEYS.CACHE_PREFIX)) {
        localStorage.removeItem(k);
      }
    });
  } catch (e) { }
}

/**
 * スコアをオンラインに送信（プレイ終了時 / テスト送信時）
 */
export async function submitScoreToOnline(entry) {
  const apiUrl = getOnlineRankingApiUrl();
  if (!apiUrl || !entry || typeof entry.score !== 'number') return false;

  const payload = {
    action: 'submit',
    ...entry
  };

  const onSubmitted = () => {
    clearRankingResponseCache();
    // 送信直後にデイリー・総合の最新世界ランキングをバックグラウンド取得してローカルに統合
    Promise.all([
      fetchOnlineLeaderboard('daily', 'all').catch(() => { }),
      fetchOnlineLeaderboard('all', 'all').catch(() => { })
    ]).catch(() => { });
  };

  try {
    // 1. POST試行 (text/plain で送信してCORSプリフライトを回避)
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      mode: 'cors',
      cache: 'no-store'
    });
    const data = await res.json();
    if (data && data.status === 'ok') {
      onSubmitted();
      return true;
    }
    return false;
  } catch (err) {
    // 2. GETフォールバック
    try {
      const sep = apiUrl.includes('?') ? '&' : '?';
      const encoded = encodeURIComponent(JSON.stringify(payload));
      const res = await fetch(`${apiUrl}${sep}action=submit&data=${encoded}&_t=${Date.now()}`, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store'
      });
      const data = await res.json();
      if (data && data.status === 'ok') {
        onSubmitted();
        return true;
      }
      return false;
    } catch (e) {
      console.warn('[RankingAPI] Online score submit failed, saved locally only.', e);
      return false;
    }
  }
}

/**
 * オンラインから世界ランキング一覧を取得
 * @param {string} period 'all' | 'yearly' | 'monthly' | 'weekly' | 'daily'
 * @param {string} mode 'all' | 'karei' | 'hirame' | 'hirai'
 * @param {Array} fallbackList 通信失敗時のローカルデータ
 */
export async function fetchOnlineLeaderboard(period = 'all', mode = 'all', fallbackList = [], { forceRefresh = false } = {}) {
  const apiUrl = getOnlineRankingApiUrl();
  if (!apiUrl) return fallbackList;

  if (forceRefresh) {
    clearRankingResponseCache();
  }

  try {
    const sep = apiUrl.includes('?') ? '&' : '?';
    const url = `${apiUrl}${sep}action=get&period=${encodeURIComponent(period)}&mode=${encodeURIComponent(mode)}&limit=100&_t=${Date.now()}`;
    const res = await fetch(url, { method: 'GET', mode: 'cors', cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data && data.status === 'ok' && Array.isArray(data.rankings)) {
      const serverDeletedIds = Array.isArray(data.deletedIds) ? data.deletedIds : [];
      if (serverDeletedIds.length > 0) {
        addDeletedRankingIds(serverDeletedIds);
      }

      const now = Date.now();
      const deletedIds = getDeletedRankingIds();
      // サーバーが全モード用の派閥別Top3 (perModeRankings) を返した場合はローカル同期用にそちらを活用
      const sourceForStorage = Array.isArray(data.perModeRankings) && data.perModeRankings.length > 0
        ? data.perModeRankings
        : data.rankings;

      const filterValidItems = (arr) => {
        const out = [];
        const seen = new Set();
        for (const item of arr) {
          if (!item || typeof Number(item.score) !== 'number' || Number(item.score) <= 0) continue;
          if (item.id && (deletedIds.has(item.id) || seen.has(item.id))) continue;
          if (mode && mode !== 'all' && String(item.mode || '').toLowerCase() !== mode) continue;
          const ts = getRankingTimestamp(item);
          if (period !== 'all' && !isTimestampInPeriod(ts, period, now)) continue;
          if (item.id) seen.add(item.id);
          out.push(item);
        }
        return out;
      };

      const rawDisplaySource = filterValidItems(data.rankings);
      const rawStorageSource = filterValidItems(sourceForStorage);

      // ストレージ保持用は派閥別(karei/hirame/hiraiそれぞれ3件)で保存し、派閥タブ切替時の欠落を防止
      const { kept: perModeKept } = enforceTop3PerUserPerMode(rawStorageSource, 3, { groupByMode: true });
      mergeOnlineEntriesToLocal(perModeKept, {
        period,
        mode,
        authoritative: true,
        forceRefresh,
        deletedIdsFromServer: serverDeletedIds
      });

      // 表示用: 「🌐 全モード (mode === 'all')」のときも1ユーザー最大3件に厳格制限（派閥別タブはその派閥内で1ユーザー最大3件）
      const { kept: uniqueList } = enforceTop3PerUserPerMode(rawDisplaySource, 3, {
        groupByMode: Boolean(mode && mode !== 'all')
      });

      // キャッシュ更新
      try {
        const cacheKey = `${STORAGE_KEYS.CACHE_PREFIX}${period}_${mode}`;
        localStorage.setItem(cacheKey, JSON.stringify({
          timestamp: now,
          rankings: uniqueList
        }));
      } catch (e) { }
      return uniqueList;
    }
  } catch (err) {
    console.debug('[RankingAPI] Fetch online rankings failed, using fallback/cache:', err);
    // キャッシュからの復元を試行
    try {
      const now = Date.now();
      const cacheKey = `${STORAGE_KEYS.CACHE_PREFIX}${period}_${mode}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed?.rankings) && parsed.rankings.length > 0) {
          const validCached = parsed.rankings.filter(it => period === 'all' || isTimestampInPeriod(getRankingTimestamp(it), period, now));
          if (validCached.length > 0) return validCached;
        }
      }
    } catch (e) { }
  }

  return fallbackList;
}

/**
 * オンラインスコアの削除リクエスト
 */
export async function deleteScoreFromOnline(id, internalUserId) {
  if (id) {
    addDeletedRankingIds([id]);
    // キャッシュをパージ
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith(STORAGE_KEYS.CACHE_PREFIX)) {
          localStorage.removeItem(k);
        }
      });
    } catch (e) { }
  }
  const apiUrl = getOnlineRankingApiUrl();
  if (!apiUrl || !id) return false;

  const payload = {
    action: 'delete',
    id: id,
    internal_user_id: internalUserId
  };

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      mode: 'cors'
    });
    const data = await res.json();
    return data && data.status === 'ok';
  } catch (err) {
    try {
      const sep = apiUrl.includes('?') ? '&' : '?';
      const url = `${apiUrl}${sep}action=delete&id=${encodeURIComponent(id)}&internal_user_id=${encodeURIComponent(internalUserId || '')}`;
      const res = await fetch(url, { method: 'GET', mode: 'cors' });
      const data = await res.json();
      return data && data.status === 'ok';
    } catch (e) {
      return false;
    }
  }
}

/**
 * 管理コンソールの最新設定（BGMプレイリスト順番・背景演出絵文字・ゲーム設定）をオンラインへ配信保存
 * スマホや他端末がアクセス・復帰した際にキャッシュを無視して強制反映するために使用
 */
export async function saveLiveConfigToOnline({ devConfig = null, bgmPlaylist = null, updatedAt = Date.now() } = {}) {
  const apiUrl = getOnlineRankingApiUrl();
  if (!apiUrl) return { ok: false, reason: 'no_api_url' };

  // idb: (そのブラウザ専用のローカル音声) は他端末では再生できないため除外して配信
  const shareablePlaylist = Array.isArray(bgmPlaylist)
    ? bgmPlaylist.filter(t => t && typeof t.src === 'string' && !t.src.startsWith('idb:'))
    : null;

  const payload = {
    action: 'save_config',
    updatedAt,
    bgmPlaylist: shareablePlaylist,
    ambientConfig: devConfig?.ambientConfig || null,
    devConfig
  };

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      mode: 'cors',
      cache: 'no-store'
    });
    const data = await res.json();
    return { ok: !!(data && data.status === 'ok'), updatedAt: data?.updatedAt || updatedAt };
  } catch (err) {
    console.warn('[RankingAPI] saveLiveConfigToOnline failed:', err);
    return { ok: false, error: err };
  }
}

/**
 * オンラインから最新のライブ配信設定（BGMプレイリスト順番・背景演出等）をキャッシュ無効で強制取得
 */
export async function fetchLiveConfigFromOnline() {
  const apiUrl = getOnlineRankingApiUrl();
  if (!apiUrl) return null;
  try {
    const sep = apiUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${apiUrl}${sep}action=get_config&_t=${Date.now()}`, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.status === 'ok' && data.config) {
      return data.config;
    }
  } catch (err) {
    console.debug('[RankingAPI] fetchLiveConfigFromOnline skipped/failed:', err);
  }
  return null;
}

