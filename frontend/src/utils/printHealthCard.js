const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Open a print/PDF-ready wallet-sized MedLocker Health Card (CR80 Front + Back).
 * Accepts the pre-rendered vector SVG string from QRCodeSVG so printing works offline with zero CDNs.
 * Returns false if the browser popup blocker blocked opening the print window.
 */
export const printHealthCard = (patient, qrSvgMarkup, qrCode) => {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) return false;

  const fullName = patient?.full_name || 'Patient';
  const bloodGroup = patient?.blood_group || 'N/A';
  const dob = patient?.dob || 'N/A';
  const gender = patient?.gender ? String(patient.gender) : 'N/A';
  const allergies = (patient?.allergies || '').trim();
  const hasAllergies = Boolean(allergies && allergies.toLowerCase() !== 'none');
  const emergency = patient?.emergency_contact || 'Not provided';
  const initial = escapeHtml(fullName.charAt(0).toUpperCase() || 'P');
  const cardRef = qrCode ? `${String(qrCode).slice(0, 12)}…` : 'Verified';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>MedLocker Health Card — ${escapeHtml(fullName)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, "Noto Sans Devanagari", sans-serif;
      background: #e2e8f0;
      color: #0f172a;
      margin: 0;
      padding: 28px 18px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-title {
      text-align: center;
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 6px;
    }
    .page-sub {
      text-align: center;
      font-size: 12px;
      color: #475569;
      margin: 0 0 24px;
    }
    .cards-wrap {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 24px;
      max-width: 820px;
      margin: 0 auto;
    }
    .cut-box {
      border: 1.5px dashed #64748b;
      padding: 10px;
      border-radius: 14px;
      background: #ffffff;
    }
    .side-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.9px;
      color: #64748b;
      text-align: center;
      margin-bottom: 8px;
    }
    /* Standard CR80 credit/wallet card ratio (85.6mm x 54mm) */
    .card {
      width: 85.6mm;
      height: 54mm;
      border-radius: 4mm;
      overflow: hidden;
      position: relative;
      display: flex;
      flex-direction: column;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.14);
      background: #ffffff;
    }
    .card-front-header {
      background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 60%, #4f46e5 100%);
      color: #ffffff;
      padding: 3.2mm 4mm;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .brand {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: -0.2px;
      line-height: 1;
    }
    .brand-sub {
      font-size: 7px;
      text-transform: uppercase;
      letter-spacing: 1px;
      opacity: 0.85;
      margin-top: 2px;
    }
    .blood-pill {
      background: rgba(255, 255, 255, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.4);
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 9px;
      font-weight: 800;
      white-space: nowrap;
    }
    .front-body {
      padding: 3.5mm 4mm 3mm;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #f8fafc;
    }
    .identity {
      display: flex;
      align-items: center;
      gap: 3mm;
    }
    .avatar {
      width: 11mm;
      height: 11mm;
      border-radius: 3mm;
      background: linear-gradient(135deg, #2563eb, #7c3aed);
      color: #ffffff;
      font-size: 16px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .name {
      font-size: 12.5px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.15;
      margin: 0;
    }
    .meta {
      font-size: 7.5px;
      color: #475569;
      margin-top: 2px;
    }
    .allergy-box {
      border-radius: 2.2mm;
      padding: 2mm 2.8mm;
      font-size: 7.8px;
      font-weight: 700;
      line-height: 1.25;
      background: ${hasAllergies ? '#fee2e2' : '#dcfce7'};
      color: ${hasAllergies ? '#991b1b' : '#166534'};
      border: 1px solid ${hasAllergies ? '#fca5a5' : '#86efac'};
    }
    .front-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7px;
      color: #334155;
      border-top: 1px solid #e2e8f0;
      padding-top: 1.8mm;
    }
    .front-footer strong {
      color: #0f172a;
    }

    /* Back side */
    .card-back {
      background: linear-gradient(180deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      padding: 3.5mm 4mm;
      flex: 1;
      display: flex;
      align-items: center;
      gap: 4mm;
    }
    .qr-wrap {
      background: #ffffff;
      padding: 2mm;
      border-radius: 2.8mm;
      width: 34mm;
      height: 34mm;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .qr-wrap svg {
      width: 100% !important;
      height: 100% !important;
      display: block;
    }
    .back-info {
      flex: 1;
      min-width: 0;
    }
    .back-title {
      font-size: 9px;
      font-weight: 800;
      color: #93c5fd;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      margin: 0 0 3px;
    }
    .back-hi {
      font-size: 8.5px;
      font-weight: 600;
      color: #ffffff;
      line-height: 1.35;
      margin: 0 0 4px;
    }
    .back-en {
      font-size: 7.4px;
      color: #cbd5e1;
      line-height: 1.3;
      margin: 0 0 6px;
    }
    .back-ref {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 6.8px;
      color: #94a3b8;
      border-top: 1px solid rgba(255, 255, 255, 0.14);
      padding-top: 4px;
    }
    .tip {
      max-width: 760px;
      margin: 22px auto 0;
      text-align: center;
      font-size: 11px;
      color: #475569;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 14px;
    }
    .actions {
      text-align: center;
      margin-top: 18px;
    }
    .print-btn {
      background: #2563eb;
      color: #ffffff;
      border: none;
      padding: 10px 24px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      body { background: #ffffff; padding: 10mm 0; }
      .card { box-shadow: none; border: 0.5px solid #cbd5e1; }
      .actions, .page-sub { display: none; }
      .tip { border: none; background: transparent; color: #64748b; }
    }
  </style>
</head>
<body>
  <h1 class="page-title">MedLocker Health Card</h1>
  <p class="page-sub">Wallet-size (CR80) card — print, cut along the dashed border &amp; fold or laminate.</p>

  <div class="cards-wrap">
    <!-- Front -->
    <div class="cut-box">
      <div class="side-label">✂ Front Side</div>
      <div class="card">
        <div class="card-front-header">
          <div>
            <div class="brand">MedLocker</div>
            <div class="brand-sub">Digital Health Card</div>
          </div>
          <div class="blood-pill">🩸 ${escapeHtml(bloodGroup)}</div>
        </div>
        <div class="front-body">
          <div class="identity">
            <div class="avatar">${initial}</div>
            <div style="min-width:0;">
              <p class="name">${escapeHtml(fullName)}</p>
              <div class="meta">DOB: ${escapeHtml(dob)} &nbsp;|&nbsp; ${escapeHtml(gender)}</div>
            </div>
          </div>
          <div class="allergy-box">
            ${hasAllergies ? `⚠ ALLERGY: ${escapeHtml(allergies)}` : '✓ Allergies: None reported'}
          </div>
          <div class="front-footer">
            <span>Emergency: <strong>${escapeHtml(emergency)}</strong></span>
            <span>MedLocker Pass</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Back -->
    <div class="cut-box">
      <div class="side-label">✂ Back Side</div>
      <div class="card">
        <div class="card-back">
          <div class="qr-wrap">${qrSvgMarkup || ''}</div>
          <div class="back-info">
            <p class="back-title">Scan For Records</p>
            <p class="back-hi">डॉक्टर या मेडिकल स्टोर को यह कार्ड दिखाएं।</p>
            <p class="back-en">Show this card at any MedLocker clinic or pharmacy — no smartphone required.</p>
            <div class="back-ref">Card ID: ${escapeHtml(cardRef)}</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="tip">
    <strong>Tip:</strong> Print at <strong>100% scale</strong> (fit-to-page OFF) and laminate for pocket use — works just like an ID card!
  </div>

  <div class="actions">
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
