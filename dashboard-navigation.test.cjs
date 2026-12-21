const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('dashboard.js','utf8');const code=source.slice(source.indexOf('function navigateWorkspace('),source.indexOf('function openSettings('));
let location={hash:'#workspace'},entries=[{hash:'#workspace',state:null}],index=0,visible='orders',cleared=0;
const history={get state(){return entries[index].state},pushState(state,unused,hash){entries.splice(++index);entries.push({hash,state});location.hash=hash},replaceState(state,unused,hash){entries[index]={hash,state};location.hash=hash},back(){if(index>0){location.hash=entries[--index].hash;nav.syncWorkspaceRoute()}}};
const nav=new Function('history','location','clearWorkspaceSurfaces','openSettings','openReport','disposed','ebayPage','openEbay','investor','openUtility','openListingBuilder','openSandbox',code+'return {navigateWorkspace,backWorkspace,syncWorkspaceRoute};')(history,location,()=>{visible='orders';cleared++},()=>visible='settings',()=>visible='target',false,null,view=>visible=view,false,view=>visible=view,view=>visible=view,()=>visible='sandbox');
nav.navigateWorkspace('#workspace/settings');nav.syncWorkspaceRoute();assert.equal(visible,'settings');nav.navigateWorkspace('#workspace/target');nav.syncWorkspaceRoute();assert.equal(visible,'target');nav.backWorkspace();assert.equal(visible,'settings');nav.backWorkspace();assert.equal(visible,'orders');assert.equal(location.hash,'#workspace');
location.hash='#workspace/settings';history.replaceState(null,'',location.hash);nav.backWorkspace();assert.equal(location.hash,'#workspace');assert.equal(visible,'orders');console.log('PASS: nested workspace Back restores previous screen; direct settings fallback stays signed in');

nav.navigateWorkspace('#workspace/orders');nav.syncWorkspaceRoute();assert.equal(visible,'orders');nav.navigateWorkspace('#workspace/listings');nav.syncWorkspaceRoute();assert.equal(visible,'listings');nav.backWorkspace();assert.equal(visible,'orders');console.log('PASS: separate Orders and Listings routes and Back navigation');
for(const [route,page] of [['research','research'],['messages','messages'],['sandbox','sandbox'],['listings/drafts','drafts'],['listings/create','create']]){nav.navigateWorkspace('#workspace/'+route);nav.syncWorkspaceRoute();assert.equal(visible,page);}
console.log('PASS: sidebar destinations retain existing routes');

nav.navigateWorkspace('#workspace/dashboard');nav.syncWorkspaceRoute();assert.equal(visible,'commerce-dashboard');
nav.navigateWorkspace('#workspace');nav.syncWorkspaceRoute();assert.equal(visible,'orders');
nav.backWorkspace();assert.equal(visible,'commerce-dashboard');
console.log('PASS: new Dashboard and existing Overview remain independent; Back restores Dashboard');

