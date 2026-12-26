# specimen-identification-diff

[日本語](README.ja.md)

Compare two specimen identification records field by field.

## Install and use

```sh
npm install https://github.com/mush-dot-com/specimen-identification-diff/archive/refs/tags/v0.1.0.tar.gz
```

```js
import { diffIdentification } from 'specimen-identification-diff';
console.log(diffIdentification({canonical:'Exempla ficta'},{canonical:'Exempla fictaa'}));
```

Compare canonical, authorship, identifiedBy and dateIdentified. Spelling hints require human review. No edits are applied.

[TypeScript](index.d.ts) · [ESM](examples/basic.mjs)

## Development

Run from the repository root with Node.js. No build or external dependencies required.

```sh
npm test
node examples/basic.mjs
```

[MIT](LICENSE)
