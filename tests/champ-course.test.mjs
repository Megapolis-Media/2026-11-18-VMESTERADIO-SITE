import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three/three.module.min.js';
import {raceArch,grandstand,gondola,mittGate,rampMesh} from '../public/game/champ-course.js';

const bounds=o=>new T.Box3().setFromObject(o);
const near=(a,b)=>Math.abs(a-b)<.0001;
function meshes(o){const list=[];o.traverse(v=>{if(v.isMesh)list.push(v);});return list;}
function minPostX(o,height){
  let x=Infinity;
  for(const m of meshes(o)) {
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)<height)x=Math.min(x,Math.abs(p.getX(i)));
  }
  return x;
}
test('all solid shapes and windows supply bounded geometry, surface colours and shared buffers',()=>{
  for(const fn of [()=>raceArch('start'),raceArch,grandstand,gondola,mittGate,()=>rampMesh(9,4,2.4)]){
    const first=fn(),second=fn(),a=meshes(first),b=meshes(second);
    assert.notEqual(first,second);
    assert.ok(a.length<=2);
    a.forEach((m,k)=>{
      const g=m.geometry;
      assert.equal(g,b[k].geometry);assert.equal(m.material,b[k].material);assert.ok(m.material.vertexColors);
      for(const name of ['position','normal','color'])assert.ok(g.attributes[name].array.every(Number.isFinite));
      assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
      assert.ok(g.index.count>30&&g.index.count/3<13000);
    });
  }
});
test('start and finish have a 12.5 metre opening; package bonus arch also clears both sides',()=>{
  const start=raceArch('start'),finish=raceArch('finish');
  assert.equal(raceArch().geometry,finish.geometry);
  assert.notEqual(start.geometry,finish.geometry);assert.throws(()=>raceArch('middle'));
  for(const o of [start,finish]){assert.ok(near(minPostX(o,5),6.25));assert.ok(bounds(o).max.y>7);}
  assert.ok(minPostX(mittGate(),4)*2>12);
});
test('three standing rows line up with the tops of actual treads and look forward',()=>{
  const o=grandstand(),span=bounds(o).getSize(new T.Vector3()),p=o.geometry.attributes.position;
  assert.ok(span.x>=7&&span.x<=9);assert.equal(o.userData.spectatorRows.length,3);
  assert.deepEqual(o.userData.spectatorRows.map(v=>v.y),[.34,.86,1.38]);
  for(const row of o.userData.spectatorRows){
    assert.ok(Math.abs(row.z)<span.z/2);assert.ok(row.minX>=-span.x/2&&row.maxX<=span.x/2);
    assert.ok(Array.from({length:p.count},(_,i)=>i).some(i=>near(p.getY(i),row.y)&&Math.abs(p.getZ(i)-row.z)<.5));
  }
});
test('cabin has transparent blue shell and a separate overhead hanger',()=>{
  const cabin=gondola(),[body,glass]=meshes(cabin);
  assert.ok(glass.material.transparent&&glass.material.opacity<1&&glass.material.opacity>.2);
  assert.ok(bounds(body).max.y-bounds(glass).max.y>1);
});
test('entire marked deck matches y=-z*rise/length; the wedge never crosses it',()=>{
  for(const [length,width,rise,superJump]of [[4.5,2.8,.85,false],[8,5,2.75,true]]){
    const obj=rampMesh(length,width,rise,superJump),b=bounds(obj);
    assert.ok(near(b.min.z,-length)&&near(b.max.z,0));assert.ok(near(b.min.y,0)&&near(b.max.y,rise));
    assert.ok(near(b.max.x-b.min.x,width));assert.ok(near(b.max.x,-b.min.x));
    const g=obj.geometry,p=g.attributes.position,n=g.attributes.normal;
    let onDeck=0;
    for(let i=0;i<p.count;i++){
      const expected=-p.getZ(i)*rise/length;
      assert.ok(p.getY(i)<=expected+.00001&&p.getY(i)>=-.00001);
      if(n.getY(i)>.75){assert.ok(near(p.getY(i),expected));onDeck++;}
    }
    assert.ok(onDeck>100);
  }
  assert.throws(()=>rampMesh(0,4,2));assert.throws(()=>rampMesh(5,-4,2));assert.throws(()=>rampMesh(5,4,NaN));
});
