"""Split Blender's single sampled glTF timeline into named clips in place.
Keep one copy of the sampled transforms, and share their neutral end keys.
"""
import json
import struct

from motion import DURATION, FPS


def split(path):
    data=path.read_bytes()
    magic,v,size,header,kind=struct.unpack_from('<4s3I4s',data)
    assert magic==b'glTF' and v==2 and size==len(data) and kind==b'JSON'
    doc=json.loads(data[20:20+header])
    length,kind=struct.unpack_from('<I4s',data,20+header)
    assert kind==b'BIN\0'
    binary=bytearray(data[28+header:28+header+length])
    # Blender groups the skinned meshes underneath an identity Empty. Make
    # them scene roots so readers apply only the supplied inverse bind pose.
    scene,=doc['scenes']
    parent,=scene['nodes']
    root=doc['nodes'][parent]
    assert set(root)<={'children','name'}
    for i in list(root['children']):
        if 'skin' in doc['nodes'][i]:
            scene['nodes'].append(i)
            root['children'].remove(i)

    timeline,=doc['animations']
    accessors=doc['accessors']
    views=doc['bufferViews']
    used={s[k] for s in timeline['samplers'] for k in ('input','output')}
    start=min(used)
    assert used==set(range(start,len(accessors)))
    chunks={i:accessors[i] for i in used}
    del accessors[start:]
    view_ids={a['bufferView'] for a in chunks.values()}
    first=min(view_ids)
    assert view_ids==set(range(first,len(views)))
    source=bytes(binary)
    old={i:views[i] for i in view_ids}
    del binary[old[first]['byteOffset']:]
    del views[first:]

    def add(raw):
        assert len(binary)%4==0 and len(raw)%4==0
        view=len(views)
        views.append(dict(buffer=0,byteOffset=len(binary),byteLength=len(raw)))
        binary.extend(raw)
        return view

    def accessor(**fields):
        accessors.append(dict(componentType=5126,**fields))
        return len(accessors)-1

    outputs={}
    for sam in timeline['samplers']:
        idx=sam['output']
        a=chunks[idx]
        b=old[a['bufferView']]
        pos=b['byteOffset']
        assert a.get('byteOffset',0)==0 and a['componentType']==5126 and 'byteStride' not in b
        if idx not in outputs:outputs[idx]=add(source[pos:pos+b['byteLength']])
    offset=0
    doc['animations']=[]
    framecount=sum(DURATION.values())+1
    for name,n in DURATION.items():
        samplers=[]
        times={}
        for record in timeline['samplers']:
            samples=chunks[record['input']]['count']
            assert samples in (2,framecount)
            if samples not in times:
                ticks=[0,n/FPS] if samples==2 else [f/FPS for f in range(n+1)]
                buf=add(struct.pack('<%df'%len(ticks),*ticks))
                times[samples]=accessor(type='SCALAR',bufferView=buf,count=len(ticks),min=[0],max=[ticks[-1]])
            value=chunks[record['output']]
            span=value['count']//samples
            assert span*samples==value['count']
            stride=span*4*{'VEC3':3,'VEC4':4,'SCALAR':1}[value['type']]
            count=(2 if samples==2 else n+1)*span
            key=accessor(type=value['type'],bufferView=outputs[record['output']],
                         byteOffset=0 if samples==2 else offset*stride,count=count)
            samplers.append(dict(record,input=times[samples],output=key))
        doc['animations'].append(dict(name=name,samplers=samplers,channels=timeline['channels']))
        offset+=n
    assert len(doc['buffers'])==1
    doc['buffers'][0]['byteLength']=len(binary)
    info=json.dumps(doc,separators=(',',':')).encode()
    info+=b' '*(-len(info)%4)
    path.write_bytes(struct.pack('<4s3I4s',magic,2,28+len(info)+len(binary),len(info),b'JSON')+
                     info+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
