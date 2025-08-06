while (true){
    try{
        await new Promise(function (resolve) {
            setTimeout(resolve, 2000);
        });
        throw new Error("Can not log in twitter");
       
    }
    catch(error){
        console.log(error.message);
    }   
}