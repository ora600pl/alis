# ALIS

**AutoUpgrade Looks Insanely Simple · by ORA-600**

[Open ALIS](https://ora600pl.github.io/alis/) · [Offline edition](https://ora600pl.github.io/alis/offline.html) · [Workflow map](docs/WORKFLOWS.md)

Build an Oracle AutoUpgrade configuration **and the instructions for using it**. ALIS is a static browser application: no backend, account, analytics, external fonts, runtime packages or installation. Your configuration remains in browser memory; imports are read locally. Passwords are entered in AutoUpgrade on your server, never in the wizard.

## Choose an outcome

- Install a fresh Oracle home on an empty server, without a source home or SID.
- Prepare a home using an existing installation's settings.
- Download APEX, APEX patch bundles, ORDS, database and GI patches, and tools.
- Collect Oracle home inventory offline or request Oracle Update Advisor recommendations.
- Build a reusable Gold Image or install your own local image.
- Upgrade a database or selected PDBs already in the target CDB.
- Convert a non-CDB, unplug/plug PDBs, or clone a PDB/non-CDB once or with periodic refresh.
- Patch existing databases, with RAC, Data Guard and operating-system planning guidance.

The default [AutoUpgrade 26.7.2.261111 profile](docs/AUTOUPGRADE-26.7.2.md) includes **13 workflows** with editable examples. The searchable reference covers **138 distinct parameter names** (86 upgrade and 95 patch entries, including shared parameters), patch-expression controls, installation groups/binary options, global/local inheritance, PDB mappings and stage-specific hooks. Unsupported or unverified declarations are identified explicitly.

## Use the wizard

1. In **Plan**, choose the workflow and execution mode. Use **Load example for this workflow** to start from an editable example.
2. Enter the home/database settings, media, migration mappings and execution environment.
3. Review recovery settings and additional options.
4. In **Runbook**, resolve errors and review the operational notes. Download the configuration and Markdown runbook, copy individual commands or use the print/PDF view.
5. For cloning, also download the separate source configuration for analyze/fixups. The actual source Oracle home can differ from the placeholder used on the target host. One-time clones run source fixups before copying; periodic clones have a separate final-refresh and `proceed -job` step.

## What you get

1. An AutoUpgrade `.cfg`, with a live preview and static dependency checks.
2. An ordered runbook: executable checks, directories and credential setup, then separate database analysis and a results-review gate before media/home preparation or database changes. Software-only projects skip database analysis.
3. A separate source-side configuration for clone analyze/fixups, using the real source Oracle home.
4. POSIX or PowerShell commands, with interactive console steps distinguished from shell commands. Recovery commands remain in a separate toolbox.
5. A Markdown runbook containing the instructions and configuration files; a print/PDF layout; an editable ALIS JSON project.
6. An Ansible ZIP for one local Linux single-instance database patch or release upgrade, with inventory, a complete patch.yml or upgrade.yml, individual stage playbooks, maintenance-window confirmation before deploy, evidence collection, explicit resume and a local simulator. Select Linux or Oracle Linux 9 and Single instance under Environment. Under Runbook → Automate with Ansible, enter the execution host, SSH user, Oracle software owner and working directory, then select Download Ansible bundle .zip. [Step-by-step guide](templates/ansible/README.md).

All documentation, generated runbooks and Ansible bundle instructions are in English. The selected profile pins the JAR build and configuration. The Ansible runner checks fresh stage/check reports, the active Oracle home, binary inventory and SQL patch registry. Recovery state remains on the execution host; a completed patch cycle does not deploy again. Start with `ansible-playbook test-local.yml` to learn the workflow locally before preparing the JAR and auto-login keystore on a database host.

Import an existing `.cfg` to preserve comments, order and unknown settings, and review a line diff. Select its operation explicitly in the import dialogue. For an RU within the same database release, choose **Software installation / download / patching (-patch)**. For an inventory request, choose **Oracle home inventory / patch status**. ALIS also recognizes its own `# ALIS mode: patch_status` comment. Database configurations start in **analyze**. Other software-only imports infer download/create_home. Verify the mode, OS and topology after import. Saved ALIS JSON projects retain those choices, including postfixups continuation. Review the selected workflow and mode at the top of Runbook; its Plan button lets you adjust them.

**Automate with Ansible** is always visible in Runbook. For an unsupported workflow, it explains the supported scope and keeps download disabled. To enable export, select **Patch existing databases** or **Upgrade a database**, choose **Linux** and **Single instance** in Environment, enter the execution host and resolve configuration errors. Imported `create_oracle_home` and `drop_grp_after_upgrade` do not block the ZIP: the exporter uses the explicit patch `create_home` phase and translates the GRP policy to `drop_grp_after_patching`. It shows these adaptations and includes the original configuration and `config-adjustments.md`; the browser draft stays unchanged. Conflicting cleanup policies still need resolution. Other incompatible upgrade parameters remain visible in Options for review. Use **Save project** before reloading the page, then import that JSON to restore the draft. Closing or reloading otherwise loses it.

For an isolated server, select **On this workstation (Ansible controller)** in Media and explicitly choose the target architecture. The full playbook uses a local MOS wallet with auto-login YES to stage the JAR and target-release media, then pauses for VPN/transfer approval. The wallet stays on the workstation. The remote cycle requires a separate deployment approval. You can also run `local.yml`, `transfer.yml` and `remote.yml` separately. [Download and transfer details](docs/CONTROLLER-DOWNLOADS.md).

The patch workflow creates a new target Oracle home as part of out-of-place deployment. Use distinct source/target homes and `method=OUTOFPLACE`; `create_oracle_home` is the upgrade workflow's separate switch. A versioned `RECOMMENDED` or `RU` patch expression selects the intended RU and is retained by the Ansible exporter for inventory verification. A target directory name does not pin the patch version.

Ansible pauses before a new or resumed deploy and requires **YES** after review of the analysis, backups and maintenance window. For a previously approved unattended window, use `-e alis_approve_deploy=true`. A completed native deployment goes directly to verification. The upgrade cycle is prepare → analyze → download → create_home → approval → deploy → verify. The original `create_oracle_home=YES` setting is preserved; separate software and deployment configurations prepare the target home before native database deploy. Workstation downloads add local staging and a VPN/transfer approval before the remote cycle. It supports a local whole-database release upgrade, with source 12.2 or later and an explicit higher target release; conversions, selected-PDB and remote workflows remain outside this exporter.

## Download APEX and ORDS

Select **26.7.2.261111 → Download patches and tools → Media → APEX + ORDS**. Specify a writable folder and review **Runbook**. A minimal `apex-ords.cfg` for the latest public distributions is shown below.

```properties
global.global_log_dir=/home/oracle/autoupgrade/logs
download1.folder=/home/oracle/autoupgrade/media
download1.patch=APEX,ORDS
```

```sh
java -jar autoupgrade.jar -patch -config apex-ords.cfg -mode download
```

This selection needs no SID, Oracle home, database release or MOS wallet. To request a PSE bundle for an installed APEX release, enter that release in **APEX release for a patch bundle** and select **Use APEXPATCH only** or **Add APEXPATCH**. For example, `APEXPATCH:24.2` requires support credentials. Verify the returned bundle against the installed APEX release before use. The download command only stages files.

## Fresh-home example

Select **Install a fresh Oracle Home** → enter target home, edition, Oracle base and inventory → choose media and download behavior → review **Runbook**. No SID or source home is required.

Select **Environment → Database topology → Single instance** for a standalone home. ALIS automatically adds `home_settings.binopt.rac=NO` to non-Windows home and patch configurations, including separate home-preparation files and Ansible exports. This prevents AutoUpgrade from inferring RAC merely because Oracle Restart is installed; `edition=SE2` alone does not disable that inference. Switching away from Single instance removes the automatic setting. Explicit values are preserved. Resolve conflicting RAC or cluster-node settings before export. For 26.7.2 move any global `home_settings.*` overrides to the relevant local prefixes. Download, inventory and native upgrade files omit the derived setting.

```properties
global.global_log_dir=/home/oracle/autoupgrade/logs
global.keystore=/home/oracle/autoupgrade/keystore
install1.folder=/home/oracle/autoupgrade/patches
install1.target_home=/u01/app/oracle/product/dbhome_1
install1.home_settings.oracle_base=/u01/app/oracle
install1.home_settings.edition=EE
install1.home_settings.inventory_location=/u01/app/oraInventory
install1.download=YES
install1.target_version=19
install1.patch=RU,OPATCH,OCW
```

The generated plan includes `-patch -load_password`, the MOS console dialogue, `-patch -mode download`, then `-patch -mode create_home`. Root scripts are conditional on the actual AutoUpgrade request. This installs software; it does not create a database. See the [workflow map](docs/WORKFLOWS.md) for offline media, image choices and cutover variants.

## Evidence and boundaries

New projects use **AutoUpgrade 26.7.2.261111**. Plan and the sidebar also offer **26.6.260925** and **26.5.260807**. Saved projects keep their profile. Switching versions preserves input and rechecks the configuration against the selected build. [26.7.2 changes and evidence](docs/AUTOUPGRADE-26.7.2.md) · [26.6 changes](docs/AUTOUPGRADE-26.6.md).

26.6 adds download choices for CPAT, DBSAT, Exadata, Enterprise Manager and GI images, 21c CSPU support, RAC startup timing, SEHA/RAC One Node guidance, clone PATH_PREFIX handling and explicit resume commands. Removed or unavailable parameters block export when changing profiles. The investigation combined manifest/help/templates, parameter registries, selected validators and execution consumers, CFR decompilation, Oracle documentation, and articles by Mike Dietrich, Daniel Overby Hansen and Rodrigo Jorge. [Profile evidence and update procedure](docs/PROFILE.md).

The release checks include **369 Node tests, 117 Python tests, 976 contract comparisons against two Oracle JARs and 100 parser readbacks across all three builds**, plus actual Ansible playbook runs against a local simulator and a local TLS certificate test. [Validation record](docs/VALIDATION.md).

A green status means that ALIS's implemented static checks pass. It does not verify MOS entitlements, patch availability/conflicts, installer prerequisites, actual database compatibility, RAC/Data Guard state, TDE or recovery. No Oracle deployment was performed to validate this release. All declared public parameters are cataloged; not every environment-dependent combination has been executed. Unknown imported options retain a warning; malformed, duplicate and explicitly unsupported settings block `.cfg` export.

The page does not store projects in browser storage. Ordinary page requests still reach the hosting provider; see [GitHub Pages data collection](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection).

## Develop and maintain

Python 3.9+ builds the profiles/offline HTML using only the standard library. Node.js 24 runs built-in tests. Neither is required by visitors. No npm or pip installation is needed.

```sh
python3 -S tools/build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
node --test tests/*.test.cjs
python3 -S -m unittest discover -s tests -p '*_test.py'
node --check site/assets/app.js
node --check site/assets/core.js
node --check site/assets/workflows.js
node --check site/assets/ansible.js
```

Optional actual Ansible integration checks (isolated simulator; no Oracle/SSH/MOS): install `ansible-core>=2.21,<2.22` in a temporary virtual environment and run `python3 tools/test_ansible.py` and `python3 tools/test_ansible_controller.py`. CI also verifies local wallet-terminal handling and transfer NO/YES with fake files; the remote matrix runs 16 syntax checks and 18 scenarios across patching and upgrades, including progress, failure gates, interruption/resume and repeated completed cycles. The simulator runs patch.yml or upgrade.yml with a localhost-only host selector. `templates/ansible/` holds the package source; `tools/build.py` embeds it into `site/assets/ansible-templates.js` and the offline edition.

Optional parser comparison (requires a separately obtained Oracle JAR and a JDK):

```sh
python3 -S tools/verify_parser.py /path/to/autoupgrade.jar
# Additional contract checks for 26.6 and 26.7.2
python3 -S tools/verify_patch_contract.py /path/to/autoupgrade.jar
```

`profiles/` holds reviewed metadata; `site/assets/core.js` handles configuration and validation; `workflows.js` builds runbooks; `app.js` renders the UI. `site/assets/profiles.js` and `site/offline.html` are generated and tracked. CI tests and verifies reproducibility before publishing `site/` through GitHub Pages Actions. New JAR builds need a reviewed profile and regression cases, not an automatic replacement of option names.

Independent community tooling, not affiliated with or endorsed by Oracle. Oracle binaries and decompiled Oracle code are not distributed here. MIT covers ALIS's original code and documentation.

## Dependent choices

Controls and patch buttons disable choices incompatible with the selected workflow, profile, release, platform or existing settings, with explanations. Imported settings remain visible and removable; conflicts block configuration export. [Dependency audit and Gold Image diagnostics](docs/DEPENDENCIES.md).
