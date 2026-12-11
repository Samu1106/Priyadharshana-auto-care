import Invoice from '../models/Invoice.js';
import JobCard from '../models/JobCard.js';
import Inventory from '../models/Inventory.js';
import Appointment from '../models/Appointment.js';
import Customer from '../models/Customer.js';

// ─── GET /api/v1/reports/dashboard ──────────────────────────────────────────
export const getDashboardMetrics = async (req, res, next) => {
  try {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const startOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    
    // Revenue metrics
    const currentMonthInvoices = await Invoice.find({ 
      createdAt: { $gte: startOfMonth },
      paymentStatus: { $in: ['PAID', 'PARTIAL'] }
    });
    
    const lastMonthInvoices = await Invoice.find({ 
      createdAt: { $gte: startOfLastMonth, $lt: startOfMonth },
      paymentStatus: { $in: ['PAID', 'PARTIAL'] }
    });

    const revenueThisMonth = currentMonthInvoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
    const revenueLastMonth = lastMonthInvoices.reduce((sum, inv) => sum + inv.paidAmount, 0);

    // Job Card metrics
    const activeJobs = await JobCard.countDocuments({ 'currentMilestone.stage': { $ne: 'Ready for Pickup' } });
    const completedJobsThisMonth = await JobCard.countDocuments({
      'currentMilestone.stage': 'Ready for Pickup',
      actualCompletionDate: { $gte: startOfMonth }
    });

    // Appointment metrics
    const startOfToday = new Date(today.setHours(0, 0, 0, 0));
    const endOfToday = new Date(today.setHours(23, 59, 59, 999));
    const upcomingAppointments = await Appointment.countDocuments({
      date: { $gte: startOfToday },
      status: 'pending'
    });

    // Customer metrics
    const totalCustomers = await Customer.countDocuments();
    const newCustomersThisMonth = await Customer.countDocuments({
      createdAt: { $gte: startOfMonth }
    });

    // Inventory alerts
    const lowStockItems = await Inventory.find({ 
      $expr: { $lte: ['$currentStock', '$minimumStock'] } 
    }).limit(5).select('partName currentStock minimumStock partNumber');

    // Revenue chart data (last 6 months)
    const revenueTrend = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i, 1);
      const nextMonth = new Date(d);
      nextMonth.setMonth(d.getMonth() + 1, 1);
      
      const monthlyInvoices = await Invoice.find({
        createdAt: { $gte: d, $lt: nextMonth },
        paymentStatus: { $in: ['PAID', 'PARTIAL'] }
      });

      const monthlyJobs = await JobCard.countDocuments({
        'currentMilestone.stage': 'Ready for Pickup',
        actualCompletionDate: { $gte: d, $lt: nextMonth }
      });
      
      revenueTrend.push({
        month: d.toLocaleDateString('en-US', { month: 'short' }),
        revenue: monthlyInvoices.reduce((sum, inv) => sum + inv.paidAmount, 0),
        jobs: monthlyJobs
      });
    }

    // Most popular repairs (from JobCards)
    const popularRepairsAgg = await JobCard.aggregate([
      { $unwind: "$requestedServices" },
      { $group: { _id: "$requestedServices", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 4 }
    ]);
    const popularRepairs = popularRepairsAgg.map(r => ({ name: r._id, value: r.count }));

    // Top selling items (from Invoices)
    const topPartsAgg = await Invoice.aggregate([
      { $unwind: "$lineItems" },
      { $match: { "lineItems.type": "part" } },
      { $group: { _id: "$lineItems.description", quantity: { $sum: "$lineItems.quantity" } } },
      { $sort: { quantity: -1 } },
      { $limit: 4 }
    ]);
    const topSellingParts = topPartsAgg.map(r => ({ name: r._id, value: r.quantity }));

    res.json({
      success: true,
      data: {
        revenue: {
          currentMonth: revenueThisMonth,
          lastMonth: revenueLastMonth,
          growth: revenueLastMonth ? ((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100 : 100
        },
        jobs: {
          active: activeJobs,
          completedThisMonth: completedJobsThisMonth
        },
        appointments: {
          upcoming: upcomingAppointments
        },
        customers: {
          total: totalCustomers,
          newThisMonth: newCustomersThisMonth
        },
        inventory: {
          lowStock: lowStockItems
        },
        trends: {
          revenue: revenueTrend,
          repairs: popularRepairs,
          parts: topSellingParts
        }
      }
    });

  } catch (err) {
    next(err);
  }
};
