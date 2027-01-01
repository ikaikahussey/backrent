import { useState, useEffect, useRef, useCallback } from "react";
import { PARCELS, BENCHMARKS, CPI, PRIMARY_SOURCES, CATEGORIES, CATEGORY_COLORS, CATEGORY_LABELS, ALL_PARCEL_IDS, DEFAULT_PARCEL_IDS, LRB } from "./parcels.js";

var storage = {
  get: function(key) { try { var v = localStorage.getItem(key); return v ? { value: v } : null; } catch(e) { return null; } },
  set: function(key, value) { try { localStorage.setItem(key, value); } catch(e) {} },
};

function getCPI(y){if(CPI[y])return CPI[y];var ks=Object.keys(CPI).map(Number).sort(function(a,b){return a-b});for(var i=0;i<ks.length-1;i++){if(y>ks[i]&&y<ks[i+1]){var t=(y-ks[i])/(ks[i+1]-ks[i]);return CPI[ks[i]]+t*(CPI[ks[i+1]]-CPI[ks[i]])}}return CPI[ks[ks.length-1]]}
function fmt(n){if(n>=1e12)return "$"+(n/1e12).toFixed(2)+"T";if(n>=1e9)return "$"+(n/1e9).toFixed(2)+"B";if(n>=1e6)return "$"+(n/1e6).toFixed(2)+"M";if(n>=1e3)return "$"+(n/1e3).toFixed(1)+"K";return "$"+n.toFixed(2)}
function fmtFull(n){return "$"+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}
var BASE_YEAR=2025;
// Rates are stated in current (2025) dollars.
//   simple   = constant 2025 dollars: the same real rent every year (the True Cost report's method)
//   cpi      = historic dollars: each year's rent deflated by CPI-U to that year, no interest
//   compound = historic dollars, each year's unpaid rent carried forward at compound interest
function compute(p,rate,method,interest,sO,eO){var s=sO||p.startYear,e=eO||p.endOverride||2026,yrs=e-s;if(yrs<=0)return{total:0,breakdown:[],years:0,annualBase:0,startYear:s,endYear:e};var ab=p.acres*rate,bd=[],tot=0;for(var y=s;y<e;y++){var r;if(method==="simple")r=ab;else{var hist=ab*(getCPI(y)/getCPI(BASE_YEAR));r=method==="compound"?hist*Math.pow(1+interest/100,(e-1)-y):hist}bd.push({year:y,rent:r});tot+=r}return{total:tot,breakdown:bd,years:yrs,annualBase:ab,startYear:s,endYear:e}}

var CATS = CATEGORIES.map(function(c){return {k:c.key,h:c.heading,c:c.color}});

var COLOR_THEMES={
  dark:{
    bg:"#0d0d0d",bgAlt:"#0f0f0f",bgCard:"#111",bgInput:"#111",bgExpand:"#080808",
    bgParcelOn:"#12110e",bgParcelOff:"#0a0a0a",bgCustomForm:"#141410",bgOverlay:"#1a1a1a",
    text:"#e0d5c1",textMuted:"#888",textFaint:"#666",textFaintest:"#555",textFooter:"#444",
    accent:"#c8a96e",accentText:"#000",
    border:"#1a1a1a",borderLight:"#2a2a2a",borderInput:"#333",borderFaint:"#151515",borderDark:"#111",
    navBg:"#0d0d0dee",headerGrad:"linear-gradient(180deg,#111 0%,#0d0d0d 100%)",
    link:"#7a8a6e",savedBg:"#1a1a1a",savedBorder:"#2a2a2a",shareBg:"#0a0a0a",
    barBg:"#c8a96e22",methodBg:"#999",checkBorder:"#444",
  },
  light:{
    bg:"#ffffff",bgAlt:"#f2f4f7",bgCard:"#fff",bgInput:"#fff",bgExpand:"#f2f4f7",
    bgParcelOn:"#ffffff",bgParcelOff:"#f7f8fa",bgCustomForm:"#f2f4f7",bgOverlay:"#c9d0da",
    text:"#10243e",textMuted:"#3d4d63",textFaint:"#56657a",textFaintest:"#66748a",textFooter:"#66748a",
    accent:"#a3262a",accentText:"#fff",
    border:"#d5dbe3",borderLight:"#c9d0da",borderInput:"#8d99a9",borderFaint:"#e4e8ee",borderDark:"#e4e8ee",
    navBg:"#fffffff2",headerGrad:"#fff",
    link:"#1f4e8c",savedBg:"#f2f4f7",savedBorder:"#d5dbe3",shareBg:"#f2f4f7",
    barBg:"#a3262a2b",methodBg:"#10243e",checkBorder:"#8d99a9",
  },
};

var FONT_THEMES={
  mono:{
    fontBody:"'Source Sans 3','Helvetica Neue',Arial,sans-serif",
    fontMono:"'IBM Plex Mono','Courier New',monospace",
    fontDisplay:"'Source Serif 4',Georgia,serif",
  },
  helvetica:{
    fontBody:"'Helvetica Neue',Helvetica,Arial,sans-serif",
    fontMono:"'Helvetica Neue',Helvetica,Arial,sans-serif",
    fontDisplay:"'Helvetica Neue',Helvetica,Arial,sans-serif",
  },
};

export default function App(){
  var colorMode="light";
  var fontMode="mono";
  var [fontScale,setFontScale]=useState(function(){var s=storage.get("br3-fontscale");return s?parseFloat(s.value):1.2});
  var C=COLOR_THEMES[colorMode]||COLOR_THEMES.dark;
  var F=FONT_THEMES[fontMode]||FONT_THEMES.mono;
  var T=Object.assign({},C,F);
  var fs=function(size){return Math.round(size*fontScale)};
  var adjustFont=function(delta){var next=Math.min(1.4,Math.max(0.8,Math.round((fontScale+delta)*10)/10));setFontScale(next);storage.set("br3-fontscale",String(next))};

  var [selected,setSelected]=useState(DEFAULT_PARCEL_IDS);
  var [rateKey,setRateKey]=useState("truecost_kwajalein");
  var [customRate,setCustomRate]=useState(300);
  var [method,setMethod]=useState("simple");
  var [interest,setInterest]=useState(3.5);
  var [sOverride,setSOverride]=useState("");
  var [eOverride,setEOverride]=useState("");
  var [saved,setSaved]=useState([]);
  var [saveName,setSaveName]=useState("");
  var [showSaved,setShowSaved]=useState(false);
  var [expandedParcel,setExpandedParcel]=useState(null);
  var [customParcels,setCustomParcels]=useState([]);
  var [showAdd,setShowAdd]=useState(false);
  var [newP,setNewP]=useState({name:"",island:"",acres:"",startYear:"1964",notes:""});
  var [shareText,setShareText]=useState("");
  var [filter,setFilter]=useState("all");
  var [activeNav,setActiveNav]=useState("summary");
  var [showTreemap,setShowTreemap]=useState(false);
  var [hoverParcel,setHoverParcel]=useState(null);
  var [navOpen,setNavOpen]=useState(false);
  var [detailParcel,setDetailParcel]=useState(function(){
    var h=window.location.hash;
    if(h&&h.indexOf("#parcel/")===0)return h.slice(8);
    return null;
  });

  // Sync hash with detailParcel state
  useEffect(function(){
    if(detailParcel){window.location.hash="#parcel/"+detailParcel}
    else if(window.location.hash.indexOf("#parcel/")===0){history.pushState(null,"",window.location.pathname)}
  },[detailParcel]);

  useEffect(function(){
    var onHash=function(){
      var h=window.location.hash;
      if(h&&h.indexOf("#parcel/")===0){setDetailParcel(h.slice(8))}
      else{setDetailParcel(null)}
    };
    window.addEventListener("hashchange",onHash);
    return function(){window.removeEventListener("hashchange",onHash)};
  },[]);

  var NAV_ITEMS=[{id:"summary",label:"Summary"},{id:"parameters",label:"Parameters"},{id:"parcels",label:"Parcels"},{id:"save",label:"Save & Share"},{id:"methodology",label:"Sources"}];

  var observerRef=useRef(null);
  useEffect(function(){
    var sections=NAV_ITEMS.map(function(n){return document.getElementById("section-"+n.id)}).filter(Boolean);
    if(!sections.length)return;
    observerRef.current=new IntersectionObserver(function(entries){
      var visible=entries.filter(function(e){return e.isIntersecting}).sort(function(a,b){return a.boundingClientRect.top-b.boundingClientRect.top});
      if(visible.length>0){var id=visible[0].target.id.replace("section-","");setActiveNav(id)}
    },{rootMargin:"-80px 0px -60% 0px",threshold:0});
    sections.forEach(function(s){observerRef.current.observe(s)});
    return function(){if(observerRef.current)observerRef.current.disconnect()};
  },[]);

  var scrollTo=function(id){
    var el=document.getElementById("section-"+id);
    if(el)el.scrollIntoView({behavior:"smooth",block:"start"});
  };


  useEffect(function(){(async function(){try{var r=storage.get("br3-saved");if(r&&r.value)setSaved(JSON.parse(r.value))}catch(e){}try{var r2=storage.get("br3-custom");if(r2&&r2.value){var cp=JSON.parse(r2.value);setCustomParcels(cp);setSelected(function(prev){return DEFAULT_PARCEL_IDS.concat(cp.map(function(p){return p.id}))})}}catch(e){}})()},[]);

  useEffect(function(){
    if(!showTreemap&&!detailParcel)return;
    var handler=function(e){if(e.key==="Escape"){if(detailParcel)setDetailParcel(null);else if(showTreemap)setShowTreemap(false)}};
    document.addEventListener("keydown",handler);
    return function(){document.removeEventListener("keydown",handler)};
  },[showTreemap,detailParcel]);

  var openDetail=function(id){setDetailParcel(id);setShowTreemap(false);setHoverParcel(null)};

  // Squarified treemap: attempt to produce squares for a patchwork look
  var squarify=function(items,x,y,w,h){
    if(!items.length)return[];
    if(items.length===1)return[{item:items[0],x:x,y:y,w:w,h:h}];
    var total=items.reduce(function(s,it){return s+it.val},0);
    if(total<=0||w<=0||h<=0)return[];
    var rects=[];
    var remaining=items.slice();
    var cx=x,cy=y,cw=w,ch=h;
    while(remaining.length>0){
      var rem=remaining.reduce(function(s,it){return s+it.val},0);
      var isWide=cw>=ch;
      var side=isWide?ch:cw;
      // greedily add items to current row until aspect ratio worsens
      var row=[remaining[0]];
      var rowSum=remaining[0].val;
      var bestWorst=Infinity;
      for(var i=1;i<remaining.length;i++){
        var testSum=rowSum+remaining[i].val;
        var testRow=row.concat([remaining[i]]);
        var stripLen=(testSum/rem)*(isWide?cw:ch);
        var worst=0;
        for(var j=0;j<testRow.length;j++){
          var itemLen=(testRow[j].val/testSum)*side;
          var ar=Math.max(stripLen/itemLen,itemLen/stripLen);
          if(ar>worst)worst=ar;
        }
        // check previous worst
        var prevStrip=(rowSum/rem)*(isWide?cw:ch);
        var prevWorst=0;
        for(var j2=0;j2<row.length;j2++){
          var il=(row[j2].val/rowSum)*side;
          var ar2=Math.max(prevStrip/il,il/prevStrip);
          if(ar2>prevWorst)prevWorst=ar2;
        }
        if(worst>prevWorst&&row.length>=1)break;
        row.push(remaining[i]);
        rowSum=testSum;
      }
      // lay out row
      var stripSize=(rowSum/rem)*(isWide?cw:ch);
      var pos=isWide?cy:cx;
      for(var k=0;k<row.length;k++){
        var itemSize=(row[k].val/rowSum)*side;
        if(isWide){
          rects.push({item:row[k],x:cx,y:pos,w:stripSize,h:itemSize});
          pos+=itemSize;
        }else{
          rects.push({item:row[k],x:pos,y:cy,w:itemSize,h:stripSize});
          pos+=itemSize;
        }
      }
      // shrink remaining area
      if(isWide){cx+=stripSize;cw-=stripSize}
      else{cy+=stripSize;ch-=stripSize}
      remaining=remaining.slice(row.length);
    }
    return rects;
  };

  var computeTreemap=function(parcels,W,H){
    var groups=[];
    CATS.forEach(function(cat){
      var ps=parcels.filter(function(p){return p.category===cat.k}).sort(function(a,b){return b.acres-a.acres});
      if(ps.length)groups.push({cat:cat,parcels:ps,totalAcres:ps.reduce(function(s,p){return s+p.acres},0)});
    });
    if(!groups.length)return{groups:[],rects:[]};
    var grandTotal=groups.reduce(function(s,g){return s+g.totalAcres},0);
    // lay out category-level boxes as a top-level treemap
    var catItems=groups.map(function(g){return{val:g.totalAcres,group:g}});
    var catRects=squarify(catItems,0,0,W,H);
    // within each category rect, squarify its parcels
    var rects=[];
    catRects.forEach(function(cr){
      var g=cr.item.group;
      var PAD=2;
      var inner=squarify(
        g.parcels.map(function(p){return{val:p.acres,parcel:p}}),
        cr.x+PAD,cr.y+PAD,cr.w-PAD*2,cr.h-PAD*2
      );
      inner.forEach(function(ir){
        rects.push({parcel:ir.item.parcel,cat:g.cat,x:ir.x,y:ir.y,w:ir.w,h:ir.h,catRect:cr});
      });
    });
    return{groups:groups,rects:rects,catRects:catRects};
  };

  var allParcels=[].concat(PARCELS,customParcels);
  var rate=rateKey==="custom"?customRate:BENCHMARKS[rateKey].rate;
  var rateLabel=rateKey==="custom"?"Custom ($"+customRate+"/ac/yr)":BENCHMARKS[rateKey].label;

  var resultMap={};
  allParcels.forEach(function(p){
    resultMap[p.id]=compute(p,rate,method,interest,sOverride?parseInt(sOverride):null,eOverride?parseInt(eOverride):null);
  });

  var results=selected.map(function(id){var p=allParcels.find(function(x){return x.id===id});if(!p)return null;return{parcel:p,result:resultMap[id]}}).filter(Boolean);
  var grandTotal=results.reduce(function(s,r){return s+r.result.total},0);
  var totalAcres=results.reduce(function(s,r){return s+r.parcel.acres},0);
  var totalPaid=results.reduce(function(s,r){return s+(r.parcel.leaseCost||0)},0);
  var fedAcres=results.filter(function(r){return r.parcel.tenure==="federal_owned"}).reduce(function(s,r){return s+r.parcel.acres},0);
  var leaseAcres=results.filter(function(r){return r.parcel.tenure==="state_leased"}).reduce(function(s,r){return s+r.parcel.acres},0);
  var retAcres=results.filter(function(r){return r.parcel.tenure==="returned"}).reduce(function(s,r){return s+r.parcel.acres},0);

  var toggle=function(id){setSelected(function(p){return p.includes(id)?p.filter(function(x){return x!==id}):[].concat(p,[id])})};
  var saveComp=async function(){if(!saveName.trim())return;var c={id:Date.now().toString(),name:saveName.trim(),parcels:selected,rateKey:rateKey,customRate:customRate,method:method,interest:interest,sOverride:sOverride,eOverride:eOverride,rateLabel:rateLabel,totalOwed:grandTotal,totalAcres:totalAcres,savedAt:new Date().toISOString()};var u=[].concat(saved,[c]);setSaved(u);setSaveName("");try{storage.set("br3-saved",JSON.stringify(u))}catch(e){}};
  var delComp=async function(id){var u=saved.filter(function(c){return c.id!==id});setSaved(u);try{storage.set("br3-saved",JSON.stringify(u))}catch(e){}};
  var loadComp=function(c){setSelected(c.parcels);setRateKey(c.rateKey);setCustomRate(c.customRate);setMethod(c.method);setInterest(c.interest);setSOverride(c.sOverride||"");setEOverride(c.eOverride||"");setShowSaved(false)};
  var addCustom=async function(){if(!newP.name||!newP.acres)return;var p={id:"c_"+Date.now(),name:newP.name,island:newP.island||"Custom",acres:parseInt(newP.acres),startYear:parseInt(newP.startYear)||1964,tenure:"federal_owned",notes:newP.notes||"",leaseCost:0,cededLand:true,category:"custom",sources:[]};var u=[].concat(customParcels,[p]);setCustomParcels(u);setSelected(function(prev){return[].concat(prev,[p.id])});setShowAdd(false);setNewP({name:"",island:"",acres:"",startYear:"1964",notes:""});try{storage.set("br3-custom",JSON.stringify(u))}catch(e){}};

  // CERCLA emoji system
  var CERCLA_ICONS={
    nplActive:{icon:"\uD83D\uDD34",label:"NPL Superfund Site"},        // 🔴
    nplDeleted:{icon:"\uD83D\uDFE2",label:"Deleted from NPL"},         // 🟢
    nplFalse:{icon:"\uD83D\uDFE1",label:"Not on NPL"},                 // 🟡
    uxo:{icon:"\uD83D\uDCA3",label:"Unexploded Ordnance"},             // 💣
    nuclear:{icon:"\u2622\uFE0F",label:"Radioactive Materials"},        // ☢️
    pfas:{icon:"\uD83D\uDCA7",label:"PFAS / Water Contamination"},     // 💧
    petroleum:{icon:"\uD83D\uDEE2\uFE0F",label:"Petroleum / Fuel"},    // 🛢️
    chemical:{icon:"\uD83E\uDDEA",label:"Chemical Contaminants"},       // 🧪
    asbestos:{icon:"\uD83C\uDFED",label:"Asbestos"},                    // 🏭
    active:{icon:"\u26A0\uFE0F",label:"Active Investigation/Cleanup"},  // ⚠️
    completed:{icon:"\u2705",label:"Cleanup Completed"},                // ✅
  };
  var getCerclaIcons=function(cercla){
    if(!cercla)return[];
    var icons=[];
    // NPL status
    if(cercla.npl===true)icons.push(CERCLA_ICONS.nplActive);
    else if(cercla.npl==="deleted")icons.push(CERCLA_ICONS.nplDeleted);
    else icons.push(CERCLA_ICONS.nplFalse);
    // Status
    if(cercla.status&&/Active|ongoing|needed/i.test(cercla.status))icons.push(CERCLA_ICONS.active);
    if(cercla.status&&/Completed/i.test(cercla.status))icons.push(CERCLA_ICONS.completed);
    // Contaminants
    var ct=(cercla.contaminants||[]).join(" ").toLowerCase();
    if(/uxo|ordnance|unexploded/.test(ct))icons.push(CERCLA_ICONS.uxo);
    if(/depleted uranium|radioactive/.test(ct))icons.push(CERCLA_ICONS.nuclear);
    if(/pfas|afff/.test(ct))icons.push(CERCLA_ICONS.pfas);
    if(/petroleum|fuel|jp-5/.test(ct))icons.push(CERCLA_ICONS.petroleum);
    if(/asbestos/.test(ct))icons.push(CERCLA_ICONS.asbestos);
    if(/tce|voc|pcb|pah|solvent|pesticide|rdx|dnt|arsenic|lead|mercury/.test(ct))icons.push(CERCLA_ICONS.chemical);
    return icons;
  };

  // Known document URLs for auto-linking factual references
  var DOC_URLS={
    "Presidential Executive Order 11167":"https://www.presidency.ucsb.edu/documents/executive-order-11167-setting-aside-for-the-use-the-united-states-certain-public-lands-and",
    "Executive Order 11167":"https://www.presidency.ucsb.edu/documents/executive-order-11167-setting-aside-for-the-use-the-united-states-certain-public-lands-and",
    "Executive Order 11166":"https://www.presidency.ucsb.edu/documents/executive-order-11166-setting-aside-for-the-use-the-united-states-certain-public-lands-and",
    "Executive Order 11165":"https://www.presidency.ucsb.edu/documents/executive-order-11165-setting-aside-for-the-use-the-united-states-certain-public-lands-and",
    "EO 11167":"https://www.presidency.ucsb.edu/documents/executive-order-11167-setting-aside-for-the-use-the-united-states-certain-public-lands-and",
    "EO 11166":"https://www.presidency.ucsb.edu/documents/executive-order-11166-setting-aside-for-the-use-the-united-states-certain-public-lands-and",
    "EO 11165":"https://www.presidency.ucsb.edu/documents/executive-order-11165-setting-aside-for-the-use-the-united-states-certain-public-lands-and",
    "EO 10436":"https://www.presidency.ucsb.edu/documents/executive-order-10436-reserving-kahoolawe-island-territory-hawaii-for-the-use-the-united",
    "EO 10453":"https://www.presidency.ucsb.edu/documents/executive-order-10453-restoring-certain-lands-comprising-portions-the-fort-ruger-military",
    "EO 10404":"https://www.presidency.ucsb.edu/documents/executive-order-10404-resorting-certain-land-reserved-for-military-purposes-the-territory",
    "EO 2521":"https://www.presidency.ucsb.edu/documents/executive-order-10404-resorting-certain-land-reserved-for-military-purposes-the-territory",
    "EO 395-A":"https://en.wikipedia.org/wiki/Fort_Ruger",
    "Section 5(d)":"https://www.law.cornell.edu/topn/hawaii_admission_act",
    "Sec 5(d)":"https://www.law.cornell.edu/topn/hawaii_admission_act",
    "5(d)":"https://www.law.cornell.edu/topn/hawaii_admission_act",
    "5(b)":"https://www.law.cornell.edu/topn/hawaii_admission_act",
    "5(f)":"https://www.law.cornell.edu/topn/hawaii_admission_act",
    "Admission Act":"https://www.law.cornell.edu/topn/hawaii_admission_act",
    "PL 103-150":"https://www.congress.gov/bill/103rd-congress/senate-joint-resolution/19/text",
    "Apology Resolution":"https://www.congress.gov/bill/103rd-congress/senate-joint-resolution/19/text",
    "HMLUMP 2021":"https://drive.google.com/file/d/1Uov0HevmHkfMG-ma-iEzxYgECHue67aY/view",
    "HMLUMP":"https://drive.google.com/file/d/1Uov0HevmHkfMG-ma-iEzxYgECHue67aY/view",
    "HR 199":"https://data.capitol.hawaii.gov/sessions/session2025/bills/HR199_.HTM",
  };
  // Build regex: sort keys longest-first so "EO 11167" matches before "EO 11"
  var DOC_KEYS=Object.keys(DOC_URLS).sort(function(a,b){return b.length-a.length});
  var DOC_RE=new RegExp("("+DOC_KEYS.map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}).join("|")+")","g");
  var linkifyText=function(text){
    if(!text)return null;
    var parts=[];var last=0;var m;
    DOC_RE.lastIndex=0;
    while((m=DOC_RE.exec(text))!==null){
      if(m.index>last)parts.push(text.slice(last,m.index));
      parts.push(<a key={m.index} href={DOC_URLS[m[0]]} target="_blank" rel="noopener noreferrer" className="src-link">{m[0]}</a>);
      last=m.index+m[0].length;
    }
    if(last<text.length)parts.push(text.slice(last));
    return parts;
  };

  var genShare=function(){var t="BACK RENT ACCOUNTING - CROWN AND GOVERNMENT LANDS HELD FOR MILITARY USE\nHawaii - "+new Date().toLocaleDateString()+"\n"+"=".repeat(52)+"\n\nMethod: "+(method==="simple"?"Constant 2025 dollars, no interest":method==="compound"?"Historic dollars, compound interest ("+interest+"%)":"Historic dollars (CPI-U), no interest")+"\nRate: "+rateLabel+" - $"+rate.toFixed(2)+"/acre/year\n\n";CATS.forEach(function(cat){var cr=results.filter(function(r){return r.parcel.category===cat.k});if(!cr.length)return;t+="-- "+cat.h+" "+"-".repeat(Math.max(0,40-cat.h.length))+"\n";cr.forEach(function(r){t+="  > "+r.parcel.name+"\n    "+r.parcel.acres.toLocaleString()+" ac - "+r.parcel.island+" - "+r.result.startYear+"-"+r.result.endYear+"\n    Owed: "+fmtFull(r.result.total)+"\n\n"})});t+="=".repeat(52)+"\nSET ASIDE:     "+fedAcres.toLocaleString()+" ac\nSTATE-LEASED:  "+leaseAcres.toLocaleString()+" ac\nRETURNED:      "+retAcres.toLocaleString()+" ac\nTOTAL ACREAGE: "+totalAcres.toLocaleString()+" ac\nTOTAL PAID:    "+fmtFull(totalPaid)+"\nEST. UNPAID:   "+fmtFull(grandTotal)+"\n\nSOURCES: EO 11167, EO 11166, EO 11165, LRB Report No. 5 (1969) Part II,\nThe True Cost of the U.S. Military in Hawaii (IPS, 2026),\nDLNR 2026 Leg Report, HMLUMP 2021, Admission Act Sec 5(b)(d)(f)\n";setShareText(t)};

  var filtered=filter==="all"?allParcels:allParcels.filter(function(p){return p.category===filter});

  var I={background:T.bgInput,border:"1px solid "+T.borderInput,color:T.text,padding:"6px 10px",fontFamily:T.fontMono,fontSize:fs(13),width:"100%",outline:"none",boxSizing:"border-box"};
  var S=Object.assign({},I,{appearance:"none",WebkitAppearance:"none",backgroundImage:"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23888'/%3E%3C/svg%3E\")",backgroundRepeat:"no-repeat",backgroundPosition:"right 10px center",paddingRight:28,cursor:"pointer"});
  var L={color:T.textMuted,fontSize:fs(11),textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:4,display:"block"};
  var B1={background:T.accent,color:T.accentText,border:"none",padding:"8px 18px",fontFamily:T.fontMono,fontSize:fs(12),fontWeight:700,cursor:"pointer",letterSpacing:"0.05em",textTransform:"uppercase"};
  var B2={background:"transparent",color:T.accent,border:"1px solid "+T.accent,padding:"8px 18px",fontFamily:T.fontMono,fontSize:fs(12),cursor:"pointer",letterSpacing:"0.05em",textTransform:"uppercase"};

  return (
    <div style={{background:T.bg,color:T.text,fontFamily:T.fontBody}}>
      <style>{"\
.src-link{color:"+T.link+";text-decoration:none;border-bottom:1px dotted "+T.link+"66;cursor:pointer}\
.src-link:hover{border-bottom-style:solid}\
.section-label{color:"+T.textFaint+";font-size:"+fs(9)+"px;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:4px}\
.detail-card{border:1px solid "+T.borderLight+";padding:12px 14px}\
.tag{font-size:"+fs(9)+"px;padding:2px 6px;border:1px solid "+T.borderLight+"}\
.note-text{color:"+T.textMuted+";font-size:"+fs(11)+"px;line-height:1.6}\
.meta-text{color:"+T.textMuted+";font-size:"+fs(11)+"px;margin-top:2px}\
.mono-box{border:1px solid "+T.borderLight+";padding:12px 14px;font-family:"+T.fontMono+";font-size:"+fs(10)+"px;line-height:1.8}\
.formula-label{color:"+T.textFaint+"}\
.formula-value{color:"+T.text+";font-weight:600}\
.formula-total{color:"+T.accent+";font-weight:700}\
.formula-row{color:"+T.textMuted+";margin-bottom:4px}\
"}</style>

      <header style={{padding:"36px 32px 20px"}}>
        <div style={{maxWidth:956,margin:"0 auto"}}>
          <h1 style={{fontFamily:T.fontDisplay,fontSize:34,fontWeight:500,color:T.text,margin:0,letterSpacing:"-0.01em"}}>The accounting</h1>
          <p style={{color:T.textMuted,fontSize:17,marginTop:10,lineHeight:1.55,maxWidth:"68ch"}}>This page estimates, parcel by parcel, the rent unpaid on Crown and Government lands held for military use. You can choose the rental rate and the method, and every figure is stated in 2025 dollars and linked to its source.</p>
          <table className="lrb-table" style={{marginTop:22,borderCollapse:"collapse",width:"100%",maxWidth:760,fontSize:15,color:T.text}}>
            <caption style={{textAlign:"left",color:T.textMuted,fontSize:14,paddingBottom:8}}>How this inventory compares with the Legislative Reference Bureau's 1969 count (<a className="src-link" href={LRB.url} target="_blank" rel="noopener noreferrer">Report No. 5, Part II</a>)</caption>
            <thead><tr><th>Category</th><th>LRB, acres</th><th>This inventory, acres</th></tr></thead>
            <tbody>
              <tr><td>Set aside, in federal ownership after 1964</td><td>{Math.round(LRB.setAsideAfter1964).toLocaleString()}</td><td>{PARCELS.filter(function(p){return p.category==="federal"&&p.cededLand!==false}).reduce(function(a,p){return a+p.acres},0).toLocaleString()}</td></tr>
              <tr><td>Leased from the State in 1964, $1 per lease</td><td>{Math.round(LRB.leasedBack1964).toLocaleString()}</td><td>{PARCELS.filter(function(p){return p.category==="leased"}).reduce(function(a,p){return a+p.acres},0).toLocaleString()}</td></tr>
              <tr><td>Fee simple (purchased, condemned or donated)</td><td>{Math.round(LRB.feeSimple).toLocaleString()}</td><td>{PARCELS.filter(function(p){return p.cededLand===false}).reduce(function(a,p){return a+p.acres},0).toLocaleString()} listed, not counted</td></tr>
            </tbody>
          </table>
          <p style={{color:T.textFaint,fontSize:14,marginTop:8,maxWidth:"68ch",lineHeight:1.5}}>The inventory is incomplete because it does not yet account for every set-aside acre the Bureau counted, and parcels flagged "title under review" may include fee land.</p>
        </div>
        <style>{".lrb-table th,.lrb-table td{text-align:left;padding:7px 14px 7px 0;border-bottom:1px solid "+T.border+";font-variant-numeric:tabular-nums}.lrb-table th{font-weight:600;font-size:13px;color:"+T.textMuted+"}.lrb-table td:nth-child(n+2),.lrb-table th:nth-child(n+2){text-align:right;padding-right:0;padding-left:14px;white-space:nowrap}"}</style>
      </header>


      {/* STICKY NAV — collapses to hamburger on small screens */}
      <nav style={{position:"sticky",top:0,zIndex:100,background:T.navBg,backdropFilter:"blur(8px)",WebkitBackdropFilter:"blur(8px)",borderBottom:"1px solid "+T.border,padding:"0 32px"}}>
        <div style={{maxWidth:956,margin:"0 auto",display:"flex",alignItems:"center",gap:0,minHeight:42}}>
          {/* Hamburger toggle — visible only on small screens via CSS class */}
          <button className="nav-hamburger" onClick={function(){setNavOpen(!navOpen)}} style={{background:"none",border:"none",color:T.textMuted,fontSize:20,cursor:"pointer",padding:"6px 8px 6px 0",display:"none",fontFamily:"monospace"}}>{navOpen?"\u2715":"\u2630"}</button>
          {/* Total always visible on mobile */}
          <span className="nav-mobile-total" style={{display:"none",color:T.accent,fontSize:fs(13),fontWeight:700,fontFamily:T.fontMono,marginRight:"auto"}}>{fmt(grandTotal)}</span>
          {/* Desktop nav items */}
          <div className={"nav-items"+(navOpen?" nav-open":"")} style={{display:"flex",gap:0,overflow:"auto",flex:1}}>
            {NAV_ITEMS.map(function(n){
              var isActive=activeNav===n.id;
              return <button key={n.id} onClick={function(){scrollTo(n.id);setNavOpen(false)}} style={{
                background:"none",border:"none",borderBottom:isActive?"2px solid "+T.accent:"2px solid transparent",
                color:isActive?T.accent:T.textFaint,padding:"10px 16px",cursor:"pointer",
                fontFamily:T.fontMono,fontSize:fs(11),letterSpacing:"0.06em",
                textTransform:"uppercase",whiteSpace:"nowrap",transition:"all 0.15s",
              }}>{n.label}</button>
            })}
          </div>
          <div style={{display:"flex",alignItems:"center",gap:6,padding:"0 4px",flexShrink:0}}>
            <span className="nav-desktop-total" style={{color:T.accent,fontSize:fs(13),fontWeight:700,fontFamily:T.fontMono}}>{fmt(grandTotal)}</span>
            <span className="nav-desktop-total" style={{color:T.textFaintest,fontSize:fs(10),marginRight:8}}>{totalAcres.toLocaleString()} ac</span>
            <button onClick={function(){setShowTreemap(true)}} title="Land distribution treemap" style={{background:"none",border:"1px solid "+T.borderInput,color:T.textMuted,padding:"0 8px",height:26,cursor:"pointer",fontFamily:T.fontMono,fontSize:fs(9),letterSpacing:"0.04em",textTransform:"uppercase",display:"flex",alignItems:"center"}}>Map</button>
            <button className="nav-desktop-btn" onClick={function(){adjustFont(-0.1)}} title="Decrease text size" style={{background:"none",border:"1px solid "+T.borderInput,color:T.textMuted,width:26,height:26,cursor:"pointer",fontFamily:T.fontMono,fontSize:11,display:"flex",alignItems:"center",justifyContent:"center",padding:0,opacity:fontScale<=0.8?0.3:1}}>A-</button>
            <button className="nav-desktop-btn" onClick={function(){adjustFont(0.1)}} title="Increase text size" style={{background:"none",border:"1px solid "+T.borderInput,color:T.textMuted,width:26,height:26,cursor:"pointer",fontFamily:T.fontMono,fontSize:11,display:"flex",alignItems:"center",justifyContent:"center",padding:0,opacity:fontScale>=1.4?0.3:1}}>A+</button>
          </div>
        </div>
        {/* Responsive CSS */}
        <style>{"\
@media(max-width:640px){\
.nav-hamburger{display:flex!important}\
.nav-mobile-total{display:block!important}\
.nav-desktop-total{display:none!important}\
.nav-desktop-btn{display:none!important}\
.nav-items{display:none!important;flex-direction:column;position:absolute;top:42px;left:0;right:0;background:"+T.bg+";border-bottom:1px solid rgba(128,128,128,0.2);padding:4px 0;z-index:101;box-shadow:0 4px 12px rgba(16,36,62,0.12)}\
.nav-items.nav-open{display:flex!important}\
.nav-items button{text-align:left;padding:10px 24px!important;border-bottom:none!important}\
}"}</style>
      </nav>

      <main style={{maxWidth:1020,margin:"0 auto",padding:"24px 32px 60px"}}>

        {/* SUMMARY BAR */}
        <div id="section-summary" className="summary-grid" style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:1,background:T.bgOverlay,border:"1px solid "+T.border,marginBottom:24,scrollMarginTop:52}}>
          {[{l:"Set aside",v:fedAcres.toLocaleString()+" ac"},{l:"State lease",v:leaseAcres.toLocaleString()+" ac"},{l:"Returned",v:retAcres.toLocaleString()+" ac"},{l:"Total Acreage",v:totalAcres.toLocaleString()+" ac"},{l:"Rent paid",v:fmtFull(totalPaid)},{l:"Estimated rent unpaid",v:fmt(grandTotal),hi:true}].map(function(x,i){
            return <div key={i} style={{background:T.bgAlt,padding:"14px 10px",textAlign:"center"}}>
              <div style={{color:T.textFaint,fontSize:fs(9),textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:5}}>{x.l}</div>
              <div style={{color:x.hi?T.accent:T.text,fontSize:x.hi?fs(22):fs(15),fontWeight:700}}>{x.v}</div>
            </div>
          })}
        </div>

        {/* PARAMETERS */}
        <section id="section-parameters" style={{marginBottom:24,scrollMarginTop:52}}>
          <h3 style={{color:T.accent,fontSize:fs(12),letterSpacing:"0.15em",textTransform:"uppercase",marginBottom:12}}>Parameters</h3>
          <div style={{background:T.bgAlt,border:"1px solid "+T.border,padding:20}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20,marginBottom:16}}>
              <div>
                <label style={L}>Rental Rate Benchmark</label>
                <select style={S} value={rateKey} onChange={function(e){setRateKey(e.target.value)}}>
                  {Object.keys(BENCHMARKS).map(function(k){var v=BENCHMARKS[k];return <option key={k} value={k}>{v.label}{k!=="custom"?" ($"+v.rate+"/ac/yr)":""}</option>})}
                </select>
                <div style={{color:T.textFaintest,fontSize:fs(10),marginTop:4}}>{BENCHMARKS[rateKey].source}</div>
              </div>
              <div>
                <label style={L}>Computation Method</label>
                <select style={S} value={method} onChange={function(e){setMethod(e.target.value)}}>
                  <option value="simple">Constant 2025 dollars, no interest</option>
                  <option value="cpi">Historic dollars (CPI-U), no interest</option>
                  <option value="compound">Historic dollars with compound interest</option>
                </select>
                <div style={{color:T.textFaintest,fontSize:fs(10),marginTop:4}}>{method==="simple"?"This applies the same real rent every year, which is the method used in the True Cost report.":method==="cpi"?"This restates each year's rent in that year's dollars and adds the years up, which gives a floor because it ignores the time value of money.":"This restates each year's rent in that year's dollars and carries it forward to today at the interest rate below."}</div>
              </div>
            </div>
            {rateKey==="custom"&&<div style={{marginBottom:16}}><label style={L}>Custom Rate ($/acre/year)</label><input style={Object.assign({},I,{width:160})} type="number" value={customRate} onChange={function(e){setCustomRate(parseFloat(e.target.value)||0)}}/></div>}
            {method==="compound"&&<div style={{marginBottom:16}}><label style={L}>Annual Interest Rate (%)</label><input style={Object.assign({},I,{width:120})} type="number" step="0.1" value={interest} onChange={function(e){setInterest(parseFloat(e.target.value)||0)}}/></div>}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 2fr",gap:20}}>
              <div><label style={L}>Override Start Year</label><input style={I} type="number" placeholder="Per-parcel default" value={sOverride} onChange={function(e){setSOverride(e.target.value)}}/></div>
              <div><label style={L}>Override End Year</label><input style={I} type="number" placeholder="Default: 2026" value={eOverride} onChange={function(e){setEOverride(e.target.value)}}/></div>
              <div style={{display:"flex",alignItems:"flex-end"}}><div style={{color:T.textFaintest,fontSize:fs(11),lineHeight:1.5,paddingBottom:6}}>Leave blank to count from each parcel's date of taking through 2025.</div></div>
            </div>
          </div>
        </section>

        {/* COMBINED PARCEL LIST + RESULTS */}
        <section id="section-parcels" style={{marginBottom:24,scrollMarginTop:52}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12,flexWrap:"wrap",gap:8}}>
            <h3 style={{color:T.accent,fontSize:fs(12),letterSpacing:"0.15em",textTransform:"uppercase",margin:0}}>Parcels and estimated rent unpaid</h3>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              {[["all","All"],["federal","Federal"],["leased","Leased"],["returned","Returned"]].map(function(pair){
                return <button key={pair[0]} onClick={function(){setFilter(pair[0])}} style={Object.assign({},B2,{padding:"4px 10px",fontSize:fs(10),background:filter===pair[0]?T.accent+"11":"transparent"})}>{pair[1]}</button>
              })}
              <button onClick={function(){setSelected(filtered.map(function(p){return p.id}))}} style={Object.assign({},B2,{padding:"4px 10px",fontSize:fs(10)})}>Select Shown</button>
              <button onClick={function(){setSelected([])}} style={Object.assign({},B2,{padding:"4px 10px",fontSize:fs(10)})}>None</button>
              <button onClick={function(){setShowAdd(!showAdd)}} style={Object.assign({},B2,{padding:"4px 10px",fontSize:fs(10)})}>+ Custom</button>
            </div>
          </div>

          {showAdd&&<div style={{background:T.bgCustomForm,border:"1px solid "+T.borderLight,padding:16,marginBottom:12}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 100px 80px",gap:10,marginBottom:10}}>
              <div><label style={L}>Name</label><input style={I} value={newP.name} onChange={function(e){setNewP(Object.assign({},newP,{name:e.target.value}))}}/></div>
              <div><label style={L}>Island</label><input style={I} value={newP.island} onChange={function(e){setNewP(Object.assign({},newP,{island:e.target.value}))}}/></div>
              <div><label style={L}>Acres</label><input style={I} type="number" value={newP.acres} onChange={function(e){setNewP(Object.assign({},newP,{acres:e.target.value}))}}/></div>
              <div><label style={L}>Start Yr</label><input style={I} type="number" value={newP.startYear} onChange={function(e){setNewP(Object.assign({},newP,{startYear:e.target.value}))}}/></div>
            </div>
            <div style={{marginBottom:10}}><label style={L}>Notes</label><input style={I} value={newP.notes} onChange={function(e){setNewP(Object.assign({},newP,{notes:e.target.value}))}}/></div>
            <button onClick={addCustom} style={B1}>Add Parcel</button>
          </div>}

          {/* Grouped by category */}
          {CATS.map(function(cat){
            var parcelsInCat=filtered.filter(function(p){return p.category===cat.k});
            if(!parcelsInCat.length)return null;
            var catSelectedResults=parcelsInCat.filter(function(p){return selected.includes(p.id)}).map(function(p){return resultMap[p.id]});
            var catTotal=catSelectedResults.reduce(function(s,r){return s+r.total},0);
            var catAcres=parcelsInCat.filter(function(p){return selected.includes(p.id)}).reduce(function(s,p){return s+p.acres},0);

            return <div key={cat.k} style={{marginBottom:20}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",padding:"8px 0",borderBottom:"1px solid "+cat.c+"33",marginBottom:4}}>
                <div style={{color:cat.c,fontSize:fs(11),fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em"}}>{cat.h}</div>
                <div style={{display:"flex",gap:16,alignItems:"baseline"}}>
                  <span style={{color:T.textFaint,fontSize:fs(11)}}>{catAcres.toLocaleString()} ac</span>
                  <span style={{color:cat.c,fontSize:fs(16),fontWeight:700}}>{fmt(catTotal)}</span>
                </div>
              </div>

              {parcelsInCat.map(function(p){
                var isSel=selected.includes(p.id);
                var res=resultMap[p.id];
                var isExpanded=expandedParcel===p.id;
                return <div key={p.id} style={{background:isSel?T.bgParcelOn:T.bgParcelOff,border:"1px solid "+(isSel?cat.c+"33":T.borderFaint),borderLeft:"2px solid "+(isSel?cat.c:T.borderLight),marginBottom:2,transition:"all 0.1s"}}>
                  <div onClick={function(){toggle(p.id)}} style={{display:"grid",gridTemplateColumns:"28px 1fr 120px",alignItems:"start",padding:"10px 14px",cursor:"pointer",gap:8}}>
                    <div style={{width:14,height:14,marginTop:2,border:isSel?"2px solid "+cat.c:"2px solid "+T.checkBorder,background:isSel?cat.c:"transparent",display:"flex",alignItems:"center",justifyContent:"center",fontSize:fs(10),color:T.accentText,flexShrink:0}}>{isSel&&"\u2713"}</div>
                    <div style={{minWidth:0}}>
                      <div style={{display:"flex",alignItems:"baseline",gap:8,flexWrap:"wrap"}}>
                        <a onClick={function(e){e.preventDefault();e.stopPropagation();openDetail(p.id)}} href={"#parcel/"+p.id} style={{color:T.text,fontSize:fs(13),fontWeight:600,textDecoration:"none",borderBottom:"1px solid transparent",cursor:"pointer"}} onMouseEnter={function(e){e.currentTarget.style.borderBottomColor=T.accent}} onMouseLeave={function(e){e.currentTarget.style.borderBottomColor="transparent"}}>{p.name}</a>
                        <span style={{color:T.textFaintest,fontSize:fs(11)}}>{p.island}</span>
                        <span style={{fontSize:fs(9),padding:"1px 5px",background:cat.c+"18",color:cat.c,border:"1px solid "+cat.c+"33"}}>{CATEGORY_LABELS[p.category]}</span>
                        {p.cercla&&<span style={{fontSize:fs(9),padding:"1px 5px",color:p.cercla.npl===true?"#e74c3c":p.cercla.npl==="deleted"?"#27ae60":"#f39c12",border:"1px solid "+(p.cercla.npl===true?"#e74c3c33":p.cercla.npl==="deleted"?"#27ae6033":"#f39c1233")}}>{p.cercla.npl===true?"\uD83D\uDD34 NPL":p.cercla.npl==="deleted"?"\uD83D\uDFE2 NPL-DEL":"\uD83D\uDFE1 CERCLA"}{p.cercla.contaminants&&p.cercla.contaminants.length>0?" ("+p.cercla.contaminants.length+")":""}</span>}
                      </div>
                      <div style={{color:T.textFaint,fontSize:fs(10),marginTop:2}}>{p.acres.toLocaleString()} ac | {linkifyText(p.acquisitionMethod)} | {res.startYear}-{res.endYear} ({res.years} yrs)</div>
                      {isSel&&<div style={{color:T.textMuted,fontSize:fs(10),marginTop:2}}>Base: {fmtFull(res.annualBase)}/yr</div>}
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div style={{color:isSel?T.accent:T.textFaintest,fontSize:isSel?fs(16):fs(14),fontWeight:700}}>{isSel?fmt(res.total):"--"}</div>
                      <div style={{color:T.textFaintest,fontSize:fs(10)}}>{p.acres.toLocaleString()} ac</div>
                    </div>
                  </div>
                  {/* Expandable detail — parcel info and CERCLA side by side */}
                  {isSel&&<div style={{padding:"0 14px 10px 42px"}}>
                    <div className="parcel-expand-row" style={{display:"flex",gap:12,marginBottom:6}}>
                      {/* Left: parcel info */}
                      <div style={{flex:1,minWidth:0}}>
                        {p.notes&&<div style={{color:T.textFaintest,fontSize:fs(10),lineHeight:1.4,marginBottom:4}}>{linkifyText(p.notes)}</div>}
                        {p.sources&&p.sources.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4,marginBottom:4}}>
                          {p.sources.map(function(src,si){return src.url?<a key={si} href={src.url} target="_blank" rel="noopener noreferrer" onClick={function(e){e.stopPropagation()}} style={{fontSize:fs(9),color:T.link,textDecoration:"none",borderBottom:"1px dotted "+T.link+"44"}}>{src.label}</a>:<span key={si} style={{fontSize:fs(9),color:T.link}}>{src.label}</span>})}
                        </div>}
                        <div style={{display:"flex",gap:6}}>
                          <button onClick={function(e){e.stopPropagation();openDetail(p.id)}} style={{background:"none",border:"1px solid "+T.borderLight,color:T.accent,padding:"2px 8px",fontSize:fs(9),cursor:"pointer",fontFamily:T.fontMono}}>Detail</button>
                          <button onClick={function(e){e.stopPropagation();setExpandedParcel(isExpanded?null:p.id)}} style={{background:"none",border:"1px solid "+T.borderLight,color:T.textFaint,padding:"2px 8px",fontSize:fs(9),cursor:"pointer",fontFamily:T.fontMono}}>{isExpanded?"Hide":"Show"} year-by-year</button>
                        </div>
                      </div>
                      {/* Right: CERCLA box (constrained width) */}
                      {p.cercla&&(function(){
                        var icons=getCerclaIcons(p.cercla);
                        var nplColor=p.cercla.npl===true?"#e74c3c":p.cercla.npl==="deleted"?"#27ae60":"#f39c12";
                        var nplLabel=p.cercla.npl===true?"SUPERFUND (NPL)":p.cercla.npl==="deleted"?"DELETED FROM NPL":"NOT ON NPL";
                        return <div className="parcel-cercla-box" style={{width:260,flexShrink:0,border:"1px solid "+T.borderLight,padding:"8px 10px",fontSize:fs(9)}} onClick={function(e){e.stopPropagation()}}>
                          <div style={{display:"flex",alignItems:"center",gap:4,marginBottom:4,flexWrap:"wrap"}}>
                            {icons.map(function(ic,ii){return <span key={ii} title={ic.label} style={{fontSize:fs(12),cursor:"help"}}>{ic.icon}</span>})}
                            <a href="https://www.epa.gov/superfund/superfund-national-priorities-list-npl" target="_blank" rel="noopener noreferrer" onClick={function(e){e.stopPropagation()}} style={{fontSize:fs(8),fontWeight:700,color:nplColor,letterSpacing:"0.08em",textTransform:"uppercase",textDecoration:"none",borderBottom:"1px dotted "+nplColor+"66",cursor:"pointer"}} title="National Priorities List — EPA's list of the most serious uncontrolled or abandoned hazardous waste sites">{nplLabel}</a>
                          </div>
                          {p.cercla.epaId&&<div style={{color:T.textFaintest,fontSize:fs(8),marginBottom:3}}>EPA: {p.cercla.epaId}</div>}
                          {p.cercla.status&&<div style={{color:T.textMuted,fontSize:fs(9),lineHeight:1.3,marginBottom:3}}>{p.cercla.status}</div>}
                          {p.cercla.contaminants&&p.cercla.contaminants.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:2,marginTop:2}}>
                            {p.cercla.contaminants.map(function(c,ci){return <span key={ci} style={{fontSize:fs(8),padding:"1px 4px",color:T.textMuted,border:"1px solid "+T.borderLight}}>{c}</span>})}
                          </div>}
                          {p.cercla.url&&<a href={p.cercla.url} target="_blank" rel="noopener noreferrer" onClick={function(e){e.stopPropagation()}} style={{fontSize:fs(8),color:T.link,textDecoration:"none",borderBottom:"1px dotted "+T.link+"44",display:"inline-block",marginTop:3}}>EPA record</a>}
                        </div>
                      })()}
                    </div>
                    {isExpanded&&<div style={{maxHeight:200,overflowY:"auto",background:T.bgExpand,border:"1px solid "+T.border,fontSize:fs(11),marginTop:6}}>
                      <div style={{display:"grid",gridTemplateColumns:"70px 1fr 110px",padding:"4px 10px",color:T.textFaintest,borderBottom:"1px solid "+T.border,position:"sticky",top:0,background:T.bgExpand,fontSize:fs(9),textTransform:"uppercase",letterSpacing:"0.06em"}}><div>Year</div><div></div><div style={{textAlign:"right"}}>Annual Rent</div></div>
                      {res.breakdown.map(function(row){var mx=res.breakdown[res.breakdown.length-1]?res.breakdown[res.breakdown.length-1].rent:1;return <div key={row.year} style={{display:"grid",gridTemplateColumns:"70px 1fr 110px",padding:"2px 10px",borderBottom:"1px solid "+T.borderDark}}><div style={{color:T.textMuted}}>{row.year}</div><div style={{position:"relative",height:8}}><div style={{position:"absolute",left:0,top:0,height:8,background:T.barBg,width:Math.min(100,(row.rent/mx)*100)+"%"}}/></div><div style={{color:T.text,textAlign:"right"}}>{fmtFull(row.rent)}</div></div>})}
                    </div>}
                    <style>{"\
@media(max-width:640px){\
.parcel-expand-row{flex-direction:column!important}\
.parcel-cercla-box{width:100%!important}\
.summary-grid{grid-template-columns:repeat(2,1fr)!important}\
}"}</style>
                  </div>}
                </div>
              })}
            </div>
          })}
        </section>

        {/* SAVE & SHARE */}
        <section id="section-save" style={{marginBottom:24,scrollMarginTop:52}}>
          <h3 style={{color:T.accent,fontSize:fs(12),letterSpacing:"0.15em",textTransform:"uppercase",marginBottom:12}}>Save & Share</h3>
          <div style={{background:T.bgAlt,border:"1px solid "+T.border,padding:20}}>
            <div style={{display:"flex",gap:10,marginBottom:16}}>
              <input style={Object.assign({},I,{flex:1})} placeholder="Name this computation" value={saveName} onChange={function(e){setSaveName(e.target.value)}} onKeyDown={function(e){if(e.key==="Enter")saveComp()}}/>
              <button onClick={saveComp} style={B1}>Save</button>
            </div>
            <div style={{display:"flex",gap:10,marginBottom:16}}>
              <button onClick={function(){setShowSaved(!showSaved)}} style={B2}>{showSaved?"Hide":"View"} Saved ({saved.length})</button>
              <button onClick={genShare} style={B2}>Generate Share Sheet</button>
            </div>
            {showSaved&&(saved.length===0?<div style={{color:T.textFaintest,fontSize:fs(12),padding:16}}>No saved computations.</div>:saved.map(function(c){return <div key={c.id} style={{background:T.savedBg,border:"1px solid "+T.savedBorder,padding:"12px 16px",marginBottom:8}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}><div><div style={{color:T.accent,fontWeight:600,fontSize:fs(13)}}>{c.name}</div><div style={{color:T.textMuted,fontSize:fs(11)}}>{c.parcels.length} parcels | {c.method} | {c.rateLabel}</div><div style={{color:T.text,fontSize:fs(15),fontWeight:700}}>{fmt(c.totalOwed)}</div></div><div style={{display:"flex",gap:8}}><button onClick={function(){loadComp(c)}} style={Object.assign({},B2,{padding:"4px 10px",fontSize:fs(10)})}>Load</button><button onClick={function(){delComp(c.id)}} style={Object.assign({},B2,{padding:"4px 10px",fontSize:fs(10),color:T.textFaintest})}>x</button></div></div></div>}))}
            {shareText&&<div><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}><span style={{color:T.textMuted,fontSize:fs(11)}}>Share Sheet</span><button onClick={function(){navigator.clipboard.writeText(shareText).catch(function(){})}} style={Object.assign({},B2,{padding:"4px 12px",fontSize:fs(10)})}>Copy</button></div><pre style={{background:T.shareBg,border:"1px solid "+T.border,padding:16,color:T.text,fontSize:fs(11),lineHeight:1.6,whiteSpace:"pre-wrap",maxHeight:400,overflowY:"auto",margin:0}}>{shareText}</pre></div>}
          </div>
        </section>

        {/* METHODOLOGY */}
        <section id="section-methodology" style={{scrollMarginTop:52}}>
          <h3 style={{color:T.accent,fontSize:fs(12),letterSpacing:"0.15em",textTransform:"uppercase",marginBottom:12}}>Methodology & Sources</h3>
          <div style={{background:T.bgAlt,border:"1px solid "+T.border,padding:20,color:T.textFaint,fontSize:fs(12),lineHeight:1.7}}>
            <p style={{margin:"0 0 12px"}}><strong style={{color:T.methodBg}}>Acreage.</strong> The 1964 set-asides and leases follow Table 9 of the Legislative Reference Bureau's "Public Land Policy in Hawaii: An Historical Analysis" (Report No. 5, 1969): EO 11167 (Pōhakuloa; the order says 84,057 ac, Table 9 prints 84,000.057), EO 11166 (Mākua, 3,236 ac), EO 11165 (Fort Shafter, 0.5 ac); leases at Lualualei (57.8 ac), Mākua (1,509.6 ac), Pōhakuloa (22,971 ac), Kawailewa (4,401.4 ac), Kahuku (1,150 ac) and Kuaokalā (86.4 ac). The Bureau counted 117,412.74 acres held by the Department of Defense under Territorial permit at statehood, and 145,746.96 acres of set-aside land in federal ownership on August 21, 1964. Installation acreages for the older reservations come from base records and secondary sources and are marked as firm or approximate.</p>
            <p style={{margin:"0 0 12px"}}><strong style={{color:T.methodBg}}>Rental rates.</strong> The default rates are the three per-acre values in chapter 8 of "The True Cost of the U.S. Military in Hawaiʻi" (Institute for Policy Studies, 2026). Lower benchmarks from Hawaiʻi Department of Agriculture cash rents and cap-rate analysis are offered for comparison. All rates are treated as 2025 dollars.</p>
            <p style={{margin:"0 0 12px"}}><strong style={{color:T.methodBg}}>Method.</strong> The default holds rent constant in 2025 dollars. The historic-dollar methods restate each year's rent with BLS CPI-U (1982-84=100; 2025-2026 projected), with or without compound interest.</p>
            <p style={{margin:"0 0 12px"}}><strong style={{color:T.methodBg}}>Limitations.</strong> These are estimates, not an appraisal or legal advice, and they do not account for remediation costs, cultural destruction, UXO clearance, depleted uranium, Red Hill damages, or ecological losses.</p>
            <div style={{marginTop:16,borderTop:"1px solid "+T.borderLight,paddingTop:12}}>
              <div style={{color:T.methodBg,fontSize:fs(11),fontWeight:600,marginBottom:8}}>PRIMARY SOURCE DOCUMENTS</div>
              <div style={{display:"flex",flexDirection:"column",gap:4}}>
                {PRIMARY_SOURCES.map(function(s,i){return s.url?<a key={i} href={s.url} target="_blank" rel="noopener noreferrer" style={{color:T.link,fontSize:fs(11),textDecoration:"none",borderBottom:"1px dotted "+T.link+"44",lineHeight:1.7}}>{s.label}</a>:<span key={i} style={{color:T.link,fontSize:fs(11),lineHeight:1.7}}>{s.label}</span>})}
              </div>
            </div>
          </div>
        </section>
      </main>


      {/* TREEMAP MODAL */}
      {showTreemap&&(function(){
        var TW=960,TH=540;
        var tm=computeTreemap(allParcels,TW,TH);
        return <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(16,36,62,0.55)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={function(){setShowTreemap(false);setHoverParcel(null)}}>
          <div style={{background:T.bgCard,border:"1px solid "+T.borderLight,maxWidth:1040,width:"95vw",maxHeight:"90vh",overflow:"auto",padding:0}} onClick={function(e){e.stopPropagation()}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 20px",borderBottom:"1px solid "+T.border}}>
              <div>
                <div style={{color:T.text,fontSize:fs(15),fontWeight:700,fontFamily:T.fontDisplay}}>Land Distribution</div>
                <div style={{color:T.textFaint,fontSize:fs(9),marginTop:2}}>Box area proportional to acreage. Hover or tap a parcel for details.</div>
              </div>
              <button onClick={function(){setShowTreemap(false);setHoverParcel(null)}} style={{background:"none",border:"1px solid "+T.borderInput,color:T.textMuted,width:28,height:28,cursor:"pointer",fontSize:15,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>×</button>
            </div>
            <div style={{padding:"12px 16px"}}>
              {/* Treemap container */}
              <div style={{position:"relative",width:"100%",paddingBottom:(TH/TW*100)+"%",background:T.bg,overflow:"hidden"}}>
                {/* Category background rects */}
                {tm.catRects&&tm.catRects.map(function(cr){
                  var g=cr.item.group;
                  var pctX=(cr.x/TW)*100,pctY=(cr.y/TH)*100,pctW=(cr.w/TW)*100,pctH=(cr.h/TH)*100;
                  return <div key={"cat-"+g.cat.k} style={{
                    position:"absolute",left:pctX+"%",top:pctY+"%",width:pctW+"%",height:pctH+"%",
                    background:g.cat.c+"0a",boxSizing:"border-box",
                    border:"2px solid "+g.cat.c+"44",
                  }}>
                    <div style={{position:"absolute",top:3,left:5,zIndex:2,pointerEvents:"none"}}>
                      <div style={{color:g.cat.c,fontSize:fs(9),fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",textShadow:"none"}}>{CATEGORY_LABELS[g.cat.k]}</div>
                      <div style={{color:g.cat.c,fontSize:fs(8),opacity:0.7,textShadow:"none"}}>{g.totalAcres.toLocaleString()} ac</div>
                    </div>
                  </div>
                })}
                {/* Parcel rects */}
                {tm.rects.map(function(r){
                  var isSel=selected.includes(r.parcel.id);
                  var isHov=hoverParcel===r.parcel.id;
                  var pctX=(r.x/TW)*100,pctY=(r.y/TH)*100,pctW=(r.w/TW)*100,pctH=(r.h/TH)*100;
                  var area=pctW*pctH;
                  var showName=area>8&&pctH>3&&pctW>5;
                  var showAcres=area>3&&pctH>2;
                  return <div key={r.parcel.id}
                    onMouseEnter={function(){setHoverParcel(r.parcel.id)}}
                    onMouseLeave={function(){setHoverParcel(null)}}
                    onClick={function(e){e.stopPropagation();openDetail(r.parcel.id)}}
                    style={{
                      position:"absolute",left:pctX+"%",top:pctY+"%",width:pctW+"%",height:pctH+"%",
                      background:isHov?r.cat.c+"44":isSel?r.cat.c+"28":r.cat.c+"15",
                      border:"1px solid "+(isHov?r.cat.c:isSel?r.cat.c+"66":r.cat.c+"33"),
                      boxSizing:"border-box",overflow:"hidden",cursor:"pointer",
                      transition:"background 0.15s,border-color 0.15s",
                      display:"flex",flexDirection:"column",justifyContent:showName?"flex-end":"center",
                      padding:showAcres?"4px 5px":"1px 2px",
                    }}>
                    {showName&&<div style={{color:isSel?T.text:T.textMuted,fontSize:fs(area>40?11:9),fontWeight:600,lineHeight:1.2,overflow:"hidden",textOverflow:"ellipsis",display:"-webkit-box",WebkitLineClamp:pctH>6?2:1,WebkitBoxOrient:"vertical"}}>{r.parcel.name}</div>}
                    {showAcres&&<div style={{color:T.textFaintest,fontSize:fs(8),whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",marginTop:1}}>{r.parcel.acres.toLocaleString()} ac</div>}
                  </div>
                })}
                {/* Hover/tap tooltip */}
                {hoverParcel&&(function(){
                  var hr=tm.rects.find(function(r){return r.parcel.id===hoverParcel});
                  if(!hr)return null;
                  var res=resultMap[hr.parcel.id];
                  var midX=(hr.x+hr.w/2)/TW*100;
                  var midY=(hr.y+hr.h/2)/TH*100;
                  var tipRight=midX>60;
                  var tipBottom=midY<30;
                  return <div style={{
                    position:"absolute",
                    left:tipRight?"auto":(midX+"%"),
                    right:tipRight?((100-midX)+"%"):"auto",
                    top:tipBottom?((hr.y/TH*100+hr.h/TH*100+1)+"%"):"auto",
                    bottom:tipBottom?"auto":((100-hr.y/TH*100+1)+"%"),
                    background:T.bgCard,border:"1px solid "+T.borderLight,
                    padding:"8px 12px",zIndex:10,pointerEvents:"none",
                    minWidth:180,maxWidth:260,
                    boxShadow:"0 4px 16px rgba(16,36,62,0.18)",
                  }}>
                    <div style={{color:T.text,fontSize:fs(12),fontWeight:700,lineHeight:1.3}}>{hr.parcel.name}</div>
                    <div style={{color:T.textMuted,fontSize:fs(10),marginTop:2}}>{hr.parcel.island} · {hr.parcel.acres.toLocaleString()} acres</div>
                    <div style={{color:hr.cat.c,fontSize:fs(9),textTransform:"uppercase",letterSpacing:"0.06em",marginTop:2}}>{CATEGORY_LABELS[hr.parcel.category]}</div>
                    {res&&<div style={{color:T.accent,fontSize:fs(13),fontWeight:700,marginTop:4}}>{fmt(res.total)}</div>}
                    {!selected.includes(hr.parcel.id)&&<div style={{color:T.textFaintest,fontSize:fs(9),marginTop:2,fontStyle:"italic"}}>Not selected</div>}
                    <div style={{color:T.textFaintest,fontSize:fs(8),marginTop:4,borderTop:"1px solid "+T.border,paddingTop:3}}>Click to view detail</div>
                  </div>
                })()}
              </div>
              {/* Legend */}
              <div style={{display:"flex",gap:14,marginTop:8,flexWrap:"wrap",alignItems:"center"}}>
                {tm.groups.map(function(g){
                  return <div key={g.cat.k} style={{display:"flex",alignItems:"center",gap:4}}>
                    <div style={{width:10,height:10,background:g.cat.c,flexShrink:0}}/>
                    <span style={{color:T.textMuted,fontSize:fs(9)}}>{CATEGORY_LABELS[g.cat.k]} ({g.parcels.length})</span>
                  </div>
                })}
              </div>
            </div>
          </div>
        </div>
      })()}

      {/* PARCEL DETAIL MODAL */}
      {detailParcel&&(function(){
        var p=allParcels.find(function(x){return x.id===detailParcel});
        if(!p)return null;
        var res=resultMap[p.id];
        var cat=CATS.find(function(c){return c.k===p.category})||CATS[0];
        var isSel=selected.includes(p.id);
        var icons=p.cercla?getCerclaIcons(p.cercla):[];
        var nplColor=p.cercla?(p.cercla.npl===true?"#e74c3c":p.cercla.npl==="deleted"?"#27ae60":"#f39c12"):null;
        // find prev/next in same category
        var catParcels=allParcels.filter(function(x){return x.category===p.category});
        var idx=catParcels.findIndex(function(x){return x.id===p.id});
        var prevP=idx>0?catParcels[idx-1]:null;
        var nextP=idx<catParcels.length-1?catParcels[idx+1]:null;

        return <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(16,36,62,0.55)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={function(){setDetailParcel(null)}}>
          <div style={{background:T.bgCard,border:"1px solid "+T.borderLight,maxWidth:720,width:"95vw",maxHeight:"90vh",overflow:"auto",padding:0}} onClick={function(e){e.stopPropagation()}}>
            {/* Header */}
            <div style={{borderBottom:"2px solid "+cat.c+"44",padding:"20px 24px"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12}}>
                <div style={{flex:1}}>
                  <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:6,flexWrap:"wrap"}}>
                    <span style={{fontSize:fs(9),padding:"2px 6px",background:cat.c+"18",color:cat.c,border:"1px solid "+cat.c+"33",fontWeight:600}}>{CATEGORY_LABELS[p.category]}</span>
                    <span style={{color:T.textFaintest,fontSize:fs(10)}}>{p.island}</span>
                    {p.sources&&p.sources.length>0&&(p.sources[0].url?<a href={p.sources[0].url} target="_blank" rel="noopener noreferrer" style={{color:T.textFaintest,fontSize:fs(9),border:"1px solid "+T.borderLight,padding:"1px 5px",textDecoration:"none"}}>{p.sources[0].label}</a>:<span style={{color:T.textFaintest,fontSize:fs(9),border:"1px solid "+T.borderLight,padding:"1px 5px"}}>{p.sources[0].label}</span>)}
                  </div>
                  <h2 style={{color:T.text,fontSize:fs(20),fontWeight:700,fontFamily:T.fontDisplay,margin:0,lineHeight:1.3}}>{p.name}</h2>
                </div>
                <button onClick={function(){setDetailParcel(null)}} style={{background:"none",border:"1px solid "+T.borderInput,color:T.textMuted,width:28,height:28,cursor:"pointer",fontSize:15,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>×</button>
              </div>
            </div>

            <div style={{padding:"20px 24px"}}>
              {/* Key stats grid */}
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:1,background:T.border,marginBottom:20}}>
                <div style={{background:T.bgAlt,padding:"12px 14px",textAlign:"center"}}>
                  <div className="section-label" style={{marginBottom:4}}>Acreage</div>
                  <div style={{color:T.text,fontSize:fs(18),fontWeight:700}}>{p.acres.toLocaleString()}</div>
                  {p.sources&&p.sources.length>0&&<div style={{fontSize:fs(8),marginTop:2}}>{p.sources[0].url?<a href={p.sources[0].url} target="_blank" rel="noopener noreferrer" className="src-link">per {p.sources[0].label}</a>:<span style={{color:T.textFaintest}}>per {p.sources[0].label}</span>}</div>}
                </div>
                <div style={{background:T.bgAlt,padding:"12px 14px",textAlign:"center"}}>
                  <div className="section-label" style={{marginBottom:4}}>Years Held</div>
                  <div style={{color:T.text,fontSize:fs(18),fontWeight:700}}>{res.years}</div>
                  <div style={{color:T.textFaintest,fontSize:fs(9)}}>{res.startYear}–{res.endYear}</div>
                </div>
                <div style={{background:T.bgAlt,padding:"12px 14px",textAlign:"center"}}>
                  <div className="section-label" style={{marginBottom:4}}>Estimated rent unpaid</div>
                  <div style={{color:T.accent,fontSize:fs(18),fontWeight:700}}>{fmt(res.total)}</div>
                  <div style={{color:T.textFaintest,fontSize:fs(9)}}>{fmtFull(res.annualBase)}/yr</div>
                </div>
              </div>

              {/* Computation / Math */}
              <div style={{marginBottom:16}}>
                <div className="section-label">Computation</div>
                <div className="mono-box">
                  <div className="formula-row">
                    <span className="formula-label">Annual base rent</span> = {p.acres.toLocaleString()} acres × ${rate.toLocaleString()}/ac/yr = <span className="formula-value">{fmtFull(res.annualBase)}/yr</span>
                  </div>
                  <div className="formula-row">
                    <span className="formula-label">Method</span> = {method==="simple"?"Constant 2025 dollars, no interest":method==="compound"?<span>Historic dollars (<a href="https://www.bls.gov/cpi/" target="_blank" rel="noopener noreferrer" className="src-link">BLS CPI-U</a>) with compound interest at {interest}% a year</span>:<span>Historic dollars (<a href="https://www.bls.gov/cpi/" target="_blank" rel="noopener noreferrer" className="src-link">BLS CPI-U</a>), no interest</span>}
                  </div>
                  <div className="formula-row">
                    <span className="formula-label">Period</span> = {res.startYear}–{res.endYear} ({res.years} years)
                  </div>
                  {method==="simple"&&<div className="formula-row">
                    <span className="formula-label">Total</span> = {fmtFull(res.annualBase)} × {res.years} yrs = <span className="formula-total">{fmtFull(res.total)}</span>
                  </div>}
                  {method==="compound"&&<div className="formula-row">
                    <span className="formula-label">Total</span> = {"Σ"} {fmtFull(res.annualBase)} × CPI(year)/CPI(2025) × (1 + {interest}%)<sup>{res.endYear-1} − year</sup> = <span className="formula-total">{fmtFull(res.total)}</span>
                  </div>}
                  {method==="cpi"&&<div className="formula-row">
                    <span className="formula-label">Total</span> = {"Σ"} {fmtFull(res.annualBase)} × <a href="https://www.bls.gov/cpi/" target="_blank" rel="noopener noreferrer" className="src-link">CPI(year)</a>/CPI(2025) = <span className="formula-total">{fmtFull(res.total)}</span>
                  </div>}
                  <div style={{color:T.textFaintest,fontSize:fs(9),marginTop:6}}>
                    Rate: {rateLabel}. {rateKey!=="custom"?BENCHMARKS[rateKey].source:""}
                  </div>
                </div>
              </div>

              {/* Acquisition */}
              <div style={{marginBottom:16}}>
                <div className="section-label">Acquisition</div>
                <div style={{color:T.text,fontSize:fs(12)}}>{linkifyText(p.acquisitionMethod)}</div>
                <div className="meta-text">Acquired {p.acquisitionYear} · Zoning: {p.zoning||"—"} · {p.cededLand!==false?"Crown or Government land":"Fee purchase, not counted by default"}{p.leaseEnd?" · Lease expires "+p.leaseEnd:""}{p.leaseCost!=null?" · Paid: $"+p.leaseCost:""}</div>
              </div>

              {/* Notes */}
              {p.notes&&<div style={{marginBottom:16}}>
                <div className="section-label">Notes</div>
                <div className="note-text">{linkifyText(p.notes)}</div>
              </div>}

              {/* CERCLA */}
              {p.cercla&&(function(){
                var nplLabel=p.cercla.npl===true?"SUPERFUND (NPL)":p.cercla.npl==="deleted"?"DELETED FROM NPL":"NOT ON NPL";
                return <div style={{marginBottom:16}}>
                  <div className="section-label">EPA / CERCLA Status</div>
                  <div className="detail-card">
                    <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6,flexWrap:"wrap"}}>
                      {icons.map(function(ic,ii){return <span key={ii} title={ic.label} style={{fontSize:fs(16),cursor:"help"}}>{ic.icon}</span>})}
                      <a href="https://www.epa.gov/superfund/superfund-national-priorities-list-npl" target="_blank" rel="noopener noreferrer" style={{fontSize:fs(10),fontWeight:700,color:nplColor,letterSpacing:"0.08em",textTransform:"uppercase",marginLeft:4}} className="src-link" title="National Priorities List — EPA's list of the most serious uncontrolled or abandoned hazardous waste sites">{nplLabel}</a>
                      {p.cercla.epaId&&<a href={p.cercla.url||"#"} target="_blank" rel="noopener noreferrer" className="src-link" style={{fontSize:fs(10),color:T.textFaintest,marginLeft:"auto"}}>EPA: {p.cercla.epaId}</a>}
                    </div>
                    {p.cercla.status&&<div className="note-text" style={{fontSize:fs(11),marginBottom:4}}>{p.cercla.status}</div>}
                    {p.cercla.nplNote&&<div style={{fontSize:fs(10),color:T.textFaintest,fontStyle:"italic",marginBottom:4}}>{p.cercla.nplNote}</div>}
                    {p.cercla.contaminants&&p.cercla.contaminants.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:4}}>
                      {p.cercla.contaminants.map(function(c,ci){return <span key={ci} className="tag" style={{color:T.textMuted}}>{c}</span>})}
                    </div>}
                    {p.cercla.url&&<a href={p.cercla.url} target="_blank" rel="noopener noreferrer" className="src-link" style={{fontSize:fs(10),display:"inline-block",marginTop:6}}>EPA record</a>}
                  </div>
                </div>
              })()}

              {/* Year-by-year breakdown */}
              <div style={{marginBottom:16}}>
                <div className="section-label">Year-by-Year Breakdown</div>
                <div style={{maxHeight:240,overflowY:"auto",background:T.bgExpand,border:"1px solid "+T.border}}>
                  <div style={{display:"grid",gridTemplateColumns:"70px 1fr 120px",padding:"6px 12px",color:T.textFaintest,borderBottom:"1px solid "+T.border,position:"sticky",top:0,background:T.bgExpand,fontSize:fs(9),textTransform:"uppercase",letterSpacing:"0.06em"}}><div>Year</div><div></div><div style={{textAlign:"right"}}>Annual Rent</div></div>
                  {res.breakdown.map(function(row){var mx=res.breakdown[res.breakdown.length-1]?res.breakdown[res.breakdown.length-1].rent:1;return <div key={row.year} style={{display:"grid",gridTemplateColumns:"70px 1fr 120px",padding:"3px 12px",borderBottom:"1px solid "+T.borderDark}}><div style={{color:T.textMuted,fontSize:fs(11)}}>{row.year}</div><div style={{position:"relative",height:8,marginTop:4}}><div style={{position:"absolute",left:0,top:0,height:8,background:T.barBg,width:Math.min(100,(row.rent/mx)*100)+"%"}}/></div><div style={{color:T.text,textAlign:"right",fontSize:fs(11)}}>{fmtFull(row.rent)}</div></div>})}
                </div>
              </div>

              {/* Sources */}
              {p.sources&&p.sources.length>0&&<div style={{marginBottom:16}}>
                <div className="section-label">Sources</div>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  {p.sources.map(function(src,si){return src.url?<a key={si} href={src.url} target="_blank" rel="noopener noreferrer" className="src-link" style={{fontSize:fs(10),lineHeight:1.5}}>{src.label}</a>:<span key={si} style={{fontSize:fs(10),color:T.textMuted,lineHeight:1.5}}>{src.label}</span>})}
                </div>
              </div>}

              {/* Prev / Next navigation */}
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",borderTop:"1px solid "+T.border,paddingTop:12,marginTop:8}}>
                {prevP?<button onClick={function(){setDetailParcel(prevP.id)}} style={{background:"none",border:"1px solid "+T.borderLight,color:T.textMuted,padding:"4px 10px",fontSize:fs(9),cursor:"pointer",fontFamily:T.fontMono}}>← {prevP.name.length>30?prevP.name.substring(0,30)+"…":prevP.name}</button>:<div/>}
                <button onClick={function(){setDetailParcel(null);setShowTreemap(true)}} style={{background:"none",border:"1px solid "+T.borderLight,color:T.textFaint,padding:"4px 10px",fontSize:fs(9),cursor:"pointer",fontFamily:T.fontMono}}>Back to Map</button>
                {nextP?<button onClick={function(){setDetailParcel(nextP.id)}} style={{background:"none",border:"1px solid "+T.borderLight,color:T.textMuted,padding:"4px 10px",fontSize:fs(9),cursor:"pointer",fontFamily:T.fontMono}}>{nextP.name.length>30?nextP.name.substring(0,30)+"…":nextP.name} →</button>:<div/>}
              </div>
            </div>
          </div>
        </div>
      })()}
    </div>
  );
}
