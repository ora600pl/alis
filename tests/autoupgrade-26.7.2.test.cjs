const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../site/assets/core.js');
const W = require('../site/assets/workflows.js');
const A = require('../site/assets/ansible.js');
const latest = require('../profiles/26.7.2.261111.json');
const prior = [require('../profiles/26.5.260807.json'), require('../profiles/26.6.260925.json')];
const profiles = Object.fromEntries([...prior,latest].map(p=>[p.id,p]));
const example = scenario => W.exampleProject(latest.id,scenario);
const errors = (project,profile=latest) => C.validate(project,profile).filter(i=>i.level==='error');
const has = (project,code,profile=latest) => errors(project,profile).some(i=>i.code===code);
function download(patch,version) {
  const p=example('download');
  p.jobs[0].values={folder:'/media',patch};
  if(version)p.jobs[0].values.target_version=version;
  delete p.globals.keystore;
  return p;
}

for(const scenario of Object.keys(C.scenariosFor(latest)))test('26.7.2 example and saved project: '+scenario,()=>{
  const p=example(scenario);
  assert.deepEqual(errors(p),[]);
  assert.deepEqual(C.loadProject(JSON.stringify(p),profiles),p);
  const r=W.runbook(p,latest);
  assert.equal(r.artifacts[0].content,C.renderConfig(p));
  assert.equal(r.profile,latest.id);
  assert(W.markdown(p,latest).includes('AutoUpgrade '+latest.id));
});
for(const patch of ['APEX','ORDS','apex,ords','AU,APEX,SQLCL'])test(patch+' needs no database version or ARU login on either download host',()=>{
  const p=download(patch);
  for(const downloadHost of ['server','controller']){
    p.execution={downloadHost};
    assert.deepEqual(errors(p),[]);
    assert(!C.validate(p,latest).some(i=>i.code==='mos-wallet'));
    const r=W.runbook(p,latest);
    assert.deepEqual(r.steps.filter(s=>s.code.includes('-mode ')).map(s=>s.code.match(/-mode (\w+)/)[1]),['download']);
    assert(!r.steps.some(s=>/-load_password|add -user|ansible-playbook/.test(s.code)));
    assert.equal(r.artifacts.length,2);
    for(const a of r.artifacts){
      assert(a.content.includes('.patch='+patch));
      assert(!/target_version|keystore|undefined|\.sid=|\.source_home=/.test(a.content));
    }
  }
});
test('APEX patch bundle uses an independent release and requires the support service',()=>{
  const p=download('APEX,APEXPATCH:24.2,ORDS');
  assert.deepEqual(errors(p),[]);
  assert(C.validate(p,latest).some(i=>i.code==='mos-wallet'));
  const r=W.markdown(p,latest);
  for(const term of ['-load_password','PSE bundle','apex-latest.zip','ords-latest.zip','different APEX releases'])assert(r.includes(term),term);
  const parsed=C.parseConfig(C.renderConfig(p),latest,'patch').project;
  assert.equal(parsed.mode,'download');
  assert.equal(C.renderConfig(parsed),C.renderConfig(p));
});
test('APEXPATCH requires an APEX release pair, APEX and ORDS take no version',()=>{
  for(const value of ['APEXPATCH','APEXPATCH:','APEXPATCH:24','APEXPATCH:24.2.3','APEXPATCH:v26.1','APEX:24.2','ORDS:24.2'])
    assert(has(download(value),'patch-expression'),value);
  for(const value of ['APEXPATCH:24.2','apexpatch:26.1','APEXPATCH:1.10'])assert.deepEqual(errors(download(value)),[]);
  assert(has(download('APEXPATCH:24.2,apexpatch:26.1'),'patch-duplicate'));
});
test('new media cannot leak into installation, deploy or integrated home creation',()=>{
  for(const scenario of ['install','patch','upgrade'])for(const patch of ['APEX','ORDS','APEXPATCH:24.2']){
    const p=example(scenario);
    Object.assign(p.jobs[0].values,{patch:'RU,'+patch,folder:'/media'});
    if(scenario==='upgrade')p.jobs[0].values.create_oracle_home='YES';
    assert(has(p,'download-only'),scenario+' '+patch);
    assert(C.settingState(p,0,'patch',patch,latest).disabled);
  }
});
test('GI companions, OEM co-existence and conditional target version',()=>{
  for(const patch of ['GI:19.32,MRP,OPATCH,39000001,JDK,OJVM','GI:19.32,AU,APEX,APEXPATCH:24.2,ORDS,CPAT','GI,OEM:24.1,TOOLS','OEM:24.1,OPATCH'])
    assert.deepEqual(errors(download(patch,'19')),[],patch);
  for(const patch of ['GI,RU','GI,OCW','GI,CSPU','GI,DPBP','GI,RECOMMENDED'])assert(has(download(patch,'19'),'patch-combination'),patch);
  for(const patch of ['GI:19.32','GI','APEX,OPATCH','RECOMMENDED:19.32','TOOLS'])assert(has(download(patch),'patch-version'),patch);
  for(const patch of ['RU:19.32','OEM:24.1,APEX','AU','APEXPATCH:24.2,DBSAT'])assert.deepEqual(errors(download(patch)),[],patch);
  assert(!C.fieldState(download('GI','19'),0,'gold_image',latest).disabled);
  assert(W.markdown(download('GI,MRP','19'),latest).includes('Grid Infrastructure MRP'));
});
test('switching back to older builds preserves every incompatible setting and blocks export',()=>{
  for(const old of prior){
    assert(!C.scenariosFor(old).patch_status);
    const p=download('APEX,ORDS,APEXPATCH:24.2','19');
    p.profileId=old.id;
    assert(has(p,'patch-expression',old));
    assert(C.renderConfig(p).includes('APEX,ORDS,APEXPATCH:24.2'));
    const status=example('patch_status');status.profileId=old.id;
    assert(has(status,'profile-mode',old));
    for(const name of [...C.STATUS_SETTINGS,...C.TWO_STAGE,'flashback_restore_point_timeout']){
      const proj=W.exampleProject(old.id,'patch');proj.jobs[0].values[name]='YES';
      assert(has(proj,'profile-parameter',old),name);
    }
  }
});
test('global download, folder and local overrides are respected by staging',()=>{
  const p=download('APEX');
  delete p.jobs[0].values.folder;
  Object.assign(p.globals,{download:'NO',folder:'/shared'});
  assert.equal(C.effective(p,p.jobs[0],'download',latest).value,'NO');
  p.jobs[0].values.download='YES';
  assert.equal(C.effective(p,p.jobs[0],'download',latest).value,'YES');
  assert.equal(W.downloadProject(p,latest).jobs[0].values.folder,'/shared');
  assert.deepEqual(errors(p),[]);
  const u=example('upgrade');u.globals.download_folder='/shared';u.globals.download='NO';
  u.jobs[0].values.create_oracle_home='YES';
  assert.deepEqual(errors(u),[]);
  assert(!W.downloadsMedia(u,latest));
});
test('installer settings are local-only in the new registry',()=>{
  const p=example('install');
  for(const def of latest.operations.patch.filter(d=>d.name.startsWith('home_settings.'))){
    assert.equal(def.scope,'local',def.name);
    assert(C.fieldState(p,0,def.name,latest,'global').disabled);
  }
  p.globals['home_settings.edition']='EE';
  assert(has(p,'scope'));
});
test('flashback timeout uses positive Java int minutes for both operations',()=>{
  for(const scenario of ['patch','upgrade']){
    const p=example(scenario),name='flashback_restore_point_timeout';
    assert.equal(C.effective(p,p.jobs[0],name,latest).value,'90');
    p.globals[name]='120';assert.equal(C.effective(p,p.jobs[0],name,latest).value,'120');
    for(const value of ['1','90','2147483647']){p.jobs[0].values[name]=value;assert.deepEqual(errors(p),[]);}
    for(const value of ['0','-1','1.5','2147483648','90m']){p.jobs[0].values[name]=value;assert(has(p,'value'),value);}
  }
});
test('RAC two-stage overrides are explicit even for NO and stay out of software preparation',()=>{
  for(const scenario of ['download','install','patch','upgrade']){
    const p=example(scenario);p.jobs[0].context={topology:'single'};
    p.globals.enable_two_stage_patches_before='NO';
    assert(has(p,'two-stage'),scenario);
  }
  const p=example('upgrade');p.mode='deploy';
  p.jobs[0].context={topology:'rac',sourceVersion:'19'};
  Object.assign(p.jobs[0].values,{create_oracle_home:'YES',folder:'/media',enable_two_stage_patches_after:'YES'});
  assert.deepEqual(errors(p),[]);
  p.globals.enable_two_stage_patches_before='YES';
  assert(has(p,'two-stage'));
  p.jobs[0].context.sourceVersion='23';
  assert.deepEqual(errors(p),[]);
  const {home,deploy}=W.upgradePreparation(p,latest);
  assert(!C.renderConfig(home).includes('enable_two_stage'));
  assert(C.renderConfig(deploy).includes('enable_two_stage_patches_after=YES'));
  assert(W.markdown(p,latest).includes('shared SPFILE'));
});
test('patch status collects offline, reuses inventory online and never generates deploy',()=>{
  const p=example('patch_status'),j=p.jobs[0];j.context.topology='single';
  assert(!C.renderConfig(p).includes('binopt.rac'));
  const imported=C.parseConfig(C.renderConfig(p),latest,'patch').project;
  assert.equal(imported.mode,'patch_status');
  assert.equal(C.renderConfig(imported),C.renderConfig(p));
  assert(!A.assess(p,latest).ready);
  assert(W.previewCommand(p,latest).endsWith('-mode patch_status'));
  const offline=W.markdown(p,latest);
  assert.match(offline,/Collect inventory offline/);
  assert.doesNotMatch(offline,/-mode (analyze|create_home|deploy|download)|-load_password/);
  j.values={folder:'/inventory',download:'NO'};
  assert(has(p,'patch-status'));
  j.values.download='YES';
  assert.deepEqual(errors(p),[]);
  assert.match(W.markdown(p,latest),/patch_status_response.json/);
  assert.match(W.markdown(p,latest),/oracle_home_info.json/);
});
test('patch status validates platform, supported lags, source release and shared request settings',()=>{
  const p=example('patch_status'),j=p.jobs[0];
  j.values['gold_image.update_lag']='N-2';
  assert.deepEqual(errors(p),[]);
  j.context.sourceVersion='23';assert(has(p,'patch-status'));
  j.values['gold_image.update_lag']='N-1';assert.deepEqual(errors(p),[]);
  j.context.sourceVersion='21';assert(has(p,'patch-status'));
  j.context.sourceVersion='19';j.values.platform='ARM.X64';assert(has(p,'patch-status'));
  j.values.platform='LINUX.X64';j.values['gold_image.apply_frequency']='X';assert(has(p,'value'));
  j.values['gold_image.apply_frequency']='M';
  const other=C.clone(j);other.prefix='status2';other.values.source_home='/db2';p.jobs.push(other);
  assert.deepEqual(errors(p),[]);
  other.values.folder='/another';assert(has(p,'patch-status'));
  other.values.folder=j.values.folder;other.values.download='YES';assert(has(p,'patch-status'));
});
test('upgrade maps a local target edition for XE without inventing a source_edition key',()=>{
  const p=example('upgrade'),j=p.jobs[0];
  j.context={sourceEdition:'XE',sourceVersion:'21'};
  assert(!C.renderConfig(p).includes('source_edition'));
  assert(W.markdown(p,latest).includes('Express Edition'));
  p.mode='deploy';
  assert(!C.settingState(p,0,'create_oracle_home','YES',latest).disabled);
  Object.assign(j.values,{create_oracle_home:'YES',folder:'/media'});
  assert(has(p,'edition-required'));
  assert(!C.fieldState(p,0,'home_settings.edition',latest).disabled);
  assert(!C.settingState(p,0,'home_settings.edition','EE',latest).disabled);
  for(const edition of ['SE','SE2']){
    j.values['home_settings.edition']=edition;
    assert(has(p,'edition'));
    assert(C.settingState(p,0,'home_settings.edition',edition,latest).disabled);
  }
  j.values['home_settings.edition']='EE';
  assert.deepEqual(errors(p),[]);
  const {home,deploy}=W.upgradePreparation(p,latest);
  assert(C.renderConfig(home).includes('home_settings.edition=EE'));
  assert(!C.renderConfig(deploy).includes('home_settings.edition'));
  assert.deepEqual(errors(deploy),[]);
  j.values.create_oracle_home='NO';
  assert(has(p,'upgrade-home-media'));
  delete j.values['home_settings.edition'];
  p.profileId=prior[1].id;
  assert(has(p,'context',prior[1]));
});
test('explicit patch_status import supports global-only existing inventory and preserves comments',()=>{
  const text='# Inventory handoff\nglobal.folder=/inventory\nglobal.download=YES\n';
  const p=C.parseConfig(text,latest,'patch_status').project;
  assert.deepEqual(errors(p),[]);
  assert.equal(p.jobs.length,1);
  assert.equal(p.operation,'patch');
  assert.equal(p.mode,'patch_status');
  assert.equal(C.renderConfig(p),'# ALIS mode: patch_status\n'+text);
  const back=C.parseConfig(C.renderConfig(p),latest,'patch').project;
  assert.deepEqual(errors(back),[]);
  assert.equal(C.renderConfig(back),C.renderConfig(p));
  assert.deepEqual(C.entries(back),C.entries(p));
  assert.equal(C.renderConfig(C.loadProject(JSON.stringify(p),profiles)),C.renderConfig(p));
});
test('mixed online and offline settings stage only jobs with effective download=YES',()=>{
  const p=example('patch'),a=p.jobs[0],b=C.clone(a);
  p.globals.download='NO';p.mode='deploy';
  b.prefix='other';b.values.sid='OTHER';b.values.target_home='/target/other';delete b.values.download;
  p.jobs.push(b);
  assert.deepEqual(errors(p),[]);
  const download=W.downloadProject(p,latest);
  assert.deepEqual(download.jobs.map(j=>j.prefix),[a.prefix]);
  assert(!W.runbook(p,latest).artifacts.find(a=>a.type==='download configuration').content.includes('other.'));
  assert.equal(C.effective(p,b,'download',latest).value,'NO');
});
test('all 26.7.2 catalog entries have current evidence and stable names',()=>{
  const {upgrade,patch}=latest.operations;
  assert.equal(upgrade.length,86);assert.equal(patch.length,95);
  assert.equal(new Set([...patch,...upgrade].map(p=>p.name)).size,138);
  for(const entry of [...patch,...upgrade]){
    assert(entry.label&&entry.help&&entry.evidence);
    assert(!entry.help.includes('26.6'));
    assert.match(entry.source,/\.java:\d+$/);
  }
});
