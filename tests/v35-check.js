/* Проверка генераторов V35 (без браузера).
   Запуск: node tests/v35-check.js
   Проверяет все 22 навыка (10 школьных Виленкина + 12 олимпиадных),
   валидность ответов, отсутствие утечки ответа в подсказке, SVG-схемы и мостики. */
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.resolve(__dirname,'..','index.html'),'utf8');
const bankSrc=html.match(/<script id="v30-bank">([\s\S]*?)<\/script>/)[1];
const genSrc=fs.readFileSync(path.resolve(__dirname,'..','v35-generators.js'),'utf8');
const g36Src=fs.readFileSync(path.resolve(__dirname,'..','v36-grades.js'),'utf8');
const win={};
new Function('window',bankSrc)(win);
new Function('window',genSrc)(win);
new Function('window',g36Src)(win);

const SK=new Set(win.V30_SKILLS.map(s=>s.id));
const GEN=win.V35_GEN;
let good=0,bad=0;
const fail=m=>{bad++;console.log('  ✗',m)};
const pass=()=>good++;

const skills=GEN.skills();
if(skills.length<36)fail('слишком мало генераторов: '+skills.length); else pass();

// Все школьные навыки (3 кл., 5 кл., 6 маткласс) обязаны иметь генератор
for(const s of win.V30_SKILLS.filter(x=>x.track==='school'||x.track==='grade3'||x.track==='grade6')){
  if(!GEN.has(s.id))fail('нет генератора для навыка '+s.id); else pass();
}

// Стресс-тест: по 40 генераций на каждый навык и каждый уровень 1..3
for(const sk of skills){
  if(!SK.has(sk))fail('генератор для неизвестного навыка '+sk);
  const texts=new Set();
  for(const lvl of [1,2,3]){
    for(let i=0;i<40;i++){
      const t=GEN.make(sk,lvl);
      if(!t){fail(`null от генератора ${sk} lvl ${lvl}`);continue}
      texts.add(t.text);
      for(const k of ['id','title','text','answer','idea','step','solution']){
        const val=String(t[k]??'').trim();
        if(!val||val==='NaN'||val==='undefined'||val==='Infinity')fail(`пустое/битое поле ${k} в ${sk}: ${val}`);
      }
      if(/NaN|undefined|Infinity/.test(t.text+t.solution+t.step))fail(`NaN/undefined в тексте ${sk}: ${t.text}`);
      if(t.type==='choice'&&(!Array.isArray(t.options)||!t.options.includes(t.answer)))fail(`choice без ответа в options: ${sk}`);
      if(t.barModel){
        const svg=GEN.renderBarModelSvg(t.barModel);
        if(!svg.includes('<svg')||!svg.includes('</svg>'))fail(`битая SVG-схема в ${sk}`);
      }
      // Проверка, что подсказка 3 не выдаёт многозначный числовой ответ целиком (кроме мелких 1-значных)
      if(String(t.answer).length>=2&&/^\d+$/.test(t.answer)&&new RegExp('(^|\\D)'+t.answer+'(\\D|$)').test(t.step)){
        fail(`подсказка 3 выдаёт ответ ${t.answer} в ${sk}: ${t.step}`);
      }
      pass();
    }
  }
  if(texts.size<5)fail(`мало уникальных формулировок в ${sk}: ${texts.size}`); else pass();
}

// Проверка мостиков Школа -> Олимпиада
for(const s of win.V30_SKILLS.filter(x=>x.track==='school')){
  const b=GEN.bridge(s.id);
  if(!b||!b.bridgeFrom||!SK.has(b.skill))fail('сломан мостик для '+s.id); else pass();
}

console.log(`Итог V35: ${good} проверок пройдено, ${bad} ошибок; генераторов: ${skills.length}`);
process.exit(bad?1:0);
