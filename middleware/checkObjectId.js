const { ObjectId }=require("mongodb")

function checkObjectId(req,res,next){
    if(ObjectId.isValid(req.params.id)){
        next();
    } else if ((ObjectId.isValid(req.params.id) && ObjectId.isValid(req.params.idd)) || (ObjectId.isValid(req.params.id) && ObjectId.isValid(req.params.idd) && ObjectId.isValid(req.params.iddd))) {
        next();
    } else {
        return res.status(404).send("Invalid Object Id.") ;
    }
}

module.exports=checkObjectId;