import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExportBundle } from '../src/exportBundle.ts';
import { jsonFileText } from '../src/download.ts';

const doc={id:'a',name:'a.txt',text:'Normal 65',sizeBytes:10,mimeType:'text/plain',sourceSha256:'s1',
 processedTextSha256:'p1',correctionCount:2,
 provenance:{source:'local-text',precision:'document',fileName:'a.txt'},
 reviewIssues:[{id:'i1',category:'mixed_pdf_page',page:3,message:'m'},{id:'i2',category:'x',message:'n'}]};
const audit={documentId:'a',documentName:'a.txt',sourceText:'Normal 65',length:9,
 chunks:[{start:0,end:9,chunk:1}],candidates:{'/age':[]},conflicts:[]};
const match={start:7,end:9,quote:'Normal 65',label:'Document',location:{kind:'document'}};
const evidence=[{path:'/age',value:65,status:'match',matches:[match]}];
const base={document:doc,audit,extraction:{age:65},conflictChoices:{'/x':1},evidenceChecks:evidence,
 evidenceChoices:{'/age':0},evidenceConfirmed:{'/age':true},
 privacy:{categories:{email:1},requiresReview:true},privacyReviewed:true,
 sourceIssuesReviewed:{i1:true,i2:false}};

test('export bundle keeps the reviewed JSON contract fields and values',()=>{
 const b=buildExportBundle(base);
 assert.deepEqual(Object.keys(b),['status','document','coverage','candidateSources','conflictDecisions',
  'fieldEvidence','privacyScreen','sourceCompletenessReview','evidenceStatus','extraction','validationErrors']);
 assert.equal(b.status,'schema_validated_facts_unverified');
 assert.deepEqual(b.document,{id:'a',name:'a.txt',sourceSha256:'s1',processedTextSha256:'p1',ocrCorrections:2});
 assert.deepEqual(b.coverage,{sourceCharacters:9,sections:audit.chunks,complete:true});
 assert.deepEqual({...b.fieldEvidence},{'/age':match});
 assert.deepEqual(b.privacyScreen,{categories:{email:1},reviewed:true});
 assert.deepEqual(b.sourceCompletenessReview.acknowledgedIssues,[{id:'i1',category:'mixed_pdf_page',page:3}]);
 assert.equal(b.evidenceStatus,'literal_match_human_reviewed_facts_not_independently_verified');
 assert.deepEqual(b.extraction,{age:65});
 assert.deepEqual(b.validationErrors,[]);
});
test('export bundle refuses incomplete evidence review',()=>{
 assert.throws(()=>buildExportBundle({...base,evidenceConfirmed:{'/age':false}}),/Evidence review is incomplete/);
});
test('privacy is reported unreviewed only when review is required and not done',()=>{
 assert.equal(buildExportBundle({...base,privacyReviewed:false}).privacyScreen.reviewed,false);
 assert.equal(buildExportBundle({...base,privacyReviewed:false,
  privacy:{categories:{},requiresReview:false}}).privacyScreen.reviewed,true);
});
test('missing document fingerprints export as null, corrections as 0',()=>{
 const b=buildExportBundle({...base,document:null});
 assert.deepEqual(b.document,{id:'a',name:'a.txt',sourceSha256:null,processedTextSha256:null,ocrCorrections:0});
 assert.deepEqual(b.sourceCompletenessReview.acknowledgedIssues,[]);
});
test('local JSON file text is two-space indented',()=>{
 assert.equal(jsonFileText({a:[1]}),'{\n  "a": [\n    1\n  ]\n}');
});
