require('../js/core.js');const assert=require('node:assert/strict');let E=globalThis.ER,p=E.newProject();const subjects=['MAT','LEN','ING'].map((name,index)=>({name,index}));E.addEvaluation(p,1,{filename:'test.xlsx',subjects,rows:[{name:'Alumno A',cells:[8,6,4],admin:{}},{name:'Alumno B',cells:[10,null,6],admin:{}},{name:'Alumno C',cells:[0,5,null],admin:{}}]});let s=E.group(p,1);assert.equal(s.n,7);assert.equal(s.pass,5);assert.equal(s.fail,2);assert.equal(s.mean,39/7);assert.equal(s.allPass,0);assert.equal(s.missing,2);assert.equal(E.studentStats(p,1,p.students[1].id).mean,8);assert.equal(E.studentStats(p,1,p.students[2].id).mean,2.5);assert.equal(E.grade('0,0').value,0);assert.equal(E.grade('').value,null);assert.equal(E.grade('nc').state,'special');assert.equal(E.grade('CV',{'cv':'validated'}).state,'validated');assert.equal(E.grade(11).state,'invalid');assert.equal(E.grade('5').value,5);E.addEvaluation(p,3,{filename:'test3.xlsx',subjects:[{name:'ING',index:0},{name:'MAT',index:1},{name:'Otra materia',index:2}],rows:[{name:'Alumno B',cells:[4,8,null],admin:{}},{name:'Alumno A',cells:[7,9,10],admin:{}},{name:'Alumno D',cells:[null,0,6],admin:{}}]});let c=E.compare(p,1,3);assert.equal(c.pairs.length,4);assert.equal(c.recovered.length,1);assert.equal(c.newFail.length,1);assert.equal(E.current(p),3);assert.equal(E.previous(p,3),1);assert.equal(E.group(p,3).students,3);assert.equal(p.students.length,4);assert.deepEqual(E.validate(JSON.parse(JSON.stringify(p))).evaluations,p.evaluations);let q=E.newProject();E.addEvaluation(q,2,{subjects:[{name:'Sin notas',index:0}],rows:[{name:'Alumno',cells:[null],admin:{}}]});assert.equal(E.group(q,2).mean,null);assert.equal(E.group(q,2).allPass,0);console.log('Pruebas estadísticas superadas.');
// v1.3: Pearson, valid pairs (including zero), constant vectors and palette.
{
  const pos=ER.pearson([[0,1],[2,3],[4,5],[null,8],[9,undefined]]);
  assert.equal(pos.n,3); assert.ok(Math.abs(pos.r-1)<1e-12);
  assert.equal(ER.pearson([[0,5],[5,0]]).r,-1);
  assert.equal(ER.pearson([[2,1],[2,3]]).r,null);
  assert.equal(ER.pearson([[0,0],[null,4]]).r,null);
  assert.equal(ER.pearson([[0,2],[1,1],[2,2]]).r,0);
  assert.equal(ER.correlationColor(null),null);
  assert.equal(ER.correlationColor(-1).background,'rgb(33,102,172)');
  assert.equal(ER.correlationColor(0).background,'rgb(241,241,241)');
  assert.equal(ER.correlationColor(1).background,'rgb(179,88,6)');
  assert.notEqual(ER.correlationColor(.33).background,ER.correlationColor(.25).background);
}
