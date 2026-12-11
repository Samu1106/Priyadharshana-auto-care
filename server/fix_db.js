import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

const uri = process.env.MONGODB_URI || "mongodb://nishinithma_db_user:V8u0M88MOrpNfaHO@ac-faqkbqi-shard-00-00.gm4qzfr.mongodb.net:27017,ac-faqkbqi-shard-00-01.gm4qzfr.mongodb.net:27017,ac-faqkbqi-shard-00-02.gm4qzfr.mongodb.net:27017/priyadharshana-autocare?authSource=admin&tls=true&retryWrites=true&w=majority";

mongoose.connect(uri)
  .then(async () => {
    console.log('Connected to DB');
    const db = mongoose.connection.db;
    const result = await db.collection('customers').updateMany(
      { $or: [{ isVerified: { $exists: false } }, { isVerified: false, otp: { $exists: false } }] },
      { $set: { isVerified: true } }
    );
    console.log(`Updated ${result.modifiedCount} legacy customers to isVerified: true`);

    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
