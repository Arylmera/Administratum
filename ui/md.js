// A small Markdown subset for GitHub issue bodies, comments and archive files: untrusted text written by agents and people,
// drawn inside the app's own page, so this is a security boundary. The whole input is HTML-escaped FIRST; every later step
// works on that escaped text and only adds tags this file writes itself, so no step can produce a tag from the input.
// Links become <a href data-open> only for https://github.com/<repo>/… with a path open_target (mailbox.rs) accepts; anything else shows its text.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => s.replace(/[&<>"']/g, c => ESC[c]);
const MARK = '\u0000'; // stored-fragment marker; stripped from the input so the text cannot forge one

// A link target passes only as https://github.com/<repo>/… (repo compared case-insensitively, as GitHub does), with no quote,
// angle bracket, whitespace or backslash, a path of open_target's characters and no '.' or '..' segment. `u` is escaped text: a quote or angle bracket from the input is
// an entity there, so those are refused by entity; only &amp; is undone for the comparison.
const REPO = /^[A-Za-z0-9-]+\/(?!\.\.?$)[A-Za-z0-9._-]+$/;
// ASCII-only fold: toLowerCase maps U+212A (Kelvin sign) to k, which would let a foreign path match the repo
const fold = s => s.replace(/[A-Z]/g, c => String.fromCharCode(c.charCodeAt(0) + 32));
const urlOk = (u, repo) => {
  if (typeof repo !== 'string' || !REPO.test(repo)) return false; // a repo that is not owner/name opens no link at all
  if (/&(?:quot|#39|lt|gt);/.test(u)) return false;
  const raw = u.replace(/&amp;/g, '&');
  if (/[^\x21-\x7e]|["'<>\x5c]/.test(raw)) return false; // printable ASCII only: no space, control or non-ASCII character
  // the path (before ? or #) holds only what mailbox.rs open_target accepts, so no drawn link is one the backend refuses
  const path = raw.split(/[?#]/)[0];
  if (!/^[A-Za-z0-9._~/:-]*$/.test(path)) return false;
  const prefix = `https://github.com/${repo}/`;
  if (fold(path.slice(0, prefix.length)) !== fold(prefix)) return false;
  if (path.slice(prefix.length).split('/').some(seg => seg === '.' || seg === '..')) return false;
  // and, as before, no '..' segment in the query or fragment either (plain or %2e-encoded)
  return !raw.slice(prefix.length).split(/[/?#]/).some(seg => /^(?:\.|%2e){2}$/i.test(seg));
};

const LONG = 10000; // a longer line is shown as plain escaped text, so no inline pattern can rescan it
const inline = (s, repo) => {
  if (s.length > LONG) return s;
  const store = [];
  const keep = html => MARK + (store.push(html) - 1) + MARK;
  // the {1,500} bounds: a span over 500 chars stays plain text, and link text cannot hold '['; no failed start rescans the line
  s = s.replace(/`([^`\n]{1,500})`/g, (_, c) => keep(`<code>${c}</code>`));
  s = s.replace(/\[([^[\]\n]{1,500})\]\(((?:[^()\s]|\([^()\s]*\))*)\)/g, (_, text, url) =>
    keep(urlOk(url, repo) ? `<a href="${url}" data-open>${text}</a>` : text));
  s = s.replace(/\*\*(?!\s)([^\n]{1,500}?)(?<!\s)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*(?!\s)([^\n]{1,500}?)(?<!\s)\*/g, '<em>$1</em>');
  // fragments may hold earlier fragments (code inside link text), so resolve until none is left
  const back = new RegExp(MARK + '([0-9]+)' + MARK, 'g');
  for (let i = 0; i <= store.length && back.test(s); i++) { back.lastIndex = 0; s = s.replace(back, (_, n) => store[n]); back.lastIndex = 0; }
  return s;
};

export const renderMd = (text, repo) => {
  const lines = esc(String(text ?? '').replaceAll(MARK, '').replace(/\r\n?/g, '\n')).split('\n');
  const out = [];
  let para = [], list = null, fence = null;
  const endPara = () => { if (para.length) out.push(`<p>${para.map(l => inline(l, repo)).join('<br>')}</p>`); para = []; };
  // a list keeps its items' text until it ends, so a wrapped item's next line can join it
  const endList = () => { if (list) out.push(`<${list.tag}>${list.items.map(i => `<li>${inline(i, repo)}</li>`).join('')}</${list.tag}>`); list = null; };
  for (const line of lines) {
    if (fence) {
      if (/^\s*```/.test(line)) { out.push(`<pre><code>${fence.join('\n')}</code></pre>`); fence = null; } else fence.push(line);
      continue;
    }
    let m;
    if (/^\s*```/.test(line)) { endPara(); endList(); fence = []; }
    else if (!line.trim()) { endPara(); endList(); }
    else if ((m = /^(#{1,3}) +(.*)$/.exec(line))) { endPara(); endList(); out.push(`<h${m[1].length}>${inline(m[2], repo)}</h${m[1].length}>`); }
    else if ((m = /^\s*(?:([-*])|\d+\.) +(.*)$/.exec(line))) {
      endPara();
      const tag = m[1] ? 'ul' : 'ol';
      if (list && list.tag !== tag) endList();
      (list ??= { tag, items: [] }).items.push(m[2]);
    } else if (list && /^\s/.test(line)) list.items[list.items.length - 1] += ` ${line.trim()}`; // a wrapped item
    else { endList(); para.push(line); }
  }
  if (fence) out.push(`<pre><code>${fence.join('\n')}</code></pre>`);
  endPara(); endList();
  return out.join('');
};
