import test from 'node:test';
import assert from 'node:assert/strict';
import { createArticle, createLaw, evaluateArticle, evaluateLawForExecution,
  buildArticleCoordinate, parseCoordinate, serializeCoordinate, validateLawSchema } from '../dist/index.js';

const when='T:greg.m3.c1.y26.m12.d5.h12.m0.s0.m0';
const article=(changes={})=>createArticle({law_id:'fixture-policy',article_id:'read-rule',version:'1.0.0',
  article_type:'right',title:'Fixture read rule',content:'Local fixture only',status:'active',created_tps:when,
  target:['fixture.read'],conditions:[{field:'role',operator:'=',value:'reader'}],...changes});

test('published parser/builder contract binds exact versions, current time and explicit context',()=>{
  const ref=buildArticleCoordinate({law_id:'fixture-policy',law_version:'1.0.0',article_id:'read-rule',article_version:'1.0.0',tps:when,context:{role:'reader'}});
  const parsed=parseCoordinate(ref);assert.equal(parsed.law_id,'fixture-policy');assert.equal(parsed.law_version,'1.0.0');
  assert.equal(parsed.article_id,'read-rule');assert.equal(parsed.article_version,'1.0.0');assert.equal(parsed.tps,when);
  assert.equal(serializeCoordinate(parsed),ref);
});
test('typed law schema and evaluator agree on a simple caller-supplied allow/deny context',()=>{
  const law=createLaw({law_id:'fixture-policy',version:'1.0.0',title:'Fixture policy',status:'active',created_tps:when,articles:[article()]});
  assert.equal(validateLawSchema(law).ok,true);
  assert.equal(evaluateLawForExecution(law,{role:'reader'},when).decision,'allow');
  assert.equal(evaluateLawForExecution(law,{role:'writer'},when).decision,'deny');
});
test('deny overrides permit and obligations remain conditional, never an automatic action',()=>{
  const permit=article(),deny=article({article_id:'blocked',article_type:'prohibition',conditions:[{field:'blocked',operator:'=',value:true}]});
  assert.equal(evaluateLawForExecution([permit,deny],{role:'reader',blocked:true},when).decision,'deny');
  assert.equal(evaluateLawForExecution([permit,deny],{role:'reader',blocked:false},when).decision,'allow');
  const obligation=article({article_id:'audit',article_type:'obligation'});
  const result=evaluateLawForExecution([permit,obligation],{role:'reader'},when);
  assert.equal(result.decision,'conditional');assert.deepEqual(result.required.map(x=>x.article_id),['audit']);
});
test('missing applicable rules remain conditional unless the caller chooses deny',()=>{
  assert.equal(evaluateLawForExecution([],{},when).decision,'conditional');
  assert.equal(evaluateLawForExecution([],{},when,{notApplicableDecision:'deny'}).decision,'deny');
  const retired=article({retired_tps:when});assert.equal(evaluateArticle(retired,{role:'reader'},when).decision,'NOT_APPLICABLE');
});
test('nested groups, numeric comparisons and membership are evaluated from supplied fields',()=>{
  const rule=article({conditions:[{op:'AND',conditions:[{field:'amount',operator:'<=',value:5},
    {op:'OR',conditions:[{field:'role',operator:'in',value:['reader','admin']},{field:'override',operator:'=',value:true}]},
    {op:'NOT',conditions:[{field:'blocked',operator:'=',value:true}]}]}]});
  assert.equal(evaluateArticle(rule,{amount:3,role:'reader',blocked:false},when).decision,'PERMIT');
  assert.equal(evaluateArticle(rule,{amount:6,role:'reader',blocked:false},when).decision,'DENY');
  assert.equal(evaluateArticle(rule,{amount:3,role:'reader',blocked:true},when).decision,'DENY');
});
test('article targets are metadata; applications must choose the mapped law/article themselves',()=>{
  const result=evaluateLawForExecution([article()],{role:'reader',intent:'unmapped.intent'},when);
  assert.equal(result.decision,'allow'); // Explicitly records the application-selection boundary.
  assert.equal(evaluateLawForExecution([], {role:'reader',intent:'unmapped.intent'},when,{notApplicableDecision:'deny'}).decision,'deny');
});
