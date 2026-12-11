import Notification from '../models/Notification.js';

// ─── GET /api/v1/notifications ─────────────────────────────────────────────
export const getMyNotifications = async (req, res, next) => {
  try {
    const query = { $or: [{ customerId: req.user._id }, { userId: req.user._id }] };
    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(50);
      
    const unreadCount = await Notification.countDocuments({ ...query, isRead: false });

    res.json({ success: true, data: notifications, unreadCount });
  } catch (err) { next(err); }
};

// ─── PATCH /api/v1/notifications/:id/read ──────────────────────────────────
export const markAsRead = async (req, res, next) => {
  try {
    const query = { _id: req.params.id, $or: [{ customerId: req.user._id }, { userId: req.user._id }] };
    const notification = await Notification.findOneAndUpdate(
      query,
      { isRead: true },
      { new: true }
    );
    if (!notification) { res.status(404); throw new Error('Notification not found'); }
    res.json({ success: true, data: notification });
  } catch (err) { next(err); }
};

// ─── PATCH /api/v1/notifications/read-all ──────────────────────────────────
export const markAllAsRead = async (req, res, next) => {
  try {
    const query = { $or: [{ customerId: req.user._id }, { userId: req.user._id }], isRead: false };
    await Notification.updateMany(
      query,
      { isRead: true }
    );
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) { next(err); }
};
