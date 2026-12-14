#!/usr/bin/env python3
"""Compare the reviewed patch profiles and grammar with isolated APIs from the real JAR. Stdlib only."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile
from inspect_jar import inspect

ROOT = Path(__file__).resolve().parents[1]


# Run all semantic cases in the same Node process with the selected profile.
SEMANTIC_CASES = r"""
const C = require('./site/assets/core'), W = require('./site/assets/workflows');
const profile = require('./profiles/' + process.env.ALIS_PROFILE + '.json');
const results = JSON.parse(process.argv[1]).map(([kind, value, option]) => {
  const scenario = {NO_TARGET:'download', XE:'upgrade', TIMEOUT:'patch', LAG:'patch_status'}[kind];
  const project = W.exampleProject(profile.id, scenario);
  const job = project.jobs[0];
  if (kind === 'NO_TARGET') {
    delete job.values.target_version;
    job.values.patch = value;
  } else if (kind === 'XE') {
    job.context = {sourceEdition:'XE'};
    Object.assign(job.values,{create_oracle_home:'YES',folder:'/media','home_settings.edition':value});
  } else if (kind === 'TIMEOUT') {
    job.values.flashback_restore_point_timeout = value;
  } else {
    job.context.sourceVersion = value;
    job.values['gold_image.update_lag'] = option;
  }
  return !C.validate(project,profile).some(i=>i.level==='error');
});
process.stdout.write(JSON.stringify(results));
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('jar', type=Path)
    args = parser.parse_args()
    jar = args.jar.resolve(strict=True)
    identity = inspect(jar)
    if identity['version'] not in ('26.6.260925', '26.7.2.261111'):
        raise SystemExit('The contract probe needs a reviewed 26.6 or 26.7.2 build')
    profile = json.loads((ROOT / 'profiles' / (identity['version'] + '.json')).read_text())
    if identity['sha256'] != profile['jarSha256']:
        raise SystemExit('JAR checksum mismatch')
    expressions = profile['behavior']['patchTokens'] + ['TOOLS', 'RECOMMENDED', '12345678', 'GOLDIMAGE', 'GOLDIMAGE:home.zip', 'GOLDIMAGE:bad.name.zip', 'TZ', 'OGGRU', 'BASE_IMAGE', 'CPAT:1', 'DBSAT:4']
    for alias in ['RU', 'RECOMMENDED', 'OCW', 'OJVM', 'GI', 'OEM', 'EXAQFSDP']:
        expressions += [alias + ':' + version for version in ['19', '19.32', '19.32.0', '21.20', '23.9', '23.26.0', '23.26.4', '23.26.5', '26', '26.4', '13.5', '24.1', '24.2']]
    behavior = profile['behavior']
    latest = behavior.get('patchStatus')
    expressions += ['APEX', 'ORDS', 'APEXPATCH', 'APEX:24.2', 'ORDS:24.1', 'APEXPATCH:24',
                    'APEXPATCH:24.2', 'apexpatch:26.1', 'APEXPATCH:24.2.1', 'APEXPATCH:24.x']
    expressions = list(dict.fromkeys(expressions))
    with tempfile.TemporaryDirectory(prefix='alis-contract-') as temp:
        sources = [ROOT / 'tools/PatchContractProbe.java']
        if latest:
            sources.append(ROOT / 'tools/DownloadContractProbe.java')
        subprocess.run(['javac', '-cp', str(jar), '-d', temp, *sources], check=True)
        output = subprocess.check_output(['java', '-cp', os.pathsep.join([temp, str(jar)]), 'PatchContractProbe', *expressions], text=True)
        if latest:
            output += subprocess.check_output(['java', '-cp', os.pathsep.join([temp, str(jar)]),
                                              'oracle.patch.config.links.DownloadContractProbe'], text=True)
    generator = "const C=require('./site/assets/core.js'),p=require('./profiles/'+process.env.ALIS_PROFILE+'.json');process.stdout.write(JSON.stringify(JSON.parse(process.argv[1]).map(x=>!C.patchParts(x,p).some(t=>t.error))));"
    javascript = json.loads(subprocess.check_output(['node', '-e', generator, json.dumps(expressions)], cwd=ROOT, text=True, env=dict(os.environ, ALIS_PROFILE=profile['id'])))
    observed = {}; params = {'upgrade': set(), 'patch': set()}; checks = 0
    registered = {'upgrade': {}, 'patch': {}}
    semantic_cases = []
    declarations = {operation: {p['name']: p for p in rows} for operation, rows in profile['operations'].items()}
    for line in output.splitlines():
        pieces = line.split('\t')
        if pieces[0] == 'PARAM':
            params[pieces[1]].add(pieces[2])
        elif pieces[0] == 'REGISTERED':
            _, operation, name, scope, default = pieces
            registered[operation][name] = scope
            param = declarations[operation][name]
            assert param['scope'] == scope, (operation, name, scope, param['scope'])
            if param['default'] is not None:
                assert param['default'] == default, (operation, name, default, param['default'])
                checks += 1
            checks += 1
        elif pieces[0] == 'RELEASE':
            alias = 'NUMBER' if pieces[1] == 'PATCH_NUMBER' else pieces[1]
            assert (alias in behavior['releaseIndependent']) == (pieces[2] == 'false'), pieces
            checks += 1
        elif pieces[0] == 'ARU':
            assert (pieces[1] in behavior['publicDownloads']) == (pieces[2] == 'false'), pieces
            checks += 1
        elif pieces[0] in ('NO_TARGET', 'XE', 'TIMEOUT', 'LAG'):
            semantic_cases.append(pieces)
        elif pieces[0] == 'EXPRESSION':
            observed[pieces[1]] = pieces[2] == 'true'
        elif pieces[0] == 'DOWNLOAD':
            assert (pieces[1] in profile['behavior']['downloadOnlyTools']) == (pieces[2] == 'true'), pieces
            checks += 1
        elif pieces[0] == 'COMBINE':
            if latest:
                alias = 'NUMBER' if pieces[2] == 'PATCH_NUMBER' else pieces[2]
                permitted = pieces[1] == 'OEM' or (alias != 'GI' and alias in behavior['giCompanions'] + behavior['downloadOnlyTools'])
            else:
                permitted = pieces[1] == 'GI' and pieces[2] in ['MRP', 'OPATCH', 'PATCH_NUMBER']
            assert permitted == (pieces[3] == 'true'), pieces
            checks += 1
        elif pieces[0] == 'NORMALIZE':
            assert pieces[2] == '19', pieces
            checks += 1
        elif pieces[0] == 'DELAY':
            assert (int(pieces[1]) >= 60) == (pieces[2] == 'true'), pieces
            checks += 1
    if latest:
        assert {case[0] for case in semantic_cases} == {'NO_TARGET', 'XE', 'TIMEOUT', 'LAG'}
        outcomes = json.loads(subprocess.check_output(
            ['node', '-e', SEMANTIC_CASES, json.dumps(semantic_cases)], cwd=ROOT, text=True,
            env=dict(os.environ, ALIS_PROFILE=profile['id'])))
        assert len(outcomes) == len(semantic_cases)
        for case, valid in zip(semantic_cases, outcomes):
            assert (case[-1] == 'true') == valid, (case, valid)
            checks += 1
    for expression, accepted in zip(expressions, javascript):
        assert observed[expression] == accepted, (expression, observed[expression], accepted)
        checks += 1
    for operation, names in params.items():
        assert names == set(declarations[operation]), operation
        assert set(registered[operation]) == {n for n, p in declarations[operation].items() if p['status'] != 'declared'}, operation
        checks += 2
    print(f'{checks} real-JAR contract comparisons passed ({len(expressions)} patch expressions). No launcher, Oracle or ARU service was invoked.')


if __name__ == '__main__':
    main()
