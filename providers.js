import {spawn} from 'node:child_process';
import {existsSync, readFileSync, mkdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join, delimiter} from 'node:path';
import {fileURLToPath} from 'node:url';
export {demoProvider,simulate} from './sample.js';
import {parse} from 'smol-toml';

const root = fileURLToPath(new URL('.',import.meta.url));
const schema = join(root,'reply.schema.json');
const work = join(root,'work','empty');
const configFile = join(process.env.CODEX_HOME || join(homedir(),'.codex'),'config.toml');
const win = process.platform==='win32';
const paths = (process.env.PATH||'').split(delimiter).filter(Boolean);
const bin = (name,candidates) => {
  const file = [...candidates,...paths.map(dir=>join(dir,name+(win?'.exe':'')))].find(x=>x && existsSync(x));
  return file || null;
};
const cli = {
  codex: bin('codex',[process.env.MARKET_CODEX,process.env.CODEX_APP_RUNTIME_CLI_PATH,...paths.map(dir=>join(dir,'codex.exe')),...paths.map(dir=>join(dir,'node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe'))]),
  claude: bin('claude',[process.env.MARKET_CLAUDE,...paths.map(dir=>join(dir,'node_modules/@anthropic-ai/claude-code/bin/claude.exe')),join(homedir(),'.local/bin/claude.exe')])
};
function getModel() {
  try { return parse(readFileSync(configFile,'utf8')).model } catch { return null }
}
const model = {codex:process.env.MARKET_CODEX_MODEL || getModel() || 'default',claude:process.env.MARKET_CLAUDE_MODEL || 'default'};
export const codexPath=cli.codex;
const loginError = {codex:'Run codex login in a terminal.',claude:'Run claude auth login in a terminal.'};
function run(provider,args,input,signal,limit=150000) {
  if(!cli[provider]) throw Error('Install '+provider+' CLI and restart the market.');
  signal?.throwIfAborted();
  mkdirSync(work,{recursive:true});
  return new Promise((resolve,reject)=>{
    // Only fixed executable paths and configuration enter argv. Prompts always use stdin.
    const child = spawn('rtk',['proxy',cli[provider],...args],{cwd:work,windowsHide:true,shell:false,
      env:{...process.env,NO_COLOR:'1',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1'}});
    let out='',err='',fault;
    const stop = reason=>{
      if(fault) return;
      fault=Error(reason);
      if(!child.pid) return;
      if(win) {
        const kill=spawn('rtk',['proxy','taskkill.exe','/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});
        kill.on('error',()=>child.kill());
        kill.on('close',code=>{ if(code) child.kill() });
      } else child.kill('SIGKILL');
    };
    const abort=()=>stop('Cancelled');
    signal?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(()=>stop('The '+provider+' call timed out. Check the CLI before retrying.'),limit);
    child.stdout.setEncoding('utf8').on('data',chunk=>{
      if(out.length<512000) out+=chunk;
      if(out.length>512000) stop('CLI output limit exceeded.');
    });
    child.stderr.setEncoding('utf8').on('data',chunk=>{err=(err+chunk).slice(-8000)});
    child.stdin.on('error',()=>{});
    child.on('error',()=>{fault=Error('Could not start RTK. Check the installation and PATH.')});
    child.on('close',code=>{
      clearTimeout(timer);
      signal?.removeEventListener('abort',abort);
      if(fault) return reject(fault);
      if(code) {
        const reason = /not logged in|401|unauthorized|authenticat|login required/i.test(err+out) ? loginError[provider]
          : /usage limit|rate limit|quota|429/i.test(err+out) ? 'Account usage limit reached. Retry later.'
          : /model.{0,60}(not supported|does not exist|not available)/i.test(err+out) ? 'Model unavailable. Check your configured model.'
          : /connection|connect to|transport|network|stream disconnected/i.test(err) ? 'Network error. Check the CLI connection.'
          : 'CLI exited with code '+code+'. Check your local CLI version, sign-in and model.';
        return reject(Error(provider+' · '+reason));
      }
      resolve({out,err});
    });
    child.stdin.end(input||'');
  });
}
export async function probe(provider) {
  const info={ready:false,model:model[provider],version:'',detail:''};
  try {
    info.version=(await run(provider,['--version'],'',null,8000)).out.trim().slice(0,80);
    const result=await run(provider,provider==='codex'?['login','status']:['--safe-mode','auth','status','--json'],'',null,10000);
    info.ready=provider==='claude'?JSON.parse(result.out).loggedIn===true:/\blogged in\b/i.test(result.err+result.out)&&!/not logged in/i.test(result.err+result.out);
    info.detail=info.ready?'Signed in':loginError[provider];
  } catch(e) {info.detail=e.message.includes('exited with')? loginError[provider]:e.message}
  return info;
}
const disabled=['hooks','apps','plugins','multi_agent','shell_tool','unified_exec','computer_use','in_app_browser','image_generation','view_image','skill_search','skill_mcp_dependency_install'];
export function argsFor(provider,requestedModel) {
  if(provider==='claude') return ['--safe-mode','--restricted','--print','--tools','','--strict-mcp-config','--no-session-persistence','--permission-mode','dontAsk',
    '--output-format','json','--json-schema',JSON.stringify(JSON.parse(readFileSync(schema,'utf8'))),
    ...(requestedModel!=='default'?['--model',requestedModel]:[])];
  return ['exec','--ignore-user-config','--ignore-rules','--skip-git-repo-check','--ephemeral','--color','never',
    '--sandbox','read-only',...(requestedModel!=='default'?['--model',requestedModel]:[]),'--output-schema',schema,...disabled.flatMap(x=>['--disable',x]),
    '-c','model_reasoning_effort="medium"','-c','project_doc_max_bytes=0','-c','skills.include_instructions=false',
    '-c','approval_policy="never"','-c','web_search="disabled"','-c','memories.use_memories=false','-'];
}
export function parseReply(provider,out) {
  try {
    let value=JSON.parse(out.trim());
    if(provider==='claude') {
      if(value.is_error) throw Error();
      value=value.structured_output ?? JSON.parse(value.result);
    }
    if(typeof value.message==='string' && typeof value.question==='string' && (value.message.trim()||value.question.trim())
       && value.message.length<=18000 && value.question.length<=2500)
      return {message:value.message.trim(),question:value.question.trim()};
  } catch {}
  throw Error(provider+' returned an invalid response. The workflow has paused. Check the CLI before retrying.');
}
export async function invoke({agent,prompt,signal}) {
  const result=await run(agent.provider,argsFor(agent.provider,agent.model||model[agent.provider]),prompt,signal);
  return parseReply(agent.provider,result.out);
}
