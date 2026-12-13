import {fileURLToPath} from 'node:url';
import {restore} from './portable.js';

try{
  const args=process.argv.slice(2);
  if(!args[0]||args.length>2||(args[1]&&args[1]!=='--export'))throw Error('Usage: node restore.mjs "path to recovery.key" [--export]');
  const catalog=restore(fileURLToPath(new URL('.',import.meta.url)),args[0],args[1]==='--export');
  console.log('Unlocked '+catalog.agents.length+' people, '+catalog.skills.length+' skill versions and '+catalog.guides.length+' specialist guides.');
  if(args[1])console.log('Native user skills staged under recovered/. Review before copying. No existing skills were changed.');
  console.log('Restart the local office after any running tasks have finished.');
}catch(e){
  console.error(e.code==='EEXIST'?'Recovery folder already exists. Nothing will be overwritten.':
    e.code?'Unable to open the recovery files ('+e.code+'). Check the selected file and folder permissions.':e.message);
  process.exitCode=1;
}
