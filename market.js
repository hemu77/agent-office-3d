import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHmac,randomBytes} from 'node:crypto';
import {simulate,invoke} from './providers.js';
import {Workflow,running} from './workflow.js';
export {RequestError} from './workflow.js';

export class Market extends Workflow {
  constructor({filename,catalog,providers,demo=false,call=demo?simulate:invoke}) {
    super({catalog,providers,demo,call});
    this.db=new DatabaseSync(filename);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY, token TEXT UNIQUE, data TEXT); CREATE TABLE IF NOT EXISTS agents(id TEXT PRIMARY KEY, data TEXT);');
    this.secret=randomBytes(32);
    this.custom=this.db.prepare('SELECT data FROM agents ORDER BY rowid').all().map(x=>JSON.parse(x.data));
    this.tasks=this.db.prepare('SELECT data FROM tasks ORDER BY rowid DESC').all().map(x=>JSON.parse(x.data));
    for(const task of this.tasks) {
      if(running.has(task.status)||task.status==='queued') this.fail(task,'Server restarted. Verify the last step before retrying.');
    }
  }
  async recommend(b,ranker){
    if(!ranker||!Array.isArray(b.agents)||b.agents.length||typeof b.prompt!=='string'||b.prompt.length>8000)return this.preview(b);
    const documents=b.section==='Auto'&&!b.skill?[...this.catalog.skills,...(this.catalog.guides||[])]:null;
    const signals=await ranker.prepare(this.eligible(),b.prompt,documents);
    return this.preview(b,signals);
  }
  sign(route,nonce){
    return nonce+'.'+createHmac('sha256',this.secret).update(nonce+JSON.stringify(route)).digest('hex');
  }
  issue(route){return this.sign(route,randomUUID())}
  valid(route,token){return this.sign(route,token.split('.')[0])===token}
  insertAgent(a){this.db.prepare('INSERT INTO agents VALUES(?,?)').run(a.id,JSON.stringify(a))}
  deleteAgent(id){this.db.prepare('DELETE FROM agents WHERE id=?').run(id)}
  insertTask(t){
    this.db.prepare('INSERT INTO tasks VALUES(?,?,?)').run(t.id,t.token,JSON.stringify(t));
  }
  writeTask(next){
    const result=this.db.prepare('UPDATE tasks SET data=? WHERE id=?').run(JSON.stringify(next),next.id);
    if(result.changes!==1) throw Error('Task storage changed unexpectedly.');
  }
  close(){
    this.stopped=true;this.busy?.controller.abort();this.db.close();
  }
}
