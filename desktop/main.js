const {app,BrowserWindow,ipcMain,safeStorage,dialog,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
let win,db,closing=false,storePath;
const keys=new Set(['valleglass.v1','valleglass.clients.v1','valleglass.access.v1','valleglass.users.v1']);
function persist(next){const tmp=storePath+'.tmp';fs.writeFileSync(tmp,safeStorage.encryptString(JSON.stringify(next)),{mode:0o600});fs.renameSync(tmp,storePath);db=next}
function valid(e){return e.sender===win?.webContents&&e.senderFrame===win.webContents.mainFrame}
function confirmExit(){if(closing)return;const choice=dialog.showMessageBoxSync(win,{type:'question',buttons:['Continuar trabajando','Salir'],defaultId:0,cancelId:0,message:'¿Cerrar ValleGlass?'});if(choice===1){closing=true;win.close()}}
if(!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(()=>{
if(!safeStorage.isEncryptionAvailable())throw Error('El cifrado del sistema no está disponible');
storePath=path.join(app.getPath('userData'),'valleglass.enc');
db=fs.existsSync(storePath)?JSON.parse(safeStorage.decryptString(fs.readFileSync(storePath))):{};
ipcMain.on('vg:get',(e,k)=>{e.returnValue=valid(e)&&keys.has(k)?{ok:true,value:db[k]??null}:{ok:false}});
ipcMain.on('vg:set',(e,k,v)=>{try{if(!valid(e)||!keys.has(k)||typeof v!=='string'||v.length>30000000)throw Error();JSON.parse(v);persist({...db,[k]:v});e.returnValue={ok:true}}catch{e.returnValue={ok:false}}});
win=new BrowserWindow({width:1280,height:850,fullscreen:true,autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,devTools:false}});
win.removeMenu();win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
session.defaultSession.setPermissionRequestHandler((wc,permission,cb,details)=>cb(wc===win.webContents&&permission==='media'&&details.mediaTypes?.every(t=>t==='video')===true));
session.defaultSession.setPermissionCheckHandler((wc,permission,origin,details)=>wc===win.webContents&&permission==='media'&&details.mediaType==='video');
win.on('close',e=>{if(!closing){e.preventDefault();confirmExit()}});
ipcMain.on('vg:exit',e=>{if(valid(e))confirmExit()});
win.loadFile('index.html');
}).catch(e=>{dialog.showErrorBox('ValleGlass',String(e));app.exit(1)});
app.on('window-all-closed',()=>app.quit());