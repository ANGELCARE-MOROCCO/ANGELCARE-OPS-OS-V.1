# Prepare the complete JobKix configuration batch

This prepares all feature variables before any Coolify edits. It does not apply SQL, change existing applications, start services or deploy images.

Open `PREPARE_JOBKIX_ALL_VARIABLES_R2.txt`, copy its complete contents and paste once into the Linux Coolify server HOST terminal (`angelcare-coolify`). The command uses root access to read Docker configuration and save protected files. It requests sudo authentication only if the current host user is not root.

It discovers the single running Marketplace application and its actual private network, retains the existing shared worker key or generates one only when missing, retains an existing profile encryption key or generates it only for a fresh installation, then writes:

- `/data/angelcare/jobkix-robot-r1/config-15befbb8/marketplace.runtime.env`: both Marketplace feature variables.
- `/data/angelcare/jobkix-robot-r1/config-15befbb8/worker.compose.env`: all five compose variables, including the exact worker image and actual network.
- `/data/angelcare/jobkix-robot-r1/config-15befbb8/compose.yml`: the canonical release compose file.
- `private-values.json`: retained keys for repeatable preparation.
- `COMPLETE.json`: file hashes and observed deployment/network.

Every generated file is mode 0600 inside a mode 0700 private directory. The command prints only a non-secret summary, including `CONFIGURATION_BATCH=COMPLETE`; it never prints a key. Keep `.env` and private JSON contents local. Only share the summary output.

Existing workers with conflicting keys, encrypted data without a recoverable profile key, multiple ambiguous networks and unsupported current worker releases produce a STOP result. No key rotation or application update is attempted. A repeated successful preparation reuses its saved keys.

After successful preparation, all values are populated and ready for coordinated application to the two Coolify resources. Preparation itself performs zero Coolify updates, zero SQL changes and zero deployments. PR30 and PR31 are outside scope. The application/worker image source remains `15befbb8340c6145c8ba863a5a23272ae6c473f9`.

Qualification: eight local tests cover fresh and retained keys, repeatability, conflict rejection, existing-volume protection, network ambiguity, private backup key recovery and complete private-file generation with Docker reads only. Live Dell preparation has not been run here.

## R2 terminal portability repair

The original wrapper used a `mktemp` template ending in `.py`, which is rejected by BusyBox-style implementations that require a trailing `XXXXXX`. R2 uses `/tmp/jobkix-all-variables.XXXXXX`, checks the actual host before temporary-file creation, and checks the required host commands first. The Python preparation module, all key-preservation rules, the source image and all deployment boundaries are unchanged. A filename extension is not required to execute a Python script. The original command path is updated to the same corrected contents.

R2 qualification adds two shell-wrapper checks: a strict trailing-X mktemp fixture reproduces the rejected original filename and accepts the corrected transport, and a wrong-host test verifies that temporary-file creation and Python execution are never reached. Ten local checks pass in total.
