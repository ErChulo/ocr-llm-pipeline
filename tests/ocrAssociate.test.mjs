import test from 'node:test';
import assert from 'node:assert/strict';
import {associateLabelValues,PENSION_FIELDS} from '../src/ocrAssociate.ts';

const word=(text,x,y,{w=text.length*10,h=20,c=95}={})=>({text,confidence:c,bbox:{x0:x,y0:y,x1:x+w,y1:y+h}});
const run=words=>associateLabelValues({page:1,imageWidth:1200,imageHeight:800,words,config:PENSION_FIELDS})
 .associations.map(a=>[a.field,a.valueText,a.syntaxValid]);

test('an over-wide word box does not break the label line',()=>{
 assert.deepEqual(run([word('Normal',100,100),word('Retirement',170,100,{w:200}),word('Age:',320,100,{w:55,h:30}),
  word('62',390,100)]),[['normal_retirement_age','62',true]]);
});
test('a low-confidence rule remnant does not split a table header',()=>{
 const got=run([word('Participant',60,100),word('ID',180,100),word('va',240,114,{h:34,c:40}),
  word('Retirement',500,98),word('Date',610,98),word('PN123456',60,160),word('01/02/2030',500,160)]);
 assert.deepEqual(got,[['participant_id','PN123456',true],['retirement_date','01/02/2030',true]]);
});
test('a mark-only row does not capture the rest of a table header',()=>{
 const got=run([word('Participant',60,100),word('ID',180,100),word('va',250,116,{h:34,c:40}),
  word('ele',286,108,{h:34,c:0}),word('Retirement',500,100),word('Date',610,100),
  word('PN123456',60,170),word('01/02/2030',500,170)]);
 assert.deepEqual(got,[['participant_id','PN123456',true],['retirement_date','01/02/2030',true]]);
});
test('a column whose header was not read is left unassigned',()=>{
 const got=run([word('Participant',60,100),word('ID',180,100),word('Retirement',600,100),word('Date',710,100),
  word('PN123456',60,160),word('03/04/1960',320,160),word('01/02/2030',600,160)]);
 assert.deepEqual(got,[['participant_id','PN123456',true],['retirement_date','01/02/2030',true]]);
});
test('a thousands group split beyond the column window stays in its cell',()=>{
 const got=run([word('lx',100,100,{w:18}),word('dx',500,100),word('100,',95,150,{w:40}),word('000',145,150),word('200',500,150)]);
 assert.deepEqual(got,[['lx','100,000',true],['dx','200',true]]);
});
test('one misread letter is tolerated in long labels only',()=>{
 assert.deepEqual(run([word('Menthly',100,100),word('Benefit:',180,100),word('$1,000.00',400,100)]),
  [['monthly_benefit','$1,000.00',true]]);
 assert.deepEqual(run([word('Birth',100,100),word('Rate:',160,100),word('01/02/1960',400,100)]),[]);
});
test('unseen domain wording: synonyms resolve, look-alike concepts abstain',()=>{
 for(const [label,field,value] of [['Employee ID:','participant_id','PN123456'],['Annuity Starting Date:','retirement_date','01/02/2030'],
  ['Monthly Pension:','monthly_benefit','$900.00'],['Years of Credited Service:','service_years','12.5']])
  assert.deepEqual(run([word(label,100,100),word(value,500,100)]),[[field,value,true]],label);
 for(const [label,value] of [['Normal Retirement Date:','01/02/2030'],['Spouse Date of Birth:','01/02/1960'],
  ['Annual Benefit:','$900.00'],['Years of Vesting Service:','12.5'],['Termination Date:','01/02/2030']])
  assert.deepEqual(run([word(label,100,100),word(value,500,100)]),[],label);
});
test('low-confidence digits are reported but not accepted; age 99 stays extractable',()=>{
 assert.deepEqual(run([word('Age:',100,100),word('99',400,100,{c:79})]),[['age','99',false]]);
 assert.deepEqual(run([word('Age:',100,100),word('99',400,100,{c:80})]),[['age','99',true]]);
 assert.deepEqual(run([word('Status:',100,100),word('Active',400,100,{c:50})]),[['status','Active',true]]);
});
test('slot wording resolves; changed qualifiers abstain',()=>{
 for(const [label,field,value] of [['Member DOB:','date_of_birth','01/02/1960'],['D.0.B.:','date_of_birth','01/02/1960'],
  ['Pension Start Date:','retirement_date','01/02/2030'],['Ret Date:','retirement_date','01/02/2030'],
  ['Monthly Payment:','monthly_benefit','$900.00'],['NR Age:','normal_retirement_age','65']])
  assert.deepEqual(run([word(label,100,100),word(value,500,100)]),[[field,value,true]],label);
 for(const [label,value] of [['Beneficiary DOB:','01/02/1960'],['Early Retirement Date:','01/02/2030'],
  ['Rehire Date:','01/02/2000'],['Annual Pension Amount:','$900.00'],['Vesting Service:','12.5']])
  assert.deepEqual(run([word(label,100,100),word(value,500,100)]),[],label);
});
test('an unknown table header keeps its cells out of the neighbouring column',()=>{
 const got=run([word('Member',60,100),word('ID',130,100),word('Spouse',280,100),word('DOB',350,100),
  word('Retirement',540,100),word('Date',650,100),
  word('PN123456',60,160),word('03/04/1960',280,160),word('01/02/2030',540,160)]);
 assert.deepEqual(got,[['participant_id','PN123456',true],['retirement_date','01/02/2030',true]]);
});
