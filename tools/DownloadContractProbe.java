// Isolated 26.7.2 download checks. No launcher, installer, database or HTTP calls.
package oracle.patch.config.links;

import java.lang.reflect.Method;
import java.util.Collections;
import oracle.commons.helpers.Utilities;
import oracle.commonx.pojos.DeployMode;
import oracle.commonx.utils.errors.ConfigurationError;
import oracle.patch.config.PatchConfigBuilder;
import oracle.patch.config.PatchSettingsGear;
import oracle.patch.config.platform.AruPlatformDetails;
import oracle.patch.pojo.PatchApply;
import oracle.commonx.pojos.pojos.DbEdition;
import oracle.upgrade.autoupgrade.config.UpgradeConfigValidator;
import oracle.upgrade.autoupgrade.utils.rollback.Grp;
import oracle.patch.config.OuaUpdateLag;

public class DownloadContractProbe {
    public static void main(String[] args) throws Exception {
        for (PatchApply p : PatchApply.values()) {
            if (!p.isSupported()) continue;
            System.out.println("RELEASE\t" + p + "\t" + p.requiresDatabaseReleaseForDownload());
            p.getToolLocator(Utilities.getNoLoggingLogger()).ifPresent(locator ->
                System.out.println("ARU\t" + p + "\t" + locator.requiresAruConnection()));
        }
        UpgradeConfigValidator validator = new UpgradeConfigValidator(null);
        for (DbEdition target : new DbEdition[]{DbEdition.EE, DbEdition.SE, DbEdition.SE2})
            System.out.println("XE\t" + target + "\t" + validator.validateSourceVSTargetEditions(DbEdition.XE, target));
        for (String value : new String[]{"0", "-1", "1", "90", "2147483647", "2147483648", "1.5"}) {
            boolean valid;
            try {
                valid = Grp.restoreTimeoutMinutesToMillis(value, "probe") == Long.parseLong(value) * 60000L;
            } catch (IllegalArgumentException ex) {
                valid = false;
            }
            System.out.println("TIMEOUT\t" + value + "\t" + valid);
        }
        for (int version : new int[]{19, 21, 23})
            for (OuaUpdateLag lag : OuaUpdateLag.values())
                System.out.println("LAG\t" + version + "\t" + lag.getValue() + "\t" + lag.isSupportedForMajorVersion(version));
        Method derive = DeriveConfigValues.class.getDeclaredMethod("deriveSourceVersion", PatchSettingsGear.class);
        derive.setAccessible(true);
        for (String selection : new String[]{"APEX,ORDS", "APEXPATCH:24.2", "APEX,ORDS,APEXPATCH:24.2",
                "OEM:24.1,APEX", "GI:19.32", "RU:19.32", "RECOMMENDED:19.32", "TOOLS", "APEX,OPATCH", "AU"}) {
            PatchSettingsGear gear = new PatchSettingsGear();
            gear.setLogger(Utilities.getNoLoggingLogger());
            gear.setDeployMode(DeployMode.DOWNLOAD);
            gear.setBuildInfo(Collections.singletonMap("build.supported_target_versions", "19,21,23"));
            PatchConfigBuilder builder = new PatchConfigBuilder().setGear(gear, "media")
                .aruPlatformDetails(AruPlatformDetails.LINUX_X64).patchApplyList(selection);
            if (builder.getPatchApplyMap().size() != selection.split(",").length)
                throw new AssertionError("Skipped token in " + selection);
            gear.setBuilderMap(Collections.singletonMap("media", builder));
            derive.invoke(DeriveConfigValues.afterQueries(), gear);
            ValidateConfigParameters checks = ValidateConfigParameters.finalValidations();
            boolean valid = true;
            try {
                checks.validateDatabaseReleaseForDownload(gear, builder, "media");
                checks.validatePatchTypeCombinations(builder, "media");
                builder.expandPatchApplyList();
            } catch (ConfigurationError e) {
                if (!"DCV_NO_TARGET_VERSION".equals(e.getMessage())) throw e;
                valid = false;
            }
            System.out.println("NO_TARGET\t" + selection + "\t" + valid);
        }
    }
}
