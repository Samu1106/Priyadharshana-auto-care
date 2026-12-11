// Attaches the Socket.io instance to every request as req.io
// This allows controllers to emit events without importing io directly
const socketMiddleware = (io) => (req, _res, next) => {
  req.io = io;
  next();
};

export default socketMiddleware;
