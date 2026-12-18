import * as T from "three";import{OrbitControls}from"three/addons/controls/OrbitControls.js";
const $=id=>document.getElementById(id),canvas=$("view"),stage=$("stage");let renderer,scene,camera,controls,root,parts={},mode="solid",exploded=false,sectionActive=false;const L=7.2,R=1.65;let autoRotate=true;const sectionPlane=new T.Plane(new T.Vector3(1,0,0),0);
const M={steel:new T.MeshStandardMaterial({color:0xc8d0d5,metalness:.58,roughness:.32}),dark:new T.MeshStandardMaterial({color:0x465159,metalness:.55,roughness:.42}),glass:new T.MeshPhysicalMaterial({color:0xa9c4cf,roughness:.24,metalness:0,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:true,depthTest:true}),core:new T.MeshStandardMaterial({color:0x6f9695,emissive:0x1a4038,emissiveIntensity:0.25,metalness:.18,roughness:.42,side:T.DoubleSide}),seal:new T.MeshStandardMaterial({color:0x252c31,roughness:.8}),accent:new T.MeshStandardMaterial({color:0x9aa8ad,emissive:0x000000,emissiveIntensity:0}),flow:new T.PointsMaterial({color:0x8de5d0,size:.048,transparent:true,opacity:.72,depthWrite:false,sizeAttenuation:true}),react:new T.PointsMaterial({color:0xffb070,size:.06,transparent:true,opacity:.85,depthWrite:false,sizeAttenuation:true,blending:T.AdditiveBlending})};
function add(n,o){o.traverse(x=>x.userData.part=n);(parts[n]||(parts[n]=new T.Group())).add(o)}
function box(n,geo,mat,p,r){const o=new T.Mesh(geo,mat);o.position.set(...p);if(r)o.rotation.set(...r);add(n,o);return o}
function cyl(n,rad1,rad2,h,mat,p,r){return box(n,new T.CylinderGeometry(rad1,rad2,h,24),mat,p,r)}
function torus(n,rad,t,mat,p,r){return box(n,new T.TorusGeometry(rad,t,8,32),mat,p,r)}
function gy(x,y,z){return Math.sin(x)*Math.cos(y)+Math.sin(y)*Math.cos(z)+Math.sin(z)*Math.cos(x)}

function buildGyroidMesh(res,cells,th){
  const nx=res*2, ny=res, nz=res;
  const sx=5.36, sy=2.12, sz=2.12;
  const kx=2*Math.PI*cells/sx, ky=kx, kz=kx;
  const idx=(i,j,k)=>i+(nx+1)*(j+(ny+1)*k);
  const field=new Float32Array((nx+1)*(ny+1)*(nz+1));
  for(let k=0;k<=nz;k++){
    const z=(k/nz-0.5)*sz;
    for(let j=0;j<=ny;j++){
      const y=(j/ny-0.5)*sy;
      for(let i=0;i<=nx;i++){
        const x=(i/nx-0.5)*sx;
        field[idx(i,j,k)]=gy(x*kx,y*ky,z*kz);
      }
    }
  }
  const tets=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
  const co=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
  const px=new Float32Array(8), py=new Float32Array(8), pz=new Float32Array(8), pv=new Float32Array(8);
  const halfL=sx*0.5-0.02;
  const radMax=1.08;
  const verts=[];

  for(const iso of [-th, th]){
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      let allIn=true, allOut=true;
      for(let c=0;c<8;c++){
        const ci=co[c];
        px[c]=(i+ci[0])/nx*sx - sx/2;
        py[c]=(j+ci[1])/ny*sy - sy/2;
        pz[c]=(k+ci[2])/nz*sz - sz/2;
        pv[c]=field[idx(i+ci[0],j+ci[1],k+ci[2])];
        if(pv[c]<iso) allOut=false; else allIn=false;
      }
      if(allIn||allOut) continue;

      for(let t=0;t<6;t++){
        const tet=tets[t];
        const ins=[], outs=[];
        for(let q=0;q<4;q++){
          const id=tet[q];
          if(pv[id]<iso) ins.push(id); else outs.push(id);
        }
        if(!ins.length||!outs.length) continue;

        const pts=[];
        for(let a=0;a<ins.length;a++)for(let b=0;b<outs.length;b++){
          const ia=ins[a], ib=outs[b];
          const va=pv[ia], vb=pv[ib];
          const tt=(iso-va)/(vb-va||1e-12);
          pts.push([
            px[ia]+(px[ib]-px[ia])*tt,
            py[ia]+(py[ib]-py[ia])*tt,
            pz[ia]+(pz[ib]-pz[ia])*tt
          ]);
        }
        const uniq=[];
        for(let p=0;p<pts.length;p++){
          let keep=true;
          for(let u=0;u<uniq.length;u++){
            const dx=pts[p][0]-uniq[u][0], dy=pts[p][1]-uniq[u][1], dz=pts[p][2]-uniq[u][2];
            if(dx*dx+dy*dy+dz*dz<1e-10){keep=false;break;}
          }
          if(keep) uniq.push(pts[p]);
        }
        if(uniq.length<3) continue;

        for(let z=1;z<uniq.length-1;z++){
          const a=uniq[0], b=uniq[z], c=uniq[z+1];
          const mx=(a[0]+b[0]+c[0])/3;
          const my=(a[1]+b[1]+c[1])/3;
          const mz=(a[2]+b[2]+c[2])/3;
          if(Math.abs(mx)>halfL) continue;
          if(my*my+mz*mz > radMax*radMax) continue;
          verts.push(a[0],a[1],a[2], b[0],b[1],b[2], c[0],c[1],c[2]);
        }
      }
    }
  }

  const pos=[], indices=[], lookup=new Map();
  function vertex(x,y,z){
    const key=Math.round(x*8000)+","+Math.round(y*8000)+","+Math.round(z*8000);
    if(lookup.has(key)) return lookup.get(key);
    const id=pos.length/3;
    pos.push(x,y,z);
    lookup.set(key,id);
    return id;
  }
  for(let i=0;i<verts.length;i+=9){
    const ia=vertex(verts[i],verts[i+1],verts[i+2]);
    const ib=vertex(verts[i+3],verts[i+4],verts[i+5]);
    const ic=vertex(verts[i+6],verts[i+7],verts[i+8]);
    if(ia!==ib && ib!==ic && ic!==ia) indices.push(ia,ib,ic);
  }

  const geo=new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildCore(){
  if(parts.core){root.remove(parts.core);parts.core.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
  const res=Number($("res").value)||12;
  const cells=Number($("cells").value)||2;
  const th=Number($("band").value)||0.28;
  const loadEl=$("loading");
  if(loadEl){
    loadEl.style.display="flex";
    loadEl.innerHTML='<div><div class="spinner"></div>Building gyroid mesh…<p class="note">Fast mesh · usually under 3 s on phones</p></div>';
  }
  setTimeout(function(){
    const t0=performance.now();
    const geo=buildGyroidMesh(res,cells,th);
    const grp=new T.Group();
    grp.userData.part="core";
    grp.add(new T.Mesh(geo,M.core));
    for(const x of [-2.66,2.66]){
      const ring=new T.Mesh(new T.TorusGeometry(.99,.045,8,32),M.steel);
      ring.rotation.y=Math.PI/2;ring.position.set(x,0,0);ring.userData.part="core";grp.add(ring);
      const inner=new T.Mesh(new T.TorusGeometry(.91,.018,6,24),M.dark);
      inner.rotation.y=Math.PI/2;inner.position.set(x,0,0);inner.userData.part="core";grp.add(inner);
    }
    parts.core=grp;if(root)root.add(grp);
    if(loadEl)loadEl.style.display="none";
    const ms=Math.round(performance.now()-t0);
    if(typeof toast==="function")toast("Gyroid ready · "+ms+" ms · res "+res+"³");
    applyMode(mode);
    if(exploded)explode(true);
  },30);
}

function assembly(){root=new T.Group();scene.add(root);parts={};
 const wall=.085,outer=new T.CylinderGeometry(R,R,L,48,1,true),inner=new T.CylinderGeometry(R-wall,R-wall,L,48,1,true);
 box("chamber",outer,M.glass,[0,0,0],[0,0,Math.PI/2]);
 box("chamber",inner,M.glass,[0,0,0],[0,0,Math.PI/2]);
 for(const x of [-L/2,L/2]){const rim=new T.Mesh(new T.RingGeometry(R-wall,R,48),M.glass);rim.rotation.y=Math.PI/2;rim.position.x=x;add("chamber",rim);}
 for(const s of [-1,1]){const x=s*(L/2);torus("housing",R,.09,M.steel,[x-s*.05,0,0],[0,Math.PI/2,0]);cyl("housing",R+.12,R+.12,.18,M.steel,[x+s*.12,0,0],[0,0,Math.PI/2]);torus("seals",R+.14,.05,M.dark,[x+s*.23,0,0],[0,Math.PI/2,0]);cyl("ports",.32,.32,.4,M.dark,[x+s*.42,0,0],[0,0,Math.PI/2]);cyl("ports",.22,.22,.55,M.steel,[x+s*.83,0,0],[0,0,Math.PI/2]);torus("ports",.25,.035,M.accent,[x+s*.65,0,0],[0,Math.PI/2,0]);for(let j=0;j<6;j++){const a=j*Math.PI/3;cyl("seals",.045,.045,.12,M.dark,[x+s*.12,Math.cos(a)*(R+.1),Math.sin(a)*(R+.1)],[0,0,Math.PI/2]);}}
 for(const x of [-1.65,0,1.65]){cyl("sensors",.23,.26,.20,M.dark,[x,1.58,0]);cyl("sensors",.15,.15,.20,M.steel,[x,1.77,0]);cyl("sensors",.085,.085,.025,M.accent,[x,1.88,0]);torus("seals",.18,.022,M.seal,[x,1.67,0]);}
 for(const x of [-2.35,2.35]){box("housing",new T.BoxGeometry(.85,.16,1.5),M.dark,[x,-1.85,0]);box("housing",new T.BoxGeometry(.5,.5,.6),M.steel,[x,-1.55,0]);}
 buildCore();
const NFLOW=120;
const flowPos=new Float32Array(NFLOW*3);
const flowVel=new Float32Array(NFLOW);
const flowPhase=new Float32Array(NFLOW);
for(let i=0;i<NFLOW;i++){
  const t=i/NFLOW;
  flowPos[3*i]=(t-0.5)*L*0.92;
  const r=0.25+0.55*Math.random();
  const a=Math.random()*Math.PI*2;
  flowPos[3*i+1]=Math.sin(a)*r;
  flowPos[3*i+2]=Math.cos(a)*r;
  flowVel[i]=0.6+Math.random()*0.9;
  flowPhase[i]=Math.random()*Math.PI*2;
}
const flowGeo=new T.BufferGeometry();
flowGeo.setAttribute("position",new T.BufferAttribute(flowPos,3));
const flowPoints=new T.Points(flowGeo,M.flow);
add("flow",flowPoints);
window.__flow={pos:flowPos,vel:flowVel,phase:flowPhase,geo:flowGeo,points:flowPoints,N:NFLOW};

const NREACT=40;
const reactPos=new Float32Array(NREACT*3);
const reactLife=new Float32Array(NREACT);
const reactSize=new Float32Array(NREACT);
for(let i=0;i<NREACT;i++){
  reactPos[3*i]=(Math.random()-0.5)*4.8;
  const r=0.15+Math.random()*0.7;
  const a=Math.random()*Math.PI*2;
  reactPos[3*i+1]=Math.sin(a)*r;
  reactPos[3*i+2]=Math.cos(a)*r;
  reactLife[i]=Math.random();
  reactSize[i]=0.4+Math.random()*0.8;
}
const reactGeo=new T.BufferGeometry();
reactGeo.setAttribute("position",new T.BufferAttribute(reactPos,3));
const reactPoints=new T.Points(reactGeo,M.react);
add("react",reactPoints);
window.__react={pos:reactPos,life:reactLife,size:reactSize,geo:reactGeo,points:reactPoints,N:NREACT};
Object.values(parts).forEach(g=>root.add(g));
}

function addPartLabels(){const labels=new T.Group();labels.name="Component callouts";const defs=[["OUTLET PORT",[-4.45,0,0],[-4.35,1.95,0]],["END CAP / FLANGE",[-3.65,1.45,0],[-3.3,2.45,0]],["CULTURE CHAMBER",[0,1.62,0],[0,2.65,0]],["SENSOR DOCKS",[0,1.9,0],[1.45,2.8,0]],["GYROID SCAFFOLD",[0,0,0],[1.65,-2.45,0]],["INLET PORT",[4.45,0,0],[4.25,1.95,0]],["MOUNTING FOOT",[-2.35,-1.85,0],[-3.05,-2.7,0]],["SEAL / CLAMP",[3.6,1.55,0],[3.35,2.65,0]]];for(const def of defs){const name=def[0],from=def[1],to=def[2];const cv=document.createElement("canvas");cv.width=512;cv.height=96;const ctx=cv.getContext("2d");ctx.fillStyle="#f1f2f0";ctx.fillRect(0,0,512,96);ctx.strokeStyle="#59646a";ctx.lineWidth=3;ctx.strokeRect(2,2,508,92);ctx.fillStyle="#202629";ctx.font="bold 30px Arial";ctx.fillText(name,18,59);const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;const mat=new T.SpriteMaterial({map:tex,transparent:false,depthTest:false});const sp=new T.Sprite(mat);sp.position.set(to[0],to[1],to[2]);sp.scale.set(1.72,.32,1);sp.renderOrder=10;labels.add(sp);const pts=[new T.Vector3(from[0],from[1],from[2]),new T.Vector3(to[0],to[1]-.18,to[2])];const geo=new T.BufferGeometry().setFromPoints(pts);const line=new T.Line(geo,new T.LineBasicMaterial({color:0xc3c8c8,depthTest:false}));line.renderOrder=9;labels.add(line)}scene.add(labels);return labels}
function toast(s){$("toast").textContent=s;$("toast").style.display="block";setTimeout(function(){$("toast").style.display="none"},2200)}
function focus(){const box=new T.Box3().setFromObject(root);const c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3());const d=Math.max(s.x,s.y,s.z)*1.4;camera.position.set(c.x+d*.7,c.y+d*.35,c.z+d*.7);controls.target.copy(c);controls.update()}
function explode(force){exploded=force!==undefined?force:!exploded;$("explode").textContent=exploded?"Restore":"Explode";const off=exploded?1.15:0;if(parts.housing)parts.housing.position.y=-off*.4;if(parts.chamber)parts.chamber.position.y=0;if(parts.core)parts.core.position.y=off*.25;if(parts.ports)parts.ports.position.x=off*.6;if(parts.sensors)parts.sensors.position.y=off*.55;if(parts.seals)parts.seals.position.y=off*.15}
function applyMode(m){mode=m;["solid","wire","xray","coreonly"].forEach(function(id){$(id).classList.toggle("active",id===(m==="core"?"coreonly":m))});const show=function(n,v){if(parts[n])parts[n].visible=v};const isCore=m==="core";show("housing",!isCore);show("chamber",!isCore);show("ports",!isCore);show("sensors",!isCore);show("seals",!isCore);show("core",true);show("flow",!isCore);show("react",!isCore);M.glass.opacity=(m==="xray"?0.12:Number($("opacity").value)/100);M.glass.transparent=true;M.core.wireframe=m==="wire";M.core.opacity=(m==="xray"?0.35:1);M.core.transparent=m==="xray";renderer.localClippingEnabled=sectionActive;}
function calc(){const Q=Number($("q").value)*1e-6/60,D=Number($("d").value)/1000,Lref=Number($("l").value)/1000,rho=Number($("rho").value),mu=Number($("mu").value)*1e-3;const A=Math.PI*D*D/4,v=Q/A,Re=rho*v*D/mu,t=A*Lref/Q,dp=128*mu*Lref*Q/(Math.PI*D*D*D*D);$("vel").textContent=v.toFixed(4);$("re").textContent=Math.round(Re);$("rt").textContent=t.toFixed(2)+" s";$("dp").textContent=dp.toFixed(2);const ctx=$("chart").getContext("2d"),w=$("chart").width,h=$("chart").height;ctx.clearRect(0,0,w,h);ctx.strokeStyle="#31434e";ctx.beginPath();ctx.moveTo(40,10);ctx.lineTo(40,h-30);ctx.lineTo(w-10,h-30);ctx.stroke();const q=Number($("q").value);const arr=[];for(let i=0;i<=50;i++){const flow=Math.max(.1,q*2)*i/50;arr.push(128*mu*Lref*(flow*1e-6/60)/(Math.PI*D*D*D*D))}const mx=Math.max.apply(null,arr.concat([1e-9]));ctx.strokeStyle="#7fffe0";ctx.beginPath();for(let i=0;i<arr.length;i++){const x=40+(w-50)*i/50,y=h-30-(h-50)*arr[i]/mx;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();ctx.fillStyle="#aab6bd";ctx.font="12px monospace";ctx.fillText("ΔP (Pa)",7,14);ctx.fillText("Flow (mL/min)",w-130,h-5)}
try{
renderer=new T.WebGLRenderer({canvas:canvas,antialias:true,alpha:false});renderer.setClearColor(0x111416);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.localClippingEnabled=false;scene=new T.Scene();camera=new T.PerspectiveCamera(42,1,.1,100);camera.position.set(4.2,2.1,5.4);controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.07;controls.autoRotate=autoRotate;controls.autoRotateSpeed=.6;controls.target.set(0,0,0);const amb=new T.AmbientLight(0xb0c0c8,.55);scene.add(amb);const d1=new T.DirectionalLight(0xffffff,1.05);d1.position.set(4,6,3);scene.add(d1);const d2=new T.DirectionalLight(0x88a0b0,.45);d2.position.set(-3,2,-4);scene.add(d2);assembly();addPartLabels();$("status").textContent="WEBGL READY · LOCAL CALCULATIONS";$("dot").style.background="#7fffe0";focus();calc();
$("focus").onclick=focus;$("autorotate").onclick=function(){autoRotate=!autoRotate;controls.autoRotate=autoRotate;$("autorotate").textContent="Auto-rotate: "+(autoRotate?"on":"off");$("autorotate").classList.toggle("active",autoRotate)};$("reset").onclick=function(){controls.reset();focus()};$("explode").onclick=function(){explode()};$("xr").onclick=function(){applyMode(mode==="xray"?"solid":"xray")};$("full").onclick=function(){if(!document.fullscreenElement){if(stage.requestFullscreen)stage.requestFullscreen();}else{if(document.exitFullscreen)document.exitFullscreen();}};$("solid").onclick=function(){applyMode("solid")};$("wire").onclick=function(){applyMode("wire")};$("xray").onclick=function(){applyMode("xray")};$("coreonly").onclick=function(){applyMode("core")};$("sectioncut").onclick=function(){sectionActive=!sectionActive;M.core.clippingPlanes=sectionActive?[sectionPlane]:[];M.core.clipShadows=sectionActive;$("sectioncut").classList.toggle("active",sectionActive);$("sectioncut").textContent=sectionActive?"Section cut: on":"Section cut";toast(sectionActive?"Gyroid clipping section enabled · no cut-face cap":"Gyroid section restored")};
window.addEventListener("keydown",function(e){if(["INPUT","SELECT"].indexOf(document.activeElement.tagName)>=0)return;const m={"1":"solid","2":"wire","3":"xray","4":"core"};if(m[e.key])applyMode(m[e.key]);if(e.key.toLowerCase()==="f")focus();if(e.key==="Escape"&&exploded)explode(false)});
document.querySelectorAll("[data-part]").forEach(function(el){el.onchange=function(){if(parts[el.dataset.part])parts[el.dataset.part].visible=el.checked&&(mode!=="core"||el.dataset.part==="core")}});
$("opacity").oninput=function(){$("opval").textContent=$("opacity").value+"%";M.glass.opacity=Number($("opacity").value)/100};
["cells","band","res"].forEach(function(id){$(id).addEventListener("change",function(){if(id==="cells")$("cellval").textContent=$("cells").value;if(id==="band")$("bandval").textContent=Number($("band").value).toFixed(2);buildCore();})});
["q","d","l","rho","mu"].forEach(function(id){$(id).addEventListener("input",calc)});const ro=new ResizeObserver(function(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(w,h,false)});ro.observe(stage);
const ray=new T.Raycaster(),ptr=new T.Vector2();canvas.addEventListener("dblclick",function(e){ptr.x=e.offsetX/canvas.clientWidth*2-1;ptr.y=-(e.offsetY/canvas.clientHeight)*2+1;ray.setFromCamera(ptr,camera);const objs=[];Object.values(parts).forEach(function(g){g.traverse(function(o){if(o.isMesh&&o.visible)objs.push(o)})});const hit=ray.intersectObjects(objs)[0];if(hit)toast("Component: "+(hit.object.userData.part||"assembly").toUpperCase()+" · double-click inspection")});
function animate(){
  requestAnimationFrame(animate);
  const t=performance.now()*0.001;
  var qEl=$("q"); var q=Number(qEl&&qEl.value)||100;
  if(M.core){M.core.emissiveIntensity=0.18+0.14*Math.sin(t*1.4);}
  if(window.__flow){
    var f=window.__flow, pos=f.pos, vel=f.vel, phase=f.phase, geo=f.geo, N=f.N;
    const speed=0.0045*(0.4+Math.min(q,800)/400);
    const half=L*0.46;
    for(let i=0;i<N;i++){
      pos[3*i]+=speed*vel[i];
      if(pos[3*i]>half){
        pos[3*i]-=2*half;
        const r=0.22+0.58*Math.random();
        const a=Math.random()*Math.PI*2;
        pos[3*i+1]=Math.sin(a)*r;
        pos[3*i+2]=Math.cos(a)*r;
      }
      const ph=phase[i]+t*0.7;
      pos[3*i+1]+=Math.sin(ph)*0.0018;
      pos[3*i+2]+=Math.cos(ph*1.13)*0.0018;
    }
    geo.attributes.position.needsUpdate=true;
  }
  if(window.__react){
    var r=window.__react, pos=r.pos, life=r.life, size=r.size, geo=r.geo, N=r.N;
    const reactRate=0.012*(0.5+Math.min(q,600)/500);
    for(let i=0;i<N;i++){
      life[i]+=reactRate*size[i];
      if(life[i]>1){
        life[i]=0;
        pos[3*i]=(Math.random()-0.5)*4.6;
        const rr=0.12+Math.random()*0.75;
        const a=Math.random()*Math.PI*2;
        pos[3*i+1]=Math.sin(a)*rr*(0.7+0.3*Math.random());
        pos[3*i+2]=Math.cos(a)*rr*(0.7+0.3*Math.random());
        size[i]=0.35+Math.random()*0.9;
      }
      pos[3*i]+=0.0012;
    }
    geo.attributes.position.needsUpdate=true;
    M.react.size=0.045+0.035*Math.sin(t*3.2);
    M.react.opacity=0.55+0.35*(0.5+0.5*Math.sin(t*2.1));
  }
  controls.update();
  renderer.render(scene,camera);
}
animate();
}catch(e){console.error(e);$("loading").innerHTML='<div class="error"><b>3D renderer could not start.</b><p>Enable WebGL or try an updated browser.</p><small>'+String(e.message||e).replace(/[<>&]/g,"")+'</small></div>';$("status").textContent="RENDERER ERROR";$("dot").style.background="#d98f7e"}
