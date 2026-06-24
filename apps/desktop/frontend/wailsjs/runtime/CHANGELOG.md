# @wailsapp/runtime

## 2.0.1

### Patch Changes

- 17c2f2d: Resolved frontend and windows build failures

  ## Fixes
  - frontend: replaced removed `Gitlab` icon from `lucide-react` with `SiGitlab`
    from `@icons-pack/react-simple-icons`. Lucide removed all brand icons
    in v1.0+, which was causing Rollup to fail during the frontend build.
  - backend: added missing `goversioninfo` dependency to `go.mod` to resolve
    the Windows resource generation failure during the Docker build.
