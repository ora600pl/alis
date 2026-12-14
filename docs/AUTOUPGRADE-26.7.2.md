# ALIS for AutoUpgrade 26.7.2.261111

Reviewed 14 December 2026. New projects use this profile in both editions of ALIS. Existing JSON projects keep their original profile. To reopen an unmarked configuration, select the build of the JAR that will run it, then choose the matching operation on import.

## Download APEX and ORDS

Open **Download patches and tools → Media**, set a writable **Patch media directory** and choose a preset. Presets replace the current expression. The **+** controls add products. In **Runbook**, check the directory, command and configuration filename before running AutoUpgrade.

| Selection | What AutoUpgrade requests | Access |
|---|---|---|
| `APEX` | Latest APEX distribution, `apex-latest.zip` | Public |
| `ORDS` | Latest Oracle REST Data Services distribution, `ords-latest.zip` | Public |
| `APEX,ORDS` | Both distributions | Public |
| `APEXPATCH:24.2` | Latest matching APEX 24.2 PSE bundle | Oracle support credentials and an available matching bundle |

A standalone `apex-ords.cfg` can contain just the following settings. Adapt the directories for the download host.

```properties
global.global_log_dir=/home/oracle/autoupgrade/logs
download1.folder=/home/oracle/autoupgrade/media
download1.patch=APEX,ORDS
```

```sh
java -jar autoupgrade.jar -version
java -jar autoupgrade.jar -patch -config apex-ords.cfg -mode download
```

These downloads need no SID, Oracle home or `target_version`. When using the generated runbook, use its separate `*.download.cfg` for staging. The download command leaves installation to the operator. Check the actual downloaded versions, checksums and runtime prerequisites.

For a patch bundle, enter the **installed APEX release** in the form `major.minor`, then choose **Use APEXPATCH only** or **Add APEXPATCH**. The latest public distribution may be a different release. Prepare credentials on the download host with the native loader. ALIS never asks for a password. `APEX:24.2`, `ORDS:24.2` and a bare `APEXPATCH` are invalid. The `TOOLS` alias still expands to AU, OPatch, SQLcl, CVU and AHF.

## Check patch status

**Check patch status** runs `-patch -mode patch_status`. It has no database analysis, installation or deployment stage. Use one folder and one download policy across all entries.

1. To collect an inventory offline, load the example, select the installed 19c or 23/26ai Oracle homes on Linux x86-64, verify OPatch access, set the folder and use `download=NO`. Keep `oracle_home_info.json` private.
2. To request recommendations from that inventory, review it for hostnames, file paths and patch levels. Only transfer it to an approved host and send it to Oracle with authorization. Place it in the configured folder, omit the homes and set `download=YES`. The saved inventory carries the recommendation policy. Online collection and lookup in one run is also possible.
3. Check Oracle Update Advisor registration, credentials and connectivity for an online request. Review `patch_status_report.txt` and `patch_status_response.json` per home in the reported stage directory.

For an existing unmarked configuration choose **Oracle home inventory / patch status** during import. ALIS includes `# ALIS mode: patch_status` in exports so the patch importer can distinguish an inventory request from software downloads.

## Parameters and migration

The catalog now contains 138 distinct names, with 86 entries for upgrade and 95 for patch, including shared parameters. Two LDAP declarations are absent from the active upgrade registry. Four patch settings remain unsupported. The six new names are listed below.

| Parameter | Default | Scope and checks |
|---|---|---|
| `enable_two_stage_patches_before` | `YES` | Global or local. Check RAC eligibility, a shared SPFILE and source binaries at 23.4 or later. |
| `enable_two_stage_patches_after` | Derived | Global or local. Check the target separately. The patch builder starts with false and the upgrade path considers `run_ru`. |
| `flashback_restore_point_timeout` | `90` minutes | Global or local. A positive integer from 1 to 2147483647. |
| `gold_image.apply_frequency` | `Q` | Local recommendation policy. Monthly `M`, quarterly `Q`, semiannual `S`, annual `A` or long-term `L`. |
| `gold_image.notification_level` | `Critical` | Local recommendation policy. `Critical` or `Important`. |
| `gold_image.update_lag` | `N` | Local recommendation policy. `N` or `N-1` for both supported release families. Only 19c also accepts `N-2`. |

- Move old global `home_settings.*` overrides to local prefixes. All 28 patch installer settings in this family are local in 26.7.2. Use `global.download`, `global.folder` or `global.download_folder` for shared values and local overrides where appropriate. Stick to one folder spelling.
- Explicit two-stage settings, even `NO`, invoke eligibility checks. Omit them in software-only plans. ALIS checks known conflicts and asks the operator to verify the exact RU, SPFILE and topology.
- When upgrading Express Edition, select **XE** as the source in **Environment**. Use **EE** when creating the target home. For an existing home, verify the installed edition. Plan recovery from a tested backup because the XE source cannot use a guaranteed restore point. Source edition is planning context in ALIS.
- With no source home, supply `target_version` for GI, RECOMMENDED and TOOLS, even when GI or RECOMMENDED has a suffix. A pinned RU can supply the release. Explicit workstation staging for database media still requires the target release and platform.
- GI can accompany JDK, MRP, OPatch, OJVM, numeric IDs, AU and download-only products where the release and platform support them. OEM can accompany other products. GI or OCW can select the Grid Infrastructure MRP. Inspect the returned inventory if you also need a database MRP.
- A non-Windows single-instance patch or home configuration gets `home_settings.binopt.rac=NO` when no explicit value exists. The native upgrade, download and patch status files omit this derived setting.

## Build and evidence

[Oracle metadata](https://download.oracle.com/otn-pub/otn_software/autoupgrade.json) identified version 26.7.2 and a 7,692,717-byte [JAR](https://download.oracle.com/otn-pub/otn_software/autoupgrade.jar) at review time. The checksum matched `b942beec4144bd202e2e689f844d19a8c2a2237409751f2827d68200ec50c0f5`. The production JAR reports build `26.7.2.261111`, hash `5612244ef`, built 11 November 2026 at 04:27:02 UTC. [Mike Dietrich’s announcement](https://mikedietrichde.com/2026/11/20/new-autoupgrade-version-26-7-2-is-available/) is dated 20 November. The Oracle download URL can change contents. Check the hash before using a pinned profile and keep an existing job’s original JAR.

On the review host, `-help all` failed with `MissingResourceException` under the Polish Java locale in both 26.6 and 26.7.2. The following command worked without changing the system locale.

```sh
java -Duser.language=en -Duser.country=US -jar autoupgrade.jar -help all
```

The review compared the 26.6 and 26.7.2 manifests, help, templates, parameter declarations, runtime registries and selected validators and consumers. CFR 0.152 produced 2,362 Java files for the new build. A focused CFR retry recovered two methods in `RequestIdCache`. Vineflower 1.11.1 recovered these and `ClassicLogReporter.getXmlContent`, which still lacked a body after the CFR retry. Some decompiler warnings about control flow and repeated processing of lambdas remain. The probes check the original JAR directly. Neither Oracle binaries nor recovered source are distributed with ALIS.

| Area | Inspected implementation or check |
|---|---|
| Names, scopes and literal defaults | `UpgradeSettingsGear`, `PatchSettingsGear`, `ConfigParameter` and `PatchContractProbe` |
| Product selection, credentials and database release | `PatchApply`, `ApplyApex`, `ApplyApexPatch`, `ApplyORDS`, `DownloadFiles`, `DeriveConfigValues` and `ValidateConfigParameters` |
| Inventory and policy | `ResolvePatchStatusInput`, `CollectHomeInventory`, `CheckPatchStatus` and `OuaUpdateLag` |
| Edition and recovery | `UpgradeConfigValidator.validateSourceVSTargetEditions` and `Grp.restoreTimeoutMinutesToMillis` |

See [validation results and limits](VALIDATION.md#autoupgrade-2672261111--2026-12-14) and the [profile update procedure](PROFILE.md). Static checks and isolated API calls do not establish service entitlement, current bundle availability, installer compatibility or successful database execution.
