import mongoose from 'mongoose';

async function updateOwner() {
  try {
    const uri = "mongodb://nishinithma_db_user:V8u0M88MOrpNfaHO@ac-faqkbqi-shard-00-00.gm4qzfr.mongodb.net:27017,ac-faqkbqi-shard-00-01.gm4qzfr.mongodb.net:27017,ac-faqkbqi-shard-00-02.gm4qzfr.mongodb.net:27017/priyadharshana-autocare?authSource=admin&tls=true&retryWrites=true&w=majority";
    await mongoose.connect(uri);
    const db = mongoose.connection.db;
    
    // Find the owner user (assuming role 'owner')
    const result = await db.collection('users').updateOne(
      { role: 'owner' },
      { 
        $set: { 
          name: 'Namal Priyadharshana',
          phone: '0756328165'
        } 
      }
    );
    
    console.log(`Matched ${result.matchedCount}, Modified ${result.modifiedCount}`);
  } catch (err) {
    console.error(err);
  } finally {
    mongoose.disconnect();
  }
}

updateOwner();
