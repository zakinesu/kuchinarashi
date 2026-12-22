/* Outside Claude there is no window.claude. This stands in for the two parts a plain website can do itself:
   voice input (the browser's own speech recognition) and the saved weekly cards (deck.js). */
(function(){
  if(window.claude&&window.claude.use)return;
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  function dictation(){
    var rec=null,on=false,err,onP=function(){},onF=function(){},onS=function(){},stopDone=null;
    return{
      onPartial:function(f){onP=f},onFinal:function(f){onF=f},onState:function(f){onS=f},active:function(){return on},
      start:function(o){return new Promise(function(res,rej){
        var settled=false;err=undefined;
        try{rec=new SR()}catch(e){rej({code:'unavailable'});return}
        rec.lang=o&&o.language==='ja'?'ja-JP':'en-US';rec.interimResults=true;rec.continuous=true;
        rec.onstart=function(){on=true;settled=true;onS({state:'listening'});res()};
        rec.onresult=function(e){var live='';
          for(var i=e.resultIndex;i<e.results.length;i++){var r=e.results[i],t=r[0].transcript;
            if(r.isFinal){if(t.trim())onF({text:' '+t.trim()})}else live+=t}
          onP({text:live})};
        rec.onerror=function(e){var denied=e.error==='not-allowed'||e.error==='service-not-allowed';
          if(denied)err='not_granted';
          if(!settled){settled=true;rej({code:denied?'not_granted':e.error==='aborted'?'stopped':'failed'})}};
        rec.onend=function(){on=false;onP({text:''});onS({state:'idle',reason:err});
          if(!settled){settled=true;rej({code:'failed'})}
          if(stopDone){stopDone();stopDone=null}};
        onS({state:'starting'});
        try{rec.start()}catch(e){settled=true;onS({state:'idle'});rej({code:'failed'})}})},
      stop:function(){return new Promise(function(r){if(!on||!rec){r();return}stopDone=r;try{rec.stop()}catch(e){stopDone=null;r()}})}
    }}
  var deck=window.KN_DECK||[];
  var db={collection:function(){return{get:function(){return Promise.resolve({docs:deck.map(function(d){return{id:d.id,data:function(){return d.data}}})})}}}};
  window.claude={use:function(n){
    if(n==='dictation'&&SR)return Promise.resolve(dictation());
    if(n==='db')return Promise.resolve(db);
    return Promise.reject({code:'unavailable'})}};
})();
