import mongoose from 'mongoose';

async function deleteAdmin() {
  try {
    const uri = "mongodb://nishinithma_db_user:V8u0M88MOrpNfaHO@ac-faqkbqi-shard-00-00.gm4qzfr.mongodb.net:27017,ac-faqkbqi-shard-00-01.gm4qzfr.mongodb.net:27017,ac-faqkbqi-shard-00-02.gm4qzfr.mongodb.net:27017/priyadharshana-autocare?authSource=admin&tls=true&retryWrites=true&w=majority";
    await mongoose.connect(uri);
    const db = mongoose.connection.db;
    
    // Find and delete the admin account
    const result = await db.collection('users').deleteOne({ email: 'admin@priyadharshana.com' });
    
    console.log(`Deleted Count: ${result.deletedCount}`);
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.disconnect();
  }
}

deleteAdmin();
