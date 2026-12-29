import bpy,sys,math,mathutils,bmesh,os
n,tgt,tex,mind=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f'/home/claude/space/raw/{n}.glb')
S=bpy.context.scene
AOm=.62 if n=='issD' else .35
for o in list(bpy.data.objects):
    if o.type!='MESH': continue
    M=o.matrix_world.copy(); o.parent=None; o.data=o.data.copy(); o.animation_data_clear(); o.data.transform(M); o.matrix_world=mathutils.Matrix()
M=[o for o in bpy.data.objects if o.type=='MESH' and len(o.data.polygons)]
def box(L):
    p=[mathutils.Vector(c) for o in L for c in o.bound_box]; return [min(q[i] for q in p) for i in range(3)],[max(q[i] for q in p) for i in range(3)]
bpy.context.view_layer.update(); lo,hi=box(M); R=math.dist(lo,hi)
keep=[]
for o in M:
    a,b=box([o])
    if math.dist(a,b)<R*mind: bpy.data.objects.remove(o)
    else: keep.append(o)
isl=float(sys.argv[5]) if len(sys.argv)>5 else 0
if isl:
    import numpy as np
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    for o in list(keep):
        me=o.data; bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=R*2e-6);bm.to_mesh(me);bm.free()
        nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
        ed=np.empty(len(me.edges)*2,np.int32); me.edges.foreach_get('vertices',ed); ed=ed.reshape(-1,2)
        k,lab=connected_components(coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),shape=(nv,nv)),directed=False)
        lo_=np.full((k,3),1e9);hi_=np.full((k,3),-1e9);np.minimum.at(lo_,lab,co);np.maximum.at(hi_,lab,co)
        bad=(np.linalg.norm(hi_-lo_,axis=1)<R*isl)[lab]
        if bad.all(): keep.remove(o); bpy.data.objects.remove(o); continue
        if bad.any():
            bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.nonzero(bad)[0]],context='VERTS');bm.to_mesh(me);bm.free()
def tri(o): return sum(len(p.vertices)-2 for p in o.data.polygons)
tot=sum(map(tri,keep)); print('kept',len(keep),'tris',tot,flush=True)
# share the triangle budget by size, so a big plain part and a small busy part both survive
W=[(o,tri(o),math.dist(*box([o]))**.9) for o in keep]
lam=1; 
def total(l): return sum(min(t,max(8,l*w*t**.45)) for o,t,w in W)
a,b=1e-9,1e9
for _ in range(80):
    m=math.sqrt(a*b); 
    if total(m)>tgt: b=m
    else: a=m
for o,t,w in W:
    k=min(t,max(8,a*w*t**.45))/t
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=R*2e-6);bm.to_mesh(o.data);bm.free()
    if k<.98:
        bpy.context.view_layer.objects.active=o; d=o.modifiers.new('d','DECIMATE'); d.ratio=k; bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
        try: bpy.ops.object.modifier_apply(modifier='d')
        except Exception as e: print(e)
bpy.ops.object.select_all(action='DESELECT')
for o in keep: o.select_set(True)
# one name for the picture coordinates, or joining mixes them up
for o in keep:
    if o.data.uv_layers: o.data.uv_layers[0].name='src'
    else: o.data.uv_layers.new(name='src')
    for l in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(l)
bpy.context.view_layer.objects.active=keep[0]; bpy.ops.object.join(); o=bpy.context.object; print('joined',tri(o),flush=True)
if n=='webA': # a flap whose arm is missing in the source model floats free: drop anything that touches nothing
    import numpy as np
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    from scipy.spatial import cKDTree
    me=o.data;nv=len(me.vertices);co=np.empty(nv*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);T=cKDTree(co);P=T.query_pairs(R*.022,output_type='ndarray');ed=np.empty(len(me.edges)*2,np.int32);me.edges.foreach_get('vertices',ed);P=np.vstack([P,ed.reshape(-1,2)])
    k,lab=connected_components(coo_matrix((np.ones(len(P)),(P[:,0],P[:,1])),shape=(nv,nv)),directed=False);big=np.bincount(lab).argmax();print('loose',nv-(lab==big).sum());bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.nonzero(lab!=big)[0]],context='VERTS');bm.to_mesh(me);bm.free()
lo,hi=box([o]); c=[(x+y)/2 for x,y in zip(lo,hi)]; k=2/math.dist(lo,hi); o.data.transform(mathutils.Matrix.Scale(k,4)@mathutils.Matrix.Translation([-x for x in c]))
bpy.ops.object.shade_smooth_by_angle(angle=.6)
nu=o.data.uv_layers.new(name='bake'); o.data.uv_layers.active=nu; nu.active_render=False
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.0008,area_weight=0,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT')
o.data.uv_layers['src'].active_render=True; o.data.uv_layers.active=o.data.uv_layers['bake']
S.render.engine='CYCLES';S.cycles.samples=1;S.render.bake.margin=3
w=bpy.data.worlds.new('w');S.world=w;w.light_settings.distance=.12
def mk(nm): 
    i=bpy.data.images.new(nm,tex,tex); return i
def bake(kind,img,smp,**kw):
    S.cycles.samples=smp
    for m in o.data.materials:
        if not m: continue
        m.use_nodes=True; t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=img; m.node_tree.nodes.active=t
    bpy.ops.object.bake(type=kind,**kw)
# colour: feed base colour straight to light so metal parts keep theirs
rough=[]
for m in o.data.materials:
    if not m: continue
    m.use_nodes=True;N=m.node_tree;p=next((x for x in N.nodes if x.type=='BSDF_PRINCIPLED'),None);out=next((x for x in N.nodes if x.type=='OUTPUT_MATERIAL'),None)
    if not p or not out: continue
    e=N.nodes.new('ShaderNodeEmission');s=p.inputs['Base Color']
    if s.is_linked: N.links.new(s.links[0].from_socket,e.inputs[0])
    else: e.inputs[0].default_value=s.default_value
    N.links.new(e.outputs[0],out.inputs[0])
col=mk('col');bake('EMIT',col,1);print('col',flush=True)
ao=mk('ao');ao.colorspace_settings.name='Non-Color';bake('AO',ao,24);print('ao',flush=True)
import numpy as np
C=np.array(col.pixels[:],np.float32).reshape(-1,4);A=np.array(ao.pixels[:],np.float32).reshape(-1,4)
C[:,:3]*=(AOm+(1-AOm)*np.clip(A[:,:1],0,1)**1.2);C[:,3]=1;col.pixels[:]=C.ravel();col.update()
o.data.uv_layers.remove(o.data.uv_layers['src'])
m=bpy.data.materials.new('m');m.use_nodes=True;p=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=col;m.node_tree.links.new(t.outputs[0],p.inputs['Base Color']);p.inputs['Metallic'].default_value=.35;p.inputs['Roughness'].default_value=.42
o.data.materials.clear();o.data.materials.append(m);[setattr(f,'material_index',0) for f in o.data.polygons]
bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'/home/claude/space/work/o_{n}.glb',use_selection=True,export_image_format='JPEG',export_jpeg_quality=80,export_animations=False,export_yup=True)
