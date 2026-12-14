const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const C=require('../site/assets/core.js'),W=require('../site/assets/workflows.js'),A=require('../site/assets/ansible.js');
const profiles=[require('../profiles/26.5.260807.json'),require('../profiles/26.6.260925.json'),require('../profiles/26.7.2.261111.json')];
const rac='home_settings.binopt.rac',nodes='home_settings.cluster_nodes';
const errors=(p,f)=>C.validate(p,f).filter(i=>i.level==='error');
const hash=text=>crypto.createHash('sha256').update(text).digest('hex');
for(const f of profiles){
  const single=scenario=>{
    const p=W.exampleProject(f.id,scenario);p.jobs[0].context={os:'linux',topology:'single'};return p;
  };
  test(`${f.id}: single-instance software and patch configs explicitly disable RAC`,()=>{
    for(const scenario of ['install','prepare_home','gold_create','gold_use','patch']){
      const p=single(scenario),j=p.jobs[0];
      if(scenario==='install')j.values['home_settings.edition']='SE2';
      const before=JSON.stringify(p);
      assert.equal(C.effective(p,j,rac,f).value,'NO');
      assert.equal(C.effective(p,j,rac,f).source,'Single instance environment');
      const config=C.renderConfig(p);
      assert(config.includes(`${j.prefix}.${rac}=NO\n`),scenario);
      assert.equal(config.split(`${j.prefix}.${rac}=`).length,2);
      assert(W.markdown(p,f).includes(`${j.prefix}.${rac}=NO`),scenario);
      assert.deepEqual(errors(p,f),[]);
      assert.equal(JSON.stringify(p),before,'generation must not persist automatic settings');
      assert(!C.entries(p,false).some(([key])=>key.endsWith('.'+rac)));
    }
  });
  test(`${f.id}: topology changes and saved projects do not leave stale automatic RAC settings`,()=>{
    const p=single('install'),j=p.jobs[0];
    assert(C.renderConfig(C.loadProject(JSON.stringify(p),{[f.id]:f})).includes(`${j.prefix}.${rac}=NO`));
    for(const topology of ['rac','',...(f.behavior.haTopology?['seha','racone']:[])]){
      j.context.topology=topology;assert(!C.renderConfig(p).includes(rac),topology);
    }
    j.context.topology='single';assert(C.renderConfig(p).includes(`${j.prefix}.${rac}=NO`));
  });
  test(`${f.id}: Windows, download-only and native upgrade configs do not gain patch binary settings`,()=>{
    for(const scenario of ['download','upgrade'])assert(!C.renderConfig(single(scenario)).includes(rac));
    const p=single('install');p.jobs[0].context.os='windows';assert(!C.renderConfig(p).includes(rac));
    p.jobs[0].context.os='linux';p.jobs[0].values.platform='WINDOWS.X64';assert(!C.renderConfig(p).includes(rac));
    delete p.jobs[0].values.platform;delete p.jobs[0].context.os;assert(C.renderConfig(p).includes(rac));
  });
  test(`${f.id}: imported conflicts remain visible and prevent single-instance export`,()=>{
    for(const key of [rac,nodes])for(const scope of ['local','global']){
      const p=single('install'),j=p.jobs[0],value=key===rac?'YES':'node1,node2';
      (scope==='global'?p.globals:j.values)[key]=value;
      const text=C.renderConfig(p),imported=C.parseConfig(text,f,'patch').project;
      imported.jobs[0].context={os:'linux',topology:'single'};
      assert.equal(C.renderConfig(imported),text);
      const issue=scope==='global'&&C.definition(f,'patch',key).scope==='local'?'scope':key===rac?'single-rac':'single-cluster';
      assert(errors(imported,f).some(i=>i.code===issue));
      assert(C.settingState(imported,0,key,value,f,scope).disabled);
      assert.equal(C.settingState(imported,0,key,'',f,scope).disabled,false);
      delete (scope==='global'?imported.globals:imported.jobs[0].values)[key];
      assert.deepEqual(errors(imported,f),[]);
      assert(C.renderConfig(imported).includes(`${j.prefix}.${rac}=NO`));
    }
  });
  test(`${f.id}: explicit local and global RAC values keep normal inheritance`,()=>{
    const p=single('install'),j=p.jobs[0];p.globals[rac]='NO';
    if(C.definition(f,'patch',rac).scope==='local'){
      assert(errors(p,f).some(i=>i.code==='scope'));
      assert.notEqual(C.effective(p,j,rac,f).source,'Global setting');
      delete p.globals[rac];j.values[rac]='NO';assert.deepEqual(errors(p,f),[]);return;
    }
    assert.equal(C.effective(p,j,rac,f).source,'Global setting');
    assert(!C.renderConfig(p).includes(`${j.prefix}.${rac}=`));
    p.globals[rac]='YES';j.values[rac]='NO';
    assert.deepEqual(errors(p,f),[]);assert.equal(C.effective(p,j,rac,f).source,'Local setting');
    j.context.topology='rac';assert(C.renderConfig(p).includes(`${j.prefix}.${rac}=NO`),'retain explicit settings');
  });
  test(`${f.id}: automatic RAC exclusion is local to the selected entry`,()=>{
    const p=single('install'),other=C.clone(p.jobs[0]);
    other.prefix='install2';other.context.topology='rac';other.values.target_home='/u01/other';p.jobs.push(other);
    assert(C.renderConfig(p).includes(`${p.jobs[0].prefix}.${rac}=NO`));
    assert(!C.renderConfig(p).includes(`install2.${rac}=`));
  });
  test(`${f.id}: import keeps comments and shows the automatic setting as an added line`,()=>{
    const original=C.renderConfig(W.exampleProject(f.id,'install'));
    const p=C.parseConfig(original,f,'patch').project,j=p.jobs[0];assert.equal(C.renderConfig(p),original);
    j.context={topology:'single'};const exported=C.renderConfig(p);
    assert(C.diff(original,exported).includes(`+ ${j.prefix}.${rac}=NO`));
    assert.equal(p.original,original);assert.equal(C.renderConfig(C.parseConfig(exported,f,'patch').project),exported);
  });
  test(`${f.id}: Ansible patch and upgrade home artifacts include the same automatic exclusion and hashes`,async()=>{
    for(const scenario of ['patch','upgrade']){
      const p=single(scenario),j=p.jobs[0];p.automation={host:'lab.example.com'};
      if(scenario==='upgrade')Object.assign(j.values,{create_oracle_home:'YES',folder:'/media',download:'YES'});
      else j.values.create_gold_image='YES';
      const before=JSON.stringify(p),files=await A.bundle(p,f),get=name=>files.find(file=>file.name===name)?.content;
      const home=get('files/autoupgrade.home.cfg'),plan=JSON.parse(get('files/plan.json'));
      assert(home.includes(`${j.prefix}.${rac}=NO`));
      assert.equal(plan.home_config_sha256,hash(home));
      assert.equal(plan.config_sha256,hash(get('files/autoupgrade.cfg')));
      assert(get('alis-runbook.md').includes(`${j.prefix}.${rac}=NO`));
      if(scenario==='upgrade')assert(!get('files/autoupgrade.cfg').includes(rac));
      assert.equal(JSON.stringify(p),before);
    }
  });
}
