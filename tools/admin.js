const $ = (s) => document.querySelector(s);

let catalog = null;
let selected = null;
let dirty = false;
const modifiedIds = new Set();

function setStatus(message, kind = '') {
  const el = $('#status');
  el.textContent = message;
  el.className = `status ${kind}`.trim();
}

function updateBadges() {
  const badge = $('#dirtyBadge');
  if (dirty) {
    badge.textContent = 'Unsaved editor change';
    badge.className = 'badge dirty';
  } else if (modifiedIds.size > 0) {
    badge.textContent = `${modifiedIds.size} modified in memory`;
    badge.className = 'badge dirty';
  } else {
    badge.textContent = 'Clean';
    badge.className = 'badge';
  }
  $('#changesSummary').textContent =
    modifiedIds.size > 0
      ? `Modified records pending export: ${[...modifiedIds].join(', ')}`
      : '';
}

function allRecords() {
  if (!catalog) return [];
  return [
    ...catalog.universities.map((x) => ({ ...x, _type: 'university' })),
    ...catalog.programRecords.map((x) => ({ ...x, _type: 'program' })),
  ];
}

function recordLabel(x) {
  const tag = x._type === 'university' ? 'UNI' : 'FEE';
  const name = [x.nameEn, x.nameAr].filter(Boolean).join(' / ') || x.id;
  return `[${tag}] ${name} (${x.id})`;
}

function getCurrentRecord() {
  if (!selected || !catalog) return null;
  const idx = selected.indexOf(':');
  const type = selected.slice(0, idx);
  const id = selected.slice(idx + 1);
  return type === 'university'
    ? catalog.universities.find((x) => x.id === id)
    : catalog.programRecords.find((x) => x.id === id);
}

function populateList() {
  const query = ($('#recordSearch').value || '').trim().toLowerCase();
  const kind = $('#kindFilter').value;
  const filtered = allRecords().filter((x) => {
    if (kind !== 'all' && x._type !== kind) return false;
    if (!query) return true;
    return `${x.id} ${x.nameEn || ''} ${x.nameAr || ''} ${x.cityEn || ''} ${x.cityAr || ''}`
      .toLowerCase()
      .includes(query);
  });

  const sel = $('#recordSelect');
  sel.innerHTML = '';
  for (const rec of filtered) {
    const opt = document.createElement('option');
    opt.value = `${rec._type}:${rec.id}`;
    opt.textContent = recordLabel(rec);
    sel.appendChild(opt);
  }

  if (selected && filtered.some((r) => `${r._type}:${r.id}` === selected)) {
    sel.value = selected;
  } else if (filtered.length > 0) {
    selected = `${filtered[0]._type}:${filtered[0].id}`;
    sel.value = selected;
  } else {
    selected = null;
  }
  showCurrentRecord();
}

function showCurrentRecord() {
  const rec = getCurrentRecord();
  $('#recordEditor').value = rec ? JSON.stringify(rec, null, 2) : '';
  const type = selected?.startsWith('university:') ? 'University profile' : 'Program fee record';
  $('#recordMeta').textContent = rec
    ? `${type} · ${rec.id} · Verified: ${rec.verifiedAt || rec.updated || 'unrecorded'}`
    : 'No record matched your filter.';
  dirty = false;
  updateBadges();
}

function validateRecord() {
  if (!selected) {
    setStatus('No record selected.', 'error');
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse($('#recordEditor').value);
  } catch (e) {
    setStatus(`Invalid JSON: ${e.message}`, 'error');
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    setStatus('Record must be a JSON object.', 'error');
    return null;
  }
  const orig = getCurrentRecord();
  if (!parsed.id || parsed.id !== orig?.id) {
    setStatus('Record id is locked to the selected catalog entry.', 'error');
    return null;
  }
  if (typeof parsed.nameEn === 'string' && parsed.nameEn !== parsed.nameEn.trim()) {
    setStatus('nameEn contains leading or trailing whitespace. Please trim it.', 'error');
    return null;
  }
  if (typeof parsed.nameAr === 'string' && parsed.nameAr !== parsed.nameAr.trim()) {
    setStatus('nameAr contains leading or trailing whitespace. Please trim it.', 'error');
    return null;
  }
  if (selected.startsWith('program:')) {
    if (!parsed.universityId || !catalog.universities.some((u) => u.id === parsed.universityId)) {
      setStatus('Program universityId must match an existing university id.', 'error');
      return null;
    }
  }
  if (parsed.latitude != null || parsed.longitude != null) {
    if (
      typeof parsed.latitude !== 'number' ||
      typeof parsed.longitude !== 'number' ||
      parsed.latitude < 20 ||
      parsed.latitude > 33 ||
      parsed.longitude < 24 ||
      parsed.longitude > 38
    ) {
      setStatus('Coordinates must be numeric and inside Egypt bounds (lat 20..33, lon 24..38).', 'error');
      return null;
    }
  }
  for (const [key, val] of Object.entries(parsed)) {
    if (typeof val === 'string' && val && /(?:source|website|url|photo|logo)$/i.test(key)) {
      if (/^assets\/[a-zA-Z0-9._/-]+$/.test(val) && !val.includes('..')) continue;
      try {
        const u = new URL(val);
        const isImageField = /(?:photo|logo)$/i.test(key);
        if (isImageField && u.protocol !== 'https:') {
          setStatus(`Image field "${key}" must use https:// (mixed-content http:// is blocked in production).`, 'error');
          return null;
        }
        if (!['http:', 'https:'].includes(u.protocol)) throw new Error('protocol');
      } catch {
        setStatus(`Invalid HTTP(S) URL in field "${key}".`, 'error');
        return null;
      }
    }
  }
  return parsed;
}

function hydrateCatalog(data, label) {
  if (!data || !Array.isArray(data.universities) || !Array.isArray(data.programRecords)) {
    setStatus('Catalog JSON must include universities[] and programRecords[] arrays.', 'error');
    return;
  }
  catalog = data;
  modifiedIds.clear();
  ['recordSelect', 'recordSearch', 'kindFilter', 'recordEditor', 'formatButton', 'applyButton', 'revertButton', 'exportButton'].forEach(
    (id) => {
      $(`#${id}`).disabled = false;
    },
  );
  populateList();
  setStatus(
    `Loaded ${data.universities.length} universities and ${data.programRecords.length} fee records from ${label}.`,
    'ok',
  );
}

$('#recordSelect').addEventListener('change', () => {
  if (dirty && !window.confirm('Discard unapplied edits to this record?')) {
    $('#recordSelect').value = selected;
    return;
  }
  selected = $('#recordSelect').value;
  showCurrentRecord();
});

function guardedPopulateList(restoreEl, prevVal) {
  if (dirty && !window.confirm('Discard unapplied edits to this record?')) {
    restoreEl.value = prevVal;
    return false;
  }
  populateList();
  return true;
}

let lastSearchVal = '';
let lastKindVal = 'all';

$('#recordSearch').addEventListener('input', (e) => {
  if (guardedPopulateList(e.target, lastSearchVal)) lastSearchVal = e.target.value;
});
$('#kindFilter').addEventListener('change', (e) => {
  if (guardedPopulateList(e.target, lastKindVal)) lastKindVal = e.target.value;
});

$('#recordEditor').addEventListener('input', () => {
  dirty = true;
  updateBadges();
  setStatus('Unapplied edit in editor. Validate & apply before exporting.');
});

$('#formatButton').addEventListener('click', () => {
  const valid = validateRecord();
  if (valid) {
    $('#recordEditor').value = JSON.stringify(valid, null, 2);
    setStatus('JSON is valid and formatted.', 'ok');
  }
});

$('#applyButton').addEventListener('click', () => {
  const valid = validateRecord();
  if (!valid) return;
  const isUni = selected.startsWith('university:');
  const arr = isUni ? catalog.universities : catalog.programRecords;
  const idx = arr.findIndex((x) => x.id === valid.id);
  if (idx < 0) return;
  arr[idx] = valid;
  dirty = false;
  modifiedIds.add(selected);
  if (catalog.dataSummary) {
    catalog.dataSummary.programRecords = catalog.programRecords.length;
  }
  updateBadges();
  setStatus(`Applied ${valid.id} in memory. Export JSON and run "npm run build" to publish.`, 'ok');
});

$('#revertButton').addEventListener('click', () => {
  showCurrentRecord();
  setStatus('Reverted editor to last applied state.');
});

$('#exportButton').addEventListener('click', () => {
  if (dirty) {
    setStatus('Apply or revert your current editor changes before exporting.', 'error');
    return;
  }
  const blob = new Blob([`${JSON.stringify(catalog, null, 2)}\n`], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'university-catalog.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  modifiedIds.clear();
  updateBadges();
  setStatus('Exported university-catalog.json. Replace data/university-catalog.json and run npm run build.', 'ok');
});

$('#fileInput').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  file.text().then((text) => {
    try {
      hydrateCatalog(JSON.parse(text), file.name);
    } catch (err) {
      setStatus(`Could not parse ${file.name}: ${err.message}`, 'error');
    }
  });
});

window.addEventListener('beforeunload', (e) => {
  if (dirty || modifiedIds.size > 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// Auto-load canonical source catalog (works via local dev server from project root)
fetch('../data/university-catalog.json')
  .then((r) => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  })
  .then((data) => hydrateCatalog(data, '../data/university-catalog.json'))
  .catch(() => {
    setStatus(
      'Could not auto-fetch ../data/university-catalog.json. Run a local server from the repo root or click "Load local JSON file" above.',
      'error',
    );
  });
