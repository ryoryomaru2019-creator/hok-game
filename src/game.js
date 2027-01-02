import { FISH_TYPES, DEFAULT_CHARACTER_SETTINGS, DEFAULT_AMBIENT_CONFIG, DEFAULT_AMBIENT_PRESETS, DEFAULT_BUCKETS, DEFAULT_SILHOUETTE_CONFIG, DEFAULT_START_CONFIG, DEFAULT_BAIT_CONFIG, DEFAULT_TEXT_CONFIG, Fish, AmbientFish, Bait, getSpeciesCategory, isTargetForMode, computeViewportScale } from './fish.js';
import { buildRankingPayload } from './app.js';
import { sound } from './audio.js';
import { t, getLocalizedTitle, getCurrentLang, getDefaultAnonymousName, translations } from './i18n.js';
import confetti from 'canvas-confetti';
import { submitScoreToOnline, migrateLocalScoresToOnline, getDeletedRankingIds, addDeletedRankingIds, enforceTop3PerUserPerMode, pruneLeaderboardAcrossPeriods, isTimestampInPeriod, getRankingTimestamp, deleteScoreFromOnline } from './ranking_api.js';

export const DEFAULT_PLAYER_TITLES = [
  { minScore: 15000, title: "魚神" },
  { minScore: 13000, title: "魚王" },
  { minScore: 12000, title: "魚会長" },
  { minScore: 11000, title: "魚社長" },
  { minScore: 10000, title: "魚職人" },
  { minScore: 8500, title: "魚超名人" },
  { minScore: 6000, title: "魚マニア" },
  { minScore: 4000, title: "魚公務員" },
  { minScore: 2000, title: "魚愛好家" },
  { minScore: 0, title: "見習い" }
];

export const DEFAULT_X_SHARE_TEMPLATES = {
  ja: "🐟【ヒラメいた！】で{score}pt獲得！\n所属: {mode} | 称号: {title}\n最大コンボ: {combo}連続\n#ヒラメいた #カレイ派 #ヒラメ派",
  en: "🐟 Scored {score}pts in [HoK!]!\nFaction: {mode} | Title: {title}\nMax Combo: {combo}\n#HoK #FishSort #ActionGame",
  ko: "🐟【HoK!】에서 {score}pt 획득!\n소속: {mode} | 칭호: {title}\n최대 콤보: {combo}연속\n#HoK #가자미파 #넙치파",
  zh: "🐟 在【HoK!】中获得 {score}分！\n阵营: {mode} | 称号: {title}\n最大连击: {combo}次\n#HoK #比目鱼派 #鲽鱼派"
};

export const DEFAULT_X_SHARE_TEMPLATE = DEFAULT_X_SHARE_TEMPLATES.ja;

export const DEFAULT_TITLE_SCREEN = {
  credits: {
    enabled: true,
    author: "PIG STAR",
    year: "2026",
    fontSize: 11,
    fontFamily: "'M PLUS Rounded 1c', sans-serif",
    position: "subtitle" // 'subtitle' | 'header' | 'above_lang' | 'footer'
  },
  mainTitle: {
    text: "HoK！\n~華麗にヒラメいた！~",
    textByLang: {
      ja: "HoK！\n~華麗にヒラメいた！~",
      en: "HoK!\n~Catch & Sort Fishes!~",
      ko: "HoK!\n~화려하게 번뜩였다!~",
      zh: "HoK！\n~华丽灵感大分流！~"
    },
    fontFamily: "'M PLUS Rounded 1c', sans-serif",
    fontWeight: "900",
    fontSize: 36,
    lineHeight: 1.25,
    letterSpacing: 0,
    scaleX: 100,
    scaleY: 100,
    baselineShift: 0,
    textAlign: "center",
    fauxBold: false,
    fauxItalic: false,
    allCaps: false,
    smallCaps: false,
    superscript: false,
    subscript: false,
    underline: false,
    strikethrough: false,
    alignH: "center",
    alignV: "middle",
    posX: 0,
    posY: 0,
    scale: 100,
    rotation: 0,
    opacity: 100,
    fillEnabled: true,
    fillType: "gradient",
    fillColor: "#ffffff",
    fillGradStops: [
      { color: "#38bdf8", pos: 0 },
      { color: "#facc15", pos: 50 },
      { color: "#f43f5e", pos: 100 }
    ],
    fillGradAngle: 135,
    strokeEnabled: false,
    strokeColor: "#000000",
    strokeWidth: 4,
    bgEnabled: false,
    bgColor: "#0f172a",
    bgOpacity: 80,
    bgPaddingX: 16,
    bgPaddingY: 8,
    bgRadius: 12,
    shadowEnabled: true,
    shadowColor: "#000000",
    shadowOpacity: 50,
    shadowAngle: 135,
    shadowDistance: 4,
    shadowBlur: 12
  },
  subTitle: {
    text: "カレイとヒラメを瞬時に見分けろ！",
    textByLang: {
      ja: "カレイとヒラメを瞬時に見分けろ！",
      en: "Distinguish Karei and Hirame in a flash!",
      ko: "가자미와 넙치를 순식간에 구별하라!",
      zh: "瞬间辨别鲽鱼与比目鱼！"
    },
    fontFamily: "'M PLUS Rounded 1c', sans-serif",
    fontWeight: "700",
    fontSize: 14,
    lineHeight: 1.4,
    letterSpacing: 0.5,
    scaleX: 100,
    scaleY: 100,
    baselineShift: 0,
    textAlign: "center",
    fauxBold: false,
    fauxItalic: false,
    allCaps: false,
    smallCaps: false,
    superscript: false,
    subscript: false,
    underline: false,
    strikethrough: false,
    alignH: "center",
    alignV: "middle",
    posX: 0,
    posY: 0,
    scale: 100,
    rotation: 0,
    opacity: 100,
    fillEnabled: true,
    fillType: "solid",
    fillColor: "#94a3b8",
    fillGradStops: [
      { color: "#94a3b8", pos: 0 },
      { color: "#cbd5e1", pos: 100 }
    ],
    fillGradAngle: 90,
    strokeEnabled: false,
    strokeColor: "#000000",
    strokeWidth: 2,
    bgEnabled: false,
    bgColor: "#0f172a",
    bgOpacity: 70,
    bgPaddingX: 10,
    bgPaddingY: 4,
    bgRadius: 8,
    shadowEnabled: false,
    shadowColor: "#000000",
    shadowOpacity: 50,
    shadowAngle: 135,
    shadowDistance: 2,
    shadowBlur: 4
  }
};

export const DEFAULT_MODE_SELECT_SCREEN = {
  masterAvatar: "./images/BUTA_shokunin.png",
  masterSpeech: "おう！おめぇはどっちの魚が好きなんだい！？\n自分の派閥をハッキリさせな！",
  masterSpeechByLang: {
    ja: "おう！おめぇはどっちの魚が好きなんだい！？\n自分の派閥をハッキリさせな！",
    en: "Hey you! Which side do you belong to!?\nPick your faction right now!",
    ko: "이봐! 넌 어느 파냐!?\n어느 쪽을 좋아하는지 분명히 골라봐!",
    zh: "喂！你小子到底是哪一派的！？\n赶紧亮明你的阵营！"
  },
  modes: {
    karei: {
      nameByLang: { ja: "🐟 カレイ派", en: "🐟 Karei Team", ko: "🐟 가자미파", zh: "🐟 鲽鱼派" },
      descByLang: {
        ja: "カレイだけをひたすら獲る！\n（ヒラメは獲るなよ！）",
        en: "Catch Karei only!\n(Don't touch Hirame!)",
        ko: "가자미만 계속 골라라!\n(광어는 건드리지 마라!)",
        zh: "专挑右侧鲽鱼！\n（千万别碰牙鲆！）"
      }
    },
    hirame: {
      nameByLang: { ja: "🦈 ヒラメ派", en: "🦈 Hirame Team", ko: "🦈 광어파", zh: "🦈 牙鲆派" },
      descByLang: {
        ja: "ヒラメだけをひたすら獲る！\n（カレイは獲るなよ！）",
        en: "Catch Hirame only!\n(Don't touch Karei!)",
        ko: "광어만 계속 골라라!\n(가자미는 건드리지 마라!)",
        zh: "专挑左侧牙鲆！\n（千万别碰鲽鱼！）"
      }
    },
    hirai: {
      nameByLang: { ja: "⚖️ ヒライ派（仕分け）", en: "⚖️ Hirai Team (Sort Both)", ko: "⚖️ 히라이파 (분류 달인)", zh: "⚖️ 平鲽派（双向分拣）" },
      descByLang: {
        ja: "両方愛する達人！\nバケツを選んで正確に仕分けろ！",
        en: "Master who loves both!\nSwitch buckets and sort accurately!",
        ko: "둘 다 사랑하는 고수!\n양동이를 골라 정확히 분류해라!",
        zh: "两者兼得的高手！\n选择水桶精准分类！"
      }
    }
  }
};

export const DEFAULT_BGM_BANNER_CONFIG = {
  holdSec: 61,            // 0: 瞬時, 1~60: 秒数, 61: 無効 (デフォルト61)
  tapCount: 1,           // トリガー必要タップ回数 (1~10, デフォルト1)
  actionType: 'modal',   // 'modal' または 'link'
  title: '自作楽曲ストリーミング',
  message: 'Core Tuneより各配信サービスにて好評配信中！',
  linkUrl: 'https://linkco.re/HaZSEutS',
  linkText: '🎵 配信プラットフォーム一覧を開く'
};

export const DEFAULT_CHARACTER_LORE = [
  {
    id: 'karei',
    name: 'カレイ',
    nameByLang: { ja: 'カレイ', en: 'Karei (Righteye Flounder)', ko: '가자미', zh: '鲽鱼' },
    enabled: true,
    appearanceRate: 0,
    subtitle: 'これがカレイだ！',
    subtitleByLang: { ja: 'これがカレイだ！', en: 'This is Karei!', ko: '이것이 가자미다!', zh: '这就是鲽鱼！' },
    description: '「左ヒラメに右カレイ」でおなじみ。目が右側に集まっているのが特徴。おちょぼ口でゴカイが大好物！',
    descriptionByLang: {
      ja: '「左ヒラメに右カレイ」でおなじみ。目が右側に集まっているのが特徴。おちょぼ口でゴカイが大好物！',
      en: "Famous for 'Eyes on the right for Karei'. Small mouth and loves sea worms!",
      ko: "'좌광우도(왼쪽 광어, 오른쪽 가자미)'로 유명. 눈이 오른쪽에 모여 있는 것이 특징. 작은 입으로 지렁이를 좋아함!",
      zh: '俗称“左鲆右鲽”。双眼集中在右侧为其特征。小嘴巴最爱吃沙蚕！'
    },
    touchEffects: ['flee', 'glare'],
    tapEffect: 'flee'
  },
  {
    id: 'hirame',
    name: 'ヒラメ',
    nameByLang: { ja: 'ヒラメ', en: 'Hirame (Olive Flounder)', ko: '넙치 (광어)', zh: '牙鲆 (比目鱼)' },
    enabled: true,
    appearanceRate: 0,
    subtitle: 'これがヒラメだ！',
    subtitleByLang: { ja: 'これがヒラメだ！', en: 'This is Hirame!', ko: '이것이 광어다!', zh: '这就是牙鲆！' },
    description: '「左ヒラメに右カレイ」。精悍な顔つきと鋭い歯を持ち、小魚を急襲する海のハンター！',
    descriptionByLang: {
      ja: '「左ヒラメに右カレイ」。精悍な顔つきと鋭い歯を持ち、小魚を急襲する海のハンター！',
      en: "Famous for 'Eyes on the left for Hirame'. Fierce face, sharp teeth, hunter of small fish!",
      ko: "'왼쪽 광어, 오른쪽 가자미'. 용맹한 얼굴과 날카로운 이빨을 가진 바다의 사냥꾼!",
      zh: '俗称“左鲆右鲽”。面容霸气牙齿锋利，突袭小鱼的海洋猎手！'
    },
    touchEffects: ['flee', 'glare'],
    tapEffect: 'flee'
  },
  {
    id: 'boo_chan',
    name: 'ぶーちゃん',
    nameByLang: { ja: 'ぶーちゃん', en: 'Boo-chan', ko: '부짱 (돼지돌고래)', zh: '嘟嘟猪' },
    enabled: true,
    appearanceRate: 0,
    subtitle: '伝説の幸運豚イルカ！',
    subtitleByLang: { ja: '伝説の幸運豚イルカ！', en: 'Legendary Lucky Pig-Dolphin!', ko: '전설의 행운 돼지돌고래!', zh: '传说中的幸运猪豚！' },
    description: '愛嬌たっぷりのブタ鼻で海を泳ぐスペシャルキャラクター。タップすると大量ボーナス！',
    descriptionByLang: {
      ja: '愛嬌たっぷりのブタ鼻で海を泳ぐスペシャルキャラクター。タップすると大量ボーナス！',
      en: 'A charming special pig-nosed sea swimmer. Tap for a massive score bonus!',
      ko: '애교 넘치는 돼지코로 바다를 헤엄치는 스페셜 캐릭터. 탭하면 대량 보너스 획득!',
      zh: '长着可爱猪鼻子的特别游泳健将。点击即可获得巨额加分奖励！'
    },
    touchEffects: ['lucky'],
    tapEffect: 'lucky'
  },
  {
    id: 'octopus',
    name: 'タコ',
    nameByLang: { ja: 'タコ', en: 'Octopus', ko: '문어', zh: '章鱼' },
    enabled: true,
    appearanceRate: 0,
    subtitle: 'お邪魔な墨吐き名人！',
    subtitleByLang: { ja: 'お邪魔な墨吐き名人！', en: 'Pesky Ink Blaster!', ko: '성가신 먹물 장인!', zh: '捣蛋喷墨专家！' },
    description: 'ターゲット魚の上に覆いかぶさって視界を塞ぐ邪魔キャラ。触れると真っ黒な墨を吐いて視界を奪うぞ！',
    descriptionByLang: {
      ja: 'ターゲット魚の上に覆いかぶさって視界を塞ぐ邪魔キャラ。触れると真っ黒な墨を吐いて視界を奪うぞ！',
      en: 'Covers target fish to block your vision. Tap it and it blasts dark ink across your screen!',
      ko: '목표 물고기를 가려 시야를 방해하는 방해 캐릭터. 건드리면 새까만 먹물을 뿜어 시야를 가린다!',
      zh: '覆盖在目标鱼身上遮挡视线的捣蛋鬼。触碰它会喷出浓黑墨汁遮蔽视线！'
    },
    touchEffects: ['ink', 'glare'],
    tapEffect: 'ink'
  },
  {
    id: 'squid',
    name: 'イカ',
    nameByLang: { ja: 'イカ', en: 'Squid', ko: '오징어', zh: '乌贼' },
    enabled: true,
    appearanceRate: 0,
    subtitle: 'ジェット噴射の妨害イカ！',
    subtitleByLang: { ja: 'ジェット噴射の妨害イカ！', en: 'Jet-propelled Trouble Squid!', ko: '제트 분사 방해 오징어!', zh: '喷射干扰乌贼！' },
    description: '猛スピードで画面を横切る海のジェット機！タップすると濃密なスミを連射して逃走する！',
    descriptionByLang: {
      ja: '猛スピードで画面を横切る海のジェット機！タップすると濃密なスミを連射して逃走する！',
      en: 'The jet plane of the sea speeding across the screen! Tapping triggers a rapid ink escape!',
      ko: '엄청난 속도로 화면을 질주하는 바다의 제트기! 탭하면 짙은 먹물을 난사하고 도주한다!',
      zh: '以极高速度掠过屏幕的海洋喷气机！点击它会喷射浓厚墨汁疾速逃脱！'
    },
    touchEffects: ['ink'],
    tapEffect: 'ink'
  },
  {
    id: 'stingray',
    name: 'エイ',
    nameByLang: { ja: 'エイ', en: 'Stingray', ko: '가오리', zh: '鳐鱼' },
    enabled: true,
    appearanceRate: 0,
    subtitle: '巨大な深海の巨大影！',
    subtitleByLang: { ja: '巨大な深海の巨大影！', en: 'Giant Shadow of the Deep!', ko: '심해의 거대한 그림자!', zh: '深海巨型黑影！' },
    description: 'ゆったりと大きなヒレを広げて海底を巡航する。ターゲットを覆い隠してしまう厄介者。',
    descriptionByLang: {
      ja: 'ゆったりと大きなヒレを広げて海底を巡航する。ターゲットを覆い隠してしまう厄介者。',
      en: 'Cruises slowly across the seabed with huge fins, covering and hiding target fish.',
      ko: '커다란 지느러미를 활짝 펴고 바다 밑바닥을 순항한다. 목표 물고기를 가려버리는 복병.',
      zh: '展开巨大的鱼鳍在海底优雅巡航。经常遮盖住目标鱼的麻烦制造者。'
    },
    touchEffects: ['flee'],
    tapEffect: 'flee'
  },
  {
    id: 'aji_open',
    name: 'アジの開き',
    nameByLang: { ja: 'アジの開き', en: 'Dried Horse Mackerel', ko: '전갱이 건어물', zh: '竹荚鱼干' },
    enabled: true,
    appearanceRate: 0,
    subtitle: 'なぜ海に干物が！？',
    subtitleByLang: { ja: 'なぜ海に干物が！？', en: 'Why is dried fish in the ocean!?', ko: '왜 바다에 건어물이!?', zh: '海里怎么会有鱼干！？' },
    description: '塩味が効いた美味しそうなアジの開き。獲ってしまうと減点ペナルティを受けるので注意！',
    descriptionByLang: {
      ja: '塩味が効いた美味しそうなアジの開き。獲ってしまうと減点ペナルティを受けるので注意！',
      en: 'Deliciously salted dried horse mackerel. Watch out, catching it penalizes your score!',
      ko: '짭조름하고 맛있는 전갱이 건어물. 잡으면 점수 감점 페널티가 있으니 주의!',
      zh: '腌制入味香喷喷的开边竹荚鱼干。捕捞会扣分受罚，千万小心！'
    },
    touchEffects: ['flee', 'glare'],
    tapEffect: 'flee'
  },
  {
    id: 'shitabirame',
    name: 'シタビラメ',
    nameByLang: { ja: 'シタビラメ', en: 'Black Cow Tongue Sole', ko: '서대 (시타비라메)', zh: '龙利鱼 (舌鳎)' },
    enabled: true,
    appearanceRate: 0,
    subtitle: 'ムニエルの王様！',
    subtitleByLang: { ja: 'ムニエルの王様！', en: 'King of Meunière!', ko: '뫼니에르의 제왕!', zh: '嫩煎鱼排之王！' },
    description: '靴底のような細長い姿が特徴。ヒラメやカレイと見間違えやすいひっかけ魚！',
    descriptionByLang: {
      ja: '靴底のような細長い姿が特徴。ヒラメやカレイと見間違えやすいひっかけ魚！',
      en: 'Characterized by its slender shoe-sole shape. A tricky fish easily confused with flounder!',
      ko: '신발 밑창 같은 가늘고 긴 모양이 특징. 넙치나 가자미로 착각하기 쉬운 함정 물고기!',
      zh: '外形细长如鞋底为其特征。极易与比目鱼或鲽鱼混淆的陷阱鱼！'
    },
    touchEffects: ['flee', 'glare'],
    tapEffect: 'flee'
  },
  {
    id: 'kanji_hirame',
    name: '漢字「鮃」',
    nameByLang: { ja: '漢字「鮃」', en: "Kanji '鮃' (Hirame)", ko: "한자 '鮃' (넙치)", zh: '汉字“鮃” (比目鱼)' },
    enabled: true,
    appearanceRate: 0,
    subtitle: '魚偏に平らでヒラメ！',
    subtitleByLang: { ja: '魚偏に平らでヒラメ！', en: 'Fish radical + Flat = Hirame!', ko: '물고기 변에 평평할 평 = 넙치!', zh: '鱼字旁加平＝牙鲆！' },
    description: '漢字表記のヒラメ。ヒラメ派モードではしっかりターゲットとして捕獲できるぞ！',
    descriptionByLang: {
      ja: '漢字表記のヒラメ。ヒラメ派モードではしっかりターゲットとして捕獲できるぞ！',
      en: 'Kanji character for Hirame. Catch it as a valid target in Hirame mode!',
      ko: '넙치(광어)를 뜻하는 한자. 광어파 모드에서 당당한 타깃으로 포획할 수 있다!',
      zh: '比目鱼的汉字写法。在比目鱼派模式中可以作为得分目标稳稳捕捞！'
    },
    touchEffects: ['flee', 'glare'],
    tapEffect: 'flee'
  },
  {
    id: 'kanji_karei_1',
    name: '漢字「鰈」',
    nameByLang: { ja: '漢字「鰈」', en: "Kanji '鰈' (Karei)", ko: "한자 '鰈' (가자미)", zh: '汉字“鰈” (鲽鱼)' },
    enabled: true,
    appearanceRate: 0,
    subtitle: '魚偏に葉っぱでカレイ！',
    subtitleByLang: { ja: '魚偏に葉っぱでカレイ！', en: 'Fish radical + Leaf = Karei!', ko: '물고기 변에 잎 엽 = 가자미!', zh: '鱼字旁加叶＝鲽鱼！' },
    description: '木の葉のように薄いカレイを表す漢字。カレイ派モードで忘れずに仕分けよう！',
    descriptionByLang: {
      ja: '木の葉のように薄いカレイを表す漢字。カレイ派モードで忘れずに仕分けよう！',
      en: "Don't forget to sort leaf-thin Karei kanji in Karei mode!",
      ko: '나뭇잎처럼 얇은 가자미를 나타내는 한자. 가자미파 모드에서 잊지 말고 잡자!',
      zh: '代表如树叶般扁平鲽鱼的汉字。在鲽鱼派模式中千万别忘记捕捞！'
    },
    touchEffects: ['flee', 'glare'],
    tapEffect: 'flee'
  },
  {
    id: 'kanji_karei_2',
    name: '漢字「魪」',
    nameByLang: { ja: '漢字「魪」', en: "Kanji '魪' (Karei 2)", ko: "한자 '魪' (가자미 2)", zh: '汉字“魪” (罕见鲽字)' },
    enabled: true,
    appearanceRate: 0,
    subtitle: '珍しいもう一つのカレイ！',
    subtitleByLang: { ja: '珍しいもう一つのカレイ！', en: 'Rare alternate Karei kanji!', ko: '보기 드문 또 하나의 가자미 한자!', zh: '难得一见的另一个鲽字！' },
    description: '「魪」もカレイと読む難読漢字。見つけたら素早くタップして得点を稼ごう！',
    descriptionByLang: {
      ja: '「魪」もカレイと読む難読漢字。見つけたら素早くタップして得点を稼ごう！',
      en: 'A rare kanji also read as Karei. Spot it and tap quickly to rack up points!',
      ko: "'魪' 역시 가자미로 읽는 희귀 한자. 발견하면 재빨리 탭하여 점수를 획득하자!",
      zh: '读作鲽鱼的罕见难读汉字。发现它后迅速点击以赚取分数吧！'
    },
    touchEffects: ['flee', 'glare'],
    tapEffect: 'flee'
  }
];

export const DEFAULT_CHAOS_FEVER_CONFIG = {
  enabled: true,
  triggerTimeSec: 10,       // 残り10秒で発動
  maxScreenFishes: 25,      // 画面全体の最大匹数制限 (マトリクス表のフィーバー表示数: 25匹)
  messageText: '',          // 空なら言語別i18nを使用
  confettiEnabled: true,
  characters: {
    karei: { enabled: true, count: 12 },
    hirame: { enabled: true, count: 12 },
    boo_chan: { enabled: true, count: 2 },
    octopus: { enabled: true, count: 6 },
    squid: { enabled: true, count: 6 },
    stingray: { enabled: true, count: 3 },
    aji_open: { enabled: true, count: 6 },
    shitabirame: { enabled: true, count: 6 },
    kanji_karei_1: { enabled: true, count: 4 },
    kanji_karei_2: { enabled: true, count: 4 },
    kanji_hirame: { enabled: true, count: 4 }
  }
};

export function normalizeCharacterLore(lore) {
  const validEffects = ['flee', 'lucky', 'ink', 'glare'];
  const normalizeEffects = (item) => {
    if (Array.isArray(item.touchEffects) && item.touchEffects.length > 0) {
      const filtered = item.touchEffects.filter(e => validEffects.includes(e));
      if (filtered.length > 0) return filtered;
    }
    // 旧tapEffectからのマイグレーション
    if (item.tapEffect === 'ink' || item.id === 'octopus' || item.id === 'squid') return ['ink'];
    if (item.tapEffect === 'lucky' || item.id === 'boo_chan') return ['lucky'];
    return ['flee'];
  };

  const defMap = new Map(DEFAULT_CHARACTER_LORE.map(d => [d.id, d]));

  const mergeItem = (item) => {
    const def = defMap.get(item.id) || {};
    return {
      id: item.id || 'unknown',
      name: item.name || def.name || item.id,
      nameByLang: {
        ja: item.nameByLang?.ja || item.name || def.nameByLang?.ja || def.name || '',
        en: item.nameByLang?.en || def.nameByLang?.en || item.name || '',
        ko: item.nameByLang?.ko || def.nameByLang?.ko || item.name || '',
        zh: item.nameByLang?.zh || def.nameByLang?.zh || item.name || ''
      },
      enabled: item.enabled !== false,
      appearanceRate: item.appearanceRate !== undefined ? item.appearanceRate : (item.rate !== undefined ? item.rate : 0),
      subtitle: item.subtitle || def.subtitle || '',
      subtitleByLang: {
        ja: item.subtitleByLang?.ja || item.subtitle || def.subtitleByLang?.ja || def.subtitle || '',
        en: item.subtitleByLang?.en || def.subtitleByLang?.en || item.subtitle || '',
        ko: item.subtitleByLang?.ko || def.subtitleByLang?.ko || item.subtitle || '',
        zh: item.subtitleByLang?.zh || def.subtitleByLang?.zh || item.subtitle || ''
      },
      description: item.description || def.description || '',
      descriptionByLang: {
        ja: item.descriptionByLang?.ja || item.description || def.descriptionByLang?.ja || def.description || '',
        en: item.descriptionByLang?.en || def.descriptionByLang?.en || item.description || '',
        ko: item.descriptionByLang?.ko || def.descriptionByLang?.ko || item.description || '',
        zh: item.descriptionByLang?.zh || def.descriptionByLang?.zh || item.description || ''
      },
      touchEffects: normalizeEffects(item),
      tapEffect: item.tapEffect || (item.id === 'octopus' || item.id === 'squid' ? 'ink' : item.id === 'boo_chan' ? 'lucky' : 'flee')
    };
  };

  if (!lore) return JSON.parse(JSON.stringify(DEFAULT_CHARACTER_LORE));
  if (Array.isArray(lore) && lore.length > 0) {
    const list = lore.map(mergeItem);
    // デフォルトキャラが不足している場合は追加補完
    const existingIds = new Set(list.map(c => c.id));
    for (const def of DEFAULT_CHARACTER_LORE) {
      if (!existingIds.has(def.id)) {
        list.push(JSON.parse(JSON.stringify(def)));
        existingIds.add(def.id);
      }
    }
    return list;
  }
  if (typeof lore === 'object') {
    const list = Object.entries(lore).map(([id, val]) => mergeItem({ ...val, id }));
    const existingIds = new Set(list.map(c => c.id));
    for (const def of DEFAULT_CHARACTER_LORE) {
      if (!existingIds.has(def.id)) {
        list.push(JSON.parse(JSON.stringify(def)));
        existingIds.add(def.id);
      }
    }
    return list;
  }
  return JSON.parse(JSON.stringify(DEFAULT_CHARACTER_LORE));
}

export function applyTextCustomStyles(element, style, lang = null) {
  if (!element || !style) return;

  const currentL = lang || ((typeof getCurrentLang === 'function') ? getCurrentLang() : 'ja');
  let localizedText = null;

  const dataKey = element.getAttribute ? element.getAttribute('data-i18n') : null;
  const jaText = (style.textByLang && style.textByLang.ja) || style.text;

  if (style.textByLang && style.textByLang[currentL] !== undefined && style.textByLang[currentL] !== '') {
    // If language is not 'ja', check if currentL was mistakenly set identically to Japanese text
    if (currentL !== 'ja' && jaText && style.textByLang[currentL] === jaText) {
      if (dataKey && translations && translations[currentL]?.[dataKey]) {
        localizedText = translations[currentL][dataKey];
      } else {
        localizedText = style.textByLang[currentL];
      }
    } else {
      localizedText = style.textByLang[currentL];
    }
  } else if (currentL === 'ja' && style.text !== undefined && style.text !== null) {
    localizedText = style.text;
  } else {
    if (dataKey && translations && translations[currentL]?.[dataKey]) {
      localizedText = translations[currentL][dataKey];
    } else {
      const FALLBACKS = {
        en: {
          "HoK！\n~華麗にヒラメいた！~": "HoK!\n~Catch & Sort Fishes!~",
          "カレイとヒラメを瞬時に見分けろ！": "Distinguish Karei and Hirame in a flash!"
        },
        ko: {
          "HoK！\n~華麗にヒラメいた！~": "HoK!\n~화려하게 번뜩였다!~",
          "カレイとヒラメを瞬時に見分けろ！": "가자미와 넙치를 순식간에 구別하라!",
          "カレイとヒラメを瞬時に見分けろ！": "가자미와 넙치를 순식간에 구별하라!"
        },
        zh: {
          "HoK！\n~華麗にヒラメいた！~": "HoK！\n~华丽灵感大分流！~",
          "カレイとヒラメを瞬時に見分けろ！": "瞬间辨别鲽鱼与比目鱼！"
        }
      };
      if (FALLBACKS[currentL] && style.text && FALLBACKS[currentL][style.text]) {
        localizedText = FALLBACKS[currentL][style.text];
      } else if (style.text !== undefined && style.text !== null) {
        localizedText = style.text;
      }
    }
  }

  if (localizedText !== null) {
    element.innerText = localizedText;
  }
  element.style.whiteSpace = "pre-line";

  // Typography
  element.style.fontFamily = style.fontFamily || "'M PLUS Rounded 1c', sans-serif";
  element.style.fontWeight = style.fauxBold ? "900" : (style.fontWeight || "700");
  element.style.fontStyle = style.fauxItalic ? "italic" : "normal";
  element.style.fontSize = `${style.fontSize || 24}px`;
  element.style.lineHeight = style.lineHeight ? `${style.lineHeight}` : "1.3";
  element.style.letterSpacing = `${style.letterSpacing || 0}px`;
  element.style.textAlign = style.textAlign || "center";
  element.style.textTransform = style.allCaps ? "uppercase" : "none";
  element.style.fontVariant = style.smallCaps ? "small-caps" : "normal";

  // Text decoration
  const decors = [];
  if (style.underline) decors.push("underline");
  if (style.strikethrough) decors.push("line-through");
  element.style.textDecoration = decors.length > 0 ? decors.join(" ") : "none";

  // Transform
  const sx = ((style.scaleX || 100) / 100) * ((style.scale || 100) / 100);
  const sy = ((style.scaleY || 100) / 100) * ((style.scale || 100) / 100);
  const rot = style.rotation || 0;
  const px = style.posX || 0;
  const py = (style.posY || 0) + (style.baselineShift ? -style.baselineShift : 0);
  element.style.transform = `translate(${px}px, ${py}px) scale(${sx}, ${sy}) rotate(${rot}deg)`;
  element.style.transformOrigin = style.textAlign === "left" ? "left center" : (style.textAlign === "right" ? "right center" : "center center");
  element.style.opacity = `${(style.opacity !== undefined ? style.opacity : 100) / 100}`;

  // Fill
  if (style.fillEnabled !== false) {
    if (style.fillType === "gradient" && Array.isArray(style.fillGradStops) && style.fillGradStops.length > 0) {
      const stopsStr = style.fillGradStops.map(s => `${s.color} ${s.pos}%`).join(", ");
      const angle = style.fillGradAngle || 135;
      element.style.backgroundImage = `linear-gradient(${angle}deg, ${stopsStr})`;
      element.style.webkitBackgroundClip = "text";
      element.style.webkitTextFillColor = "transparent";
      element.style.color = "transparent";
    } else {
      element.style.backgroundImage = "none";
      element.style.webkitBackgroundClip = "unset";
      element.style.webkitTextFillColor = "unset";
      element.style.color = style.fillColor || "#ffffff";
    }
  } else {
    element.style.backgroundImage = "none";
    element.style.webkitBackgroundClip = "unset";
    element.style.webkitTextFillColor = "unset";
    element.style.color = "transparent";
  }

  // Stroke
  if (style.strokeEnabled && style.strokeWidth > 0) {
    element.style.webkitTextStroke = `${style.strokeWidth}px ${style.strokeColor || "#000000"}`;
    element.style.paintOrder = "stroke fill";
  } else {
    element.style.webkitTextStroke = "0px transparent";
  }

  // Background Box
  if (style.bgEnabled) {
    const alpha = (style.bgOpacity !== undefined ? style.bgOpacity : 100) / 100;
    const hex = style.bgColor || "#000000";
    const r = parseInt(hex.slice(1, 3), 16) || 0;
    const g = parseInt(hex.slice(3, 5), 16) || 0;
    const b = parseInt(hex.slice(5, 7), 16) || 0;
    element.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    element.style.padding = `${style.bgPaddingY || 4}px ${style.bgPaddingX || 8}px`;
    element.style.borderRadius = `${style.bgRadius || 8}px`;
    element.style.display = "inline-block";
  } else {
    element.style.backgroundColor = "transparent";
    element.style.padding = "0px";
    element.style.borderRadius = "0px";
    element.style.display = "block";
  }

  // Drop Shadow
  if (style.shadowEnabled) {
    const angleRad = ((style.shadowAngle || 135) * Math.PI) / 180;
    const dist = style.shadowDistance || 4;
    const sx = Math.round(Math.cos(angleRad) * dist);
    const sy = Math.round(Math.sin(angleRad) * dist);
    const blur = style.shadowBlur || 8;
    const alpha = (style.shadowOpacity !== undefined ? style.shadowOpacity : 50) / 100;
    const hex = style.shadowColor || "#000000";
    const r = parseInt(hex.slice(1, 3), 16) || 0;
    const g = parseInt(hex.slice(3, 5), 16) || 0;
    const b = parseInt(hex.slice(5, 7), 16) || 0;
    const shadowRgba = `rgba(${r}, ${g}, ${b}, ${alpha})`;

    element.style.filter = `drop-shadow(${sx}px ${sy}px ${blur}px ${shadowRgba})`;
  } else {
    element.style.filter = "none";
  }
}

export const GAME_STATES = {
  TITLE: 'TITLE',
  MODE_SELECT: 'MODE_SELECT',
  COUNTDOWN: 'COUNTDOWN',
  PLAYING: 'PLAYING',
  RESULT: 'RESULT'
};

export const MODES = {
  KAREI: 'karei',    // カレイ派
  HIRAME: 'hirame',  // ヒラメ派
  HIRAI: 'hirai'     // ヒライ派 (仕分け)
};

export class Game {
  constructor(canvas, renderer) {
    this.canvas = canvas;
    this.renderer = renderer;

    // ゲーム状態
    this.state = GAME_STATES.TITLE;
    this.mode = MODES.KAREI;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.correctCount = 0;
    this.mistakeCount = 0;
    this.timeLeft = 60; // 60秒
    this.timerInterval = null;
    this.countdownNumber = 3;

    // 餌システム
    this.baitStock = 1;
    this.targetCatchCount = 0;
    this.lastBaitScoreStep = 0;
    this.lastBaitTargetCountStep = 0;
    this.lastBaitBothStep = 0;
    this.lastBaitComboTriggered = 0;
    this.nextBaitScoreTarget = 0;
    this.nextBaitTargetCountTarget = 0;
    this.nextBaitComboTarget = 0;
    this.baits = [];

    // 生物リスト
    this.fishes = [];
    this.ambientFishes = [];
    this.targetFishCount = 40;

    // ヒライ派（仕分けモード）の選択中バケツ ('bucketA', 'bucketB', etc.)
    this.activeBucket = 'bucketA';

    // プレイヤープロファイル (1000万人規模Base62 ID)
    this.playerName = localStorage.getItem('hirame_player_name') || getDefaultAnonymousName();
    this.playerTag = this.getOrCreatePlayerTag();

    // セーフエリア（HUD下部・ボトムドック上部）
    this.safeTop = 75;
    this.safeBottom = this.canvas.height * 0.75;

    // バケツの位置キャッシュ
    this.bucketPositions = {
      bucketA: { x: 100, y: 500 },
      bucketB: { x: 300, y: 500 },
      karei: { x: 100, y: 500 },
      hirame: { x: 300, y: 500 }
    };

    // 開発者・管理ツール設定
    this.devConfig = this.loadDevConfig();
    try {
      this.adminChannel = new BroadcastChannel('hirame_admin_channel');
      this.adminChannel.onmessage = (event) => {
        if (event.data && event.data.type === 'UPDATE_DEV_CONFIG') {
          this.devConfig = this.loadDevConfig();
          if (this.renderer) {
            this.renderer.bgImageLoadedSrc = null;
            this.renderer.initBackgroundEffects?.();
          }
        }
      };
    } catch (e) {}
    window.addEventListener('storage', (e) => {
      if (e.key === 'hirame_dev_config') {
        this.devConfig = this.loadDevConfig();
        if (this.renderer) {
          this.renderer.bgImageLoadedSrc = null;
          this.renderer.initBackgroundEffects?.();
        }
      }
    });

    this.lastTapPos = null;
    this.isFeverTime = false;

    this.initAmbientFish();
    this.fetchRemoteDefaultConfig();
  }

  async fetchRemoteDefaultConfig() {
    try {
      const res = await fetch('./custom_default_config.json?v=' + Date.now(), { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json && json.ambientConfig) {
          localStorage.setItem('hirame_custom_default_config', JSON.stringify(json));
          const remoteTs = Number(json.updatedAt) || 0;
          const appliedTs = Number(localStorage.getItem('hirame_applied_remote_cfg_ts') || 0);
          const rawDev = localStorage.getItem('hirame_dev_config');
          if (!rawDev || (remoteTs > 0 && remoteTs > appliedTs)) {
            if (rawDev) {
              try {
                const parsedDev = JSON.parse(rawDev);
                parsedDev.ambientConfig = json.ambientConfig;
                parsedDev.updatedAt = Math.max(Number(parsedDev.updatedAt) || 0, remoteTs);
                localStorage.setItem('hirame_dev_config', JSON.stringify(parsedDev));
              } catch (e) {}
            }
            if (remoteTs > 0) {
              localStorage.setItem('hirame_applied_remote_cfg_ts', String(remoteTs));
            }
            this.devConfig = this.loadDevConfig();
            if (this.renderer) {
              if (typeof this.renderer.resetAmbientCache === 'function') {
                this.renderer.resetAmbientCache();
              } else {
                this.renderer.bgImageLoadedSrc = null;
                this.renderer.initBackgroundEffects?.();
              }
            }
          }
        }
      }
    } catch (e) {}
  }

  loadDevConfig() {
    try {
      let saved = localStorage.getItem('hirame_dev_config');
      if (!saved) {
        saved = localStorage.getItem('hirame_custom_default_config');
      }
      if (saved) {
        const parsed = JSON.parse(saved);
        const characters = {};
        for (const [k, def] of Object.entries(DEFAULT_CHARACTER_SETTINGS)) {
          const v = parsed.characters?.[k] || {};
          characters[k] = {
            ...def,
            ...v,
            spawnCondition: {
              ...(def.spawnCondition || {}),
              ...(v.spawnCondition || {})
            },
            ambientTrigger: {
              ...(def.ambientTrigger || {}),
              ...(v.ambientTrigger || {})
            }
          };
        }
        // キャラクタースタジオで追加されたカスタムキャラ設定も欠落させず保持
        if (parsed.characters && typeof parsed.characters === 'object') {
          for (const [k, v] of Object.entries(parsed.characters)) {
            if (!characters[k] && v && typeof v === 'object') {
              characters[k] = { ...v };
            }
          }
        }

        const baseTitle = JSON.parse(JSON.stringify(DEFAULT_TITLE_SCREEN));
        const mergedTitle = {
          ...baseTitle,
          ...(parsed.titleScreen || {}),
          mainTitle: {
            ...baseTitle.mainTitle,
            ...(parsed.titleScreen?.mainTitle || {}),
            textByLang: {
              ...baseTitle.mainTitle.textByLang,
              ...(parsed.titleScreen?.mainTitle?.textByLang || {})
            }
          },
          subTitle: {
            ...baseTitle.subTitle,
            ...(parsed.titleScreen?.subTitle || {}),
            textByLang: {
              ...baseTitle.subTitle.textByLang,
              ...(parsed.titleScreen?.subTitle?.textByLang || {})
            }
          },
          credits: {
            ...baseTitle.credits,
            ...(parsed.titleScreen?.credits || {})
          }
        };

        const baseModeSelect = JSON.parse(JSON.stringify(DEFAULT_MODE_SELECT_SCREEN));
        const mergedModeSelect = {
          ...baseModeSelect,
          ...(parsed.modeSelectScreen || {}),
          masterSpeechByLang: {
            ...baseModeSelect.masterSpeechByLang,
            ...(parsed.modeSelectScreen?.masterSpeechByLang || {})
          },
          modes: {
            karei: {
              nameByLang: { ...baseModeSelect.modes.karei.nameByLang, ...(parsed.modeSelectScreen?.modes?.karei?.nameByLang || {}) },
              descByLang: { ...baseModeSelect.modes.karei.descByLang, ...(parsed.modeSelectScreen?.modes?.karei?.descByLang || {}) }
            },
            hirame: {
              nameByLang: { ...baseModeSelect.modes.hirame.nameByLang, ...(parsed.modeSelectScreen?.modes?.hirame?.nameByLang || {}) },
              descByLang: { ...baseModeSelect.modes.hirame.descByLang, ...(parsed.modeSelectScreen?.modes?.hirame?.descByLang || {}) }
            },
            hirai: {
              nameByLang: { ...baseModeSelect.modes.hirai.nameByLang, ...(parsed.modeSelectScreen?.modes?.hirai?.nameByLang || {}) },
              descByLang: { ...baseModeSelect.modes.hirai.descByLang, ...(parsed.modeSelectScreen?.modes?.hirai?.descByLang || {}) }
            }
          }
        };

        const mergedBgmBannerConfig = {
          ...DEFAULT_BGM_BANNER_CONFIG,
          ...(parsed.bgmBannerConfig || {})
        };

        const defAmb = DEFAULT_AMBIENT_CONFIG;
        const pAmb = parsed.ambientConfig || {};
        
        // 旧デフォルト（海青 #0284c7）が端末に残っている場合は最新公式テーマに自動アップグレード
        const gradP = pAmb.gradient || {};
        const isLegacyBlue = gradP.topColor === '#0284c7' && gradP.bottomColor === '#0c2340';
        const effectiveGradient = isLegacyBlue ? defAmb.gradient : { ...defAmb.gradient, ...gradP };

        const mergedAmbientConfig = {
          ...defAmb,
          ...pAmb,
          backgroundImage: {
            ...defAmb.backgroundImage,
            ...(pAmb.backgroundImage || {})
          },
          gradient: effectiveGradient,
          lightRays: {
            ...defAmb.lightRays,
            ...(pAmb.lightRays || {})
          },
          ground: {
            ...defAmb.ground,
            ...(pAmb.ground || {})
          },
          bubbles: {
            ...defAmb.bubbles,
            ...(pAmb.bubbles || {})
          },
          smallFish: {
            ...defAmb.smallFish,
            ...(pAmb.smallFish || {})
          },
          flowEffect: {
            ...defAmb.flowEffect,
            ...(pAmb.flowEffect || {})
          },
          sparks: {
            ...defAmb.sparks,
            ...(pAmb.sparks || {})
          },
          presets: (() => {
            const baseList = Array.isArray(pAmb.presets)
              ? JSON.parse(JSON.stringify(pAmb.presets))
              : JSON.parse(JSON.stringify(defAmb.presets || DEFAULT_AMBIENT_PRESETS));
            // 新規追加された標準プリセット（正月プリセット等）が未登録なら自動補完
            for (const defPreset of DEFAULT_AMBIENT_PRESETS) {
              if (!baseList.some(p => p && p.id === defPreset.id)) {
                baseList.push(JSON.parse(JSON.stringify(defPreset)));
              }
            }
            return baseList;
          })()
        };

        return {
          timeLimitSec: 60,
          targetFishCount: 40,
          speedMultiplier: 1.0,
          eventScoreThreshold: 150,
          lifetimeSec: 6,
          minTargetThreshold: 2,
          refillTargetCount: 6,
          dispersionRate: 0.5,
          randomTurnRate: 0.02,
          collisionRepulsion: 0,
          ...parsed,
          timeLimitSec: parsed.timeLimitSec !== undefined ? Number(parsed.timeLimitSec) : 60,
          gameBalanceUnified: parsed.gameBalanceUnified !== undefined ? parsed.gameBalanceUnified : false,
          modeConfigs: parsed.modeConfigs || {
            karei: { timeLimitSec: 60, characters: JSON.parse(JSON.stringify(DEFAULT_CHARACTER_SETTINGS)) },
            hirame: { timeLimitSec: 60, characters: JSON.parse(JSON.stringify(DEFAULT_CHARACTER_SETTINGS)) },
            hirai: { timeLimitSec: 60, characters: JSON.parse(JSON.stringify(DEFAULT_CHARACTER_SETTINGS)) }
          },
          buckets: parsed.buckets || JSON.parse(JSON.stringify(DEFAULT_BUCKETS)),
          playerTitles: parsed.playerTitles || DEFAULT_PLAYER_TITLES,
          xShareTemplate: parsed.xShareTemplate || DEFAULT_X_SHARE_TEMPLATE,
          xShareTemplates: parsed.xShareTemplates || JSON.parse(JSON.stringify(DEFAULT_X_SHARE_TEMPLATES)),
          xShareUrl: parsed.xShareUrl || '',
          characterLore: normalizeCharacterLore(parsed.characterLore),
          ambientConfig: mergedAmbientConfig,
          bgmBannerConfig: mergedBgmBannerConfig,
          chaosFeverConfig: {
            ...JSON.parse(JSON.stringify(DEFAULT_CHAOS_FEVER_CONFIG)),
            ...(parsed.chaosFeverConfig || {})
          },
          startConfig: {
            ...JSON.parse(JSON.stringify(DEFAULT_START_CONFIG)),
            ...(parsed.startConfig || {})
          },
          baitConfig: {
            ...JSON.parse(JSON.stringify(DEFAULT_BAIT_CONFIG)),
            ...(parsed.baitConfig || {})
          },
          textConfig: {
            ...JSON.parse(JSON.stringify(DEFAULT_TEXT_CONFIG)),
            ...(parsed.textConfig || {})
          },
          silhouetteConfig: {
            ...JSON.parse(JSON.stringify(DEFAULT_SILHOUETTE_CONFIG)),
            ...(parsed.silhouetteConfig || {})
          },
          titleScreen: mergedTitle,
          modeSelectScreen: mergedModeSelect,
          characters
        };
      }
    } catch (e) {
      console.error(e);
    }
    return {
      timeLimitSec: 60,
      maxScreenFishes: 10,
      targetFishCount: 10,
      speedMultiplier: 1.5,
      eventScoreThreshold: 150,
      lifetimeSec: 6,
      minTargetThreshold: 3,
      refillTargetCount: 3,
      dispersionRate: 0.5,
      randomTurnRate: 0.02,
      collisionRepulsion: 0,
      gameBalanceUnified: false,
      modeConfigs: {
        karei: { timeLimitSec: 60, characters: JSON.parse(JSON.stringify(DEFAULT_CHARACTER_SETTINGS)) },
        hirame: { timeLimitSec: 60, characters: JSON.parse(JSON.stringify(DEFAULT_CHARACTER_SETTINGS)) },
        hirai: { timeLimitSec: 60, characters: JSON.parse(JSON.stringify(DEFAULT_CHARACTER_SETTINGS)) }
      },
      buckets: JSON.parse(JSON.stringify(DEFAULT_BUCKETS)),
      playerTitles: DEFAULT_PLAYER_TITLES,
      xShareTemplate: DEFAULT_X_SHARE_TEMPLATE,
      xShareTemplates: JSON.parse(JSON.stringify(DEFAULT_X_SHARE_TEMPLATES)),
      xShareUrl: '',
      characterLore: JSON.parse(JSON.stringify(DEFAULT_CHARACTER_LORE)),
      titleScreen: JSON.parse(JSON.stringify(DEFAULT_TITLE_SCREEN)),
      modeSelectScreen: JSON.parse(JSON.stringify(DEFAULT_MODE_SELECT_SCREEN)),
      bgmBannerConfig: JSON.parse(JSON.stringify(DEFAULT_BGM_BANNER_CONFIG)),
      ambientConfig: JSON.parse(JSON.stringify(DEFAULT_AMBIENT_CONFIG)),
      chaosFeverConfig: JSON.parse(JSON.stringify(DEFAULT_CHAOS_FEVER_CONFIG)),
      startConfig: JSON.parse(JSON.stringify(DEFAULT_START_CONFIG)),
      baitConfig: JSON.parse(JSON.stringify(DEFAULT_BAIT_CONFIG)),
      textConfig: JSON.parse(JSON.stringify(DEFAULT_TEXT_CONFIG)),
      characters: JSON.parse(JSON.stringify(DEFAULT_CHARACTER_SETTINGS))
    };
  }

  getActiveDevConfig() {
    if (!this.devConfig) return {};
    const mode = this.mode || 'karei';
    const baseChars = this.devConfig.characters || JSON.parse(JSON.stringify(DEFAULT_CHARACTER_SETTINGS));

    // 各モード(karei / hirame / hirai)ごとのキャラクター役割(role/pointValue/scoreThreshold)は常に modeConfigs[mode].characters を優先マージし、
    // 共通設定(timeLimitSec / maxScreenFishes 等)は gameBalanceUnified !== false のときルート設定を優先する
    const usePerMode = this.devConfig.gameBalanceUnified === false;
    const modeCfg = this.devConfig.modeConfigs?.[mode] || {};
    const modeChars = modeCfg.characters || baseChars;

    const merged = {};
    for (const [id, def] of Object.entries(baseChars)) {
      const mOv = modeChars[id] || {};
      merged[id] = {
        ...def,
        ...mOv,
        spawnCondition: {
          ...(def.spawnCondition || {}),
          ...(mOv.spawnCondition || {})
        },
        ambientTrigger: {
          ...(def.ambientTrigger || {}),
          ...(mOv.ambientTrigger || {})
        },
        silhouetteConfig: {
          ...(def.silhouetteConfig || DEFAULT_SILHOUETTE_CONFIG),
          ...(mOv.silhouetteConfig || {})
        }
      };
    }
    for (const [id, mChar] of Object.entries(modeChars)) {
      if (!merged[id] && mChar && typeof mChar === 'object') {
        merged[id] = { ...mChar };
      }
    }

    return {
      ...this.devConfig,
      ...(usePerMode ? modeCfg : {}),
      timeLimitSec: Number((usePerMode ? modeCfg.timeLimitSec : undefined) ?? this.devConfig.timeLimitSec ?? 60),
      maxScreenFishes: Number((usePerMode ? modeCfg.maxScreenFishes : undefined) ?? this.devConfig.maxScreenFishes ?? modeCfg.maxScreenFishes ?? 10),
      targetFishCount: (usePerMode ? modeCfg.targetFishCount : undefined) || this.devConfig.targetFishCount || 40,
      minTargetThreshold: (usePerMode ? modeCfg.minTargetThreshold : undefined) ?? this.devConfig.minTargetThreshold ?? 2,
      refillTargetCount: (usePerMode ? modeCfg.refillTargetCount : undefined) ?? this.devConfig.refillTargetCount ?? 6,
      speedMultiplier: (usePerMode ? modeCfg.speedMultiplier : undefined) || this.devConfig.speedMultiplier || 1.0,
      lifetimeSec: (usePerMode ? modeCfg.lifetimeSec : undefined) || this.devConfig.lifetimeSec || 6.0,
      characters: merged,
      buckets: this.devConfig.buckets || DEFAULT_BUCKETS,
      silhouetteConfig: (usePerMode ? modeCfg.silhouetteConfig : undefined) || this.devConfig.silhouetteConfig || JSON.parse(JSON.stringify(DEFAULT_SILHOUETTE_CONFIG))
    };
  }

  getBaitConfigForCurrentMode() {
    const rawBaitCfg = this.devConfig?.baitConfig || DEFAULT_BAIT_CONFIG;
    const mode = this.mode || 'karei';

    const base = {
      ...DEFAULT_BAIT_CONFIG,
      ...rawBaitCfg
    };

    if (base.targetScope === 'all') {
      return {
        ...base,
        pointThreshold: base.pointThreshold !== undefined ? Number(base.pointThreshold) : 1000,
        targetCountThreshold: base.targetCountThreshold !== undefined ? Number(base.targetCountThreshold) : 15,
        comboThreshold: base.comboThreshold !== undefined ? Number(base.comboThreshold) : 10
      };
    }

    const modeCustom = base.modeConfigs?.[mode] || {};
    return {
      ...base,
      pointThreshold: modeCustom.pointThreshold !== undefined ? Number(modeCustom.pointThreshold) : (base.pointThreshold ?? 1000),
      targetCountThreshold: modeCustom.targetCountThreshold !== undefined ? Number(modeCustom.targetCountThreshold) : (base.targetCountThreshold ?? 15),
      comboThreshold: modeCustom.comboThreshold !== undefined ? Number(modeCustom.comboThreshold) : (base.comboThreshold ?? 10)
    };
  }

  getRandomBaitPointInterval() {
    return Math.floor(Math.random() * 800) + 400; // 400 ~ 1200 pt
  }

  getRandomBaitTargetCountInterval() {
    return Math.floor(Math.random() * 10) + 8; // 8 ~ 18 匹
  }

  getRandomBaitComboInterval() {
    return Math.floor(Math.random() * 8) + 6; // 6 ~ 14 コンボ
  }

  getTextConfig() {
    return this.devConfig?.textConfig || DEFAULT_TEXT_CONFIG;
  }

  getLocalizedSpawnAlert(charId, charCfg) {
    const lang = getCurrentLang() || 'ja';
    const cfg = this.getTextConfig();
    const template = cfg?.spawnAlert?.[lang] || DEFAULT_TEXT_CONFIG.spawnAlert[lang] || '✨ {name}出現！';

    // キャラ名の多言語取得
    let charName = '';
    const lore = DEFAULT_CHARACTER_LORE.find(l => l.id === charId);
    if (lore?.nameByLang?.[lang]) {
      charName = lore.nameByLang[lang];
    } else if (charCfg?.name) {
      charName = charCfg.name;
    } else {
      charName = charId === 'boo_chan' ? 'ぶーちゃん' : charId;
    }

    return template.replace(/\{name\}/g, charName);
  }

  getLocalizedBaitRewardText(type, params = {}) {
    const lang = getCurrentLang() || 'ja';
    const cfg = this.getTextConfig();
    let template = '';

    if (type === 'point') {
      template = cfg?.baitRewardPoint?.[lang] || DEFAULT_TEXT_CONFIG.baitRewardPoint[lang] || '🪱 餌+{count} ({pt}pt達成!)';
      return template.replace(/\{count\}/g, params.count ?? 1).replace(/\{pt\}/g, params.pt ?? 1000);
    } else if (type === 'pointRandom') {
      template = cfg?.baitRewardPointRandom?.[lang] || DEFAULT_TEXT_CONFIG.baitRewardPointRandom[lang] || '🪱 餌+1 (ptボーナス!)';
      return template;
    } else if (type === 'targetCount') {
      template = cfg?.baitRewardTargetCount?.[lang] || DEFAULT_TEXT_CONFIG.baitRewardTargetCount[lang] || '🪱 餌+{count} ({targetCount}匹獲得!)';
      return template.replace(/\{count\}/g, params.count ?? 1).replace(/\{targetCount\}/g, params.targetCount ?? 15);
    } else if (type === 'targetCountRandom') {
      template = cfg?.baitRewardTargetCountRandom?.[lang] || DEFAULT_TEXT_CONFIG.baitRewardTargetCountRandom[lang] || '🪱 餌+1 (捕獲ボーナス!)';
      return template;
    } else if (type === 'combo') {
      template = cfg?.baitRewardCombo?.[lang] || DEFAULT_TEXT_CONFIG.baitRewardCombo[lang] || '★ {combo} COMBO!! (餌+1) ★';
      return template.replace(/\{combo\}/g, params.combo ?? 10);
    } else if (type === 'both') {
      template = cfg?.baitRewardBoth?.[lang] || DEFAULT_TEXT_CONFIG.baitRewardBoth?.[lang] || '🪱 餌+{count} ({pt}pt & {targetCount}匹達成!)';
      return template.replace(/\{count\}/g, params.count ?? 1).replace(/\{pt\}/g, params.pt ?? 1000).replace(/\{targetCount\}/g, params.targetCount ?? 15);
    }
    return '';
  }

  setDevConfig(newConfig) {
    this.devConfig = { ...this.devConfig, ...newConfig };
    localStorage.setItem('hirame_dev_config', JSON.stringify(this.devConfig));

    // ゲーム内を現在泳いでいる魚にも即時忠実に反映
    const activeCfg = this.getActiveDevConfig();
    if (this.fishes && Array.isArray(this.fishes)) {
      for (const fish of this.fishes) {
        const charCfg = activeCfg.characters?.[fish.type];
        if (charCfg) {
          if (charCfg.role) fish.role = charCfg.role;
          if (charCfg.sizeScale != null) {
            fish.sizeScale = charCfg.sizeScale;
            const vScale = fish.viewportScale || computeViewportScale({
              width: this.canvas.width,
              height: this.canvas.height,
              safeTop: this.safeTop,
              safeBottom: this.safeBottom
            });
            fish.width = (fish.baseWidth || 66) * fish.sizeScale * vScale;
            fish.height = (fish.baseHeight || 44) * fish.sizeScale * vScale;
          }
          if (charCfg.speedMultiplier != null) {
            const oldMult = fish.speedMultiplier || 1.0;
            fish.speedMultiplier = charCfg.speedMultiplier;
            if (oldMult > 0 && fish.vx) {
              fish.vx = (fish.vx / oldMult) * fish.speedMultiplier;
            }
          }
          if (charCfg.randomTurnRate != null) {
            fish.randomTurnRate = charCfg.randomTurnRate;
          }
          if (charCfg.beginnerAlert != null) {
            fish.beginnerAlert = charCfg.beginnerAlert;
          }
          if (charCfg.silhouetteConfig) {
            fish.silhouetteConfig = { ...DEFAULT_SILHOUETTE_CONFIG, ...charCfg.silhouetteConfig };
          }
        }
      }
    }

    if (this.renderer) {
      this.renderer.bgImageLoadedSrc = null;
      this.renderer.initBackgroundEffects?.();
    }
  }

  getOrCreatePlayerTag() {
    let tag = localStorage.getItem('hirame_player_tag');
    if (!tag) {
      const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
      tag = '';
      for (let i = 0; i < 6; i++) {
        tag += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      localStorage.setItem('hirame_player_tag', tag);
    }
    return tag;
  }

  setPlayerName(name) {
    if (name && name.trim()) {
      this.playerName = name.trim();
      localStorage.setItem('hirame_player_name', this.playerName);
    }
  }

  initAmbientFish() {
    this.ambientFishes = Array.from({ length: 15 }, () => 
      new AmbientFish(this.canvas.width, this.canvas.height)
    );
  }

  setMode(mode) {
    this.mode = mode;
    this.devConfig = this.loadDevConfig();
    if (this.fishes) {
      for (const fish of this.fishes) {
        fish.setGameMode(mode);
      }
    }
  }

  startCountdown() {
    this.state = GAME_STATES.COUNTDOWN;
    this.countdownNumber = 3;
    sound.init();
    sound.stopTrackAudition(false);

    // 既存未同期スコアがあればバックグラウンドで自動同期
    try {
      migrateLocalScoresToOnline().catch(() => {});
    } catch (e) {}

    // カウントダウン中にフェードインで最初から再生開始
    sound.startBGMWithFadeIn(null, 2.5);
    sound.playCount(3);

    const step = () => {
      this.countdownNumber--;
      if (this.countdownNumber > 0) {
        sound.playCount(this.countdownNumber);
        setTimeout(step, 900);
      } else {
        sound.playCount(0); // スタート！
        this.countdownNumber = 'GO!';
        setTimeout(() => {
          this.startGameplay();
        }, 600);
      }
    };

    setTimeout(step, 900);
  }

  startGameplay() {
    this.devConfig = this.loadDevConfig();
    this.state = GAME_STATES.PLAYING;
    this.countdownNumber = null;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.correctCount = 0;
    this.mistakeCount = 0;
    const activeCfg = this.getActiveDevConfig();
    const limit = Number(activeCfg?.timeLimitSec) || 60;
    this.timeLeft = limit;
    this.totalTimeLimit = limit;
    this.baitStock = 1;
    this.targetCatchCount = 0;
    this.lastBaitScoreStep = 0;
    this.lastBaitTargetCountStep = 0;
    this.lastBaitComboTriggered = 0;
    this.nextBaitScoreTarget = this.getRandomBaitPointInterval();
    this.nextBaitTargetCountTarget = this.getRandomBaitTargetCountInterval();
    this.nextBaitComboTarget = this.getRandomBaitComboInterval();
    this.baits = [];
    this.fishes = [];

    // 出現条件トラッキング初期化
    this.spawnCondCounters = {
      targetTaps: 0,
      disturberTaps: 0,
      bgTaps: 0,
      charTaps: {},
      lastInteractionTime: performance.now()
    };
    this.spawnCondCooldowns = {};
    this.spawnCondLastTriggerTap = {}; // キャラごとの達成時カウンタ（差分管理で相互干渉を防止）
    this.charRandomTargets = {};
    this.spawnConditionTriggerCounts = {};
    this.charRandomRepeatLimits = {};
    this.ambientSurge = { active: false, multiplier: 1.0, until: 0, targetPresets: [] };
    this.charAmbientTapCounts = {};

    if (activeCfg?.characters) {
      for (const [id, cCfg] of Object.entries(activeCfg.characters)) {
        this.charRandomTargets[id] = {
          targetTime: Math.floor(10 + Math.random() * 45), // 10〜55秒
          targetTaps: Math.floor(3 + Math.random() * 15)   // 3〜18回
        };
        this.charRandomRepeatLimits[id] = Math.floor(1 + Math.random() * 5); // 1〜5回ランダム
      }
    }

    // スコア閾値解禁管理 (スコア0ですでに解禁されているキャラを事前登録)
    this.unlockedScoreChars = new Set();
    if (activeCfg?.characters) {
      for (const [id, c] of Object.entries(activeCfg.characters)) {
        if ((c.scoreThreshold || 0) <= 0) {
          this.unlockedScoreChars.add(id);
        }
      }
    }

    // 初期出現（画面全体に上下左右広く均等分散配置し、ゆっくり優雅に泳ぎ始める）
    this.spawnGameStartFishes();

    // カウントダウン中に再生開始したBGMが万一止まっていた場合のみ再開
    if (!sound.isPlaying()) {
      sound.startBGM(null, false);
    }

    this.isFeverTime = false;

    // タイマースタート
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      if (this.state !== GAME_STATES.PLAYING) return;
      this.timeLeft--;
      const feverTime = this.devConfig?.chaosFeverConfig?.triggerTimeSec !== undefined
        ? this.devConfig.chaosFeverConfig.triggerTimeSec
        : 10;
      if (this.timeLeft === feverTime) {
        this.triggerChaosFever();
      } else if (this.timeLeft < 10 && this.timeLeft > 0) {
        sound.playCount(1);
      }
      if (this.timeLeft <= 0) {
        this.endGame();
      }
    }, 1000);
  }

  triggerChaosFever() {
    const feverCfg = this.devConfig?.chaosFeverConfig || DEFAULT_CHAOS_FEVER_CONFIG;
    if (feverCfg.enabled === false) return;

    this.isFeverTime = true;
    sound.playCombo();
    const bannerText = feverCfg.messageText || t('chaosFever');
    this.renderer.addFloatingText(bannerText, this.canvas.width * 0.5, this.canvas.height * 0.35, "#facc15", 34);
    if (feverCfg.confettiEnabled !== false) {
      confetti({
        particleCount: 28,
        spread: 85,
        origin: { x: 0.5, y: 0.4 },
        disableForReducedMotion: true
      });
    }

    const bounds = {
      width: this.canvas.width,
      height: this.canvas.height,
      safeTop: this.safeTop,
      safeBottom: this.safeBottom
    };
    const activeDev = this.getActiveDevConfig();
    const maxCap = feverCfg.maxScreenFishes != null
      ? Math.max(0, Math.min(100, Number(feverCfg.maxScreenFishes)))
      : 70;
    if (maxCap === 0) return;

    // キャラクターごとの指定匹数を画面内に直接出現 (フィーバータイム即時ポップ)
    const charConfigs = feverCfg.characters || {};
    for (const [charId, charInfo] of Object.entries(charConfigs)) {
      if (charInfo && charInfo.enabled !== false && (charInfo.count || 0) > 0) {
        for (let i = 0; i < charInfo.count; i++) {
          if (this.fishes.length >= maxCap) break;
          this.fishes.push(new Fish(charId, bounds, activeDev, this.mode, { isInstantSpawn: true }));
        }
      }
    }

    // もし指定キャラ以外または匹数が不足している場合、maxCapまで通常補充 (画面内即時出現)
    if (this.fishes.length < maxCap) {
      const remaining = maxCap - this.fishes.length;
      this.spawnFishes(remaining, false, { isInstantSpawn: true });
    }
  }

  setSafeBounds(safeTop, safeBottom) {
    this.safeTop = safeTop;
    this.safeBottom = safeBottom;
    const bounds = {
      width: this.canvas?.width || 390,
      height: this.canvas?.height || 780,
      safeTop,
      safeBottom
    };
    if (this.renderer) {
      this.renderer.viewportScale = computeViewportScale(bounds);
    }
    if (Array.isArray(this.fishes)) {
      for (let i = 0; i < this.fishes.length; i++) {
        this.fishes[i].applyViewportScale?.(bounds);
      }
    }
  }

  // キャラクター別の画面内生息数を集計
  getFishCountsByType() {
    const counts = {};
    for (const f of this.fishes) {
      if (f.isDead || f.isCaptured || f.state === 'fleeing_temp') continue;
      counts[f.type] = (counts[f.type] || 0) + 1;
    }
    return counts;
  }

  // ゲーム開始時の初期出現（管理コンソールの各キャラ目標数・重みを反映し、画面全体に均等分散配置）
  spawnGameStartFishes() {
    this.fishes = [];
    const bounds = {
      width: this.canvas.width,
      height: this.canvas.height,
      safeTop: this.safeTop,
      safeBottom: this.safeBottom
    };
    const activeCfg = this.getActiveDevConfig();
    const maxScreen = activeCfg?.maxScreenFishes != null ? Math.max(0, Math.min(100, Number(activeCfg.maxScreenFishes))) : 20;
    if (maxScreen === 0) {
      this.fishes = [];
      return;
    }

    const isKareiMode = (this.mode === MODES.KAREI);
    const isHirameMode = (this.mode === MODES.HIRAME);

    // 出現条件OFFかつスコア閾値0以下の全キャラ候補を収集
    const eligibleChars = [];
    if (activeCfg?.characters) {
      for (const [id, cfg] of Object.entries(activeCfg.characters)) {
        if (cfg.spawnCondition?.enabled) continue;
        const threshold = cfg.scoreThreshold != null ? cfg.scoreThreshold : 0;
        if (threshold > 0) continue;
        const weight = cfg.weight != null ? cfg.weight : 20;
        if (weight <= 0) continue;
        const count = Math.max(1, Number(cfg.count ?? 2));
        eligibleChars.push({ id, cfg, count, weight });
      }
    }

    // デフォルト補完（もし設定が空の場合）
    if (eligibleChars.length === 0) {
      if (isKareiMode) eligibleChars.push({ id: FISH_TYPES.KAREI, count: 4, weight: 20 });
      else if (isHirameMode) eligibleChars.push({ id: FISH_TYPES.HIRAME, count: 4, weight: 20 });
      else {
        eligibleChars.push({ id: FISH_TYPES.KAREI, count: 4, weight: 20 });
        eligibleChars.push({ id: FISH_TYPES.HIRAME, count: 4, weight: 20 });
      }
    }

    // 各キャラの目標表示数（count）に応じて初期配置プールを構築
    let fishesToSpawn = [];
    for (const char of eligibleChars) {
      // 画面表示上限 maxScreen に対して過剰にならないよう適正割合で初期配分
      const num = Math.min(char.count, Math.max(1, Math.round(char.count)));
      for (let i = 0; i < num; i++) {
        fishesToSpawn.push(char.id);
      }
    }

    // ランダム順にシャッフル
    fishesToSpawn.sort(() => Math.random() - 0.5);

    // 画面表示上限 maxScreen でクリップ
    if (fishesToSpawn.length > maxScreen) {
      fishesToSpawn = fishesToSpawn.slice(0, maxScreen);
    }

    // もしターゲット魚が1匹も含まれていない場合は、先頭をモード対応のターゲット魚に差し替え（詰み防止）
    const targetType = isHirameMode ? FISH_TYPES.HIRAME : FISH_TYPES.KAREI;
    const hasTarget = fishesToSpawn.some(type => isTargetForMode(type, this.mode, activeCfg));
    if (!hasTarget && fishesToSpawn.length > 0) {
      fishesToSpawn[0] = targetType;
    }

    const total = fishesToSpawn.length;
    if (total === 0) return;

    // Y軸を上下全体（0.12〜0.88）に均等スライス＋ランダムジッターで配置（画面内に確実に散らばって出現）
    for (let i = 0; i < total; i++) {
      const type = fishesToSpawn[i];
      const baseRatio = (i + 0.5) / total;
      const jitter = (Math.random() - 0.5) * (0.6 / total);
      const initialYRatio = Math.max(0.12, Math.min(0.88, baseRatio + jitter));
      this.fishes.push(new Fish(type, bounds, activeCfg, this.mode, {
        isInitial: true,
        initialYRatio
      }));
    }
  }

  getTargetFishCount() {
    const activeCfg = this.getActiveDevConfig();
    return this.fishes.filter(f => {
      if (f.isDead || f.isCaptured || f.state === 'fleeing_temp') return false;
      if (f.role === 'disturber') return false;
      return isTargetForMode(f.type, this.mode, activeCfg);
    }).length;
  }

  // 生存＆未捕獲（吸い込み演出中を除く、プレイヤーが遊泳中と認識できる実魚数）
  getActiveFishCount() {
    return this.fishes.filter(f => !f.isDead && !f.isCaptured && f.state !== 'fleeing_temp').length;
  }

  spawnTargetFishes(count, options = {}) {
    const bounds = {
      width: this.canvas.width,
      height: this.canvas.height,
      safeTop: this.safeTop,
      safeBottom: this.safeBottom
    };
    const activeCfg = this.getActiveDevConfig();
    const baseTarget = activeCfg?.maxScreenFishes != null ? Math.max(0, Math.min(100, Number(activeCfg.maxScreenFishes))) : (activeCfg?.targetFishCount || this.targetFishCount || 20);
    const feverLimit = activeCfg?.chaosFeverConfig?.maxScreenFishes != null
      ? Math.max(0, Math.min(100, Number(activeCfg.chaosFeverConfig.maxScreenFishes)))
      : Math.max(baseTarget * 2, 70);
    const maxCount = this.isFeverTime ? feverLimit : baseTarget;
    if (maxCount === 0 || count <= 0) return;

    const pickWeighted = (candidates, fallback) => {
      if (!candidates || candidates.length === 0) return fallback;
      const totalWeight = candidates.reduce((sum, c) => sum + (c.weight > 0 ? c.weight : 20), 0);
      if (totalWeight <= 0) return candidates[0].type || fallback;
      let rand = Math.random() * totalWeight;
      for (const c of candidates) {
        const w = c.weight > 0 ? c.weight : 20;
        if (rand < w) return c.type;
        rand -= w;
      }
      return candidates[0].type || fallback;
    };

    // ターゲット候補の収集（スコア閾値到達済み、出現条件OFF、ウェイト>0）
    const targetPool = [];
    const isKareiMode = (this.mode === MODES.KAREI);
    const isHirameMode = (this.mode === MODES.HIRAME);

    if (activeCfg?.characters) {
      for (const [id, cfg] of Object.entries(activeCfg.characters)) {
        if (cfg.spawnCondition?.enabled) continue;
        const threshold = cfg.scoreThreshold != null ? Number(cfg.scoreThreshold) : 0;
        // スコア閾値はフィーバー中も厳密に遵守 (未達のキャラは出ない)
        if (this.score < threshold) continue;
        const weight = cfg.weight != null ? cfg.weight : 20;
        if (weight <= 0) continue;

        const isKareiFish = (id === FISH_TYPES.KAREI || id === FISH_TYPES.KANJI_KAREI_1 || id === FISH_TYPES.KANJI_KAREI_2 || cfg.role === 'bucketA');
        const isHirameFish = (id === FISH_TYPES.HIRAME || id === FISH_TYPES.KANJI_HIRAME || cfg.role === 'bucketB');

        if (isKareiMode && isKareiFish) {
          targetPool.push({ type: id, weight });
        } else if (isHirameMode && isHirameFish) {
          targetPool.push({ type: id, weight });
        } else if (!isKareiMode && !isHirameMode && (isKareiFish || isHirameFish || cfg.role === 'target')) {
          targetPool.push({ type: id, weight });
        }
      }
    }

    const fallbackType = isHirameMode ? FISH_TYPES.HIRAME : FISH_TYPES.KAREI;
    if (targetPool.length === 0) {
      targetPool.push({ type: fallbackType, weight: 20 });
    }

    for (let i = 0; i < count; i++) {
      if (this.getActiveFishCount() >= maxCount) break;
      const type = pickWeighted(targetPool, fallbackType);
      if (!type || activeCfg?.characters?.[type]?.spawnCondition?.enabled) continue;
      this.fishes.push(new Fish(type, bounds, activeCfg, this.mode, options));
    }
  }

  spawnFishes(count, isInitial = false, options = {}) {
    const bounds = {
      width: this.canvas.width,
      height: this.canvas.height,
      safeTop: this.safeTop,
      safeBottom: this.safeBottom
    };
    const activeCfg = this.getActiveDevConfig();
    const baseTarget = activeCfg?.maxScreenFishes != null ? Math.max(0, Math.min(100, Number(activeCfg.maxScreenFishes))) : (activeCfg?.targetFishCount || this.targetFishCount || 20);
    const feverLimit = activeCfg?.chaosFeverConfig?.maxScreenFishes != null
      ? Math.max(0, Math.min(100, Number(activeCfg.chaosFeverConfig.maxScreenFishes)))
      : Math.max(baseTarget * 2, 70);
    const maxCount = this.isFeverTime ? feverLimit : baseTarget;
    if (maxCount === 0 || count <= 0) return;

    // 現在の画面内キャラ別生息数を集計
    const currentCounts = this.getFishCountsByType();

    // 出現可能なキャラクター候補を分析（出現条件OFF ＆ スコア閾値到達済み）
    const candidates = [];
    if (activeCfg?.characters) {
      for (const [id, cfg] of Object.entries(activeCfg.characters)) {
        if (cfg.spawnCondition?.enabled) continue;
        const threshold = cfg.scoreThreshold != null ? Number(cfg.scoreThreshold) : 0;
        // スコア閾値はフィーバー中も厳密に遵守 (未達のキャラは出ない)
        if (this.score < threshold) continue;
        const weight = cfg.weight != null ? cfg.weight : 20;
        if (weight <= 0) continue;

        const desired = Math.max(1, Number(cfg.count ?? 2));
        const current = currentCounts[id] || 0;
        const deficit = Math.max(0, desired - current);

        candidates.push({
          id,
          cfg,
          desired,
          current,
          deficit,
          weight
        });
      }
    }

    if (candidates.length === 0) {
      const fallback = (this.mode === MODES.HIRAME) ? FISH_TYPES.HIRAME : FISH_TYPES.KAREI;
      candidates.push({ id: fallback, desired: 4, current: 0, deficit: 4, weight: 20 });
    }

    const fishOptions = { isInitial, ...options };

    for (let i = 0; i < count; i++) {
      if (this.getActiveFishCount() >= maxCount) break;

      // 1. 目標数に対して不足（deficit > 0）しているキャラを優先抽出
      const deficitCandidates = candidates.filter(c => c.deficit > 0);
      let selectedCharId = null;

      if (deficitCandidates.length > 0) {
        // 不足数 × 出現重みによる加重抽選（管理コンソールの設定がリアルタイムに水槽へ反映される）
        const totalWeight = deficitCandidates.reduce((sum, c) => sum + (c.deficit * c.weight), 0);
        let rand = Math.random() * totalWeight;
        for (const c of deficitCandidates) {
          const w = c.deficit * c.weight;
          if (rand < w) {
            selectedCharId = c.id;
            c.deficit = Math.max(0, c.deficit - 1);
            break;
          }
          rand -= w;
        }
        if (!selectedCharId) selectedCharId = deficitCandidates[0].id;
      } else {
        // 全キャラが目標数を満たしている場合は、出現重み（weight）のみで加重抽選
        const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
        let rand = Math.random() * totalWeight;
        for (const c of candidates) {
          if (rand < c.weight) {
            selectedCharId = c.id;
            break;
          }
          rand -= c.weight;
        }
        if (!selectedCharId) selectedCharId = candidates[0].id;
      }

      if (selectedCharId) {
        this.fishes.push(new Fish(selectedCharId, bounds, activeCfg, this.mode, fishOptions));
        currentCounts[selectedCharId] = (currentCounts[selectedCharId] || 0) + 1;
      }
    }
  }

  // スコア閾値到達時の即時アンロック出現（新キャラ解禁を即座に水槽へ演出表示）
  checkScoreThresholdUnlock() {
    if (this.state !== GAME_STATES.PLAYING) return;
    const activeCfg = this.getActiveDevConfig();
    if (!activeCfg?.characters) return;
    if (!this.unlockedScoreChars) this.unlockedScoreChars = new Set();

    const bounds = {
      width: this.canvas.width,
      height: this.canvas.height,
      safeTop: this.safeTop,
      safeBottom: this.safeBottom
    };

    for (const [id, cfg] of Object.entries(activeCfg.characters)) {
      const threshold = cfg.scoreThreshold != null ? Number(cfg.scoreThreshold) : 0;
      if (threshold > 0 && this.score >= threshold && !this.unlockedScoreChars.has(id)) {
        this.unlockedScoreChars.add(id);
        // スコア条件を満たしたキャラを即座に水槽内にダイレクトスポーン (ウェルカム出現)
        if (!cfg.spawnCondition?.enabled) {
          this.fishes.push(new Fish(id, bounds, activeCfg, this.mode, { isInstantSpawn: true }));
          const charName = cfg.name || id;
          this.renderer.addFloatingText(`✨ ${charName} 解禁!`, this.canvas.width * 0.5, this.canvas.height * 0.38, '#facc15', 30);
          sound.playSuccess(1);
        }
      }
    }
  }

  checkSpawnConditions(triggerSource = 'any') {
    if (this.state !== GAME_STATES.PLAYING) return;
    const activeCfg = this.getActiveDevConfig();
    if (!activeCfg?.characters) return;

    const now = performance.now();
    const idleSec = (now - (this.spawnCondCounters?.lastInteractionTime || now)) / 1000;
    const bounds = {
      width: this.canvas.width,
      height: this.canvas.height,
      safeTop: this.safeTop,
      safeBottom: this.safeBottom
    };

    for (const [charId, charCfg] of Object.entries(activeCfg.characters)) {
      const sc = charCfg.spawnCondition;
      if (!sc || !sc.enabled) continue;

      // 0. 繰り返し条件判定 (1ゲーム内最大発動回数: 0=無限, 1〜99=回数, 100=ランダム)
      const repeatLimit = (sc.repeatCount === 100)
        ? (this.charRandomRepeatLimits?.[charId] || 2)
        : (sc.repeatCount ?? 0);
      const currentTriggers = this.spawnConditionTriggerCounts?.[charId] || 0;
      if (repeatLimit > 0 && currentTriggers >= repeatLimit) {
        continue;
      }

      // 重複スポーン防止（同一キャラは直前出現から4秒間クールダウン）
      if (this.spawnCondCooldowns[charId] && (now - this.spawnCondCooldowns[charId] < 4000)) {
        continue;
      }

      // 1. スコア閾値条件判定 (獲得Pt)
      const scoreEnabled = !!sc.condScoreEnabled;
      const reqScore = charCfg.scoreThreshold ?? 0;
      const scorePassed = (this.score >= reqScore);

      // 2. 時間条件判定 (時間)
      const timeEnabled = sc.condTimeEnabled !== undefined ? !!sc.condTimeEnabled : (sc.timeSec && sc.timeSec > 0);
      let timePassed = false;
      if (sc.timeSec === 61) {
        // ランダム時間
        const targetTime = this.charRandomTargets[charId]?.targetTime || 30;
        if (this.timeLeft <= targetTime) timePassed = true;
      } else if (sc.timeSec > 0) {
        // 残り時間指定以下
        if (this.timeLeft <= sc.timeSec) timePassed = true;
      } else {
        timePassed = true; // 時間指定なし
      }

      // 3. 行動・タップ回数判定 (T捕獲数)
      const tapEnabled = sc.condTargetTapsEnabled !== undefined ? !!sc.condTargetTapsEnabled : (sc.tapCountEnabled !== false);
      let actionPassed = false;
      if (!tapEnabled) {
        actionPassed = true; // タップ回数条件OFF時は達成とみなす
      } else {
        const reqTaps = (sc.tapCount === 101)
          ? (this.charRandomTargets[charId]?.targetTaps || 10)
          : (sc.tapCount ?? 10);

        if (sc.isCombo) {
          // コンボON: 連続タップ成功回数(this.combo)が指定回数以上の場合のみ出現
          if (reqTaps > 0 && (this.combo || 0) >= reqTaps) {
            actionPassed = true;
          }
        } else {
          // コンボOFF (デフォルト): 延べタップ回数（キャラ個別差分で管理し他キャラのタップリセット影響を防止）
          let curTaps = 0;
          if (sc.triggerAction === 'idle') {
            if (idleSec >= 3.0) actionPassed = true;
          } else if (sc.triggerAction === 'tap_target') {
            curTaps = (this.spawnCondCounters?.targetTaps || 0);
          } else if (sc.triggerAction === 'tap_disturber') {
            curTaps = (this.spawnCondCounters?.disturberTaps || 0);
          } else if (sc.triggerAction === 'tap_background') {
            curTaps = (this.spawnCondCounters?.bgTaps || 0);
          } else if (sc.triggerAction === 'tap_specific') {
            const targetChars = sc.targetCharacters || [];
            if (targetChars.length > 0) {
              for (const tc of targetChars) {
                curTaps += (this.spawnCondCounters?.charTaps?.[tc] || 0);
              }
            } else {
              curTaps = (this.spawnCondCounters?.charTaps?.[charId] || 0);
            }
          }

          if (sc.triggerAction !== 'idle') {
            const lastTaps = this.spawnCondLastTriggerTap?.[charId] || 0;
            if ((curTaps - lastTaps) >= reqTaps) {
              actionPassed = true;
            }
          }
        }
      }

      // ３条件設定のチェック判定（有効化されたチェックボックス群の達成状態を評価）
      // ※時間条件は timeSec > 0 (秒数または61=ランダム指定あり) の場合のみ有効条件として評価（0秒=指定なしでOR判定が常時成立する不具合を防止）
      const activeConditions = [];
      if (scoreEnabled) activeConditions.push(scorePassed);
      if (timeEnabled && (sc.timeSec || 0) > 0) activeConditions.push(timePassed);
      if (tapEnabled) activeConditions.push(actionPassed);

      // 「かたほうでも達成 (matchAny)」の判定:
      // matchAny有効時: チェックした条件のうち【いずれか1つでも】達成していれば出現 (OR条件)
      // matchAny無効時: チェックした条件の【全て】を達成していれば出現 (AND条件)
      let isConditionMet = false;
      if (activeConditions.length === 0) {
        // 3条件チェックがすべてOFFの場合は、スコア閾値(>0)があればスコア達成時のみ、なければ無条件無限湧きを防止
        isConditionMet = reqScore > 0 ? scorePassed : false;
      } else if (sc.matchAny) {
        isConditionMet = activeConditions.some(Boolean);
      } else {
        isConditionMet = activeConditions.every(Boolean);
      }

      if (!isConditionMet) continue;

      // 条件達成！クールダウン更新＆キャラ個別の差分カウンタを更新
      this.spawnCondCooldowns[charId] = now;
      if (!this.spawnCondLastTriggerTap) this.spawnCondLastTriggerTap = {};

      if (sc.triggerAction === 'tap_target') {
        this.spawnCondLastTriggerTap[charId] = this.spawnCondCounters?.targetTaps || 0;
      } else if (sc.triggerAction === 'tap_disturber') {
        this.spawnCondLastTriggerTap[charId] = this.spawnCondCounters?.disturberTaps || 0;
      } else if (sc.triggerAction === 'tap_background') {
        this.spawnCondLastTriggerTap[charId] = this.spawnCondCounters?.bgTaps || 0;
      } else if (sc.triggerAction === 'tap_specific') {
        const targetChars = sc.targetCharacters || [];
        let total = 0;
        if (targetChars.length > 0) {
          for (const tc of targetChars) total += (this.spawnCondCounters?.charTaps?.[tc] || 0);
        } else {
          total = (this.spawnCondCounters?.charTaps?.[charId] || 0);
        }
        this.spawnCondLastTriggerTap[charId] = total;
      } else if (sc.triggerAction === 'idle') {
        this.spawnCondCounters.lastInteractionTime = now;
      }

      // 3. 出現確率判定
      const prob = sc.probability != null ? sc.probability : 100;
      const roll = Math.random() * 100;
      if (roll <= prob) {
        // 発動回数インクリメント
        if (!this.spawnConditionTriggerCounts) this.spawnConditionTriggerCounts = {};
        this.spawnConditionTriggerCounts[charId] = (this.spawnConditionTriggerCounts[charId] || 0) + 1;

        // 出現！指定 origin から出現
        const origin = sc.origin || 'silhouette';
        const spawnedFish = new Fish(charId, bounds, activeCfg, this.mode, { origin });
        this.fishes.push(spawnedFish);

        // 出現演出メッセージ＆効果音 (ON/OFF設定判定 & ユーザー色設定)
        const charName = charCfg.name || (charId === 'boo_chan' ? 'ぶーちゃん' : charId);
        console.log(`[SpawnCondition] ✨ ${charName} (${charId}) 出現条件達成！スポーンしました。 origin=${origin}`);
        const showAlert = (sc.showAlert !== undefined) ? !!sc.showAlert : (charCfg.showSpawnAlert !== undefined ? !!charCfg.showSpawnAlert : true);
        if (showAlert) {
          const alertColor = (typeof localStorage !== 'undefined' && localStorage.getItem('hirame_spawn_alert_color')) || '#f472b6';
          const alertText = this.getLocalizedSpawnAlert(charId, charCfg);
          this.renderer.addFloatingText(alertText, spawnedFish.x, Math.max(90, spawnedFish.y), alertColor, 26);
          try { sound.playCatch(); } catch (e) {}
        }
      }
    }
  }

  update() {
    const bounds = {
      width: this.canvas.width,
      height: this.canvas.height,
      safeTop: this.safeTop,
      safeBottom: this.safeBottom
    };

    // 環境生物更新
    for (const af of this.ambientFishes) {
      af.update(bounds);
    }

    // 餌更新
    for (let i = this.baits.length - 1; i >= 0; i--) {
      const bait = this.baits[i];
      bait.update(bounds);
      if (bait.isFinished) {
        this.baits.splice(i, 1);
      }
    }

    // メイン魚更新（最新タップ位置を渡してタコ・イカが邪魔に急行）
    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const fish = this.fishes[i];
      fish.update(bounds, this.fishes, this.baits, this.ambientFishes, this.lastTapPos);

      // イカスミ逃走によるスミ煙の発生
      if (fish.pendingInks && fish.pendingInks.length > 0) {
        while (fish.pendingInks.length > 0) {
          const ink = fish.pendingInks.pop();
          this.renderer.addInkCloud(ink.x, ink.y, ink.count || 6);
        }
      }
      
      // 吸い込み完了または画面外退場完了チェック
      if (fish.isDead || (fish.isCaptured && fish.captureProgress >= 1)) {
        this.fishes.splice(i, 1);
      }
    }

    // ターゲット枯渇防止：残りターゲット魚が minTargetThreshold (デフォルト2匹) 以下になったら補充
    const activeCfg = this.getActiveDevConfig();
    const baseTarget = activeCfg?.maxScreenFishes != null ? Math.max(0, Math.min(100, Number(activeCfg.maxScreenFishes))) : (activeCfg?.targetFishCount || this.targetFishCount || 20);
    const feverLimit = activeCfg?.chaosFeverConfig?.maxScreenFishes != null
      ? Math.max(0, Math.min(100, Number(activeCfg.chaosFeverConfig.maxScreenFishes)))
      : Math.max(baseTarget * 2, 70);
    const maxCount = this.isFeverTime ? feverLimit : baseTarget;

    if (this.state === GAME_STATES.PLAYING && maxCount > 0) {
      const minThreshold = activeCfg?.minTargetThreshold ?? 3;
      const currentTargetCount = this.getTargetFishCount();
      const activeTotal = this.getActiveFishCount();

      // 1. ターゲット枯渇レスキュー：ターゲット魚が下限以下、または獲りきって0匹になった瞬間
      if (currentTargetCount <= minThreshold && activeTotal < maxCount) {
        // 獲りきって0匹、またはフィーバータイム中は画面内に即時直接ポップ（空っぽ撲滅）
        const isUrgent = (currentTargetCount === 0 || this.isFeverTime);
        const rescueNeeded = isUrgent
          ? Math.max(3, minThreshold + 1)
          : Math.max(1, (minThreshold + 1) - currentTargetCount);
        this.spawnTargetFishes(Math.min(rescueNeeded, maxCount - activeTotal), { isInstantSpawn: isUrgent });
      }

      // 2. 画面内の空き枠補充（各キャラの目標表示数 count と出現重み weight に準拠）
      const updatedActiveTotal = this.getActiveFishCount();
      if (updatedActiveTotal < maxCount) {
        const refillCount = this.isFeverTime
          ? Math.min(12, maxCount - updatedActiveTotal)
          : Math.min(4, maxCount - updatedActiveTotal);
        this.spawnFishes(refillCount, false, { isInstantSpawn: this.isFeverTime });
      }
    }

    // 出現条件チェック (時間・無操作など)
    this.checkSpawnConditions('time');

    // 背景サージ終了判定
    if (this.ambientSurge?.active && performance.now() > this.ambientSurge.until) {
      this.ambientSurge.active = false;
      this.ambientSurge.multiplier = 1.0;
    }
  }

  // 背景タップ時の空振りペナルティ（2回連続で半分逃走、4回連続で全員逃走）
  handleBackgroundMiss() {
    this.combo = 0; // 空振りミスで連続成功コンボをリセット
    this.consecutiveMisses = (this.consecutiveMisses || 0) + 1;
    if (this.spawnCondCounters) {
      this.spawnCondCounters.bgTaps = (this.spawnCondCounters.bgTaps || 0) + 1;
      this.checkSpawnConditions('tap');
    }
    const bounds = { width: this.canvas.width, height: this.canvas.height, safeTop: this.safeTop, safeBottom: this.safeBottom };

    const activeFishes = this.fishes.filter(f => !f.isCaptured && f.state !== 'fleeing_temp');

    if (this.consecutiveMisses >= 4) {
      // 4回連続空振り：全員逃走！
      for (const fish of activeFishes) {
        fish.fleeTemporary(bounds);
      }
      this.renderer.addFloatingText(t('allFledWarning'), this.canvas.width * 0.5, this.canvas.height * 0.4, "#ef4444", 32);
      this.consecutiveMisses = 0;
    } else if (this.consecutiveMisses === 2) {
      // 2回連続空振り：半分逃走！
      const halfCount = Math.ceil(activeFishes.length * 0.5);
      const shuffled = [...activeFishes].sort(() => Math.random() - 0.5);
      for (let i = 0; i < halfCount; i++) {
        shuffled[i].fleeTemporary(bounds);
      }
      this.renderer.addFloatingText(t('halfFledWarning'), this.canvas.width * 0.5, this.canvas.height * 0.4, "#f59e0b", 28);
    }
  }

  // 画面タップ処理
  handleTap(x, y) {
    sound.init();
    if (this.state !== GAME_STATES.PLAYING) return;

    if (this.spawnCondCounters) {
      this.spawnCondCounters.lastInteractionTime = performance.now();
    }

    // 上部ヘッダーHUD下地・下部ボトムドック下地の領域外タップを無視（誤爆防止）
    if (y < (this.safeTop - 10) || y > (this.safeBottom + 25)) {
      return;
    }

    // タップ位置を記録（タコ・イカが近寄る用）
    this.lastTapPos = { x, y, time: Date.now() };

    // クリックされた魚を判定（描画と同じくシルエット魚を奥、通常表示の魚を最前面として優先判定）
    const sortedFishes = [...this.fishes]
      .filter(f => !f.isCaptured)
      .sort((a, b) => {
        const aSil = !!a.isSilhouetteActive || (a.depth > 0.55);
        const bSil = !!b.isSilhouetteActive || (b.depth > 0.55);
        if (aSil !== bSil) {
          return aSil ? 1 : -1;
        }
        return a.depth - b.depth;
      });

    let clickedFish = null;
    for (const fish of sortedFishes) {
      if (fish.containsPoint(x, y)) {
        clickedFish = fish;
        break;
      }
    }

    if (!clickedFish) {
      sound.playTap();
      this.renderer.addSplash(x, y);
      this.handleBackgroundMiss();
      return;
    }

    // 魚をタップできたので連続空振りをリセット
    this.consecutiveMisses = 0;

    // 魚ごとの判定ロジック
    this.processFishCatch(clickedFish, x, y);
  }

  triggerAmbientSurge(trigger, fish) {
    const pct = trigger.percentage ?? 50;
    const isIncrease = (trigger.direction !== 'decrease');
    const factor = isIncrease ? (1 + pct / 100) : Math.max(0.1, 1 - pct / 100);
    const duration = Math.max(0.5, trigger.durationSec || 2.0);
    const now = performance.now();

    this.ambientSurge = {
      active: true,
      multiplier: factor,
      until: now + duration * 1000,
      targetPresets: trigger.targetPresets || ['bubbles', 'small_fish'],
      type: fish.type
    };

    if (this.renderer) {
      const burstColor = isIncrease ? '#38bdf8' : '#94a3b8';
      const label = isIncrease ? `🫧 背景演出 +${pct}%!` : `🫧 背景演出 -${pct}%!`;
      this.renderer.addFloatingText(label, fish.x, Math.max(this.safeTop + 20, fish.y - 30), burstColor, 20);
      for (let i = 0; i < 2; i++) {
        this.renderer.addSplash(
          fish.x + (Math.random() - 0.5) * (fish.width || 40),
          fish.y + (Math.random() - 0.5) * (fish.height || 40),
          burstColor
        );
      }
    }
  }

  processFishCatch(fish, x, y) {
    const activeCfg = this.getActiveDevConfig();
    const charCfg = activeCfg?.characters?.[fish.type];

    // 出現条件用カウンター更新
    if (this.spawnCondCounters) {
      this.spawnCondCounters.lastInteractionTime = performance.now();
      if (!this.spawnCondCounters.charTaps) this.spawnCondCounters.charTaps = {};
      this.spawnCondCounters.charTaps[fish.type] = (this.spawnCondCounters.charTaps[fish.type] || 0) + 1;

      if (fish.role === 'disturber') {
        this.spawnCondCounters.disturberTaps = (this.spawnCondCounters.disturberTaps || 0) + 1;
      } else if (isTargetForMode(fish.type, this.mode, activeCfg)) {
        this.spawnCondCounters.targetTaps = (this.spawnCondCounters.targetTaps || 0) + 1;
      }
      this.checkSpawnConditions('tap');
    }

    // 7. キャラ単体の背景演出サージトリガー判定 (全キャラ設定可能・指定回数タップで発動)
    const ambTrigger = charCfg?.ambientTrigger;
    if (ambTrigger && ambTrigger.enabled) {
      if (!this.charAmbientTapCounts) this.charAmbientTapCounts = {};
      this.charAmbientTapCounts[fish.type] = (this.charAmbientTapCounts[fish.type] || 0) + 1;
      const reqTaps = Math.max(1, ambTrigger.tapCount || 1);
      if (this.charAmbientTapCounts[fish.type] >= reqTaps) {
        this.charAmbientTapCounts[fish.type] = 0;
        this.triggerAmbientSurge(ambTrigger, fish);
      }
    }

    // 1. 邪魔キャラクターまたはモード対象外の判定
    const isTarget = isTargetForMode(fish.type, this.mode, activeCfg);

    // 邪魔キャラの即時処理（タコ、イカ、エイ、または明示的にdisturber指定されたキャラ）
    const isExplicitDisturber = charCfg?.role === 'disturber' || 
      (fish.type !== FISH_TYPES.BOO_CHAN && !isTarget && (
        fish.type === FISH_TYPES.SQUID || 
        fish.type === FISH_TYPES.OCTOPUS || 
        fish.type === FISH_TYPES.STINGRAY || 
        fish.type === FISH_TYPES.AJI_OPEN || 
        fish.type === FISH_TYPES.SHITABIRAME
      ));

    if (isExplicitDisturber) {
      let pointVal = charCfg?.pointValue !== undefined ? charCfg.pointValue : (fish.pointValue !== undefined ? fish.pointValue : -5);
      // 邪魔キャラ・ミスは必ずマイナス得点（ペナルティ）
      if (pointVal >= 0) {
        pointVal = -Math.abs(pointVal || 5);
      }
      const pointText = `${pointVal}`;
      const pointColor = '#ef4444'; // 水槽プレビューと同じ赤文字

      if (fish.type === FISH_TYPES.SQUID) {
        sound.playInk();
        this.renderer.addInkCloud(fish.x, fish.y);
        this.renderer.addFloatingText(`${pointText} (${t('targetWrong')})`, fish.x, fish.y, pointColor, 26);
        this.score = Math.max(0, this.score + pointVal);
        this.combo = 0;
        this.mistakeCount++;
        const bounds = { width: this.canvas.width, height: this.canvas.height, safeTop: this.safeTop, safeBottom: this.safeBottom };
        fish.jetInkEscape(bounds);
        return;
      }
      if (fish.type === FISH_TYPES.OCTOPUS) {
        sound.playInk();
        this.renderer.addInkCloud(fish.x, fish.y);
        this.renderer.addFloatingText(`${pointText} (${t('targetWrong')})`, fish.x, fish.y, pointColor, 26);
        this.score = Math.max(0, this.score + pointVal);
        this.combo = 0;
        this.mistakeCount++;
        fish.capture({ x: fish.x, y: -50 });
        return;
      }
      sound.playMiss();
      this.renderer.addSplash(fish.x, fish.y, pointColor);
      this.renderer.addFloatingText(`${pointText} (${t('targetWrong')})`, fish.x, fish.y, pointColor, 26);
      this.score = Math.max(0, this.score + pointVal);
      this.combo = 0;
      this.mistakeCount++;
      fish.capture({ x: fish.x, y: -50 });
      return;
    }

    // 2. モード別の正誤判定（ターゲット魚）
    if (this.mode === MODES.KAREI) {
      if (isTarget) {
        const bucketPos = this.bucketPositions.bucketA || this.bucketPositions.karei;
        this.handleTargetSuccess(fish, bucketPos);
      } else {
        this.handleTargetMistake(fish);
      }
    } else if (this.mode === MODES.HIRAME) {
      if (isTarget) {
        const bucketPos = this.bucketPositions.bucketB || this.bucketPositions.hirame;
        this.handleTargetSuccess(fish, bucketPos);
      } else {
        this.handleTargetMistake(fish);
      }
    } else if (this.mode === MODES.HIRAI) {
      // ヒライ派（仕分けモード）：選択中バケツと魚の所属バケツが一致しているか判定
      // ぶーちゃんはどのバケツ選択中でもボーナス正解
      if (fish.type === FISH_TYPES.BOO_CHAN) {
        const targetPos = this.bucketPositions[this.activeBucket] || 
                          (this.activeBucket === 'bucketB' || this.activeBucket === 'hirame' ? this.bucketPositions.hirame : this.bucketPositions.karei);
        this.handleTargetSuccess(fish, targetPos);
        return;
      }

      let assignedBucket = charCfg?.role;
      if (!assignedBucket || assignedBucket === 'target') {
        const category = getSpeciesCategory(fish.type);
        assignedBucket = category === 'hirame' ? 'bucketB' : 'bucketA';
      }

      // バケツ識別子の正規化 ('karei' -> 'bucketA', 'hirame' -> 'bucketB')
      const normActive = (this.activeBucket === 'karei') ? 'bucketA' : (this.activeBucket === 'hirame') ? 'bucketB' : (this.activeBucket || 'bucketA');
      const normAssigned = (assignedBucket === 'karei') ? 'bucketA' : (assignedBucket === 'hirame') ? 'bucketB' : assignedBucket;

      if (normAssigned === normActive) {
        const bucketPos = this.bucketPositions[this.activeBucket] || 
                          this.bucketPositions[normActive] || 
                          (normActive === 'bucketB' ? this.bucketPositions.hirame : this.bucketPositions.karei);
        this.handleTargetSuccess(fish, bucketPos);
      } else {
        this.handleTargetMistake(fish);
      }
    }
  }

  handleTargetSuccess(fish, targetBucket) {
    this.correctCount++;
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    // コンボ達成による出現条件チェック
    this.checkSpawnConditions('tap');

    // コンボボーナス倍率
    let multiplier = 1;
    if (this.combo >= 20) multiplier = 2.0;
    else if (this.combo >= 10) multiplier = 1.5;

    const activeCfg = this.getActiveDevConfig();
    const charCfg = activeCfg?.characters?.[fish.type];
    const basePoint = charCfg?.pointValue !== undefined ? charCfg.pointValue : 10;

    // 背景に隠れた（奥に行った／シルエット化中）ターゲット捕獲ボーナス倍率 (デフォルト1.50倍、1.00〜100.00倍設定可)
    const isHiddenInBack = !!(fish.isSilhouetteActive || (fish.depth > 0.55));
    const rawSilMult = charCfg?.silhouetteConfig?.bonusMultiplier
      ?? fish.silhouetteConfig?.bonusMultiplier
      ?? activeCfg?.silhouetteConfig?.bonusMultiplier
      ?? DEFAULT_SILHOUETTE_CONFIG.bonusMultiplier;
    const parsedSilMult = Number(rawSilMult);
    const silMult = Number.isFinite(parsedSilMult)
      ? Math.max(1, Math.min(100, parsedSilMult))
      : 1.5;
    const appliedSilBonus = isHiddenInBack && basePoint > 0 && silMult > 1;

    let gainedScore = 0;
    if (basePoint >= 0) {
      gainedScore = Math.floor(basePoint * multiplier * (appliedSilBonus ? silMult : 1));
      this.score += gainedScore;
    } else {
      gainedScore = basePoint; // 負のスコア設定の場合
      this.score = Math.max(0, this.score + gainedScore);
    }

    // スコア加算に伴うスコア閾値解禁キャラの即時出現チェック＆スコア条件判定
    this.checkScoreThresholdUnlock();
    this.checkSpawnConditions('score');

    sound.playSuccess(this.combo);
    this.renderer.addSplash(fish.x, fish.y, appliedSilBonus ? '#facc15' : '#38bdf8');

    const scoreText = gainedScore >= 0 ? `+${gainedScore}` : `${gainedScore}`;
    const scoreColor = appliedSilBonus ? '#facc15' : (gainedScore >= 0 ? '#38bdf8' : '#ef4444');
    const silBonusLabel = appliedSilBonus ? ` ✨奥×${Number(silMult.toFixed(2))}!` : '';
    this.renderer.addFloatingText(`${scoreText} (${t('targetCorrect')}${silBonusLabel})`, fish.x, fish.y, scoreColor, appliedSilBonus ? 30 : 28);

    // ターゲット獲得数を加算
    this.targetCatchCount = (this.targetCatchCount || 0) + 1;

    // 餌の追加条件を判定 (pt / ターゲット獲得数 / コンボ数 / 条件判定ロジック: any vs both / 個数)
    const baitCfg = this.getBaitConfigForCurrentMode();
    const ptThresh = Number(baitCfg.pointThreshold ?? 1000);
    const targetThresh = Number(baitCfg.targetCountThreshold ?? 15);
    const comboThresh = Number(baitCfg.comboThreshold ?? 10);
    const conditionLogic = baitCfg.conditionLogic || 'any'; // 'any' (いずれか) | 'both' (両方)
    const rewardCount = Math.max(1, Math.min(10, Number(baitCfg.rewardCount ?? 1)));

    if (conditionLogic === 'both' && ptThresh > 0 && targetThresh > 0 && ptThresh !== 99 && targetThresh !== 99) {
      // 両方 (AND) の判定: ポイントとターゲット獲得数の両方が基準倍数に達した時に付与
      const currentBothStep = Math.min(
        Math.floor(this.score / ptThresh),
        Math.floor(this.targetCatchCount / targetThresh)
      );
      if (currentBothStep > (this.lastBaitBothStep || 0)) {
        const addedSteps = currentBothStep - (this.lastBaitBothStep || 0);
        const addedBait = addedSteps * rewardCount;
        this.baitStock += addedBait;
        this.lastBaitBothStep = currentBothStep;
        const text = this.getLocalizedBaitRewardText('both', { count: addedBait, pt: ptThresh, targetCount: targetThresh });
        this.renderer.addFloatingText(text, this.canvas.width * 0.5, this.canvas.height * 0.35, '#eab308', 32);
      }
    } else {
      // いずれか (OR) の判定 (または片方のみ有効時)
      // 1. pt条件判定
      if (ptThresh === 99) {
        if (!this.nextBaitScoreTarget) {
          this.nextBaitScoreTarget = this.score + this.getRandomBaitPointInterval();
        }
        if (this.score >= this.nextBaitScoreTarget) {
          this.baitStock += rewardCount;
          const text = this.getLocalizedBaitRewardText('pointRandom');
          this.renderer.addFloatingText(text, this.canvas.width * 0.5, this.canvas.height * 0.32, '#4ade80', 30);
          this.nextBaitScoreTarget = this.score + this.getRandomBaitPointInterval();
        }
      } else if (ptThresh > 0) {
        const currentStep = Math.floor(this.score / ptThresh);
        if (currentStep > (this.lastBaitScoreStep || 0)) {
          const addedSteps = currentStep - (this.lastBaitScoreStep || 0);
          const addedBait = addedSteps * rewardCount;
          this.baitStock += addedBait;
          this.lastBaitScoreStep = currentStep;
          const text = this.getLocalizedBaitRewardText('point', { count: addedBait, pt: ptThresh });
          this.renderer.addFloatingText(text, this.canvas.width * 0.5, this.canvas.height * 0.32, '#4ade80', 30);
        }
      }

      // 2. ターゲット獲得数条件判定
      if (targetThresh === 99) {
        if (!this.nextBaitTargetCountTarget) {
          this.nextBaitTargetCountTarget = this.targetCatchCount + this.getRandomBaitTargetCountInterval();
        }
        if (this.targetCatchCount >= this.nextBaitTargetCountTarget) {
          this.baitStock += rewardCount;
          const text = this.getLocalizedBaitRewardText('targetCountRandom');
          this.renderer.addFloatingText(text, this.canvas.width * 0.5, this.canvas.height * 0.38, '#38bdf8', 30);
          this.nextBaitTargetCountTarget = this.targetCatchCount + this.getRandomBaitTargetCountInterval();
        }
      } else if (targetThresh > 0) {
        const currentTargetStep = Math.floor(this.targetCatchCount / targetThresh);
        if (currentTargetStep > (this.lastBaitTargetCountStep || 0)) {
          const addedSteps = currentTargetStep - (this.lastBaitTargetCountStep || 0);
          const addedBait = addedSteps * rewardCount;
          this.baitStock += addedBait;
          this.lastBaitTargetCountStep = currentTargetStep;
          const text = this.getLocalizedBaitRewardText('targetCount', { count: addedBait, targetCount: targetThresh });
          this.renderer.addFloatingText(text, this.canvas.width * 0.5, this.canvas.height * 0.38, '#38bdf8', 30);
        }
      }
    }

    // 3. コンボ数条件判定 (0: なし, 99: ランダム, その他: 一定コンボごと)
    if (comboThresh === 99) {
      if (!this.nextBaitComboTarget) {
        this.nextBaitComboTarget = this.getRandomBaitComboInterval();
      }
      if (this.combo > 0 && this.combo >= this.nextBaitComboTarget) {
        sound.playCombo();
        this.baitStock++;
        const text = this.getLocalizedBaitRewardText('combo', { combo: this.combo });
        this.renderer.addFloatingText(text, this.canvas.width * 0.5, this.canvas.height * 0.44, '#facc15', 34);
        confetti({
          particleCount: 25,
          spread: 60,
          origin: { x: fish.x / this.canvas.width, y: fish.y / this.canvas.height }
        });
        this.nextBaitComboTarget = this.combo + this.getRandomBaitComboInterval();
      }
    } else if (comboThresh > 0) {
      if (this.combo > 0 && this.combo % comboThresh === 0 && this.combo !== this.lastBaitComboTriggered) {
        this.lastBaitComboTriggered = this.combo;
        sound.playCombo();
        this.baitStock++;
        const text = this.getLocalizedBaitRewardText('combo', { combo: this.combo });
        this.renderer.addFloatingText(text, this.canvas.width * 0.5, this.canvas.height * 0.44, '#facc15', 34);
        confetti({
          particleCount: 25,
          spread: 60,
          origin: { x: fish.x / this.canvas.width, y: fish.y / this.canvas.height }
        });
      }
    } else if (this.combo > 0 && this.combo % 10 === 0) {
      // コンボ条件が 0 (なし) でも、10コンボごとの通常お祝い演出（餌は増やさない）を表示
      sound.playCombo();
      this.renderer.addFloatingText(`★ ${this.combo} COMBO!! ★`, this.canvas.width * 0.5, this.canvas.height * 0.44, '#facc15', 34);
      confetti({
        particleCount: 20,
        spread: 50,
        origin: { x: fish.x / this.canvas.width, y: fish.y / this.canvas.height }
      });
    }

    fish.capture(targetBucket || { x: this.canvas.width * 0.5, y: this.canvas.height + 40 });
  }

  handleTargetMistake(fish) {
    this.mistakeCount++;
    this.combo = 0;
    this.lastBaitComboTriggered = 0;
    this.nextBaitComboTarget = this.getRandomBaitComboInterval();
    const activeCfg = this.getActiveDevConfig();
    const charCfg = activeCfg?.characters?.[fish.type];
    let pointVal = charCfg?.pointValue !== undefined ? charCfg.pointValue : (fish.pointValue !== undefined ? fish.pointValue : -5);
    if (pointVal >= 0) {
      pointVal = -Math.abs(pointVal || 5);
    }
    this.score = Math.max(0, this.score + pointVal);
    sound.playMiss();
    this.renderer.addSplash(fish.x, fish.y, '#ef4444');
    this.renderer.addFloatingText(`${pointVal} (${t('targetWrong')})`, fish.x, fish.y, '#ef4444', 26);
    fish.capture({ x: fish.x, y: -50 });
  }

  // 餌を撒く
  scatterBait(baitType) {
    if (this.baitStock <= 0) return false;
    this.baitStock--;
    sound.playSplash();

    const baitCfg = this.getBaitConfigForCurrentMode();

    // 餌をばらまく
    const count = 4;
    for (let i = 0; i < count; i++) {
      const bx = (this.canvas.width * 0.2) + Math.random() * (this.canvas.width * 0.6);
      const by = this.canvas.height * 0.2 + Math.random() * 50;
      this.baits.push(new Bait(bx, by, baitType, baitCfg));
    }

    this.renderer.addFloatingText(
      baitType === 'karei' ? t('scatterWorms') : t('scatterFish'),
      this.canvas.width * 0.5,
      this.canvas.height * 0.35,
      '#facc15',
      30
    );
    return true;
  }

  // ヒライ派のバケツ切り替え
  setActiveBucket(bucketType) {
    this.activeBucket = bucketType;
    sound.playTap();
  }

  // 終了処理
  endGame() {
    this.state = GAME_STATES.RESULT;
    this.isFeverTime = false;
    if (this.timerInterval) clearInterval(this.timerInterval);
    // タイムアップのタイミングでフェードアウトして停止
    sound.fadeOutBGM(1.2);
    sound.playTimeUp();

    // ハイスコア保存（1プレイ終了時に1回のみ実行）
    const saveResult = this.saveScoreToLeaderboard();
    this.lastSavedEntry = saveResult?.entry || null;
    this.lastScoreSubmitPromise = saveResult?.submitPromise || null;

    // 紙吹雪
    confetti({
      particleCount: 70,
      spread: 90,
      origin: { y: 0.6 }
    });
  }

  // 称号判定 (管理コンソールの設定リストまたはデフォルトから判定)
  getPlayerTitle(targetScore = this.score) {
    const list = this.devConfig?.playerTitles || DEFAULT_PLAYER_TITLES;
    const sorted = [...list].sort((a, b) => b.minScore - a.minScore);
    for (const item of sorted) {
      if (targetScore >= item.minScore) {
        return getLocalizedTitle(item.title);
      }
    }
    return getLocalizedTitle(sorted[sorted.length - 1]?.title || '見習い釣り人');
  }

  // ランキング保存（5期間[総合・年間・マンスリー・ウィークリー・デイリー]それぞれの各モード×ユーザー上位3件を保持）
  saveScoreToLeaderboard({ forceSubmit = false, customScore = null } = {}) {
    let rawList = [];
    try {
      const raw = localStorage.getItem('hirame_leaderboard');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          // モックデータは実ストレージに混ぜない
          rawList = parsed.filter(item => item && !String(item.id || '').startsWith('mock_'));
        }
      }
    } catch (e) {
      console.error(e);
    }

    const effectiveScore = customScore !== null ? Number(customScore) : Number(this.score);
    if (!forceSubmit && (!Number.isFinite(effectiveScore) || effectiveScore <= 0)) {
      return { list: rawList, entry: null, isEntryKept: false, submitPromise: Promise.resolve(false) };
    }

    const payload = buildRankingPayload(effectiveScore, {
      mode: this.mode,
      maxCombo: this.maxCombo,
      tag: this.playerTag,
      title: this.getPlayerTitle(effectiveScore),
      date: new Date().toLocaleDateString('ja-JP')
    });

    const entry = {
      id: payload.id || ('lb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7)),
      internal_user_id: payload.internal_user_id,
      name: payload.player_name,
      tag: this.playerTag,
      score: payload.score,
      mode: payload.mode,
      maxCombo: payload.maxCombo,
      title: payload.title,
      date: payload.date,
      played_at: payload.played_at,
      synced: false
    };

    if (entry.score > 0) {
      rawList.push(entry);
    }

    const nowMs = Date.now();
    // 総合・年間・マンスリー・ウィークリー・デイリーのいずれかで上位3件に入る記録をすべて保持
    const { kept: trimmedList, removed: displacedList } = pruneLeaderboardAcrossPeriods(rawList, nowMs, 3);
    localStorage.setItem('hirame_leaderboard', JSON.stringify(trimmedList));

    // 同一ユーザー自身の記録で、全5期間すべてから押し出された不要エントリーのみ削除処理（今回送信分や他人の記録は除外）
    const selfDisplaced = displacedList.filter(item =>
      item &&
      item.id &&
      item.id !== entry.id &&
      !String(item.id).startsWith('mock_') &&
      item.internal_user_id &&
      item.internal_user_id === entry.internal_user_id
    );
    if (selfDisplaced.length > 0) {
      addDeletedRankingIds(selfDisplaced.map(x => x.id));
      selfDisplaced.forEach(item => {
        deleteScoreFromOnline(item.id, item.internal_user_id || '').catch(() => {});
      });
    }

    // 今回の記録がいずれかの期間(デイリー等)で上位3件に入った場合、またはテスト強制送信(forceSubmit)時はオンラインへ送信
    const isEntryKept = trimmedList.some(x => x.id === entry.id);
    let submitPromise = Promise.resolve(false);
    if ((isEntryKept || forceSubmit) && entry.score > 0) {
      try {
        submitPromise = submitScoreToOnline(entry)
          .then(ok => {
            if (ok) {
              try {
                const rawLb = localStorage.getItem('hirame_leaderboard');
                if (rawLb) {
                  const arr = JSON.parse(rawLb);
                  if (Array.isArray(arr)) {
                    let updated = false;
                    for (const it of arr) {
                      if (it && it.id === entry.id) {
                        it.synced = true;
                        updated = true;
                      }
                    }
                    if (updated) localStorage.setItem('hirame_leaderboard', JSON.stringify(arr));
                  }
                }
              } catch (e) {}
            }
            return ok;
          })
          .catch(err => {
            console.warn('[Ranking] Online submit background error:', err);
            return false;
          });
      } catch (e) {}
    }

    return { list: trimmedList, entry, isEntryKept, submitPromise };
  }

  getLeaderboard(period = 'all', mode = 'all') {
    let list = [];
    let hasRealStorage = false;
    try {
      const data = localStorage.getItem('hirame_leaderboard');
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          list = parsed;
          hasRealStorage = parsed.length > 0;
        }
      }
    } catch (e) {
      console.error(e);
    }
    const now = Date.now();
    if (!hasRealStorage) {
      // 初回未同期時のみのサンプル表示データ (実ストレージへは書き込まない)
      list = [
        { id: "mock_1", name: "築地の一本釣り", tag: "F9xK2A", score: 1850, mode: "hirai", maxCombo: 34, title: "魚影の達人", date: "今日", played_at: new Date(now - 1000 * 60 * 30).toISOString() },
        { id: "mock_2", name: "すし職人ケン", tag: "M3pL8Z", score: 1420, mode: "hirame", maxCombo: 26, title: "魚影の達人", date: "今日", played_at: new Date(now - 1000 * 60 * 120).toISOString() },
        { id: "mock_3", name: "カレイ命の男", tag: "W7rB1Y", score: 1210, mode: "karei", maxCombo: 21, title: "熟練の釣り師", date: "3日前", played_at: new Date(now - 1000 * 60 * 60 * 24 * 3).toISOString() },
        { id: "mock_4", name: "海坊主", tag: "K4nQ9C", score: 980, mode: "hirai", maxCombo: 18, title: "熟練の釣り師", date: "5日前", played_at: new Date(now - 1000 * 60 * 60 * 24 * 5).toISOString() },
        { id: "mock_5", name: "波乗りアングラー", tag: "L8kP2M", score: 1680, mode: "hirame", maxCombo: 30, title: "魚影の達人", date: "15日前", played_at: new Date(now - 1000 * 60 * 60 * 24 * 15).toISOString() },
        { id: "mock_6", name: "深海の主", tag: "X1aB9Z", score: 2150, mode: "karei", maxCombo: 42, title: "魚神", date: "45日前", played_at: new Date(now - 1000 * 60 * 60 * 24 * 45).toISOString() }
      ];
    }

    // 各項目にIDが存在することを保証
    list.forEach((item, idx) => {
      if (!item.id) {
        item.id = 'lb_' + (item.played_at || idx) + '_' + (item.tag || idx);
      }
    });

    // ブロック指定ユーザー (hirame_blocked_users) の除外フィルタリング
    let blockedUsers = [];
    try {
      const bData = localStorage.getItem('hirame_blocked_users');
      if (bData) blockedUsers = JSON.parse(bData);
    } catch (e) {}

    const deletedIds = getDeletedRankingIds();

    // 5期間（総合・年間・マンスリー・ウィークリー・デイリー）の暦境界 ＆ モード別フィルタリング
    const filtered = list.filter(item => {
      if (!item || typeof Number(item.score) !== 'number' || Number(item.score) <= 0) {
        return false;
      }
      if (item.id && deletedIds.has(item.id)) {
        return false;
      }

      const uid = item.internal_user_id || item.tag;
      if (
        (item.id && blockedUsers.includes(item.id)) ||
        blockedUsers.includes(uid) ||
        (item.internal_user_id && blockedUsers.includes(item.internal_user_id)) ||
        (item.tag && blockedUsers.includes(item.tag))
      ) {
        return false;
      }

      if (mode && mode !== 'all' && item.mode !== mode) {
        return false;
      }

      if (!period || period === 'all') return true;
      const ts = getRankingTimestamp(item);
      return isTimestampInPeriod(ts, period, now);
    });

    // 表示カテゴリごとに各ユーザー自己記録上位3件のみ表示（「🌐 全モード」でも1人最大3件、各派閥タブではその派閥の上位3件）
    return enforceTop3PerUserPerMode(filtered, 3, {
      groupByMode: Boolean(mode && mode !== 'all')
    }).kept;
  }

  // ユーザー自身によるランキング記録削除
  deleteLeaderboardEntries(ids) {
    if (!ids || ids.length === 0) return 0;
    try {
      addDeletedRankingIds(ids);
      const data = localStorage.getItem('hirame_leaderboard');
      if (data) {
        let list = JSON.parse(data);
        const prevLen = list.length;
        const idSet = new Set(ids);
        list = list.filter(item => !idSet.has(item.id));
        localStorage.setItem('hirame_leaderboard', JSON.stringify(list));
        return prevLen - list.length;
      }
    } catch (e) {
      console.error(e);
    }
    return 0;
  }

  // ユーザー自身の全ランキング記録を一括消去
  clearAllMyLeaderboardEntries(identity) {
    if (!identity) return 0;
    try {
      const data = localStorage.getItem('hirame_leaderboard');
      if (data) {
        let list = JSON.parse(data);
        const prevLen = list.length;
        const removedIds = [];
        list = list.filter(item => {
          const isSelf = Boolean(
            (identity.internal_user_id && item.internal_user_id === identity.internal_user_id) ||
            (identity.player_name && item.name && item.name === identity.player_name)
          );
          if (isSelf && item.id) removedIds.push(item.id);
          return !isSelf;
        });
        if (removedIds.length > 0) {
          addDeletedRankingIds(removedIds);
        }
        localStorage.setItem('hirame_leaderboard', JSON.stringify(list));
        return prevLen - list.length;
      }
    } catch (e) {
      console.error(e);
    }
    return 0;
  }

  // X（旧Twitter）シェアURL生成 (各言語テンプレート対応・無料版140字以内)
  generateXShareUrl() {
    const title = this.getPlayerTitle();
    const modeName = t(this.mode === MODES.KAREI ? 'modeKarei' : (this.mode === MODES.HIRAME ? 'modeHirame' : 'modeHirai'));
    const lang = (typeof getCurrentLang === 'function') ? getCurrentLang() : 'ja';

    let template;
    if (lang === 'ja') {
      template = this.devConfig?.xShareTemplate || t('xShareTemplate');
    } else {
      template = this.devConfig?.xShareTemplates?.[lang] || t('xShareTemplate');
    }

    let text = template
      .replace(/\{score\}/g, this.score)
      .replace(/\{mode\}/g, modeName)
      .replace(/\{title\}/g, title)
      .replace(/\{combo\}/g, this.maxCombo)
      .replace(/\{name\}/g, this.playerName || t('anonymousAngler'));

    // 無料版Xの文字数制限（140文字）内に確実に収める
    if (text.length > 130) {
      text = text.slice(0, 127) + '...';
    }

    let shareUrl = this.devConfig?.xShareUrl?.trim();
    if (!shareUrl) {
      const href = window.location.href;
      // Xの古い失敗キャッシュ（t.co短縮URLに紐づく過去キャッシュ）を確実に回避し、最新の1200x630大画像カードを強制生成
      if (href.includes('?')) {
        shareUrl = href;
      } else {
        const cleanHref = href.replace(/#.*$/, '').replace(/\/$/, '/');
        shareUrl = cleanHref.includes('?') ? cleanHref : `${cleanHref}?v=3`;
      }
    }
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
  }

  // クイックリトライ（プレイ中にも即座に最初からやり直せる）
  restart() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.startCountdown();
  }

  // タイトルへ戻る
  resetToTitle() {
    this.state = GAME_STATES.TITLE;
    if (this.timerInterval) clearInterval(this.timerInterval);
    sound.stopBGM();
    this.fishes = [];
    this.baits = [];
    this.countdownNumber = null;
  }
}
