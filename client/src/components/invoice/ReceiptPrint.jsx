import { useEffect, useRef } from 'react'

/**
 * ReceiptPrint
 * -----------
 * Opens a beautifully styled browser print window for a paid invoice.
 * Renders inside an invisible iframe then calls window.print().
 *
 * Props:
 *   invoice  — full populated invoice object from the API
 *   onClose  — callback to close the receipt modal/trigger
 */
const ReceiptPrint = ({ invoice, onClose }) => {
  const iframeRef = useRef(null)

  const company = {
    name: 'Priyadharshana Auto Care',
    tagline: 'Professional Automotive Services',
    address: 'Kadawatha, Sri Lanka',
    phone: '075 632 8165',
    email: 'info@priyadharshanaautocare.com',
    regNo: '',
  }

  const fmtDate = (d) =>
    d ? new Date(d).toLocaleDateString('en-LK', { year: 'numeric', month: 'long', day: 'numeric' }) : '—'

  const fmtCurrency = (n) =>
    `LKR ${Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`

  const methodLabel = {
    cash: 'Cash',
    card: 'Credit / Debit Card',
    bank_transfer: 'Bank Transfer',
    online: 'Online Payment (PayHere)',
    mixed: 'Mixed Payment',
  }

  const vehicle = invoice?.jobCardId?.vehicleId
  const customer = invoice?.customerId
  const items = invoice?.lineItems || []
  const payments = invoice?.payments || []
  const lastPayment = payments[payments.length - 1]

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Receipt — ${invoice?.invoiceNumber}</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Inter', sans-serif;
      background: #f4f4f4;
      color: #111827;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .page {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto;
      background: white;
      position: relative;
      overflow: hidden;
    }

    /* ── Watermark ── */
    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-35deg);
      font-size: 7rem;
      font-weight: 900;
      color: rgba(22, 163, 74, 0.07);
      pointer-events: none;
      z-index: 0;
      letter-spacing: 0.3em;
      white-space: nowrap;
      user-select: none;
    }

    .content {
      position: relative;
      z-index: 1;
      padding: 0;
    }

    /* ── Header ── */
    .header {
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #DC2626 100%);
      color: white;
      padding: 2.5rem 2.5rem 2rem;
      position: relative;
      overflow: hidden;
    }
    .header::after {
      content: '';
      position: absolute;
      bottom: -40px;
      right: -40px;
      width: 160px;
      height: 160px;
      border-radius: 50%;
      background: rgba(220,38,38,0.15);
    }
    .header-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 2rem;
    }
    .company-name {
      font-size: 1.75rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1;
    }
    .company-tagline {
      font-size: 0.75rem;
      color: rgba(255,255,255,0.65);
      margin-top: 0.35rem;
      font-weight: 400;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .company-contact {
      font-size: 0.725rem;
      color: rgba(255,255,255,0.7);
      margin-top: 1rem;
      line-height: 1.8;
    }
    .receipt-title-block {
      text-align: right;
    }
    .receipt-title {
      font-size: 2rem;
      font-weight: 900;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.95);
    }
    .invoice-number {
      font-size: 0.85rem;
      color: rgba(255,255,255,0.65);
      margin-top: 0.25rem;
      font-weight: 500;
    }
    .paid-stamp {
      display: inline-block;
      margin-top: 0.75rem;
      padding: 0.3rem 1rem;
      border: 3px solid #22c55e;
      border-radius: 6px;
      color: #22c55e;
      font-size: 1rem;
      font-weight: 900;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      transform: rotate(-5deg);
    }

    /* ── Body ── */
    .body {
      padding: 2rem 2.5rem;
    }

    /* ── Info Grid ── */
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
      margin-bottom: 2rem;
    }
    .info-block {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 1rem 1.25rem;
    }
    .info-block-title {
      font-size: 0.6875rem;
      font-weight: 700;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      margin-bottom: 0.625rem;
      padding-bottom: 0.5rem;
      border-bottom: 1px solid #e2e8f0;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding: 0.2rem 0;
      font-size: 0.8rem;
    }
    .info-label { color: #64748b; font-weight: 400; }
    .info-value { color: #0f172a; font-weight: 600; text-align: right; max-width: 60%; }

    /* ── Items Table ── */
    .section-title {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #94a3b8;
      margin-bottom: 0.75rem;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 1.5rem;
      font-size: 0.8125rem;
    }
    .items-table thead {
      background: #0f172a;
      color: white;
    }
    .items-table th {
      padding: 0.6rem 0.875rem;
      font-weight: 600;
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .items-table th:last-child,
    .items-table td:last-child { text-align: right; }
    .items-table td {
      padding: 0.6rem 0.875rem;
      border-bottom: 1px solid #f1f5f9;
      color: #1e293b;
    }
    .items-table tbody tr:nth-child(even) { background: #f8fafc; }
    .type-badge {
      display: inline-block;
      font-size: 0.6rem;
      font-weight: 700;
      padding: 0.1rem 0.4rem;
      border-radius: 4px;
      margin-left: 0.375rem;
      text-transform: uppercase;
      vertical-align: middle;
    }
    .type-part  { background: #eff6ff; color: #2563eb; }
    .type-labor { background: #fef3c7; color: #d97706; }
    .type-other { background: #f0fdf4; color: #16a34a; }

    /* ── Totals ── */
    .totals-row {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 2rem;
    }
    .totals-box {
      width: 260px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      overflow: hidden;
    }
    .total-line {
      display: flex;
      justify-content: space-between;
      padding: 0.55rem 1rem;
      font-size: 0.8125rem;
      border-bottom: 1px solid #f1f5f9;
    }
    .total-line:last-child { border-bottom: none; }
    .total-line .lbl { color: #64748b; }
    .total-line .val { font-weight: 600; color: #0f172a; }
    .total-grand {
      background: #0f172a;
      color: white;
      display: flex;
      justify-content: space-between;
      padding: 0.75rem 1rem;
      font-weight: 800;
      font-size: 0.9375rem;
    }

    /* ── Payment Info ── */
    .payment-section {
      background: linear-gradient(135deg, #f0fdf4, #dcfce7);
      border: 1px solid #86efac;
      border-radius: 10px;
      padding: 1rem 1.25rem;
      margin-bottom: 2rem;
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .payment-icon {
      font-size: 2rem;
      flex-shrink: 0;
    }
    .payment-detail .paid-label {
      font-size: 0.7rem;
      font-weight: 700;
      color: #16a34a;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .payment-detail .paid-amount {
      font-size: 1.25rem;
      font-weight: 800;
      color: #15803d;
      margin: 0.125rem 0;
    }
    .payment-detail .paid-meta {
      font-size: 0.75rem;
      color: #166534;
    }

    /* ── Footer ── */
    .footer {
      border-top: 1px solid #e2e8f0;
      padding: 1.25rem 2.5rem;
      text-align: center;
      background: #f8fafc;
    }
    .footer-thanks {
      font-size: 1rem;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 0.25rem;
    }
    .footer-note {
      font-size: 0.725rem;
      color: #94a3b8;
      line-height: 1.6;
    }
    .footer-reg {
      margin-top: 0.75rem;
      font-size: 0.65rem;
      color: #cbd5e1;
      font-weight: 500;
    }
    .divider {
      border: none;
      border-top: 2px dashed #e2e8f0;
      margin: 1.5rem 0;
    }

    /* ── Print media ── */
    @media print {
      body { background: white; }
      .page {
        width: 100%;
        min-height: auto;
        margin: 0;
        box-shadow: none;
      }
      .no-print { display: none !important; }
    }

    @media screen {
      body { padding: 2rem 1rem; }
      .page {
        box-shadow: 0 20px 60px rgba(0,0,0,0.15);
        border-radius: 12px;
      }
    }
  </style>
</head>
<body>
  <div class="page">
    <!-- PAID Watermark -->
    <div class="watermark">PAID</div>

    <div class="content">
      <!-- Header -->
      <div class="header">
        <div class="header-top">
          <div>
            <div class="company-name">${company.name}</div>
            <div class="company-tagline">${company.tagline}</div>
            <div class="company-contact">
              ${company.address}<br>
              📞 ${company.phone} &nbsp;·&nbsp; ✉️ ${company.email}
            </div>
          </div>
          <div class="receipt-title-block">
            <div class="receipt-title">Receipt</div>
            <div class="invoice-number">${invoice?.invoiceNumber || '—'}</div>
            <div class="paid-stamp">✓ PAID</div>
          </div>
        </div>
      </div>

      <!-- Body -->
      <div class="body">
        <!-- Customer & Vehicle -->
        <div class="info-grid">
          <div class="info-block">
            <div class="info-block-title">👤 Customer Details</div>
            <div class="info-row">
              <span class="info-label">Name</span>
              <span class="info-value">${customer?.name || '—'}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Phone</span>
              <span class="info-value">${customer?.phone || '—'}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Email</span>
              <span class="info-value">${customer?.email || '—'}</span>
            </div>
          </div>
          <div class="info-block">
            <div class="info-block-title">🚗 Vehicle Details</div>
            <div class="info-row">
              <span class="info-label">Make / Model</span>
              <span class="info-value">${vehicle?.make || '—'} ${vehicle?.model || ''}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Year</span>
              <span class="info-value">${vehicle?.year || '—'}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Registration</span>
              <span class="info-value">${vehicle?.registrationNumber || vehicle?.licensePlate || '—'}</span>
            </div>
            ${vehicle?.color ? `<div class="info-row"><span class="info-label">Color</span><span class="info-value">${vehicle.color}</span></div>` : ''}
          </div>
        </div>

        <hr class="divider" />

        <!-- Line Items -->
        <div class="section-title">📋 Service & Parts Details</div>
        <table class="items-table">
          <thead>
            <tr>
              <th style="text-align:left;">Description</th>
              <th style="text-align:center;">Qty</th>
              <th style="text-align:right;">Unit Price</th>
              <th style="text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(item => `
              <tr>
                <td>
                  ${item.description}
                  <span class="type-badge type-${item.type}">${item.type}</span>
                </td>
                <td style="text-align:center;">${item.quantity}</td>
                <td style="text-align:right;">${fmtCurrency(item.unitPrice)}</td>
                <td style="text-align:right;font-weight:600;">${fmtCurrency(item.total)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <!-- Totals -->
        <div class="totals-row">
          <div class="totals-box">
            <div class="total-line">
              <span class="lbl">Subtotal</span>
              <span class="val">${fmtCurrency(invoice?.subtotal)}</span>
            </div>
            ${invoice?.discount > 0 ? `
            <div class="total-line" style="color:#ef4444;">
              <span class="lbl" style="color:#ef4444;">Discount</span>
              <span class="val">- ${fmtCurrency(invoice.discount)}</span>
            </div>
            ` : ''}
            <div class="total-line">
              <span class="lbl">Tax (${invoice?.taxRate || 0}%)</span>
              <span class="val">${fmtCurrency(invoice?.taxAmount)}</span>
            </div>
            <div class="total-grand">
              <span>TOTAL</span>
              <span>${fmtCurrency(invoice?.totalAmount)}</span>
            </div>
          </div>
        </div>

        <!-- Payment Confirmation -->
        <div class="payment-section">
          <div class="payment-icon">✅</div>
          <div class="payment-detail">
            <div class="paid-label">Payment Received</div>
            <div class="paid-amount">${fmtCurrency(invoice?.totalAmount)}</div>
            <div class="paid-meta">
              ${methodLabel[invoice?.paymentMethod] || invoice?.paymentMethod || 'N/A'}
              ${lastPayment?.paidAt ? ` &nbsp;·&nbsp; ${fmtDate(lastPayment.paidAt)}` : invoice?.updatedAt ? ` &nbsp;·&nbsp; ${fmtDate(invoice.updatedAt)}` : ''}
            </div>
          </div>
        </div>

        <!-- Date Info -->
        <div class="info-grid" style="margin-bottom:1.5rem;">
          <div class="info-block">
            <div class="info-block-title">📅 Invoice Dates</div>
            <div class="info-row">
              <span class="info-label">Issued</span>
              <span class="info-value">${fmtDate(invoice?.issuedAt || invoice?.createdAt)}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Paid On</span>
              <span class="info-value">${fmtDate(lastPayment?.paidAt || invoice?.updatedAt)}</span>
            </div>
          </div>
          <div class="info-block">
            <div class="info-block-title">💳 Payment Summary</div>
            <div class="info-row">
              <span class="info-label">Method</span>
              <span class="info-value">${methodLabel[invoice?.paymentMethod] || '—'}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Status</span>
              <span class="info-value" style="color:#16a34a;">PAID IN FULL</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="footer">
        <div class="footer-thanks">Thank you for choosing Priyadharshana Auto Care! 🙏</div>
        <div class="footer-note">
          This is a computer-generated receipt. No signature is required.<br>
          For inquiries, please contact us at ${company.phone} or ${company.email}
        </div>
        <div class="footer-reg">Printed: ${new Date().toLocaleString('en-LK')}${company.regNo ? ` &nbsp;·&nbsp; Reg. No: ${company.regNo}` : ''}</div>
      </div>
    </div>
  </div>
</body>
</html>`

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const doc = iframe.contentDocument || iframe.contentWindow?.document
    if (!doc) return

    doc.open()
    doc.write(html)
    doc.close()

    // Slight delay to allow fonts/styles to load, then print
    const timer = setTimeout(() => {
      try {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
      } catch {
        // fallback: open in new tab
        const win = window.open('', '_blank')
        win.document.write(html)
        win.document.close()
        win.focus()
        setTimeout(() => win.print(), 600)
      }
    }, 700)

    return () => clearTimeout(timer)
  }, [html])

  return (
    <>
      {/* Invisible iframe for printing */}
      <iframe
        ref={iframeRef}
        title="receipt-print"
        style={{ position: 'fixed', top: '-9999px', left: '-9999px', width: '1px', height: '1px', border: 'none' }}
      />

      {/* Print preview overlay */}
      <div style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 9999, padding: '1rem', animation: 'rcptFadeIn 0.2s ease'
      }}>
        <style>{`@keyframes rcptFadeIn { from { opacity:0; transform:scale(0.95) } to { opacity:1; transform:scale(1) } }`}</style>
        <div style={{
          background: 'white', borderRadius: '1rem', padding: '2rem',
          maxWidth: '460px', width: '100%', textAlign: 'center',
          boxShadow: '0 32px 80px rgba(0,0,0,0.4)'
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '0.75rem' }}>🖨️</div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
            Print Receipt
          </h2>
          <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: '1.5rem', lineHeight: 1.6 }}>
            <strong style={{ color: '#0f172a' }}>{invoice?.invoiceNumber}</strong> for{' '}
            <strong style={{ color: '#0f172a' }}>{invoice?.customerId?.name}</strong>
            <br />
            The print dialog should open automatically.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <button
              onClick={() => {
                const win = window.open('', '_blank')
                win.document.write(html)
                win.document.close()
                win.focus()
                setTimeout(() => win.print(), 600)
              }}
              style={{
                padding: '0.75rem 1.5rem', background: '#0f172a', color: 'white',
                border: 'none', borderRadius: '0.625rem', fontSize: '0.9375rem',
                fontWeight: 700, cursor: 'pointer', display: 'flex',
                alignItems: 'center', justifyContent: 'center', gap: '0.5rem'
              }}
            >
              🖨️ Open Print Dialog
            </button>
            <button
              onClick={onClose}
              style={{
                padding: '0.625rem 1.5rem', background: 'transparent',
                border: '1px solid #e2e8f0', borderRadius: '0.625rem',
                fontSize: '0.875rem', fontWeight: 500, color: '#64748b',
                cursor: 'pointer'
              }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

export default ReceiptPrint
