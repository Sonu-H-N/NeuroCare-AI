/* ═══════════════════════════════════════════
   NeuroScan AI — History & Longitudinal Tracking
═══════════════════════════════════════════ */

const History = {

  load() {
    try {
      const entries = JSON.parse(localStorage.getItem(CONFIG.HISTORY_KEY) || '[]');
      return Array.isArray(entries) ? entries : [];
    } catch { return []; }
  },

  save(patientData, scores) {
    const entries = this.load();
    const patientId = patientData.pid || patientData.pname || 'Anonymous';
    const now = new Date();
    entries.push({
      assessmentId: `${patientId}-${now.getTime()}`,
      patientId,
      id: patientData.pid || Utils.genPID(),
      date: now.toISOString(),
      name: patientData.pname || patientData.pid || 'Anonymous',
      age: patientData.age,
      sex: patientData.sex,
      overall: scores.overall,
      genetic: Math.round(scores.genetic),
      lifestyle: Math.round(scores.lifestyle),
      medical: Math.round(scores.medical),
      cognitive: Math.round(scores.cognitive),
      biomarker: Math.round(scores.biomarker),
      tier: Utils.tierLabel(scores.overall)
    });
    // Keep last N entries
    const trimmed = entries.slice(-CONFIG.MAX_HISTORY_ENTRIES);
    localStorage.setItem(CONFIG.HISTORY_KEY, JSON.stringify(trimmed));
    Utils.toast('✅ Assessment saved to history');
  },

  patientKey(entry) {
    return String(entry.patientId || entry.id || entry.name || 'Anonymous');
  },

  deleteEntry(assessmentId) {
    if (!assessmentId) return;
    const entries = this.load();
    let entry = entries.find(e => e.assessmentId === assessmentId);
    let legacyDate = '';
    let legacyPatient = '';
    if (!entry && assessmentId.includes('|')) {
      [legacyDate, legacyPatient] = assessmentId.split('|', 2);
      entry = entries.find(e => e.date === legacyDate && this.patientKey(e) === legacyPatient);
    }
    const patient = entry ? this.patientKey(entry) : '';
    const date = entry ? entry.date : '';
    if (!entry || !confirm(`Delete this assessment for ${patient}? This cannot be undone.`)) return;

    const trimmed = entries.filter(e =>
      e.assessmentId
        ? e.assessmentId !== assessmentId
        : !(e.date === date && this.patientKey(e) === patient)
    );
    localStorage.setItem(CONFIG.HISTORY_KEY, JSON.stringify(trimmed));
    this.render('historyTableWrap');
    Utils.toast('Assessment deleted');
  },

  clear() {
    if (confirm('Clear all saved assessments? This cannot be undone.')) {
      localStorage.removeItem(CONFIG.HISTORY_KEY);
      renderHistoryPage();
      Utils.toast('History cleared');
    }
  },

  render(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const entries = this.load();

    if (!entries.length) {
      el.innerHTML = `
        <div class="hist-empty">
          <div class="hist-empty-icon">📋</div>
          <div>No saved assessments yet.</div>
          <div style="font-size:13px;margin-top:6px;color:var(--subtle)">Complete an analysis and click "Save to History" in the Export tab.</div>
        </div>`;
      return;
    }

    const reversed = [...entries].reverse();
    const patients = [...new Set(entries.map(e => this.patientKey(e)))].sort((a, b) => a.localeCompare(b));
    const patientOptions = patients.map(patient =>
      `<option value="${Utils.escapeHtml(patient)}">${Utils.escapeHtml(patient)}</option>`
    ).join('');
    el.innerHTML = `
      <label for="historySearch" style="display:block;margin-bottom:.75rem;font-size:13px;color:var(--muted)">Search by patient, date, score, or risk tier</label>
      <div style="display:flex;flex-wrap:wrap;gap:.75rem;margin-bottom:1rem">
        <input id="historySearch" type="search" aria-label="Search assessment history" placeholder="Search assessments..." oninput="History.filter(this.value)" style="width:100%;max-width:420px;padding:.7rem .85rem;border:1px solid var(--border);border-radius:8px;background:var(--card);color:var(--text);font:inherit">
        <select id="historyPatientFilter" aria-label="Filter assessment history by patient" onchange="History.filter(document.getElementById('historySearch').value)" style="max-width:260px;padding:.7rem .85rem;border:1px solid var(--border);border-radius:8px;background:var(--card);color:var(--text);font:inherit">
          <option value="">All patients</option>
          ${patientOptions}
        </select>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th><th>Patient</th><th>Age</th>
              <th>Overall</th><th>Genetic</th><th>Lifestyle</th>
              <th>Medical</th><th>Cognitive</th><th>Tier</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${reversed.map((e, i) => {
              const patientKey = this.patientKey(e);
              const currentIndex = entries.length - 1 - i;
              let prev = null;
              for (let j = currentIndex - 1; j >= 0; j--) {
                if (this.patientKey(entries[j]) === patientKey) {
                  prev = entries[j];
                  break;
                }
              }
              const delta = prev ? e.overall - prev.overall : null;
              const deltaHtml = delta === null ? ''
                : delta === 0 ? ' <span style="color:var(--muted);font-size:11px">(no change)</span>'
                : delta > 0
                  ? ` <span style="color:var(--danger);font-size:11px">▲${delta}</span>`
                  : ` <span style="color:var(--success);font-size:11px">▼${Math.abs(delta)}</span>`;
              const assessmentId = e.assessmentId || '';
              const legacyDeleteId = assessmentId
                ? assessmentId
                : `${e.date}|${patientKey}`;
              return `
              <tr data-history-entry data-history-patient="${Utils.escapeHtml(patientKey)}" data-history-id="${Utils.escapeHtml(legacyDeleteId)}">
                <td class="mono">${Utils.fmtDate(e.date)}</td>
                <td>${Utils.escapeHtml(e.name)}</td>
                <td>${Utils.escapeHtml(e.age)}</td>
                <td>${Utils.fmtScore(e.overall)}${deltaHtml}</td>
                <td>${Utils.fmtScore(e.genetic)}</td>
                <td>${Utils.fmtScore(e.lifestyle)}</td>
                <td>${Utils.fmtScore(e.medical)}</td>
                <td>${Utils.fmtScore(e.cognitive)}</td>
                <td><span class="pill ${e.overall < 35 ? 'pill-green' : e.overall < 65 ? 'pill-yellow' : 'pill-red'}">${e.tier}</span></td>
                <td><button class="btn btn-secondary" style="font-size:12px;padding:.35rem .55rem" onclick='History.deleteEntryFromRow(this)' title="Delete assessment">🗑</button></td>
              </tr>`;
            }).join('')}
            <tr id="historyNoMatches" style="display:none">
              <td colspan="10" style="text-align:center;color:var(--muted)">No assessments match your search.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div style="margin-top:1rem;display:flex;gap:.75rem">
        <button class="btn btn-secondary" style="font-size:13px" onclick="History.clear()">🗑 Clear History</button>
        <button class="btn btn-secondary" style="font-size:13px" onclick="History.exportAll()">📤 Export All</button>
      </div>`;

    // Trend chart
    if (entries.length >= 2) {
      const chartWrap = document.getElementById('trendChartWrap');
      if (chartWrap) {
        chartWrap.style.display = 'block';
        setTimeout(() => Charts.drawTrend('trendChart', [...entries]), 100);
      }
    }
  },

  filter(query) {
    const rows = document.querySelectorAll('#historyTableWrap [data-history-entry]');
    const noMatches = document.getElementById('historyNoMatches');
    const patientFilter = document.getElementById('historyPatientFilter');
    const selectedPatient = patientFilter ? patientFilter.value : '';
    const term = query.trim().toLocaleLowerCase();
    let visibleCount = 0;

    rows.forEach(row => {
      const matchesPatient = !selectedPatient || row.dataset.historyPatient === selectedPatient;
      const matchesSearch = row.textContent.toLocaleLowerCase().includes(term);
      const matches = matchesPatient && matchesSearch;
      row.hidden = !matches;
      if (matches) visibleCount++;
    });

    if (noMatches) noMatches.style.display = visibleCount ? 'none' : '';

    const chartWrap = document.getElementById('trendChartWrap');
    if (chartWrap) {
      const entries = this.load();
      const chartEntries = selectedPatient
        ? entries.filter(e => this.patientKey(e) === selectedPatient)
        : entries;
      if (chartEntries.length >= 2) {
        chartWrap.style.display = 'block';
        setTimeout(() => Charts.drawTrend('trendChart', [...chartEntries]), 100);
      } else {
        chartWrap.style.display = 'none';
      }
    }
  },

  deleteEntryFromRow(button) {
    const row = button.closest('[data-history-entry]');
    const assessmentId = row ? row.dataset.historyId : '';
    this.deleteEntry(assessmentId);
  },

  exportAll() {
    const entries = this.load();
    if (!entries.length) { Utils.toast('No history to export'); return; }
    const csv = [
      ['Date','Patient','Age','Overall','Genetic','Lifestyle','Medical','Cognitive','Tier'],
      ...entries.map(e => [Utils.fmtDate(e.date), e.name, e.age, e.overall, e.genetic, e.lifestyle, e.medical, e.cognitive, e.tier])
    ].map(r => r.map(v => {
      let safe = String(v ?? '');
      if (/^[=+@\-]/.test(safe)) safe = `'${safe}`;
      return `"${safe.replace(/"/g, '""')}"`;
    }).join(',')).join('\n');
    Export.download(csv, 'neuroscan_history.csv', 'text/csv');
    Utils.toast('✅ History exported');
  }
};
