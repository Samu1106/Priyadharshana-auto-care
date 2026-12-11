import crypto from 'crypto';
import Invoice from '../models/Invoice.js';
import JobCard from '../models/JobCard.js';
import { sendPaymentReceiptEmail } from '../services/emailService.js';

// Warn on startup if PayHere credentials are missing
if (!process.env.PAYHERE_MERCHANT_ID || !process.env.PAYHERE_MERCHANT_SECRET) {
  console.warn('WARNING: PAYHERE_MERCHANT_ID or PAYHERE_MERCHANT_SECRET is not set in environment variables.');
}


// ─── POST /api/priyadharshana-auto-care/payments/initiate ───────────────
export const initiatePayHere = async (req, res, next) => {
  try {
    // Read credentials at request-time so --update-env reloads take effect
    const merchantId     = String(process.env.PAYHERE_MERCHANT_ID || '').trim();
    const rawSecret      = String(process.env.PAYHERE_MERCHANT_SECRET || '').trim();
    const payhereMode    = (process.env.PAYHERE_MODE || 'sandbox').toLowerCase();
    const isSandbox      = payhereMode === 'sandbox';

    if (!merchantId || !rawSecret) {
      throw new Error('PayHere credentials are not configured in the environment.');
    }

    const { invoiceId } = req.body;
    if (!invoiceId) {
      res.status(400); throw new Error('Invoice ID is required');
    }

    const invoice = await Invoice.findById(invoiceId).populate('customerId');
    if (!invoice) {
      res.status(404); throw new Error('Invoice not found');
    }

    if (invoice.paymentStatus === 'PAID') {
      res.status(400); throw new Error('Invoice is already paid');
    }

    // order_id: use invoiceNumber (e.g. INV-2026-0008) so PayHere popup shows the correct human-readable ID
    const order_id = invoice.invoiceNumber;

    // amount: exactly 2 decimal places, no commas — e.g. "1500.00"
    const rawAmount = parseFloat(
      invoice.balanceDue != null ? invoice.balanceDue : invoice.totalAmount
    );
    if (isNaN(rawAmount) || rawAmount <= 0) {
      res.status(400); throw new Error('Invalid invoice amount');
    }
    const amount   = rawAmount.toFixed(2);
    const currency = 'LKR';

    // ── PayHere official hash formula ────────────────────────────────────
    // Step 1: MD5 of raw merchant secret → uppercase hex
    const hashedSecret = crypto
      .createHash('md5')
      .update(rawSecret)
      .digest('hex')
      .toUpperCase();

    // Step 2: Concatenate all fields (NO separators)
    const hashInput = merchantId + order_id + amount + currency + hashedSecret;

    // Step 3: MD5 of concatenated string → uppercase hex → final hash
    const hash = crypto
      .createHash('md5')
      .update(hashInput)
      .digest('hex')
      .toUpperCase();

    // ── DIAGNOSTIC LOG — visible in PM2 logs (pm2 logs autocare-backend) ──
    // Hash debug logs removed for production

    const apiUrl = process.env.API_URL || 'http://localhost:5000';

    // Return exactly the same values used in the hash — any mismatch causes Unauthorized
    res.json({
      success: true,
      paymentData: {
        sandbox:     isSandbox,          // MUST be true for sandbox merchant accounts
        merchant_id: merchantId,          // plain string, no quotes
        return_url:  `${process.env.CLIENT_URL}/customer/invoices`,
        cancel_url:  `${process.env.CLIENT_URL}/customer/invoices`,
        notify_url:  `${apiUrl}/api/v1/payments/notify`,
        order_id,                         // EXACT same string used in hash
        items:       `Invoice ${invoice.invoiceNumber}`,
        amount,                           // EXACT same string used in hash ("1500.00")
        currency,                         // EXACT same string used in hash ("LKR")
        hash,
        first_name:  invoice.customerId?.name?.split(' ')[0]                    || 'Customer',
        last_name:   invoice.customerId?.name?.split(' ').slice(1).join(' ')    || 'N/A',
        email:       invoice.customerId?.email                                   || 'test@test.com',
        phone:       invoice.customerId?.phone                                   || '0771234567',
        address:     invoice.customerId?.address                                 || 'N/A',
        city:        'Colombo',
        country:     'Sri Lanka',
      }
    });
  } catch (error) {
    next(error);
  }
};


// ─── POST /api/priyadharshana-auto-care/payments/notify ─────────────────

export const handlePayHereNotify = async (req, res, next) => {
  try {
    // Read at request-time so env reloads take effect
    const MERCHANT_ID     = String(process.env.PAYHERE_MERCHANT_ID || '').trim();
    const MERCHANT_SECRET = String(process.env.PAYHERE_MERCHANT_SECRET || '').trim();

    if (!MERCHANT_ID || !MERCHANT_SECRET) {
      console.error('PayHere webhook received but credentials are not configured.');
      return res.status(500).send('Server Error: Missing configuration');
    }

    const {
      merchant_id,
      order_id,
      payhere_amount,
      payhere_currency,
      status_code,
      md5sig
    } = req.body;

    // Validate signature
    const hashedSecret = crypto.createHash('md5').update(MERCHANT_SECRET).digest('hex').toUpperCase();
    const hashData = merchant_id + order_id + payhere_amount + payhere_currency + status_code + hashedSecret;
    const generatedSig = crypto.createHash('md5').update(hashData).digest('hex').toUpperCase();

    if (generatedSig !== md5sig) {
      return res.status(400).send('Invalid signature');
    }

    // status_code 2 is SUCCESS
    if (status_code === '2') {
      const invoice = await Invoice.findOne({ invoiceNumber: order_id }).populate('customerId');
      if (invoice && invoice.paymentStatus !== 'PAID') {
        await Invoice.updateOne(
          { _id: invoice._id },
          {
            $set: {
              paidAmount: invoice.totalAmount,
              paymentStatus: 'PAID',
              paymentMethod: 'ONLINE',
              payherePaymentId: req.body.payment_id,
              paidAt: new Date()
            }
          }
        );

        if (invoice.customerId?.email) {
          sendPaymentReceiptEmail({
            to: invoice.customerId.email,
            customerName: invoice.customerId.name,
            invoiceNumber: invoice.invoiceNumber,
            amount: invoice.totalAmount,
            method: 'ONLINE',
            balanceDue: invoice.balanceDue
          }).catch(console.error);
        }

        // Set JobCard milestone to "Ready for Pickup" if it isn't already
        const jobCard = await JobCard.findById(invoice.jobCardId);
        if (jobCard && jobCard.currentMilestone?.stage !== 'Ready for Pickup' && jobCard.currentMilestone?.stage !== 'Completed') {
          jobCard.currentMilestone = { stage: 'Ready for Pickup', percentage: 95, updatedAt: new Date() };
          jobCard.actualCompletionDate = new Date();
          jobCard.milestoneHistory.push({
            stage: 'Ready for Pickup',
            percentage: 95,
            updatedBy: invoice.customerId._id, // customer is acting via online payment
            timestamp: new Date(),
            notes: 'Invoice settled online via PayHere. Vehicle is ready for pickup.',
          });
          await jobCard.save();
        }
      }
    }

    // PayHere requires a 200 OK response
    res.status(200).send('OK');
  } catch (error) {
    console.error('PayHere Notify Error:', error);
    return res.status(500).send('Internal Server Error');
  }
};

// ─── LOCALHOST TESTING ONLY ──────────────────────────────────────────────
export const simulatePayHereSuccess = async (req, res, next) => {
  try {
    const { invoiceId } = req.body;
    if (!invoiceId) return res.status(400).json({ success: false, message: 'Invoice ID required' });
    
    const invoice = await Invoice.findById(invoiceId).populate('customerId').populate('jobCardId');
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

    await Invoice.updateOne(
      { _id: invoice._id },
      {
        $set: {
          paymentStatus: 'PAID',
          paidAmount: invoice.totalAmount,
          balanceDue: 0,
          paidAt: new Date(),
          paymentMethod: 'ONLINE'
        }
      }
    );
    
    // Auto-update Job Card if needed
    if (invoice.jobCardId) {
        const JobCard = (await import('../models/JobCard.js')).default;
        await JobCard.updateOne({ _id: invoice.jobCardId._id }, { $set: { paymentStatus: 'PAID' } });
    }

    res.json({ success: true, message: 'Local payment simulation successful' });
  } catch (error) {
    console.error('Local Sim Error:', error);
    next(error);
  }
};

// ─── POST /api/priyadharshana-auto-care/payments/:id/cash ───────────────
export const recordCashPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const invoice = await Invoice.findById(id).populate('customerId');
    
    if (!invoice) {
      res.status(404); throw new Error('Invoice not found');
    }

    if (invoice.paymentStatus === 'PAID') {
      res.status(400); throw new Error('Invoice is already paid');
    }

    invoice.paidAmount = invoice.totalAmount;
    invoice.paymentStatus = 'PAID';
    invoice.paymentMethod = 'CASH';
    invoice.paidAt = new Date();
    await invoice.save();

    if (invoice.customerId?.email) {
      sendPaymentReceiptEmail({
        to: invoice.customerId.email,
        customerName: invoice.customerId.name,
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.totalAmount,
        method: 'CASH',
        balanceDue: invoice.balanceDue
      }).catch(console.error);
    }

    res.json({ success: true, message: 'Cash payment recorded', data: invoice });
  } catch (error) {
    next(error);
  }
};
