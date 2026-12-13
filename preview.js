import {Workflow} from './workflow.js';
import {builtin,discipline} from './shared.js';
import {demoProvider,simulate} from './sample.js';

import {people} from './people.js';

function sampleCatalog(){
  const agents=builtin.map(a=>({...a,instructions:discipline(a.section)})),skills=[];
  let lead;
  for(const {alias:name,section,role,focus,lead:isLead} of people){
    const id='sample-'+agents.length,provider=agents.length%2?'claude':'codex';
    const instructions='Your specialty is '+role+'. '+focus+' '+discipline(section);
    const skill={id:id+'-method',name:role,alias:name,body:instructions,providers:[provider],section,identical:false};
    skills.push(skill);
    const a={id,name,role,description:role,section,provider,instructions,skill:skill.id,variants:[skill.id],persona:true,imported:true,custom:false};
    if(isLead)lead=a;
    else Object.assign(a,{parent:lead.id,parentName:lead.name});
    agents.push(a);
  }
  return {agents,skills,guides:[]};
}
class Preview extends Workflow {
  constructor(){
    super({catalog:sampleCatalog(),providers:{codex:demoProvider(),claude:demoProvider()},demo:true,call:simulate});
  }
  issue(route){
    this.pending={token:crypto.randomUUID(),body:JSON.stringify(route)};
    return this.pending.token;
  }
  valid(route,token){return token===this.pending?.token&&this.pending.body===JSON.stringify(route)}
  // The shared workflow already tracks state in memory. Never persist visitor input.
  insertAgent(){}
  deleteAgent(){}
  insertTask(){}
  writeTask(){}
  post(path,body){
    if(path==='preview')return this.preview(body);
    if(path==='tasks')return this.create(body);
    if(path==='agents')return this.addAgent(body);
    const [resource,id,action]=path.split('/');
    if(resource==='agents'&&action==='remove')return this.removeAgent(id);
    if(resource==='tasks'&&['approve','answer','cancel','retry'].includes(action))return this.action(id,action,body);
    throw Error('Unknown action.');
  }
}
export function createPreview(){return new Preview()}
