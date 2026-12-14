import { readInstalledLicenses } from "./installed-licenses.js";

const allowedLicenses = new Set([
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "MIT",
  "MIT and ISC",
  "(BSD-2-Clause OR MIT OR Apache-2.0)",
  "(MIT OR WTFPL)",
  // node-forge: OpenMeshTak relies on the BSD-3-Clause option (TAK truststore PKCS#12 files).
  "(BSD-3-Clause OR GPL-2.0)",
]);

// Reviewed packages per license. An exception covers every version of the package as long as it
// keeps the license it is listed under; a license change or a new package with such a license
// fails this check until it is reviewed.
const reviewedExceptions = new Map<string, Set<string>>([
  // Reviewed 2026-10-10: choose EDL (BSD-3-Clause terms), never EPL. Pinned buffer dependency;
  // the upstream text omitted by npm is retained in licenses/ and release notices.
  ["(EDL-1.0 OR EPL-1.0)", new Set(["@turf/jsts", "jsts"])],
  [
    "BlueOak-1.0.0",
    new Set([
      "@isaacs/nonrecursive-glob-match",
      "glob",
      "lru-cache",
      "minimatch",
      "minipass",
      "path-scurry",
    ]),
  ],
  // Reviewed 2026-10-24: the distributed license is unchanged from 1.0.30001814.
  ["CC-BY-4.0", new Set(["caniuse-lite"])],
  ["0BSD", new Set(["tslib"])],
  // MIT without the attribution clause; more permissive than MIT. Approved by the owner on 2026-10-06.
  ["MIT-0", new Set(["nodemailer"])],
  ["EPL-2.0", new Set(["elkjs"])],
  ["Unlicense", new Set(["postgres", "robust-predicates"])],
  // Both terms are individually allowlisted; the package requires both together.
  ["(Apache-2.0 AND BSD-3-Clause)", new Set(["@bufbuild/protobuf"])],
  // Official Meshtastic protobufs from JSR. The package ships the GPL-3.0 text; pnpm has no
  // license metadata for JSR packages and misreads that file as "lgpl".
  ["lgpl", new Set(["@jsr/meshtastic__protobufs"])],
]);

const report = readInstalledLicenses();
const blocked: string[] = [];

for (const [license, packages] of Object.entries(report)) {
  if (allowedLicenses.has(license)) {
    continue;
  }

  const exceptions = reviewedExceptions.get(license) ?? new Set<string>();

  for (const dependency of packages) {
    if (exceptions.has(dependency.name)) {
      continue;
    }

    for (const version of dependency.versions) {
      blocked.push(`${dependency.name}@${version} (${license})`);
    }
  }
}

if (blocked.length > 0) {
  process.stderr.write(`Blocked dependency licenses:\n${blocked.sort().join("\n")}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write("Dependency licenses match the allowlist and reviewed exceptions.\n");
}
