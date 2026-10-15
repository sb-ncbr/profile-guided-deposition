# Profile-Guided Deposition

This repository shows how deposition profiles can be added to a [CESNET Invenio](https://nrp-cz.github.io/docs/) repository. It is the implementation behind the NRP output M5.1.2, "Profile-guided deposition: concept and demonstration".

A deposition profile says which files a dataset should contain, for example at least one interview recording and optionally a transcript. When depositors upload files, they select a profile and confirm what each file is. The repository counts the files against the profile and does not allow publication until the required files are there.

## History

The `baseline` tag is a plain repository generated with the standard CESNET Invenio tools ([nrp-app-copier](https://github.com/oarepo/nrp-app-copier) and [nrp-model-copier](https://github.com/oarepo/nrp-model-copier)). Nothing in it was changed by hand.

The commits after `baseline` add profile support one step at a time:

1. Use stable OARepo 14.2
2. Use the stock Invenio logo
3. Add deposition profile and file annotation fields
4. Load and validate deposition configuration
5. Check deposits against deposition profiles
6. Serve the deposition configuration on the API
7. Guide depositors in the Files section
8. Add interview semantic types and deposition profiles

The last commit adds only configuration files. The `m5.1.2` tag marks the state shown in M5.1.2.

## Configuration

Profiles and file types are YAML files in `models/datasets/config/`:

- `semantic-types/` defines the file types (for example "Interview transcript").
- `profiles/` contains one file per profile with its requirements.

See `models/datasets/config/profiles/transcribed-interview.yaml` for an example. The full format is in `models/datasets/profiles/configuration.schema.json`. The configuration is checked at startup, so a mistake in a YAML file stops the repository with an error message. After changing the configuration, restart the web and worker processes.

## Installation

Install and run it like any CESNET Invenio repository, see the [CESNET Invenio documentation](https://nrp-cz.github.io/docs/installation/run_instance). After pulling new commits, run `./run.sh install` again.

## Tests

```sh
.venv/bin/python -m pytest tests
node --test tests/profiles/logic.test.mjs
```

## Licence

MIT, see [LICENSE](LICENSE). The OARepo and Invenio packages installed by the repository have their own licences.

## Acknowledgements

![Co-funded by the European Union and the Ministry of Education, Youth and Sports of the Czech Republic](docs/funding.png)

This work is supported by the project [National Repository Platform for Research Data](https://www.eosc.cz/en/projects/national-repository-platform-for-research-data-nrp/national-repository-platform) no. CZ.02.01.01/00/23_014/0008787.
