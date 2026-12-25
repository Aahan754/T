(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const canvas = $("#cad-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const STORE = "t_cad_project_v1";
  const state = { parts: [], selected: null, yaw: -.65, pitch: .62, zoom: 1, dragging: false, px: 0, py: 0 };
  let serial = 1;
  const defaults = {
    box: { width: 40, depth: 30, height: 20 },
    cylinder: { width: 30, depth: 30, height: 25 },
    sphere: { width: 30, depth: 30, height: 30 },
    extruded_rectangle: { width: 40, depth: 30, height: 20 },
    extruded_circle: { width: 30, depth: 30, height: 20 }
  };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[c]);
  const part = () => state.parts.find(p => p.id === state.selected) || null;
  const nextPartId = () => { let id; do { id = "part-" + serial++; } while (state.parts.some(p => p.id === id)); return id; };
  const partLabel = (type) => ({ extruded_rectangle: "Extruded Rectangle", extruded_circle: "Extruded Circle" }[type] || type[0].toUpperCase()+type.slice(1));
  const status = (s) => { $("#cad-view-status").textContent = s; };
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a"); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function add(type) {
    if (!defaults[type]) return;
    const p = { id: nextPartId(), type, name: partLabel(type)+" "+(state.parts.filter(x=>x.type===type).length+1),
      ...defaults[type], x: state.parts.length*8, y: 0, z: 0, rx: 0, ry: 0, rz: 0, segments: 32 };
    state.parts.push(p); state.selected = p.id; tree(); properties(); draw(); status("Modified · unsaved changes");
  }
  function tree() {
    $("#cad-object-list").innerHTML = state.parts.length ? state.parts.map(p =>
      '<button class="cad-object '+(p.id===state.selected?"active":"")+'" data-cad-select="'+esc(p.id)+'"><span>'+
      (p.type==="box"?"▰":p.type==="cylinder"?"◉":p.type==="extruded_rectangle"?"▱":p.type==="extruded_circle"?"◯":"●")+'</span><span>'+esc(p.name)+'</span></button>').join("") :
      '<div class="empty">No parts yet. Add a primitive above.</div>';
    $("#cad-part-count").textContent = state.parts.length+" PART"+(state.parts.length===1?"":"S");
    $("#cad-delete").disabled = !part();
    $("#cad-selection-label").textContent = part()?.name || "No selection";
  }
  function input(label,key,value,step="1",min=null,max=null,full=false) {
    return '<label class="cad-field '+(full?"full":"")+'">'+label+'<input type="number" data-cad-prop="'+key+'" value="'+Number(value)+'" step="'+step+'"'+
      (min===null?"":' min="'+min+'"')+(max===null?"":' max="'+max+'"')+'></label>';
  }
  function properties() {
    const p=part(), host=$("#cad-properties-content");
    if(!p){host.innerHTML='<div class="empty">Select or add a part to edit its parameters.</div>';return;}
    host.innerHTML =
      '<div class="cad-field-group"><h4>IDENTITY</h4><label class="cad-field full">Part name<input type="text" data-cad-name maxlength="48" value="'+esc(p.name)+'"></label></div>'+
      '<div class="cad-field-group"><h4>SIZE / MM</h4><div class="cad-field-grid">'+
      input(p.type==="box"?"Width X":p.type==="extruded_circle"?"Diameter":"Diameter X","width",p.width,"0.5",.5,10000)+
      (p.type==="extruded_circle"?"":input(p.type==="box"?"Depth Y":"Diameter Y","depth",p.depth,"0.5",.5,10000))+
      input("Height Z","height",p.height,"0.5",.5,10000)+
      (p.type==="sphere"?"":input("Segments","segments",p.segments,"1",8,128))+'</div></div>'+
      '<div class="cad-field-group"><h4>POSITION / MM</h4><div class="cad-field-grid">'+
      input("X","x",p.x,"0.5")+input("Y","y",p.y,"0.5")+input("Z","z",p.z,"0.5")+'</div></div>'+
      '<div class="cad-field-group"><h4>ROTATION / DEG</h4><div class="cad-field-grid">'+
      input("X","rx",p.rx)+input("Y","ry",p.ry)+input("Z","rz",p.rz)+'</div></div>';
  }
  function transform(v,p) {
    let [x,y,z]=v, a=p.rx*Math.PI/180,b=p.ry*Math.PI/180,c=p.rz*Math.PI/180;
    let yy=y*Math.cos(a)-z*Math.sin(a), zz=y*Math.sin(a)+z*Math.cos(a); y=yy;z=zz;
    let xx=x*Math.cos(b)+z*Math.sin(b);zz=-x*Math.sin(b)+z*Math.cos(b);x=xx;z=zz;
    xx=x*Math.cos(c)-y*Math.sin(c);yy=x*Math.sin(c)+y*Math.cos(c);
    return [xx+p.x,yy+p.y,z+p.z];
  }
  function mesh(p) {
    const v=[],f=[],V=(x,y,z)=>(v.push([x,y,z]),v.length-1),T=(a,b,c)=>f.push([a,b,c]);
    if(p.type==="box" || p.type==="extruded_rectangle"){
      const x=p.width/2,y=p.depth/2,z=p.height/2;
      const q=[V(-x,-y,-z),V(x,-y,-z),V(x,y,-z),V(-x,y,-z),V(-x,-y,z),V(x,-y,z),V(x,y,z),V(-x,y,z)];
      [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].forEach(t=>T(q[t[0]],q[t[1]],q[t[2]]));
    } else if(p.type==="cylinder" || p.type==="extruded_circle"){
      const n=Math.max(8,Math.min(128,Math.round(p.segments||32))),r=p.width/2,s=p.depth/2,z=p.height/2,lo=[],hi=[];
      for(let i=0;i<n;i++){const a=i*2*Math.PI/n;lo.push(V(Math.cos(a)*r,Math.sin(a)*s,-z));hi.push(V(Math.cos(a)*r,Math.sin(a)*s,z));}
      const cb=V(0,0,-z),ct=V(0,0,z);
      for(let i=0;i<n;i++){const j=(i+1)%n;T(cb,lo[j],lo[i]);T(ct,hi[i],hi[j]);T(lo[i],lo[j],hi[j]);T(lo[i],hi[j],hi[i]);}
    } else {
      const lat=12,lon=24,rows=[],rx=p.width/2,ry=p.depth/2,rz=p.height/2;
      for(let i=0;i<=lat;i++){const phi=Math.PI*i/lat,row=[];for(let j=0;j<=lon;j++){const theta=2*Math.PI*j/lon;row.push(V(rx*Math.sin(phi)*Math.cos(theta),ry*Math.sin(phi)*Math.sin(theta),rz*Math.cos(phi)));}rows.push(row);}
      for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){const a=rows[i][j],b=rows[i+1][j],c=rows[i+1][j+1],d=rows[i][j+1];if(i!==0)T(a,b,d);if(i!==lat-1)T(b,c,d);}
    }
    return { v:v.map(x=>transform(x,p)), f };
  }
  function camera(p,w,h,scale) {
    const cy=Math.cos(state.yaw),sy=Math.sin(state.yaw),cp=Math.cos(state.pitch),sp=Math.sin(state.pitch);
    const x=p[0]*cy-p[1]*sy,y=p[0]*sy+p[1]*cy,z=p[2],vertical=y*cp-z*sp;
    return {x:w/2+x*scale,y:h/2-vertical*scale,d:y*sp+z*cp};
  }
  function draw() {
    const r=canvas.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height),dpr=window.devicePixelRatio||1;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const scale=3.2*Math.max(.35,Math.min(1,Math.min(w,h)/560))*state.zoom;
    const grid=20,range=10;
    for(let i=-range;i<=range;i++){
      for(const axis of [0,1]){
        const a=axis===0?[-range*grid,i*grid,0]:[i*grid,-range*grid,0];
        const b=axis===0?[range*grid,i*grid,0]:[i*grid,range*grid,0];
        const pa=camera(a,w,h,scale),pb=camera(b,w,h,scale);
        ctx.beginPath();ctx.moveTo(pa.x,pa.y);ctx.lineTo(pb.x,pb.y);
        ctx.strokeStyle=i===0?(axis===0?"rgba(62,190,226,.5)":"rgba(160,132,255,.45)"):"rgba(91,126,158,.13)";ctx.lineWidth=1;ctx.stroke();
      }
    }
    const faces=[];
    for(const p of state.parts){const m=mesh(p);for(const f of m.f){const pts=f.map(i=>camera(m.v[i],w,h,scale));
      const ax=pts[1].x-pts[0].x,ay=pts[1].y-pts[0].y,bx=pts[2].x-pts[0].x,by=pts[2].y-pts[0].y,area=ax*by-ay*bx;
      if(area<0)faces.push({pts,d:(pts[0].d+pts[1].d+pts[2].d)/3,selected:p.id===state.selected,area});
    }}
    faces.sort((a,b)=>b.d-a.d);
    for(const face of faces){const p=face.pts;ctx.beginPath();ctx.moveTo(p[0].x,p[0].y);ctx.lineTo(p[1].x,p[1].y);ctx.lineTo(p[2].x,p[2].y);ctx.closePath();
      const shade=Math.min(.7,.25+Math.abs(face.area)/(Math.abs(face.area)+700));
      ctx.fillStyle=face.selected?"rgba(67,174,220,"+shade+")":"rgba(89,126,157,"+(shade*.75)+")";
      ctx.fill();ctx.strokeStyle=face.selected?"rgba(133,225,255,.8)":"rgba(142,176,205,.25)";ctx.lineWidth=face.selected?1.1:.6;ctx.stroke();
    }
    if(!state.parts.length){ctx.fillStyle="#7f94aa";ctx.font="12px system-ui";ctx.textAlign="center";ctx.fillText("Add a primitive to start modeling",w/2,h/2);ctx.textAlign="left";}
  }
  function scad() {
    const out=["// T JARVIS CAD export","// Units: millimeters","$fn = 48;",""];
    for(const p of state.parts){
      const shape=(p.type==="box" || p.type==="extruded_rectangle")?"cube(["+[p.width,p.depth,p.height].join(", ")+ "], center=true);":
        (p.type==="cylinder" || p.type==="extruded_circle")?"scale(["+(p.width/p.depth).toFixed(6)+", 1, 1]) cylinder(h="+p.height+", d="+p.depth+", center=true);":
        "scale(["+(p.width/p.height).toFixed(6)+", "+(p.depth/p.height).toFixed(6)+", 1]) sphere(d="+p.height+");";
      out.push("// "+p.name,"translate(["+[p.x,p.y,p.z].join(", ")+"]) rotate(["+[p.rx,p.ry,p.rz].join(", ")+"]) { "+shape+" }","");
    }
    download("t-cad-model.scad",out.join("\n"),"text/plain");
  }
  function stl() {
    const tris=[];for(const p of state.parts){const m=mesh(p);for(const f of m.f)tris.push(f.map(i=>m.v[i]));}
    if(!tris.length){alert("Add a part before exporting STL.");return;}
    const out=["solid t_jarvis_cad"];
    for(const t of tris){const a=t[0],b=t[1],c=t[2],u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
      let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n)||1;n=n.map(x=>x/len);
      out.push(" facet normal "+n.join(" "),"  outer loop");for(const p of t)out.push("   vertex "+p.join(" "));out.push("  endloop"," endfacet");
    }
    out.push("endsolid t_jarvis_cad");download("t-cad-model.stl",out.join("\n"),"model/stl");
  }
  function freecadMacro() {
    if (!state.parts.length) { alert("Add at least one part before exporting a FreeCAD macro."); return; }
    const parts = state.parts.map(p => ({
      id: p.id, name: p.name, type: p.type, width: p.width, depth: p.depth, height: p.height,
      x: p.x, y: p.y, z: p.z, rx: p.rx, ry: p.ry, rz: p.rz
    }));
    const encoded = JSON.stringify(JSON.stringify(parts));
    const macro = [
      "# T JARVIS — FreeCAD native export macro",
      "# Opens native PartDesign-compatible solid features and exports FCStd, STEP and STL.",
      "import json, os",
      "import FreeCAD as App",
      "import FreeCADGui as Gui",
      "import Part, Mesh, Sketcher",
      "from FreeCAD import Vector, Matrix, Placement, Rotation",
      "try:",
      "    from PySide6.QtWidgets import QFileDialog",
      "except ImportError:",
      "    from PySide.QtGui import QFileDialog",
      "parts = json.loads(" + encoded + ")",
      "folder = QFileDialog.getExistingDirectory(Gui.getMainWindow(), 'Choose output folder for JARVIS CAD exports')",
      "if folder:",
      "    doc = App.newDocument('JarvisCAD')",
      "    features = []",
      "    for p in parts:",
      "        w, d, h = float(p['width']), float(p['depth']), float(p['height'])",
      "        if p['type'] == 'extruded_rectangle' or p['type'] == 'extruded_circle':",
      "            sketch = doc.addObject('Sketcher::SketchObject', 'Sketch_' + str(len(features) + 1))",
      "            sketch.Label = str(p['name'])[:40] + ' profile'",
      "            if p['type'] == 'extruded_rectangle':",
      "                points = [Vector(-w/2, -d/2, 0), Vector(w/2, -d/2, 0), Vector(w/2, d/2, 0), Vector(-w/2, d/2, 0)]",
      "                for i in range(4): sketch.addGeometry(Part.LineSegment(points[i], points[(i + 1) % 4]), False)",
      "                sketch.addConstraint([Sketcher.Constraint('Coincident', 0, 2, 1, 1), Sketcher.Constraint('Coincident', 1, 2, 2, 1), Sketcher.Constraint('Coincident', 2, 2, 3, 1), Sketcher.Constraint('Coincident', 3, 2, 0, 1), Sketcher.Constraint('Horizontal', 0), Sketcher.Constraint('Vertical', 1), Sketcher.Constraint('Horizontal', 2), Sketcher.Constraint('Vertical', 3), Sketcher.Constraint('Distance', 0, w), Sketcher.Constraint('Distance', 1, d), Sketcher.Constraint('DistanceX', 0, 1, -w/2), Sketcher.Constraint('DistanceY', 0, 1, -d/2)])",
      "            else:",
      "                sketch.addGeometry(Part.Circle(Vector(0, 0, 0), Vector(0, 0, 1), w/2), False)",
      "                sketch.addConstraint([Sketcher.Constraint('Radius', 0, w/2), Sketcher.Constraint('DistanceX', 0, 3, 0.0), Sketcher.Constraint('DistanceY', 0, 3, 0.0)])",
      "            rx = Rotation(Vector(1, 0, 0), float(p['rx']))",
      "            ry = Rotation(Vector(0, 1, 0), float(p['ry']))",
      "            rz = Rotation(Vector(0, 0, 1), float(p['rz']))",
      "            sketch.Placement = Placement(Vector(float(p['x']), float(p['y']), float(p['z']) - h/2), rx.multiply(ry).multiply(rz))",
      "            obj = doc.addObject('Part::Extrusion', 'Extrusion_' + str(len(features) + 1))",
      "            obj.Label = str(p['name'])[:48]",
      "            obj.Base = sketch",
      "            obj.Dir = Vector(0, 0, h)",
      "            obj.Solid = True",
      "            sketch.Visibility = False",
      "            features.append(obj)",
      "            continue",
      "        elif p['type'] == 'box':",
      "            shape = Part.makeBox(w, d, h, Vector(-w/2, -d/2, -h/2))",
      "        elif p['type'] == 'cylinder':",
      "            shape = Part.makeCylinder(d/2, h, Vector(0, 0, -h/2))",
      "            scale = Matrix(); scale.A11 = w/d",
      "            shape = shape.transformGeometry(scale)",
      "        elif p['type'] == 'sphere':",
      "            shape = Part.makeSphere(h/2)",
      "            scale = Matrix(); scale.A11 = w/h; scale.A22 = d/h",
      "            shape = shape.transformGeometry(scale)",
      "        else:",
      "            raise ValueError('Unsupported primitive: ' + str(p['type']))",
      "        rx = Rotation(Vector(1, 0, 0), float(p['rx']))",
      "        ry = Rotation(Vector(0, 1, 0), float(p['ry']))",
      "        rz = Rotation(Vector(0, 0, 1), float(p['rz']))",
      "        shape.Placement = Placement(Vector(float(p['x']), float(p['y']), float(p['z'])), rx.multiply(ry).multiply(rz))",
      "        obj = doc.addObject('Part::Feature', 'Part_' + str(len(features) + 1))",
      "        obj.Label = str(p['name'])[:48]",
      "        obj.Shape = shape",
      "        features.append(obj)",
      "    doc.recompute()",
      "    base = os.path.join(folder, 'jarvis-cad-model')",
      "    doc.saveAs(base + '.FCStd')",
      "    Part.export(features, base + '.step')",
      "    Mesh.export(features, base + '.stl')",
      "    Gui.activeDocument().activeView().viewAxonometric()",
      "    Gui.activeDocument().activeView().fitAll()",
      "    App.Console.PrintMessage('JARVIS CAD export complete: FCStd, STEP and STL\\n')",
      "else:",
      "    App.Console.PrintMessage('JARVIS CAD export cancelled.\\n')",
      ""
    ].join("\n");
    download("jarvis-freecad-export.FCMacro", macro, "text/plain");
    status("FreeCAD macro exported · run it in FreeCAD for native FCStd / STEP / STL");
  }
  function save() {
    const data={format:"t-jarvis-cad",version:1,units:"mm",parts:state.parts};
    const text=JSON.stringify(data,null,2);download("t-cad-project.json",text,"application/json");
    try{localStorage.setItem(STORE,text);}catch(_){}
    status("Project saved · "+state.parts.length+" parts");
  }
  function load(data) {
    if(!data||data.format!=="t-jarvis-cad"||!Array.isArray(data.parts)||data.parts.length>500)throw new Error("Unsupported T CAD project file.");
    const clean=data.parts.map(p=>{
      if(!p||!defaults[p.type])throw new Error("Unsupported primitive in project.");
      const q={id:typeof p.id==="string"&&p.id.length<=80?p.id:nextPartId(),type:p.type,name:String(p.name||"Part").slice(0,48)};
      for(const k of ["width","depth","height"]){q[k]=Number(p[k]);if(!Number.isFinite(q[k])||q[k]<.5||q[k]>10000)throw new Error("Invalid part dimension.");}
      for(const k of ["x","y","z","rx","ry","rz"]){q[k]=Number(p[k]||0);if(!Number.isFinite(q[k])||Math.abs(q[k])>100000)throw new Error("Invalid part transform.");}
      if(q.type==="extruded_circle")q.depth=q.width;
      q.segments=Math.max(8,Math.min(128,Math.round(Number(p.segments)||32)));return q;
    });
    const ids = new Set(); for (const p of clean) { if (ids.has(p.id)) p.id = nextPartId(); ids.add(p.id); } state.parts=clean;state.selected=clean[0]?.id||null;tree();properties();draw();status("Project loaded · "+clean.length+" parts");
  }
  document.addEventListener("click",e=>{
    const addButton=e.target.closest("[data-cad-add]");if(addButton){add(addButton.dataset.cadAdd);return;}
    const select=e.target.closest("[data-cad-select]");if(select){state.selected=select.dataset.cadSelect;tree();properties();draw();}
  });
  $("#cad-delete").addEventListener("click",()=>{if(!state.selected)return;state.parts=state.parts.filter(p=>p.id!==state.selected);state.selected=state.parts[0]?.id||null;tree();properties();draw();status("Modified · unsaved changes");});
  $("#cad-properties-content").addEventListener("change",e=>{
    const p=part(),key=e.target.dataset.cadProp;if(!p||!key)return;
    const n=Number(e.target.value),min=key==="segments"?8:["width","depth","height"].includes(key)?.5:-100000,max=key==="segments"?128:["width","depth","height"].includes(key)?10000:100000;
    if(!Number.isFinite(n)||n<min||n>max){properties();return;}
    p[key]=key==="segments"?Math.round(n):n;
    if(p.type==="extruded_circle"&&key==="width")p.depth=p.width;
    properties();tree();draw();status("Modified · unsaved changes");
  });
  $("#cad-properties-content").addEventListener("input",e=>{
    if(!e.target.matches("[data-cad-name]"))return;const p=part();if(!p)return;
    p.name=String(e.target.value).replace(/[<>&"']/g,"").slice(0,48)||"Part";tree();status("Modified · unsaved changes");
  });
  $("#cad-export-scad").addEventListener("click",scad);
  $("#cad-export-freecad").addEventListener("click",freecadMacro);
  $("#cad-export-stl").addEventListener("click",stl);
  $("#cad-save").addEventListener("click",save);
  $("#cad-open").addEventListener("click",()=>$("#cad-file").click());
  $("#cad-file").addEventListener("change",async e=>{const file=e.target.files?.[0];if(!file)return;try{load(JSON.parse(await file.text()));}catch(err){alert(err.message);}e.target.value="";});
  $("#cad-reset-view").addEventListener("click",()=>{state.yaw=-.65;state.pitch=.62;state.zoom=1;draw();});
  canvas.addEventListener("pointerdown",e=>{state.dragging=true;state.px=e.clientX;state.py=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{if(!state.dragging)return;state.yaw+=(e.clientX-state.px)*.008;state.pitch=Math.max(-1.35,Math.min(1.35,state.pitch+(e.clientY-state.py)*.008));state.px=e.clientX;state.py=e.clientY;draw();});
  canvas.addEventListener("pointerup",()=>state.dragging=false);canvas.addEventListener("pointercancel",()=>state.dragging=false);
  canvas.addEventListener("wheel",e=>{e.preventDefault();state.zoom=Math.max(.25,Math.min(4,state.zoom*(e.deltaY>0?.9:1.1)));draw();},{passive:false});
  window.addEventListener("resize",draw);
  const cadView = $("#view-cad");
  if (cadView && typeof MutationObserver !== "undefined") {
    new MutationObserver(() => { if (!cadView.classList.contains("hidden")) requestAnimationFrame(draw); })
      .observe(cadView, { attributes: true, attributeFilter: ["class"] });
  }
  try{const saved=localStorage.getItem(STORE);if(saved)load(JSON.parse(saved));else add("box");}catch(err){console.warn("Could not restore CAD project",err);add("box");}
  tree();properties();draw();
})();