const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Open a clean, print/PDF-ready MedLocker Digital Prescription receipt.
 * Uses browser native Print -> Save as PDF (zero heavy library overhead, works on mobile & desktop).
 * Returns false if popup blocker prevented opening the receipt window.
 */
export const printPrescription = (prescription, patient) => {
  const win = window.open('', '_blank', 'width=820,height=920');
  if (!win) return false;

  const dateStr = prescription.created_at
    ? new Date(prescription.created_at).toLocaleString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : 'N/A';

  const statusText = prescription.is_dispensed ? 'DISPENSED' : 'ACTIVE';
  const statusBg = prescription.is_dispensed ? '#dcfce7' : '#fef3c7';
  const statusColor = prescription.is_dispensed ? '#166534' : '#92400e';

  const itemsRows = (prescription.items || [])
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;color:#64748b;">${idx + 1}</td>
        <td style="font-weight:600;color:#0f172a;">${escapeHtml(item.medicine)}</td>
        <td>${escapeHtml(item.dosage || 'As prescribed')}</td>
        <td>${escapeHtml(item.duration || '—')}</td>
        <td>${escapeHtml(item.quantity || '—')}</td>
      </tr>`
    )
    .join('');

  const doctorMeta = [
    prescription.doctor_specialization,
    prescription.hospital_name
  ]
    .filter(Boolean)
    .join(' • ');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MedLocker Prescription #${escapeHtml(prescription.id)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      color: #0f172a;
      background: #f1f5f9;
      margin: 0;
      padding: 24px;
    }
    .sheet {
      max-width: 760px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 16px;
      padding: 36px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #2563eb;
      padding-bottom: 18px;
      margin-bottom: 22px;
      gap: 16px;
    }
    .brand {
      font-size: 26px;
      font-weight: 800;
      color: #1e3a8a;
      margin: 0;
    }
    .subtitle {
      font-size: 12px;
      color: #64748b;
      margin-top: 3px;
    }
    .badge {
      display: inline-block;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.5px;
      background: ${statusBg};
      color: ${statusColor};
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 22px;
    }
    .card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px;
    }
    .label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: #64748b;
      margin-bottom: 6px;
    }
    .value {
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }
    .meta {
      font-size: 12px;
      color: #475569;
      margin-top: 4px;
      line-height: 1.5;
    }
    .diagnosis {
      background: #eff6ff;
      border-left: 4px solid #2563eb;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 22px;
    }
    .rx-symbol {
      font-size: 26px;
      font-weight: 800;
      color: #2563eb;
      margin: 0 0 10px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
      font-size: 13px;
    }
    th {
      background: #0f172a;
      color: #ffffff;
      text-align: left;
      padding: 10px 12px;
      font-weight: 600;
    }
    td {
      padding: 11px 12px;
      border-bottom: 1px solid #e2e8f0;
      color: #334155;
    }
    .hash-box {
      background: #f8fafc;
      border: 1px dashed #cbd5e1;
      border-radius: 10px;
      padding: 12px 14px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.5px;
      color: #475569;
      word-break: break-all;
      line-height: 1.6;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 22px;
      font-size: 11px;
      color: #64748b;
    }
    .print-actions {
      text-align: center;
      margin-top: 18px;
    }
    .print-btn {
      background: #2563eb;
      color: #fff;
      border: none;
      padding: 10px 22px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { box-shadow: none; padding: 18px; border-radius: 0; }
      .print-actions { display: none; }
    }
    @media (max-width: 600px) {
      .sheet { padding: 20px; }
      .grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="brand">MedLocker</h1>
        <div class="subtitle">Verified Digital Prescription • Tamper-Evident SHA-256 Record</div>
      </div>
      <div style="text-align:right;">
        <span class="badge">${statusText}</span>
        <div class="subtitle" style="margin-top:6px;">Rx #${escapeHtml(prescription.id)}</div>
        <div class="subtitle">${escapeHtml(dateStr)}</div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <div class="label">Patient Details</div>
        <p class="value">${escapeHtml(patient?.full_name || 'Patient')}</p>
        <div class="meta">
          DOB: ${escapeHtml(patient?.dob || 'N/A')} &nbsp;|&nbsp; Gender: ${escapeHtml(patient?.gender || 'N/A')}<br />
          Blood Group: ${escapeHtml(patient?.blood_group || 'N/A')}<br />
          Allergies: <strong>${escapeHtml(patient?.allergies || 'None')}</strong>
        </div>
      </div>

      <div class="card">
        <div class="label">Prescribing Doctor</div>
        <p class="value">${escapeHtml(prescription.doctor_name || 'Verified Doctor')}</p>
        <div class="meta">
          ${doctorMeta ? `${escapeHtml(doctorMeta)}<br />` : ''}
          ${prescription.doctor_license_number ? `Reg. / License No.: <strong>${escapeHtml(prescription.doctor_license_number)}</strong>` : 'Verified MedLocker Practitioner'}
        </div>
      </div>
    </div>

    <div class="diagnosis">
      <div class="label" style="color:#1d4ed8;">Diagnosis</div>
      <div style="font-size:15px;font-weight:600;">${escapeHtml(prescription.diagnosis)}</div>
    </div>

    <div class="rx-symbol">℞</div>
    <table>
      <thead>
        <tr>
          <th style="width:40px;text-align:center;">#</th>
          <th>Medicine</th>
          <th>Dosage</th>
          <th>Duration</th>
          <th>Qty</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRows || '<tr><td colspan="5" style="text-align:center;color:#94a3b8;">No medicines listed</td></tr>'}
      </tbody>
    </table>

    <div class="hash-box">
      <strong>SHA-256 INTEGRITY SIGNATURE</strong><br />
      Current Hash: ${escapeHtml(prescription.current_hash || '—')}<br />
      Previous Hash: ${escapeHtml(prescription.previous_hash || 'GENESIS')}
    </div>

    <div class="footer">
      <span>Generated by MedLocker Digital Health Platform</span>
      <span>Verify anytime via QR / Hash-Chain Check</span>
    </div>
  </div>

  <div class="print-actions">
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  return true;
};
