import { z } from 'zod';
import { startOfDay, endOfDay, parseISO, format, addHours, isWeekend } from 'date-fns';
import Appointment from '../models/Appointment.js';
import JobCard from '../models/JobCard.js';
import Vehicle from '../models/Vehicle.js';
import Customer from '../models/Customer.js';
import Settings from '../models/Settings.js';
import Notification from '../models/Notification.js';
import { createJobCardFromAppointment } from '../services/jobCardService.js';
import { sendAppointmentConfirmation } from '../services/emailService.js';
import { sendSMS } from '../utils/smsUtils.js';

// ─── Helpers ──────────────────────────────────────────────────────────────

/** Generate 1-hour slot labels from working hours (e.g. "09:00-10:00") */
const generateSlotLabels = (startStr, endStr) => {
  const [sh, sm] = startStr.split(':').map(Number);
  const [eh] = endStr.split(':').map(Number);
  const slots = [];
  for (let h = sh; h < eh; h++) {
    const from = `${String(h).padStart(2, '0')}:${String(sm).padStart(2, '0')}`;
    const to   = `${String(h + 1).padStart(2, '0')}:${String(sm).padStart(2, '0')}`;
    slots.push(`${from}-${to}`);
  }
  return slots;
};

/** Load slot_capacity and working_hours from Settings */
const getSlotSettings = async () => {
  const docs = await Settings.find({ key: { $in: ['slot_capacity', 'working_hours', 'working_days'] } });
  const map = Object.fromEntries(docs.map(d => [d.key, d.value]));
  return {
    capacity: Number(map.slot_capacity) || 3,
    workingHours: map.working_hours || { start: '08:00', end: '18:00' },
    workingDays: map.working_days || [1, 2, 3, 4, 5, 6],
  };
};

// ─── GET /api/v1/appointments/slots?date=YYYY-MM-DD ───────────────────────
export const getAvailableSlots = async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!date) { res.status(400); throw new Error('date query param is required (YYYY-MM-DD)'); }

    const parsed = parseISO(date);
    const { capacity, workingHours, workingDays } = await getSlotSettings();

    // Check if the requested day is a working day
    const dayOfWeek = parsed.getDay(); // 0=Sun, 6=Sat
    if (!workingDays.includes(dayOfWeek)) {
      return res.json({ success: true, date, slots: [], message: 'Workshop closed on this day' });
    }

    // Get booked appointments for the date (not cancelled)
    const booked = await Appointment.find({
      date: { $gte: startOfDay(parsed), $lte: endOfDay(parsed) },
      status: { $nin: ['cancelled'] },
    }).select('timeSlot');

    // Count per slot
    const bookedCount = {};
    booked.forEach(a => { bookedCount[a.timeSlot] = (bookedCount[a.timeSlot] || 0) + 1; });

    // Build slot availability response
    const slotLabels = generateSlotLabels(workingHours.start, workingHours.end);
    const slots = slotLabels.map(label => ({
      slot: label,
      booked: bookedCount[label] || 0,
      capacity,
      available: capacity - (bookedCount[label] || 0),
      isFull: (bookedCount[label] || 0) >= capacity,
    }));

    res.json({ success: true, date, slots, capacity });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/appointments ─────────────────────────────────────────────
export const getAppointments = async (req, res, next) => {
  try {
    const { status, date, page = 1, limit = 20 } = req.query;
    const filter = {};

    // Customers only see their own appointments
    if (req.user.role === 'customer') filter.customerId = req.user._id;

    if (status) filter.status = status;
    if (date) {
      const parsed = parseISO(date);
      filter.date = { $gte: startOfDay(parsed), $lte: endOfDay(parsed) };
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [appointments, total] = await Promise.all([
      Appointment.find(filter)
        .populate('customerId', 'name email phone')
        .populate('vehicleId', 'make model year registrationNumber color')
        .populate('assignedTo', 'name role')
        .populate('jobCardId', 'currentMilestone')
        .sort({ createdAt: -1 })
        .skip(skip).limit(Number(limit)),
      Appointment.countDocuments(filter),
    ]);

    res.json({ success: true, data: appointments, pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / Number(limit)) } });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/appointments/:id ─────────────────────────────────────────
export const getAppointmentById = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'make model year registrationNumber color fuelType')
      .populate('assignedTo', 'name role specializations')
      .populate('jobCardId');

    if (!appointment) { res.status(404); throw new Error('Appointment not found'); }
    if (req.user.role === 'customer' && appointment.customerId._id.toString() !== req.user._id.toString()) {
      res.status(403); throw new Error('Access denied');
    }
    res.json({ success: true, data: appointment });
  } catch (err) { next(err); }
};

// ─── POST /api/v1/appointments — Create booking ───────────────────────────
const bookingSchema = z.object({
  vehicleId: z.string().min(1, 'Vehicle is required'),
  date: z.string().min(1, 'Date is required'),
  timeSlot: z.string().min(1, 'Time slot is required'),
  services: z.array(z.string()).min(1, 'Select at least one service'),
  description: z.string().optional(),
  images: z.array(z.string()).optional(),
});

export const createAppointment = async (req, res, next) => {
  try {
    const data = bookingSchema.parse(req.body);
    const parsed = parseISO(data.date);

    // Determine customerId (customer books for themselves; staff can book for customer)
    const customerId = req.user.role === 'customer'
      ? req.user._id
      : req.body.customerId;
    if (!customerId) { res.status(400); throw new Error('customerId is required for staff bookings'); }

    // Validate vehicle belongs to customer
    const vehicle = await Vehicle.findById(data.vehicleId);
    if (!vehicle) { res.status(404); throw new Error('Vehicle not found'); }
    if (req.user.role === 'customer' && vehicle.customerId.toString() !== req.user._id.toString()) {
      res.status(403); throw new Error('Vehicle does not belong to this customer');
    }

    // Ensure the vehicle doesn't already have an appointment on this day
    const existingVehicleAppt = await Appointment.findOne({
      vehicleId: data.vehicleId,
      date: { $gte: startOfDay(parsed), $lte: endOfDay(parsed) },
      status: { $nin: ['cancelled'] }
    });

    if (existingVehicleAppt) {
      res.status(400);
      throw new Error('This vehicle already has an appointment scheduled on this date.');
    }

    // Check slot capacity
    const { capacity, workingDays } = await getSlotSettings();
    const dayOfWeek = parsed.getDay();
    if (!workingDays.includes(dayOfWeek)) { res.status(400); throw new Error('Workshop is closed on this day'); }

    const slotCount = await Appointment.countDocuments({
      date: { $gte: startOfDay(parsed), $lte: endOfDay(parsed) },
      timeSlot: data.timeSlot,
      status: { $nin: ['cancelled'] },
    });
    if (slotCount >= capacity) { res.status(409); throw new Error('This time slot is fully booked. Please choose another slot.'); }

    const appointment = await Appointment.create({
      customerId,
      vehicleId: data.vehicleId,
      date: parsed,
      timeSlot: data.timeSlot,
      services: data.services,
      description: data.description,
      images: data.images || [],
    });

    // Populate for response and email
    await appointment.populate(['customerId', 'vehicleId']);

    // Emit real-time event to owner dashboard
    if (req.io) {
      req.io.to('owner-dashboard').emit('appointment:new', {
        appointmentId: appointment._id,
        customer: appointment.customerId?.name,
        date: format(parsed, 'yyyy-MM-dd'),
        timeSlot: data.timeSlot,
        services: data.services,
      });
    }

    // (Confirmation email will be sent when the owner confirms the appointment)

    res.status(201).json({ success: true, message: 'Appointment booked successfully', data: appointment });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── PATCH /api/v1/appointments/:id ──────────────────────────────────────
const updateSchema = z.object({
  status: z.string().optional(),
  assignedTo: z.string().optional().nullable(),
  date: z.string().optional(),
  timeSlot: z.string().optional(),
}).refine(d => Object.keys(d).length > 0, { message: 'At least one field is required' });

export const updateAppointment = async (req, res, next) => {
  try {
    const data = updateSchema.parse(req.body);
    const appointment = await Appointment.findById(req.params.id).populate('customerId', 'name email phone');
    if (!appointment) { res.status(404); throw new Error('Appointment not found'); }

    // Normalize role safely
    const role = (req.user?.role || '').toLowerCase();
    const isStaff = ['owner', 'mechanic', 'employee'].includes(role);

    // Customers can only cancel their own appointments
    if (!isStaff && role === 'customer') {
      if (appointment.customerId._id.toString() !== req.user._id.toString()) {
        res.status(403); throw new Error('Access denied');
      }
      if (req.body.status && req.body.status.toUpperCase() !== 'CANCELLED') {
        return res.status(403).json({
          success: false,
          message: 'Customers can only cancel appointments'
        });
      }
    }

    const prevStatus = appointment.status;
    Object.assign(appointment, data);
    if (data.date) appointment.date = parseISO(data.date);
    await appointment.save();

    // Sync assignedTo with Job Card if it exists
    if (data.assignedTo && appointment.jobCardId) {
      await JobCard.findByIdAndUpdate(appointment.jobCardId, { mechanicId: data.assignedTo });
    }

    // Auto-create JobCard when transitioning to in-progress
    if (data.status === 'in-progress' && prevStatus !== 'in-progress') {
      // Check if vehicle already has an active JobCard
      const activeJobCard = await JobCard.findOne({
        vehicleId: appointment.vehicleId,
        'currentMilestone.stage': { $nin: ['Ready for Pickup', 'Completed', 'Handed Over'] }
      });

      if (activeJobCard && activeJobCard.appointmentId?.toString() !== appointment._id.toString()) {
        res.status(400);
        throw new Error('This vehicle is already in the workshop with an active repair job.');
      }

      const jobCard = await createJobCardFromAppointment(appointment, req.user._id);
      // Emit live event
      if (req.io) {
        req.io.to('owner-dashboard').emit('jobcard:created', {
          jobCardId: jobCard._id,
          appointmentId: appointment._id,
        });
        if (jobCard.mechanicId) {
          req.io.to(jobCard.mechanicId.toString()).emit('notification:new');
        }
      }
    } else if (data.status === 'confirmed' && prevStatus !== 'confirmed') {
      const dateStr = format(appointment.date, 'yyyy-MM-dd');
      const vehicleMake = appointment.vehicleId ? appointment.vehicleId.make : 'your vehicle';
      const notif = await Notification.create({
        customerId: appointment.customerId._id || appointment.customerId,
        title: 'Appointment Approved',
        message: `✅ Your appointment for ${vehicleMake} on ${dateStr} has been Approved!`,
        type: 'appointment'
      });
      if (req.io) req.io.to(`customer:${notif.customerId}`).emit('notification:new', notif);

      // Send the actual confirmation email
      if (appointment.customerId?.email) {
        sendAppointmentConfirmation({
          to: appointment.customerId.email,
          customerName: appointment.customerId.name,
          date: appointment.date,
          timeSlot: appointment.timeSlot,
          services: appointment.services,
          appointmentId: appointment._id,
        }).catch(err => console.error('Email error:', err.message));
      }
      
      // Send an SMS notification
      if (appointment.customerId?.phone) {
        sendSMS(
          appointment.customerId.phone,
          `Dear ${appointment.customerId.name}, your appointment for ${vehicleMake} on ${dateStr} at ${appointment.timeSlot} has been Confirmed by Priyadharshana Auto Care.`
        );
      }
    } else if (data.status === 'cancelled' && prevStatus !== 'cancelled' && role !== 'customer') {
      const dateStr = format(appointment.date, 'yyyy-MM-dd');
      const notif = await Notification.create({
        customerId: appointment.customerId._id || appointment.customerId,
        title: 'Appointment Declined',
        message: `❌ Your appointment on ${dateStr} was declined. Please contact us for details.`,
        type: 'appointment'
      });
      if (req.io) req.io.to(`customer:${notif.customerId}`).emit('notification:new', notif);
    }

    res.json({ success: true, message: 'Appointment updated', data: appointment });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── DELETE /api/v1/appointments/:id ─────────────────────────────────────
export const cancelAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) { res.status(404); throw new Error('Appointment not found'); }
    if (appointment.status === 'in-progress' || appointment.status === 'completed') {
      res.status(400); throw new Error('Cannot cancel an in-progress or completed appointment');
    }
    appointment.status = 'cancelled';
    await appointment.save();
    res.json({ success: true, message: 'Appointment cancelled' });
  } catch (err) { next(err); }
};
