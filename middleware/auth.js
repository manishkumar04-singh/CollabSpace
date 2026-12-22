function Auth(req,res,next){
    if(req.session.userid){
        next();
    }else{
        res.redirect("/login");
    }
}

module.exports={
    Auth:Auth
}