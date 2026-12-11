import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

mongoose.connect(process.env.MONGO_URI);

const userSchema = new mongoose.Schema({}, { strict: false });
const User = mongoose.model('User', userSchema, 'users');

async function check() {
  const users = await User.find({ email: /samudi/i }); // assuming user email has samudi
  console.log("Found users:");
  users.forEach(u => console.log(`Name: ${u.name}, Email: ${u.email}, Phone: ${u.phone}`));
  mongoose.connection.close();
}
check();
