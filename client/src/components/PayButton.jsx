import React, { useState } from 'react';
import { toast } from 'sonner';
import api from '../lib/api.js';

// Always use the Sandbox SDK for testing
const PAYHERE_PRIMARY_URL  = 'https://sandbox.payhere.lk/lib/payhere.js';
const PAYHERE_FALLBACK_URL = 'https://www.payhere.lk/lib/payhere.js';

/**
 * Injects a <script> tag and resolves when it fires the 'load' event,
 * or rejects on 'error'. Removes any previously-failed tag for the same src first.
 */
function injectScript(src) {
  return new Promise((resolve, reject) => {
    // Remove a previously failed tag so the browser retries the fetch
    const stale = document.querySelector(`script[src="${src}"]`);
    if (stale) stale.remove();

    const s = document.createElement('script');
    s.type  = 'text/javascript';
    s.src   = src;
    // Use onload/onerror (not addEventListener) for maximum browser compat
    s.onload  = () => resolve(s);
    s.onerror = () => reject(new Error(`Script load failed: ${src}`));
    document.head.appendChild(s);
  });
}

/**
 * Polls window.payhere every 50 ms for up to `maxMs` milliseconds after
 * the script fires its load event. The PayHere SDK performs its own setup
 * synchronously after the load event, so window.payhere may not be set
 * at the exact moment onload fires — hence the poll.
 */
function waitForPayhere(maxMs = 3000) {
  return new Promise((resolve, reject) => {
    if (window.payhere) return resolve(window.payhere);
    const deadline = Date.now() + maxMs;
    const iv = setInterval(() => {
      if (window.payhere) {
        clearInterval(iv);
        resolve(window.payhere);
      } else if (Date.now() > deadline) {
        clearInterval(iv);
        reject(new Error('window.payhere not found after script loaded.'));
      }
    }, 50);
  });
}

/**
 * Loads the PayHere SDK with primary → fallback URL strategy.
 *
 * Flow:
 *  1. window.payhere already set  →  return immediately (fast path).
 *  2. Inject primary URL, poll for window.payhere  →  resolve.
 *  3. If primary fails, inject fallback URL, poll again  →  resolve.
 *  4. Both fail  →  reject with a clear message.
 */
async function loadPayHereSDK() {
  // Fast path — SDK already available
  if (window.payhere) return window.payhere;

  // Try primary URL
  try {
    console.debug('[PayButton] Loading PayHere SDK from primary URL…');
    await injectScript(PAYHERE_PRIMARY_URL);
    return await waitForPayhere(3000);
  } catch (primaryErr) {
    console.warn('[PayButton] Primary SDK URL failed, trying fallback:', primaryErr.message);
  }

  // Try fallback URL
  try {
    console.debug('[PayButton] Loading PayHere SDK from fallback URL…');
    await injectScript(PAYHERE_FALLBACK_URL);
    return await waitForPayhere(3000);
  } catch (fallbackErr) {
    console.error('[PayButton] Fallback SDK URL also failed:', fallbackErr.message);
    throw new Error(
      'PayHere SDK could not be loaded from either URL. ' +
      'Please check your internet connection or disable any ad-blockers.'
    );
  }
}

/**
 * PayButton — initiates a PayHere (Sandbox) payment session.
 *
 * Props:
 *   invoiceId  {string}   - MongoDB ObjectId of the invoice to pay
 *   amount     {number}   - Display amount (LKR) for button label
 *   onSuccess  {Function} - Called when PayHere fires onCompleted
 */
const PayButton = ({ invoiceId, amount, onSuccess }) => {
  const [loading, setLoading] = useState(false);

  const handlePayment = async () => {
    try {
      setLoading(true);

      // ── Step 1: Ensure SDK is available (dynamic fallback if <head> tag was blocked) ──
      let payhere;
      try {
        payhere = await loadPayHereSDK();
      } catch (sdkErr) {
        console.error('[PayButton] SDK load failed:', sdkErr);
        toast.error(
          'PayHere SDK could not be loaded. ' +
          'Please disable any ad-blockers and try again, or check your internet connection.'
        );
        setLoading(false);
        return;
      }

      // ── Step 2: Fetch signed payment data from backend ──
      const response = await api.post('/payments/initiate', { invoiceId });
      const paymentData = response.data.paymentData;

      // ── Step 3: Validate all required PayHere fields are present ──────────
      // PayHere returns "Unauthorized payment request" if any mandatory field is missing.
      const requiredFields = [
        'sandbox', 'merchant_id', 'return_url', 'cancel_url', 'notify_url',
        'order_id', 'items', 'amount', 'currency', 'hash',
        'first_name', 'last_name', 'email', 'phone', 'address', 'city', 'country',
      ];
      const missingFields = requiredFields.filter(
        (f) => paymentData[f] === undefined || paymentData[f] === null || paymentData[f] === ''
      );
      if (missingFields.length > 0) {
        console.error('[PayButton] Missing PayHere fields:', missingFields);
        toast.error(`Payment setup error: missing fields — ${missingFields.join(', ')}`);
        setLoading(false);
        return;
      }

      // Explicitly set sandbox to true for frontend SDK
      paymentData.sandbox = true;

      // Log the exact payload (visible in browser DevTools console)
      console.log('[PayButton] Final PayHere payload:', JSON.stringify(paymentData, null, 2));

      // ── Step 4: Register event handlers (re-assigned each click to avoid stale closures) ──

      payhere.onCompleted = async function onCompleted(orderId) {
        console.log('[PayButton] Payment completed. OrderID:', orderId);
        
        // ─── LOCALHOST TESTING WORKAROUND ───
        // PayHere cannot send webhooks to localhost. We manually trigger success.
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
           try {
              await api.post('/payments/local-success', { invoiceId });
              console.log('Local backend updated successfully.');
           } catch (err) {
              console.error('Local update failed:', err);
           }
        }
        
        toast.success('Payment successful!');
        setLoading(false);
        if (onSuccess) onSuccess(orderId);
      };

      payhere.onDismissed = function onDismissed() {
        console.log('[PayButton] Payment dismissed by user.');
        toast.info('Payment cancelled.');
        setLoading(false);
      };

      payhere.onError = function onError(error) {
        console.error('[PayButton] PayHere error:', error);
        toast.error('Payment error: ' + error);
        setLoading(false);
      };

      // ── Step 5: Launch the payment popup ─────────────────────────────────
      payhere.startPayment(paymentData);

    } catch (error) {
      console.error('[PayButton] Failed to initiate payment:', error);
      const msg =
        error.response?.data?.message ||
        error.message ||
        'Failed to initiate payment. Please try again.';
      toast.error(msg);
      setLoading(false);
    }
  };

  return (
    <>
      <button
        id={`pay-btn-${invoiceId}`}
        onClick={handlePayment}
        disabled={loading}
        className="payhere-btn"
      >
        {loading ? 'Processing…' : 'Pay Now'}
      </button>
      <style>{`
        .payhere-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: #2563eb;
          color: white;
          font-weight: 600;
          font-size: 0.85rem;
          padding: 0.55rem 1.25rem;
          border-radius: 6px;
          border: none;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.2), 0 2px 4px -2px rgba(37, 99, 235, 0.1);
          font-family: 'Inter', system-ui, sans-serif;
          letter-spacing: 0.01em;
        }
        .payhere-btn:hover:not(:disabled) {
          background: #1d4ed8;
          box-shadow: 0 6px 8px -1px rgba(37, 99, 235, 0.25), 0 3px 6px -3px rgba(37, 99, 235, 0.15);
          transform: translateY(-1px);
        }
        .payhere-btn:active:not(:disabled) {
          transform: translateY(0);
          box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);
        }
        .payhere-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          background: #94a3b8;
          box-shadow: none;
        }
      `}</style>
    </>
  );
};

export default PayButton;
