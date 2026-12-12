export const sections=['Frontend','Backend','Research','General'];
export function classify(s) {
  s=s.replace(/[-_]/g,' ');
  if(/\b(research|search|sources?|literature|survey|compare|analysis|studies|evidence|investigate|benchmark|paper|citations?|data science)\b/i.test(s)) return 'Research';
  if(/\b(front ?end|ui|ux|interface|page|layout|css|html|react|dashboard|mobile|landing|website|3d|threejs|figma|visual|animation|video|graphics|art|hyperframes|remotion|playwright|game|browser|accessibility|motion|mvp)\b/i.test(s)) return 'Frontend';
  if(/\b(back ?end|server|api|endpoint|db|sql|database|auth|authentication|worker[s]?|cloudflare|deploy|service|schema|storage|migration|security|docker|integration|code|serverless|cli|architecture|correctness)\b/i.test(s)) return 'Backend';
  if(/\b(design|web)\b/i.test(s)) return 'Frontend';
  return 'General';
}
const roles={
  Frontend:['Interface engineer','Interaction designer'],
  Backend:['Backend engineer','Reliability reviewer'],
  Research:['Research analyst','Evidence reviewer'],
  General:['Codex','Claude']
};
export const builtin=sections.flatMap(section=>['codex','claude'].map((provider,i)=>({
  id:provider+'-'+section.toLowerCase(),name:roles[section][i],section,provider,custom:false,skill:'',
  instructions:section==='General'?'Collaborate on the brief. Identify assumptions and return a usable answer.':
    'Bring the perspective of a '+roles[section][i].toLowerCase()+'. Make concrete contributions and challenge unsupported claims.'
})));
const standards={
 Frontend:'Trace one interaction from input to visible state. Cover keyboard access, small screens, loading, failure and recovery. For a visual verdict require a render at a stated viewport. Keep unobserved behavior labeled.',
 Backend:'Trace one real caller through validation, storage and response. Check authorization, replay, cancellation and a partial write. Identify the invariant, a counterexample and the smallest useful regression test.',
 Research:'Define the question and population. Separate observations from interpretation. Compare competing explanations. Give source locations only for supplied evidence. Flag missing primary evidence and uncertainty.',
 General:'Map the requested outcome to an owner and a discriminating check. Separate verified facts, unknowns and the next action. Protect user data and preserve the requested scope.'
};
export function discipline(section){
  return 'Use compact prose and the smallest safe solution. Preserve exact technical details, accessibility and validation. Never fabricate tests, sources or results. Ask only about consequential missing decisions. Do not spawn other agents. '+standards[section];
}
