/**
 * Concept grammar for US pension field labels. Pure text function.
 * A label is read as a set of concepts, so word order, "date of X" / "X date" and
 * abbreviations do not matter. The vocabulary is closed: one unknown word (Spouse,
 * Early, Termination, Annual, Vesting, Estimated ...) rejects the whole label.
 * A label that fits no field, or more than one, is not a label.
 */
const fold=(s:string)=>s.replace(/[i1|]/g,'l').replace(/0/g,'o');

const VOCABULARY:Record<string,string>={
  person:'participant member employee ee emp part retiree pensioner annuitant',
  id:'id identifier identification',num:'number no num nbr',
  date:'date dt day',birth:'birth born',dob:'dob birthdate',
  hire:'hire hired',employ:'employment employed',doh:'doh',
  ret:'retirement ret retire retired retiring retmt rtmt',
  payable:'benefit benefits bft ben pension annuity',payment:'payment payments pmt pymt',
  amount:'amount amt',income:'income',
  start:'start starts starting started commencement commence commences commencing begin begins beginning',
  effective:'effective',first:'first',original:'original initial',actual:'actual elected selected',
  monthly:'monthly mthly mnthly month mo',
  service:'service svc serv',years:'years year yrs yr',credit:'credited credit credits pensionable accrual accrued',total:'total',
  normal:'normal norm',nr:'nr',nra:'nra',age:'age',
  status:'status',plan:'plan',company:'company',participation:'participation',current:'current'
};
const CONCEPT=new Map<string,string>(Object.entries(VOCABULARY).flatMap(([concept,words])=>
  words.split(' ').map(w=>[fold(w),concept] as const)));
const FILLER=new Set(['of','the','a','your','on','at','in','per','each','payable'].map(fold));

type Has=(...concepts:string[])=>boolean;
type Rule={allowed:string;test:(has:Has)=>boolean};
const RULES:Record<string,Rule>={
  participant_id:{allowed:'person id num plan company',test:h=>h('person')&&h('id','num')},
  date_of_birth:{allowed:'dob birth date person',test:h=>h('dob')||(h('birth')&&h('date'))},
  hire_date:{allowed:'doh hire employ date start first original person company',
    test:h=>h('doh')||(h('date')&&h('hire','employ'))},
  retirement_date:{allowed:'ret payable payment start date effective first actual person',
    test:h=>h('date')&&(!h('effective')||h('ret'))&&(h('start')?h('ret','payable','payment'):
      h('payment')?h('first'):h('ret')&&!h('first'))},
  // Without "monthly" the period is unknown; only the alias list may accept such a label.
  monthly_benefit:{allowed:'monthly payable payment amount income ret actual person',
    test:h=>h('monthly')&&(h('payable','payment','amount')||(h('income')&&h('ret')))},
  service_years:{allowed:'service years credit total payable plan person',
    test:h=>h('service')?h('years','credit'):h('years')&&h('credit')&&!h('total','payable')},
  normal_retirement_age:{allowed:'nra nr normal ret payable age plan person',
    test:h=>h('nra')||(h('age')&&(h('nr')||(h('normal')&&h('ret','payable'))))},
  status:{allowed:'status person plan employ participation current',test:h=>h('status')}
};

function concepts(label:string):Set<string>|null{
  const text=label.toLowerCase().replace(/mm\/dd\/y{2,4}/g,' ').replace(/['’]s\b/g,'').replace(/#/g,' number ');
  const out=new Set<string>();
  for(const chunk of text.split(/\s+/)){
    // "D.O.B." is one abbreviation; "Emp.No." is two.
    const joined=/^([a-z0-9|]\.){2,}[:;,]*$/.test(chunk)?chunk.replace(/\./g,''):chunk;
    for(const raw of joined.split(/[.\-/()$:;,]+/)){
      if(!raw)continue;
      const token=fold(raw);
      if(FILLER.has(token))continue;
      const concept=CONCEPT.get(token);
      if(!concept)return null;
      out.add(concept);
    }
  }
  return out;
}

/** The single pension field this wording can mean, or null. */
export function pensionLabelField(label:string):string|null{
  const found=concepts(label);
  if(!found?.size)return null;
  const has:Has=(...c)=>c.some(x=>found.has(x));
  const fields=Object.entries(RULES).filter(([,rule])=>{
    const allowed=rule.allowed.split(' ');
    return [...found].every(c=>allowed.includes(c))&&rule.test(has);
  });
  return fields.length===1?fields[0][0]:null;
}
