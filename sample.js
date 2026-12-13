export function demoProvider(provider) {
  return {ready:true,model:'Offline fixture',version:'Demo',detail:'Sample responses only'};
}
export async function simulate({task,agent,stage,signal}) {
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(resolve,1200);
    signal.addEventListener('abort',()=>{clearTimeout(timer);reject(signal.reason)},{once:true});
  });
  const question = stage==='plan' && !task.events.some(e=>e.type==='answer') && /\?|clarify|ask me|question/i.test(task.prompt);
  return {question:question?'Who is the intended audience?':'',message:{
    plan:'Sample plan • Confirm scope, draft the '+(agent.role||task.section).toLowerCase()+' deliverable and ask a teammate to review it.',
    work:'Sample contribution • '+agent.name+(agent.role?' ('+agent.role+')':'')+' drafted a proposed solution and identified one edge case for review.',
    review:'Sample review • The draft covers the brief. Include a recovery step in the final response.',
    result:'Offline walkthrough complete. The team planned, shared a draft and checked it. Launch in live mode to receive an actual deliverable.'
  }[stage]};
}
