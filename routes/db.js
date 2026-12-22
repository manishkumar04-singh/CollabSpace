const mongodb=require("mongodb");
const mongodbClient=mongodb.MongoClient;
const url = process.env.MONGODB_CONNECT_URL || "mongodb://127.0.0.1:27017";

let database;

async function connectDatabase(){
    const client=await mongodbClient.connect(url);
    database=client.db("CollabSpace");
    await database.collection("activeSessions").createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0 }
    );
}

function db(){
    if(!database){
        throw {message:"Database connection not established"};
    }
    return database;
}

module.exports={
    connectDatabase:connectDatabase,
    getdb:db
}