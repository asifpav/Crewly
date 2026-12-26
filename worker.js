// Crewly share-preview Worker.
// Only paths that start with /s/ run this code. Everything else is served straight from the static site.
// /s/u/<profile id> and /s/p/<project id> return the normal page with preview tags filled in.
// People are sent on to the normal page (/#u-... or /#p-...) in the same instant.
const SB = 'https://skewpbbqyaunsdnouvuc.supabase.co';
const KEY = 'sb_publishable_D_Wmmiia7stWqxMSUxI5ug_K_wJxFJ_'; // public key, same one the website uses
const ORIGIN = 'https://crewly.co.in';
const DEF_IMG = ORIGIN + '/crewly-og-image-1200x630.png';
const RN = { Acting: 'Actor', Direction: 'Director', Cinematography: 'Cinematographer', Editing: 'Editor', 'Sound design': 'Sound designer', Screenwriting: 'Screenwriter', Music: 'Music composer', Photography: 'Photographer', Writing: 'Writer' };
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

async function preview(kind, id) {
  try {
    const r = await fetch(SB + '/rest/v1/rpc/share_preview', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, rid: id })
    });
    return r.ok ? await r.json() : null;
  } catch (_) { return null; }
}

export function buildMeta(kind, id, d) {
  let title = 'Crewly – find your crew';
  let desc = 'Find directors, cinematographers, actors, editors and every creative you need, then plan, shoot and finish the film together. Free for every maker.';
  let img = DEF_IMG, card = 'summary_large_image';
  if (d && kind === 'u' && d.name) {
    title = clip(d.name, 70) + (d.headline ? ' · ' + clip(d.headline, 60) : '') + ' on Crewly';
    desc = clip((d.headline ? d.headline + '. ' : '') + (d.location ? d.location + '. ' : '') + 'See their profile and work, and connect on Crewly, the free place to find film and creative collaborators.', 200);
    if (d.photo && /^https:\/\//.test(d.photo)) { img = d.photo; card = 'summary'; }
  } else if (d && kind === 'p' && d.title) {
    const roles = (d.roles || []).map(t => RN[t] || t).filter((v, i, a) => a.indexOf(v) === i).slice(0, 4);
    title = clip(d.title, 80) + ' · ' + (d.kind || 'Project') + ' on Crewly';
    desc = clip((roles.length ? 'Open roles: ' + roles.join(', ') + '. ' : '') + (d.location ? d.location + '. ' : '') + 'Join the crew on Crewly. It is free.', 200);
  }
  return { title, desc, img, card, url: ORIGIN + '/s/' + kind + '/' + id, go: '/#' + kind + '-' + id };
}

export function render(html, m) {
  const t = esc(m.title), d = esc(m.desc), i = esc(m.img), u = esc(m.url);
  const set = (h, re, v) => h.replace(re, v);
  html = set(html, /<title>[^<]*<\/title>/, '<title>' + t + '</title>');
  html = set(html, /<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + t + '">');
  html = set(html, /<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + d + '"><meta name="description" content="' + d + '"><meta name="twitter:title" content="' + t + '"><meta name="twitter:description" content="' + d + '">');
  html = set(html, /<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + u + '">');
  html = set(html, /<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + i + '">');
  html = set(html, /<meta name="twitter:card" content="[^"]*">/, '<meta name="twitter:card" content="' + m.card + '">');
  html = set(html, /<meta name="twitter:image" content="[^"]*">/, '<meta name="twitter:image" content="' + i + '">');
  // base href keeps ./ links working; the script sends people to the normal page at once
  return html.replace('<head>', '<head><base href="/"><script>location.replace(' + JSON.stringify(m.go) + ')</script>');
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const m = /^\/s\/(u|p)\/([A-Za-z0-9-]{1,40})\/?$/.exec(u.pathname);
    if (!m) return env.ASSETS.fetch(req);
    const kind = m[1], id = m[2];
    const ok = kind === 'u' ? /^[0-9a-f-]{36}$/i.test(id) : /^\d{1,12}$/.test(id);
    const data = ok ? await preview(kind, id) : null;
    const base = await env.ASSETS.fetch(new Request(ORIGIN + '/', { headers: { Accept: 'text/html' } }));
    const html = render(await base.text(), buildMeta(kind, ok ? id : 'x', data));
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  }
};
