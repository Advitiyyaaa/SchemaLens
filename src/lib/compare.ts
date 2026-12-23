import { compileSchema } from './validate';

export type Mode = 'Responses' | 'Schemas';
export type Risk = 'Breaking' | 'Review' | 'Info';
export type Change = { path: string; risk: Risk; reason: string; before: string; after: string };
type Obj = Record<string, unknown>;
const object = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const type = (v: unknown) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
const pathOf = (path: string, key: string) => path + '/' + key.replaceAll('~','~0').replaceAll('/','~1');
const label = (v: unknown) => v === undefined ? 'Absent' : JSON.stringify(v).slice(0,120);
const shape = (v: unknown) => object(v) ? String(v.type ?? 'schema') : label(v);
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const keys = (a: Obj,b: Obj) => new Set([...Object.keys(a), ...Object.keys(b)]);

function read(text: string, mode: Mode, side: string): unknown {
  try {
    const value = JSON.parse(text);
    if (mode === 'Schemas') {
      if (object(value) && ('openapi' in value || 'swagger' in value)) throw Error('Use the OpenAPI button to select a response schema.');
      compileSchema(value);
    }
    return value;
  } catch (err) {
    throw Error(side + ' · ' + (err instanceof Error ? err.message : 'Invalid input'));
  }
}

export function compare(left: string, right: string, mode: Mode): Change[] {
  const oldRoot = read(left,mode,'Previous');
  const newRoot = read(right,mode,'Current');
  const changes: Change[] = [];
  function add(path: string,risk: Risk, reason: string,before: string,after: string) {
    if (changes.length >= 1000) throw Error('More than 1,000 differences. Compare a smaller section.');
    changes.push({ path:path || '(root)',risk,reason,before,after });
  }

  function sample(a: unknown,b: unknown,path: string) {
    if (a === b) return;
    if (a === undefined || b === undefined) {
      add(path, b === undefined ? 'Review' : 'Info', b === undefined ? 'Missing from sample' : 'Added to sample',
        a === undefined ? 'Absent' : type(a), b === undefined ? 'Absent' : type(b));
    } else if (type(a) !== type(b)) {
      add(path,'Review','Type changed',type(a),type(b));
    } else if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) add(path,'Info','Array length',String(a.length),String(b.length));
      for (let i=0;i<Math.min(a.length,b.length);i++) sample(a[i],b[i],pathOf(path,String(i)));
    } else if (object(a) && object(b)) {
      for (const key of keys(a,b)) sample(Object.hasOwn(a,key) ? a[key] : undefined,
        Object.hasOwn(b,key) ? b[key] : undefined,pathOf(path,key));
    } else add(path,'Info','Value changed',label(a),label(b));
  }

  function resolve(root: unknown, node: unknown): unknown {
    const seen = new Set<string>();
    while (object(node) && typeof node.$ref === 'string') {
      const ref = node.$ref;
      if (seen.has(ref) || !ref.startsWith('#')) throw Error('Only resolvable local schema references are supported.');
      seen.add(ref);
      if (Object.keys(node).some(k => !['$ref','$schema','definitions','$defs','title','description'].includes(k))) {
        throw Error('Comparison does not support constraints alongside a reference.');
      }
      node = root;
      for (const token of decodeURIComponent(ref.slice(1)).split('/').slice(1)) {
        const key = token.replaceAll('~1','/').replaceAll('~0','~');
        if ((!object(node) && !Array.isArray(node)) || !Object.hasOwn(node,key)) throw Error('Unresolved local reference.');
        node = (node as Obj)[key];
      }
    }
    return node;
  }

  const visiting = new Map<Obj, Set<Obj>>();
  function schema(old: unknown,next: unknown,path: string) {
    const a = resolve(oldRoot,old), b = resolve(newRoot,next);
    if (a === b) return;
    if (!object(a) || !object(b)) {
      add(path,'Review','Schema changed',shape(a),shape(b));
      return;
    }
    const pairs = visiting.get(a) ?? new Set<Obj>();
    if (pairs.has(b)) return;
    visiting.set(a,pairs);
    pairs.add(b);
    function types(o: Obj) {
      const values = typeof o.type === 'string' ? [o.type] : list(o.type).map(String);
      if (o.nullable === true) values.push('null');
      return [...new Set(values)].sort();
    }
    const from = types(a), to = types(b);
    if (String(from) !== String(to)) {
      const wider = from.length > 0 && (!to.length || to.some(t => !from.includes(t) && !(t === 'integer' && from.includes('number'))));
      add(path,wider ? 'Breaking' : 'Review','Type changed',from.join(' | ') || 'Any',to.join(' | ') || 'Any');
    }
    const ap = object(a.properties) ? a.properties : {};
    const bp = object(b.properties) ? b.properties : {};
    const ar = list(a.required).map(String), br = list(b.required).map(String);
    for (const key of new Set([...keys(ap,bp),...ar,...br])) {
      const p = pathOf(path,key);
      const was = ar.includes(key), now = br.includes(key);
      const had = Object.hasOwn(ap,key), has = Object.hasOwn(bp,key);
      if (had && !has) add(p,was ? 'Breaking' : 'Review','Field definition removed',shape(ap[key]),'Undeclared');
      if (!had && has) add(p,a.additionalProperties === false ? 'Breaking' : 'Info','Field added','Undeclared',shape(bp[key]));
      if (was !== now && !(had && !has && !now)) add(p,was ? 'Breaking' : 'Review',was ? 'Required guarantee lost' : 'Newly required',
        was ? 'Required' : 'Optional',now ? 'Required' : 'Optional');
      if (had && has) schema(ap[key],bp[key],p);
    }
    if (a.items !== undefined || b.items !== undefined) schema(a.items ?? true,b.items ?? true,path+'/*');
    const skip = new Set(['properties','items','type','required','nullable','title','description','example','examples','default',
      'deprecated','$schema','$defs','definitions','$comment']);
    for (const key of keys(a,b)) {
      if (skip.has(key)) continue;
      if (['allOf','oneOf','anyOf','not','if','then','else','patternProperties','prefixItems','dependentSchemas','additionalProperties'].includes(key)
        && (JSON.stringify(a[key])?.includes('"$ref"') || JSON.stringify(b[key])?.includes('"$ref"'))) {
        add(path,'Review',key + ' contains references', 'Check manually','Check manually');
        continue;
      }
      const x = a[key], y = b[key];
      if (JSON.stringify(x) === JSON.stringify(y)) continue;
      const expanded = key === 'enum' && Array.isArray(x) && (!Array.isArray(y) ||
        y.some(v => !x.some(old => JSON.stringify(old) === JSON.stringify(v))));
      add(path, expanded ? 'Breaking' : 'Review', key + ' changed',label(x),label(y));
    }
    pairs.delete(b);
  }

  if (mode === 'Responses') sample(oldRoot,newRoot,'');
  else schema(oldRoot,newRoot,'');
  const priority = { Breaking:0, Review:1, Info:2 };
  return changes.sort((a,b) => priority[a.risk] - priority[b.risk]);
}
