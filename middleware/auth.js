function Auth(req,res,next){
    if(req.session.userid){
        next();
    }else{
        res.redirect("/");
    }
}

module.exports={
    Auth:Auth
}