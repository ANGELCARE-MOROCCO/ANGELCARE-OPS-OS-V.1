# Prepare the complete JobKix configuration batch

This prepares all feature variables before any Coolify edits. It does not apply SQL, change existing applications, start services or deploy images.

Open `PREPARE_JOBKIX_ALL_VARIABLES.txt`, copy its complete contents and paste once into the Linux Coolify server HOST terminal (`angelcare-coolify`). The command uses root access to read Docker configuration and save protected files. It requests sudo authentication only if the current host user is not root.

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
