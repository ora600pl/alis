/* Reviewed workflow composition. Generates instructions and artifacts; executes nothing. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./core.js'));else root.AlisWorkflows=factory(root.Alis);})(typeof globalThis==='undefined'?this:globalThis,function(C){
  'use strict';
  const SOURCES=[
    ['modes','Mike Dietrich: analyze before deploy','https://mikedietrichde.com/2019/07/12/autoupgrade-analyze-fixups-upgrade-and-deploy-modes/'],
    ['processing-modes','Oracle AutoUpgrade processing modes','https://docs.oracle.com/en/database/oracle/oracle-database/26/upgrd/about-autoupgrade-processing-modes.html'],
    ['empty-home','Fresh-server installation','https://dohdatabase.com/2025/06/17/autoupgrade-new-features-install-oracle-home-on-brand-new-empty-server/'],
    ['mos','MOS credentials and auto-login','https://mikedietrichde.com/2026/07/07/autoupgrade-patching-from-zero-to-hero-part-2-mos-credentials/'],
    ['gold','Oracle-supplied Gold Images (26.2 behavior)','https://www.dbarj.com.br/en/2026/02/downloading-and-using-gold-image-with-autoupgrade/'],
    ['own-gold','Create and use your own Gold Images','https://dohdatabase.com/2026/09/08/autoupgrade-new-features-create-and-use-your-own-gold-images/'],
    ['downloads','Patch and tool download examples','https://mikedietrichde.com/2026/07/09/autoupgrade-patching-from-zero-to-hero-part-4-download-examples/'],
    ['release267','AutoUpgrade 26.7.2 changes','https://mikedietrichde.com/2026/11/20/new-autoupgrade-version-26-7-2-is-available/'],
    ['release','Changes in AutoUpgrade 26.4 / 26.5','https://mikedietrichde.com/2026/08/13/new-autoupgrade-version-26-5-is-available-plus-26-4/'],
    ['refresh','PDB refresh, source fixups and cutover','https://dohdatabase.com/2026/02/24/upgrade-oracle-database-19c-pdb-to-26ai-using-refreshable-clone-pdb/'],
    ['rolling','RAC rolling workflow','https://www.dbarj.com.br/en/2026/02/rac-rolling-mode-in-autoupgrade/'],
    ['parameters','Oracle upgrade parameter reference','https://docs.oracle.com/en/database/oracle/oracle-database/26/upgrd/upgrade-parameters-autoupgrade-config-file.html'],
    ['patch-parameters','Oracle patch parameter reference','https://docs.oracle.com/en/database/oracle/oracle-database/26/upgrd/patch-parameters-autoupgrade-config-file.html'],
    ['cli','Oracle command reference','https://docs.oracle.com/en/database/oracle/oracle-database/26/upgrd/autoupgrade-command-line-parameters.html']
  ].map(([id,title,url])=>({id,title,url}));
  const GUIDES=[
    {id:'stages',title:'Analyze first, review, then change the database',text:'For a fresh database operation, run analyze separately and review successful results before fixups, deploy or upgrade. For a new target home, complete separate download and create_home phases before maintenance-window approval and database deploy; separate source fixups are optional. A split migration needs source analyze/fixups before transport and target upgrade. Resident PDBs must already be plugged in and open in UPGRADE mode; retain their source preparation reports. Postfixups continues a completed upgrade.',sources:['modes','processing-modes']},
    {id:'install',title:'A new home is software, not a database',text:'Use -patch -mode create_home. SID and source_home are unnecessary on an empty server; provide installation settings instead. The OS user, OS packages and groups must already be prepared. Listener and database creation are subsequent tasks.',sources:['empty-home']},
    {id:'media',title:'Choose where the software comes from',text:'Online: load the MOS keystore and download media. Offline: set download=NO and transfer the complete patch directory with companion metadata, including aru-bug-map.json where generated. Individual-patch installation can require a separately supplied base release. Download-only work does not test patch conflicts.',sources:['downloads','release']},
    {id:'gold',title:'Three different image decisions',text:'gold_image controls Oracle-supplied images. create_gold_image packages the newly installed home. PATCH=GOLDIMAGE:filename.zip consumes your own local archive and cannot include other patches. These settings serve different purposes.',sources:['gold','own-gold']},
    {id:'wallet',title:'MOS wallet, CSI and auto-login',text:'The keystore password and MOS password are entered only in AutoUpgrade on the selected download host. Use add -user, list, then save/exit. Auto-login YES binds local use; SHARED allows the intended shared use and needs appropriate filesystem protection. Explicit CSI was required by older Gold Image examples; 26.4/26.5 can authenticate without it.',sources:['mos','release']},
    {id:'versions',title:'Database branding and patch versions',text:'target_version=26 is mapped to internal major version 23 by this JAR. A pinned RU expression must use the version accepted by the patch service (for example RU:23.26.3). Bare RU and RECOMMENDED resolve later; they are not reproducible patch locks. Preserve patches_info.json and the actual download results.',sources:['release','downloads']},
    {id:'refresh',title:'Prepare, refresh, then cut over',text:'A source_dblink without an interval requests a one-time clone. A link plus interval enables periodic refresh. start_time controls the cutover; NOW can proceed immediately. For remote sources, keep a separate source configuration for analyze/fixups, then use proceed -job in the target console after the maintenance gate.',sources:['refresh']},
    {id:'topology',title:'RAC and Data Guard are independent decisions',text:'RAC rolling is a patching eligibility decision, not a promise of uninterrupted sessions. Coordinate service draining and all instances. Standby work must follow its primary sequence; PDB cloning can need deferred recovery and a separate standby restore. The form cannot inspect either topology.',sources:['rolling','parameters']},
    {id:'recovery',title:'Keep a recovery path',text:'A restore point, a retained source home and a retained source PDB serve different recovery paths. Raising COMPATIBLE and dropping restore points changes those paths. Restore, datapatch rollback and manual recovery are separate operations; the recovery toolbox is never part of the normal execution sequence.',sources:['cli','parameters']},
    {id:'defaults',title:'An omitted parameter is an active decision',text:'The UI shows explicit values, inheritance and declaration defaults separately. Runtime code may derive or override a declaration. The reference includes every declared parameter in this profile, including entries absent from the upgrade registry and patch entries explicitly rejected by validators.',sources:['parameters','patch-parameters']}
  ];
  const CLI=[
    ['-version','Inspect the actual JAR build; compare it with the selected profile.','read'],
    ['-help','Read operation-specific help; add -patch for patching.','read'],
    ['-config','Read a configuration file. The wizard produces this artifact.','input'],
    ['-config_values','Supply inline configuration. File output is easier to review and preserve.','input'],
    ['-auto_config','Discover a configuration from the actual server environment.','server'],
    ['-create_sample_file','Generate config or internal-settings templates from the actual JAR.','file'],
    ['-mode','Choose analyze, fixups, deploy, upgrade/postfixups or download/create_home by operation.','workflow'],
    ['-settings','Use a separate internal-settings file. Values are expert controls, not public config parameters.','expert'],
    ['-load_password','Open the interactive AutoUpgrade keystore loader.','interactive'],
    ['-load_win_credential','Create Windows credentials on the host; select the SID where needed.','interactive'],
    ['-noconsole','Run without the interactive job console.','execution'],
    ['-silent','Reduce patch-mode unattended output.','execution'],
    ['-debug','Enable diagnostic logging.','execution'],
    ['-listchecks','Inspect check names, descriptions and individual checks.','read'],
    ['-error_code','Explain a specific AutoUpgrade error code.','read'],
    ['-zip / -sid / -d / -zip_exclusion_list','Collect selected logs for troubleshooting. Review them before sharing.','diagnostic'],
    ['-restore / -jobs','Restore selected existing jobs using the applicable recovery state.','recovery'],
    ['-rollback / -jobs','Request the datapatch rollback path; it is not a generic downgrade.','recovery'],
    ['-restore_on_fail','Request automatic restoration after eligible deployment failures.','recovery'],
    ['-clear_recovery_data','Discard saved job recovery state only after a deliberate manual recovery/reset.','recovery'],
    ['-regen_hash','Bypass the resumed-job JAR identity check. Keep the original JAR instead where possible.','expert'],
    ['-preupgrade','Legacy preupgrade compatibility path; modern workflows use -config.','legacy'],
    ['-follower','Internal coordination option, not a standalone workflow exposed by the wizard.','internal']
  ].map(([name,text,kind])=>({name,text,kind}));
  const yes=v=>/^YES$/i.test(v||'');
  function cliFor(profile){return profile.behavior?.resumeCli?[...CLI,...(profile.behavior.patchStatus?[{name:'-patch -mode patch_status',text:'Collect Oracle home inventory or request a patch status report using an existing inventory.',kind:'workflow'}]:[]),{name:'-resume [-job <job#>]',text:'Resume all eligible jobs or one actual job ID using the original JAR and recovery state.',kind:'recovery'}]:CLI;}
  const isClone=j=>['refreshable','refreshable_noncdb'].includes(j.scenario);
  const periodic=j=>[j.values.source_dblink,...Object.values(j.pdb||{}).map(p=>p.source_dblink)].some(link=>/\s+[1-9]\d*$/.test(link||''));
  function q(project,value){return project.execution?.shell==='powershell'?"'"+String(value).replaceAll("'","''")+"'":"'"+String(value).replaceAll("'","'\\''")+"'";}
  function base(project){const e=project.execution||{};return (e.shell==='powershell'?'& ':'')+(e.javaPath?q(project,e.javaPath):'java')+' -jar '+q(project,project.jarPath)+(project.operation==='patch'?' -patch':'');}
  function configCommand(project,flags){return base(project)+' -config '+q(project,project.fileName)+' '+flags;}
  function sourceProject(project,profile){
    const jobs=project.jobs.filter(isClone);
    if(!jobs.length)return null;
    const p=C.newProject(profile.id);p.fileName=project.fileName.replace(/\.cfg$/,'.source.cfg');p.title=project.title+' — source preparation';p.execution=C.clone(project.execution||{});p.jarPath=project.jarPath;p.globals={};
    if(project.globals.global_log_dir)p.globals.global_log_dir=project.globals.global_log_dir.replace(/[\\/]$/,'')+'/source-fixups';
    if(project.globals.keystore)p.globals.keystore=project.globals.keystore;
    p.jobs=jobs.map(j=>{const values={sid:j.values.sid||'',source_home:j.context?.location==='remote'?j.context.sourceOracleHome||'':j.values.source_home||'',target_version:String(C.effective(project,j,'target_version',profile).value||'')};if(!values.target_version){delete values.target_version;values.target_home=C.effective(project,j,'target_home',profile).value||'';}if(j.values.pdbs)values.pdbs=j.values.pdbs;return {prefix:j.prefix,scenario:'upgrade',values,pdb:{}};});
    return p;
  }
  function upgradePreparation(project,profile){
    if(project.operation!=='upgrade'||project.mode!=='deploy'||!project.jobs.every(j=>j.scenario==='upgrade'&&j.context?.location!=='remote'&&!j.values.target_cdb&&!j.values.source_dblink&&!yes(j.values.target_is_remote)))return null;
    const jobs=project.jobs.filter(j=>yes(C.effective(project,j,'create_oracle_home',profile).value));
    if(!jobs.length)return null;
    const home=C.clone(project);home.operation='patch';home.mode='create_home';home.fileName=project.fileName.replace(/\.cfg$/,'.home.cfg');
    home.globals=Object.fromEntries(Object.entries(home.globals).filter(([name])=>C.definition(profile,'patch',name)&&!C.TWO_STAGE.includes(name)));
    const logs=project.globals.global_log_dir||project.globals.autoupg_log_dir;
    if(logs){home.globals.global_log_dir=logs.replace(/[\\/]$/,'')+'/software';delete home.globals.autoupg_log_dir;}
    home.jobs=jobs.map(j=>{
      const values=Object.fromEntries(Object.entries(j.values).filter(([name])=>C.definition(profile,'patch',name)&&!C.TWO_STAGE.includes(name)));
      values.download='NO';
      if(j.values.target_base&&!values['home_settings.oracle_base'])values['home_settings.oracle_base']=j.values.target_base;
      return {...C.clone(j),scenario:'prepare_home',values,pdb:{}};
    });
    const deploy=C.clone(project);deploy.fileName=project.fileName.replace(/\.cfg$/,'.deploy.cfg');
    for(const job of deploy.jobs)if(jobs.some(j=>j.prefix===job.prefix)){
      job.values.create_oracle_home='NO';job.values.download='NO';
      for(const name of Object.keys(job.values))if(['patch','folder','download_folder','gold_image','gold_image.security_patch_level'].includes(name)||name.startsWith('home_settings.'))delete job.values[name];
    }
    return {home,deploy};
  }
  function downloadsMedia(project,profile){
    if(project.mode==='patch_status')return false;
    return project.jobs.some(j=>{const v=n=>C.effective(project,j,n,profile).value;return (project.operation==='patch'||yes(v('create_oracle_home')))&&!/^GOLDIMAGE:/i.test(v('patch')||'')&&(project.mode==='download'||yes(v('download')));});
  }
  function controllerDownload(project,profile){return project.execution?.downloadHost==='controller'&&downloadsMedia(project,profile);}
  function downloadProject(project,profile,local=false){
    // Download requests must not inherit the source database release (OUA uses it).
    const p=C.newProject(profile.id);p.operation='patch';p.mode='download';p.title=project.title;
    p.fileName=project.fileName.replace(/\.cfg$/,'.download.cfg');p.jarPath=local?'alis-staging/autoupgrade.jar':project.jarPath;
    p.execution=C.clone(project.execution||{});if(local)delete p.execution.javaPath;p.globals={};
    if(local||project.globals.global_log_dir||project.globals.autoupg_log_dir)p.globals.global_log_dir=local?'./alis-staging/logs':(project.globals.global_log_dir||project.globals.autoupg_log_dir||'').replace(/\/$/,'')+'/download';
    if(!C.publicDownload(project,profile)&&(local||project.globals.keystore))p.globals.keystore=local?'./alis-staging/wallet':project.globals.keystore;
    const jobs=project.mode==='download'||!profile.behavior?.releaseIndependent||!downloadsMedia(project,profile)?project.jobs:project.jobs.filter(j=>{
      const get=name=>C.effective(project,j,name,profile).value;
      return (project.operation==='patch'||yes(get('create_oracle_home')))&&yes(get('download'))&&!/^GOLDIMAGE:/i.test(get('patch')||'');
    });
    p.jobs=jobs.map(j=>{
      const values={},get=n=>C.effective(project,j,n,profile).value;
      for(const name of ['target_version','patch','gold_image','gold_image.security_patch_level'])if(get(name)!=null)values[name]=String(get(name));
      if(C.independentDownload(C.patchParts(get('patch'),profile),profile)){
        delete values.gold_image;
        delete values['gold_image.security_patch_level'];
      }
      const platform=project.operation==='upgrade'?j.context?.mediaPlatform:get('platform');if(platform)values.platform=platform;
      const folder=local?'./alis-staging/media':get('folder')||get('download_folder');
      if(folder)values.folder=folder;
      values.download='YES';
      return {prefix:j.prefix,scenario:'download',values,pdb:{},context:C.clone(j.context||{})};
    });
    return p;
  }
  function offlineProject(project){
    const p=C.clone(project);p.execution={...p.execution,downloadHost:'server'};
    for(const j of p.jobs)j.values.download='NO';
    return p;
  }
  function productInstructions(project,profile) {
    const parts=project.jobs.flatMap(j=>C.patchParts(C.effective(project,j,'patch',profile).value,profile));
    const has=name=>parts.some(t=>t.type===name);
    const notes=[];
    if(has('APEX'))notes.push('APEX downloads the latest Oracle APEX distribution. Check apex-latest.zip and its release before installation.');
    if(has('ORDS'))notes.push('ORDS downloads the latest Oracle REST Data Services distribution. Check ords-latest.zip and its Java requirements.');
    for(const t of parts.filter(t=>t.type==='APEXPATCH'))notes.push('APEXPATCH:'+t.version+' looks up the newest PSE bundle for APEX '+t.version+' in ARU. Confirm the installed APEX version and verify that a matching bundle was returned.');
    if(has('APEX')&&has('APEXPATCH'))notes.push('The latest distribution and the requested bundle can belong to different APEX releases. Check both versions before use.');
    if(has('MRP')&&(has('GI')||has('OCW')))notes.push('Check the MRP product in the inventory. GI or OCW can select the Grid Infrastructure MRP. Use a separate database-only request when both MRPs are needed.');
    if(notes.length)notes.push('This download does not install or apply the selected software.');
    return notes.join(' ');
  }
  function runbook(project,profile,options={}){
    if(controllerDownload(project,profile)){
      const remote=offlineProject(project);remote.fileName=options.bundle?project.fileName:project.fileName.replace(/\.cfg$/,'.offline.cfg');
      const result=runbook(remote,profile),local=downloadProject(project,profile,true);
      const materialize='python3 -c '+q({}, 'import pathlib, sys; p=pathlib.Path(sys.argv[1]); root=pathlib.Path("alis-staging").resolve(); p.write_text(p.read_text().replace("=./alis-staging/", "="+str(root)+"/"))')+' '+q({},local.fileName);
      const steps=[
        {title:'Prepare AutoUpgrade on the download workstation',where:'Local workstation / Ansible controller',text:'Download the Ansible bundle and run local.yml, or follow the manual commands below from the directory containing the generated files. Save the generated download configuration below before opening the loader. Java and Python 3 must be installed locally. The Python command resolves the staging paths in the downloaded configuration before AutoUpgrade reads it. The downloaded JAR must match the selected profile; never replace the JAR of an existing cycle.',code:'umask 077\nmkdir -p alis-staging/media alis-staging/wallet alis-staging/logs\n'+materialize+'\ncurl --fail --location https://download.oracle.com/otn-pub/otn_software/autoupgrade.jar --output alis-staging/autoupgrade.jar\n# Expected SHA-256: '+profile.jarSha256+'\nshasum -a 256 alis-staging/autoupgrade.jar\njava -jar alis-staging/autoupgrade.jar -version',kind:'shell',sources:['downloads']},
        {title:'Open the local MOS wallet loader',where:'Local workstation / MOS> console',text:'Run the password loader interactively and complete the MOS console steps below. The wallet is used only on this workstation. Enter secrets at hidden native prompts; server-side TDE credentials have their own preparation.',code:configCommand(local,'-load_password'),kind:'shell',sources:['mos']},
        {title:'Add and verify MOS credentials',where:'Local workstation / MOS> console',text:'Replace YOUR_MOS_USER with your MOS login. The wallet password protects the keystore; enter your MOS password separately at the hidden prompts after add -user. list must confirm loaded credentials and successful service connections. At the auto-login prompt choose YES. Saving an empty wallet does not add credentials. In Ansible, use RETRY to reopen the loader if this step is incomplete. An existing SHARED wallet can remain local; no cross-host wallet is required.',code:'add -user YOUR_MOS_USER\nlist\nsave\nexit',kind:'console',sources:['mos']},
        {title:'Download the target release and platform',where:'Local workstation',text:'Save '+local.fileName+' below. Explicitly select the TARGET platform in Media, even when this workstation uses a different OS or CPU. This software-only configuration has no source_home or SID. Verify the release and checksums in patches_info.json; retain the entire media directory and companion metadata.',code:C.command(local,'download'),kind:'shell',sources:['downloads','patch-parameters']},
        {title:'Connect VPN and approve transfer',where:'Local workstation → target server',text:'Local downloads finish before any server connection. Connect VPN now if needed. In the Ansible bundle, transfer.yml asks for YES, then copies and verifies the pinned JAR, all media (including metadata), with private permissions. The MOS wallet stays on this workstation; it is not part of the transfer. It rebases patches_info.json for the server directory. Run the remote cycle only after this transfer succeeds. The full '+project.operation+'.yml playbook includes both pauses.',code:project.mode==='download'?'# Download-only plan: keep the verified local media; copy it when needed.':project.operation==='patch'&&project.mode==='create_home'?'# Copy the pinned JAR and all media to the configured server paths. Keep the MOS wallet local.\n# Rebase patches_info.json patchFolder to the server media directory.':('ansible-playbook local.yml\nansible-playbook transfer.yml\nansible-playbook '+(project.mode==='analyze'||project.mode==='fixups'?'analyze':'remote')+'.yml'),kind:'shell',sources:['downloads','mos']}
      ];
      if(project.mode==='download'&&profile.behavior?.releaseIndependent){
        steps[0].text='Save '+local.fileName+' on the workstation. The command resolves local paths before AutoUpgrade reads the file. Verify the SHA-256 before running the JAR. Keep the wallet on this host.';
        const independent=project.jobs.every(j=>C.independentDownload(C.patchParts(C.effective(project,j,'patch',profile).value,profile),profile));
        steps.pop(); // A standalone download has no deployment or Ansible transfer.
        if(independent){
          const stage=steps.at(-1);
          stage.title='Download the selected products';
          stage.text='Use '+local.fileName+' on the workstation. Review the files and download log under alis-staging before transferring media.';
        }
        if(C.publicDownload(project,profile)){
          steps.splice(1,2);
          steps[0].text='Save '+local.fileName+' and use the commands below to prepare local paths. Check the SHA-256 before running the JAR. These public downloads do not need a MOS wallet.';
          steps[0].code=steps[0].code.replace(' alis-staging/wallet','');
        }
        const text=productInstructions(project,profile);
        if(text)steps.push({title:'Verify the selected products',where:'Local workstation',text,code:'',kind:'manual',sources:['release267']});
        result.artifacts=[];
      }
      result.steps=[...steps,...(project.mode==='download'?[]:result.steps)];
      result.artifacts.unshift({name:options.bundle?'original-autoupgrade.cfg':project.fileName,type:'original configuration',content:C.renderConfig(project)},{name:local.fileName,type:'download configuration',content:C.renderConfig(local)});
      result.issues=C.validate(project,profile);
      return result;
    }
    const steps=[],artifacts=[{name:project.fileName,type:'configuration',content:C.renderConfig(project)}],issues=C.validate(project,profile),e=project.execution||{};
    const powershell=e.shell==='powershell',soft=project.operation==='patch'&&['download','create_home'].includes(project.mode),sp=sourceProject(project,profile);
    const preparation=upgradePreparation(project,profile),execution=preparation?.deploy||project,software=preparation?.home||project;
    if(preparation)artifacts.push({name:preparation.home.fileName,type:'home preparation',content:C.renderConfig(preparation.home)},{name:preparation.deploy.fileName,type:'deployment configuration',content:C.renderConfig(preparation.deploy)});
    const add=(title,where,text,code='',kind='shell',sources=[])=>steps.push({title,where,text,code,kind,sources});
    const fixups=(p,title,where,text,sources=[])=>{
      add(title,where,text,C.command(p,'fixups'),'shell',sources);
      add('Review source fixups before proceeding',where,'Wait for every fixups job to finish successfully. Inspect the reported status and logs, resolve outstanding manual actions and confirm the backup/recovery plan before deployment, transport or cutover. Fixups changes the source database and does not create a guaranteed restore point.','','manual',['processing-modes']);
    };
    add('Verify the executable and profile','Execution host','Use a Java runtime supported by the actual AutoUpgrade build. On a new server, Java must be available before any Oracle home exists. Compare the returned build with '+profile.id+'. Do not replace the JAR of a running/resumed job.',(powershell?'& ':'')+(e.javaPath?q(project,e.javaPath):'java')+' -version\n'+base(project)+' -version');
    const dirs=new Set([project.globals.global_log_dir||project.globals.autoupg_log_dir,project.globals.keystore]);
    for(const j of project.jobs){const v=n=>C.effective(project,j,n,profile).value;if(project.operation==='patch'||yes(v('create_oracle_home')))dirs.add(v('download_folder')||v('folder'));}
    const paths=[...dirs].filter(Boolean);
    if(paths.length)add('Prepare working directories','Execution host / Oracle software owner','Create only the staging, log and keystore paths. Oracle homes, OS groups and installation prerequisites need their own server preparation.',powershell?paths.map(path=>'New-Item -ItemType Directory -Force -Path '+q(project,path)).join('\n'):'umask 077\nmkdir -p '+paths.map(path=>q(project,path)).join(' '));
    add('Place and review the generated files','Execution host',(preparation?'Save all three generated configurations below under their listed filenames. Keep '+project.fileName+' for analysis; use '+preparation.home.fileName+' for software preparation and '+preparation.deploy.fileName+' for database deployment.':'Save the configuration below as '+project.fileName+'.')+' Check paths, file ownership, intended media and the selected operation. ALIS does not upload files or run these commands.',powershell?'Get-Content -LiteralPath '+q(project,project.fileName):'cat '+q(project,project.fileName));
    if(project.operation==='upgrade'&&project.mode!=='postfixups'&&project.jobs.some(j=>j.scenario==='upgrade'&&String(C.effective(project,j,'target_version',profile).value)==='19'))add('Confirm release upgrade versus RU patching','Database owner','Verify the actual source database release. If both source and target are 19c, choose Patch existing databases and use -patch; this is an RU patch cycle. A target_home directory named 19.32 does not select that RU. RECOMMENDED resolves at download time; pin the patch expression if a specific RU is required.','','manual',['cli','downloads']);
    if(project.mode==='patch_status'){
      const collect=project.jobs.some(j=>['source_home','target_home'].some(n=>C.effective(project,j,n,profile).value));
      const online=project.jobs.some(j=>yes(C.effective(project,j,'download',profile).value));
      add('Check the inventory input','Oracle software owner',collect?
        'Check the listed Oracle homes on Linux x86-64. Collect inventory for supported 19c or 23/26ai homes. Verify access to OPatch and use one folder and download policy across entries.':
        'Place the collected oracle_home_info.json in the configured folder. Verify its origin, platform, homes and patch levels. The inventory carries the recommendation policy.','','manual');
      if(online)add('Review the Oracle Update Advisor request','Inventory owner','Check the inventory for hostnames, home paths and patch details before sending it to Oracle. Confirm authorization, service connectivity and registration credentials. Use the native loader if needed.',configCommand(project,'-load_password'));
      add(online?'Request patch recommendations':'Collect inventory offline','Execution host',online?
        'Inspect patch_status_report.txt and patch_status_response.json in the reported stage directory. Review each home separately. This does not install patches.':
        'Keep oracle_home_info.json private. Transfer it only to an approved connected host. There, omit the Oracle homes, point the folder at the inventory and use download=YES to request recommendations.',C.command(project,'patch_status'));
      return {steps,artifacts,issues,toolbox:[{title:'Inspect patch options',text:'Verify patch_status in the selected build.',code:base(project)+' -help'}],sources:SOURCES,profile:profile.id,title:project.title};
    }
    const download=downloadsMedia(project,profile),downloadConfig=download?downloadProject(project,profile):null;
    if(download)artifacts.push({name:downloadConfig.fileName,type:'download configuration',content:C.renderConfig(downloadConfig)});
    if(download&&!C.publicDownload(project,profile)){
      add('Load MOS credentials','Download host / Oracle software owner','Create or open the wallet at global.keystore. Enter wallet and MOS passwords only at the terminal prompts. This is an interactive session.',configCommand(project,'-load_password'),'shell',['mos']);
      add('Complete the password-loader dialogue','MOS> console','Replace YOUR_MOS_USER if not supplied. Enter the MOS secret at the hidden prompt. list checks connectivity. On save/exit choose auto-login '+(e.autologin||'YES')+'. '+(profile.behavior?.strictPatchSyntax?'This build ignores add -csi.':'CSI is optional for this profile; add it only when your support setup requires it.')+' Auto-login SHARED must be an intentional cross-host choice.', 'add -user '+(e.mosUser||'YOUR_MOS_USER')+(e.csi&&!profile.behavior?.strictPatchSyntax?'\nadd -csi '+e.csi:'')+'\nlist\nsave\nexit','console',['mos','release']);
      if(profile.behavior?.resumeCli)add('Check ARU authentication availability','Download host','This build contains device-flow authentication, but its production credential loader rejects add -no_password. Use add -user and the hidden password prompt for production. Do not put passwords, device codes or tokens in ALIS. This build ignores add -csi.','','manual');
    }
    if(project.jobs.some(j=>j.context?.tde&&j.context.tde!=='none')){
      add('Load database encryption secrets','Oracle software owner','Use the password loader help to select the discovered source and target databases and their keystore types. Supply TDE/OKV/catalog secrets only in the loader. A MOS credential does not replace a TDE wallet password.',configCommand(project,'-load_password')+'\n# In the loader: help, list, add (for the required database), save, exit','shell',['parameters']);
    }
    for(const j of project.jobs.filter(j=>j.values.sid&&(j.context?.os==='windows'||String(C.effective(project,j,'platform',profile).value).toUpperCase()==='WINDOWS.X64')))add('Prepare Windows execution credentials for '+j.prefix,'Windows host','Use the SID-specific credential loader and retain its reported file path in wincredential. The named service account must exist already.',configCommand(project,'-load_win_credential '+q(project,j.values.sid)));
    if(sp)artifacts.push({name:sp.fileName,type:'source configuration',content:C.renderConfig(sp)});
    if(!soft&&project.mode!=='postfixups'){
      const source=sp||project,where=sp||project.jobs.some(j=>yes(j.values.target_is_remote))?'Source host / Oracle software owner':'Database host / Oracle software owner';
      add(sp?'Analyze the source':'Analyze database readiness',where,'Run this as the first database phase, before fixups or deployment. Analysis reads the database; it does not upgrade it or create the target home.'+(project.operation==='patch'&&download?' With download=YES, native configuration validation may also fetch/check media.':'')+(sp?' Copy the separate source configuration to the source host; it uses the actual source Oracle home.':'')+(project.mode==='upgrade'?' Perform source analysis before any transport or manual plugging. If that has already happened, use the original source configuration and retained successful reports; verify SID, homes and PDB selection before running this command.':''),C.command(source,'analyze'),'shell',['modes','processing-modes']);
      add('Review analyze results before proceeding',where,'Wait for analyze to finish successfully for every job. Inspect the summary, status and database check reports at the printed log paths. Resolve errors and manual prerequisites, then rerun analyze. Review any supported automatic fixups and the backup/maintenance plan. Continue to a database-changing phase only after this review; a zero Java exit code alone is insufficient.','','manual',['modes','processing-modes']);
      if(project.mode==='deploy'&&project.operation==='upgrade')add('Confirm the complete upgrade path','Operation owner','After successful analysis, complete any software preparation below before approving database deployment. Deploy repeats checks and performs pending fixups, the upgrade and applicable post-upgrade work. A separate fixups run is optional. A staged remote migration uses the split source/target sequence below.','','manual',['modes','processing-modes']);
    }
    if(download&&(project.operation==='patch'&&(soft||project.mode==='deploy')||preparation)){
      const independent=project.mode==='download'&&project.jobs.every(j=>C.independentDownload(C.patchParts(C.effective(project,j,'patch',profile).value,profile),profile));
      add('Download and inspect the media','Download host',independent?
        'Run '+downloadConfig.fileName+' and review the download log, files and checksums. These products need no database target release.'+(C.publicDownload(project,profile)?' Their public downloads do not require MOS credentials.':''):
        'Save and use '+downloadConfig.fileName+'. This separate software-only configuration selects the target release without source_home or SID. It does not apply database changes. Review the target release/platform and checksums in patches_info.json and keep companion metadata with the files. Oracle service availability and entitlements are checked here.',C.command(downloadConfig,'download'),'shell',['downloads']);
      if(profile.behavior?.resumeCli){
        const productText=profile.behavior.apexPatch&&productInstructions(project,profile);
        if(productText)add('Check downloaded products','Media owner',productText,'','manual',['release267']);
        const parts=project.jobs.flatMap(j=>C.patchParts(C.effective(project,j,'patch',profile).value,profile));
        if(parts.some(t=>['CPAT','DBSAT','EXAPATCHMGR','EXAQFSDP','OEM','GI'].includes(t.type)))add('Verify the selected download products','Media owner','Selections: '+parts.map(t=>t.token).join(', ')+'. CPAT, DBSAT, Exadata tools/bundles and OEM packages are downloaded for their separate product procedures. GI downloads a Grid Infrastructure image by default; gold_image=NO requests the GI RU patch instead. No GI, Exadata or OEM deployment is generated. TOOLS retains AU, OPATCH, SQLCL, CVU and AHF; add CPAT or DBSAT explicitly.','','manual');
        if(parts.some(t=>t.type==='SQLCL'||t.type==='TOOLS'))add('Review SQLcl checksum verification','Download owner','This build compares the SQLcl download with the published checksum and warns on verification failure. Inspect that result before using the tool.','','manual');
      }
    }
    if(project.operation==='patch'&&project.mode!=='download'||preparation){
      add('Check the installation source','Target software host','Use a matching-platform base release plus patches, an Oracle-supplied image, or the selected local Gold Image. AUTO can fall back. When offline, preserve the complete staged media directory. Custom GOLDIMAGE input is exclusive; its patch level is already baked in.','','manual',['gold','own-gold']);
      if(project.mode==='create_home'||project.mode==='deploy'){
        let homeProject=software;
        if(project.mode==='deploy'&&project.jobs.some(j=>j.values.create_gold_image&&!/^NO$/i.test(j.values.create_gold_image))) {
          homeProject=C.clone(project);homeProject.fileName=project.fileName.replace(/\.cfg$/,'.home.cfg');homeProject.mode='create_home';
          for(const j of homeProject.jobs){j.values.create_gold_image='NO';j.scenario=/^GOLDIMAGE:/i.test(j.values.patch||'')?'gold_use':j.values.source_home?'prepare_home':'install';}
          artifacts.push({name:homeProject.fileName,type:'home preparation',content:C.renderConfig(homeProject)});
        }
        add('Create the Oracle home','Target host / Oracle software owner','Run on the installation platform. AutoUpgrade installs software and applies the chosen media. A software-only job does not create a database.'+(preparation?' Use the home-preparation file with download=NO; this phase consumes previously staged media. Keep the source database running in its original home.':homeProject!==project?' Use the separate home-preparation configuration with packaging disabled; the deploy configuration creates the output image once.':'')+(profile.behavior?.createHomePrechecks?' Review create_home precheck failures before proceeding.':''),C.command(homeProject,'create_home'),'shell',['empty-home']);
        const rootCommands=[];
        if(!powershell)for(const j of homeProject.jobs){const home=C.effective(homeProject,j,'target_home',profile).value,inv=C.effective(homeProject,j,'home_settings.inventory_location',profile).value;if(inv&&!inv.includes('%'))rootCommands.push('# Only if requested for this inventory\n'+q(project,inv.replace(/\/$/,'')+'/orainstRoot.sh'));if(home&&!home.includes('%'))rootCommands.push('# Only if requested by AutoUpgrade\n'+q(project,home.replace(/\/$/,'')+'/root.sh'));}
        add('Complete privileged installation steps','root / installation administrator','Execute only the scripts and node order requested by AutoUpgrade. Inspect rootsh.log/rootsh.json at the path printed for this job. If target_home contains placeholders, use the resolved script paths from those outputs. Existing sudo configuration may let AutoUpgrade handle this step.',[...new Set(rootCommands)].join('\n'),'manual',['empty-home']);
      }
    }
    for(const j of project.jobs.filter(isClone)){
      add('Prepare the source link for '+j.prefix,'Source database and target CDB root','Provision a dedicated link user through your approved secret process. On the source it needs the privileges appropriate to cloning (including CREATE SESSION, CREATE PLUGGABLE DATABASE, SELECT_CATALOG_ROLE and READ on SYS.ENC$ for the documented path). Create the link in the target root to the intended source service. Common users require matching container grants. Verify connectivity from all RAC instances. Password SQL is deliberately not stored in a browser artifact.','','manual',['refresh']);
      if(profile.behavior?.clonePathPrefix)add('Verify inherited PATH_PREFIX for '+j.prefix,'Source and target owners','This build reads the source PATH_PREFIX over the database link and includes it when creating the clone. Verify that directory and its access on the target. This behavior is automatic; PATH_PREFIX is not a new AutoUpgrade configuration key.','','manual');
    }
    if(!soft){
      if(profile.behavior?.xeUpgrade&&project.operation==='upgrade'&&project.jobs.some(j=>j.context?.sourceEdition==='XE'))
        add('Verify the Express Edition upgrade','Database owner','Verify Enterprise Edition in the effective target home, the supported release path, capacity and a tested backup. An XE source cannot create a guaranteed restore point. Review the edition checks in analyze before proceeding.','','manual',['release267']);
      if(profile.behavior?.twoStage&&project.jobs.some(j=>['rac','racone'].includes(j.context?.topology)||C.TWO_STAGE.some(name=>name in j.values||name in project.globals)))
        add('Review RAC two-stage updates','Cluster administrators','Check the source and target versions separately. Explicit before or after options require RAC, a shared SPFILE, a supported workflow and 23.4 or newer binaries on the respective side. Review pending two-stage updates and verify the outcome after startup. For standby rolling work confirm the Active Data Guard state, node availability and broker coordination.','','manual',['release267']);
      if(profile.behavior?.haTopology&&project.jobs.some(j=>['seha','racone'].includes(j.context?.topology)))add('Coordinate SEHA / RAC One Node','Cluster administrators','This build supports SEHA and starts RAC One Node on the node running AutoUpgrade. Verify the active node, service relocation, failover state and maintenance window before proceeding. These topology choices are runbook context, not configuration parameters.','','manual');
      if(profile.behavior?.sameRuDeploy&&project.operation==='patch')add('Confirm the patch maintenance window','Database and application owners','This build permits deploying on the same RU; that does not prove that the requested binaries or SQL patches are already applied. Review analyze findings, expected service impact and customer actions for the maintenance window.','','manual');
      if(project.jobs.some(j=>j.context?.role==='standby'))add('Coordinate Data Guard','Primary and standby administrators','Check role and broker state. Prepare matching homes on the standby and follow the chosen primary/standby sequence. For PDB migration, verify whether recovery is enabled or deferred; do not claim standby protection before restore/apply verification.','','manual',['parameters']);
      if(project.jobs.some(j=>j.context?.topology==='rac'||/^(AUTO|REQUIRED|FORCE)$/i.test(j.values.rac_rolling||'')))add('Verify RAC readiness and service draining','Cluster administrators','Check all instances, SSH, matching home paths, installer groups and patch eligibility. REQUIRED enforces rolling eligibility; AUTO may fall back. Review client reconnect behavior and the chosen drain_timeout.','','manual',['rolling']);
      const stagedRemote=project.jobs.some(j=>yes(j.values.target_is_remote)&&!isClone(j));
      if(stagedRemote && project.mode==='deploy'){
        fixups(project,'Apply source fixups before transport','Source host','After successful analysis and a backup, run fixups before copying/restoring the database. target_is_remote describes the split execution; it does not transfer database files.');
        add('Move/restore and mount/open in the target home','Target host','Use your validated backup/restore or transport procedure. Start the database as required by upgrade mode. Recheck SID, source/target paths and network/cluster configuration for this host.','','manual');
        add('Upgrade on the target','Target host','Run only after the source preparation and transfer are complete. Upgrade mode assumes the database is already running from the target home.',C.command(project,'upgrade'));
      }else{
        if(!preparation&&project.jobs.some(j=>yes(C.effective(project,j,'create_oracle_home',profile).value)))add('Review integrated target-home media','Database host / Oracle software owner','With create_oracle_home=YES, deploy forwards this entry\u2019s media settings to autopatch.cfg and runs the patch create_home stage. download=YES also runs patch download first. gold_image selects Oracle-supplied input media; omission uses AUTO, while YES requests an Oracle Updater image. Keep the media directory and companion metadata. Review the generated autopatch.cfg and autopatch-jar.log under the job create-home directory. Analyze and fixups do not create the target home.','','manual',['gold']);
        const clone=project.jobs.some(isClone);
        const waiting=project.jobs.filter(isClone).some(periodic),once=project.jobs.filter(isClone).some(j=>!periodic(j));
        if(project.mode==='fixups')fixups(sp||project,'Apply pre-operation fixups','Source database host','This changes the source database. Proceed only after the analyze review and a verified backup.');
        else if(project.mode!=='analyze'){
          if(clone&&once&&project.mode==='deploy'&&sp)fixups(sp,'Prepare the source before a one-time clone','Source host','Apply source fixups before starting the one-time clone. Quiesce writes for the agreed snapshot/cutover and coordinate application service changes.',['refresh']);
          if(project.mode==='upgrade'){
            const resident=project.jobs.some(j=>j.scenario==='pdb_upgrade');
            if(!clone&&!resident)fixups(project,'Prepare the source for upgrade mode','Source database host','Run source fixups after the analyze review and before any transport. If preparation and transport are already complete, inspect the retained successful source fixups reports instead of reapplying source changes. For the normal complete workflow, choose deploy.',['processing-modes']);
            add('Confirm the current database state','Upgrade execution host','Confirm successful source analysis and fixups, backup/recovery, any transport or manual conversion, and startup appropriate to this mode. Upgrade can start with the database running in the source or target home; the stages depend on that state. For target-side PDB upgrade, the PDB must already be plugged into the target CDB and open in UPGRADE mode. Use retained source preparation reports after a move/clone; this command does not start another clone. Target-side upgrade does not provide the complete deploy backup/post-upgrade path.','','manual',['processing-modes']);
          }
          if(project.mode==='postfixups')add('Confirm the completed upgrade','Database host','This continues an existing upgrade. Require the successful earlier source analysis/preparation and completed upgrade reports. Confirm SID, homes and current database state. Do not rerun source analysis, transport or cloning against an already upgraded database.','','manual',['processing-modes']);
          if(preparation)add('Confirm the upgrade maintenance window','Database and application owners','Confirm successful source analysis, media checksums, the installed target home, completed privileged installation steps and backups. Explicitly approve database changes only now. Deploy uses the separate deployment file with download=NO and create_oracle_home=NO; it does not download or create software.','','manual',['processing-modes']);
          add(clone&&project.mode==='deploy'?'Start cloning / refresh':'Run the selected database operation',clone||stagedRemote?'Target database host':'Database host','Proceed after the operational gates above and the applicable backup/recovery checks.',C.command(execution,project.mode));
        }
        if(clone&&project.mode==='deploy'){
          if(sp&&waiting&&!once)fixups(sp,'Source fixups at the maintenance window','Source host','Stop application writes according to your migration plan, then apply the source fixups using the separate file before final refresh.',['refresh']);
          if(waiting)add('Finalize a periodically refreshed clone','Target AutoUpgrade console','For jobs with a refresh interval, keep the session running until cutover. Use the actual job ID from lsj. NOW can reach cutover without a later gate. For multiple jobs, repeat proceed only for the jobs ready to switch.', 'lsj\nproceed -job '+(e.jobIds?.split(',')[0]||'JOB_ID')+'\nlsj -a 30','console',['refresh']);
          add('Close the old application endpoint','Source and target owners','For remote clones, explicitly close the old source when appropriate and move/recreate application services. Verify the new PDB and any standby before retiring the preserved source.','','manual',['refresh']);
        }
      }
    }
    if(project.operation==='patch'&&['create_home','deploy'].includes(project.mode)&&project.jobs.some(j=>j.values.create_gold_image&&!/^NO$/i.test(j.values.create_gold_image)))add('Retain the generated Gold Image','Media directory','create_gold_image packages the target home after INSTALL, binary patching/options and ROOTSH inside create_home or deploy. gold_image selects input media and can be used with output packaging. Record the generated ZIP and inventory. If PATCH101 occurs, inspect the job goldimage/create_user_gold_image.log for runInstaller -createGoldImage output; the wrapper error alone does not identify the cause. A separate project can use PATCH=GOLDIMAGE:filename.zip. Test installation before distributing the image.','','manual',['own-gold']);
    const productMedia=profile.behavior?.strictPatchSyntax&&project.jobs.some(j=>C.patchParts(C.effective(project,j,'patch',profile).value,profile).some(t=>profile.behavior.downloadOnlyTools.includes(t.type)||profile.behavior.publicDownloads?.includes(t.type)));
    if(project.mode==='download')add('Use the staged files','Download host',productMedia?'Retain the download logs and any companion metadata. Use each product with its own product procedure. These packages are not database home installers. If database patches were also downloaded, prepare a separate matching database-home or patch project for that media.':'Retain patches_info.json and all generated metadata. Download completion does not prove installability. Start a separate fresh-home or patch project using this media directory; use download=NO on an offline host.','','manual',['downloads']);
    else add('Verify the result','Operation owner','Inspect the final summary and reported log paths, Oracle inventory and SQL patch registry where a database was changed. Complete application, service and backup checks. A software-only home install creates no database. A listener is created only when configured.','','manual');
    const ids=e.jobIds||'JOB_ID',toolbox=[
      {title:'Inspect checks',text:'Read available checks for this operation.',code:base(project)+' -listchecks'},
      {title:'Collect logs',text:'Review archives before sharing them with support.',code:configCommand(project,'-zip')},
      {title:'Resume the same job',text:'Use the same JAR, configuration, mode and recovery/log location. Do not clear recovery state.'+(profile.behavior?.resumeCli?' -job accepts one actual job ID; omit it to resume eligible jobs.':''),code:C.command(project,project.mode)+(profile.behavior?.resumeCli?' -resume'+(e.jobIds?' -job '+e.jobIds.split(',')[0]:''):'')},
      {title:'Restore selected jobs',text:'Recovery only: needs applicable AutoUpgrade recovery state and restore capability.',code:configCommand(project,'-restore -jobs '+ids)},
      {title:'Datapatch rollback',text:'Recovery only: verify this is a supported datapatch rollback, not a major-release downgrade.',code:configCommand(project,'-rollback -jobs '+ids)},
      {title:'Clear recovery data',text:'State reset only after verified manual recovery. This discards job recovery data; do not use it to fix a routine resume.',code:configCommand(project,'-clear_recovery_data -jobs '+ids)}
    ];
    return {steps,artifacts,issues,toolbox:soft?toolbox.slice(0,3):toolbox,sources:SOURCES,profile:profile.id,title:project.title};
  }
  function markdown(project,profile,options={}){const r=runbook(project,profile,options),out=['# '+r.title,'','AutoUpgrade '+r.profile+' · '+project.operation+' / '+project.mode,'','These are instructions, not an executed or database-validated run.'];if(r.issues.length)out.push('','## Review before execution','',...r.issues.map(i=>'- '+i.level.toUpperCase()+': '+i.text));r.steps.forEach((s,i)=>{out.push('','## '+(i+1)+'. '+s.title,'','Run on: '+s.where,'',s.text);if(s.code)out.push('','```'+(s.kind==='console'?'text':project.execution?.shell==='powershell'?'powershell':'sh'),s.code,'```');});for(const a of r.artifacts)out.push('','## File: '+a.name,'','```properties',a.content.trimEnd(),'```');out.push('','## Recovery and diagnostics — separate from normal execution');for(const t of r.toolbox)out.push('','### '+t.title,'',t.text,'','```text',t.code,'```');out.push('','## Sources','',...SOURCES.map(s=>'- ['+s.title+']('+s.url+')'));return out.join('\n')+'\n';}
  function exampleProject(profileId,scenario) {
    const p=C.newProject(profileId);C.chooseScenario(p,0,scenario);p.title=C.SCENARIOS[scenario].label;p.fileName=scenario+'.cfg';
    p.globals={global_log_dir:'/home/oracle/autoupgrade/logs',keystore:'/home/oracle/autoupgrade/keystore'};
    const j=p.jobs[0];
    if(scenario==='patch_status'){
      j.values={source_home:'/u01/app/oracle/product/19/dbhome_1',folder:'/home/oracle/autoupgrade/inventory',platform:'LINUX.X64',download:'NO','gold_image.apply_frequency':'Q','gold_image.notification_level':'Critical','gold_image.update_lag':'N'};
      j.context={os:'linux',sourceVersion:'19'};
      delete p.globals.keystore;
    }else if(p.operation==='patch'){
      j.values={folder:'/home/oracle/autoupgrade/patches',target_version:'19',patch:'RU,OPATCH,OCW',download:'YES'};
      if(scenario!=='download')j.values.target_home='/u01/app/oracle/product/dbhome_1';
      if(['prepare_home','patch'].includes(scenario))j.values.source_home='/u01/app/oracle/product/19/dbhome_1';
      else if(scenario!=='download')Object.assign(j.values,{'home_settings.oracle_base':'/u01/app/oracle','home_settings.edition':'EE','home_settings.inventory_location':'/u01/app/oraInventory'});
      if(scenario==='gold_create')j.values.create_gold_image='db_home_%RELEASE%_%UPDATE%_%TIMESTAMP%.zip';
      if(scenario==='gold_use'){j.values.patch='GOLDIMAGE:db_home_19_32.zip';j.values.download='NO';}
      if(scenario==='patch')j.values.sid='ORCL';
    }else{
      j.values={sid:'CDB19',source_home:'/u01/app/oracle/product/19/dbhome_1',target_home:'/u01/app/oracle/product/26/dbhome_1',target_version:'26'};
      if(['noncdb','refreshable_noncdb'].includes(scenario)){j.values.sid='LEGACY';j.values.target_cdb='CDB26';j.values.target_pdb_name='APP26';j.values.target_pdb_copy_option='file_name_convert=none';}
      if(['unplug','refreshable'].includes(scenario)){j.values.target_cdb='CDB26';j.values.pdbs='SALES';j.pdb.sales={target_pdb_name:'SALES26',target_pdb_copy_option:'file_name_convert=none'};}
      if(scenario==='refreshable')j.pdb.sales.source_dblink='CLONE_SALES 600';
      if(scenario==='refreshable_noncdb')j.values.source_dblink='CLONE_LEGACY 600';
      if(isClone(j))j.values.start_time='01/01/2038 01:00:00';
      if(scenario==='pdb_upgrade'){j.values.sid='CDB26';j.values.pdbs='SALES';}
    }
    return p;
  }
  function previewCommand(project,profile){const mode=C.initialMode(project),source=mode==='analyze'?sourceProject(project,profile):null;return C.command(source||project,mode);}
  return {SOURCES,GUIDES,CLI,cliFor,runbook,markdown,sourceProject,upgradePreparation,downloadProject,controllerDownload,downloadsMedia,offlineProject,base,configCommand,exampleProject,previewCommand};
});
