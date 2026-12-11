import JobCard, { MILESTONES } from '../models/JobCard.js';
import Appointment from '../models/Appointment.js';
import Vehicle from '../models/Vehicle.js';
import User from '../models/User.js';
import { sendSMS } from '../utils/smsUtils.js';

/**
 * Auto-creates a JobCard when an appointment transitions to "in-progress".
 * Called from appointmentController on status update.
 */
export const createJobCardFromAppointment = async (appointment, performedBy) => {
  // Check if a job card already exists for this appointment
  const existing = await JobCard.findOne({ appointmentId: appointment._id });
  if (existing) return existing;

  // Check if the vehicle is already in the garage (has another active job card)
  const activeForVehicle = await JobCard.findOne({
    vehicleId: appointment.vehicleId,
    'currentMilestone.stage': { $nin: ['Ready for Pickup', 'Completed', 'Handed Over'] }
  });
  if (activeForVehicle) {
    const error = new Error('This vehicle is already in the workshop with an active repair job.');
    error.status = 400;
    throw error;
  }

  // Fetch vehicle for details mapping
  const vehicle = await Vehicle.findById(appointment.vehicleId);

  const firstMilestone = MILESTONES[0]; // { stage: 'Checked-in', percentage: 10 }

  const jobCard = await JobCard.create({
    appointmentId: appointment._id || appointment,
    customerId: appointment.customerId?._id || appointment.customerId,
    vehicleId: appointment.vehicleId?._id || appointment.vehicleId,
    mechanicId: appointment.assignedTo?._id || appointment.assignedTo || performedBy,
    vehicleDetails: {
      makeModel: vehicle ? `${vehicle.make} ${vehicle.model}` : '',
      registration: vehicle ? vehicle.registrationNumber : ''
    },
    requestedServices: appointment.services || [],
    currentMilestone: {
      stage: firstMilestone.stage,
      percentage: firstMilestone.percentage,
      updatedAt: new Date(),
    },
    milestoneHistory: [{
      stage: firstMilestone.stage,
      percentage: firstMilestone.percentage,
      updatedBy: performedBy,
      timestamp: new Date(),
      notes: 'Vehicle checked in — job card created automatically',
    }],
  });

  // Link jobCardId back to appointment
  appointment.jobCardId = jobCard._id;
  await appointment.save();

  // Send In-App Notification and SMS to Mechanic
  try {
    const mechanic = await User.findById(jobCard.mechanicId);
    if (mechanic) {
      const regNo = vehicle ? vehicle.registrationNumber : 'a vehicle';
      const makeModel = vehicle ? `${vehicle.make} ${vehicle.model}` : '';
      const msg = `You have been assigned to ${makeModel} (${regNo}).`;
      const smsMsg = `Hi ${mechanic.name.split(' ')[0]}, a new job card for ${makeModel} (${regNo}) has been assigned to you. Please check your dashboard.`;
      
      if (mechanic.phone) {
        await sendSMS(mechanic.phone, smsMsg);
      }
      
      const { default: Notification } = await import('../models/Notification.js');
      await Notification.create({
        userId: mechanic._id,
        title: 'New Job Assigned',
        message: msg,
        type: 'job_card'
      });
      // Note: Real-time socket emit for this is done in the controller where req.io is available.
    }
  } catch (err) {
    console.error('Failed to notify mechanic:', err);
  }

  return jobCard;
};
