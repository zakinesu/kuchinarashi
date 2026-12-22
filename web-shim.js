/* Outside Claude there is no window.claude. This stands in for the parts a plain website can do itself:
   voice input (the browser's own speech recognition), the saved weekly cards (deck.js), and AI coaching with the visitor's own API key. */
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
  /* AI coaching: calls Claude straight from this browser with the visitor's own API key.
     The key is typed into the settings card on the home screen and kept only in this browser's storage. */
  var KEY='kuchi_key',MODEL='claude-opus-5-6',SDK='https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.24.0/+esm',client=null;
  function getKey(){try{return localStorage.getItem(KEY)||''}catch(e){return ''}}
  function err(m){return{kn:true,code:'web',message:m}}
  function mapErr(e){if(e&&e.kn)return e;var st=e&&e.status,msg=String(e&&e.message||'');
    if(st===401)return err('APIキーが正しくないようです。ホームの「AI添削の設定」で入れ直してください。');
    if(st===403)return err('このAPIキーでは利用が許可されていません。Claude Consoleでキーの設定を確認してください。');
    if(st===429)return err('利用上限に達しました。少し時間をおいてから、もう一度押してください。');
    if(st===400&&/credit|balance|billing/i.test(msg))return err('APIの残高が足りません。Claude Consoleでクレジットを追加してください。');
    if(st>=500)return err('AIが混み合っています。少し時間をおいてから、もう一度押してください。');
    if(!st)return err('通信できませんでした。電波の状態を確認して、もう一度押してください。');
    return err('取得できませんでした（エラー '+st+'）。もう一度押してください。')}
  function getClient(){if(client)return Promise.resolve(client);
    return import(SDK).then(function(m){client=new m.default({apiKey:getKey(),dangerouslyAllowBrowser:true});return client},
      function(){throw err('AIの部品を読み込めませんでした。電波の状態を確認して、もう一度押してください。')})}
  function sample(messages,opts){opts=opts||{};
    return getClient().then(function(c){
      /* short coaching replies: low effort keeps them quick; if a safety check declines, the API retries on a fallback model */
      var stream=c.beta.messages.stream({model:MODEL,max_tokens:16000,output_config:{effort:'low'},
        betas:['server-side-fallback-2026-07-01'],fallbacks:'default',messages:messages});
      var acc='';if(opts.onText)stream.on('text',function(d){acc+=d;opts.onText({text:acc})});
      return stream.finalMessage()}).then(function(msg){
        if(msg.stop_reason==='refusal')throw err('この内容にはAIが答えられませんでした。言い方を変えて、もう一度試してください。');
        var text=msg.content.filter(function(b){return b.type==='text'}).map(function(b){return b.text}).join('').trim();
        if(!text)throw err('取得できませんでした。もう一度押してください。');
        return{text:text}},function(e){throw mapErr(e)})}
  sample.json=function(prompt,opts){return sample([{role:'user',content:prompt}],opts).then(function(r){
    var t=r.text,i=t.indexOf('{'),j=t.lastIndexOf('}');
    try{return JSON.parse(t.slice(i,j+1))}catch(e){throw err('取得できませんでした。もう一度押してください。')}})};
  window.KN_WEB={card:function(){var on=!!getKey();
    return '<section class="card" id="aikey"><h2 class="hd"><i>AI coach</i>AI添削の設定</h2>'+(on
      ?'<p class="sub">AI添削とAIとの会話が使える状態です。APIキーは、この端末のこのブラウザにだけ保存されています。使った分だけ、あなたのAnthropicアカウントに料金がかかります。</p>'+
       '<button class="out" data-web="delkey">APIキーをこの端末から削除する</button>'
      :'<p class="sub">Web版でAI添削とAIとの会話を使うには、あなた自身のAnthropic APIキーが必要です。<a href="https://platform.claude.com/" target="_blank" rel="noopener">Claude Console</a>で作ったキーを下に貼り付けてください。キーはこの端末のこのブラウザにだけ保存され、AIを呼び出すとき以外はどこにも送られません。自分専用の端末でだけ保存してください。</p>'+
       '<div><label class="lb" for="aikey-in">Anthropic APIキー</label>'+
       '<input id="aikey-in" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" style="width:100%;min-height:48px;font:inherit;font-size:16px;letter-spacing:0;color:var(--ink);background:var(--surface);border:2px solid var(--edge);border-radius:14px;padding:0 12px"></div>'+
       '<p class="sub" id="aikey-msg" role="status"></p><button class="btn" data-web="savekey">保存してAI添削を使う</button>')+'</section>'}};
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-web]');if(!b)return;
    if(b.dataset.web==='savekey'){var i=document.getElementById('aikey-in'),v=i?i.value.trim():'',m=document.getElementById('aikey-msg');
      if(!/^sk-ant-\S{20,}$/.test(v)){if(m)m.textContent='APIキーの形が違うようです。「sk-ant-」で始まる文字列を、前後の空白なしで貼り付けてください。';return}
      try{localStorage.setItem(KEY,v)}catch(x){if(m)m.textContent='このブラウザには保存できませんでした。プライベートブラウズを切ってから、もう一度試してください。';return}
      location.reload()}
    else if(b.dataset.web==='delkey'){try{localStorage.removeItem(KEY)}catch(x){}location.reload()}});
  window.claude={use:function(n){
    if(n==='dictation'&&SR)return Promise.resolve(dictation());
    if(n==='db')return Promise.resolve(db);
    if(n==='sample'&&getKey())return Promise.resolve(sample);
    return Promise.reject({code:'unavailable'})}};
})();
