// pnpm hooks file (intentionally minimal)
// Used in future to override transitive dependency versions if security audit demands.

module.exports = {
  hooks: {
    readPackage(pkg) {
      return pkg;
    },
  },
};
