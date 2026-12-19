"""Bind both sculpts and transfer their skin and expression deltas to Android."""
import json
import os
from mathutils import Matrix, Vector as V
from sculpt import S, objects
import expressions


def expressions_for(pose):
    # Transform displacements exactly as the face was placed. Translation
    # drops out when applying a delta. All source shapes use the same basis.
    rot=Matrix.Identity(3)
    if pose:
        rot=pose.rotation(1,-7.5,-9) @ pose.rotation(-1.6,-4.34,3.4)
    result={}
    for ob,shapes in expressions.targets.items():
        result[ob]={}
        for name,delta in shapes.items():
            rows={}
            for i,d in enumerate(delta):
                if d.length_squared<1e-4:continue
                x,y,t=rot @ d
                rows[i]=V((x*S,y*S,-t*S))
            if rows:result[ob][name]=rows
    return result


def bind(folder,pose,morph,bones,skin):
    import export
    export.runtime(folder/'figure.bin',int(os.getenv('OCCLUSION','0')))
    keys={}
    n=0
    for ob in objects[0]:
        for name,rows in morph.get(ob,{}).items():
            table=keys.setdefault(name,[])
            for i,v in rows.items():
                q=[round(32768*a) for a in (v.x,v.z,-v.y)]
                if any(q):table.append([i+n,*q])
        n+=len(ob.data.vertices)
    def gl(q):
        return [round(e,6) for e in (q.x,q.z,-q.y)]
    palette={name:i for i,name in enumerate(bones)}
    body=[[k,palette.get(parent,-1),*gl(p)] for k,(parent,p,q) in bones.items()]
    def pack(rows):
        data=[]
        for row in rows:
            pair=list(row.items())
            k,x=pair[0]
            j=pair[-1][0]
            data.append([palette[k],palette[j],round(x*255)])
        return data
    groups=[pack(row for obj in group for row in skin[obj]) for group in objects]
    import motion
    # Small coloured insets can collapse down to a pentagon even when
    # the global positional error is tiny. Pin their rims during export.
    pins=[]
    for group in objects:
        ids=[]
        n=0
        for ob in group:
            end=n+len(ob.data.vertices)
            if ob.name.split('.')[0] in ('Palm pad','Toe bean','Claw','Ribbed cuff'):
                ids.extend(range(n,end))
            if ob.name.split('.')[0] in ('Paw','Gripping paw'):
                # Keep wrist loops in place as they also carry the amount of
                # twist. A vertex moved across a loop would keep a stale weight.
                ids.extend(n+i for i,row in enumerate(skin[ob])
                           if len(row)>1 and any(k.startswith('Forearm') for k in row))
            n=end
        pins.append(ids)
    doc=dict(shapes=keys,bones=body,groups=groups,pins=pins,moves=motion.tracks(body),fps=motion.FPS)
    (folder/'bind.json').write_text(json.dumps(doc,separators=(',',':')))


def assemble(folder,mode,pose):
    morph=expressions_for(pose)
    import skeleton
    bones=skeleton.create(pose)
    skin=skeleton.map_skin(bones,pose)
    print(len(bones),'bones',len(expressions.LABELS),'keys',flush=True)
    if mode=='bind':
        bind(folder,pose,morph,bones,skin)
    else:
        import actor
        choices=('vr','lamp') if pose else ('pilot','lantern')
        look=os.environ.get('LOOK',choices[0])
        if look not in choices:raise ValueError('LOOK must be one of '+str(choices))
        actor.build(folder,look,bones,skin,morph,mode=='actor')
