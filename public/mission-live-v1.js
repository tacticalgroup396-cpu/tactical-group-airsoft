(()=>{
  const path=(location.pathname.replace(/\/+$/,'')||'/');
  const isOperator=['/operador','/operador/jogos'].includes(path);
  const isCommander=path==='/comandante/jogos';
  if(!isOperator&&!isCommander)return;
  if(window.__tgaMissionLiveV1)return;window.__tgaMissionLiveV1=true;

  const API='/api/mission-live';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmtTime=v=>{if(!v)return'—';const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})};
  const toast=m=>{if(typeof window.toast==='function')window.toast(m);else{const x=document.createElement('div');x.className='toast';x.textContent=m;document.body.appendChild(x);setTimeout(()=>x.remove(),3500)}};
  const call=async(action,bodyData,query='')=>{
    const opts=bodyData===undefined?{method:'GET'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(bodyData)};
    const r=await fetch(API+'?action='+encodeURIComponent(action)+query,{credentials:'same-origin',cache:'no-store',...opts});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.error||'Falha na operação ao vivo.');
    return d;
  };

  const css=()=>{
    if(document.getElementById('tgaMissionLiveCss'))return;
    const s=document.createElement('style');s.id='tgaMissionLiveCss';s.textContent=`
      .tgaLivePanel{min-width:0;margin:14px 0;padding:16px;border:1px solid #34465a;border-radius:8px;background:linear-gradient(160deg,#111a22,#090f15);color:#e8eef5;box-shadow:0 12px 34px #0003}
      .tgaLiveOperatorPanel{grid-column:2;min-width:0}.tgaLiveCommanderPanel{grid-column:1/-1}
      .tgaLiveHead{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:12px}
      .tgaLiveEyebrow{font:800 9px 'JetBrains Mono',monospace;letter-spacing:.12em;color:#f5a623;text-transform:uppercase}
      .tgaLiveHead h2{margin:5px 0;color:#f8fafc;font:800 22px 'Chakra Petch',sans-serif;text-transform:uppercase}
      .tgaLiveHead p,.tgaLiveMuted{margin:4px 0;color:#8da3b8;font-size:12px;line-height:1.45}
      .tgaLiveStatus{display:inline-flex;align-items:center;gap:7px;border:1px solid #33465b;border-radius:5px;padding:7px 10px;color:#9fb2c5;font:800 9px 'JetBrains Mono',monospace}
      .tgaLiveStatus.on{border-color:#087e5a;background:#05251d;color:#36dba4}
      .tgaLiveStatus:before{content:'';width:7px;height:7px;border-radius:50%;background:currentColor}
      .tgaLiveScores{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:12px 0}
      .tgaLiveScore{padding:10px 12px;border:1px solid #324254;border-radius:6px;background:#0a1118}
      .tgaLiveScore small{display:block;font:800 9px 'JetBrains Mono',monospace;color:#9aacc0}
      .tgaLiveScore b{display:block;margin-top:4px;font:800 24px 'Chakra Petch',sans-serif}
      .tgaLiveScore.a b{color:#f5b82e}.tgaLiveScore.b b{color:#fb647e}
      .tgaLiveActions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
      .tgaLiveBtn{min-height:40px;padding:9px 13px;border:1px solid #43576c;border-radius:5px;background:#172330;color:#edf4fb;font:800 10px 'JetBrains Mono',monospace;cursor:pointer}
      .tgaLiveBtn.primary{background:#f5a623;border-color:#f5a623;color:#14191f}
      .tgaLiveBtn.green{background:#063326;border-color:#0b9968;color:#56e6b1}
      .tgaLiveBtn.red{background:#35121b;border-color:#a8324b;color:#ff9bac}
      .tgaLiveBtn:disabled{opacity:.5;cursor:wait}
      .tgaLiveMap{height:390px;min-height:300px;border:1px solid #30465b;border-radius:6px;background:#081018;overflow:hidden;z-index:1}
      .tgaLiveMapHint{padding:10px;color:#8da3b8;font-size:11px}
      .tgaLiveLegend{display:flex;gap:12px;flex-wrap:wrap;margin:8px 0 14px;color:#91a6ba;font-size:10px}
      .tgaLiveLegend span{display:inline-flex;align-items:center;gap:5px}
      .tgaLiveDot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#f5b82e}.tgaLiveDot.b{background:#fb647e}.tgaLiveDot.obj{background:#38bdf8}.tgaLiveDot.sight{background:#fff}
      .tgaLiveGrid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr);gap:12px;margin-top:12px}
      .tgaLiveSub{min-width:0;padding:12px;border:1px solid #2b3d50;border-radius:6px;background:#0a1118}
      .tgaLiveSub h3{margin:0 0 10px;color:#e8eef5;font:800 13px 'Chakra Petch',sans-serif;text-transform:uppercase}
      .tgaLiveList{display:grid;gap:7px}
      .tgaLiveRow{display:flex;align-items:center;justify-content:space-between;gap:9px;padding:8px;border:1px solid #243447;border-radius:5px;background:#0e1720}
      .tgaLiveRow strong{display:block;color:#f3f7fb;font-size:12px}
      .tgaLiveRow small{display:block;margin-top:3px;color:#8da3b8;font-size:10px}
      .tgaLiveTag{flex:0 0 auto;padding:4px 6px;border-radius:4px;background:#17283a;color:#b9c9d8;font:800 8px 'JetBrains Mono',monospace}
      .tgaLiveTag.a{background:#33260a;color:#f7c45a}.tgaLiveTag.b{background:#35121b;color:#ff9bac}.tgaLiveTag.done{background:#063326;color:#56e6b1}
      .tgaLiveEmpty{padding:14px;border:1px dashed #33465a;border-radius:5px;color:#8197ac;font-size:11px;text-align:center}
      .tgaLiveForm{display:grid;gap:8px}
      .tgaLiveForm label{display:grid;gap:4px;color:#8fa4b8;font:700 9px 'JetBrains Mono',monospace;text-transform:uppercase}
      .tgaLiveForm input,.tgaLiveForm textarea,.tgaLiveForm select{width:100%;min-width:0;min-height:38px;padding:8px 10px;border:1px solid #34485d;border-radius:4px;background:#080e14;color:#e8eef5;font:500 12px 'Plus Jakarta Sans',sans-serif}
      .tgaLiveForm textarea{min-height:64px;resize:vertical}
      .tgaLiveInline{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .tgaLiveObjective{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;padding:10px;border:1px solid #2d4053;border-radius:6px;background:#0c151e}
      .tgaLiveObjective h4{margin:0;color:#f3f7fb;font-size:13px}
      .tgaLiveObjective p{margin:4px 0;color:#91a6ba;font-size:10px;line-height:1.4}
      .tgaLiveQr{display:grid;justify-items:center;gap:5px;padding:8px;border-radius:5px;background:#fff;color:#101820}
      .tgaLiveQr small{max-width:130px;overflow-wrap:anywhere;font:700 8px monospace;color:#26384a;text-align:center}
      .tgaLiveQr canvas,.tgaLiveQr img{display:block;max-width:112px}
      .tgaLiveScanner{margin-top:10px;padding:10px;border:1px solid #374a5d;border-radius:6px;background:#05090d}
      .tgaLiveScanner video{display:block;width:100%;max-height:250px;object-fit:cover;background:#000}
      .tgaLiveScanner[hidden]{display:none}
      .tgaLiveFeedback{min-height:18px;margin:8px 0;color:#7dd3fc;font-size:11px}
      .tgaLiveFeedback.error{color:#fb7185}.tgaLiveFeedback.ok{color:#34d399}
      .tgaLivePrivacy{padding:9px 11px;border-left:3px solid #f5a623;background:#1c180e;color:#d6c18d;font-size:10px;line-height:1.4}
      .tgaLivePrint{padding:5px 8px;border:1px solid #42576c;border-radius:4px;background:#101b26;color:#dbe7f2;font:800 8px monospace}
      .tgaLiveMap .leaflet-container{background:#101820}
      .tgaLiveMap .leaflet-control-attribution{font-size:9px}
      @media(max-width:900px){.tgaLiveGrid{grid-template-columns:1fr}}
      @media(max-width:720px){.tgaLiveOperatorPanel{grid-column:1/-1}.tgaLivePanel{padding:12px;margin:10px 0}.tgaLiveHead{flex-direction:column}.tgaLiveHead h2{font-size:19px}.tgaLiveMap{height:340px;min-height:280px}.tgaLiveInline{grid-template-columns:1fr}.tgaLiveActions .tgaLiveBtn{flex:1}.tgaLiveObjective{grid-template-columns:1fr}.tgaLiveQr{justify-self:start}}
      @media print{body *{visibility:hidden!important}.tgaLiveQr,.tgaLiveQr *{visibility:visible!important}.tgaLiveQr{position:relative;break-inside:avoid}}
    `;document.head.appendChild(s);
  };
  css();

  let state=null,gameId='',operatorPanel=null,commanderPanel=null,map=null,mapLayer=null,mapElement=null,mapCenterSet=false;
  let watchId=null,sharing=false,lastPosition=null,lastSentAt=0,lastSentPosition=null,scanStream=null,scanFrame=0,scannerActive=false,scanCanvas=null,scanContext=null,scanLastAt=0,leafletPromise=null,qrPromise=null,jsQrPromise=null;
  let refreshTimer=null,selectedCommanderGame='';

  const apiPost=(action,data)=>call(action,data);
  function feedback(root,message,type=''){const el=root?.querySelector('.tgaLiveFeedback');if(!el)return;el.textContent=message||'';el.className='tgaLiveFeedback '+type}
  function teamName(code){return code==='A'?'ALPHA':code==='B'?'BRAVO':'TODOS'}
  function parseCoords(url){
    const s=String(url||'');
    let m=s.match(/@(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/);
    if(!m)m=s.match(/!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/);
    if(m&&Math.abs(Number(m[1]))<=90&&Math.abs(Number(m[2]))<=180)return [Number(m[1]),Number(m[2])];
    return null;
  }
  function loadLeaflet(){
    if(window.L)return Promise.resolve();
    if(leafletPromise)return leafletPromise;
    leafletPromise=new Promise((resolve,reject)=>{
      if(!document.querySelector('link[data-tga-leaflet]')){
        const l=document.createElement('link');l.rel='stylesheet';l.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';l.dataset.tgaLeaflet='1';document.head.appendChild(l);
      }
      const s=document.createElement('script');s.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';s.onload=resolve;s.onerror=()=>reject(new Error('Não foi possível carregar o mapa.'));document.head.appendChild(s);
    });
    return leafletPromise;
  }
  function loadQrLibrary(){
    if(window.QRCode)return Promise.resolve(true);
    if(qrPromise)return qrPromise;
    qrPromise=new Promise(resolve=>{
      const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';s.onload=()=>resolve(!!window.QRCode);s.onerror=()=>resolve(false);document.head.appendChild(s);
    });
    return qrPromise;
  }
  function loadJsQr(){
    if(window.jsQR)return Promise.resolve(true);
    if(jsQrPromise)return jsQrPromise;
    jsQrPromise=new Promise(resolve=>{
      const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jsqr/1.4.0/jsQR.min.js';s.onload=()=>resolve(!!window.jsQR);s.onerror=()=>resolve(false);document.head.appendChild(s);
    });
    return jsQrPromise;
  }
  function markerColor(team){return team==='A'?'#f5b82e':team==='B'?'#fb647e':'#38bdf8'}
  async function updateMap(root,data,commander=false){
    const el=root?.querySelector('.tgaLiveMap');if(!el)return;
    if(mapElement!==el){map=null;mapLayer=null;mapElement=el;mapCenterSet=false}
    try{
      await loadLeaflet();
      if(!map){
        map=L.map(el,{zoomControl:true,scrollWheelZoom:true});
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
        mapLayer=L.layerGroup().addTo(map);
        const center=parseCoords(data.game?.maps_url||data.game?.field_maps_url);
        if(center){map.setView(center,15);mapCenterSet=true}
        else{map.setView([0,0],2)}
        if(commander){
          map.on('click',e=>{
            const lat=root.querySelector('[name="latitude"]'),lng=root.querySelector('[name="longitude"]');
            if(lat&&lng){lat.value=e.latlng.lat.toFixed(6);lng.value=e.latlng.lng.toFixed(6);feedback(root,'Coordenadas do objetivo selecionadas no mapa.','ok')}
          });
        }
      }
      mapLayer.clearLayers();
      const locations=data.locations||[], objectives=(data.objectives||[]).filter(o=>commander||o.team_code==='BOTH'||o.team_code===data.team_code), sightings=data.sightings||[];
      const coords=[];
      locations.forEach(p=>{
        const c=markerColor(p.team_code);coords.push([Number(p.latitude),Number(p.longitude)]);
        L.circleMarker([p.latitude,p.longitude],{radius:9,color:'#081018',weight:2,fillColor:c,fillOpacity:.95})
          .bindTooltip('@'+(p.nickname||p.name||'Operador')+' · '+teamName(p.team_code),{permanent:false}).addTo(mapLayer);
      });
      objectives.forEach(o=>{
        if(o.latitude==null||o.longitude==null)return;
        coords.push([Number(o.latitude),Number(o.longitude)]);
        L.circleMarker([o.latitude,o.longitude],{radius:8,color:'#e0f2fe',weight:2,fillColor:'#38bdf8',fillOpacity:.95})
          .bindTooltip('OBJETIVO: '+o.title).addTo(mapLayer);
      });
      sightings.forEach(s=>{
        coords.push([Number(s.latitude),Number(s.longitude)]);
        L.circleMarker([s.latitude,s.longitude],{radius:11,color:'#fff',weight:2,fillColor:'#e11d48',fillOpacity:.95})
          .bindTooltip('AVISTAMENTO · '+s.enemy_count+' adversário(s)').addTo(mapLayer);
      });
      if(!mapCenterSet&&coords.length){map.fitBounds(L.latLngBounds(coords).pad(.22),{maxZoom:16});mapCenterSet=true}
      setTimeout(()=>map?.invalidateSize(),80);
    }catch(e){el.innerHTML='<div class="tgaLiveMapHint">'+esc(e.message)+'<br>Os dados de posição continuam disponíveis na lista abaixo.</div>'}
  }
  function objectiveCompletions(obj){
    const rows=Array.isArray(obj.completions)?obj.completions:[];
    return ['A','B'].map(t=>({team:t,done:rows.some(x=>x.team_code===t),by:rows.find(x=>x.team_code===t)?.completed_by||''}));
  }
  function renderObjectiveList(root,data,commander=false){
    const box=root.querySelector('.tgaLiveObjectives');if(!box)return;
    const items=(data.objectives||[]).filter(o=>commander||o.team_code==='BOTH'||o.team_code===data.team_code);
    const signature=JSON.stringify(items.map(o=>({id:o.id,completions:o.completions,active:o.active,points:o.points})));
    if(box.dataset.signature===signature)return;
    box.dataset.signature=signature;
    if(!items.length){box.innerHTML='<div class="tgaLiveEmpty">Nenhum objetivo QR cadastrado nesta missão.</div>';return}
    box.innerHTML=items.map(o=>{
      const c=objectiveCompletions(o),doneA=c.find(x=>x.team==='A')?.done,doneB=c.find(x=>x.team==='B')?.done;
      const assigned=teamName(o.team_code);
      const progress=o.team_code==='BOTH'?`A ${doneA?'✓':'○'} · B ${doneB?'✓':'○'}`:o.team_code==='A'?(doneA?'CONCLUÍDO':'PENDENTE'):(doneB?'CONCLUÍDO':'PENDENTE');
      const manager=commander?`<div class="tgaLiveQr"><div id="tgaQr-${esc(o.id)}"></div><small>${esc('TGA-MISSION:'+o.qr_token)}</small><button class="tgaLivePrint" type="button" data-print-qr="${esc(o.id)}">IMPRIMIR QR</button></div>`:'';
      const remove=commander?`<button class="tgaLiveBtn red" type="button" data-delete-objective="${esc(o.id)}">REMOVER</button>`:'';
      return `<article class="tgaLiveObjective"><div><h4>${esc(o.title)} <span class="tgaLiveTag">${esc(assigned)}</span></h4><p>${esc(o.description||'Objetivo tático da operação')} · ${Number(o.points)||0} pts</p><p>Progresso: <b>${esc(progress)}</b>${o.latitude!=null?` · Raio ${Number(o.radius_m)||40} m`:''}</p>${remove}</div>${manager}</article>`;
    }).join('');
    if(commander)renderQrs(items);
  }
  async function renderQrs(items){
    const ok=await loadQrLibrary();
    items.forEach(o=>{
      const el=document.getElementById('tgaQr-'+o.id);if(!el||el.dataset.ready==='1')return;
      el.dataset.ready='1';
      if(ok){new QRCode(el,{text:'TGA-MISSION:'+o.qr_token,width:108,height:108,correctLevel:QRCode.CorrectLevel.M})}
      else{el.textContent='QR indisponível. Use o código abaixo.';el.style.cssText='max-width:110px;font:700 9px monospace;color:#18202a;overflow-wrap:anywhere'}
    });
  }
  function rosterRows(data){
    const list=data.locations||[];
    if(!list.length)return '<div class="tgaLiveEmpty">Ninguém compartilhou a localização ainda. Cada operador ativa o próprio GPS no celular.</div>';
    return list.map(p=>`<div class="tgaLiveRow"><div><strong>@${esc(p.nickname||p.name||'Operador')}</strong><small>${esc(p.rank||'Operador')} · atualização ${fmtTime(p.updated_at)}</small></div><span class="tgaLiveTag ${p.team_code==='A'?'a':'b'}">TIME ${esc(p.team_code)}</span></div>`).join('');
  }
  function sightingRows(data){
    const list=data.sightings||[];
    if(!list.length)return '<div class="tgaLiveEmpty">Nenhum avistamento recente.</div>';
    return list.map(s=>`<div class="tgaLiveRow"><div><strong>${Number(s.enemy_count)||1} adversário(s) avistado(s)</strong><small>@${esc(s.reported_by)} · ${fmtTime(s.created_at)}${s.note?' · '+esc(s.note):''}</small></div><span class="tgaLiveTag ${s.team_code==='A'?'a':'b'}">${esc(s.team_code)}</span></div>`).join('');
  }

  function operatorMarkup(data){
    const g=data.game||{};
    return `<div class="tgaLiveHead"><div><div class="tgaLiveEyebrow">CENTRAL DE MISSÃO · TGA LIVE</div><h2>${esc(g.title||'Operação ao vivo')}</h2><p>${esc(g.field_name||g.location||'Campo não informado')} · ${esc(g.field_address||'')} · Seu time: <b>${esc(teamName(data.team_code))}</b></p></div><span class="tgaLiveStatus on">OPERAÇÃO ATIVA</span></div>
      <div class="tgaLivePrivacy">Ao ativar o GPS, sua posição será compartilhada em tempo real com todos os operadores escalados nos Times A e B desta partida. Você pode interromper quando quiser.</div>
      <div class="tgaLiveActions"><button class="tgaLiveBtn green" type="button" id="tgaLiveShare">ATIVAR MEU COMPARTILHAMENTO</button><button class="tgaLiveBtn red" type="button" id="tgaLiveStop" hidden>PARAR DE COMPARTILHAR</button><span class="tgaLiveStatus" id="tgaLiveShareStatus">GPS DESATIVADO</span></div>
      <div class="tgaLiveScores"><div class="tgaLiveScore a"><small>TIME ALPHA · PONTOS</small><b id="tgaLiveScoreA">${Number(data.score?.A)||0}</b></div><div class="tgaLiveScore b"><small>TIME BRAVO · PONTOS</small><b id="tgaLiveScoreB">${Number(data.score?.B)||0}</b></div></div>
      <div class="tgaLiveMap" aria-label="Mapa ao vivo da operação"></div><div class="tgaLiveLegend"><span><i class="tgaLiveDot"></i> Time A</span><span><i class="tgaLiveDot b"></i> Time B</span><span><i class="tgaLiveDot obj"></i> Objetivo QR</span><span><i class="tgaLiveDot sight"></i> Avistamento</span></div>
      <div class="tgaLiveGrid"><section class="tgaLiveSub"><h3>OBJETIVOS DA MISSÃO</h3><div class="tgaLiveList tgaLiveObjectives"></div>
        <div class="tgaLiveActions"><button class="tgaLiveBtn primary" type="button" id="tgaLiveScan">LER QR CODE</button></div>
        <div class="tgaLiveScanner" id="tgaLiveScanner" hidden><video id="tgaLiveVideo" playsinline muted></video><div class="tgaLiveMuted">Aponte a câmera para o QR Code da missão.</div><button class="tgaLiveBtn" type="button" id="tgaLiveCloseScanner">FECHAR CÂMERA</button></div>
        <div class="tgaLiveForm"><label>CÓDIGO MANUAL DO QR<input id="tgaLiveManualQr" autocomplete="off" placeholder="Cole o código caso a câmera não funcione"></label><button class="tgaLiveBtn" type="button" id="tgaLiveManualComplete">VALIDAR CÓDIGO</button></div>
      </section>
      <section class="tgaLiveSub"><h3>AVISTAMENTO DO TIME</h3><p class="tgaLiveMuted">O alerta fica visível para os integrantes do seu time e para o comandante por 5 minutos.</p>
        <div class="tgaLiveForm"><label>QUANTIDADE DE ADVERSÁRIOS<input id="tgaLiveEnemyCount" type="number" min="1" max="50" value="1"></label><label>OBSERVAÇÃO (OPCIONAL)<input id="tgaLiveEnemyNote" maxlength="200" placeholder="Ex.: próximo ao galpão"></label><button class="tgaLiveBtn red" type="button" id="tgaLiveSighting">⚑ REGISTRAR AVISTAMENTO</button></div>
        <div class="tgaLiveFeedback" aria-live="polite"></div><h3 style="margin-top:16px">OPERADORES NO MAPA</h3><div class="tgaLiveList tgaLiveRoster"></div><h3 style="margin-top:16px">ALERTAS RECENTES</h3><div class="tgaLiveList tgaLiveSightings"></div>
      </section></div>`;
  }
  function commanderMarkup(data){
    const g=data.game||{};
    return `<div class="tgaLiveHead"><div><div class="tgaLiveEyebrow">GESTÃO TÁTICA · TGA LIVE</div><h2>MAPA E MISSÕES INTERATIVAS</h2><p>${esc(g.title||'Operação selecionada')} · ${esc(g.field_name||g.location||'Campo não informado')}</p></div><span class="tgaLiveStatus ${data.active?'on':''}" id="tgaLiveCommandStatus">${esc(data.status||'PREPARAÇÃO')}</span></div>
      <div class="tgaLiveActions"><button class="tgaLiveBtn primary" type="button" id="tgaLiveControl">${data.active?'PAUSAR OPERAÇÃO':'INICIAR OPERAÇÃO'}</button><button class="tgaLiveBtn" type="button" id="tgaLiveScrollFinish">IR PARA ENCERRAMENTO</button></div>
      <div class="tgaLiveScores"><div class="tgaLiveScore a"><small>TIME ALPHA · PONTOS</small><b id="tgaLiveScoreA">${Number(data.score?.A)||0}</b></div><div class="tgaLiveScore b"><small>TIME BRAVO · PONTOS</small><b id="tgaLiveScoreB">${Number(data.score?.B)||0}</b></div></div>
      <div class="tgaLiveMap" aria-label="Mapa tático com localização dos operadores"></div><div class="tgaLiveLegend"><span><i class="tgaLiveDot"></i> Time A</span><span><i class="tgaLiveDot b"></i> Time B</span><span><i class="tgaLiveDot obj"></i> Objetivo QR</span><span><i class="tgaLiveDot sight"></i> Avistamento</span></div>
      <div class="tgaLiveGrid"><section class="tgaLiveSub"><h3>CADASTRAR OBJETIVO COM QR CODE</h3>
        <form class="tgaLiveForm" id="tgaLiveObjectiveForm"><label>NOME DO OBJETIVO<input name="title" required maxlength="100" placeholder="Ex.: Desativar terminal Alfa"></label>
        <label>DESCRIÇÃO<input name="description" maxlength="500" placeholder="Instrução para concluir o objetivo"></label>
        <div class="tgaLiveInline"><label>TIME RESPONSÁVEL<select name="team_code"><option value="BOTH">AMBOS</option><option value="A">TIME A</option><option value="B">TIME B</option></select></label><label>PONTOS<input name="points" type="number" min="0" max="1000" value="10"></label></div>
        <div class="tgaLiveInline"><label>LATITUDE (OPCIONAL)<input name="latitude" inputmode="decimal" placeholder="-19.000000"></label><label>LONGITUDE (OPCIONAL)<input name="longitude" inputmode="decimal" placeholder="-42.000000"></label></div>
        <div class="tgaLiveInline"><label>RAIO DE VALIDAÇÃO (M)<input name="radius_m" type="number" min="10" max="1000" value="40"></label><button class="tgaLiveBtn" type="button" id="tgaLiveUseGps">USAR MINHA LOCALIZAÇÃO</button></div>
        <p class="tgaLiveMuted">Clique no mapa para preencher as coordenadas. Com coordenadas cadastradas, o QR só pontua quando o operador estiver dentro do raio definido.</p>
        <button class="tgaLiveBtn primary" type="submit">GERAR OBJETIVO E QR CODE</button></form>
        <div class="tgaLiveFeedback" aria-live="polite"></div><h3 style="margin-top:16px">OBJETIVOS CADASTRADOS</h3><div class="tgaLiveList tgaLiveObjectives"></div>
      </section><section class="tgaLiveSub"><h3>EFETIVO E POSIÇÕES COMPARTILHADAS</h3><p class="tgaLiveMuted">Todos os operadores da escala A/B podem ver a localização de todos. O marcador só aparece enquanto o próprio operador mantiver o GPS ativado.</p><div class="tgaLiveList tgaLiveRoster"></div><h3 style="margin-top:16px">AVISTAMENTOS RECENTES</h3><div class="tgaLiveList tgaLiveSightings"></div></section></div>`;
  }

  function updateShared(root,data,commander){
    const a=root.querySelector('#tgaLiveScoreA'),b=root.querySelector('#tgaLiveScoreB');
    if(a)a.textContent=Number(data.score?.A)||0;if(b)b.textContent=Number(data.score?.B)||0;
    const roster=root.querySelector('.tgaLiveRoster');if(roster)roster.innerHTML=rosterRows(data);
    const sightings=root.querySelector('.tgaLiveSightings');if(sightings)sightings.innerHTML=sightingRows(data);
    renderObjectiveList(root,data,commander);
    const status=root.querySelector('#tgaLiveCommandStatus');
    if(status){status.textContent=String(data.status||'PREPARAÇÃO').replace('_',' ').toUpperCase();status.classList.toggle('on',!!data.active)}
    const control=root.querySelector('#tgaLiveControl');
    if(control){control.textContent=data.active?'PAUSAR OPERAÇÃO':'INICIAR OPERAÇÃO';control.dataset.command=data.active?'pause':'start';control.disabled=['finalizado','cancelado'].includes(data.status)}
    updateMap(root,data,commander);
  }

  function parseQr(raw){
    const value=String(raw||'').trim();
    const match=value.match(/TGA-MISSION:([A-Za-z0-9_-]+)/i);
    if(match)return match[1];
    try{const u=new URL(value);const q=u.searchParams.get('tga_qr')||u.searchParams.get('qr');if(q)return q}catch{}
    return value.replace(/^TGA-MISSION:/i,'').trim();
  }
  function getPosition(){
    return new Promise((resolve,reject)=>{
      if(!navigator.geolocation)return reject(new Error('Este aparelho não oferece GPS pelo navegador.'));
      navigator.geolocation.getCurrentPosition(p=>resolve(p.coords),e=>reject(new Error(e.message||'Não foi possível obter o GPS.')),{enableHighAccuracy:true,maximumAge:3000,timeout:15000});
    });
  }
  function metersBetween(a,b){
    const rad=n=>n*Math.PI/180, dLat=rad(b.latitude-a.latitude),dLng=rad(b.longitude-a.longitude);
    const x=Math.sin(dLat/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(dLng/2)**2;
    return 6371000*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));
  }
  async function completeQr(raw){
    const token=parseQr(raw);if(!token){toast('Informe um código QR válido.');return}
    try{
      const pos=await getPosition().catch(()=>null);
      const result=await apiPost('complete-objective',{game_id:state.game.id,qr_token:token,latitude:pos?.latitude,longitude:pos?.longitude,accuracy:pos?.accuracy});
      feedback(operatorPanel,result.message||'Objetivo validado.',result.already?'':'ok');toast(result.message||'Objetivo validado.');await refreshOperator();
    }catch(e){feedback(operatorPanel,e.message,'error');toast(e.message)}
  }
  async function stopScanner(){
    scannerActive=false;if(scanFrame)cancelAnimationFrame(scanFrame);scanFrame=0;
    if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null}
    const video=operatorPanel?.querySelector('#tgaLiveVideo');if(video)video.srcObject=null;
    const box=operatorPanel?.querySelector('#tgaLiveScanner');if(box)box.hidden=true;
  }
  async function startScanner(){
    const box=operatorPanel?.querySelector('#tgaLiveScanner');const video=operatorPanel?.querySelector('#tgaLiveVideo');
    if(!box||!video)return;
    if(!navigator.mediaDevices?.getUserMedia){feedback(operatorPanel,'A câmera não está disponível neste navegador. Use o código manual.','error');return}
    const native='BarcodeDetector' in window;
    if(!native&&!await loadJsQr()){feedback(operatorPanel,'Não foi possível carregar o leitor QR. Use o código manual abaixo.','error');return}
    try{
      const detector=native?new BarcodeDetector({formats:['qr_code']}):null;
      scanCanvas=scanCanvas||document.createElement('canvas');
      scanContext=scanCanvas.getContext('2d',{willReadFrequently:true});
      scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      video.srcObject=scanStream;box.hidden=false;await video.play();scannerActive=true;scanLastAt=0;
      const scan=async(timestamp)=>{
        if(!scannerActive)return;
        try{
          let raw='';
          if(detector){
            const codes=await detector.detect(video);if(codes?.length)raw=codes[0].rawValue||'';
          }else if(video.readyState>=2&&timestamp-scanLastAt>140){
            scanLastAt=timestamp;
            const scale=Math.min(1,640/video.videoWidth),w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale));
            scanCanvas.width=w;scanCanvas.height=h;scanContext.drawImage(video,0,0,w,h);
            const frame=scanContext.getImageData(0,0,w,h),result=window.jsQR(frame.data,w,h,{inversionAttempts:'dontInvert'});
            if(result?.data)raw=result.data;
          }
          if(raw){scannerActive=false;await stopScanner();await completeQr(raw);return}
        }catch{}
        scanFrame=requestAnimationFrame(scan);
      };scanFrame=requestAnimationFrame(scan);
    }catch(e){await stopScanner();feedback(operatorPanel,'Não foi possível abrir a câmera. Verifique a permissão ou digite o código manualmente.','error')}
  }
  async function sendPosition(pos,force=false){
    if(!state?.game?.id||!pos)return;
    const coords=pos.coords||pos, now=Date.now();
    const point={latitude:coords.latitude,longitude:coords.longitude};
    if(!force&&lastSentPosition&&now-lastSentAt<9000&&metersBetween(lastSentPosition,point)<8)return;
    if(window.__tgaLivePositionSending)return;window.__tgaLivePositionSending=true;
    try{
      await apiPost('location',{game_id:state.game.id,latitude:coords.latitude,longitude:coords.longitude,accuracy:coords.accuracy,heading:coords.heading,speed:coords.speed});
      lastSentAt=now;lastSentPosition=point;
      const lab=operatorPanel?.querySelector('#tgaLiveShareStatus');if(lab){lab.textContent='GPS COMPARTILHADO';lab.classList.add('on')}
    }catch(e){feedback(operatorPanel,e.message,'error')}
    finally{window.__tgaLivePositionSending=false}
  }
  async function startSharing(){
    if(!navigator.geolocation){feedback(operatorPanel,'GPS não disponível neste navegador.','error');return}
    if(watchId!==null)return;
    sharing=true;
    const start=operatorPanel?.querySelector('#tgaLiveShare'),stop=operatorPanel?.querySelector('#tgaLiveStop'),lab=operatorPanel?.querySelector('#tgaLiveShareStatus');
    if(start)start.hidden=true;if(stop)stop.hidden=false;if(lab){lab.textContent='AGUARDANDO GPS...';lab.classList.add('on')}
    watchId=navigator.geolocation.watchPosition(pos=>{
      lastPosition=pos;sendPosition(pos);
    },err=>{
      feedback(operatorPanel,'GPS: '+(err.message||'não foi possível obter a posição.'),'error');
      if(err.code===1)stopSharing();
    },{enableHighAccuracy:true,maximumAge:3000,timeout:20000});
  }
  async function stopSharing(){
    sharing=false;if(watchId!==null&&navigator.geolocation){navigator.geolocation.clearWatch(watchId);watchId=null}
    const start=operatorPanel?.querySelector('#tgaLiveShare'),stop=operatorPanel?.querySelector('#tgaLiveStop'),lab=operatorPanel?.querySelector('#tgaLiveShareStatus');
    if(start)start.hidden=false;if(stop)stop.hidden=true;if(lab){lab.textContent='GPS DESATIVADO';lab.classList.remove('on')}
    if(state?.game?.id)try{await apiPost('location',{game_id:state.game.id,enabled:false})}catch{}
  }
  async function reportSighting(){
    const btn=operatorPanel?.querySelector('#tgaLiveSighting');if(btn)btn.disabled=true;
    try{
      const pos=lastPosition?.coords||await getPosition();
      const count=Number(operatorPanel.querySelector('#tgaLiveEnemyCount')?.value||1);
      const note=operatorPanel.querySelector('#tgaLiveEnemyNote')?.value||'';
      await apiPost('sighting',{game_id:state.game.id,latitude:pos.latitude,longitude:pos.longitude,enemy_count:count,note});
      feedback(operatorPanel,'Avistamento enviado aos integrantes do seu time.','ok');await refreshOperator();
    }catch(e){feedback(operatorPanel,e.message,'error')}
    finally{if(btn)btn.disabled=false}
  }
  function bindOperator(){
    operatorPanel.querySelector('#tgaLiveShare')?.addEventListener('click',startSharing);
    operatorPanel.querySelector('#tgaLiveStop')?.addEventListener('click',stopSharing);
    operatorPanel.querySelector('#tgaLiveScan')?.addEventListener('click',startScanner);
    operatorPanel.querySelector('#tgaLiveCloseScanner')?.addEventListener('click',stopScanner);
    operatorPanel.querySelector('#tgaLiveManualComplete')?.addEventListener('click',()=>completeQr(operatorPanel.querySelector('#tgaLiveManualQr')?.value));
    operatorPanel.querySelector('#tgaLiveSighting')?.addEventListener('click',reportSighting);
  }
  async function mountOperator(){
    const app=document.getElementById('app');if(!app)return false;
    const page=app.querySelector('.ofdPage');if(!page)return false;
    if(!operatorPanel){
      operatorPanel=document.createElement('section');operatorPanel.id='tgaLiveOperatorPanel';operatorPanel.className='tgaLivePanel tgaLiveOperatorPanel';
      const nav=page.querySelector('.ofdNavWrap');
      if(nav)nav.insertAdjacentElement('afterend',operatorPanel);else page.prepend(operatorPanel);
    }else if(!document.documentElement.contains(operatorPanel)){
      operatorPanel=null;return mountOperator();
    }
    if(!operatorPanel.dataset.ready){
      operatorPanel.dataset.ready='1';operatorPanel.innerHTML='<div class="tgaLiveEmpty">Conectando à operação...</div>';
    }
    return true;
  }
  async function refreshOperator(){
    if(!operatorPanel)return;
    try{
      const data=await call('active');
      if(!data.active){
        if(watchId!==null)await stopSharing();
        state=null;map=null;mapLayer=null;mapElement=null;
        operatorPanel.innerHTML='<div class="tgaLiveHead"><div><div class="tgaLiveEyebrow">TGA LIVE</div><h2>MISSÃO INTERATIVA</h2><p>Aguardando o comandante iniciar uma operação com os Times A e B definidos.</p></div><span class="tgaLiveStatus">SEM OPERAÇÃO ATIVA</span></div><div class="tgaLiveEmpty">Quando a missão começar, o mapa, os QR Codes, os objetivos e os alertas aparecerão aqui.</div>';
        return;
      }
      const changed=!state||String(state.game?.id)!==String(data.game?.id);
      state=data;
      if(changed){if(watchId!==null)await stopSharing();operatorPanel.innerHTML=operatorMarkup(data);bindOperator();map=null;mapLayer=null;mapElement=null}
      updateShared(operatorPanel,data,false);
      if(sharing){const me=(data.locations||[]).find(p=>String(p.operator_id)===String(data.current_operator_id));if(!me){} }
    }catch(e){if(!state)operatorPanel.innerHTML='<div class="tgaLiveEmpty">Não foi possível carregar a missão ao vivo: '+esc(e.message)+'</div>';else feedback(operatorPanel,e.message,'error')}
  }

  async function useCommanderGps(){
    try{
      const c=await getPosition(),lat=commanderPanel.querySelector('[name="latitude"]'),lng=commanderPanel.querySelector('[name="longitude"]');
      if(lat&&lng){lat.value=c.latitude.toFixed(6);lng.value=c.longitude.toFixed(6)}
      if(map){map.setView([c.latitude,c.longitude],17);mapCenterSet=true}
      feedback(commanderPanel,'Coordenadas atuais preenchidas.','ok');
    }catch(e){feedback(commanderPanel,e.message,'error')}
  }
  async function createObjective(e){
    e.preventDefault();const form=commanderPanel.querySelector('#tgaLiveObjectiveForm');
    const submit=form.querySelector('button[type="submit"]');if(submit)submit.disabled=true;
    try{
      const d=Object.fromEntries(new FormData(form));d.game_id=gameId;
      await apiPost('create-objective',d);form.reset();form.querySelector('[name="points"]').value=10;form.querySelector('[name="radius_m"]').value=40;
      feedback(commanderPanel,'Objetivo criado. QR Code disponível para impressão.','ok');await refreshCommander(true);
    }catch(err){feedback(commanderPanel,err.message,'error')}
    finally{if(submit)submit.disabled=false}
  }
  async function deleteObjective(id){
    if(!confirm('Remover este objetivo QR da operação?'))return;
    try{await apiPost('delete-objective',{game_id:gameId,objective_id:id});await refreshCommander(true)}
    catch(e){feedback(commanderPanel,e.message,'error')}
  }
  async function controlOperation(){
    const btn=commanderPanel.querySelector('#tgaLiveControl');if(!btn)return;
    btn.disabled=true;
    try{await apiPost('control',{game_id:gameId,command:btn.dataset.command||'start'});toast('Estado da operação atualizado.');await refreshCommander(true)}
    catch(e){feedback(commanderPanel,e.message,'error')}
    finally{btn.disabled=false}
  }
  function bindCommander(){
    commanderPanel.querySelector('#tgaLiveObjectiveForm')?.addEventListener('submit',createObjective);
    commanderPanel.querySelector('#tgaLiveUseGps')?.addEventListener('click',useCommanderGps);
    commanderPanel.querySelector('#tgaLiveControl')?.addEventListener('click',controlOperation);
    commanderPanel.querySelector('#tgaLiveScrollFinish')?.addEventListener('click',()=>document.querySelector('.cmdGamesV6Finalize')?.scrollIntoView({behavior:'smooth',block:'center'}));
    commanderPanel.addEventListener('click',e=>{
      const del=e.target.closest('[data-delete-objective]');
      if(del){deleteObjective(del.dataset.deleteObjective);return}
      const print=e.target.closest('[data-print-qr]');
      if(print)window.print();
    });
  }
  async function refreshCommander(forceBuild=false){
    const select=document.getElementById('cmdGamesV6GameSelect');const id=select?.value||new URLSearchParams(location.search).get('game')||'';
    if(!id){if(commanderPanel){commanderPanel.remove();commanderPanel=null}return}
    gameId=id;
    try{
      const data=await call('state',undefined,'&game_id='+encodeURIComponent(id));
      if(!data.game)return;
      if(!commanderPanel||forceBuild||selectedCommanderGame!==id||!document.documentElement.contains(commanderPanel)){
        selectedCommanderGame=id;
        const host=document.getElementById('commanderGamesV6Host'),balancer=host?.querySelector('.cmdGamesV6Balancer');
        if(!host||!balancer)return;
        commanderPanel=document.createElement('section');commanderPanel.id='tgaLiveCommanderPanel';commanderPanel.className='tgaLivePanel tgaLiveCommanderPanel';
        balancer.insertAdjacentElement('afterend',commanderPanel);
        commanderPanel.innerHTML=commanderMarkup(data);bindCommander();map=null;mapLayer=null;mapElement=null;
      }
      state=data;updateShared(commanderPanel,data,true);
    }catch(e){if(commanderPanel)feedback(commanderPanel,e.message,'error');else toast(e.message)}
  }

  function commanderObserver(){
    const root=document.getElementById('app')||document.body;
    let timer=null;
    const schedule=()=>{clearTimeout(timer);timer=setTimeout(()=>refreshCommander(false),100)};
    new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
    document.addEventListener('change',e=>{if(e.target?.id==='cmdGamesV6GameSelect'){commanderPanel?.remove();commanderPanel=null;selectedCommanderGame='';refreshCommander(true)}});
    setInterval(()=>{if(document.visibilityState==='visible')refreshCommander(false)},6000);
    setTimeout(()=>refreshCommander(true),500);
  }
  function operatorObserver(){
    const root=document.getElementById('app')||document.body;
    let timer=null;
    const schedule=()=>{clearTimeout(timer);timer=setTimeout(()=>{mountOperator().then(refreshOperator)},100)};
    new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
    setInterval(()=>{if(document.visibilityState==='visible'){mountOperator().then(refreshOperator)}},6500);
    mountOperator().then(refreshOperator);
  }

  window.addEventListener('pagehide',()=>{
    if(watchId!==null&&state?.game?.id){
      navigator.geolocation?.clearWatch(watchId);watchId=null;sharing=false;
      fetch(API+'?action=location',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({game_id:state.game.id,enabled:false})}).catch(()=>{});
    }
    if(scannerActive)stopScanner();
  });
  if(isOperator)operatorObserver();
  if(isCommander)commanderObserver();
})();
