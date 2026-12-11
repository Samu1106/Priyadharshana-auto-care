// ─── Socket.io Event Handler ───────────────────────────────────────────────
// Manages real-time rooms and event broadcasting for:
//   - Job card progress tracking (customers + staff)
//   - Owner dashboard live alerts (appointments, inventory, payments)

const initSocket = (io) => {
  // Staff/owner dashboard room
  const OWNER_ROOM = 'owner-dashboard';
  const STAFF_ROOM = 'staff-dashboard';

  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id}`);

    // ── Join a specific job card room for live tracking ──
    socket.on('join:jobcard', ({ jobCardId }) => {
      const room = `jobcard:${jobCardId}`;
      socket.join(room);
      console.log(`📡 Socket ${socket.id} joined room: ${room}`);
    });

    // ── Leave a job card room ──
    socket.on('leave:jobcard', ({ jobCardId }) => {
      const room = `jobcard:${jobCardId}`;
      socket.leave(room);
      console.log(`📡 Socket ${socket.id} left room: ${room}`);
    });

    // ── Join owner/staff dashboard room ──
    socket.on('join:dashboard', ({ role }) => {
      if (role === 'owner') {
        socket.join(OWNER_ROOM);
      }
      if (role === 'employee') {
        socket.join(STAFF_ROOM);
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });

  // ── Exported emit helpers (used by controllers) ──
  io.emitMilestoneUpdate = (jobCardId, data) => {
    io.to(`jobcard:${jobCardId}`).emit('milestone:updated', { jobCardId, ...data });
  };

  io.emitPartsApprovalRequested = (jobCardId, data) => {
    io.to(`jobcard:${jobCardId}`).emit('parts:approval-requested', { jobCardId, ...data });
    io.to(OWNER_ROOM).emit('parts:approval-requested', { jobCardId, ...data });
  };

  io.emitPartsApprovalResponded = (jobCardId, data) => {
    io.to(`jobcard:${jobCardId}`).emit('parts:approval-responded', { jobCardId, ...data });
    io.to(OWNER_ROOM).emit('parts:approval-responded', { jobCardId, ...data });
  };

  io.emitJobCardCompleted = (jobCardId, data) => {
    io.to(`jobcard:${jobCardId}`).emit('jobcard:completed', { jobCardId, ...data });
  };

  io.emitNewAppointment = (data) => {
    io.to(OWNER_ROOM).emit('appointment:new', data);
    io.to(STAFF_ROOM).emit('appointment:new', data);
  };

  io.emitLowStock = (data) => {
    io.to(OWNER_ROOM).emit('inventory:low-stock', data);
  };

  io.emitPaymentReceived = (data) => {
    io.to(OWNER_ROOM).emit('payment:received', data);
  };

  console.log('✅ Socket.io initialized');
};

export default initSocket;
