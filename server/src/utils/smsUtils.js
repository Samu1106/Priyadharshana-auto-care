import https from 'https';

/**
 * Sends an SMS using the Notify.lk API.
 * Falls back to console.log if API credentials are not found in .env
 * 
 * @param {string} phone - The recipient's phone number
 * @param {string} message - The message content
 */
export const sendSMS = async (phone, message) => {
  const userId = process.env.NOTIFYLK_USER_ID;
  const apiKey = process.env.NOTIFYLK_API_KEY;
  const senderId = process.env.NOTIFYLK_SENDER_ID;

  if (!phone) return;

  // Formatting phone number: ensure it starts with 94 or 0 (Notify.lk handles standard SL formats)
  let formattedPhone = phone.replace(/\D/g, ''); // Remove non-numeric chars
  if (formattedPhone.startsWith('0')) {
    formattedPhone = '94' + formattedPhone.substring(1);
  }

  if (!userId || !apiKey || !senderId) {
    console.warn('\n[SMS WARNING] SMS API keys not found in .env. Skipping real SMS.');
    console.log(`[MOCK SMS SENT to ${formattedPhone}] -> ${message}\n`);
    return;
  }

  try {
    const url = `https://app.notify.lk/api/v1/send?user_id=${userId}&api_key=${apiKey}&sender_id=${senderId}&to=${formattedPhone}&message=${encodeURIComponent(message)}`;

    // Using native fetch to make the HTTP GET request
    const response = await fetch(url, {
      method: 'GET'
    });

    const data = await response.json();
    
    if (data.status === 'success') {
      console.log(`[SMS SUCCESS] Message sent to ${formattedPhone}`);
    } else {
      console.error(`[SMS ERROR] Failed to send SMS to ${formattedPhone}:`, data);
    }
  } catch (error) {
    console.error(`[SMS EXCEPTION] Error connecting to SMS Gateway:`, error.message);
  }
};
