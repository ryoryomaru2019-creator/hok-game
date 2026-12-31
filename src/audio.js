// Audio controller handling custom local BGM tracks, LinkCore streaming links, 30s fading preview, and Web Audio API synthesized SFX

export const DEFAULT_BGM_PLAYLIST = [
  { id: 'halloween_pig', title: 'Halloween PIG!', src: './bgm/Halloween PIG!.mp3', enabled: true, weight: 30 },
  { id: 'nano_ninja', title: 'Nano Ninja', src: './bgm/Nano Ninja.mp3', enabled: true, weight: 20 },
  { id: 'onabe_the_mic', title: 'ONABE THE MIC – Hyper Boil Twins', src: './bgm/ONABE THE MIC – Hyper Boil Twins.mp3', enabled: true, weight: 15 },
  { id: 'eenyade', title: 'ええんやで', src: './bgm/ええんやで.mp3', enabled: true, weight: 15 },
  { id: 'haraheri', title: 'はらへりひれはれ', src: './bgm/はらへりひれはれ.mp3', enabled: true, weight: 10 },
  { id: 'tonton', title: 'トントン！！！', src: './bgm/トントン！！！.mp3', enabled: true, weight: 10 },
  { id: 'agt47', title: 'AGT47', src: './bgm/AGT47.mp3', enabled: true, weight: 15 }
];

export function resolveAssetPath(src) {
  if (typeof src === 'string' && src.startsWith('/')) {
    return '.' + src;
  }
  return src;
}

function formatPlayableSrc(src) {
  if (typeof src !== 'string') return '';
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }
  return encodeURI(resolveAssetPath(src));
}

// ===== IndexedDB カスタムBGM音声ストア (localStorage 5MB上限回避) =====
const BGM_DB_NAME = 'hirame_bgm_db';
const BGM_DB_STORE = 'tracks';
const bgmObjectUrlCache = new Map();

function openBgmDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const req = indexedDB.open(BGM_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BGM_DB_STORE)) {
        db.createObjectStore(BGM_DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open BGM DB'));
  });
}

async function saveBgmBlob(id, blob) {
  const db = await openBgmDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BGM_DB_STORE, 'readwrite');
    tx.objectStore(BGM_DB_STORE).put(blob, id);
    tx.oncomplete = () => {
      db.close();
      if (bgmObjectUrlCache.has(id)) {
        try { URL.revokeObjectURL(bgmObjectUrlCache.get(id)); } catch (e) {}
        bgmObjectUrlCache.delete(id);
      }
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save BGM blob'));
    };
  });
}

async function loadBgmBlob(id) {
  const db = await openBgmDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BGM_DB_STORE, 'readonly');
    const req = tx.objectStore(BGM_DB_STORE).get(id);
    req.onsuccess = () => {
      db.close();
      resolve(req.result || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to load BGM blob'));
    };
  });
}

async function deleteBgmBlob(id) {
  if (bgmObjectUrlCache.has(id)) {
    try { URL.revokeObjectURL(bgmObjectUrlCache.get(id)); } catch (e) {}
    bgmObjectUrlCache.delete(id);
  }
  try {
    const db = await openBgmDb();
    await new Promise((resolve) => {
      const tx = db.transaction(BGM_DB_STORE, 'readwrite');
      tx.objectStore(BGM_DB_STORE).delete(id);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); resolve(); };
    });
  } catch (e) {
    console.warn('Failed to delete BGM blob:', e);
  }
}

async function resolveTrackPlayableUrl(src) {
  if (typeof src !== 'string' || !src) return '';
  if (src.startsWith('idb:')) {
    const id = src.slice(4);
    if (bgmObjectUrlCache.has(id)) {
      return bgmObjectUrlCache.get(id);
    }
    try {
      const blob = await loadBgmBlob(id);
      if (!blob) return '';
      const url = URL.createObjectURL(blob);
      bgmObjectUrlCache.set(id, url);
      return url;
    } catch (e) {
      console.warn('Failed to resolve IndexedDB BGM:', e);
      return '';
    }
  }
  return formatPlayableSrc(src);
}

function savePlaylistSafe() {
  try {
    localStorage.setItem('hirame_bgm_playlist', JSON.stringify(BGM_PLAYLIST));
    return { ok: true };
  } catch (e) {
    console.warn('Failed to save BGM playlist to localStorage:', e);
    return { ok: false, error: e };
  }
}

const STORAGE_KEY_BGM_PLAYLIST = 'hirame_bgm_playlist';
const STORAGE_KEY_BGM_REMOVED = 'hirame_bgm_removed_ids';

function loadRemovedTrackIds() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_BGM_REMOVED);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return new Set(parsed);
    }
  } catch (e) {}
  return new Set();
}

function saveRemovedTrackIds(removedSet) {
  try {
    localStorage.setItem(STORAGE_KEY_BGM_REMOVED, JSON.stringify([...removedSet]));
  } catch (e) {
    console.warn('Failed to save removed BGM ids:', e);
  }
}

function loadStoredPlaylist() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_BGM_PLAYLIST);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // 旧曲名「はらほろひれはれ」を新曲名「はらへりひれはれ」へマイグレーション
        const migrated = parsed.map(item => {
          let title = item.title;
          let src = item.src;
          if (title === 'はらほろひれはれ' || (src && src.includes('はらほろひれはれ'))) {
            title = 'はらへりひれはれ';
            src = './bgm/はらへりひれはれ.mp3';
          }
          return {
            ...item,
            title,
            src,
            enabled: item.enabled !== false,
            weight: typeof item.weight === 'number' && item.weight > 0 ? item.weight : 20
          };
        });

        // ユーザーが意図的にリストから外した曲は自動復活させない
        const removedIds = loadRemovedTrackIds();

        // デフォルト新曲が未登録かつ未削除の場合はリスト末尾に追加
        for (const def of DEFAULT_BGM_PLAYLIST) {
          if (removedIds.has(def.id)) continue;
          const exists = migrated.some(m => m.id === def.id || m.src === def.src || m.title === def.title);
          if (!exists) {
            migrated.push({ ...def });
          }
        }

        try {
          localStorage.setItem(STORAGE_KEY_BGM_PLAYLIST, JSON.stringify(migrated));
        } catch (e) {}
        return migrated;
      }
    }
  } catch (e) {
    console.warn("Failed to load stored BGM playlist", e);
  }
  const initList = DEFAULT_BGM_PLAYLIST.map(item => ({ ...item }));
  try {
    localStorage.setItem(STORAGE_KEY_BGM_PLAYLIST, JSON.stringify(initList));
  } catch (e) {}
  return initList;
}

export const BGM_PLAYLIST = loadStoredPlaylist();

export const LINKCORE_URL = "https://linkco.re/HaZSEutS";

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.bgmAudio = null;
    this.auditionAudio = null;
    this.auditionTimeout = null;
    this.auditionFadeTimeout = null;
    this.auditionFadeInterval = null;
    this.isAuditioning = false;
    this.auditionTrackIndex = null;
    this.bgmFadeInterval = null;

    // 後方互換用プロパティ
    this.previewAudio = null;
    this.previewTimeout = null;
    this.previewFadeInterval = null;
    this.previewingIndex = null;
    
    // 設定項目 (ローカルストレージから復元)
    this.masterMuted = localStorage.getItem('hirame_master_muted') === 'true';
    this.bgmMuted = localStorage.getItem('hirame_bgm_muted') === 'true';
    this.seMuted = localStorage.getItem('hirame_se_muted') === 'true';
    
    this.masterVolume = parseFloat(localStorage.getItem('hirame_master_vol') || '0.8');
    this.bgmVolume = parseFloat(localStorage.getItem('hirame_bgm_vol') || '0.7');
    this.seVolume = parseFloat(localStorage.getItem('hirame_se_vol') || '0.8');

    // BGM再生モード: 'random' (曲が終わったら次へ) or 'fixed' (現在の曲を固定ループ)
    this.bgmPlayMode = localStorage.getItem('hirame_bgm_mode') || 'random';

    const playable = this.getPlayablePlaylist();
    // ユーザーの要望: プレイリストの一番上(#1)の曲を初期選択・デフォルト曲として最優先する
    this.currentTrackIndex = playable.length > 0 ? BGM_PLAYLIST.indexOf(playable[0]) : 0;
    if (this.currentTrackIndex < 0) this.currentTrackIndex = 0;

    this.linkcoreUrl = LINKCORE_URL;

    // イベント通知コールバック
    this.onTrackChange = null;
    this.onPreviewStateChange = null;
    this.onPlayStateChange = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // ===== ボリューム & ミュート設定 =====
  setMasterVolume(val) {
    this.masterVolume = Math.max(0, Math.min(1, val));
    localStorage.setItem('hirame_master_vol', this.masterVolume);
    this.applyBgmVolume();
    this.applyAuditionVolume();
  }

  setBgmVolume(val) {
    this.bgmVolume = Math.max(0, Math.min(1, val));
    localStorage.setItem('hirame_bgm_vol', this.bgmVolume);
    this.applyBgmVolume();
    this.applyAuditionVolume();
  }

  setSeVolume(val) {
    this.seVolume = Math.max(0, Math.min(1, val));
    localStorage.setItem('hirame_se_vol', this.seVolume);
  }

  toggleMasterMute() {
    this.masterMuted = !this.masterMuted;
    localStorage.setItem('hirame_master_muted', this.masterMuted);
    this.applyBgmVolume();
    this.applyAuditionVolume();
    return this.masterMuted;
  }

  toggleBgmMute() {
    this.bgmMuted = !this.bgmMuted;
    localStorage.setItem('hirame_bgm_muted', this.bgmMuted);
    this.applyBgmVolume();
    this.applyAuditionVolume();
    return this.bgmMuted;
  }

  toggleSeMute() {
    this.seMuted = !this.seMuted;
    localStorage.setItem('hirame_se_muted', this.seMuted);
    return this.seMuted;
  }

  setBgmPlayMode(mode) {
    this.bgmPlayMode = mode; // 'random' or 'fixed'
    localStorage.setItem('hirame_bgm_mode', mode);
  }

  applyBgmVolume(fadeMultiplier = 1.0) {
    if (!this.bgmAudio) return;
    const isMuted = this.masterMuted || this.bgmMuted || this.isAuditioning;
    
    // iOS Safari / iPhone WebKit は volume = 0 を無視するため、muted プロパティの設定が必須
    this.bgmAudio.muted = isMuted;
    if (isMuted) {
      try { this.bgmAudio.volume = 0; } catch (e) {}
    } else {
      const target = Math.max(0, Math.min(1, this.masterVolume * this.bgmVolume * fadeMultiplier));
      try { this.bgmAudio.volume = target; } catch (e) {}
    }
  }

  applyAuditionVolume(fadeMultiplier = 1.0) {
    if (!this.auditionAudio) return;
    const isMuted = this.masterMuted || this.bgmMuted;
    
    // iOS Safari / iPhone WebKit 対応
    this.auditionAudio.muted = isMuted;
    if (isMuted) {
      try { this.auditionAudio.volume = 0; } catch (e) {}
    } else {
      const target = Math.max(0, Math.min(1, this.masterVolume * this.bgmVolume * (this.auditionAudio._fadeLevel != null ? this.auditionAudio._fadeLevel : fadeMultiplier)));
      try { this.auditionAudio.volume = target; } catch (e) {}
    }
  }

  applyPreviewVolume(factor = 1.0) {
    this.applyAuditionVolume(factor);
  }

  getEffectiveSeVolume() {
    if (this.masterMuted || this.seMuted) return 0;
    return this.masterVolume * this.seVolume;
  }

  getCurrentTrack() {
    if (BGM_PLAYLIST.length === 0) return { id: 'none', title: '曲なし', src: '', enabled: false };
    return BGM_PLAYLIST[this.currentTrackIndex % BGM_PLAYLIST.length];
  }

  // 有効な曲リストのみを返す (ゲーム本体用)
  getPlayablePlaylist() {
    return BGM_PLAYLIST.filter(t => t.enabled !== false);
  }

  // 再生割合 (weight) に基づく加重ランダム選曲
  getRandomTrackIndexWeighted(excludeCurrent = false) {
    const playable = this.getPlayablePlaylist();
    if (playable.length === 0) return 0;
    let candidates = playable;
    const curTrack = this.getCurrentTrack();
    if (excludeCurrent && playable.length > 1) {
      candidates = playable.filter(t => t !== curTrack);
      if (candidates.length === 0) candidates = playable;
    }

    // 各曲のウェイト合計
    const totalWeight = candidates.reduce((sum, t) => sum + Math.max(1, Number(t.weight || 20)), 0);
    let rnd = Math.random() * totalWeight;
    for (const track of candidates) {
      const w = Math.max(1, Number(track.weight || 20));
      if (rnd < w) {
        return BGM_PLAYLIST.indexOf(track);
      }
      rnd -= w;
    }
    return BGM_PLAYLIST.indexOf(candidates[0]);
  }

  // ===== BGM 制御 =====
  startBGM(trackIndex = null, forceNewRandom = false, { fromStart = false, fadeIn = false, fadeDuration = 1.5 } = {}) {
    this.init();
    this.stopTrackAudition(false); // 試聴を停止

    const playable = this.getPlayablePlaylist();
    if (playable.length === 0) {
      if (this.bgmAudio) this.bgmAudio.pause();
      if (this.onPlayStateChange) this.onPlayStateChange(false);
      return;
    }

    if (trackIndex !== null) {
      this.currentTrackIndex = trackIndex % BGM_PLAYLIST.length;
    } else if (this.bgmPlayMode === 'random' && forceNewRandom) {
      this.currentTrackIndex = this.getRandomTrackIndexWeighted(true);
    }

    // 現在の曲が無効化されている場合は、有効な最初の曲にフォールバック
    if (BGM_PLAYLIST[this.currentTrackIndex]?.enabled === false) {
      this.currentTrackIndex = BGM_PLAYLIST.indexOf(playable[0]);
    }

    const track = this.getCurrentTrack();
    if (!this.bgmAudio) {
      this.bgmAudio = new Audio();
      this.bgmAudio.addEventListener('ended', () => {
        if (this.bgmPlayMode === 'fixed') {
          this.bgmAudio.currentTime = 0;
          this.bgmAudio.play().catch(e => console.log(e));
        } else {
          this.startBGM(null, true);
        }
      });
      this.bgmAudio.addEventListener('play', () => {
        if (this.onPlayStateChange && !this.isAuditioning) this.onPlayStateChange(true);
      });
      this.bgmAudio.addEventListener('pause', () => {
        if (this.onPlayStateChange && !this.isAuditioning) this.onPlayStateChange(false);
      });
    }

    if (this.bgmFadeInterval) {
      clearInterval(this.bgmFadeInterval);
      this.bgmFadeInterval = null;
    }

    const srcStr = track.src || '';
    const isIdb = srcStr.startsWith('idb:');
    if (isIdb) {
      const trackId = srcStr.slice(4);
      const cached = bgmObjectUrlCache.get(trackId);
      if (cached) {
        this.bgmAudio.src = cached;
        if (fromStart) this.bgmAudio.currentTime = 0;
        if (fadeIn) {
          this.bgmAudio.muted = (this.masterMuted || this.bgmMuted);
          try { this.bgmAudio.volume = 0; } catch (e) {}
          this.bgmAudio.play().catch(e => console.log("BGM play prevented:", e));
          const stepMs = 50;
          const totalSteps = Math.max(1, Math.floor((fadeDuration * 1000) / stepMs));
          let step = 0;
          this.bgmFadeInterval = setInterval(() => {
            step++;
            const factor = Math.min(1.0, step / totalSteps);
            this.applyBgmVolume(factor);
            if (step >= totalSteps) {
              clearInterval(this.bgmFadeInterval);
              this.bgmFadeInterval = null;
            }
          }, stepMs);
        } else {
          this.applyBgmVolume();
          this.bgmAudio.play().catch(e => console.log("BGM play prevented:", e));
        }
      } else {
        resolveTrackPlayableUrl(srcStr).then((url) => {
          if (!url || this.getCurrentTrack() !== track || !this.bgmAudio) return;
          this.bgmAudio.src = url;
          if (fromStart) this.bgmAudio.currentTime = 0;
          this.applyBgmVolume();
          this.bgmAudio.play().catch(e => console.log("BGM play prevented:", e));
        });
      }
    } else {
      this.bgmAudio.src = formatPlayableSrc(srcStr);
      if (fromStart) {
        this.bgmAudio.currentTime = 0;
      }

      if (fadeIn) {
        // 0からフェードイン (iOS Safari対策でmutedも設定)
        this.bgmAudio.muted = (this.masterMuted || this.bgmMuted);
        try { this.bgmAudio.volume = 0; } catch (e) {}
        this.bgmAudio.play().catch(e => console.log("BGM play prevented:", e));
        const stepMs = 50;
        const totalSteps = Math.max(1, Math.floor((fadeDuration * 1000) / stepMs));
        let step = 0;
        this.bgmFadeInterval = setInterval(() => {
          step++;
          const factor = Math.min(1.0, step / totalSteps);
          this.applyBgmVolume(factor);
          if (step >= totalSteps) {
            clearInterval(this.bgmFadeInterval);
            this.bgmFadeInterval = null;
          }
        }, stepMs);
      } else {
        this.applyBgmVolume();
        this.bgmAudio.play().catch(e => console.log("BGM play prevented:", e));
      }
    }

    if (this.onTrackChange) this.onTrackChange(track);
    if (this.onPlayStateChange) this.onPlayStateChange(true);
  }

  // ゲームカウントダウン用: 最初からフェードイン再生
  startBGMWithFadeIn(trackIndex = null, fadeDuration = 1.5) {
    this.startBGM(trackIndex, false, { fromStart: true, fadeIn: true, fadeDuration });
  }

  // タイムアップ用: フェードアウトして停止
  fadeOutBGM(fadeDuration = 1.0) {
    if (!this.bgmAudio || this.bgmAudio.paused) return;
    if (this.bgmFadeInterval) {
      clearInterval(this.bgmFadeInterval);
      this.bgmFadeInterval = null;
    }

    const stepMs = 50;
    const totalSteps = Math.max(1, Math.floor((fadeDuration * 1000) / stepMs));
    let step = 0;
    const initialVolFactor = 1.0;

    this.bgmFadeInterval = setInterval(() => {
      step++;
      const factor = Math.max(0, initialVolFactor * (1.0 - (step / totalSteps)));
      this.applyBgmVolume(factor);
      if (step >= totalSteps) {
        clearInterval(this.bgmFadeInterval);
        this.bgmFadeInterval = null;
        this.stopBGM();
      }
    }, stepMs);
  }

  pauseBGM() {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      if (this.onPlayStateChange && !this.isAuditioning) this.onPlayStateChange(false);
    }
  }

  resumeBGM() {
    if (this.bgmAudio && this.bgmAudio.paused && !this.isAuditioning) {
      this.applyBgmVolume();
      this.bgmAudio.play().catch(e => console.log(e));
      if (this.onPlayStateChange) this.onPlayStateChange(true);
    }
  }

  stopBGM() {
    if (this.bgmFadeInterval) {
      clearInterval(this.bgmFadeInterval);
      this.bgmFadeInterval = null;
    }
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
      this.applyBgmVolume();
      if (this.onPlayStateChange && !this.isAuditioning) this.onPlayStateChange(false);
    }
  }

  isPlaying() {
    if (this.isAuditioning) {
      return true;
    }
    return !!(this.bgmAudio && !this.bgmAudio.paused);
  }

  isAuditionPlaying(index = null) {
    if (!this.isAuditioning) return false;
    if (index === null) return true;
    return this.auditionTrackIndex === index;
  }

  togglePlayPause() {
    if (this.isPlaying()) {
      if (this.isAuditioning) {
        this.stopTrackAudition();
      } else {
        this.pauseBGM();
      }
      return false;
    } else {
      if (this.bgmAudio && this.bgmAudio.src) {
        this.resumeBGM();
      } else {
        this.startBGM(this.currentTrackIndex);
      }
      return true;
    }
  }

  // ===== 20秒間ランダム試聴 & 音量チェック再生 (1曲で止まる) =====
  // fade: true  -> 「楽曲一覧＆試聴」用 (フェードイン＆フェードアウト)
  // fade: false -> 「BGM音量」コンテナ用 (音量確認のためフェードなしで即時再生)
  startTrackAudition(trackIndex = null, { fade = true, duration = 20 } = {}) {
    this.init();
    this.stopTrackAudition(false);

    // 通常BGMを一時停止
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }

    const idx = trackIndex !== null ? trackIndex : this.currentTrackIndex;
    const track = BGM_PLAYLIST[idx] || this.getCurrentTrack();
    if (!track || !track.src) return;

    this.isAuditioning = true;
    this.auditionTrackIndex = idx;
    this.currentTrackIndex = idx;
    if (this.onTrackChange) this.onTrackChange(track);

    const initialSrc = track.src.startsWith('idb:')
      ? (bgmObjectUrlCache.get(track.src.slice(4)) || '')
      : formatPlayableSrc(track.src);
    const audio = new Audio(initialSrc);
    this.auditionAudio = audio;
    this.previewAudio = audio; // 後方互換

    // 初期音量設定
    if (fade) {
      audio._fadeLevel = 0;
      audio.volume = 0;
    } else {
      audio._fadeLevel = 1.0;
      this.applyAuditionVolume(1.0);
    }

    // ユーザー操作の同期コールスタックで直ちに再生開始（モバイルブラウザ等のAutoplayポリシー対応）
    if (initialSrc) {
      audio.play().catch(e => {
        console.warn("Audition play prevented or blocked:", e);
      });
    } else if (track.src.startsWith('idb:')) {
      resolveTrackPlayableUrl(track.src).then((url) => {
        if (!url || this.auditionAudio !== audio) return;
        audio.src = url;
        audio.play().catch(e => {
          console.warn("Audition play prevented or blocked:", e);
        });
      });
    }

    // メタデータ読み込み時にランダム位置へシーク
    let hasSeeked = false;
    const applyRandomSeek = () => {
      if (hasSeeked || !this.auditionAudio || this.auditionAudio !== audio) return;
      hasSeeked = true;
      const totalDur = audio.duration || 120;
      const maxStart = Math.max(0, totalDur - duration - 2);
      const startSec = maxStart > 5 ? Math.floor(5 + Math.random() * (maxStart - 5)) : 0;
      try {
        if (startSec > 0 && Number.isFinite(startSec)) {
          audio.currentTime = startSec;
        }
      } catch (err) {
        console.warn("Audition seek error:", err);
      }
    };

    if (audio.readyState >= 1) {
      applyRandomSeek();
    } else {
      audio.addEventListener('loadedmetadata', applyRandomSeek, { once: true });
    }

    // 終了・エラーハンドラ
    audio.addEventListener('ended', () => {
      if (this.auditionAudio === audio) {
        this.stopTrackAudition(false);
      }
    }, { once: true });

    audio.addEventListener('error', () => {
      if (this.auditionAudio === audio) {
        this.stopTrackAudition(false);
      }
    }, { once: true });

    if (fade) {
      // 1.5秒かけて滑らかにフェードイン (50ms毎に更新)
      const fadeInSteps = 30;
      let inStep = 0;
      this.auditionFadeInInterval = setInterval(() => {
        if (this.auditionAudio !== audio) {
          clearInterval(this.auditionFadeInInterval);
          this.auditionFadeInInterval = null;
          return;
        }
        inStep++;
        const factor = Math.min(1.0, inStep / fadeInSteps);
        audio._fadeLevel = factor;
        this.applyAuditionVolume(factor);
        if (inStep >= fadeInSteps) {
          clearInterval(this.auditionFadeInInterval);
          this.auditionFadeInInterval = null;
        }
      }, 50);

      // (duration - 2秒) 後にフェードアウト開始
      const fadeOutDelay = Math.max(500, (duration - 2.0) * 1000);
      this.auditionFadeTimeout = setTimeout(() => {
        if (this.auditionAudio !== audio) return;
        const fadeOutSteps = 30;
        let outStep = 0;
        this.auditionFadeOutInterval = setInterval(() => {
          if (this.auditionAudio !== audio) {
            clearInterval(this.auditionFadeOutInterval);
            this.auditionFadeOutInterval = null;
            return;
          }
          outStep++;
          const factor = Math.max(0, 1.0 - (outStep / fadeOutSteps));
          audio._fadeLevel = factor;
          this.applyAuditionVolume(factor);
          if (outStep >= fadeOutSteps) {
            clearInterval(this.auditionFadeOutInterval);
            this.auditionFadeOutInterval = null;
          }
        }, 50);
      }, fadeOutDelay);
    }

    // duration 秒後に完全停止（1曲で終了）
    this.auditionTimeout = setTimeout(() => {
      if (this.auditionAudio === audio) {
        this.stopTrackAudition(false);
      }
    }, duration * 1000);

    if (this.onPreviewStateChange) {
      this.onPreviewStateChange(idx, true);
    }
    if (this.onPlayStateChange) {
      this.onPlayStateChange(true);
    }
  }

  stopTrackAudition(resumeNormalBgm = false) {
    if (this.auditionTimeout) {
      clearTimeout(this.auditionTimeout);
      this.auditionTimeout = null;
    }
    if (this.auditionFadeTimeout) {
      clearTimeout(this.auditionFadeTimeout);
      this.auditionFadeTimeout = null;
    }
    if (this.auditionFadeInInterval) {
      clearInterval(this.auditionFadeInInterval);
      this.auditionFadeInInterval = null;
    }
    if (this.auditionFadeOutInterval) {
      clearInterval(this.auditionFadeOutInterval);
      this.auditionFadeOutInterval = null;
    }
    if (this.auditionFadeInterval) {
      clearInterval(this.auditionFadeInterval);
      this.auditionFadeInterval = null;
    }
    if (this.auditionAudio) {
      this.auditionAudio.pause();
      this.auditionAudio.src = '';
      this.auditionAudio = null;
    }
    this.previewAudio = null;

    const prevIndex = this.auditionTrackIndex;
    this.isAuditioning = false;
    this.auditionTrackIndex = null;

    if (this.onPreviewStateChange) {
      this.onPreviewStateChange(prevIndex, false);
    }
    if (this.onPlayStateChange) {
      this.onPlayStateChange(false);
    }

    if (resumeNormalBgm && this.bgmAudio && !this.bgmMuted && !this.masterMuted) {
      this.applyBgmVolume();
      this.bgmAudio.play().catch(e => console.log(e));
    }
  }

  // 後方互換用
  startTrackPreview(index) {
    this.startTrackAudition(index, { fade: true, duration: 20 });
  }

  // ===== プレイリスト管理 (追加・削除・並び順変更・有効無効・リセット) =====
  getPlaylist(onlyEnabled = false) {
    if (onlyEnabled) {
      return BGM_PLAYLIST.filter(t => t.enabled !== false);
    }
    return [...BGM_PLAYLIST];
  }

  setPlaylist(newList) {
    if (!Array.isArray(newList) || newList.length === 0) return;
    BGM_PLAYLIST.length = 0;
    BGM_PLAYLIST.push(...newList);
    savePlaylistSafe();
    if (this.currentTrackIndex >= BGM_PLAYLIST.length) {
      this.currentTrackIndex = 0;
    }
    if (this.onTrackChange) {
      this.onTrackChange(this.getCurrentTrack());
    }
  }

  // サーバー配信プレイリストを順番・有効状態・割合ごと強制同期（端末ローカルのidb:曲は末尾に保持）
  applyRemotePlaylist(remoteList) {
    if (!Array.isArray(remoteList) || remoteList.length === 0) return false;
    const localIdbTracks = BGM_PLAYLIST.filter(t => t && typeof t.src === 'string' && t.src.startsWith('idb:'));
    const prevPlayingTrack = this.getCurrentTrack();
    const wasPlaying = this.isPlaying();

    const normalized = remoteList
      .filter(t => t && (t.src || t.title))
      .map(item => {
        let src = item.src || '';
        if (typeof src === 'string' && src.startsWith('/bgm/')) {
          src = '.' + src;
        }
        return {
          ...item,
          src,
          enabled: item.enabled !== false,
          weight: typeof item.weight === 'number' && item.weight > 0 ? item.weight : 20
        };
      });

    if (normalized.length === 0) return false;

    // リモートリストに含まれない標準曲は removed 扱いとして記録し、リロード時の意図せぬ順番崩れ・復活を防止
    const nextRemoved = new Set();
    for (const def of DEFAULT_BGM_PLAYLIST) {
      const included = normalized.some(t => t.id === def.id || t.src === def.src || t.title === def.title);
      if (!included) nextRemoved.add(def.id);
    }
    saveRemovedTrackIds(nextRemoved);

    BGM_PLAYLIST.length = 0;
    BGM_PLAYLIST.push(...normalized, ...localIdbTracks);
    savePlaylistSafe();

    if (wasPlaying && prevPlayingTrack) {
      const foundIdx = BGM_PLAYLIST.findIndex(
        t => (prevPlayingTrack.id && t.id === prevPlayingTrack.id) || t.src === prevPlayingTrack.src
      );
      this.currentTrackIndex = foundIdx >= 0 ? foundIdx : 0;
    } else {
      // 未再生時は新しい順番の最上位（#1 デフォルト曲）を優先選択
      const playable = this.getPlayablePlaylist();
      this.currentTrackIndex = playable.length > 0 ? Math.max(0, BGM_PLAYLIST.indexOf(playable[0])) : 0;
    }

    if (this.onTrackChange) {
      this.onTrackChange(this.getCurrentTrack());
    }
    return true;
  }

  toggleTrackEnabled(index, enabled = null) {
    if (index >= 0 && index < BGM_PLAYLIST.length) {
      if (enabled === null) {
        BGM_PLAYLIST[index].enabled = BGM_PLAYLIST[index].enabled === false;
      } else {
        BGM_PLAYLIST[index].enabled = !!enabled;
      }
      savePlaylistSafe();
      return BGM_PLAYLIST[index].enabled;
    }
    return false;
  }

  setTrackWeight(index, weight) {
    if (index >= 0 && index < BGM_PLAYLIST.length) {
      const parsed = parseInt(weight, 10);
      BGM_PLAYLIST[index].weight = Math.max(1, Math.min(100, isNaN(parsed) ? 20 : parsed));
      savePlaylistSafe();
      return BGM_PLAYLIST[index].weight;
    }
    return null;
  }

  addTrack(track) {
    if (!track || !track.src) return null;
    const newTrack = {
      id: track.id || `custom_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      title: track.title || '新規楽曲',
      src: track.src,
      enabled: track.enabled !== false,
      weight: typeof track.weight === 'number' && track.weight > 0 ? track.weight : 20
    };
    BGM_PLAYLIST.push(newTrack);
    const saved = savePlaylistSafe();
    if (!saved.ok) {
      BGM_PLAYLIST.pop();
      const err = saved.error || new Error('プレイリストの保存に失敗しました');
      throw err;
    }
    return newTrack;
  }

  async addTrackFromFile(file, title) {
    if (!file) throw new Error('音声ファイルが選択されていません');
    const id = `custom_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    await saveBgmBlob(id, file);
    try {
      const newTrack = {
        id,
        title: title || file.name.replace(/\.[^/.]+$/, '') || '新規楽曲',
        src: `idb:${id}`,
        enabled: true,
        weight: 20
      };
      BGM_PLAYLIST.push(newTrack);
      const saved = savePlaylistSafe();
      if (!saved.ok) {
        BGM_PLAYLIST.pop();
        await deleteBgmBlob(id);
        throw saved.error || new Error('プレイリストの保存に失敗しました');
      }
      return newTrack;
    } catch (e) {
      await deleteBgmBlob(id);
      throw e;
    }
  }

  // サーバー上の楽曲ライブラリ一覧 (リスト掲載状況付き)
  getServerLibrary() {
    return DEFAULT_BGM_PLAYLIST.map(def => {
      const inPlaylist = BGM_PLAYLIST.some(
        t => t.id === def.id || t.src === def.src || t.title === def.title
      );
      return { ...def, inPlaylist };
    });
  }

  // サーバー楽曲ライブラリからプレイリストへ追加・復帰
  addTrackFromLibrary(trackId) {
    const def = DEFAULT_BGM_PLAYLIST.find(t => t.id === trackId);
    if (!def) return null;
    const exists = BGM_PLAYLIST.some(
      t => t.id === def.id || t.src === def.src || t.title === def.title
    );
    if (exists) return null;
    const newTrack = { ...def, enabled: true };
    BGM_PLAYLIST.push(newTrack);
    const saved = savePlaylistSafe();
    if (!saved.ok) {
      BGM_PLAYLIST.pop();
      throw saved.error || new Error('プレイリストの保存に失敗しました');
    }
    const removedIds = loadRemovedTrackIds();
    if (removedIds.delete(def.id)) {
      saveRemovedTrackIds(removedIds);
    }
    return newTrack;
  }

  removeTrack(index) {
    if (BGM_PLAYLIST.length <= 1) {
      return false; // 最低1曲は残す
    }
    if (index >= 0 && index < BGM_PLAYLIST.length) {
      const isCurrent = this.currentTrackIndex === index;
      const wasPlaying = this.isPlaying();
      const [removed] = BGM_PLAYLIST.splice(index, 1);
      savePlaylistSafe();
      // サーバー標準曲はサーバーから消さず「リストから除外」として記録（リロード時の自動復活を防止）
      const matchingDef = DEFAULT_BGM_PLAYLIST.find(
        d => d.id === removed?.id || d.src === removed?.src || d.title === removed?.title
      );
      if (matchingDef) {
        const removedIds = loadRemovedTrackIds();
        removedIds.add(matchingDef.id);
        saveRemovedTrackIds(removedIds);
      }
      if (removed?.src && removed.src.startsWith('idb:')) {
        deleteBgmBlob(removed.src.slice(4));
      }
      if (isCurrent) {
        this.currentTrackIndex = Math.min(this.currentTrackIndex, BGM_PLAYLIST.length - 1);
        if (wasPlaying) {
          this.startBGM(this.currentTrackIndex);
        }
      } else if (this.currentTrackIndex > index) {
        this.currentTrackIndex--;
      }
      return true;
    }
    return false;
  }

  reorderTrack(fromIndex, toIndex) {
    if (fromIndex < 0 || fromIndex >= BGM_PLAYLIST.length || toIndex < 0 || toIndex >= BGM_PLAYLIST.length) return;
    const [moved] = BGM_PLAYLIST.splice(fromIndex, 1);
    BGM_PLAYLIST.splice(toIndex, 0, moved);
    savePlaylistSafe();
    if (this.currentTrackIndex === fromIndex) {
      this.currentTrackIndex = toIndex;
    } else if (fromIndex < this.currentTrackIndex && toIndex >= this.currentTrackIndex) {
      this.currentTrackIndex--;
    } else if (fromIndex > this.currentTrackIndex && toIndex <= this.currentTrackIndex) {
      this.currentTrackIndex++;
    }
  }

  resetPlaylist() {
    BGM_PLAYLIST.forEach(t => {
      if (t?.src && t.src.startsWith('idb:')) {
        deleteBgmBlob(t.src.slice(4));
      }
    });
    saveRemovedTrackIds(new Set());
    BGM_PLAYLIST.length = 0;
    BGM_PLAYLIST.push(...DEFAULT_BGM_PLAYLIST.map(t => ({ ...t })));
    savePlaylistSafe();
    this.currentTrackIndex = 0;
    if (this.isPlaying()) {
      this.startBGM(0);
    }
  }

  nextTrack() {
    const playable = this.getPlayablePlaylist();
    if (playable.length === 0) return;
    if (this.bgmPlayMode === 'random') {
      this.currentTrackIndex = this.getRandomTrackIndexWeighted(true);
    } else {
      const curTrack = this.getCurrentTrack();
      const curPlayableIdx = playable.indexOf(curTrack);
      const nextPlayableIdx = (curPlayableIdx + 1) % playable.length;
      this.currentTrackIndex = BGM_PLAYLIST.indexOf(playable[nextPlayableIdx]);
    }
    this.startBGM(this.currentTrackIndex);
  }

  selectTrack(index) {
    this.startBGM(index);
  }

  // ===== 効果音 (Web Audio API 合成) =====
  playTap() {
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.08);
    
    gain.gain.setValueAtTime(0.2 * seVol, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playSuccess(combo = 0) {
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const now = this.ctx.currentTime;
    
    const baseFreq = 523.25; // C5
    const pitchOffset = Math.min(combo * 20, 200);
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq + pitchOffset, now);
    osc.frequency.setValueAtTime((baseFreq * 1.5) + pitchOffset, now + 0.07);
    
    gain.gain.setValueAtTime(0.35 * seVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playMiss() {
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const now = this.ctx.currentTime;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.2);
    
    gain.gain.setValueAtTime(0.3 * seVol, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playCombo() {
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C E G C
    notes.forEach((freq, idx) => {
      const now = this.ctx.currentTime + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      
      gain.gain.setValueAtTime(0.25 * seVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.15);
    });
  }

  playCount(num) {
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    const freq = num === 0 ? 880 : 440;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    
    gain.gain.setValueAtTime(0.4 * seVol, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + (num === 0 ? 0.4 : 0.15));
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + (num === 0 ? 0.4 : 0.15));
  }

  playSplash() {
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.15);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1000, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 0.15);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.25 * seVol, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    
    noise.start(now);
  }

  playInk() {
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.35);
    
    gain.gain.setValueAtTime(0.4 * seVol, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.35);
  }

  playTimeUp() {
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const chords = [392, 329.63, 261.63]; // G4, E4, C4
    chords.forEach((freq, idx) => {
      const now = this.ctx.currentTime + idx * 0.12;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      
      gain.gain.setValueAtTime(0.3 * seVol, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  // パラメーター即時適用・連動合図音「ポロン♪」 (G5 -> C6 -> E6 の美しい澄んだベルチャイム)
  playChime() {
    this.init();
    const seVol = this.getEffectiveSeVolume();
    if (seVol <= 0 || !this.ctx) return;
    const notes = [
      { freq: 783.99, delay: 0.00 },   // G5
      { freq: 1046.50, delay: 0.09 },  // C6
      { freq: 1318.51, delay: 0.19 }   // E6
    ];
    notes.forEach(({ freq, delay }) => {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      
      gain.gain.setValueAtTime(0.35 * seVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.45);
    });
  }
}

export const sound = new SoundSystem();
