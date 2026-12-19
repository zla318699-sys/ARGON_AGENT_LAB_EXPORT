# references/

Repositories from the ASCEND plan that aren't installable libraries: apps, simulators, component collections,
sample assets and standards. Each one is a **git submodule pinned to the commit its default branch pointed at on
19 Dec 2026**. Their files are not stored in ARGON, and a normal clone or CI run never downloads them.

Fetch only the ones you need, shallow:

```bash
git submodule update --init --depth 1 references/visrealm__vrEmu6502
```

Avoid `git submodule update --init` with no path. `blender__blender`, `dotnet__roslyn` and
`KhronosGroup__glTF-Sample-Assets` are each hundreds of MB or more, even shallow.

Folder names are `<owner>__<repo>`. These are code to read and learn from. Nothing in ASCEND imports or builds
them, and each one keeps its own licence: check it before copying anything into ASCEND. The full list, with what
each is for, is in `docs/REFERENCES.md`.
