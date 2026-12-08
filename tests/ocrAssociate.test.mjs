import test from 'node:test';
import assert from 'node:assert/strict';
import {associateLabelValues,PENSION_FIELDS} from '../src/ocrAssociate.ts';
import {pensionLabelField} from '../src/ocrLabels.ts';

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
test('concept grammar reads word order and abbreviations',()=>{
 for(const [label,field] of [['Date Member Was Born',null],['Dt. of Birth','date_of_birth'],["Participant's Birth Date",'date_of_birth'],
  ['EE No.','participant_id'],['Emp.ID','participant_id'],['Member Identification #','participant_id'],
  ['Date Benefits Commence','retirement_date'],['Effective Date of Retirement','retirement_date'],['First Payment Date','retirement_date'],
  ['Original Date of Employment','hire_date'],['Employment Start Date','hire_date'],['DOH','hire_date'],
  ['Mo. Pension Amt.','monthly_benefit'],['Benefit Payable Per Month','monthly_benefit'],['Monthly Retirement Income','monthly_benefit'],
  ['Credited Svc. (Yrs)','service_years'],['Total Years of Service','service_years'],
  ['Age at Normal Retirement','normal_retirement_age'],['Status of Participant','status']])
  assert.equal(pensionLabelField(label),field,label);
});
test('ambiguous, qualified, heading and prose wording is not a label',()=>{
 for(const label of ['Date','Amount','Number','Service','Years','Monthly','Start Date','Effective Date','Payment Date',
  'Benefit Date','Plan Number','Pension ID','Hire/Retirement Date','Normal Retirement Date','Earliest Commencement Date',
  'Re-Hire Date','Termination Date','Employment End Date','Service Date','Vesting Service','Service Retirement','Service Pension',
  'Spouse Monthly Benefit','Ben. DOB','Annual Pension Amount','Monthly Contribution','Monthly Income','Marital Status',
  'Retirement Status','Social Security Number','Employer ID','Retirement Plan Effective Date','Retirement Benefit Statement',
  'Pension Benefits','Age at Retirement','Early Retirement Age','The monthly benefit is not guaranteed'])
  assert.equal(pensionLabelField(label),null,label);
});
test('grammar wording inside a sentence yields nothing; with a value it is read',()=>{
 assert.deepEqual(run([word('Mo.',100,100),word('Pension',140,100),word('may',220,100),word('change',260,100)]),[]);
 assert.deepEqual(run([word('Mo.',100,100),word('Pension:',140,100),word('$900.00',230,100)]),[['monthly_benefit','$900.00',true]]);
});
test('touching grammar headers split into their columns',()=>{
 const got=run([word('EE',100,100),word('No.',125,100),word('Dt.',170,100,{w:30}),word('of',205,100),word('Birth',230,100),
  word('PN123456',100,160,{w:60}),word('01/02/1960',180,160,{w:100})]);
 assert.deepEqual(got,[['participant_id','PN123456',true],['date_of_birth','01/02/1960',true]]);
});
test('a touching header is split by its only full parse',()=>{
 const got=run([word('Commencement',100,100),word('Date',230,100),word('Benefit',280,100),word('Amount',360,100),
  word('01/02/2030',100,160),word('$900.00',280,160)]);
 assert.deepEqual(got,[['retirement_date','01/02/2030',true],['monthly_benefit','$900.00',true]]);
});

const ask=(words,requestedLabels)=>associateLabelValues({page:1,imageWidth:1200,imageHeight:800,words,
 config:PENSION_FIELDS,requestedLabels});
const line=(text,y,value='01/02/1960')=>[...text.split(' ').map((t,i)=>word(t,100+i*100,y,{w:90})),word(value,900,y)];
const got=(words,labels)=>ask(words,labels).associations.map(a=>[a.labelText,a.valueText,a.ordinal]);

test('requested labels: only the requested wording returns, with no synonym expansion',()=>{
 const words=[...line('DOB:',100),...line('Date of Birth:',200,'03/04/1970')];
 assert.deepEqual(got(words,['Date of Birth']),[['Date of Birth:','03/04/1970',0]]);
 assert.deepEqual(got(words,['Birth Date']),[]);
 assert.equal(ask(words,['Birth Date']).status,'abstain');
 assert.deepEqual(ask(words,[]),ask(words));
});
test('requested labels: confusable wordings never map to a requested one',()=>{
 for(const [seen,asked] of [['Date of Death','Date of Birth'],['Date of Birth','Date of Death'],
  ['Date of Hire','Date of Hira'],['Date of Hira','Date of Hire'],['Date Hired','Date of Hire'],
  ['Date of Rehire','Date of Hire'],['Credited Services','Credited Service'],['Benefit Service','Credited Service'],
  ['Monthly Pension','Monthly Benefit'],['Menthly Benefit','Monthly Benefit'],['Spouse DOB','DOB']])
  assert.deepEqual(ask(line(seen+':',100),[asked]),{status:'abstain',reason:'no-requested-label-value',
   associations:[],unresolved:[]},seen+' / '+asked);
});
test('requested labels: text running on after a requested wording is not that label',()=>{
 const words=[word('DOB',100,100),word('Verification',140,100),word('01/02/1960',265,100)];
 assert.deepEqual(got(words,['DOB']),[]);
});
test('requested labels: unrequested columns keep their cells and do not shift ordinals',()=>{
 const words=[word('Date',100,100),word('of',150,100),word('Hire',180,100),word('Hire',600,100),word('Date',650,100),
  word('01/02/2000',100,160),word('05/06/2001',600,160),word('07/08/2002',100,220),word('09/10/2003',600,220)];
 assert.deepEqual(got(words,['Hire Date']),[['Hire Date','05/06/2001',0],['Hire Date','09/10/2003',1]]);
});
test('requested labels: a requested label with an empty value is unresolved, others are silent',()=>{
 const r=ask([word('DOB:',100,100),word('Status:',100,400)],['DOB']);
 assert.deepEqual(r.unresolved.map(u=>u.field),['date_of_birth']);
});
