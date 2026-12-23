import { expect, it } from 'vitest';
import { compare } from '../src/lib/compare';
const diff = (a:unknown,b:unknown) => compare(JSON.stringify(a),JSON.stringify(b),'Schemas');

it('distinguishes response guarantee loss from a newly required property',()=>{
  const a = {type:'object',required:['id'],properties:{id:{type:'integer'},email:{type:'string'}}};
  const b = {...a,required:['email']};
  expect(diff(a,b).map(c=>[c.path,c.risk])).toEqual([['/id','Breaking'],['/email','Review']]);
});

it('classifies removed required properties and closed object additions',()=>{
  const a = {additionalProperties:false,required:['x'],properties:{x:{},y:{}}};
  expect(diff(a,{properties:{z:{}}}).filter(c=>c.risk==='Breaking').map(c=>c.path)).toEqual(['/x','/z']);
});

it('handles nested arrays, escaped keys and type widening',()=>{
  const model = (type:string) => ({items:{properties:{'a/b~':{type}}}});
  expect(diff(model('integer'), model('number'))[0]).toMatchObject({risk:'Breaking',path:'/*/a~1b~0'});
  expect(diff(model('number'),model('integer'))[0].risk).toBe('Review');
});

it('distinguishes enum additions and nullability',()=>{
  expect(diff({enum:['a']},{enum:['a','b']})[0].risk).toBe('Breaking');
  expect(diff({type:'string'},{type:'string',nullable:true})[0].risk).toBe('Breaking');
});

it('recurses through references without infinite expansion',()=>{
  const tree=(type:string)=>({$ref:'#/definitions/node', definitions:{node:{
    properties:{id:{type},child:{$ref:'#/definitions/node'}}
  }}});
  expect(diff(tree('integer'),tree('string')).map(c=>c.path)).toEqual(['/id']);
});

it('ignores key order, annotations and ordering of required fields',()=>{
  expect(diff({required:['x','y'],description:'one'},{description:'two',required:['y','x']})).toEqual([]);
  expect(compare('{"x":0,"y":true}', '{"y":true,"x":0}', 'Responses')).toEqual([]);
});

it('treats missing sample data as evidence for review only',()=>{
  const rows = compare('{"a":[{"name":"A"}],"id":1}', '{"a":[{}],"id":"1","new":false}', 'Responses');
  expect(rows.map(c=>[c.path,c.risk])).toEqual([['/a/0/name','Review'],['/id','Review'],['/new','Info']]);
});

it('reports invalid sides and invalid schemas',()=>{
  expect(()=>compare('{}','{','Responses')).toThrow('Current');
  expect(()=>diff({type:'foo'},{})).toThrow('Previous');
  expect(()=>diff({openapi:'3.0.3'},{})).toThrow('OpenAPI');
});

it('does not confuse null with absent and flags array length changes',()=>{
  expect(compare('null','false','Responses')[0].reason).toBe('Type changed');
  expect(compare('[1]','[]','Responses')[0].reason).toBe('Array length');
  expect(compare('{"a":null}','{}','Responses')[0].reason).toBe('Missing from sample');
});
