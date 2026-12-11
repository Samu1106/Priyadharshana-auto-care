import { sendEmail } from '../utils/sendEmail.js';

// ─── Service Status Update ────────────────────────────────────────────────────
/**
 * Sends a vehicle service tracking & progress update email to the customer.
 *
 * @param {object} opts
 * @param {string} opts.to                     - Customer email address
 * @param {string} opts.customerName           - Customer display name
 * @param {string} opts.vehicleNumber          - Registration / plate number
 * @param {string} opts.vehicleMake            - Vehicle make  (e.g. Toyota)
 * @param {string} opts.vehicleModel           - Vehicle model (e.g. Corolla)
 * @param {string} opts.jobCardId              - Job card reference ID
 * @param {string} opts.currentStage           - Current milestone stage label
 * @param {number} opts.percentage             - Progress percentage (0-100)
 * @param {string} [opts.notes]                - Optional mechanic notes for this update
 * @param {string} [opts.estimatedCompletion]  - Human-readable ETA (e.g. "Tomorrow, 4:00 PM")
 * @param {string} [opts.updatedBy]            - Name of staff member who made the update
 */
export const sendServiceStatusUpdateEmail = async ({
  to,
  customerName,
  vehicleNumber,
  vehicleMake,
  vehicleModel,
  jobCardId,
  currentStage,
  percentage,
  notes,
  estimatedCompletion,
  updatedBy,
}) => {
  // ── Per-stage metadata ──────────────────────────────────────────────────────
  const stageConfig = {
    'Checked-in': {
      emoji: '📋',
      badgeColor: '#64748b',
      badgeBg: '#f1f5f9',
      headline: 'Vehicle Checked-In',
      bodyText: 'Your vehicle has been received at our workshop and registered in our system. Our team will begin the diagnosis shortly.',
      nextStep: 'Sit tight — we will notify you as soon as the initial diagnosis is complete.',
    },
    'Under Diagnosis': {
      emoji: '🔍',
      badgeColor: '#b45309',
      badgeBg: '#fffbeb',
      headline: 'Diagnosis in Progress',
      bodyText: 'Our technicians are currently performing a thorough inspection of your vehicle to identify all issues and recommend the best course of action.',
      nextStep: 'You will receive an update once the diagnosis report is ready, along with any parts or cost estimates if applicable.',
    },
    'Awaiting Parts Approval': {
      emoji: '⚠️',
      badgeColor: '#c2410c',
      badgeBg: '#fff7ed',
      headline: 'Your Approval Required',
      bodyText: 'Our mechanic has identified parts that are needed for your vehicle\'s repair. Please check your inbox for a separate Parts Approval email to review and approve the listed parts.',
      nextStep: 'Approve or reject the parts request via the email link or your customer portal so repair can proceed.',
    },
    'Active Repair': {
      emoji: '🔧',
      badgeColor: '#1d4ed8',
      badgeBg: '#eff6ff',
      headline: 'Active Repair Underway',
      bodyText: 'Your vehicle is currently being repaired by our skilled technicians. All approved parts have been sourced and work is in progress.',
      nextStep: 'We will notify you once repair work is complete and the vehicle moves into final quality checks.',
    },
    'Testing & Quality Check': {
      emoji: '✅',
      badgeColor: '#059669',
      badgeBg: '#ecfdf5',
      headline: 'Quality Inspection in Progress',
      bodyText: 'Repairs are complete! Your vehicle is now undergoing our final multi-point quality inspection and road-readiness check before handover.',
      nextStep: 'You will be notified as soon as the vehicle clears all checks and is ready for pickup.',
    },
    'Ready for Pickup': {
      emoji: '🎉',
      badgeColor: '#16a34a',
      badgeBg: '#f0fdf4',
      headline: 'Your Vehicle is Ready!',
      bodyText: 'Great news! All service and quality checks have been completed. Your vehicle is ready and waiting for you at our workshop.',
      nextStep: 'Please visit us during working hours (Mon–Sat, 8:00 AM – 6:00 PM) to collect your vehicle. Your invoice is ready.',
    },
  };

  const cfg = stageConfig[currentStage] || {
    emoji: '🔔',
    badgeColor: '#64748b',
    badgeBg: '#f1f5f9',
    headline: 'Service Update',
    bodyText: 'There has been an update to your vehicle\'s service status.',
    nextStep: 'Please contact us if you have any questions.',
  };

  // ── Progress bar (inline SVG-compatible via CSS) ─────────────────────────────
  const progressBarFill = Math.min(Math.max(percentage, 0), 100);

  // ── Stage timeline pills ─────────────────────────────────────────────────────
  const allStages = [
    { label: 'Checked-in',              pct: 10  },
    { label: 'Under Diagnosis',         pct: 30  },
    { label: 'Awaiting Approval',       pct: 50  },
    { label: 'Active Repair',           pct: 70  },
    { label: 'Quality Check',           pct: 90  },
    { label: 'Ready for Pickup',        pct: 100 },
  ];

  const timelinePills = allStages.map(({ label, pct }) => {
    const isDone    = pct <  progressBarFill;
    const isCurrent = pct === progressBarFill;
    const bg     = isCurrent ? '#DC2626' : isDone ? '#16a34a' : '#e2e8f0';
    const color  = isCurrent || isDone   ? '#fff'    : '#94a3b8';
    const fw     = isCurrent ? '700'     : '500';
    return `<td style="padding:4px 6px;text-align:center;">
      <span style="display:inline-block;background:${bg};color:${color};font-size:11px;font-weight:${fw};border-radius:12px;padding:4px 10px;white-space:nowrap;">${label}</span>
    </td>`;
  }).join('');

  const estimatedRow = estimatedCompletion
    ? `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;width:42%;">Est. Completion</td>
        <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;font-weight:600;">${estimatedCompletion}</td>
      </tr>`
    : '';

  const notesRow = notes
    ? `<div style="background:#fefce8;border-left:4px solid #facc15;border-radius:0 6px 6px 0;padding:14px 16px;margin-top:20px;">
        <p style="margin:0;font-size:13px;color:#713f12;font-weight:600;">📝 Mechanic Note</p>
        <p style="margin:6px 0 0;font-size:14px;color:#451a03;">${notes}</p>
      </div>`
    : '';

  const updatedByText = updatedBy ? ` by <strong>${updatedBy}</strong>` : '';

  await sendEmail({
    to,
    subject: `Service Update: ${cfg.emoji} ${currentStage} — ${vehicleNumber}`,
    html: `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Vehicle Service Update — Priyadharshana Auto Care</title>
      </head>
      <body style="margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9;">

        <div style="max-width:580px;margin:32px auto 48px;">

          <!-- ══ HEADER ══ -->
          <div style="background:linear-gradient(135deg,#b91c1c 0%,#DC2626 60%,#ef4444 100%);border-radius:14px 14px 0 0;padding:32px 36px;">
            <table style="width:100%;border-collapse:collapse;">
              <tr>
                <td>
                  <p style="margin:0;color:rgba(255,255,255,0.7);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.12em;">Service Status Update</p>
                  <h1 style="margin:6px 0 0;color:#fff;font-size:22px;font-weight:800;line-height:1.2;">Priyadharshana Auto Care</h1>
                  <p style="margin:4px 0 0;color:rgba(255,255,255,0.75);font-size:13px;">Vehicle Service Management</p>
                </td>
                <td style="text-align:right;vertical-align:top;">
                  <span style="display:inline-block;background:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.3);border-radius:50%;width:52px;height:52px;line-height:52px;text-align:center;font-size:24px;">${cfg.emoji}</span>
                </td>
              </tr>
            </table>
          </div>

          <!-- ══ BODY ══ -->
          <div style="background:#fff;padding:32px 36px;">

            <!-- Greeting -->
            <h2 style="margin:0 0 6px;font-size:20px;color:#0f172a;font-weight:700;">${cfg.headline}</h2>
            <p style="margin:0 0 24px;color:#64748b;font-size:15px;">Hi <strong>${customerName}</strong>, here is the latest update on your vehicle's service.</p>

            <!-- Status Badge -->
            <div style="display:inline-block;background:${cfg.badgeBg};border:1px solid ${cfg.badgeColor}33;border-radius:8px;padding:10px 18px;margin-bottom:24px;">
              <span style="color:${cfg.badgeColor};font-size:15px;font-weight:700;">${cfg.emoji} ${currentStage}</span>
            </div>

            <!-- Vehicle Details Card -->
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:20px;margin-bottom:24px;">
              <p style="margin:0 0 12px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:#94a3b8;">Vehicle Details</p>
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;width:42%;">Vehicle</td>
                  <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;font-weight:600;">${vehicleMake} ${vehicleModel}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Reg. Number</td>
                  <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#DC2626;font-size:14px;font-weight:700;font-family:monospace;letter-spacing:0.05em;">${vehicleNumber}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Job Card</td>
                  <td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;font-weight:600;font-family:monospace;">#${String(jobCardId).slice(-8).toUpperCase()}</td>
                </tr>
                ${estimatedRow}
                <tr>
                  <td style="padding:8px 0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Updated</td>
                  <td style="padding:8px 0;color:#0f172a;font-size:13px;">${new Date().toLocaleString('en-LK', { dateStyle: 'medium', timeStyle: 'short' })}${updatedByText}</td>
                </tr>
              </table>
            </div>

            <!-- Progress Bar -->
            <div style="margin-bottom:24px;">
              <table style="width:100%;border-collapse:collapse;margin-bottom:8px;">
                <tr>
                  <td style="font-size:13px;color:#64748b;font-weight:600;">Service Progress</td>
                  <td style="text-align:right;font-size:14px;font-weight:800;color:#DC2626;">${progressBarFill}%</td>
                </tr>
              </table>
              <div style="background:#e2e8f0;border-radius:99px;height:10px;overflow:hidden;">
                <div style="background:linear-gradient(90deg,#DC2626,#ef4444);height:10px;width:${progressBarFill}%;border-radius:99px;"></div>
              </div>
            </div>

            <!-- Timeline Pills -->
            <div style="overflow-x:auto;margin-bottom:24px;">
              <table style="border-collapse:collapse;"><tr>${timelinePills}</tr></table>
            </div>

            <!-- Status Detail -->
            <div style="background:#f8fafc;border-radius:10px;padding:18px;margin-bottom:20px;">
              <p style="margin:0 0 6px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:#94a3b8;">Status Detail</p>
              <p style="margin:0;font-size:14px;color:#334155;line-height:1.6;">${cfg.bodyText}</p>
            </div>

            <!-- Next Steps -->
            <div style="border-left:4px solid #DC2626;padding:14px 18px;background:#fff5f5;border-radius:0 8px 8px 0;margin-bottom:20px;">
              <p style="margin:0 0 4px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#DC2626;">Next Steps</p>
              <p style="margin:0;font-size:14px;color:#1e293b;line-height:1.6;">${cfg.nextStep}</p>
            </div>

            <!-- Mechanic Notes (conditional) -->
            ${notesRow}

          </div>

          <!-- ══ CONTACT STRIP ══ -->
          <div style="background:#1e293b;padding:24px 36px;">
            <p style="margin:0 0 10px;color:rgba(255,255,255,0.5);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;">Contact Us</p>
            <table style="width:100%;border-collapse:collapse;">
              <tr>
                <td style="padding:4px 0;color:rgba(255,255,255,0.75);font-size:13px;">📍 Priyadharshana Auto Care, Colombo, Sri Lanka</td>
              </tr>
              <tr>
                <td style="padding:4px 0;color:rgba(255,255,255,0.75);font-size:13px;">📞 +94 77 000 0000</td>
              </tr>
              <tr>
                <td style="padding:4px 0;color:rgba(255,255,255,0.75);font-size:13px;">✉️ support@priyadharshana.lk</td>
              </tr>
              <tr>
                <td style="padding:4px 0;color:rgba(255,255,255,0.55);font-size:12px;">🕐 Mon – Sat &nbsp;|&nbsp; 8:00 AM – 6:00 PM</td>
              </tr>
            </table>
          </div>

          <!-- ══ FOOTER ══ -->
          <div style="background:#f1f5f9;border-radius:0 0 14px 14px;padding:18px 36px;text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">
              © ${new Date().getFullYear()} Priyadharshana Auto Care. All rights reserved.<br>
              <span style="font-size:11px;">This is an automated service notification. Please do not reply to this email.</span>
            </p>
          </div>

        </div>
      </body>
      </html>
    `,
  });
};

// ─── Appointment Confirmation ─────────────────────────────────────────────
export const sendAppointmentConfirmation = async ({ to, customerName, date, timeSlot, services, appointmentId }) => {
  const formattedDate = new Date(date).toLocaleDateString('en-LK', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  await sendEmail({
    to,
    subject: `Appointment Confirmed — ${formattedDate}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
      <body style="margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f9fafb;">
        <div style="max-width:560px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <!-- Header -->
          <div style="background:#DC2626;padding:28px 32px;">
            <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700;">Priyadharshana Auto Care</h1>
            <p style="margin:4px 0 0;color:rgba(255,255,255,0.85);font-size:13px;">Vehicle Service Management</p>
          </div>
          <!-- Body -->
          <div style="padding:32px;">
            <h2 style="margin:0 0 8px;font-size:22px;color:#0f172a;">Your Appointment is Confirmed! ✅</h2>
            <p style="margin:0 0 24px;color:#64748b;font-size:15px;">Hi ${customerName}, we look forward to seeing you.</p>
            <!-- Details Card -->
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:20px;margin-bottom:24px;">
              <table style="width:100%;border-collapse:collapse;">
                <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;width:40%;">Date</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;font-weight:600;">${formattedDate}</td></tr>
                <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Time Slot</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;font-weight:600;">${timeSlot}</td></tr>
                <tr><td style="padding:8px 0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Services</td><td style="padding:8px 0;color:#0f172a;font-size:14px;font-weight:600;">${services.join(', ')}</td></tr>
              </table>
            </div>
            <p style="color:#64748b;font-size:13px;line-height:1.6;">Please arrive 5–10 minutes before your scheduled time. You can track your vehicle's repair progress in real-time through your customer portal once your job card is created.</p>
          </div>
          <!-- Footer -->
          <div style="background:#f1f5f9;padding:20px 32px;text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} Priyadharshana Auto Care. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
  });
};

// ─── Parts Approval Request ───────────────────────────────────────────────
export const sendPartsApprovalEmail = async ({ to, customerName, jobCardId, parts, totalCost, approvalToken }) => {
  const approvalUrl = `${process.env.CLIENT_URL}/approve-parts/${approvalToken}`;
  const partsRows = parts.map(p =>
    `<tr>
      <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;">${p.name}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:14px;text-align:center;">${p.quantity}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;text-align:right;">LKR ${(p.unitPrice * p.quantity).toLocaleString()}</td>
    </tr>`
  ).join('');

  await sendEmail({
    to,
    subject: 'Parts Approval Required — Your Vehicle Service',
    html: `
      <!DOCTYPE html>
      <html>
      <body style="margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f9fafb;">
        <div style="max-width:560px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <div style="background:#DC2626;padding:28px 32px;">
            <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700;">Parts Approval Required ⚠️</h1>
          </div>
          <div style="padding:32px;">
            <p style="margin:0 0 16px;color:#64748b;font-size:15px;">Hi ${customerName}, your mechanic has identified parts needed for your vehicle's repair.</p>
            <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:20px;">
              <thead><tr style="background:#f8fafc;">
                <th style="padding:10px 12px;text-align:left;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Part</th>
                <th style="padding:10px 12px;text-align:center;font-size:12px;color:#64748b;text-transform:uppercase;">Qty</th>
                <th style="padding:10px 12px;text-align:right;font-size:12px;color:#64748b;text-transform:uppercase;">Cost</th>
              </tr></thead>
              <tbody>${partsRows}</tbody>
              <tfoot><tr style="background:#fef2f2;">
                <td colspan="2" style="padding:10px 12px;font-weight:700;color:#0f172a;font-size:14px;">Total</td>
                <td style="padding:10px 12px;font-weight:700;color:#DC2626;font-size:14px;text-align:right;">LKR ${totalCost.toLocaleString()}</td>
              </tr></tfoot>
            </table>
            <p style="color:#64748b;font-size:13px;margin-bottom:24px;">This link expires in 48 hours. If you do not respond, your mechanic will contact you directly.</p>
            <div style="text-align:center;margin-bottom:16px;">
              <a href="${approvalUrl}" style="display:inline-block;background:#DC2626;color:#fff;padding:14px 32px;border-radius:8px;font-weight:700;font-size:15px;text-decoration:none;">Review & Approve Parts →</a>
            </div>
          </div>
          <div style="background:#f1f5f9;padding:20px 32px;text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} Priyadharshana Auto Care</p>
          </div>
        </div>
      </body>
      </html>
    `,
  });
};

// ─── Ready for Pickup ─────────────────────────────────────────────────────
export const sendReadyForPickupEmail = async ({ to, customerName, vehicleMake, vehicleModel, registrationNumber }) => {
  await sendEmail({
    to,
    subject: `Your Vehicle is Ready for Pickup! 🎉`,
    html: `
      <!DOCTYPE html>
      <html>
      <body style="margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f9fafb;">
        <div style="max-width:560px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <div style="background:#16a34a;padding:28px 32px;">
            <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700;">Vehicle Ready for Pickup! 🎉</h1>
          </div>
          <div style="padding:32px;">
            <p style="margin:0 0 16px;color:#64748b;font-size:15px;">Hi ${customerName}, great news!</p>
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:20px;margin-bottom:24px;">
              <p style="margin:0;font-size:16px;font-weight:700;color:#166534;">Your ${vehicleMake} ${vehicleModel} (${registrationNumber}) has completed all service checks and is ready for collection.</p>
            </div>
            <p style="color:#64748b;font-size:13px;">Please visit us during our working hours to collect your vehicle. Your invoice is ready and can be viewed in your customer portal.</p>
          </div>
          <div style="background:#f1f5f9;padding:20px 32px;text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} Priyadharshana Auto Care</p>
          </div>
        </div>
      </body>
      </html>
    `,
  });
};

// ─── Payment Receipt ──────────────────────────────────────────────────────
export const sendPaymentReceiptEmail = async ({ to, customerName, invoiceNumber, amount, method, balanceDue }) => {
  await sendEmail({
    to,
    subject: `Payment Receipt — ${invoiceNumber}`,
    html: `
      <!DOCTYPE html>
      <html>
      <body style="margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f9fafb;">
        <div style="max-width:560px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <div style="background:#DC2626;padding:28px 32px;">
            <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700;">Payment Received</h1>
            <p style="margin:4px 0 0;color:rgba(255,255,255,0.85);font-size:13px;">${invoiceNumber}</p>
          </div>
          <div style="padding:32px;">
            <p style="color:#64748b;font-size:15px;">Hi ${customerName}, we've received your payment.</p>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:20px;margin-bottom:16px;">
              <table style="width:100%;border-collapse:collapse;">
                <tr><td style="padding:6px 0;color:#64748b;font-size:13px;">Amount Paid</td><td style="padding:6px 0;color:#16a34a;font-size:16px;font-weight:700;text-align:right;">LKR ${amount.toLocaleString()}</td></tr>
                <tr><td style="padding:6px 0;color:#64748b;font-size:13px;">Method</td><td style="padding:6px 0;color:#0f172a;font-size:14px;font-weight:600;text-align:right;text-transform:capitalize;">${method}</td></tr>
                ${balanceDue > 0 ? `<tr><td style="padding:6px 0;color:#64748b;font-size:13px;">Balance Due</td><td style="padding:6px 0;color:#DC2626;font-size:14px;font-weight:700;text-align:right;">LKR ${balanceDue.toLocaleString()}</td></tr>` : '<tr><td colspan="2" style="padding:8px 0;color:#16a34a;font-weight:700;font-size:14px;text-align:center;">✅ Fully Paid</td></tr>'}
              </table>
            </div>
          </div>
          <div style="background:#f1f5f9;padding:20px 32px;text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;">© ${new Date().getFullYear()} Priyadharshana Auto Care</p>
          </div>
        </div>
      </body>
      </html>
    `,
  });
};
