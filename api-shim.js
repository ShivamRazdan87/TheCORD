/* The CORD: connects the blog + admin code to the site's own /api (Vercel Blob storage + owner login). */
(function(){
  var subs={},timers={};
  function jfetch(url,opt){
    opt=opt||{};opt.credentials='same-origin';
    if(opt.body){opt.headers={'Content-Type':'application/json'};}
    return fetch(url,opt).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error(j.error||('Request failed ('+r.status+')'));return j})});
  }
  window.CORD_IMG=function(id){return'/api/img?id='+id};
  function fetchCol(c){return jfetch('/api/docs?collection='+encodeURIComponent(c)).then(function(j){return j.rows||[]})}
  function notify(c){clearTimeout(timers[c]);timers[c]=setTimeout(function(){(subs[c]||[]).forEach(function(s){s.run()})},120)}
  var polling=false;
  function ensurePoll(){
    if(polling)return;polling=true;
    setInterval(function(){if(!document.hidden)Object.keys(subs).forEach(notify)},45000);
    document.addEventListener('visibilitychange',function(){if(!document.hidden)Object.keys(subs).forEach(notify)});
  }
  function listen(c,ok,fail){
    var s={run:function(){return fetchCol(c).then(ok).catch(function(e){if(fail)fail(e)})}};
    (subs[c]=subs[c]||[]).push(s);s.run();ensurePoll();
    return function(){subs[c]=(subs[c]||[]).filter(function(x){return x!==s})};
  }
  function split(path){var i=path.indexOf('/');return[path.slice(0,i),path.slice(i+1)]}
  var db={
    collection:function(c){return{onSnapshot:function(cb,err){return listen(c,function(rows){cb({docs:rows.map(function(r){return{id:r.id,data:function(){return r.data}}})})},err)}}},
    doc:function(path){var p=split(path),c=p[0],id=p[1];return{
      onSnapshot:function(cb,err){return listen(c,function(rows){var r=rows.filter(function(x){return x.id===id})[0];cb({exists:!!r,data:function(){return r?r.data:undefined}})},err)},
      set:function(data){return jfetch('/api/docs',{method:'PUT',body:JSON.stringify({collection:c,id:id,data:data})}).then(function(){notify(c)})},
      delete:function(){return jfetch('/api/docs',{method:'DELETE',body:JSON.stringify({collection:c,id:id})}).then(function(){notify(c)})}
    }}
  };
  function session(){return jfetch('/api/session').then(function(j){return j.editor?{editor:true}:null}).catch(function(){return null})}
  function isEditor(){return session().then(function(s){return!!s})}
  var user={canEdit:isEditor,isOwner:isEditor,id:function(){return Promise.resolve('owner')}};
  function toB64(blob){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(String(fr.result).split(',')[1]||'')};fr.onerror=function(){rej(new Error('Could not read the image'))};fr.readAsDataURL(blob)})}
  var assets={upload:function(blob){return toB64(blob).then(function(b64){return jfetch('/api/upload',{method:'POST',body:JSON.stringify({data:b64})})}).then(function(r){return{id:r.id,url:window.CORD_IMG(r.id),sizeBytes:blob.size,contentType:blob.type}})}};
  window.CORD_AUTH={
    session:session,isEditor:isEditor,
    signIn:function(email,password){return jfetch('/api/login',{method:'POST',body:JSON.stringify({email:email,password:password})})},
    signOut:function(){return jfetch('/api/logout',{method:'POST',body:JSON.stringify({})}).catch(function(){})}
  };
  window.claude={use:function(n){return Promise.resolve(n==='db'?db:n==='user'?user:n==='assets'?assets:null)}};
})();
