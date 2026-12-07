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

const reviewedExceptions = new Map<string, Set<string>>([
  // Reviewed 2026-10-10: choose EDL (BSD-3-Clause terms), never EPL. Pinned buffer dependency;
  // the upstream text omitted by npm is retained in licenses/ and release notices.
  ["(EDL-1.0 OR EPL-1.0)", new Set(["@turf/jsts@2.7.2", "jsts@2.7.1"])],
  [
    "BlueOak-1.0.0",
    new Set([
      "@isaacs/nonrecursive-glob-match@1.1.0",
      "glob@14.0.8",
      "lru-cache@11.5.4",
      "minimatch@11.0.10",
      "minipass@7.1.3",
      "path-scurry@3.0.0",
    ]),
  ],
  // Reviewed 2026-10-24: the distributed license is unchanged from 1.0.30001814.
  ["CC-BY-4.0", new Set(["caniuse-lite@1.0.30001830"])],
  ["0BSD", new Set(["tslib@1.14.1", "tslib@2.8.1"])],
  // MIT without the attribution clause; more permissive than MIT. Approved by the owner on 2026-10-06.
  ["MIT-0", new Set(["nodemailer@10.6.1"])],
  ["EPL-2.0", new Set(["elkjs@0.11.1"])],
  ["Unlicense", new Set(["postgres@3.4.7", "robust-predicates@3.0.3"])],
  // Both terms are individually allowlisted; the package requires both together.
  ["(Apache-2.0 AND BSD-3-Clause)", new Set(["@bufbuild/protobuf@2.17.0"])],
  // Official Meshtastic protobufs from JSR. The package ships the GPL-3.0 text; pnpm has no
  // license metadata for JSR packages and misreads that file as "lgpl".
  ["lgpl", new Set(["@jsr/meshtastic__protobufs@2.8.1"])],
]);

const report = readInstalledLicenses();
const blocked: string[] = [];

for (const [license, packages] of Object.entries(report)) {
  if (allowedLicenses.has(license)) {
    continue;
  }

  const exceptions = reviewedExceptions.get(license) ?? new Set<string>();

  for (const dependency of packages) {
    for (const version of dependency.versions) {
      const packageVersion = `${dependency.name}@${version}`;

      if (!exceptions.has(packageVersion)) {
        blocked.push(`${packageVersion} (${license})`);
      }
    }
  }
}

if (blocked.length > 0) {
  process.stderr.write(`Blocked dependency licenses:\n${blocked.sort().join("\n")}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write("Dependency licenses match the allowlist and reviewed exceptions.\n");
}
