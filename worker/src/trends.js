// RitPost Trending: stories from African and international outlets (RSS/Atom) and Google's trending
// searches, refreshed in small batches by the cron trigger, ranked by freshness and by how many outlets
// cover the same story. Only headlines, short excerpts, links and the outlet's own image URL are kept.

export const TREND_CATEGORIES = {
  news: 'News',
  gospel: 'Gospel & faith',
  music: 'Music',
  entertainment: 'Entertainment',
  sports: 'Sports',
  business: 'Business',
  tech: 'Tech',
  education: 'Education & science',
  health: 'Health',
  lifestyle: 'Lifestyle & culture',
  trending: 'Trending searches',
};

export const TREND_COUNTRIES = {
  GH: { name: 'Ghana', flag: '🇬🇭' },
  NG: { name: 'Nigeria', flag: '🇳🇬' },
  KE: { name: 'Kenya', flag: '🇰🇪' },
  UG: { name: 'Uganda', flag: '🇺🇬' },
  CM: { name: 'Cameroon', flag: '🇨🇲' },
  ZA: { name: 'South Africa', flag: '🇿🇦' },
  TZ: { name: 'Tanzania', flag: '🇹🇿' },
  RW: { name: 'Rwanda', flag: '🇷🇼' },
  ET: { name: 'Ethiopia', flag: '🇪🇹' },
  ZM: { name: 'Zambia', flag: '🇿🇲' },
  ZW: { name: 'Zimbabwe', flag: '🇿🇼' },
  CI: { name: 'Côte d’Ivoire', flag: '🇨🇮' },
  SN: { name: 'Senegal', flag: '🇸🇳' },
  EG: { name: 'Egypt', flag: '🇪🇬' },
  AF: { name: 'Africa (pan-African)', flag: '🌍' },
  WW: { name: 'World', flag: '🌐' },
};

// Checked working on 2 Dec 2026. The owner can add, turn off or remove sources in the admin portal.
export const DEFAULT_SOURCES = [
  ['GH', 'news', 'MyJoyOnline', 'https://www.myjoyonline.com/feed/'],
  ['GH', 'news', 'Graphic Online', 'https://www.graphic.com.gh/news.feed?type=rss'],
  ['GH', 'entertainment', 'Yen.com.gh', 'https://yen.com.gh/rss/all.rss'],
  ['GH', 'entertainment', 'Ameyaw Debrah', 'https://ameyawdebrah.com/feed/'],
  ['GH', 'sports', 'Ghana Soccernet', 'https://ghanasoccernet.com/rss'],
  ['GH', 'trending', 'Google Trends Ghana', 'https://trends.google.com/trending/rss?geo=GH'],
  ['NG', 'news', 'Punch', 'https://rss.punchng.com/v1/category/latest_news'],
  ['NG', 'news', 'Vanguard', 'https://www.vanguardngr.com/feed/'],
  ['NG', 'news', 'Premium Times', 'https://www.premiumtimesng.com/feed'],
  ['NG', 'news', 'Channels TV', 'https://www.channelstv.com/feed/'],
  ['NG', 'entertainment', 'BellaNaija', 'https://www.bellanaija.com/feed/'],
  ['NG', 'entertainment', 'Legit.ng', 'https://www.legit.ng/rss/all.rss'],
  ['NG', 'music', 'NotJustOk', 'https://notjustok.com/feed/'],
  ['NG', 'gospel', 'Gospel Hotspot', 'https://gospelhotspot.net/feed/'],
  ['NG', 'tech', 'TechCabal', 'https://techcabal.com/feed/'],
  ['NG', 'trending', 'Google Trends Nigeria', 'https://trends.google.com/trending/rss?geo=NG'],
  ['KE', 'news', 'Tuko', 'https://www.tuko.co.ke/rss/all.rss'],
  ['KE', 'news', 'The Standard', 'https://www.standardmedia.co.ke/rss/headlines.php'],
  ['KE', 'news', 'Nation Africa', 'https://nation.africa/kenya/rss.xml'],
  ['KE', 'news', 'Kenyans.co.ke', 'https://www.kenyans.co.ke/feeds/news'],
  ['KE', 'gospel', 'Mwanzo TV', 'https://mwanzotv.com/feed/'],
  ['KE', 'trending', 'Google Trends Kenya', 'https://trends.google.com/trending/rss?geo=KE'],
  ['UG', 'news', 'Nile Post', 'https://nilepost.co.ug/feed'],
  ['UG', 'news', 'The Independent Uganda', 'https://www.independent.co.ug/feed/'],
  ['UG', 'entertainment', 'Bigeye', 'https://bigeye.ug/feed/'],
  ['UG', 'trending', 'Google Trends Uganda', 'https://trends.google.com/trending/rss?geo=UG'],
  ['CM', 'news', 'Mimi Mefo Info', 'https://mimimefoinfos.com/feed/'],
  ['CM', 'news', 'Cameroon News Agency', 'https://cameroonnewsagency.com/feed/'],
  ['CM', 'news', 'Actu Cameroun', 'https://actucameroun.com/feed/'],
  ['CM', 'trending', 'Google Trends Cameroon', 'https://trends.google.com/trending/rss?geo=CM'],
  ['ZA', 'news', 'Daily Maverick', 'https://www.dailymaverick.co.za/dmrss/'],
  ['ZA', 'trending', 'Google Trends South Africa', 'https://trends.google.com/trending/rss?geo=ZA'],
  ['ZM', 'news', 'Lusaka Times', 'https://www.lusakatimes.com/feed/'],
  ['AF', 'news', 'BBC Africa', 'https://feeds.bbci.co.uk/news/world/africa/rss.xml'],
  ['AF', 'news', 'Africanews', 'https://www.africanews.com/feed/rss'],
  ['AF', 'news', 'AllAfrica', 'https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf'],
  ['AF', 'news', 'The Africa Report', 'https://www.theafricareport.com/feed/'],
  ['AF', 'business', 'Business Insider Africa', 'https://africa.businessinsider.com/rss'],
  ['AF', 'education', 'The Conversation Africa', 'https://theconversation.com/africa/articles.atom'],
  ['WW', 'news', 'BBC World', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
  ['WW', 'news', 'Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml'],
  ['WW', 'news', 'The Guardian World', 'https://www.theguardian.com/world/rss'],
  ['WW', 'news', 'CNN', 'http://rss.cnn.com/rss/edition.rss'],
  ['WW', 'news', 'NPR', 'https://feeds.npr.org/1001/rss.xml'],
  ['WW', 'gospel', 'Christian Post', 'https://www.christianpost.com/rss'],
  ['WW', 'gospel', 'Christianity Today', 'https://www.christianitytoday.com/feed/'],
  ['WW', 'gospel', 'Relevant', 'https://relevantmagazine.com/feed/'],
  ['WW', 'gospel', 'Crosswalk', 'https://www.crosswalk.com/rss.xml'],
  ['WW', 'gospel', 'Guideposts', 'https://guideposts.org/feed/'],
  ['WW', 'gospel', 'Our Daily Bread', 'https://odb.org/feed/'],
  ['WW', 'music', 'Billboard', 'https://www.billboard.com/feed/'],
  ['WW', 'music', 'Rolling Stone Music', 'https://www.rollingstone.com/music/feed/'],
  ['WW', 'music', 'NME', 'https://www.nme.com/feed'],
  ['WW', 'entertainment', 'Variety', 'https://variety.com/feed/'],
  ['WW', 'entertainment', 'E! Online', 'https://www.eonline.com/syndication/feeds/rssfeeds/topstories.xml'],
  ['WW', 'entertainment', 'BBC Entertainment', 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml'],
  ['WW', 'education', 'BBC Science', 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'],
  ['WW', 'education', 'NASA', 'https://www.nasa.gov/feed/'],
  ['WW', 'education', 'TED Ideas', 'https://www.ted.com/ideas/feed/'],
  ['WW', 'health', 'WHO', 'https://www.who.int/rss-feeds/news-english.xml'],
  ['WW', 'tech', 'The Verge', 'https://www.theverge.com/rss/index.xml'],
  ['WW', 'tech', 'TechCrunch', 'https://techcrunch.com/feed/'],
  ['WW', 'sports', 'BBC Sport', 'https://feeds.bbci.co.uk/sport/rss.xml'],
  ['WW', 'sports', 'ESPN', 'https://www.espn.com/espn/rss/news'],
  ['WW', 'business', 'BBC Business', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
  ['WW', 'lifestyle', 'BBC Culture', 'https://www.bbc.com/culture/feed.rss'],
  ['WW', 'trending', 'Google Trends US', 'https://trends.google.com/trending/rss?geo=US'],
];

// Video channels (YouTube feeds include Shorts). Checked working on 2 Dec 2026. Added to existing servers once (seed level 2).
const yt = (id) => `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;
export const VIDEO_SOURCES = [
  ['GH', 'news', 'JoyNews (video)', yt('UChd1DEecCRlxaa0-hvPACCw')],
  ['GH', 'news', 'TV3 Ghana (video)', yt('UC9VSDs4ZXo3sjOoPkmW2iRQ')],
  ['GH', 'news', 'Channel One TV (video)', yt('UCUTeE-as508hixQrNVHO7vQ')],
  ['GH', 'entertainment', 'UTV Ghana (video)', yt('UCA2f1lPcwYpBKA4JBMBHDSQ')],
  ['GH', 'music', 'Black Sherif (video)', yt('UCKfrbVDBEq-wcYC4rUzEosA')],
  ['GH', 'gospel', 'Joe Mettle (video)', yt('UCEwvM8_QdsFIioyVIiGq01Q')],
  ['NG', 'news', 'Channels Television (video)', yt('UCEXGDNclvmg6RW0vipJYsTQ')],
  ['NG', 'news', 'Arise News (video)', yt('UCyEJX-kSj0kOOCS7Qlq2G7g')],
  ['NG', 'music', 'Davido (video)', yt('UCkBV3nBa0iRdxEGc4DUS3xA')],
  ['NG', 'music', 'Asake (video)', yt('UCU9R50wyBPKpdbcIScAyZig')],
  ['NG', 'music', 'Burna Boy (video)', yt('UCEzDdNqNkT-7rSfSGSr1hWg')],
  ['NG', 'gospel', 'Mercy Chinwo (video)', yt('UCtIRyuESlnOflQCpmk-fHUw')],
  ['NG', 'gospel', 'Dunsin Oyekan (video)', yt('UC9unpsMUkOGDIMraqBfZtYg')],
  ['NG', 'entertainment', 'Mark Angel Comedy (video)', yt('UCQmZ9BIYOBSkxL-eqqg5z-g')],
  ['NG', 'entertainment', 'Broda Shaggi (video)', yt('UCG6orNVuXIICv9_ifH6msIA')],
  ['KE', 'news', 'Citizen TV Kenya (video)', yt('UChBQgieUidXV1CmDxSdRm3g')],
  ['KE', 'news', 'NTV Kenya (video)', yt('UCqBJ47FjJcl61fmSbcadAVg')],
  ['KE', 'news', 'KTN News Kenya (video)', yt('UCKVsdeoHExltrWMuK0hOWmg')],
  ['KE', 'entertainment', 'Tuko (video)', yt('UCl6ICaB9meBcSMQ5Zmr446g')],
  ['CM', 'news', 'Équinoxe TV (video)', yt('UCXriNfPc0bkHIp0G9YTwYEw')],
  ['CM', 'news', 'Canal2 International (video)', yt('UCli7mxfNrS0BBtlo5DwCt8Q')],
  ['CM', 'news', 'MMI News (video)', yt('UC71KBjTx2nIxnG9n1GtWa_Q')],
  ['ZA', 'news', 'SABC News (video)', yt('UC8yH-uI81UUtEMDsowQyx1g')],
  ['ZA', 'news', 'eNCA (video)', yt('UCI3RT5PGmdi1KVp9FG_CneA')],
  ['ZA', 'news', 'Newzroom Afrika (video)', yt('UCQMML3hAsx-Mz9j9ZN0tThQ')],
  ['TZ', 'music', 'Diamond Platnumz (video)', yt('UCev-b-xy-p5fHK8x3zJyn1Q')],
  ['AF', 'news', 'Africanews (video)', yt('UC1_E8NeF5QHY2dtdLRBCCLA')],
  ['AF', 'news', 'BBC News Africa (video)', yt('UCvhPRRiwI1_p4OBsY0yz6mg')],
  ['AF', 'news', 'DW Africa (video)', yt('UCRtIFvovmIXu9vQ69Tmcbow')],
  ['WW', 'news', 'BBC News (video)', yt('UC16niRr50-MSBwiO3YDb3RA')],
  ['WW', 'news', 'Al Jazeera English (video)', yt('UCNye-wNBqNL5ZzHSJj3l8Bg')],
  ['WW', 'news', 'CNN (video)', yt('UCupvZG-5ko_eiXAupbDfxWw')],
  ['WW', 'gospel', 'Elevation Worship (video)', yt('UCSf-NCzjwcnXErUBW_qeFvA')],
  ['WW', 'gospel', 'Hillsong Worship (video)', yt('UC4q12NoPNySbVqwpw4iO5Vg')],
  ['WW', 'music', 'Billboard (video)', yt('UCsVcseUYbYjldc-XgcsiEbg')],
  ['WW', 'entertainment', 'Netflix (video)', yt('UCWOA1ZGywLbqmigxE4Qlvuw')],
  ['WW', 'education', 'TED (video)', yt('UCAuUUnT6oDeKwE6v1NGQxug')],
  ['WW', 'education', 'TED-Ed (video)', yt('UCsooa4yRKGN_zEE8iknghZA')],
  ['WW', 'education', 'Kurzgesagt (video)', yt('UCsXVk37bltHxD1rDPwtNM8Q')],
  ['WW', 'education', 'Khan Academy (video)', yt('UC4a-Gbdw7vOaccHmFo40b9g')],
  ['WW', 'sports', 'ESPN (video)', yt('UCiWLfSweyRNmLpgEHekhoAg')],
  ['WW', 'sports', 'BBC Sport (video)', yt('UCW6-BQWFA70Dyyc7ZpZ9Xlg')],
];
export const TREND_KINDS = { article: 'Stories', video: 'Videos', short: 'Shorts' };

const UA = 'Mozilla/5.0 (compatible; RitPostBot/1.0; +https://github.com/SirrJay/ritpost-whatsapp)';
const MAX_AGE_MS = 4 * 86400000;

// ─────────────── feed reading ───────────────
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ocirc: 'ô', ecirc: 'ê', copy: '©', reg: '®', trade: '™' };
export function decodeEntities(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => (n.toLowerCase() in ENT ? ENT[n.toLowerCase()] : m));
}
const safeChar = (n) => (n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '');
export function toText(html, max = 0) {
  let s = decodeEntities(html);
  s = s.replace(/<(script|style|figure|figcaption)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, ' ');
  s = decodeEntities(s).replace(/[ \t\r\f\v]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n').trim();
  s = s.replace(/\s*(The post .+ appeared first on .+\.?|Continue reading.*|Read more.*|\[…\]|\[\.\.\.\])\s*$/i, '').trim();
  if (max && s.length > max) s = `${s.slice(0, max).replace(/\s+\S*$/, '')}…`;
  return s;
}
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function tag(block, name) {
  const m = new RegExp(`<${reEsc(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${reEsc(name)}>`, 'i').exec(block);
  return m ? m[1] : '';
}
function attr(block, tagName, attrName, test) {
  const re = new RegExp(`<${reEsc(tagName)}\\b[^>]*>`, 'gi');
  let m;
  while ((m = re.exec(block))) {
    const a = new RegExp(`\\b${reEsc(attrName)}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(m[0]);
    const v = a ? a[2] ?? a[3] : '';
    if (v && (!test || test(m[0], v))) return decodeEntities(v);
  }
  return '';
}
const isImg = (t, v) => /image|\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(t + v) && !/(feedburner|pixel|1x1|spacer|gravatar|counter\.|\/stat|tracking|doubleclick)/i.test(v);
function absUrl(u, base) {
  if (!u) return '';
  try {
    return new URL(u.startsWith('//') ? `https:${u}` : u, base).toString();
  } catch {
    return '';
  }
}

/** RSS 2.0, RDF/RSS 1.0, Atom and Google Trends → [{ title, summary, url, image, publishedAt, traffic, outlet }] */
export function parseFeed(xml, { url: feedUrl = '', limit = 40 } = {}) {
  const out = [];
  const blocks = String(xml || '').match(/<(item|entry)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi) || [];
  for (const b of blocks.slice(0, limit)) {
    // Google Trends: the search term plus the news stories behind it.
    if (/<ht:news_item>/i.test(b)) {
      const term = toText(tag(b, 'title'));
      const traffic = toText(tag(b, 'ht:approx_traffic'));
      const news = b.match(/<ht:news_item>[\s\S]*?<\/ht:news_item>/gi) || [];
      const first = news[0] || '';
      const url = toText(tag(first, 'ht:news_item_url'));
      if (!url) continue;
      out.push({
        title: toText(tag(first, 'ht:news_item_title')) || term,
        summary: `Trending search: “${term}”${traffic ? ` · ${traffic} searches` : ''}${news.length > 1 ? ` · ${news.length} stories` : ''}`,
        url,
        image: toText(tag(b, 'ht:picture')) || toText(tag(first, 'ht:news_item_picture')),
        publishedAt: Date.parse(toText(tag(b, 'pubDate'))) || Date.now(),
        traffic: Number(traffic.replace(/[^\d]/g, '')) || 0,
        outlet: toText(tag(first, 'ht:news_item_source')),
        term,
      });
      continue;
    }
    const ytId = toText(tag(b, 'yt:videoId'));
    if (/^[\w-]{6,20}$/.test(ytId)) {
      const title = toText(tag(b, 'title'), 220);
      const href = attr(b, 'link', 'href', (t) => /rel\s*=\s*["']alternate["']/i.test(t)) || '';
      const short = /\/shorts\//.test(href);
      if (!title) continue;
      out.push({
        title,
        summary: videoSummary(tag(b, 'media:description')),
        url: short ? `https://www.youtube.com/shorts/${ytId}` : `https://www.youtube.com/watch?v=${ytId}`,
        image: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        publishedAt: Date.parse(toText(tag(b, 'published'))) || Date.now(),
        traffic: 0,
        outlet: toText(tag(tag(b, 'author'), 'name')),
        kind: short ? 'short' : 'video',
        views: Number(attr(b, 'media:statistics', 'views')) || 0,
      });
      continue;
    }
    const title = toText(tag(b, 'title'), 220);
    let link = toText(tag(b, 'feedburner:origLink')) || toText(tag(b, 'link'));
    if (!/^https?:/i.test(link)) link = attr(b, 'link', 'href', (t) => !/rel\s*=\s*["'](self|replies|edit|enclosure)["']/i.test(t)) || '';
    if (!/^https?:/i.test(link)) {
      const g = toText(tag(b, 'guid'));
      if (/^https?:/i.test(g)) link = g;
    }
    if (!title || !link) continue;
    // Only the start of long articles is needed (excerpt and first picture): keeps CPU time low.
    const rawBody = (tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded') || tag(b, 'content')).slice(0, 6000);
    const full = (tag(b, 'content:encoded') || tag(b, 'content') || rawBody).slice(0, 12000);
    const image =
      attr(b, 'media:content', 'url', isImg) ||
      attr(b, 'media:thumbnail', 'url') ||
      attr(b, 'enclosure', 'url', isImg) ||
      attr(b, 'itunes:image', 'href') ||
      attr(decodeEntities(full), 'img', 'src', (t, v) => isImg('image', v)) ||
      attr(decodeEntities(rawBody), 'img', 'src', (t, v) => isImg('image', v));
    const date = toText(tag(b, 'pubDate')) || toText(tag(b, 'published')) || toText(tag(b, 'updated')) || toText(tag(b, 'dc:date'));
    out.push({
      title,
      summary: toText(rawBody, 300),
      url: absUrl(link, feedUrl),
      image: absUrl(image, link || feedUrl),
      publishedAt: Date.parse(date) || Date.now(),
      traffic: 0,
      outlet: '',
    });
  }
  return out;
}

/** A channel's description is mostly links, hashtags and "subscribe": keep the first real sentences. */
export function videoSummary(desc) {
  const lines = toText(desc)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/https?:\/\/|www\.|^#|subscribe|^(follow|watch more|get more|visit|download|join|click|like|share|stream|listen|for more|contact|booking|business enquiries)\b|follow (us|me)|turn on (the )?notification|like and share|instagram|facebook|twitter|tiktok|whatsapp channel|^©|copyright|:\s*$/i.test(l) && (l.match(/#/g) || []).length < 3);
  const s = lines.join(' ').replace(/\s+/g, ' ').trim();
  return s.length > 260 ? `${s.slice(0, 260).replace(/\s+\S*$/, '')}…` : s;
}

async function sha(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

// ─────────────── ranking ───────────────
const STOP = new Set(
  'about after again against also among been before being between both could during each from have having here into just like made make more most much must never news only other over said says should since some such than that their them then there these they this those through under until very what when where which while will with would your year years today week video photos watch live breaking update latest after first last over people mais pour avec dans sont cette leur plus être nous vous elle elles ils'.split(' ')
);
const tokens = (s) =>
  new Set(
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
  );

/** Score = freshness × coverage (how many outlets carry the story) × search interest. */
export function rankItems(items, now = Date.now()) {
  const clusters = [];
  const index = new Map(); // word → clusters whose headline has it (only those are compared)
  // Words in many headlines ("Ghana", "says", "dies") prove nothing: only rarer words link stories.
  const sets = items.map((it) => tokens(it.title));
  const df = new Map();
  for (const tk of sets) for (const w of tk) df.set(w, (df.get(w) || 0) + 1);
  const tooCommon = Math.max(6, items.length * 0.06);
  items.forEach((it, k) => {
    // Videos only group with videos (a video never hides behind an article about the same story).
    const vid = it.kind === 'video' || it.kind === 'short';
    const tk = new Set([...sets[k]].filter((w) => df.get(w) <= tooCommon).map((w) => (vid ? `v:${w}` : w)));
    const common = new Map();
    for (const w of tk) for (const c of index.get(w) || []) common.set(c, (common.get(c) || 0) + 1);
    let best = null;
    let bestSim = 0;
    for (const [c, n] of common) {
      const sim = n / Math.max(1, Math.min(tk.size, c.tk.size));
      if (((n >= 3 && sim >= 0.4) || (n >= 2 && sim >= 0.75)) && sim > bestSim) {
        best = c;
        bestSim = sim;
      }
    }
    if (!best) {
      const c = { tk, items: [it], sources: new Set([it.source_id]) };
      clusters.push(c);
      for (const w of tk) (index.get(w) || index.set(w, []).get(w)).push(c);
    } else {
      best.items.push(it);
      best.sources.add(it.source_id);
    }
  });
  const out = [];
  for (const c of clusters) {
    const coverage = c.sources.size;
    for (const it of c.items) {
      const hours = Math.max(0, (now - it.published_at) / 3600000);
      const fresh = 1 / (1 + hours / 6) ** 1.3;
      const interest = it.traffic ? 1 + Math.log10(it.traffic) / 3 : 1;
      // Videos: views per hour since upload (a fast-rising video is trending).
      const pace = it.views ? 1 + Math.min(0.35, Math.log10(1 + it.views / Math.max(1, hours)) / 10) : 1;
      it.coverage = coverage;
      it.score = fresh * (1 + 0.6 * (coverage - 1)) * interest * pace * (it.image ? 1.08 : 1);
    }
    // One card per story: the best-scored item (with a picture when possible); the others count as coverage.
    c.items.sort((a, b) => b.score - a.score || (b.image ? 1 : 0) - (a.image ? 1 : 0));
    const lead = c.items.find((x) => x.image && x.score >= c.items[0].score * 0.8) || c.items[0];
    lead.also = c.items.filter((x) => x !== lead).slice(0, 4).map((x) => ({ source: x.source_name, url: x.url }));
    out.push(lead);
  }
  // Variety: each further story from the same outlet counts a little less, so one busy channel can't fill the list.
  out.sort((a, b) => b.score - a.score);
  const seen = new Map();
  for (const it of out) {
    const n = seen.get(it.source_id) || 0;
    seen.set(it.source_id, n + 1);
    it.score *= 0.82 ** n;
  }
  return out.sort((a, b) => b.score - a.score);
}

// ─────────────── database ───────────────
export const TREND_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS trend_sources (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL UNIQUE, country TEXT NOT NULL, category TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, last_fetch INTEGER NOT NULL DEFAULT 0, last_ok INTEGER, last_error TEXT NOT NULL DEFAULT '', last_count INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS trend_items (id TEXT PRIMARY KEY, source_id TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', url TEXT NOT NULL, image TEXT NOT NULL DEFAULT '', published_at INTEGER NOT NULL, fetched_at INTEGER NOT NULL, country TEXT NOT NULL, category TEXT NOT NULL, traffic INTEGER NOT NULL DEFAULT 0, outlet TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'article', views INTEGER NOT NULL DEFAULT 0)",
  'CREATE TABLE IF NOT EXISTS trend_meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS trend_items_pub ON trend_items (published_at)',
  'CREATE INDEX IF NOT EXISTS trend_items_cc ON trend_items (country, category, published_at)',
];

export const SEED_LEVEL = 2;
/** First run: every default source. Later versions add their new sources once (sources the owner removed stay removed). */
export async function seedSources(db) {
  const n = (await db.prepare('SELECT COUNT(*) AS n FROM trend_sources').first())?.n || 0;
  let level = 0;
  try {
    level = Number((await db.prepare("SELECT v FROM trend_meta WHERE k = 'seed'").first())?.v) || 0;
  } catch {
    level = 0;
  }
  if (n && !level) level = 1; // a 2.7 server: its sources came from level 1
  if (level >= SEED_LEVEL) return 0;
  const list = [...(level < 1 ? DEFAULT_SOURCES : []), ...(level < 2 ? VIDEO_SOURCES : [])];
  const now = Date.now();
  const st = await Promise.all(list.map(async ([country, category, name, url]) => db.prepare('INSERT OR IGNORE INTO trend_sources (id, name, url, country, category, enabled, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').bind(`s${await sha(url)}`.slice(0, 13), name, url, country, category, now)));
  st.push(db.prepare("INSERT OR REPLACE INTO trend_meta (k, v) VALUES ('seed', ?)").bind(String(SEED_LEVEL)));
  for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
  return list.length;
}

/** Fetch one feed; returns parsed items or throws a short, readable error. */
export async function fetchFeed(doFetch, url) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
  try {
    const r = await doFetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8' }, redirect: 'follow', signal: ctrl?.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const text = await r.text();
    if (text.length > 6_000_000) throw new Error('Feed too large');
    const items = parseFeed(text, { url: r.url || url });
    if (!items.length) throw new Error(/<html/i.test(text.slice(0, 500)) ? 'Not a feed (a web page came back)' : 'No stories in the feed');
    return items;
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'Timed out' : String(e.message || e).slice(0, 120));
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Refresh the sources that waited longest (or the given ones). */
export async function refreshSources(db, doFetch, { batch = 8, ids = null } = {}) {
  const now = Date.now();
  const { results: sources } = ids
    ? await db.prepare(`SELECT * FROM trend_sources WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()
    : await db.prepare('SELECT * FROM trend_sources WHERE enabled = 1 ORDER BY last_fetch ASC LIMIT ?').bind(batch).all();
  const report = [];
  await Promise.all(
    (sources || []).map(async (s) => {
      try {
        const items = (await fetchFeed(doFetch, s.url)).filter((i) => now - i.publishedAt < MAX_AGE_MS && i.publishedAt <= now + 3600000);
        const st = [];
        for (const it of items.slice(0, 30)) {
          st.push(
            db
              .prepare(
                'INSERT INTO trend_items (id, source_id, title, summary, url, image, published_at, fetched_at, country, category, traffic, outlet, kind, views) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET title = excluded.title, summary = excluded.summary, image = CASE WHEN excluded.image != \'\' THEN excluded.image ELSE trend_items.image END, fetched_at = excluded.fetched_at, traffic = excluded.traffic, kind = excluded.kind, views = excluded.views'
              )
              .bind(await sha(it.url), s.id, it.title, it.summary, it.url, it.image || '', Math.min(it.publishedAt, now), now, s.country, s.category, it.traffic || 0, it.outlet || '', it.kind || 'article', it.views || 0)
          );
        }
        st.push(db.prepare("UPDATE trend_sources SET last_fetch = ?, last_ok = ?, last_error = '', last_count = ? WHERE id = ?").bind(now, now, items.length, s.id));
        for (let i = 0; i < st.length; i += 40) await db.batch(st.slice(i, i + 40));
        report.push({ id: s.id, name: s.name, ok: true, count: items.length });
      } catch (e) {
        await db.prepare('UPDATE trend_sources SET last_fetch = ?, last_error = ? WHERE id = ?').bind(now, e.message, s.id).run();
        report.push({ id: s.id, name: s.name, ok: false, error: e.message });
      }
    })
  );
  return report;
}

/** Stories for a region/category, ranked. country: a code, 'AFRICA' (all African), 'WW' or ''. */
export async function queryTrends(db, { country = '', category = '', q = '', pictures = false, kind = '', limit = 60 } = {}) {
  const now = Date.now();
  const where = ['i.published_at > ?'];
  const args = [now - 3 * 86400000];
  if (country === 'AFRICA') where.push("i.country != 'WW'");
  else if (country) {
    where.push('i.country = ?');
    args.push(country);
  }
  if (category) {
    where.push('i.category = ?');
    args.push(category);
  }
  if (pictures) where.push("i.image != ''");
  if (kind === 'video') where.push("i.kind IN ('video', 'short')");
  else if (kind === 'short' || kind === 'article') {
    where.push('i.kind = ?');
    args.push(kind);
  }
  if (q) {
    where.push('(i.title LIKE ? OR i.summary LIKE ?)');
    args.push(`%${q}%`, `%${q}%`);
  }
  const { results } = await db
    .prepare(`SELECT i.*, s.name AS source_name FROM trend_items i JOIN trend_sources s ON s.id = i.source_id WHERE s.enabled = 1 AND ${where.join(' AND ')} ORDER BY i.published_at DESC LIMIT 400`)
    .bind(...args)
    .all();
  const ranked = rankItems(results || [], now);
  return (kind ? ranked : mixKinds(ranked)).slice(0, limit);
}

/** “All”: mostly stories, with a video after every two stories (while both last). */
export function mixKinds(ranked) {
  const arts = ranked.filter((i) => i.kind !== 'video' && i.kind !== 'short');
  const vids = ranked.filter((i) => i.kind === 'video' || i.kind === 'short');
  if (!arts.length || !vids.length) return ranked;
  const out = [];
  let a = 0;
  let v = 0;
  while (a < arts.length || v < vids.length) {
    for (let k = 0; k < 2 && a < arts.length; k++) out.push(arts[a++]);
    if (v < vids.length) out.push(vids[v++]);
    if (a >= arts.length) while (v < vids.length) out.push(vids[v++]);
  }
  return out;
}

export const publicItem = (it) => ({
  id: it.id,
  title: it.title,
  summary: it.summary,
  url: it.url,
  image: it.image || '',
  source: it.outlet || it.source_name || '',
  feed: it.source_name || '',
  country: it.country,
  category: it.category,
  publishedAt: it.published_at,
  coverage: it.coverage || 1,
  traffic: it.traffic || 0,
  kind: it.kind || 'article',
  views: it.views || 0,
  also: it.also || [],
});
