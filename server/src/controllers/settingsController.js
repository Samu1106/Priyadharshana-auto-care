import Settings from '../models/Settings.js';

// Default settings to seed on first run
export const DEFAULT_SETTINGS = [
  { key: 'slot_capacity', value: 3, description: 'Max appointments per 1-hour time slot' },
  { key: 'working_hours', value: { start: '08:00', end: '18:00' }, description: 'Workshop operating hours' },
  { key: 'working_days', value: [1, 2, 3, 4, 5, 6], description: 'Working days (0=Sun, 6=Sat)' },
  { key: 'shop_name', value: 'Priyadharshana Auto Care', description: 'Business name' },
  { key: 'shop_phone', value: '', description: 'Business contact phone' },
  { key: 'shop_address', value: '', description: 'Business address' },
  { key: 'tax_rate', value: 0, description: 'Invoice tax rate (percentage)' },
  { key: 'currency', value: 'LKR', description: 'Currency code' },
];

// ─── Seed default settings (called on startup) ────────────────────────────
export const seedDefaultSettings = async () => {
  for (const setting of DEFAULT_SETTINGS) {
    await Settings.findOneAndUpdate(
      { key: setting.key },
      { $setOnInsert: setting },
      { upsert: true, new: true }
    );
  }
  console.log('✅ Default settings seeded');
};

// ─── GET /api/v1/settings ─────────────────────────────────────────────────
export const getAllSettings = async (req, res, next) => {
  try {
    const settings = await Settings.find().sort({ key: 1 });
    // Convert to key-value map for easy frontend access
    const settingsMap = settings.reduce((acc, s) => {
      acc[s.key] = s.value;
      return acc;
    }, {});
    res.json({ success: true, data: settingsMap, raw: settings });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/settings/:key ────────────────────────────────────────────
export const getSettingByKey = async (req, res, next) => {
  try {
    const setting = await Settings.findOne({ key: req.params.key });
    if (!setting) { res.status(404); throw new Error(`Setting '${req.params.key}' not found`); }
    res.json({ success: true, data: setting });
  } catch (err) { next(err); }
};

// ─── PATCH /api/v1/settings/:key ──────────────────────────────────────────
export const updateSetting = async (req, res, next) => {
  try {
    const { value } = req.body;
    if (value === undefined) { res.status(400); throw new Error('value is required'); }

    const setting = await Settings.findOneAndUpdate(
      { key: req.params.key },
      { value, updatedBy: req.user._id, updatedAt: new Date() },
      { new: true, upsert: true }
    );
    res.json({ success: true, message: 'Setting updated', data: setting });
  } catch (err) { next(err); }
};
