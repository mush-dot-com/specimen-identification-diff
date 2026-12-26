import test from 'node:test';
import assert from 'node:assert/strict';
import { diffIdentification as diff } from 'specimen-identification-diff';
const name = canonical => ({canonical});
const empty = {changes:[],hints:[]};
const hint = (code, ...fields) => ({code,fields});
test('empty snapshots, identical fields and ignored extras produce no change',()=>{
  assert.deepEqual(diff({},{}), empty);
  assert.deepEqual(diff({canonical:'Exempla ficta', unrelated:'x'},{canonical:'Exempla ficta', unrelated:'y'}),empty);
});
test('authorship-only example leaves all other fields untouched',()=>{
  const a={canonical:'Exempla ficta',authorship:'A Demo',identifiedBy:'班 甲',dateIdentified:'2000-02'};
  assert.deepEqual(diff(a,{...a,authorship:'A. Demo'}),{changes:[{field:'authorship',from:'A Demo',to:'A. Demo'}],hints:[]});
});
test('one-letter change is factual plus a non-authoritative hint, never a correction',()=>{
  const res=diff(name('Exempla ficta'),name('Exempla ficti'));
  assert.deepEqual(res,{changes:[{field:'canonical',from:'Exempla ficta',to:'Exempla ficti'}],hints:[
    {code:'POSSIBLE_EPITHET_TYPO',fields:['canonical'],operation:'substitution'}]});
});
test('single insertion or deletion at head, middle and tail is directional',()=>{
  for(const [short,long] of [['icta','ficta'],['fita','ficta'],['fict','ficta']]) {
    const a=name('Exempla '+short), b=name('Exempla '+long);
    assert.equal(diff(a,b).hints[0].operation,'insertion');
    assert.equal(diff(b,a).hints[0].operation,'deletion');
  }
});
test('different genus, qualifiers, abbreviations, authors, markers and transposition do not get typo hints',()=>{
  for(const [a,b] of [['Exempla ficta','Demana ficti'],['Exempla cf. ficta','Exempla cf. ficti'],
    ['E. ficta','E. ficti'],['Exempla ficta (Demo)','Exempla ficti (Demo)'],['Exempla sp','Exempla spa'],
    ['Exempla acta','Exempla cata'],['Exempla ficta','Exempla nova'],['Exempla 属🪲','Exempla 属🪰']]) {
    const result=diff(name(a),name(b));assert.equal(result.changes.length,1);assert.deepEqual(result.hints,[]);
  }
});
test('supplementary Latin character is one code point even when insertion takes two UTF-16 units',()=>{
  // U+1DF00 LATIN SMALL LETTER FENG DIGRAPH WITH TRILL.
  const result=diff(name('Exempla ficta'),name('Exempla fic\u{1df00}ta'));
  assert.equal(result.hints[0].operation,'insertion');
  assert.equal(result.changes[0].to,'Exempla fic\u{1df00}ta');
});
test('NFC-only change preserves decomposed and composed strings independently',()=>{
  const from='Exempla cafe\u0301a', to='Exempla caféa';
  assert.deepEqual(diff(name(from),name(to)),{changes:[{field:'canonical',from,to}],hints:[hint('UNICODE_NORMALIZATION_ONLY','canonical')]});
});
test('whitespace difference is not labelled a spelling error',()=>{
  const from='  Exempla\t ficta\r\n', to='Exempla\u3000ficta';
  assert.deepEqual(diff(name(from),name(to)),{changes:[{field:'canonical',from,to}],hints:[hint('WHITESPACE_ONLY','canonical')]});
});
test('absent/null/empty/cleared strings are not flattened into one state',()=>{
  for(const [a,b,from,to] of [[{},name(''),undefined,''],[name('x'),name(''),'x',''],
    [name(null),{},null,undefined],[name(null),name(''),null,'']]) {
    assert.deepEqual(diff(a,b),{changes:[{field:'canonical',from,to}],hints:[]});
  }
  assert.deepEqual(diff(name(''),name('')),empty);
});
test('role swap produces two raw changes plus a hint; shared/blank names are not swaps',()=>{
  const a={authorship:'A. Demo',identifiedBy:'B 仮'}, b={authorship:'B 仮',identifiedBy:'A. Demo'};
  assert.deepEqual(diff(a,b),{changes:[{field:'authorship',from:'A. Demo',to:'B 仮'},
    {field:'identifiedBy',from:'B 仮',to:'A. Demo'}],hints:[hint('POSSIBLE_ROLE_SWAP','authorship','identifiedBy')]});
  assert.deepEqual(diff({authorship:'',identifiedBy:'B'},{authorship:'B',identifiedBy:''}).hints,[]);
});
test('mixed field order is fixed; dates retained verbatim without inferring dates or reordering history',()=>{
  const a={identifiedBy:'A',dateIdentified:'early 2020'}, b={dateIdentified:'2019-02',identifiedBy:'B'};
  assert.deepEqual(diff(a,b).changes,[{field:'identifiedBy',from:'A',to:'B'},
    {field:'dateIdentified',from:'early 2020',to:'2019-02'}]);
  assert.deepEqual(diff(b,a).changes[1],{field:'dateIdentified',from:'2019-02',to:'early 2020'});
  assert.deepEqual(diff(b,{...b,dateIdentified:null}).changes[0],{field:'dateIdentified',from:'2019-02',to:null});
});
test('wrong input or field type fails without string coercion',()=>{
  for(const bad of [null,[],42,'',new Date(),new Map(),Object.create({canonical:'inherited'})]) {
    assert.throws(()=>diff(bad,{}),TypeError);assert.throws(()=>diff({},bad),TypeError);
  }
  for(const bad of [undefined,false,3,{},[],new Date()]) assert.throws(()=>diff({canonical:bad},{}),TypeError);
  assert.throws(()=>diff(),TypeError);
});
test('immune to input mutation: frozen snapshots, null-prototypes, no evaluation of getters',()=>{
  const a=Object.freeze(Object.assign(Object.create(null),{canonical:'Exempla ficta'})), b=Object.freeze(name('Exempla fictu'));
  assert.deepEqual(diff(a,b),diff(a,b));const prior=diff(a,b);prior.changes[0].to='X';
  assert.equal(a.canonical,'Exempla ficta');assert.equal(b.canonical,'Exempla fictu');assert.equal(diff(a,b).changes[0].to,b.canonical);
  const getter={get canonical(){throw Error('getter invoked')}};
  assert.throws(()=>diff(getter,{}),TypeError);
  assert.deepEqual(diff({get privateMemo(){throw Error('unrelated getter invoked')}},{}),empty);
});
test('very long tokens: single edit still detected without quadratic edit-distance matrix',()=>{
  const s='a'.repeat(8000);assert.equal(diff(name('Exempla '+s),name('Exempla '+s+'z')).hints[0].operation,'insertion');
});
test('independent whitespace-only and Unicode normalization-only across all four fields',()=>{
  const wsBefore={canonical:'Exempla ficta',authorship:'A. Demo',identifiedBy:'B 仮',dateIdentified:'2020-01'};
  const wsAfter={canonical:' Exempla  ficta ',authorship:'A.\tDemo',identifiedBy:'B\u3000仮',dateIdentified:'2020-01\r\n'};
  const rWs=diff(wsBefore,wsAfter);
  assert.equal(rWs.changes.length,4);
  assert.deepEqual(rWs.hints,['canonical','authorship','identifiedBy','dateIdentified'].map(f=>hint('WHITESPACE_ONLY',f)));
  assert.equal(rWs.changes[0].from,'Exempla ficta');
  assert.equal(rWs.changes[0].to,' Exempla  ficta ');

  const normBefore={canonical:'Exempla cafe\u0301a',authorship:'De\u0301mo',identifiedBy:'カ\u3099',dateIdentified:'2020'};
  const normAfter={canonical:'Exempla caféa',authorship:'Démo',identifiedBy:'ガ',dateIdentified:'2020'};
  const rNorm=diff(normBefore,normAfter);
  assert.equal(rNorm.changes.length,3);
  assert.deepEqual(rNorm.hints,['canonical','authorship','identifiedBy'].map(f=>hint('UNICODE_NORMALIZATION_ONLY',f)));
  assert.equal(rNorm.changes[2].from,'カ\u3099');
  assert.equal(rNorm.changes[2].to,'ガ');
});
test('clearing/blanking across all four fields emits changes only with no false hints',()=>{
  const before={canonical:'Exempla ficta',authorship:'A. Demo',identifiedBy:'B. Demo',dateIdentified:'2024-05'};
  const rEmpty=diff(before,{canonical:'',authorship:'',identifiedBy:'',dateIdentified:''});
  assert.equal(rEmpty.changes.length,4);
  assert.deepEqual(rEmpty.hints,[]);
  const rNull=diff(before,{canonical:null,authorship:null,identifiedBy:null,dateIdentified:null});
  assert.equal(rNull.changes.length,4);
  assert.deepEqual(rNull.hints,[]);
  const rMissing=diff(before,{});
  assert.deepEqual(rMissing.changes.map(c=>[c.field,c.to]),[
    ['canonical',undefined],['authorship',undefined],['identifiedBy',undefined],['dateIdentified',undefined]
  ]);
  assert.deepEqual(rMissing.hints,[]);
});
test('opt-in detectTransposition emits separate hint without altering raw changes or history',()=>{
  const rDefault=diff(name('Exempla acta'),name('Exempla cata'));
  assert.deepEqual(rDefault.hints,[]);

  const rOpt=diff(name('Exempla acta'),name('Exempla cata'),{detectTransposition:true});
  assert.deepEqual(rOpt.changes,[{field:'canonical',from:'Exempla acta',to:'Exempla cata'}]);
  assert.deepEqual(rOpt.hints,[hint('POSSIBLE_EPITHET_TRANSPOSITION','canonical')]);

  const rSupp=diff(name('Exempla a\u{1df00}ta'),name('Exempla \u{1df00}ata'),{detectTransposition:true});
  assert.deepEqual(rSupp.hints,[hint('POSSIBLE_EPITHET_TRANSPOSITION','canonical')]);

  const rNonAdj=diff(name('Exempla abcd'),name('Exempla dbca'),{detectTransposition:true});
  assert.deepEqual(rNonAdj.hints,[]);

  for(const bad of [null,[],{detectTransposition:'yes'},{extra:true}]){
    assert.throws(()=>diff({},{},bad),TypeError);
  }
});
