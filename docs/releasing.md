# Publishing SoloSlate

1. Update the version in `package.json` and `package-lock.json` with `npm version X.Y.Z --no-git-tag-version`. Update the versioned screenshot links in the README.
2. Commit the release changes and push them to `main`.
3. Tag that commit with `git tag vX.Y.Z` and push the tag with `git push origin vX.Y.Z`. Substitute the stable version for `X.Y.Z`.
4. Check [Publish SoloSlate](https://github.com/enisn/SoloSlate/actions/workflows/publish.yml) and confirm the version with `npm view soloslate version` after registry propagation.

The tag must match the package version and point to a commit on main. The workflow tests the CLI, server and UI, then installs the packed archive in a clean project. Only the tag-triggered publish job gets an OIDC token. npm trusts the workflow file `publish.yml` in `enisn/SoloSlate`. Keep this filename in sync with the npm trusted publisher settings.

Use **Run workflow** on main for a dry run. It tests and packs the project without publishing. To retry a failed release, check whether npm already accepted that version before rerunning the failed job.
