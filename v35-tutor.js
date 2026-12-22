/* ============================================================
   V35 — ТЕРПЕЛИВЫЙ СОКРАТОВСКИЙ РЕПЕТИТОР (v35-tutor.js)
   ------------------------------------------------------------
   Правила работы репетитора:
   1. Начинает с вопроса: «Как ты думаешь, что здесь нужно сделать?»
   2. Задаёт только ОДИН вопрос за раз и ждёт ответа ребёнка.
   3. Подсказка 1 — короткое направление мысли простыми словами (5 класс).
   4. Подсказка 2 — конкретный первый шаг + SVG-схема (если есть), без ответа.
   5. На 3-й раз — разбирает ПОХОЖИЙ ПРИМЕР НА ДРУГИХ ЦИФРАХ и возвращает
      ребёнка к его задаче.
   6. При неверном ответе — задаёт наводящий вопрос, помогающий самому
      заметить свою ошибку (никогда не называя готовый ответ).
   7. После верного ответа — просит объяснить решение своими словами.
   ============================================================ */
(function(global){
'use strict';

function parseNum(s){
  const m=String(s??'').trim().replace(/−/g,'-').replace(',','.').match(/^-?\d+(?:\.\d+)?$/);
  return m?Number(m[0]):null;
}

/* ---------- похожий пример на ДРУГИХ числах ---------- */
function makeSimilarExample(t,skObj,GEN){
  // 1. Если для навыка есть генератор — генерируем живой похожий пример с другими цифрами
  if(GEN&&GEN.has(t.skill)){
    let fallback=null;
    for(let tries=0;tries<16;tries++){
      const cand=GEN.make(t.skill,t.lvl);
      if(!cand||cand.errorFind)continue;
      if(cand.text===t.text||String(cand.answer)===String(t.answer))continue;
      // идеально — совпал и тип (title) задачи, но числа другие
      if(cand.title===t.title)return formatGenExample(cand);
      if(!fallback)fallback=cand;
    }
    if(fallback)return formatGenExample(fallback);
  }
  // 2. Иначе берём разобранный пример из урока навыка (на других числах)
  const ex=skObj&&skObj.lesson&&skObj.lesson.examples&&skObj.lesson.examples[0];
  if(ex){
    return {
      text:ex.text,
      steps:Array.isArray(ex.steps)?ex.steps:[String(ex.steps||'')],
      answer:String(ex.answer),
      barModel:null
    };
  }
  return null;
}

function formatGenExample(cand){
  // Разбиваем cand.solution на аккуратные шаги для понятного чтения пятиклассником
  const raw=String(cand.solution||'').trim();
  const steps=raw
    .split(/(?=\d+\)\s)|(?<=✓\.)\s+|(?<=\.)\s+(?=[А-ЯЁA-Z0-9(−-])/)
    .map(s=>s.trim())
    .filter(Boolean);
  return {
    text:cand.text,
    steps:steps.length?steps:[raw],
    answer:String(cand.answer),
    barModel:cand.barModel||null
  };
}

/* ---------- умный вопрос, помогающий самому заметить ошибку ---------- */
function smartErrorQuestion(t,userVal){
  const u=parseNum(userVal),a=parseNum(t.answer);
  if(u!==null&&a!==null&&u!==a){
    // 1. Потерян или перепутан знак
    if(a!==0&&Math.abs(u+a)<1e-6){
      return 'Почти попал(а)! Проверь знак: по смыслу задачи ответ должен быть положительным или отрицательным?';
    }
    // 2. Сдвинута запятая в 10 или 100 раз
    if(a!==0&&(Math.abs(u/a-10)<1e-4||Math.abs(u/a-0.1)<1e-4||Math.abs(u/a-100)<1e-4||Math.abs(u/a-0.01)<1e-4)){
      return 'Цифры очень похожи на верные! Проверь, на том ли месте стоит запятая и сколько знаков после неё должно быть?';
    }
    // 3. Ошибка ровно в 2 раза
    if(a>0&&(Math.abs(u*2-a)<1e-4||Math.abs(u/2-a)<1e-4)){
      if(t.skill==='s_geom'||t.skill==='figures')return 'Твой ответ отличается ровно в 2 раза! Проверь: у прямоугольника 4 стороны — ты не забыл(а) умножить сумму сторон на 2 (или разделить периметр пополам)?';
      if(t.skill==='tournament')return 'Твой ответ отличается ровно в 2 раза! Подумай: каждая партия или рукопожатие связывает двоих — не посчитали ли мы их дважды?';
      return 'Твой ответ отличается ровно в 2 раза! Проверь каждый шаг: не забыл(а) ли ты умножить или разделить на 2?';
    }
    // 4. Ошибка ровно на 1
    if(Number.isInteger(u)&&Number.isInteger(a)&&Math.abs(u-a)===1){
      if(t.skill==='guarantee')return 'Очень близко — разница всего на 1! Проверь: ты посчитал(а) худший случай и добавил(а) ещё +1 для гарантии?';
      if(t.skill==='word')return 'Очень близко — разница всего на 1! Проверь: в задаче спрашивают про части/этажи или про распилы/пролёты между ними?';
      return 'Очень близко — разница всего на 1! Перепроверь последний шаг вычислений: где могла потеряться или добавиться единица?';
    }
    // 5. Дроби и проценты: перепутали целое и часть
    if(t.skill==='s_frac'||t.skill==='s_pct'){
      if(u>a*1.4)return 'Посмотри на своё число — оно получилось заметно больше, чем должно быть. Спроси себя: нам известно всё целое или только его часть?';
      if(u>0&&u<a*0.7)return 'Посмотри на своё число — оно получилось заметно меньше, чем должно. Проверь: ты нашёл(ла) одну долю (или 1%) и умножил(а) на нужное число долей?';
    }
  }
  // Тематические наводящие вопросы без раскрытия ответа
  if(t.skill==='s_arith')return 'Проверь порядок действий: сначала скобки и степени, потом умножение и деление слева направо, и только в конце сложение и вычитание. На каком шаге могло сбиться?';
  if(t.skill==='s_motion'||t.skill==='motion')return 'Давай проверим ход мысли: в этой задаче скорости нужно складывать или вычитать? И правильно ли выбрано действие из формулы s = v · t?';
  if(t.skill==='s_eq')return 'Попробуй подставить своё число вместо x в исходное уравнение — равенство сходится? Какое действие ты «снял(а)» первым?';
  if(t.skill==='s_geom'||t.skill==='figures')return 'Проверь, что именно спрашивают в задаче: периметр (границу), площадь (внутри), объём или угол? Все ли стороны и единицы учтены?';
  if(t.skill==='s_div')return 'Проверь делимость: делится ли твоё число (или сумма цифр) без остатка по условию задачи?';
  if(t.skill==='reverse')return 'Проверь обратный ход с конца: каждое ли действие ты заменил(а) на противоположное в правильном порядке?';
  return 'Не страшно, ошибка — это подсказка! Перечитай вопрос задачи и проверь: какое действие ты сделал(а) первым и всё ли учтено из условия?';
}

/* ---------- состояние и шаги диалога репетитора ---------- */
function initTutorState(){
  return {
    open:true,
    stage:0, // 0: ждём первую мысль, 1: подсказка 1, 2: подсказка 2, 3: похожий пример на других числах
    log:[{
      who:'tutor',
      text:'Давай разберёмся вместе, не торопясь! Как ты думаешь, что здесь нужно сделать?'
    }]
  };
}

function advanceTutor(state,t,skObj,GEN,kidReply,wantHint){
  if(!state)state=initTutorState();
  const reply=String(kidReply||'').trim();
  if(reply)state.log.push({who:'kid',text:reply});
  else if(wantHint)state.log.push({who:'kid',text:state.stage===2?'Покажи похожий пример на других числах':'Мне нужна небольшая подсказка'});

  const gradeNote=skObj&&skObj.grade===6?' (это тема с опережением — 6 класс, поэтому не торопись!)':'';

  if(state.stage===0){
    state.stage=1;
    const prefix=reply?'Хорошая попытка! Давай оттолкнёмся от неё. ':'Ничего страшного, сейчас вместе нащупаем путь! ';
    const idea=t.idea?`${t.idea}.`:(skObj?skObj.hint:'Посмотри внимательно на числа и вопрос задачи.');
    state.log.push({
      who:'tutor',
      text:`${prefix}Подсказка 1${gradeNote}: ${idea} Как ты думаешь, какое самое первое действие мы сделаем?`
    });
    return {state,hintLevel:1};
  }

  if(state.stage===1){
    state.stage=2;
    const prefix=reply?'Спасибо, что попробовал(а)! Давай уточним первый шаг. ':'Дам ещё одну небольшую подсказку. ';
    state.log.push({
      who:'tutor',
      text:`${prefix}Подсказка 2: ${t.step} Попробуй выполнить только этот первый шаг — что у тебя получится?`,
      showBarModel:!!t.barModel
    });
    return {state,hintLevel:2};
  }

  if(state.stage===2){
    state.stage=3;
    const ex=makeSimilarExample(t,skObj,GEN);
    if(ex){
      state.log.push({
        who:'tutor',
        text:'Если всё ещё трудно — давай разберём ПОХОЖИЙ пример на других числах, а потом сразу вернёмся к твоей задаче!',
        example:ex
      });
      state.log.push({
        who:'tutor',
        text:'Теперь вернёмся к нашей задаче! Попробуй сделать точно такие же шаги со своими числами и впиши ответ в поле выше.'
      });
    }else{
      state.log.push({
        who:'tutor',
        text:`Попробуй ещё раз пройти по шагам: ${t.step} Запиши на черновике промежуточный результат и попробуй ввести ответ выше.`
      });
    }
    return {state,hintLevel:3};
  }

  // stage >= 3: поддерживаем и возвращаем к задаче, не раскрывая ответ
  state.log.push({
    who:'tutor',
    text:reply
      ?'Отлично, что рассуждаешь! Проверь этот шаг по образцу похожего примера выше и попробуй ввести итоговый ответ в поле задачи — я проверю.'
      :'Сравни свою задачу с похожим примером выше: какие числа у тебя стоят на тех же местах? Попробуй посчитать и вписать ответ — я проверю!'
  });
  return {state,hintLevel:3};
}

function addErrorFeedback(state,t,userVal){
  if(!state||!state.open)return state;
  const q=smartErrorQuestion(t,userVal);
  state.log.push({who:'tutor',text:`Ответ «${String(userVal).trim()}» пока не подошёл. ${q}`});
  return state;
}

global.V35_TUTOR={
  init:initTutorState,
  advance:advanceTutor,
  addError:addErrorFeedback,
  smartErrorQuestion,
  makeSimilarExample
};

})(typeof window!=='undefined'?window:globalThis);
