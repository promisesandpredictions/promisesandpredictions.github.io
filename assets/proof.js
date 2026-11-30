/**
 * Public proof page. Calls public.entry_proof with the publishable key.
 * Renders only the columns that RPC returns — never a username or author.
 * User-supplied text is assigned with textContent only (never innerHTML).
 *
 * The same script runs the verify pages (/v/p/ and /v/r/): it shows the
 * entry, the public verification tally (rpc promise_verification_tally /
 * prediction_verification_tally: counts only, never who verified) and an
 * Open in app button. On /p/ and /r/ it adds a "Verify this" button.
 */
(function () {
  'use strict';

  // Seen by the inline fallback in each page: the script parsed and started.
  window.__papProofStarted = true;

  /*
   * Browser support: written for ES2017 and the DOM/Intl APIs of Chrome 61+
   * (old Samsung Internet / Android WebView included). Do not use
   * replaceChildren, optional chaining, ??, AbortSignal.timeout or
   * Intl timeZoneName 'shortOffset' here: older phones throw on them and the
   * page would stay on "Checking this record…".
   */
  const REQUEST_TIMEOUT_MS = 12000;
  const WATCHDOG_MS = 20000;

  const SUPABASE_URL = 'https://sycdxxcdnwgizdyvvnzd.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_q8SRgH_BWiV2FNoJmAAFBA_-Ih9bX6T';

  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const CONDITION_LABELS = {
    will: 'will',
    wont: "won't",
    is: 'is',
    isnt: "isn't",
    loves: 'loves',
    hates: 'hates',
    promise_that: 'promise that',
    love: 'love',
    hate: 'hate',
  };
  const FORBIDS_DATE = new Set(['loves', 'hates', 'love', 'hate']);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const MOCK_ID_VERIFIED = '00000000-0000-4000-8000-000000000001';
  const MOCK_ID_MISSING = '00000000-0000-4000-8000-00000000ffff';

  const MOCK_VERIFIED = {
    id: MOCK_ID_VERIFIED,
    is_posted: true,
    posted_at: '2026-11-20T14:35:12+11:00',
    posted_platforms: ['facebook', 'x'],
    type: 'prediction',
    created_at: '2026-11-20T14:32:00+11:00',
    came_true: 2,
    subject: 'This demonstration',
    condition: 'will',
    body: 'show that the prediction was recorded before the event',
    point_in_time: 'on',
    date: '2027-11-01',
  };

  const MOCK_MISSING = {
    id: MOCK_ID_MISSING,
    is_posted: false,
    posted_at: null,
    posted_platforms: [],
    type: null,
    created_at: null,
    came_true: null,
    subject: null,
    condition: null,
    body: null,
    point_in_time: null,
    date: null,
  };

  const SVG = {
    verified: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1.1 14.3-3.7-3.7 1.4-1.4 2.3 2.3 5.1-5.1 1.4 1.4-6.5 6.5z"/></svg>',
    missing: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z"/></svg>',
    handshake: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 8.3c-.3-.3-.7-.4-1.1-.3L11 9.2 7.9 6H11V4H5.5C4.1 4 3 5.1 3 6.5S4.1 9 5.5 9H6l4.2 4.2c.4.4 1 .4 1.4 0l1.6-1.6 2.3-1.1c.8-.4 1.1-1.4.7-2.2h.4zm4.5 2.2h-1.4l-3.5 1.7-1.1 1.1 1.8 1.8c.6.6.6 1.5 0 2.1l-3.2 3.2c-.6.6-1.5.6-2.1 0l-1.6-1.6-1.1 1.1 2.2 2.2c1.4 1.4 3.6 1.4 5 0l3.5-3.5c1-1 1.3-2.4.8-3.7.8-.3 1.3-1.1 1.3-2V10.5c0-.3-.2-.5-.5-.5zM6.8 15.7l-1.6-1.6c-.6-.6-.6-1.5 0-2.1l.9-.9L4.6 9.6c-1 1-1.3 2.5-.7 3.8-.9.3-1.5 1.1-1.5 2.1v1.6c0 .3.2.5.5.5H4.3l2.1 2.1 1.1-1.1-1.7-1.9z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M22 12.07C22 6.5 17.52 2 12 2S2 6.5 2 12.07C2 17.09 5.66 21.24 10.44 22v-7.01H7.9v-2.92h2.54V9.85c0-2.51 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.87h2.78l-.44 2.92h-2.34V22C18.34 21.24 22 17.09 22 12.07z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.2 3h3l-6.6 7.5L21 21h-5.6l-4.4-5.8L6.4 21H3.3l7-8L3 3h5.7l4 5.3L17.2 3zm-1 16.2h1.7L7.9 4.7H6.1l10.1 14.5z"/></svg>',
  };

  const SITE_ORIGIN = 'https://promisesandpredictions.github.io';
  const APP_PACKAGE = 'com.promisesandpredictions.promises_and_predictions';
  const VERIFY_MODE = /^\/v\/(p|r)(\/|$)/.test(location.pathname);

  const MOCK_TALLY = { prediction: { right_count: 3, wrong_count: 1, too_early: 2, total: 6 },
                       promise: { kept: 4, broken: 1, too_early: 1, total: 6 } };

  /** /v/p/<id> for promises, /v/r/<id> for predictions. */
  function verifyPath(type, id) {
    return '/v/' + (type === 'promise' ? 'p' : 'r') + '/' + encodeURIComponent(id);
  }

  /**
   * Opens the app's Verify screen. On Android an intent:// link starts the
   * app directly (falls back to /get/ when it is not installed); elsewhere
   * the https App Link is used.
   */
  function openInAppHref(type, id) {
    const path = verifyPath(type, id);
    if (/Android/i.test(navigator.userAgent || '')) {
      return 'intent://promisesandpredictions.github.io' + path +
        '#Intent;scheme=https;package=' + APP_PACKAGE +
        ';S.browser_fallback_url=' + encodeURIComponent(SITE_ORIGIN + '/get/') + ';end';
    }
    return SITE_ORIGIN + path;
  }

  async function fetchTally(type, id) {
    if (mockMode() === 'verified') return MOCK_TALLY[type] || null;
    const fn = type === 'promise' ? 'promise_verification_tally' : 'prediction_verification_tally';
    const data = await rpc(fn, { p_entry_id: id });
    return Array.isArray(data) ? (data[0] || null) : data;
  }

  /** Counts only (no names, no comments). */
  function renderTally(type, tally) {
    const isPromise = type === 'promise';
    const article = el('article', { class: 'card tally-card', attrs: { style: 'margin-top: 16px;' } });
    const top = el('div', { class: 'card-top' });
    const chip = el('div', { class: 'type-chip' + (isPromise ? ' promise' : '') });
    chip.appendChild(icon(isPromise ? SVG.handshake : SVG.sparkle));
    chip.appendChild(el('span', { text: isPromise ? 'Promise verifications' : 'Prediction verifications' }));
    top.appendChild(chip);
    article.appendChild(top);
    const rows = isPromise
      ? [['Kept', 'kept'], ['Broken', 'broken'], ['Too early to tell', 'too_early']]
      : [['Came true', 'right_count'], ['Wrong', 'wrong_count'], ['Too early to tell', 'too_early']];
    const meta = el('div', { class: 'meta' });
    if (!tally) {
      meta.appendChild(el('p', { class: 'missing-copy', text: 'Verification counts are not available right now.' }));
    } else {
      rows.forEach(function (r) {
        const row = el('div', { class: 'meta-row' });
        row.appendChild(el('span', { class: 'k', text: r[0] }));
        row.appendChild(el('span', { class: 'v', text: String(Number(tally[r[1]] || 0)) }));
        meta.appendChild(row);
      });
      const total = Number(tally.total || 0);
      meta.appendChild(el('p', { class: 'hint', text: total === 0
        ? 'No one has verified this yet. Open it in the app to be the first.'
        : (total === 1 ? '1 person has' : total + ' people have') + ' verified this in the app. Verifiers are not named.' }));
    }
    article.appendChild(meta);
    return article;
  }

  /** Proof pages: "Verify this" + Get the app. Verify pages: Open in app + Get the app. */
  function setActions(row, id) {
    const actions = document.getElementById('actions');
    if (!actions) return;
    const posted = row && (row.is_posted === true || row.is_posted === 'true') && row.type;
    const nodes = [];
    if (posted && VERIFY_MODE) {
      nodes.push(el('a', { class: 'btn', href: openInAppHref(row.type, id), id: 'open-in-app', text: 'Open in app to verify' }));
      nodes.push(el('a', { class: 'btn-secondary', href: '/get/', text: 'Get the app' }));
      nodes.push(el('a', { class: 'btn-secondary', href: '/' + (row.type === 'promise' ? 'p' : 'r') + '/?id=' + encodeURIComponent(id), text: 'View proof' }));
    } else if (posted) {
      nodes.push(el('a', { class: 'btn', href: verifyPath(row.type, id), id: 'verify-this', text: 'Verify this' }));
      nodes.push(el('a', { class: 'btn-secondary', href: '/get/', text: 'Get the app' }));
    } else {
      nodes.push(el('a', { class: 'btn', href: '/get/', text: 'Get the app' }));
    }
    clearChildren(actions);
    nodes.forEach(function (n) { actions.appendChild(n); });
  }

  function isUuid(value) {
    return typeof value === 'string' && UUID_RE.test(value.trim());
  }

  function el(tag, attrs) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        const val = attrs[key];
        if (val == null || val === false) return;
        if (key === 'class') node.className = val;
        else if (key === 'text') node.textContent = val;
        else if (key === 'html') node.innerHTML = val; // static markup only
        else if (key === 'attrs') {
          Object.keys(val).forEach(function (a) { node.setAttribute(a, val[a]); });
        } else node.setAttribute(key, val === true ? '' : val);
      });
    }
    for (let i = 2; i < arguments.length; i++) {
      const child = arguments[i];
      if (child == null) continue;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  function icon(svg, className) {
    const wrap = el('span', { class: className || '', html: svg });
    return wrap;
  }

  function parseInstant(value) {
    if (!value) return null;
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  /** Date parts via Intl; {} when this browser's Intl cannot do it. */
  function partsFor(date, timeZone, options) {
    const map = {};
    try {
      const opts = Object.assign({}, options);
      if (timeZone) opts.timeZone = timeZone;
      const fmt = new Intl.DateTimeFormat(undefined, opts);
      if (typeof fmt.formatToParts !== 'function') return map;
      fmt.formatToParts(date).forEach(function (p) { map[p.type] = p.value; });
    } catch (e) { /* unsupported option or Intl: caller falls back */ }
    return map;
  }

  function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }

  /** Viewer's UTC offset, e.g. "UTC+11" or "UTC+5:30" (no Intl needed). */
  function utcOffsetLabel(date) {
    const mins = -date.getTimezoneOffset();
    const sign = mins < 0 ? '-' : '+';
    const abs = Math.abs(mins);
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    return 'UTC' + sign + h + (m ? ':' + pad(m) : '');
  }

  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

  /** Local time for the viewer, plus a UTC line. */
  function formatRecorded(value) {
    const d = parseInstant(value);
    if (!d) return null;
    const local = partsFor(d, undefined, {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true,
      timeZoneName: 'short',
    });
    const utc = partsFor(d, 'UTC', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: 'numeric', minute: '2-digit', hourCycle: 'h23',
      timeZoneName: 'short',
    });
    const offset = utcOffsetLabel(d);
    if (!local.day || !local.hour || !utc.day || !utc.hour) {
      // Intl missing or limited: plain numeric fallback.
      const h12 = d.getHours() % 12 || 12;
      const lt = h12 + ':' + pad(d.getMinutes()) + (d.getHours() < 12 ? ' am' : ' pm');
      return {
        headline: d.getDate() + ' ' + MONTH_NAMES[d.getMonth()] + ' ' + d.getFullYear(),
        time: lt + ' ' + offset,
        short: lt + ' ' + offset,
        utc: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ' UTC on ' +
          d.getUTCDate() + ' ' + MONTH_NAMES[d.getUTCMonth()] + ' ' + d.getUTCFullYear(),
      };
    }
    const period = local.dayPeriod ? ' ' + local.dayPeriod.toLowerCase() : '';
    const localTime = local.hour + ':' + local.minute + period;
    const zone = local.timeZoneName || '';
    const namedZone = zone && !/^(GMT|UTC)[+\-−]/.test(zone);
    const time = namedZone ? (localTime + ' ' + zone + ' (' + offset + ')') : (localTime + ' ' + offset);
    const short = namedZone ? (localTime + ' ' + zone) : (localTime + ' ' + offset);
    const utcHour = pad(Number(utc.hour));
    return {
      headline: (local.day + ' ' + local.month + ' ' + local.year).trim(),
      time: time.trim(),
      short: short.trim(),
      utc: utcHour + ':' + utc.minute + ' UTC on ' + (utc.day + ' ' + utc.month + ' ' + utc.year).trim(),
    };
  }

  function formatEntryDate(isoDate) {
    if (!isoDate) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate));
    if (!m) return String(isoDate);
    return m[3] + '-' + MONTHS[Number(m[2]) - 1] + '-' + m[1];
  }

  function conditionLabel(code) {
    if (!code) return '';
    const key = String(code).trim().toLowerCase().replace(/'/g, '').replace(/ /g, '_');
    return CONDITION_LABELS[key] || String(code);
  }

  /** Anonymous rendering, matching the app's EntryRenderer (no username). */
  function entryParts(row) {
    const cond = (row.condition || '').toLowerCase();
    const body = (row.body || '').trim();
    let text;
    if (row.type === 'promise') {
      if (cond === 'promise_that' || cond === 'promise that') {
        text = 'I promise that ' + body;
      } else {
        text = 'I swear that I ' + conditionLabel(cond) + ' ' + body;
      }
    } else {
      const subject = (row.subject || '').trim();
      text = (subject + ' ' + conditionLabel(cond) + ' ' + body).trim();
    }
    let datePhrase = '';
    if (row.point_in_time && row.date && !FORBIDS_DATE.has(cond)) {
      datePhrase = row.point_in_time + ' ' + formatEntryDate(row.date);
    }
    return { text: text, datePhrase: datePhrase };
  }

  function platformLabel(p) {
    if (p === 'facebook') return 'Facebook';
    if (p === 'x') return 'X';
    return p;
  }

  function extractEntryId() {
    const params = new URLSearchParams(location.search);
    if (params.get('id')) return params.get('id').trim();
    const parts = location.pathname.replace(/\/+$/, '').split('/');
    for (let i = 0; i < parts.length; i++) {
      if ((parts[i] === 'p' || parts[i] === 'r') && parts[i + 1]) return parts[i + 1];
    }
    return null;
  }

  function mockMode() {
    const mock = (new URLSearchParams(location.search).get('mock') || '').toLowerCase();
    if (mock === 'not-found' || mock === 'missing' || mock === 'notfound') return 'not-found';
    if (mock === 'verified' || mock === '1' || mock === 'true') return 'verified';
    return null;
  }

  /**
   * POSTs JSON to a Supabase RPC with the publishable key. Always settles:
   * rejects on network/CORS errors, non-2xx answers and after
   * REQUEST_TIMEOUT_MS. Uses XMLHttpRequest when fetch is missing.
   */
  function rpc(fn, body) {
    const url = SUPABASE_URL + '/rest/v1/rpc/' + fn;
    const payload = JSON.stringify(body);
    const headers = {
      apikey: SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    return new Promise(function (resolve, reject) {
      let done = false;
      function finish(ok, value) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        (ok ? resolve : reject)(value);
      }
      let abort = null;
      const timer = setTimeout(function () {
        if (abort) { try { abort(); } catch (e) { /* ignore */ } }
        finish(false, new Error('timeout'));
      }, REQUEST_TIMEOUT_MS);

      if (typeof window.fetch === 'function') {
        const opts = { method: 'POST', headers: headers, body: payload, cache: 'no-store' };
        if (typeof window.AbortController === 'function') {
          const ctrl = new AbortController();
          opts.signal = ctrl.signal;
          abort = function () { ctrl.abort(); };
        }
        window.fetch(url, opts).then(function (res) {
          if (!res.ok) {
            const err = new Error('HTTP ' + res.status);
            err.status = res.status;
            throw err;
          }
          return res.json();
        }).then(function (data) { finish(true, data); }, function (err) { finish(false, err); });
      } else {
        const xhr = new XMLHttpRequest();
        abort = function () { xhr.abort(); };
        xhr.open('POST', url, true);
        Object.keys(headers).forEach(function (k) { xhr.setRequestHeader(k, headers[k]); });
        xhr.onload = function () {
          if (xhr.status < 200 || xhr.status >= 300) { finish(false, new Error('HTTP ' + xhr.status)); return; }
          try { finish(true, JSON.parse(xhr.responseText)); } catch (e) { finish(false, e); }
        };
        xhr.onerror = function () { finish(false, new Error('network')); };
        xhr.send(payload);
      }
    });
  }

  async function fetchEntryProof(id) {
    const data = await rpc('entry_proof', { p_entry_id: id });
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return { id: id, is_posted: false };
    return row;
  }

  function renderVerified(row) {
    const isPromise = row.type === 'promise';
    const recorded = formatRecorded(row.created_at);
    const posted = formatRecorded(row.posted_at);
    const platforms = Array.isArray(row.posted_platforms) ? row.posted_platforms : [];
    const parts = entryParts(row);

    const article = el('article', { class: 'card' });
    const top = el('div', { class: 'card-top' });
    const badge = el('div', { class: 'badge badge-verified' });
    badge.appendChild(icon(SVG.verified));
    badge.appendChild(el('span', { text: 'Verified' }));
    const chip = el('div', { class: 'type-chip' + (isPromise ? ' promise' : '') });
    chip.appendChild(icon(isPromise ? SVG.handshake : SVG.sparkle));
    chip.appendChild(el('span', { text: isPromise ? 'Promise' : 'Prediction' }));
    top.appendChild(badge);
    top.appendChild(chip);
    article.appendChild(top);

    const entry = el('p', { class: 'entry-text' });
    entry.appendChild(document.createTextNode(parts.text));
    if (parts.datePhrase) {
      entry.appendChild(document.createTextNode(' '));
      entry.appendChild(el('span', { class: 'nowrap', text: parts.datePhrase }));
    }
    article.appendChild(entry);

    const timing = el('div', { class: 'timing' });
    timing.appendChild(el('p', { class: 'label', text: 'Recorded' }));
    timing.appendChild(el('p', { class: 'date', text: recorded ? recorded.headline : 'Unknown' }));
    if (recorded) {
      timing.appendChild(el('p', { class: 'time', text: recorded.time }));
      timing.appendChild(el('p', { class: 'utc', text: recorded.utc }));
    }
    timing.appendChild(el('p', { class: 'hint', text: 'This is the time the entry was first saved — the proof that it existed before later events. Times are shown in your local time zone, and in UTC.' }));
    article.appendChild(timing);

    const meta = el('div', { class: 'meta' });
    const postedRow = el('div', { class: 'meta-row' });
    postedRow.appendChild(el('span', { class: 'k', text: 'Posted status' }));
    const postedVal = el('span', { class: 'v' });
    if (posted) {
      postedVal.appendChild(document.createTextNode('Posted · ' + posted.headline + ', '));
      postedVal.appendChild(el('span', { class: 'nowrap', text: posted.short }));
    } else {
      postedVal.textContent = 'Posted';
    }
    postedRow.appendChild(postedVal);
    meta.appendChild(postedRow);

    const platRow = el('div', { class: 'meta-row' });
    platRow.appendChild(el('span', { class: 'k', text: 'Platforms' }));
    if (platforms.length) {
      const list = el('div', { class: 'platforms' });
      platforms.forEach(function (p) {
        const chipP = el('span', { class: 'platform' });
        const svg = p === 'facebook' ? SVG.facebook : p === 'x' ? SVG.x : '';
        if (svg) chipP.appendChild(icon(svg));
        chipP.appendChild(document.createTextNode(platformLabel(p)));
        list.appendChild(chipP);
      });
      platRow.appendChild(list);
    } else {
      platRow.appendChild(el('span', { class: 'v', text: 'None recorded' }));
    }
    meta.appendChild(platRow);

    if (row.came_true !== null && row.came_true !== undefined) {
      const n = Number(row.came_true);
      const came = el('div', { class: 'meta-row' });
      came.appendChild(el('span', { class: 'k', text: 'Came true' }));
      came.appendChild(el('span', { class: 'v', text: n === 1 ? 'Marked 1 time' : 'Marked ' + n + ' times' }));
      meta.appendChild(came);
    }
    article.appendChild(meta);
    return article;
  }

  function renderMissing(kind) {
    const article = el('article', { class: 'card' });
    const badge = el('div', { class: 'badge badge-missing' });
    badge.appendChild(icon(SVG.missing));
    badge.appendChild(el('span', { text: kind === 'invalid' ? 'Invalid link' : 'Not verified' }));
    article.appendChild(badge);
    if (kind === 'invalid') {
      article.appendChild(el('h2', { class: 'missing-title', text: 'This is not a valid proof address' }));
      article.appendChild(el('p', { class: 'missing-copy', text: 'A proof link needs a valid entry id. Check the link and try again, or open it from the post it came from.' }));
    } else if (kind === 'none') {
      article.appendChild(el('h2', { class: 'missing-title', text: 'No entry was specified' }));
      article.appendChild(el('p', { class: 'missing-copy', text: 'This page checks a single promise or prediction. Open it from a proof link that includes an entry id.' }));
    } else {
      article.appendChild(el('h2', { class: 'missing-title', text: 'Not found / no longer posted' }));
      article.appendChild(el('p', { class: 'missing-copy', text: 'This entry is not in the system, or its posted status has been cleared. It cannot be verified from this link.' }));
    }
    return article;
  }

  function renderError(onRetry) {
    const article = el('article', { class: 'card' });
    const badge = el('div', { class: 'badge badge-missing' });
    badge.appendChild(icon(SVG.missing));
    badge.appendChild(el('span', { text: "Couldn't check" }));
    article.appendChild(badge);
    article.appendChild(el('h2', { class: 'missing-title', text: "We couldn't reach the records just now" }));
    article.appendChild(el('p', { class: 'missing-copy', text: 'Check your connection and try again.' }));
    const btn = el('button', { class: 'btn-secondary', type: 'button', text: 'Try again', attrs: { style: 'margin-top: 18px;' } });
    btn.addEventListener('click', onRetry);
    article.appendChild(btn);
    return article;
  }

  function renderLoading() {
    const article = el('article', { class: 'card' });
    const p = el('p', { class: 'loading' });
    p.appendChild(el('span', { class: 'spinner' }));
    p.appendChild(document.createTextNode('Checking this record…'));
    article.appendChild(p);
    return article;
  }

  function showActions(visible) {
    const actions = document.getElementById('actions');
    if (actions) actions.hidden = !visible;
  }

  function clearChildren(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setMain(node) {
    const main = document.getElementById('main');
    clearChildren(main);
    main.appendChild(node);
  }

  function isLoading() {
    return !!document.querySelector('#main .loading');
  }

  /** Last resort: something in this browser threw. Never leave the spinner. */
  function showFatal() {
    try {
      const article = el('article', { class: 'card' });
      const badge = el('div', { class: 'badge badge-missing' });
      badge.appendChild(icon(SVG.missing));
      badge.appendChild(el('span', { text: "Couldn't check" }));
      article.appendChild(badge);
      article.appendChild(el('h2', { class: 'missing-title', text: "This page couldn't finish checking the record" }));
      article.appendChild(el('p', { class: 'missing-copy', text: 'Try again. If it keeps happening, update your browser (Chrome or Samsung Internet) from the app store, or open the link in another browser.' }));
      const btn = el('button', { class: 'btn-secondary', type: 'button', text: 'Try again', attrs: { style: 'margin-top: 18px;' } });
      btn.addEventListener('click', function () { location.reload(); });
      article.appendChild(btn);
      setMain(article);
      const actions = document.getElementById('actions');
      if (actions) {
        clearChildren(actions);
        actions.appendChild(el('a', { class: 'btn', href: '/get/', text: 'Get the app' }));
        actions.hidden = false;
      }
    } catch (e) {
      const main = document.getElementById('main');
      if (main) main.textContent = "This page couldn't finish checking the record. Please update your browser or try another one.";
    }
  }

  function showRow(row) {
    const posted = row && (row.is_posted === true || row.is_posted === 'true');
    const id = row && row.id;
    if (posted) {
      setMain(renderVerified(row));
      document.title = (VERIFY_MODE ? 'Verify' : 'Verified') + ' · Promises and Predictions';
      if (VERIFY_MODE && row.type) {
        const main = document.getElementById('main');
        fetchTally(row.type, id)
          .then(function (t) { main.appendChild(renderTally(row.type, t)); })
          .catch(function () { main.appendChild(renderTally(row.type, null)); });
      }
    } else {
      setMain(renderMissing('missing'));
      document.title = 'Not found · Promises and Predictions';
    }
    setActions(row, id);
    showActions(true);
  }

  async function loadProof() {
    setMain(renderLoading());
    showActions(false);
    const mock = mockMode();
    if (mock === 'verified') {
      showRow(MOCK_VERIFIED);
      return;
    }
    if (mock === 'not-found') {
      showRow(MOCK_MISSING);
      return;
    }

    const id = extractEntryId();
    if (!id) {
      setMain(renderMissing('none'));
      document.title = 'Proof · Promises and Predictions';
      showActions(true);
      return;
    }
    if (!isUuid(id)) {
      setMain(renderMissing('invalid'));
      document.title = 'Invalid link · Promises and Predictions';
      showActions(true);
      return;
    }

    let row;
    try {
      row = await fetchEntryProof(id);
    } catch (err) {
      setMain(renderError(loadProof));
      document.title = 'Proof · Promises and Predictions';
      showActions(true);
      return;
    }
    try {
      showRow(row);
    } catch (err) {
      showFatal(); // a rendering problem in this browser, not the network
    }
  }

  window.addEventListener('error', function () { if (isLoading()) showFatal(); });
  window.addEventListener('unhandledrejection', function () { if (isLoading()) showFatal(); });
  setTimeout(function () { if (isLoading()) showFatal(); }, WATCHDOG_MS);

  try {
    loadProof().catch(function () { showFatal(); });
  } catch (e) {
    showFatal();
  }
})();
