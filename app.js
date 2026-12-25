require("dotenv").config();


const { createClient } = require("redis");
const { RedisStore } = require("connect-redis");
const { createAdapter } = require("@socket.io/redis-adapter");

const { Server } = require("socket.io");
const crypto=require("crypto");
const path=require("path");
const express=require("express");
const http = require("http");
const app=express();
const server = http.createServer(app);
const io = new Server(server);
const { UAParser } = require("ua-parser-js");
io.use((socket, next) => {
    if (!socket.request.session?.userid) {
        return next(new Error("Unauthorized"));
    }

    next();
});

io.on("connection",(socket)=>{
    console.log("The connected id is :-",socket.id);

    const sessionId = socket.request.sessionID;

    if (!sessionId) {
        socket.disconnect(true);
        return;
    }
    socket.join(`session:${sessionId}`);
    socket.data.userId = socket.request.session?.userid;
    console.log(
        "Socket user ID:",socket.request.session?.userid
    );
    socket.on("joinProjectRoom",async (data)=>{
        try {
            console.log("joinProjectRoom event received:", data);
            const userId=socket.request.session?.userid;
            if(!userId) {
                return socket.emit("projectRoomError","Please log in first !")
            }
            if (!data || typeof data !== "object" || Array.isArray(data)) {
                return socket.emit("projectRoomError", "Invalid request data.");
            }
            if(typeof data.workspaceId !== 'string' || typeof data.projectId !== 'string'){
                return socket.emit("projectRoomError","The value should be of string type.")
            }
            const {workspaceId,projectId}=data;
            if(!ObjectId.isValid(workspaceId) || !ObjectId.isValid(projectId)){
                return socket.emit("projectRoomError","Id id not valid.")
            }
            const wId = new ObjectId(workspaceId);
            const pId = new ObjectId(projectId);
            const uId = new ObjectId(userId);

            const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
            if(!workspace) {
                return socket.emit("projectRoomError","Workspace not found.")
            }
            const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});
            if(!project) {
                return socket.emit("projectRoomError","Project not found.")
            }

            if (!Array.isArray(workspace.members)) {
                return socket.emit(
                    "projectRoomError",
                    "Invalid workspace membership data."
                );
            }
            if (!Array.isArray(project.members)) {
                return socket.emit(
                    "projectRoomError",
                    "Invalid project membership data."
                );
            }
            
            let ownerShip=false;
    

            if(uId.equals(workspace.ownerId)){
                ownerShip=true;
            }
            const isworkspaceMember=workspace.members.some(member => uId.equals(member.userId));
            const isProjectMember = project.members.some(member => uId.equals(member.userId));

            if (!ownerShip && (!isProjectMember && !isworkspaceMember)) {
                return socket.emit("projectRoomError", "You are not allowed to access this project.");
            }

            const roomName=`project${projectId}`
            await socket.join(roomName);
            console.log("User joined project room:", roomName);

            socket.emit("projectRoomJoined", "Successfully joined project room.");
            io.to(roomName).emit(
                "projectTestUpdate",
                "A member has joined this project!"
            );
        }catch(error) {
            console.log("Project room error:", error);

            socket.emit("projectRoomError", "Unable to join project room.");
        }
    })
    socket.on("joinWorkspaceRoom",async (data)=>{
        try {
            const userId=socket.request.session?.userid;
            if(!userId) {
                return socket.emit("workspaceDashRoomError","Please log in first !")
            }
            const {workspaceId}=data;
            if(!ObjectId.isValid(workspaceId)){
                return socket.emit("workspaceDashRoomError","Id id not valid.")
            }
            const wId = new ObjectId(workspaceId);
            const uId = new ObjectId(userId);

            const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
            if(!workspace) {
                return socket.emit("workspaceDashRoomError","Workspace not found.")
            }
            if (!Array.isArray(workspace.members)) {
                return socket.emit(
                    "workspaceDashRoomError",
                    "Invalid workspace membership data."
                );
            }

            let isWorkspaceMember=false;
            let ownerShip=false;

        

            if(uId.equals(workspace.ownerId)){
                ownerShip=true;
            }
            workspace.members.forEach(member=>{
                if(uId.equals(member.userId)){
                    isWorkspaceMember=true;
                }
            })
            if (!ownerShip && !isWorkspaceMember) {
                return socket.emit("workspaceDashRoomError", "You are not allowed to access this workspace.");
            }

            const roomName=`workspaceDash${workspaceId}`
            await socket.join(roomName);
            console.log("User joined project room:", roomName);

            socket.emit("workspaceRoomDashJoined", "Successfully joined project room.");
            io.to(roomName).emit(
                "projectTestUpdate",
                "A member has joined this project!"
            );
        }catch(error) {
            console.log("Project room error:", error);

            socket.emit("projectRoomError", "Unable to join project room.");
        }
    })

    socket.on("joinWorkspaceChat",async (data)=>{
        try {
            const userId=socket.request.session?.userid;
            if(!userId) {
                return socket.emit("workspaceRoomError","Please log in first !")
            }
            const {workspaceId}=data;
            if(!ObjectId.isValid(workspaceId)){
                return socket.emit("workspaceRoomError","Id id not valid.")
            }
            const wId = new ObjectId(workspaceId);
   
            const uId = new ObjectId(userId);

            const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
            if(!workspace) {
                return socket.emit("workspaceRoomError","Workspace not found.")
            }

            let isworksapceMember=false;
            let ownerShip=false;

            if(uId.equals(workspace.ownerId)){
                ownerShip=true;
            }
            workspace.members.forEach(member=>{
                if(uId.equals(member.userId)){
                    isworksapceMember=true;
                }
            })
            const roomName=`workspace${wId}`
            if (!ownerShip && !isworksapceMember) {
                await socket.leave(roomName);
                return socket.emit("workspaceRoomError", "You are not allowed to access this project.");
            }

            
            await socket.join(roomName);
            console.log("User joined project room:", roomName);

            socket.emit("workspaceRoomJoined", "Successfully joined project room.");
            io.to(roomName).emit(
                "workspaceTestUpdate",
                "A member has joined this project!"
            );
        }catch(err){
            if(err) {
                console.log("Workspace room error:", err);

                socket.emit("workspaceRoomError", "Unable to join project room.");
            }
        }
        
    })

    socket.on("sendWorkspaceMessage",async (data)=>{
        try {
            const userId=socket.request.session?.userid;
            if(!userId) {
                return socket.emit("workspaceRoomError","Please log in first !")
            }
            const {workspaceId,message}=data;
            if(!ObjectId.isValid(workspaceId)){
                return socket.emit("workspaceRoomMessage","Id id not valid.")
            }

            if(typeof message !== 'string' || message.trim().length ===0 ){
                return socket.emit("workspaceMessageError","Message is empty")
            }
            if(message.trim().length > 2000){
                return socket.emit("workspaceMessageError","Message should be less than 2000 words")
            }
            if(message.trim().length >2000) {
                return socket.emit("workspaceMessageError","Message has exceeded the limit")
            }
            const wId = new ObjectId(workspaceId);
   
            const uId = new ObjectId(userId);

            const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
            if(!workspace) {
                return socket.emit("workspaceRoomError","Workspace not found.")
            }

            let isworksapceMember=false;
            let ownerShip=false;

            if(uId.equals(workspace.ownerId)){
                ownerShip=true;
            }
            workspace.members.forEach(member=>{
                if(uId.equals(member.userId)){
                    isworksapceMember=true;
                }
            })
            const roomName = `workspace${wId}`;
            
            if (!ownerShip && !isworksapceMember) {
                await socket.leave(roomName);
                return socket.emit("workspaceRoomError", "You are not allowed to access this project.");
            }

            if (!socket.rooms.has(roomName)) {
                return socket.emit(
                    "workspaceRoomError",
                    "Please join the workspace chat first."
                );
            }

            const sender = await db.getdb().collection("users")
                .findOne({ _id: uId });

            if (!sender) {
                return socket.emit("workspaceMessageError", "User not found.");
            }
            const cleanMessage=message.trim();
            // 5. Save message in MongoDB
            const now = new Date();

            const newMessage = {
                workspaceId: wId,
                senderId: uId,
                message: cleanMessage,
                createdAt: now,
                updatedAt: now
            };

            const result = await db.getdb().collection("messages")
                .insertOne(newMessage);

            // 6. Broadcast saved message to workspace members
            io.to(`workspace${wId}`).emit("newWorkspaceMessage", {
                _id: result.insertedId.toString(),
                senderId: uId.toString(),
                senderName: sender.name,
                message: cleanMessage,
                createdAt: now
            });

            

        }catch(err){
            if(err) {
                console.log("Workspace room error:", err);

                socket.emit("workspaceRoomError", "Unable to join project room.");
            }
        }
    })    

    socket.on("typing", async (data) => {
        try {
            console.log("SERVER RECEIVED TYPING EVENT");
            const userId = socket.request.session?.userid;
            if (!userId) {
                return socket.emit("workspaceRoomError", "Please log in first !")
            }
            const { workspaceId } = data;
            if (!ObjectId.isValid(workspaceId)) {
                return socket.emit("workspaceRoomMessage", "Id id not valid.")
            }

            const wId = new ObjectId(workspaceId);
            const uId = new ObjectId(userId)
            const workspace = await db.getdb().collection("workspaces")
                .findOne({ _id: wId });

            if (!workspace) {
                await socket.leave(roomName);
                return socket.emit("workspaceRoomMessage", "Workspace  not found.")
            }

            const hasAccess = uId.equals(workspace.ownerId) ||
                workspace.members.some(member => uId.equals(member.userId));

            if (!hasAccess) {
                await socket.leave(roomName);
                return socket.emit("workspaceRoomMessage", "Acess Denied")
            }
            const { name } = await db.getdb().collection("users").findOne({ _id: uId });
            const roomName = `workspace${wId}`;
            if (!socket.rooms.has(roomName)) {
                console.log("chat has no room..")
                return;
            }
            socket.to(roomName).emit("onTyping", {
                typerId: uId.toString(),
                name: name
            })
        } catch (err) {
            if (err) {
                console.log("Workspace room error:", err);

                socket.emit("workspaceRoomError", "Unable to join project room.");
            }
        }
    })

    socket.on("stopTyping",async (data)=>{
        try {
            console.log("SERVER RECEIVED STOP TYPING EVENT");
            const userId = socket.request.session?.userid;
            if (!userId) {
                return socket.emit("workspaceRoomError", "Please log in first !")
            }
            const { workspaceId } = data;
            if (!ObjectId.isValid(workspaceId)) {
                return socket.emit("workspaceRoomMessage", "Id id not valid.")
            }

            const wId = new ObjectId(workspaceId);
            const uId = new ObjectId(userId)
            const roomName = `workspace${wId}`;
            if (!socket.rooms.has(roomName)) {
                console.log("chat has no room..")
                return;
            }
            socket.to(roomName).emit("stopTypingUser", {
                typerId: uId.toString()
            })
        } catch (err) {
            if (err) {
                console.log("Workspace room error:", err);

                socket.emit("workspaceRoomError", "Unable to join project room.");
            }
        }

    })
})
const brcypt=require("bcrypt");
const nodemailer=require("nodemailer");

const { ObjectId }=require("mongodb")

app.set("view engine","ejs");
app.set("views",path.join(__dirname,"./views"))

app.use(express.static(path.join(__dirname,"public")));
app.use(express.urlencoded({extended:true}));



const session=require("express-session");





app.set("trust proxy", 1);
const db=require("./routes/db.js")

const PORT=process.env.PORT || 3000;;

const {Auth}=require("./middleware/auth.js");
const checkObjectId = require("./middleware/checkObjectId.js");
const { checkPrime } = require("crypto");
const { name } = require("ejs");
const { Socket } = require("dgram");

const { rateLimit } = require("express-rate-limit");
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: "Too many login attempts. Please try again after 15 minutes.",
    standardHeaders: "draft-8",
    legacyHeaders: false
});
const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    message: "Too many registration attempts. Please try again after an hour.",
    standardHeaders: "draft-8",
    legacyHeaders: false
});
const passwordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: "Too many password change attempts. Please try again after 15 minutes.",
    standardHeaders: "draft-8",
    legacyHeaders: false
});
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    message: "Too many requests. Please try again later.",
    standardHeaders: "draft-8",
    legacyHeaders: false
});
app.use(generalLimiter);

const plann=require("./config/plan.js")


const redisClient = createClient({
    url: process.env.REDIS_URL || "redis://localhost:6379"
});
const pubClient = redisClient.duplicate();
const subClient = redisClient.duplicate();

const sessionStore = new RedisStore({
    client: redisClient,
    prefix: "collabspace:"
});

const sessionMiddleware = session({
    secret: process.env.SECRET,
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === "production",
        maxAge: 24 * 60 * 60 * 1000
    }
});



app.use(sessionMiddleware);
const { csrfSync } = require("csrf-sync");
const { parse } = require("nodemailer/lib/shared/url.js");
const { resolve } = require("dns");
const { rejects } = require("assert");
const { json } = require("stream/consumers");
const { stringify } = require("querystring");

const {
    generateToken,
    csrfSynchronisedProtection
} = csrfSync({
    getTokenFromRequest: (req) => {
        if (req.is("application/x-www-form-urlencoded")) {
            return req.headers["x-csrf-token"] || req.body?._csrf;
        }

        return req.headers["x-csrf-token"];
    }
});

app.use(csrfSynchronisedProtection);
app.use((req, res, next) => {
    res.locals.csrfToken = generateToken(req);
    next();
});

io.engine.use(sessionMiddleware);

app.get("/register",(req,res)=>{
    const error=req.session.error || null;
    delete req.session.error;
    res.render("auth/register",{error:error});
})

app.post("/register",registerLimiter,async (req,res) => {
    try {
        const data = req.body;

        if (!(data.name && data.email && data.password && data.confirmPassword)) {
            req.session.error="Fill every field properly."
            return res.redirect("/register")
        }

        const details = {
            name: data.name.trim(),
            email: data.email.trim().toLowerCase(),
            password: data.password,
        }

        if (details.password.length < 8) {
            req.session.error="Password must be at least 8 characters long.";
            return res.redirect("/register");
        }

        const currentDate = new Date();

        if (data.password === data.confirmPassword) {
            if (data.terms) {
                const emailExist = await db.getdb().collection("users").findOne({ email: details.email });
                if (!emailExist) {
                    const passHash = await brcypt.hash(data.password, 10);

                    const result=await db.getdb().collection("users").insertOne({ name: details.name, email: details.email, password: passHash, createdAt: currentDate, lastActiveAt: currentDate })
                    await db.getdb().collection("subscriptions").insertOne({ownerId:result.insertedId,plan:"FREE",status:"ACTIVE",billingCycle:null,startDate:new Date(),endDate:null,paymentProvider:null,providerSubscriptionId:null,createdAt:new Date(),updatedAt:new Date()})
                } else {
                    req.session.error="This email is already Registered. ";
                    return res.redirect("/register");
                }
            } else {
                req.session.error="Please accept the Terms of Service and Privacy Policy.";
                return res.redirect("/register");
            }
        } else {
            req.session.error="Password doesn't match.";
            return res.redirect("/register");
        }
        
        res.redirect("/")

    } catch(error) {
        console.error("Registration error:", error);
        
        req.session.error="Something went wrong. Please try again.";
        return res.redirect("/register");
    }
})

app.get("/",(req,res)=>{
    const error=req.session.error || null;
    const wrongEmail=req.session.wrongEmail || null;
    const otpSended=req.session.otpSended || null;
    const forgotEmail=req.session.forgotEmail || null;
    const wrongOtp=req.session.wrongOtp || null;
    const errorPassChange=req.session.errorPassChange || null;
    const sucessPassChange=req.session.sucessPassChange || null
    const wrongPass=req.session.wrongPass || null
    const verifiedEmail=req.session.verifiedEmail || null;
    const otpVerified=req.session.otpVerified || null;

    delete req.session.wrongEmail;
    delete req.session.otpSended ;
    delete req.session.error;
    delete req.session.wrongOtp;
    delete req.session.errorPassChange;
    delete req.session.sucessPassChange
    delete req.session.wrongPass ;


    res.render("auth/login",{error:error,
        wrongEmail,wrongOtp,otpSended,forgotEmail,errorPassChange,sucessPassChange,wrongPass,verifiedEmail,otpVerified
    });
})
app.post("/",loginLimiter,async (req,res)=>{
    const data=req.body;
    if (!(data.email && data.password)){
        req.session.error="Fill the field Properly";
        return res.redirect("/");
    }
    const details={
        email:data.email.trim().toLowerCase(),
        password:data.password
    }

    const user=await db.getdb().collection("users").findOne({email:details.email});
    if(!user){
        req.session.error="Invalid email";
        return res.redirect("/");
    }

    const {password,_id}=user;
    const currentDate=new Date();
    const checkPass=await brcypt.compare(details.password,password);
    if(checkPass){
        req.session.regenerate((err) => {
            if (err) {
                return res.status(500).send("Unable to create session.");
            }

            req.session.userid = _id.toString();
            const sessionId = req.sessionID;
            const ipAddress = req.ip;
            const userAgent = req.headers["user-agent"];
            const parser = new UAParser(userAgent);
            const result = parser.getResult();
            const device={
                browser:result.browser.name || "Unknown browser",
                os:result.os.name || "Unknown OS",
                type:result.device.type || "Desktop"
            }

            req.session.save(async (err) => {
                if (err) {
                    return res.status(500).send("Unable to save session.");
                }
   
                const result=await db.getdb().collection("activeSessions").insertOne({userId:_id,sessionId:sessionId,device:device,ipAddress:ipAddress,createdAt:new Date(),lastActiveAt:new Date(),expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)})
                
                res.redirect("/overview");
            });
        });
    }else{
        req.session.error="Invalid password."
        return res.redirect("/");
    }
})
app.post("/forgot-password/send-otp",async (req,res)=>{


    const data=req.body.email;

    const enteredEmail = req.body.email?.trim().toLowerCase();

    if (!enteredEmail) {
        req.session.error = "Please enter your email address.";
        return res.redirect("/");
    }

    

    try {
        const user = await db.getdb().collection("users").findOne({ email: enteredEmail });

        if (!user) {
            req.session.wrongEmail = "Enter correct email linked to this account.";
            return res.redirect("/");
        }

        const { name } = user;

        const otp = crypto.randomInt(100000, 1000000).toString();
        const expires = new Date(Date.now() + 5 * 60 * 1000);

        const otpHash = await brcypt.hash(otp, 10);

        const option = {
            subject: `Password change request verification.`,
            text: `
Hello ${name}!,

We received a request to change the email associated with your CareerConnect account.

Your verification code is:

${otp}

This code will expire in 5 minutes.

For your security, please do not share this verification code with anyone. CollabSpace will never ask you to provide your OTP by email, phone, or message.

If you did not request a password reset, you can safely ignore this email. Your account will remain unchanged.

Regards,
CollabSpace Security Team
            `
        }
        const response=await fetch("https://api.brevo.com/v3/smtp/email", {
            method:"POST",
            headers:{
                "accept":"application/json",
                "content-type":"application/json",
                "api-key":process.env.BREVO_API_KEY
            },
            body:JSON.stringify({
                sender:{
                    name:"CollabSpace Security Team ",
                    email:process.env.EMAIL_FROM
                },
                to:[
                    {
                        name:name,
                        email:enteredEmail
                    }
                ],
                subject:option.subject,
                textContent:option.text
            })

        })

        if(!response.ok) {
            req.session.error="Failed to send otp.Please try again"
            return res.redirect("/")
        }

        await db.getdb().collection("otps").deleteMany({email:enteredEmail});
        await db.getdb().collection("otps").insertOne({email:enteredEmail,otp:otpHash,expiresAt:expires});
        
        req.session.forgotEmail = enteredEmail;
        req.session.otpSended=true;
        return res.redirect("/")
    }catch (err){
        req.session.errorPassChange="Failed to send otp.Please try again!";
        return res.redirect("/")
    }

})

app.post("/forgot-password/verify-otp",async(req,res)=>{
    const data=req.body

    const otp=data.otp?.trim().toString();
    const email=data.email?.trim().toLowerCase();

    try {
        if (!email || !otp || !/^\d{6}$/.test(otp)) {
            req.session.forgotEmail=email;
            req.session.wrongOtp = "Enter a valid 6-digit OTP.";
            return res.redirect("/");
        }
        const otps=await db.getdb().collection("otps").findOne({email:email});
        if (!otps) {
            req.session.forgotEmail=email;
            req.session.wrongOtp = "OTP not found. Please request a new OTP.";
            return res.redirect("/");
        }
        if (new Date() > otps.expiresAt) {

            await db.getdb().collection("otps").deleteOne({
                _id: otps._id
            });

            req.session.wrongOtp = "OTP has expired. Please request a new one.";
            return res.redirect("/");
        }
        const {otp:oldOtp}=otps;

        const compare=await brcypt.compare(otp,oldOtp);
        if(compare) {
            req.session.verifiedEmail=email
            req.session.otpVerified=true;
            return res.redirect("/")
        }else{
            req.session.forgotEmail=email;
            req.session.wrongOtp="Enter the correct otp"
            return res.redirect("/")
        }
    }catch(err){
        console.log("The error in verifyin otp for forgot pass :---",err);
        req.session.errorPassChange="Something went wrong !"
        return res.redirect("/")
    }
})

app.post("/forgot-password/reset",async (req,res)=>{
    if (
        !req.session.otpVerified ||
        !req.session.verifiedEmail ||
        req.session.verifiedEmail !== email
    ) {
        return res.status(403).send("Unauthorized password reset request.");
    }
    delete req.session.otpVerified;
    delete req.session.verifiedEmail;
    delete req.session.forgotEmail;
    const data=req.body;
    const email=data.email?.trim().toLowerCase();

    const newPassword=data.newPassword.trim();
    const confirmPassword=data.confirmPassword.trim();

    try {
        if(!newPassword || !confirmPassword){
            req.session.verifiedEmail=email
            req.session.wrongPass="Enter a valid password"
            return res.redirect("/")
        }

        if(newPassword === confirmPassword ) {
            const passHash=await brcypt.hash(newPassword,10);
            const result=await db.getdb().collection("users").updateOne({email:email},{$set:{password:passHash}});
            if(result.modifiedCount === 0){
                req.session.errorPassChange="Can't changes password.Please try again";
                req.session.errorPassChange="Can't changes password.Please try again";
            }
            req.session.sucessPassChange="Sucessfully changes password";
            return res.redirect("/")
        }else{
            req.session.verifiedEmail=email
            req.session.wrongPass="New and Confirm password doesn't match"
            return res.redirect("/")
        }
    }catch(err){
        console.log("The error in changinf forgoten password:---",err);
        req.session.errorPassChange="Can't changes password.Please try again";
        return res.redirect("/")
    }
})

app.get("/logout",async (req,res)=>{

    const currentSessionId=req.sessionID;
    
    const session=await db.getdb().collection("activeSessions").findOne({sessionId:currentSessionId});

    try {
        await new Promise ((resolve,reject)=>{
            req.session.destroy(session.sessionId, (err) => {
                if (err) {
                    return reject(err);
                }
                resolve();
            })
        })
        await db.getdb().collection("activeSessions").deleteOne({sessionId:currentSessionId})
        return res.redirect("/")
    }catch (err) {
        console.log("The error in logout is:---",err);
    }



})

app.get("/workspaces",Auth,async (req,res)=>{
    const uId=new ObjectId(req.session.userid)
    const user=await db.getdb().collection("users").findOne({_id:uId});
    
    const removeMsg=req.session.removeMsg || null;
    delete req.session.removeMsg;

    const workspaces=await db.getdb().collection("workspaces").find({$or:[{ownerId:uId},{"members.userId":uId}]}).sort({createdAt:-1}).toArray();
    res.render("workspace/workspaces",{user:user,workspaces:workspaces,removeMsg:removeMsg});
})

app.get("/subscription",Auth,async (req,res) =>{

    const uId=new ObjectId(req.session.userid);
    const subscription=await db.getdb().collection("subscriptions").findOne({ownerId:uId});

    if(!subscription) {
        return res.status(405).send("Subscription not found.")
    }

    const totalWorkspace=await db.getdb().collection("workspaces").countDocuments({ownerId:uId});
    res.render("subscription/subscription", {
        subscription: subscription,
        plans: plann,
        workspaceCount: totalWorkspace,
        billingHistory: []
    });

})

app.get("/overview",Auth,async (req,res)=>{
    const uId=new ObjectId(req.session.userid);

    const user=await db.getdb().collection("users").findOne({_id:uId});

    if(!user){
        return res.status(404).send("Access Denied.")
    }

    const workspaces=await db.getdb().collection("workspaces").find({$or:[{ownerId:uId},{"members.userId":uId}]}).toArray();

    const projects=await db.getdb().collection("projects").find({$or:[{creatorId:uId},{"members.userId":uId}]}).toArray();

    const myTasks=await db.getdb().collection("tasks").find({assignedTo:uId}).toArray();

    const activities=await db.getdb().collection("activities").find({userId:uId}).sort({createdAt:-1}).limit(5).toArray();

    const stats={
        workspaceCount:workspaces.length,
        projectCount:projects.length,
        myTaskCount:myTasks.length
    }

    for (const workspace of workspaces) {
        let projectCount=0;
        for (const project of projects ) {
            if(project.workspaceId.equals(workspace._id)){
                projectCount++;
            }
        }
        workspace.projectCount=projectCount;
    }

    for (const mytask of myTasks) {
        let projectCount=0;
        for (const project of projects){
            if(mytask.projectId.equals(project._id)) {
                projectCount++;
            }
        }
        mytask.projectCount=projectCount;
    }

    res.render("overview",{
        recentWorkspaces:workspaces,
        recentActivities:activities,
        projects,
        myTasks,
        stats,user
    })
})

app.get("/workspace/create",Auth,(req,res)=>{
    const errorr=req.session.error || null;
    delete req.session.error;
    res.render("workspace/create-workspace")
})
app.post("/workspace/create",Auth,async (req,res)=>{
    const data=req.body;
    const namee=data.name.trim()
    const id=new ObjectId(req.session.userid);
    if(!namee){
        req.session.error="Fill the workspace name correctly."
        return res.redirect("/workspace/create")
    }
    const subscription= await db.getdb().collection("subscriptions").findOne({ownerId:id});
    const countWorkspaces=await db.getdb().collection("workspaces").countDocuments({ownerId:id});

    if (!subscription) {
        const dkkk=0;
    }else {
        const { plan } = subscription;
        if (plan === "FREE") {
            const workspaceLimit = plann.FREE.maxWorkspaces;
            if (countWorkspaces >= workspaceLimit) {
                req.session.removeMsg = "Limit reached.Buy PRO to create more workspace."
                return res.redirect("/workspace/create")
            }
        }
    }

    
    const details={
        name:data.name.trim(),
        description:data.description ? data.description.trim():""
    }

    if(typeof details.name !== 'string'){
        req.session.error="Name should be of string type."
        return res.redirect("/workspace/create")

    }



    const result=await db.getdb().collection("workspaces").insertOne({name:details.name,description:details.description,ownerId:id,members:[],createdAt:new Date()});
    
    await db.getdb().collection("activities").insertOne({workspaceId:result.insertedId,userId:id,action:"New workspace create",entityType:"Workspace",entityId:result.insertedId,createdAt:new Date()})
    
    

    res.redirect("/workspace/"+result.insertedId);
})

app.get("/workspace/:id",Auth,checkObjectId,async (req,res)=>{
    const id=new ObjectId(req.params.id);
    const workspace=await db.getdb().collection("workspaces").findOne({_id:id});
    const wId= new ObjectId(req.session.userid);
    if(!workspace){
        return res.send("Acess Denied.")
    }
    let ownerShip;
    let hasAcess;
    let owner={}
    const user=await db.getdb().collection("users").findOne({_id:wId});
    if(wId.equals(workspace.ownerId)){
        ownerShip=true;
        hasAcess=true;
        owner={name:user.name}
    }else{
        for (const item of workspace.members) {
            if (wId.equals(item.userId)) {
                ownerShip = false;
                hasAcess = true;
                break;
            } else {
                hasAcess = false;
            }
        }
    }
    if(!hasAcess){
        return res.status(403).send("Acess Denied.")
    }

    const memberUserId=workspace.members.map(user=>user.userId);
    const members=await db.getdb().collection("users").find({_id:{$in:memberUserId}},{_id:1,name:1}).toArray();
    

    
    const projects=await db.getdb().collection("projects").find({workspaceId:id}).toArray();

    for (const project of projects) {
        const isCreator=project.creatorId && wId.equals(project.creatorId);

        const isProjectMember=Array.isArray(project.members) && project.members.some(member=> wId.equals(member.userIds))
        project.canOpen=ownerShip ||isCreator|| isProjectMember;
    }

   
    

    const activity=await db.getdb().collection("activities").find({workspaceId:id}).sort({_id:-1}).limit(10).toArray();
    
    const inviteErrors=req.session.inviteError || null;
    delete req.session.inviteError;

    const projectErrorr=req.session.projectError || null;
    delete req.session.projectError;
    
    const removeMsg=req.session.removeMsg || null;
    delete req.session.removeMsg;

    res.render("workspace/workspace-dashboard",{
        workspace:workspace,
        user:user,
        ownerShip:ownerShip,
        members:members,owner:owner,projects:projects,
        activities:activity,inviteError:inviteErrors,projectError:projectErrorr,removeMsg:removeMsg
    })

});

app.post("/workspace/:id/delete",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const uId=new ObjectId(req.session.userid);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});

    if(!workspace) {
        return res.status(404).send("Workspace not found.")
    }
    
    let ownerShip=false;

    if (uId.equals(workspace.ownerId)) {
        ownerShip=true
    }

    if(!ownerShip) {
        req.session.removeMsg="Only owner can delete project."
        return res.redirect("/workspace/"+wId);
    }

    const projects = await db.getdb().collection("projects")
        .find({ workspaceId: wId })
        .project({ _id: 1 })
        .toArray();

    await Promise.all([db.getdb().collection("workspaces").deleteOne({_id:wId}),
        db.getdb().collection("projects").deleteMany({workspaceId:wId}),
        db.getdb().collection("tasks").deleteMany({workspaceId:wId}),
        db.getdb().collection("messages").deleteMany({workspaceId:wId}),
        db.getdb().collection("activities").deleteMany({workspaceId:wId})])


   const roomName=`workspaceDash${wId}`;

   io.to(roomName).emit("workspaceDeleted","Sucessfully deleted.")
   io.in(roomName).socketsLeave(roomName);

    for (const project of projects) {
        const roomName = `project${project._id}`;

        io.to(roomName).emit("workspaceDeleted","Workspace deleted");
        io.in(roomName).socketsLeave(roomName);
    }

    io.to(`workspace${wId}`).emit("workspaceDeleted","Sucesfully deleted");
    io.in(`workspace${wId}`).socketsLeave(`workspace${wId}`);


    req.session.removeMsg="Workspace succesfully deleted ";
    
    return res.redirect("/workspaces");
    
})

app.post("/workspace/:id/invite",Auth,checkObjectId,async (req,res)=>{
    const data=req.body;
    const wId=new ObjectId(req.params.id);
    const id= new ObjectId(req.session.userid);
    const ownerUser=await db.getdb().collection("users").findOne({_id:id});
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId,ownerId:id});
    
    if(!workspace){
        return res.status(405).send("Workspace not found");
    }

    let hasAccess=false;
    let ownerShip;
    if(id.equals(workspace.ownerId)){
        hasAccess=true;
        ownerShip=true;
    }
    for (const item of workspace.members){
        if(id.equals(item.userId)){
            hasAccess=true;
            ownerShip=false;
            break;
        }
    }

    if(!hasAccess){
        return res.status(403).send("Access Denied.")
    }

    let members=[];
    for(const item of workspace.members){
        const uId=item.userId;
        const users=await db.getdb().collection("users").findOne({_id:uId});
        const {name}=users;
        const details={name:name,userId:uId};
        members.push(details);
    }
    const subscription=await db.getdb().collection("subscriptions").findOne({ownerId:workspace.ownerId});
    if(!subscription){
        return res.status(404).send("Something went wrong.")
    }
    if(subscription.status !== "ACTIVE") {
        return res.status(404).send("Subscription is ended.")
    }
    if(subscription.plan !== "FREE" && subscription.plan !== "PRO") {
        return res.status(404).send("Something went wrong.")
    }
    const {plan}=subscription;
    if (plan === "FREE") {
        const memberLimit=plann.FREE.maxMembers;
        if(members.length+1 >= memberLimit  ){
            req.session.inviteError="Maximum allowed member reached.To add buy a pro subscription !"
            return res.redirect("/workspace/"+wId);
        }
    }else if(plan === "PRO") {
        if(members.length+1 > plann.PRO.maxMembers) {
            req.session.inviteError="Maximum allowed member reached."
            return res.redirect("/workspace/"+wId);
        }
    }

    const owner={name:ownerUser.name}
    if(!workspace){
        req.session.inviteError="Only the owner can invite members."
        return res.redirect("/workspace/"+wId);
    }
    const searchEmail=data.email.trim().toLowerCase();
    const user=await db.getdb().collection("users").findOne({email:searchEmail});

    if(!user){
        req.session.inviteError="User doesn't exist."
        return res.redirect("/workspace/"+wId);
    }
    const projects=await db.getdb().collection("projects").find({workspaceId:wId}).toArray();
    const {_id,name}=user;
    if(_id.equals(id)){
        req.session.inviteError="Can't invite owner."
        return res.redirect("/workspace/"+wId);
    }

    for(const item of workspace.members){
        if(item.userId.equals(_id)){
            req.session.inviteError="User is already invited."
            return res.redirect("/workspace/"+wId);
        }
    }

    const { modifiedCount } = await db.getdb().collection("workspaces").updateOne({ _id: wId }, {
        $push: {
            members: {
                userId: _id, role: "member", joinedAt: new Date()
            }
        }
    })

    if (modifiedCount === 0) {
        req.session.inviteError="Failed to invite user.Retry again"
        return res.redirect("/workspace/"+wId);
    }
    
    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:id,action:"Member invited to workspace",entityType:"Workspace",entityId:wId,createdAt:new Date()})
    
    req.session.removeMsg="User is invited and added to workspace."
    return res.redirect("/workspace/"+wId);
})

app.post("/workspace/:id/member/:idd/remove",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const mId=new ObjectId(req.params.idd);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if (!workspace) {
        return res.status(404).send("An error occured.")
    }
    const {ownerId}=workspace;
    const oId=new ObjectId(req.session.userid);

    if (!(ownerId.equals(oId))) {
        return res.status(403).send("Access Denied.")
    }
    const ownerUser=await db.getdb().collection("users").findOne({_id:oId});
    const owner={name:ownerUser.name};
    let members=[];

    for(const item of workspace.members){
        const uId=item.userId;
        const users=await db.getdb().collection("users").findOne({_id:uId});
        const {name}=users;
        const details={name:name,userId:uId};
        members.push(details);
    }

    const {modifiedCount}=await db.getdb().collection("workspaces").updateOne({_id:wId},{$pull:{members:{
        userId:mId
    }}}) 

    await db.getdb().collection("projects").updateMany(
        { workspaceId: wId },
        { $pull: { members: { userId: mId } } }
    );

    
    
    if (!modifiedCount){
        req.session.removeMsg="Unable to remomve member.Try again"
        return res.redirect("/workspace/"+wId);
    }

    const roomName = `workspace${wId}`;
    const roomNameee=`workspaceDash${wId}`;
    const sockets = await io.in(roomName).fetchSockets();
    const msgSockets=await io.in(roomNameee).fetchSockets();


    for (const socket of sockets) {
        if (socket.data.userId?.toString() === mId.toString()) {
            socket.emit("memberRemoved",{
                confirm:true
            })
            await socket.leave(roomName);
        }
    }

    for (const socket of msgSockets) {
        if (socket.data.userId?.toString() === mId.toString()) {
            socket.emit("memberRemoved",{
                confirm:true
            })
            await socket.leave(roomName);
        }
    }

    
    
    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:oId,action:"Member removed from workspace",entityType:"Workspace",entityId:wId,createdAt:new Date()});

    req.session.removeMsg="Member removed sucessfully.";
    return res.redirect("/workspace/"+wId);
})

app.post("/workspace/:id/project/create",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const id=new ObjectId(req.session.userid);
    const data=req.body;
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if (!workspace) {
        return res.status(404).send("An error occured.")
    }
    const ownerUser=await db.getdb().collection("users").findOne({_id:id});
    const owner={name:ownerUser.name};
    const {ownerId,members}=workspace;
    let hasAcess=false;
    let ownerShip;
    if(ownerId.equals(id)){
        hasAcess=true;
        ownerShip=true;
    }
    for (const item of members){
        if(id.equals(item.userId)){
            hasAcess=true;
            ownerShip=false
            break;
        }
    }
    if(!hasAcess){
        return res.status(403).send("Acess Denied.")
    }
    if(!ownerShip) {
        req.session.projectError="Only workspace owner can create new project."
        return res.redirect("/workspace/"+wId);
    }
    const [totalProject, subscription] = await Promise.all([
        db.getdb().collection("projects").countDocuments({ workspaceId: wId }),
        db.getdb().collection("subscriptions").findOne({ ownerId: workspace.ownerId })
    ]);
    if(!subscription) {
        return res.status(405).send("Something went wrong.");
    }
    if(subscription.status !== "ACTIVE") {
        return res.status(405).send("Subscription status is unactive.")
    }
    if(subscription.plan === "FREE") {
        const projectLimit=plann.FREE.maxProjects;
        if(totalProject >= projectLimit) {
            req.session.projectError="Maximum limit reached. Buy pro to create new projects.";
            return res.redirect("/workspace/"+wId);
        }
    }
    let memberss=[];

    for(const item of members){
        const uId=item.userId;
        const users=await db.getdb().collection("users").findOne({_id:uId});
        const {name}=users;
        const details={name:name,userId:uId};
        memberss.push(details);
    }
    const project=await db.getdb().collection("projects").find({workspaceId:wId}).toArray();
    if(!data.name ){
        req.session.projectError="Enter the correct project name.";
        return res.redirect("/workspace/"+wId);
    }
    const checkProjectName=await db.getdb().collection("projects").findOne({workspaceId:wId,lowerName:data.name.trim()});
    if(checkProjectName){
        req.session.projectError="This project name is already created."
        return res.redirect("/workspace/"+wId);
    }
    

    const details={
        name:data.name.trim(),
        lowerName:data.name.trim().toLowerCase(),
        description:data.description,
        status:data.status
    }

    if(typeof details.name !== 'string'){
        req.session.projectError="Title should be  string"
        return res.redirect("/workspace/"+wId);
    }
    

    const result=await db.getdb().collection("projects").insertOne({workspaceId:wId,name:details.name,lowerName: details.lowerName,description:details.description ? details.description:"",members:[],creatorId:id,status:details.status,createdAt:new Date()})
    if(!result.acknowledged){
        req.session.projectError="Unable to create project"
        return res.redirect("/workspace/"+wId);
    }

    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:id,action:"New project create",entityType:"Project",entityId:result.insertedId,createdAt:new Date()})

    
    req.session.removeMsg="New project created successfully."
    return res.redirect("/workspace/"+wId);

})

app.get("/workspace/:id/project/:idd",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const uId=new ObjectId(req.session.userid);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace) {
        return res.status(404).send("Workspace not found.")
    }

    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)) {
        hasAccess=true;
        ownerShip=true;
    }

    for (const item of workspace.members) {
        if (uId.equals(item.userId)){
            hasAccess=true;
            ownerShip=false;
        }
    }

    if(!hasAccess){
        return res.status(403).send("Acsess Denied.")
    }

    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});

    if(!project){
        return res.status(404).send("Project not found");
    }

    const user=await db.getdb().collection("users").findOne({_id:uId});
    let workspaceMembers=[];
    for (const item of workspace.members){
        let userid=item.userId;
        const user=await db.getdb().collection("users").findOne({_id:userid});
        const {name,email}=user;
        let alreadyAdded=false;
        for (const check of project.members){
            if(userid.equals(check.userId)) {
                alreadyAdded= true
                break;
            }
        }
        const details={name:name,email:email,alreadyAdded:alreadyAdded,userId:userid};
        workspaceMembers.push(details);
    }
    let projectMembers=[];
    for (const item of project.members) {
        let userid=item.userId;
        const user=await db.getdb().collection("users").findOne({_id:userid});
        const {name,email,image}=user;
        const details={name:name,email:email,image:image,userId:userid};
        projectMembers.push(details);
    }
    const popMsg=req.session.popMsg || null;
    delete req.session.popMsg;

    const taskDataMsg=req.session.taskDataMsg || null;
    delete req.session.taskDataMsg;

    res.render("project/project-dashboard",{
        workspace:workspace,
        project:project,
        user:user,
        ownerShip:ownerShip,workspaceMembers:workspaceMembers,removeMsg:popMsg,projectMembers:projectMembers,taskDataMsg:taskDataMsg
    });
})

app.post("/workspace/:id/project/:idd/delete",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const uId=new ObjectId(req.session.userid);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace) {
        return res.status(404).send("Workspace not found.")
    }

    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});

    if(!project) {
        return res.status(404).send("Project not found.")
    }

    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)) {
        hasAccess=true;
        ownerShip=true;
    }
    if(uId.equals(project.creatorId)){
        hasAccess=true;
        ownerShip=true;
    }

    for (const item of project.members) {
        if (uId.equals(item.userId)){
            hasAccess=true;
            ownerShip=false;
        }
    }

    if(!hasAccess){
        return res.status(403).send("Acsess Denied.")
    }
    if(!ownerShip) {
        req.session.popMsg="Only owner have the permission to delete."
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }
    await db.getdb().collection("tasks").deleteMany({projectId:pId,workspaceId:wId});
    await db.getdb().collection("activities").deleteMany({entityId:pId});
    const {deletedCount}=await db.getdb().collection("projects").deleteOne({_id:pId,workspaceId:wId});

    if(deletedCount ===0){
        req.session.popMsg="Unable to delete.Try again";
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }

    req.session.removeMsg="Project deleted sucessfully."

    const roomName=`project${pId}`;

    io.to(roomName).emit("projectDeleted","Project deleted sucessfully")
    io.in(roomName).socketsLeave(roomName);

    return res.redirect("/workspace/"+wId);

})
app.post("/workspace/:id/project/:idd/member/add",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const uId=new ObjectId(req.session.userid);
    const data=req.body;
    const userid=new ObjectId(data.userId);
    
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace) {
        return res.status(404).send("Workspace not found.")
    }

    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)) {
        hasAccess=true;
        ownerShip=true;
    }

    for (const item of workspace.members) {
        if (uId.equals(item.userId)){
            hasAccess=true;
            ownerShip=false;
        }
    }

    if(!hasAccess){
        return res.status(403).send("Acsess Denied.")
    }
    if(!ownerShip) {
        req.session.popMsg="Only owner can add member."
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }

    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});

    if(!project){
        return res.status(404).send("Project not found");
    }
    let alreadyAdded=false;
    for (const item of workspace.members){
        let userid=item.userId;
        for (const check of project.members){
            if(userid.equals(check.userId)) {
                alreadyAdded= true
                break;
            }
        }
    }
    if(alreadyAdded){
        req.session.popMsg="Member is already added";
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }
    

    const user=await db.getdb().collection("users").findOne({_id:uId});
    const {name:yourName}=user;

    const invitedUser=await db.getdb().collection("users").findOne({_id:userid});
    const {name,email}=invitedUser;

    const {modifiedCount}= await db.getdb().collection("projects").updateOne({_id:pId,workspaceId:wId},{$push:{members:{
        userId:userid,addedAt:new Date()
    }}})

    if(modifiedCount === 0){
        req.session.popMsg="Unable to add the member."
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }

    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:uId,action:"Member added to project",entityType:"Project",entityId:pId,createdAt:new Date()})

    const option = {
            subject: `Welcome to the ${project.name} team`,
            text: `
Hello ${name}!,

I’m letting you know that you’ve been added to the ${project.name} project team. 

We’ll be collaborating on [brief goal/milestone].

Please check your access to [Tool/Folder/Repo], and let me know if anything needs adjusting. 

Regards,
${yourName}
            `
        }

    
    await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "accept": "application/json",
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json"
        },
        body: JSON.stringify({
            sender: {
                name: "Collabspace Team",
                email: process.env.EMAIL_FROM
            },
            to: [
                {
                    name: name,
                    email: email,
                }
            ],
            subject: option.subject,
            textContent: option.text
        })
    })
    

    req.session.popMsg="Member succesfully added."
    
    return res.redirect("/workspace/"+wId+"/project/"+pId);

})
app.post("/workspace/:id/project/:idd/remove/member",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const uId=new ObjectId(req.session.userid);
    const data=req.body;
    const userid=new ObjectId(data.userId);
    
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace) {
        return res.status(404).send("Workspace not found.")
    }

    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)) {
        hasAccess=true;
        ownerShip=true;
    }

    for (const item of workspace.members) {
        if (uId.equals(item.userId)){
            hasAccess=true;
            ownerShip:false;
        }
    }

    if(!ownerShip){
        req.session.popMsg="Only owner can remove member.";
        return res.redirect("/workspace/"+wId+"/project/"+pId);
        
    }
    const user=await db.getdb().collection("users").findOne({_id:uId});
    const {name:yourName}=user;

    const invitedUser=await db.getdb().collection("users").findOne({_id:userid})
    const {name,email}=invitedUser
    const {modifiedCount} =await db.getdb().collection("projects").updateOne({_id:pId,workspaceId:wId},{
        $pull:{
            members:{userId:userid}
        }
    })
    if (modifiedCount === 0){
        req.session.popMsg="Unable to remove member."
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }

    const option = {
            subject: `Removed from [Project Name]`,
            text: `
Hello ${name}!,

Letting you know that you’ve been removed from [Project Name], so you won’t receive further notifications or updates from the project board and channels.

If this was done in error or you still need access to any specific files, just reply here or reach out to [Contact Name].

Best,
By workspace owner,
${yourName}
            `
        }

    
    await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "accept": "application/json",
            "api-key": process.env.BREVO_API_KEY,
            "content-type": "application/json"
        },
        body: JSON.stringify({
            sender: {
                name: "Collabspace Team",
                email: process.env.EMAIL_FROM
            },
            to: [
                {
                    name: name,
                    email: email,
                }
            ],
            subject: option.subject,
            textContent: option.text
        })
    })

    const roomName = `project${pId}`;

    const sockets = await io.in(roomName).fetchSockets();

    for (const socket of sockets) {
        if (socket.data.userId?.toString() === mId.toString()) {
            await socket.leave(roomName);
        }
    }
    
    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:uId,action:"Member removed from project",entityType:"Project",entityId:pId,createdAt:new Date()})
    req.session.popMsg="Member removed succesfully"
    return res.redirect("/workspace/"+wId+"/project/"+pId);

})

app.get("/workspace/:id/project/:idd/task",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
   
    const uId=new ObjectId(req.session.userid);
    console.log("the wId id:-- ",req.params.id);
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace){
        return res.status(403).send("Access Denied.");
    }
    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)) {
        hasAccess=true;
        ownerShip=true;
    }

    for (const item of workspace.members) {
        if (uId.equals(item.userId)){
            hasAccess=true;
            ownerShip:false;
        }
    }

    if(!hasAccess){
        return res.status(403).send("Acsess Denied.")
    }
    
    const task=await db.getdb().collection("tasks").find({projectId:pId,workspaceId:wId}).toArray();

    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId})
    if(!project) {
        return res.status(403).send("Project Not Found.");
    }
    const user=await db.getdb().collection("users").findOne({_id:uId});


    let todoList=[];
    let inprogressList=[];
    let completedList=[];
    for (const item of task ){
        if(item.status === "TO-DO"){
            const {name:creatorName}=await db.getdb().collection("users").findOne({_id:item.createdBy});
            const date=item.createdAt.toISOString().split("T")[0];
            const details={...item,creatorName:creatorName,date:date};
            todoList.push(details);
        }else if (item.status === "In-Progress") {
            const {name:creatorName}=await db.getdb().collection("users").findOne({_id:item.createdBy});
            const details={...item,creatorName:creatorName};
            inprogressList.push(details)
        } else if (item.status === "Completed") {
            const {name:creatorName}=await db.getdb().collection("users").findOne({_id:item.createdBy});
            const details={...item,creatorName:creatorName};
            completedList.push(details);
        }else {
            console.log("Unknown task status:", item.status);
        }
    }
    const taskUpdateMsg=req.session.taskDeleteMsg || null;
    delete req.session.taskDeleteMsg;
    const taskDataMsg=req.session.taskDataMsg1 || null;
    delete req.session.taskDataMsg1;
    res.render("task/task-board",{workspace:workspace,project:project,user:user,task:task,todoList:todoList,inprogressList:inprogressList,completedList:completedList,taskUpdateMsg:taskUpdateMsg,taskDataMsg:taskDataMsg});

})


app.post("/workspace/:id/project/:idd/task/create",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const id=new ObjectId(req.session.userid);
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace){
        return res.status(404).send("Workspace not found.")
    }
    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});

    if(!project){
        return res.status(403).send("Project not found.")
    }
    
    let hasAccess=false;
    let ownerShip;
    if (id.equals(workspace.ownerId)){
        hasAccess=true;
        ownerShip=true;
    }
    for (const item of project.members){
        let userid=item.userId;
        if(id.equals(userid)) {
            hasAccess=true;
            ownerShip=false;
            break ;
        }
    }
    if (!hasAccess){
        return res.status(403).send("Access Denied");
    }

    const taskData=req.body;

    if(!(taskData.title ) || taskData.title.trim() === ""){
        req.session.taskDataMsg="Title cannot be empty."
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }
    const nowDate=new Date().toISOString().split("T")[0];

    if(taskData.deadline){
        if (taskData.deadline < nowDate) {
            req.session.taskDataMsg = "Select cuurent or longer date "
            return res.redirect("/workspace/" + wId + "/project/" + pId);
        }
    }
    const details={
        title:taskData.title.trim(),
        description:taskData.description? taskData.description:null ,
        priority: (taskData.priority === "Low" || taskData.priority === "Medium" || taskData.priority === "High" ) ? taskData.priority : "Medium" ,
        deadline:taskData.deadline ? taskData.deadline : null 
    }

    if(typeof details.title !== 'string'){
        req.session.taskDataMsg="Title should be string value."
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }

    const {insertedId}=await db.getdb().collection("tasks").insertOne({projectId:pId,workspaceId:wId,...details,assignedTo: null,createdBy:id,status: "TO-DO",createdAt:new Date(),updatedAt:new Date() });
     
    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:id,action:"Task create",entityType:"Task",entityId:insertedId,createdAt:new Date()})

    const roomName=`project${pId}`
    io.to(roomName).emit("taskCreateMsg",{
        taskId:insertedId,
        isCreated:true
    })
    
    return res.redirect("/workspace/"+wId+"/project/"+pId+"/task");

})

app.get("/workspace/:id/project/:idd/tasks/:iddd",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const tId=new ObjectId(req.params.iddd);
    const uId=new ObjectId(req.session.userid);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace){
        return res.status(403).send("Workspace not found.");
    }
    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)) {
        hasAccess=true;
        ownerShip=true;
    }

    for (const item of project.members) {
        if (uId.equals(item.userId)){
            hasAccess=true;
            ownerShip=false;
            break;
        }
    }
    if(!hasAccess){
        return res.status(403).send("Acsess Denied.")
    }

    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId})
    if(!project) {
        return res.status(404).send("Project Not Found.");
    }
    const task=await db.getdb().collection("tasks").findOne({_id:tId,workspaceId:wId,projectId:pId})
    const user=await db.getdb().collection("users").findOne({_id:uId});

    let projectMembers=[];
    for(const item of project.members) {
        const {name,email}=await db.getdb().collection("users").findOne({_id:item.userId});
        const details={name:name,email:email,_id:item.userId};
        projectMembers.push(details);
    }

    if(!task){
        return res.status(403).send("Task not found.")
    }
    let assignee;
    if(task.assignedTo === null){
        assignee=null;
    }else{
        const {name,email}=await db.getdb().collection("users").findOne({_id:task.assignedTo});
        assignee={name:name,email:email,_id:task.assignedTo}
    }
    const {name:creatorName}=await db.getdb().collection("users").findOne({_id:task.createdBy})
    
    const taskUpadteMsg=req.session.taskEditMsg || null;
    delete req.session.taskEditMsg

    const assignTaskMsg=req.session.assignTaskMsg || null;
    delete req.session.assignTaskMsg;

    const statusUpdateMsg=req.session.statusUpdateMsg || null;
    delete req.session.statusUpdateMsg;

    const statusErrorMsg=req.session.statusErrorMsg || null;
    delete req.session.statusErrorMsg;

    return res.render("task/task-details",{workspace:workspace,project:project,task:task,user:user,creatorName:creatorName,taskUpdateMsg:taskUpadteMsg,ownerShip:ownerShip,assignee:assignee,projectMembers:projectMembers,assignTaskMsg:assignTaskMsg,statusErrorMsg:statusErrorMsg,statusUpdateMsg:statusUpdateMsg})


})

app.post("/workspace/:id/project/:idd/task/:iddd/edit",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const tId=new ObjectId(req.params.iddd);
    const uId=new ObjectId(req.session.userid);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if (!workspace) {
        return res.status(403).send("Workspace not found.")
    }
    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)) {
        hasAccess=true;
        ownerShip=true;
    }

    for (const item of workspace.members) {
        if (uId.equals(item.userId)){
            hasAccess=true;
            ownerShip=false;
        }
    }

    if(!hasAccess){
        return res.status(403).send("Acsess Denied.")
    }

    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});
    if (!project) {
        return res.status(403).send("Project not found.")
    }
    const task=await db.getdb().collection("tasks").findOne({_id:tId,workspaceId:wId,projectId:pId});
    if (!task) {
        return res.status(403).send("Task not found.");
    }

    const taskData=req.body;

    if(!(taskData.title ) || taskData.title.trim() === ""){
        req.session.taskDataMsg="Title cannot be empty."
        return res.redirect("/workspace/"+wId+"/project/"+pId);
    }
    const nowDate=new Date().toISOString().split("T")[0];

    if(taskData.deadline){
        if (taskData.deadline < nowDate) {
            req.session.taskDataMsg = "Select cuurent or longer date "
            return res.redirect("/workspace/" + wId + "/project/" + pId);
        }
    }
    const details={
        title:taskData.title.trim(),
        description:taskData.description? taskData.description:null ,
        priority: (taskData.priority === "Low" || taskData.priority === "Medium" || taskData.priority === "High" ) ? taskData.priority : "Medium" ,
        deadline:taskData.deadline ? taskData.deadline : null ,
        updatedAt:new Date()
    }

    const {modifiedCount}=await db.getdb().collection("tasks").updateOne({_id:tId,workspaceId:wId,projectId:pId},{$set:details})
    if (modifiedCount===0){
        req.session.taskEditMsg="Error occured while updating !"
        return res.redirect("/workspace/"+wId+"/project/"+pId+"/tasks/"+tId);
    }

    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:uId,action:"Task edit",entityType:"Task",entityId:tId,createdAt:new Date()})

    req.session.taskEditMsg="Task updated successfully."

    const roomName=`project${pId}`;
    io.to(roomName).emit("editTaskMsg",{
        taskId:tId,
        editTask:true
    })
    return res.redirect("/workspace/"+wId+"/project/"+pId+"/tasks/"+tId);

})

app.post("/workspace/:id/project/:idd/task/:iddd/delete",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const tId=new ObjectId(req.params.iddd);
    const uId=new ObjectId(req.session.userid);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if (!workspace) {
        return res.status(403).send("Workspace not found.")
    }
    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});
    if (!project) {
        return res.status(403).send("Project not found.")
    }
    const task=await db.getdb().collection("tasks").findOne({_id:tId,workspaceId:wId,projectId:pId});
    if (!task) {
        return res.status(403).send("Task not found.");
    }
    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)) {
        hasAccess=true;
        ownerShip=true;
    }

    for (const item of workspace.members) {
        if (uId.equals(item.userId)){
            hasAccess=true;
            ownerShip:false;
        }
    }

    if(!ownerShip){
        return res.status(403).send("Acsess Denied.")
    }

    const {deletedCount}=await db.getdb().collection("tasks").deleteOne({_id:tId});

    if(deletedCount === 0) {
        req.session.taskDeleteMsg="Error occured in deleting task!"
        return res.redirect("/workspace/"+wId+"/project/"+pId+"/task/"+tId)
    }

    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:uId,action:"Task delete",entityType:"Task",entityId:tId,createdAt:new Date()})
    
    const roomName=`project${pId}`
    console.log("DELETING TASK:", tId.toString());
    console.log("BROADCAST ROOM:", roomName);
    io.to(roomName).emit("deleteUpdatedMsg",{
        taskId:tId.toString(),
        delete:true
    })

    req.session.taskDeleteMsg="Task Deleted Successfully."
    return res.redirect("/workspace/"+wId+"/project/"+pId+"/task");
})
app.post("/workspace/:id/project/:idd/task1/create",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const id=new ObjectId(req.session.userid);
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace){
        return res.status(404).send("Workspace not found.")
    }
    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});

    if(!project){
        return res.status(403).send("Project not found.")
    }
    
    let hasAccess=false;
    let ownerShip;
    if (id.equals(workspace.ownerId)){
        hasAccess=true;
        ownerShip=true;
    }
    for (const item of project.members){
        let userid=item.userId;
        if(id.equals(userid)) {
            hasAccess=true;
            ownerShip=false;
            break ;
        }
    }
    if (!hasAccess){
        return res.status(403).send("Access Denied");
    }

    const taskData=req.body;

    if(!(taskData.title ) || taskData.title.trim() === ""){
        req.session.taskDataMsg1="Title cannot be empty."
        return res.redirect("/workspace/"+wId+"/project/"+pId+"/task");
    }
    const nowDate=new Date().toISOString().split("T")[0];

    if(taskData.deadline){
        if (taskData.deadline < nowDate) {
            req.session.taskDataMsg1 = "Select current or longer date "
            return res.redirect("/workspace/"+wId+"/project/"+pId+"/task");
        }
    }
    const details={
        title:taskData.title.trim(),
        description:taskData.description? taskData.description:null ,
        priority: (taskData.priority === "Low" || taskData.priority === "Medium" || taskData.priority === "High" ) ? taskData.priority : "Medium" ,
        deadline:taskData.deadline ? taskData.deadline : null 
    }

    const {insertedId}=await db.getdb().collection("tasks").insertOne({projectId:pId,workspaceId:wId,...details,assignedTo: null,createdBy:id,status: "TO-DO",createdAt:new Date(),updatedAt:new Date() });
    
    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:id,action:"Task create",entityType:"Task",entityId:tId,createdAt:new Date()})

    const roomName=`project${pId}`
    io.to(roomName).emit("taskCreateMsg",{
        taskId:insertedId,
        isCreated:true
    })

    return res.redirect("/workspace/"+wId+"/project/"+pId+"/task");

})
app.post("/workspace/:id/project/:idd/task/:iddd/assign",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const tId=new ObjectId(req.params.iddd)
    const id=new ObjectId(req.session.userid);
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace){
        return res.status(404).send("Workspace not found.")
    }
    let hasAccess=false;
    let ownerShip;
    if (id.equals(workspace.ownerId)){
        hasAccess=true;
        ownerShip=true;
    }
    for (const item of project.members){
        let userid=item.userId;
        if(id.equals(userid)) {
            hasAccess=true;
            ownerShip=false;
            break ;
        }
    }
    if (!hasAccess){
        return res.status(403).send("Access Denied");
    }

    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});

    if(!project){
        return res.status(403).send("Project not found.")
    }
    const task=await db.getdb().collection("tasks").findOne({_id:tId,projectId:pId,workspaceId:wId});
    if(!task){
        return res.status(404).send("Task not found.")
    }

    const data=req.body;
    if(!req.body.assignedTo) {
        req.session.assignTaskMsg="Fail to assign task.."
        return res.redirect("/workspace/"+wId+"/project/"+pId+"/tasks/"+tId);
    }
    const assignedId=new ObjectId(req.body.assignedTo);

    const {modifiedCount}=await db.getdb().collection("tasks").updateOne({_id:tId},{$set:{assignedTo:assignedId,updatedAt:new Date()}});

    if(modifiedCount === 0) {
        req.session.assignTaskMsg="Error occured in assigning task."
        return res.redirect("/workspace/"+wId+"/project/"+pId+"/tasks/"+tId);
    }

    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:id,action:"Task assign",entityType:"Task",entityId:tId,createdAt:new Date()})

    req.session.assignTaskMsg="Task assigned successfully."

    const roomName=`project${pId}`;
    io.to(roomName).emit("taskAssigned",{
        taskAssigned:true
    })
    return res.redirect("/workspace/"+wId+"/project/"+pId+"/tasks/"+tId);

})
app.post("/workspace/:id/project/:idd/task/:iddd/status",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const pId=new ObjectId(req.params.idd);
    const tId=new ObjectId(req.params.iddd)
    const id=new ObjectId(req.session.userid);
    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});
    if(!workspace){
        return res.status(404).send("Workspace not found.")
    }
    const task=await db.getdb().collection("tasks").findOne({_id:tId,projectId:pId,workspaceId:wId});
    if(!task) {
        return res.status(403).send("Task not found.")
    }
    let hasAccess=false;
    let ownerShip;

    if (id.equals(workspace.ownerId)){
        hasAccess=true;
        ownerShip=true;
    }
    if(id.equals(task.assignedTo)){
        hasAccess=true;
        ownerShip=false;
    }
    if (!hasAccess){
        return res.status(403).send("Access Denied");
    }

    const project=await db.getdb().collection("projects").findOne({_id:pId,workspaceId:wId});

    if(!project){
        return res.status(403).send("Project not found.")
    }
    



    const data=req.body;
    const statusValue=["TO-DO","In-Progress","Completed"]
    if(!statusValue.includes(data.status)) {
        req.session.statusErrorMsg="Invalid task status selected."
        return res.redirect("/workspace/"+wId+"/project/"+pId+"/tasks/"+tId);
    }
    const oldStatus=task.status;

    const {matchedCount,modifiedCount}=await db.getdb().collection("tasks").updateOne({_id:tId,workspaceId:wId,projectId:pId},{$set:{status:data.status,updatedAt:new Date()}});
    if(modifiedCount === 0) {
        req.session.statusUpdateMsg="Error occured in updating status.Try again!"
        return res.redirect("/workspace/"+wId+"/project/"+pId+"/tasks/"+tId);
    }
    
    await db.getdb().collection("activities").insertOne({workspaceId:wId,userId:id,action:"Status Updated",entityType:"Task",entityId:tId,createdAt:new Date(),oldStatus:oldStatus,newStatus:data.status})
    const roomName=`project${pId}`
    io.to(roomName).emit("statusUpadtedMsg",{
        taskId:tId.toString(),
        newStatus:data.status
    })
    req.session.statusUpdateMsg="Status successfully updated."
    return res.redirect("/workspace/"+wId+"/project/"+pId+"/tasks/"+tId);

})

app.get("/my-tasks",Auth,async(req,res)=>{
    const uId=new ObjectId(req.session.userid);

    const tasks=await db.getdb().collection("tasks").find({assignedTo:uId}).toArray();

    const stats={
        total:tasks.length
    }

    let todo=0;
    let inProgress=0;
    let completed=0;

    for (const task of tasks){
        if (task.status === "TO-DO") {
            todo++;
        } else if (task.status === "In-Progress") {
            inProgress++;
        } else if (task.status === "Completed") {
            completed++;
        }
        const workspace=await db.getdb().collection("workspaces").findOne({_id:task.workspaceId});
        let workspaceName;
        if(!workspace){
            workspaceName=''
        }else{
            workspaceName=workspace.name 
        }

        const project=await db.getdb().collection("projects").findOne({_id:task.projectId});
        let projectName;
        if(!project){
            projectName=''
        }else {
            projectName=project.name
        }

        task.workspaceName=workspaceName;
        task.projectName=projectName;

    };

    stats.todo = todo;
    stats.inProgress = inProgress;
    stats.completed = completed;

    res.render("my-tasks",{
        stats,
        myTasks:tasks
    })
})

app.get("/workspace/:id/chat",Auth,checkObjectId,async (req,res)=>{
    const wId=new ObjectId(req.params.id);
    const id=new ObjectId(req.session.userid);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});

    if(!workspace) {
        return res.status(404).send("Workspace not found.")
    }

    let hasAccess=false;
    let ownerShip;
    if(id.equals(workspace.ownerId)){
        hasAccess=true;
        ownerShip=true;
    }
    for (const item of workspace.members){
        if(id.equals(item.userId)){
            hasAccess=true;
            ownerShip=false;
            break;
        }
    }

    if(!hasAccess){
        return res.status(403).send("Access Denied.")
    }
    
    const userColection=await db.getdb().collection("users").findOne({_id:id});;
    if(!userColection) {
        return res.status(404).send("User doesn't exist.")
    }

    const {name}=userColection;         

    let user={_id:id,name:name}

    const message=await db.getdb().collection("messages").find({workspaceId:wId}).sort({createdAt:-1}).limit(50).toArray();
    let reverseMessage=message.reverse();

    const sendersId=reverseMessage.map(msg=>msg.senderId);
    const temporaryId=new Set(sendersId);
    const uniqueSenderId=[...temporaryId]

    const users=await db.getdb().collection("users").find({_id:{$in:uniqueSenderId}}).toArray();
    let originalMessageArray=[];
    for (const item of reverseMessage) {
        let name="Unknown User";
        for (const user of users) {
            if (item.senderId.equals(user._id)) {
                name=user.name;
                break;
            }
        }
        let details={senderId:item.senderId,message:item.message,senderName:name,_id:item._id,createdAt:item.createdAt}
        originalMessageArray.push(details)
    }
    res.render("chats/workspace-chat",{workspace:workspace,user:user,originalMessageArray:originalMessageArray})

})

app.get("/workspace/:id/activity",Auth,checkObjectId,async (req,res) =>{
    const uId=new ObjectId(req.session.userid);
    const wId=new ObjectId(req.params.id);

    const workspace=await db.getdb().collection("workspaces").findOne({_id:wId});

    if(!workspace) {
        return res.status(404).send("Workspace not found");
    }

    let hasAccess=false;
    let ownerShip;
    if(uId.equals(workspace.ownerId)){
        hasAccess=true;
        ownerShip=true;
    }
    for (const item of workspace.members){
        if(uId.equals(item.userId)){
            hasAccess=true;
            ownerShip=false;
            break;
        }
    }

    if(!hasAccess){
        return res.status(403).send("Access Denied.")
    }
    const user=await db.getdb().collection("users").findOne({_id:uId});
    
    const activity=await db.getdb().collection("activities").find({workspaceId:wId}).sort({createdAt:-1}).toArray();

    const userIds=activity.map(id=>id.userId);
    const setId=new Set(userIds);
    const uniqueUserIds=[...setId];
    
    const users=await db.getdb().collection("users").find({_id:{$in:uniqueUserIds}}).toArray();
    let originalActivityArray=[];
    for (const act of activity) {
        let name="Unknown user";
        for(const userr of users) {
            if(act.userId.equals(userr._id)){
                name=userr.name;
                break;
            }
        }
        const details={userName:name,...act};
        originalActivityArray.push(details);
    }

    return res.render("activity/activity-history",{
        user:user,workspace:workspace,activities:originalActivityArray
    })
})

app.get("/settings", Auth, async (req, res) => {

    const uId = new ObjectId(req.session.userid);

    const user = await db.getdb()
        .collection("users")
        .findOne({ _id: uId });

    if (!user) {
        return res.status(404).send("User not found.");
    }

    const nameEditError =req.session.nameEditError || null;
    const editError=req.session.editError || null

    const editSuccess=req.session.editSuccess || null;

    delete req.session.nameEditError ;
    delete req.session.editError ;
    delete req.session.editSuccess;

    const newEmailError = req.session.newEmailError || null;
    const otpWrong = req.session.otpWrong || null;

    const pendingEmail = req.session.newEmail || null;

    const currentPasswordError=req.session.currentPasswordError || null;
    const passwordChangeError=req.session.passwordChangeError || null;
    const passwordOtpRequestError=req.session.passwordOtpRequestError || null;
    const passwordOtpWrong=req.session.passwordOtpWrong || null;
    const passwordResetError=req.session.passwordResetError || null;

    const mailSended=req.session.mailSended || null;
    const otpVerified=req.session.otpVerified ||null;

    delete req.session.newEmailError;
    delete req.session.otpWrong;
    delete req.session.newEmail;
    delete req.session.currentPasswordError;
    delete req.session.passwordChangeError ;
    delete req.session.passwordOtpRequestError;
    delete req.session.passwordOtpWrong ;
    delete req.session.passwordResetError;
    delete req.session.mailSended;
    delete req.session.otpVerified;

    res.render("settings/settings", { user:user,nameEditError:nameEditError,editError:editError,editSuccess:editSuccess,newEmailError:newEmailError,otpWrong:otpWrong,pendingEmail:pendingEmail ,
        currentPasswordError:currentPasswordError,passwordChangeError:passwordChangeError,passwordOtpRequestError:passwordOtpRequestError,passwordOtpWrong:passwordOtpWrong,passwordResetError:passwordResetError,
        mailSended:mailSended,otpVerified:otpVerified
    });
});

app.post("/settings/profile/edit",Auth,async (req,res)=>{
    const uId=new ObjectId(req.session.userid);

    const user=await db.getdb().collection("users").findOne({_id:uId});

    if(!user) {
        delete req.session.userid;
        return res.redirect("/login")
    }

    const data=req.body.name;


    if(!data || typeof data !== 'string' ) {
        req.session.nameEditError="Enter valid name";
        return res.redirect("/settings");
    }


    const oldName=user.name.trim().toLowerCase();
    const originalName=data.trim();
    const newName=originalName.toLowerCase();

    if(originalName.length < 2) {
        req.session.nameEditError="Name should be greater then 2 characters ";
        return res.redirect("/settings");
    }

    if(originalName.length > 60) {
        req.session.nameEditError="Name should not exceed 60 characters ";
        return res.redirect("/settings");
    }

    if(oldName === newName) {
        req.session.nameEditError="No changes detected.";
        return res.redirect("/settings");
    }

    const result=await db.getdb().collection("users").updateOne({_id:uId},{$set:{name:originalName}});

    if(result.modifiedCount === 0) {
        req.session.nameEditError="Unable to edit name.Try again";
        return res.redirect("/settings");
    }
    
    req.session.editSuccess="Name edited sucessfully.";

    req.session.save((err) => {
        if (err) {
            return res.status(500).send("Unable to save session.");
        }

        return res.redirect("/settings");
    });


})

app.post("/settings/email/send-otp",Auth,async (req,res)=>{

    const uId=new ObjectId(req.session.userid);
    const email=req.body.newEmail;
    if(!email || typeof email !== 'string') {
        req.session.newEmailError="Enter a valid email."
        return res.redirect("/settings");
    }
    
    const user=await db.getdb().collection("users").findOne({_id:uId});
    if(!user) {
        return res.status(405).send("Invalid id")
    }
    const{name}=user;
    const oldEmail=user.email.trim();
    const newEmail=email.trim();

    if(oldEmail === newEmail) {
        req.session.newEmailError="Enter a new email."
        return res.redirect("/settings");
    }

    const otp=Math.floor((Math.random()*10000)+90000).toString();
    const otpHash=brcypt.hash(otp,10);
    const expires=new Date(Date.now()) + 10*60*1000;

    const options={
        from:process.env.EMAIL_FROM,
        to: newEmail,
        subject: `Email change request verification.`,
        text: `
Hello ${name}!,

We received a request to change the email associated with your CareerConnect account.

Your verification code is:

${otp}

This code will expire in 10 minutes.

For your security, please do not share this verification code with anyone. CollabSpace will never ask you to provide your OTP by email, phone, or message.

If you did not request a password reset, you can safely ignore this email. Your account will remain unchanged.

Regards,
CollabSpace Security Team
            `   
    }


    try {
        req.session.verifyOtp=false;
        await db.getdb().collection("otps").deleteMany({email:oldEmail});
        await db.getdb().collection("otps").insertOne({email:oldEmail,otp:otpHash,expiryAt:expires});
        const response = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
                "accept": "application/json",
                "api-key": process.env.BREVO_API_KEY,
                "content-type": "application/json"
            },
            body: JSON.stringify({
                sender: {
                    name: "CollabSpace Security Team",
                    email: process.env.EMAIL_FROM
                },
                to: [
                    {
                        email: email,
                        name: name
                    }
                ],
                subject: options.subject,
                textContent: options.text
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Brevo email failed: ${error}`);
        }
        req.session.newEmail=newEmail;
        return res.redirect("/settings");
    } catch(error) {
        console.log("Error in sending otp:",error);
        req.session.editError="Something went wrong while sending otp."
        return res.redirect("/settings")
    }
})

app.post("/settings/email/verify-otp",Auth,async (req,res)=>{
    const uId=new ObjectId(req.session.userid);

    const user=await db.getdb().collection("users").findOne({_id:uId});
    if(!user) {
        return res.status(405).send("Invalid id")
    }
    const {email}=user;
    const data=req.body;
    const newOtp=data.otp.trim();
    const newEmail=data.newEmail;
   
    const otps=await db.getdb().collection("otps").findOne({email:email});
    if (!otps) {
        req.session.editError="Failed to verify otp."
        return res.redirect("/settings");
    }
    const{otp}=otps;
    const oldOtp=otp.toString();
    
    const compare=brcypt.compare(newOtp,oldOtp);

    if(compare){
        await db.getdb().collection("users").updateOne({_id:uId},{$set:{email:newEmail}});
        req.session.editSuccess="Sucessfully changed email";
        return res.redirect("/settings");
    }else{
        req.session.otpWrong="Wrong otp entered";
        return res.redirect("/settings");
    }
})

app.post("/settings/password/change",Auth,async (req,res)=>{
    const uId=new ObjectId(req.session.userid);

    const data=req.body;

    const user=await db.getdb().collection("users").findOne({_id:uId});

    if(!user) {
        return res.status(404).send("Invalid id");
    }

    const {password}=user;
    const oldPassword=password.toString();

    const currentPassword=data.currentPassword.trim().toString();

    const compare=await brcypt.compare(oldPassword,currentPassword);

    if(compare){
        if (data.newPassword === data.confirmPassword){
            const newPassHash=await brcypt.hash(data.newPassword,10).toString();
            const result=await db.getdb().collection("users").updateOne({_id:uId},{password:newPassHash});
            if(result.modifiedCount === 0){
                req.session.editError="Failed to update password.";
                return res.redirect("/settings");
            }

            req.session.editSuccess="Succesfully changed password.";
            return res.redirect("/settings");
        }else {
            req.session.passwordChangeError="The password is mismatch.Enter both pass correct."
            return res.redirect("/settings");
        }
    }else {
        req.session.currentPasswordError="Current password is wrong.";
        return res.redirect("/settings");
    }
    
})

app.post("/settings/password/send-otp",Auth,async (req,res)=>{
    const data=req.body;
    const email=data.email.trim();
    const uId=new ObjectId(req.session.userid);

    const user=await db.getdb().collection("users").findOne({_id:uId,email:email});

    if(!user) {
        return res.status(404).send("Invalid id");
    }

    const {name}=user;

    const otp=Math.floor((Math.random()*10000)+90000).toString();
    const otpHash=await brcypt.hash(otp,10);
    const expires=new Date(Date.now()) + 5*60*1000;

    const options={
        from:process.env.EMAIL_FROM,
        to: email,
        subject: `Password change request verification.`,
        text: `
Hello ${name}!,

We received a request to change the email associated with your CareerConnect account.

Your verification code is:

${otp}

This code will expire in 5 minutes.

For your security, please do not share this verification code with anyone. CollabSpace will never ask you to provide your OTP by email, phone, or message.

If you did not request a password reset, you can safely ignore this email. Your account will remain unchanged.

Regards,
CollabSpace Security Team
            `   
    }
    try{
        await db.getdb().collection("otps").deleteMany({ email: email });
        await db.getdb().collection("otps").insertOne({ email: email, otp: otpHash, expiryAt: expires });

        const response = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
                "accept": "application/json",
                "api-key": process.env.BREVO_API_KEY,
                "content-type": "application/json"
            },
            body: JSON.stringify({
                sender: {
                    name: "CollabSpace Security Team",
                    email: process.env.EMAIL_FROM
                },
                to: [
                    {
                        email: email,
                        name: name
                    }
                ],
                subject: options.subject,
                textContent: options.text
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Brevo email failed: ${error}`);
        }
        req.session.mailSended=true;
        return res.redirect("/settings");
    }catch(err) {
        console.log("Error in sending mail for password change:--",err);
        req.session.passwordOtpRequestError="Failed to send otp.Try again";
        return res.redirect("/setting");
    }
    
})

app.post("/settings/password/verify-otp",Auth,async(req,res)=>{
    const uId=new ObjectId(req.session.userid);
    const body=req.body.otp;
    const enteredOtp=body.trim();
    const user=await db.getdb().collection("users").findOne({_id:uId});
    if(!user) {
        return res.status(404).send("Invalid id");
    }

    const {email}=user;

    try {
        const otps=await db.getdb().collection("otps").findOne({email:email});
        const {otp}=otps;
        const compare = await brcypt.compare(enteredOtp,otp);

        if(compare) {
            req.session.otpVerified=true;
            return res.redirect("/settings");
        }else{
            req.session.passwordOtpWrong="Entered otp is wrong."
            return res.redirect("/settings");
        }
    }catch (err) {
        console.log("Error in verifying otp is :--",err);
        req.session.editError="Something went wrong ! Failed to verify otp."
        return res.redirect("/settings");
    }

})

app.post("/settings/password/reset",Auth,async (req,res)=>{
    const uId=new ObjectId(req.session.userid);
    const data=req.body;

    const user=await db.getdb().collection("users").findOne({_id:uId});
    
    if(!user) {
        return res.status(404).send("Invalid id");
    }
    const {password}=user;
    const oldPassword=password.toString();
    try {
        if (data.newPassword === data.confirmPassword) {
            const compare = await brcypt.compare(data.newPassword, oldPassword);
            if (compare) {
                req.session.passwordResetError = "Entered password is same as current password.Enter a different password"
                return res.redirect("/settings");
            } else {
                const passHash = await brcypt.hash(data.newPassword, 10);
                const result = await db.getdb().collection("users").updateOne({ _id:uId }, { $set: { password: passHash } })
                if (result.modifiedCount === 0) {
                    req.session.editError = "Failed to change password.";
                    return res.redirect("/settings")
                }

                req.session.editSuccess = "Succesfully changed password."
                return res.redirect("/settings");

            }
        }else {
            req.session.passwordResetError="New and confirm password doesn't match.";
            return res.redirect("/settings");
        }
    }catch(err) {
        console.log("Error in  password change:--",err);
        req.session.passwordResetError="Failed to change password.Try again";
        return res.redirect("/setting");
    }
    
})

app.get("/setting/manage-sessions",Auth,async (req,res)=>{
    const uId=new ObjectId(req.session.userid);

    const sessions=await db.getdb().collection("activeSessions").find({userId:uId}).toArray();

    const currentSessionId=req.sessionID;

    sessions.some(session=> session.isCurrent =session.sessionId === currentSessionId);

    const revokeError = req.session.revokeError || null;
    const revokeSuccess = req.session.revokeSuccess || null;

    delete req.session.revokeError;
    delete req.session.revokeSuccess;

    res.render("settings/manage-sessions", {
        sessions,
        csrfToken: req.csrfToken(),
        revokeError,
        revokeSuccess
    });
})

app.post("/settings/sessions/revoke-others",Auth,async (req,res)=>{
    const uId=new ObjectId(req.session.userid);

    const currentSessionId=req.sessionID;


    try {

        const otherSessions=await db.getdb().collection("activeSessions").find({sessionId:{$ne:currentSessionId}}).toArray();

        const revokeIds=[];
        const failedIds=[];

        for (const session of otherSessions) {
            try {


                await new Promise((resolve, reject) => {
                    sessionStore.destroy(session.sessionId, (err) => {
                        if (err) {
                            return reject(err);
                        }
                        resolve();
                    })
                })


                io.in(`session:${session.sessionId}`).disconnectSockets(true);

                revokeIds.push(session.sessionId);

            } catch (err) {
                if (err) {
                    console.log("Redis session destruction error:", err);
                    failedIds.push(session.sessionId);
                }
            }
        }

        if(revokeIds.length >0){
            await db.getdb().collection("activeSessions").deleteMany({
                userId: uId,
                sessionId: { $in: revokeIds }
            });
        }

        if(failedIds.length >0){
            req.session.revokeError =
                `${failedIds.length} session(s) could not be revoked. Please try again.`;
        }else {
            req.session.revokeSuccess =
                `${revokeIds.length} other session(s) logged out successfully.`;
        }

        return res.redirect("/setting/manage-sessions");
        

    } catch (err) {

        console.log("Error revoking other sessions:", err);

        req.session.revokeError =
            "Failed to log out other sessions. Please try again.";

        return res.redirect("/setting/manage-sessions");
    }
})



app.use((req, res, next) => {
    res.status(404).render("errors/404");
});

async function startServer() {
    try {
        await db.connectDatabase();
        console.log("MongoDB Connected Successfully");

        await redisClient.connect();
        console.log("Redis Connected Successfully");

        await Promise.all([
            pubClient.connect(),
            subClient.connect()
        ]);

        console.log("Socket.IO Redis clients connected");
        io.adapter(createAdapter(pubClient, subClient));

        server.listen(PORT, "0.0.0.0",() => {
            console.log(`CollabSpace Server running on port:${PORT}`);
        });

    } catch (err) {
        console.error("Application startup failed:", err);
        process.exit(1);
    }
}

startServer();
