"use strict";
// Dùng chung một sổ qua Google Apps Script. Địa chỉ kết nối và PIN chỉ lưu trong máy, không nằm trong mã.
(function(){
const MK="ngochair_sync_v1";
const KINDS={s:"services",t:"staff",i:"invoices",e:"expenses",k:"customers"};
let m;
try{m=JSON.parse(localStorage.getItem(MK))}catch(e){}
m=Object.assign({id:"",pin:"",since:0,sh:{},u:{},dirty:{},del:{},bad:"",last:0},m||{});
// link kết nối của tiệm gắn sẵn: máy mới chỉ cần gõ PIN
const MACDINH="AKfycbzit430sPcHsNKH62MqyMXHccXnUHIAt4e2RJz94OH7vn7yV6eqkhskI0ZOmkKE9lDtQg";
if(!m.id)m.id=MACDINH;
const persist=()=>localStorage.setItem(MK,JSON.stringify(m));
const bare=r=>{const c=Object.assign({},r);delete c.u;return JSON.stringify(c)};
const SEED={};const s0=seed();for(const k of["s","t"])for(const r of s0[KINDS[k]])SEED[k+":"+r.id]=bare(r);

// tìm bản ghi mới / sửa / xóa so với lần trước
function scan(){db.customers=db.customers||[];
  const seen={};
  for(const k in KINDS)for(const r of db[KINDS[k]]){
    const key=k+":"+r.id,j=bare(r);seen[key]=1;
    if(m.sh[key]===undefined){if(r.u==null)r.u=SEED[key]===j?0:Date.now();if(r.u>0)m.dirty[key]=1;delete m.del[key]}
    else if(m.sh[key]!==j){r.u=Math.max(Date.now(),(m.u[key]||0)+1);m.dirty[key]=1}
    else r.u=m.u[key];
    m.sh[key]=j;m.u[key]=r.u;
  }
  for(const key in m.sh)if(!seen[key]){m.del[key]=Math.max(Date.now(),(m.u[key]||0)+1);m.dirty[key]=1;delete m.sh[key]}
}

const gocSave=save;
save=function(){scan();gocSave();persist();hen()};

function apply(c){
  const k=c.key[0],id=c.key.slice(2),list=db[KINDS[k]];if(!list)return false;
  const i=list.findIndex(r=>r.id===id),mine=m.del[c.key]||(i>=0?list[i].u:0);
  if(m.dirty[c.key]&&mine>c.u)return false;
  const o=JSON.parse(c.json);delete m.dirty[c.key];m.u[c.key]=c.u;
  if(o.del){delete m.sh[c.key];m.del[c.key]=c.u;if(i<0)return false;list.splice(i,1);return true}
  delete m.del[c.key];o.u=c.u;const j=bare(o),same=i>=0&&bare(list[i])===j;m.sh[c.key]=j;
  if(i<0)list.push(o);else{for(const p in list[i])delete list[i][p];Object.assign(list[i],o)}
  return !same;
}

let busy=false,timer=0;
function hen(){if(!m.id)return;clearTimeout(timer);timer=setTimeout(sync,1500)}
const LOI={pin:"Sai mã PIN",khoa:"Nhập sai nhiều lần, chờ 15 phút","chua-pin":"Chưa đặt PIN trên Google (ít nhất 6 số)",mang:"Chưa có mạng"};

async function sync(){
  if(busy||!m.id||!m.pin||m.bad)return;busy=true;
  try{
    scan();
    const sent={};
    const changes=Object.keys(m.dirty).map(key=>{
      if(m.del[key]){sent[key]=m.del[key];return{key,u:m.del[key],json:'{"del":true}'}}
      const r=db[KINDS[key[0]]].find(x=>x.id===key.slice(2));sent[key]=r.u;return{key,u:r.u,json:JSON.stringify(r)}});
    const id=m.id;
    const res=await fetch("https://script.google.com/macros/s/"+id+"/exec",{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({pin:m.pin,since:m.since,changes})});
    const d=await res.json();
    if(id!==m.id)return;
    if(d.ok&&d.role==="tho"){m.role="tho";m.tho={ten:d.ten,rate:d.rate,cc:d.cc||{},hd:d.hd};m.last=Date.now();persist();status();if(document.activeElement?.id!=="tn")render();return}
    if(d.ok&&m.role){m.role="";m.tho=null;persist();render()}
    if(!d.ok){if(d.err==="pin"||d.err==="chua-pin")m.bad=d.err;status(LOI[d.err]||"Lỗi đồng bộ");persist();return}
    scan();
    for(const key in sent){const now=m.del[key]||m.u[key];if(now===sent[key])delete m.dirty[key]}
    let doi=false;for(const c of d.changes)if(apply(c))doi=true;
    db.invoices.sort((a,b)=>a.ts-b.ts);
    m.since=d.rev;m.last=Date.now();gocSave();persist();status();
    const a=document.activeElement;
    if(doi&&!document.querySelector("dialog")&&!(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)))render();
  }catch(e){status(LOI.mang)}
  finally{busy=false}
}

function status(loi){
  const h=$("#hd");let s=$("small",h);
  if(!s){s=document.createElement("small");s.style.cssText="float:right;font-weight:400;font-size:13px";h.appendChild(s)}
  s.textContent=!m.id?"":loi?"⚠ "+loi:m.bad?"⚠ "+LOI[m.bad]:m.last?"Đã đồng bộ "+hm(m.last):"Đang nối...";
  const c=$("#syncst");if(c)c.textContent=s.textContent;
}

function parseId(v){const x=String(v).trim().match(/(?:#sync=|\/macros\/s\/)([\w-]{20,})/);return x?x[1]:/^[\w-]{20,}$/.test(v.trim())?v.trim():""}
function connect(id,pin){m.role="";m.tho=null;m.id=id;m.pin=pin;m.since=0;m.bad="";m.last=0;persist();status();sync()}

const gocLuu=vLuu;
vLuu=function(){
  gocLuu();
  const d=document.createElement("div");d.className="card";
  d.innerHTML=`<h2>Dùng chung sổ giữa các máy</h2><p id="syncst" style="font-weight:700"></p>
  <label>Link kết nối</label><input id="yl" value="${esc(m.id?location.origin+"/#sync="+m.id:"")}" placeholder="Dán link kết nối vào đây">
  <label>Mã PIN</label><input id="yp" type="password" inputmode="numeric" autocomplete="off">
  <button class="b big" id="yc" style="margin-top:10px">Kết nối</button>
  ${m.id?`<button class="b big g" id="ys" style="margin-top:8px">Đồng bộ ngay</button><button class="b big g" id="yo" style="margin-top:8px">Ngắt kết nối máy này</button>`:""}`;
  $("#app").prepend(d);status();
  $("#yc").onclick=()=>{const id=parseId($("#yl").value),pin=$("#yp").value.trim();if(!id||pin.length<6){toast("Cần link kết nối và PIN từ 6 số");return}connect(id,pin);toast("Đang kết nối...");};
  const ys=$("#ys");if(ys)ys.onclick=()=>{m.bad="";sync()};
  const yo=$("#yo");if(yo)yo.onclick=()=>{m.id=MACDINH;m.pin="";m.since=0;m.bad="";persist();status();khoa()};
  // khôi phục file cũ không được xóa dữ liệu của máy khác
  $("#rs").addEventListener("change",()=>{m.sh={};m.since=0;persist()},true);
};

// số hóa đơn nối tiếp số lớn nhất của mọi máy
const gocCheckout=checkout;
checkout=function(){db.seq=Math.max(db.seq,...db.invoices.map(i=>i.no));gocCheckout()};

// ----- mã xem riêng cho thợ -----
const goi=body=>fetch("https://script.google.com/macros/s/"+m.id+"/exec",{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body)}).then(r=>r.json());
let thoNgay=dkey(Date.now());
function vManTho(){
 const t=m.tho||{ten:"",rate:0,hd:[]},ng=t.hd.filter(h=>dkey(h.ts)===thoNgay),th=t.hd.filter(h=>mkey(h.ts)===thoNgay.slice(0,7));
 const c=(l,f)=>vnd(l.reduce((a,h)=>a+(h[f]||0),0));
 $("#nav").style.display="none";
 $("#app").onclick=null;$("#app").oninput=null;
 $("#app").innerHTML=`<div class="card"><h2>${esc(t.ten)}</h2><input type="date" id="tn" value="${thoNgay}">
 <div class="kpi" style="margin-top:10px"><div><span>Doanh thu trong ngày</span><b>${c(ng,"dt")}</b></div><div><span>Tiền % trong ngày</span><b class="big-n" style="font-size:22px">${c(ng,"hh")}</b></div>
 <div><span>Doanh thu cả tháng</span><b>${c(th,"dt")}</b></div><div><span>Tiền % cả tháng</span><b>${c(th,"hh")}</b></div>
 <div><span>Tip trong ngày</span><b>${c(ng,"tip")}</b></div><div><span>Tip cả tháng</span><b>${c(th,"tip")}</b></div>
 <div><span>Chuyên cần tháng</span><b>${vnd(t.cc?.[thoNgay.slice(0,7)]||0)}</b></div></div></div>
 <div class="card"><h2>Việc đã làm</h2>${ng.map(h=>`<div class="line"><div class="n">${hm(h.ts)}<small>${esc(h.mon)}</small></div><div class="num">${vnd(h.hh)}</div></div>`).join("")||"<p style='color:#888'>Chưa có</p>"}</div>
 <button class="b big g" id="tl">Cập nhật</button><button class="b big g" id="tx" style="margin-top:8px">Thoát</button>`;
 $("#tn").onchange=e=>{thoNgay=e.target.value||thoNgay;vManTho()};
 $("#tl").onclick=sync;
 $("#tx").onclick=()=>{m.role="";m.pin="";m.tho=null;m.bad="";persist();$("#nav").style.display="";tab="ban";render();status();khoa()};
}
const gocRender=render;
render=function(){if(m.role==="tho"){vManTho();return}$("#nav").style.display="";gocRender()};

const gocThoTab=vTho;
vTho=function(){
 gocThoTab();
 const d=document.createElement("div");d.className="card";
 d.innerHTML=`<h2>Mã xem riêng cho thợ</h2><p style="color:#666;margin:0 0 8px">Thợ nhập mã này chỉ thấy doanh thu và tiền % của mình.</p>`+
 (m.id&&m.pin?db.staff.map(t=>`<div class="line"><div class="n">${esc(t.name)}</div><button class="b g" data-ma="${t.id}">Đặt mã</button></div>`).join(""):"<p>Kết nối sổ chung trước (mục Sao lưu).</p>");
 $("#app").append(d);
 d.onclick=e=>{const b=e.target.closest("[data-ma]");if(!b)return;e.stopPropagation();datMa(b.dataset.ma)};
};
function datMa(id){
 const t=db.staff.find(x=>x.id===id),d=document.createElement("dialog");
 d.innerHTML=`<h2>Mã của ${esc(t.name)}</h2><label>Mã mới (từ 6 số, để trống là hủy mã)</label><input id="mm" type="password" inputmode="numeric" autocomplete="off">
 <div class="row" style="margin-top:10px"><button class="b" id="ok">Lưu</button><button class="b g" id="no">Đóng</button></div>`;
 document.body.appendChild(d);d.showModal();
 const close=()=>{d.close();d.remove()};$("#no",d).onclick=close;
 $("#ok",d).onclick=async()=>{const v=$("#mm",d).value.trim();
  if(v&&v.length<6){toast("Mã từ 6 số");return}
  // gửi tên và % của thợ này lên sổ chung, kể cả khi còn là số mẫu
  scan();if(!t.u){t.u=m.u["t:"+id]=Date.now()}m.dirty["t:"+id]=1;persist();
  try{await sync();const r=await goi({pin:m.pin,act:"pintho",staff:id,newpin:v});
   if(!r.ok){toast(r.err==="pin-tho"?"Mã này trùng mã khác, chọn mã khác":"Chưa lưu được mã");return}
   close();toast(v?"Đã đặt mã cho "+t.name:"Đã hủy mã")}catch(e){toast("Chưa có mạng")}};
}

// ----- khóa app: mở lên phải gõ PIN (chỉ máy đã kết nối) -----
let sai=0,anLuc=0;
function khoa(){
 if($("#khoa"))return;
 document.querySelectorAll("dialog").forEach(d=>d.remove());
 const moi=!m.pin||m.bad==="pin";
 const d=document.createElement("div");d.id="khoa";
 d.style.cssText="position:fixed;inset:0;background:#f6f1f3;z-index:99;display:flex;align-items:center;justify-content:center;padding:20px";
 d.innerHTML=`<form class="card" style="width:100%;max-width:340px;text-align:center"><h2>🔒 Ngọc Hair Studio</h2><input id="kp0" type="password" inputmode="numeric" autocomplete="off" placeholder="Nhập mã PIN" style="text-align:center;font-size:24px"><button class="b big" style="margin-top:10px">Mở</button><p id="kl" class="warn" style="margin:8px 0 0"></p></form>`;
 document.body.appendChild(d);$("#kp0").focus();
 const bao=t=>$("#kl",d).textContent=t;
 $("form",d).onsubmit=async e=>{e.preventDefault();const o=$("#kp0",d),v=o.value.trim();if(o.disabled||!v)return;
  let dung;
  if(!moi)dung=v===m.pin;
  else{ // máy mới: hỏi Google xem mã đúng không
   o.disabled=true;bao("Đang kiểm tra...");const truoc=m.last;
   m.pin=v;m.bad="";m.since=0;m.last=0;persist();await sync();
   o.disabled=false;dung=!!m.last;
   if(!dung){const loi=m.bad;m.pin="";m.bad="";m.last=truoc;persist();if(loi!=="pin"){bao($("#hd small")?.textContent||"Chưa kết nối được");return}}
  }
  if(dung){sai=0;d.remove();render();return}
  o.value="";bao("Sai mã PIN");
  if(++sai>=5){o.disabled=true;bao("Sai nhiều lần, chờ 30 giây");setTimeout(()=>{sai=0;o.disabled=false;bao("")},30000)}};
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)anLuc=Date.now();else if(anLuc&&Date.now()-anLuc>60000)khoa()});
khoa();

const hid=parseId(location.hash.startsWith("#sync=")?location.hash:"");
if(hid){history.replaceState(null,"",location.pathname);if(hid!==m.id){m.id=hid;m.pin="";m.since=0;m.bad="chua-nhap";tab="luu"}}
LOI["chua-nhap"]="Nhập mã PIN rồi bấm Kết nối";
save();render();status();sync();
setInterval(sync,60000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync()});
window.addEventListener("online",sync);
})();
