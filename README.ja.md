# specimen-identification-diff

[English](README.md)

新旧の同定記録を項目別に比較します。

## 導入と使用例

```sh
npm install https://github.com/mush-dot-com/specimen-identification-diff/archive/refs/tags/v0.1.0.tar.gz
```

```js
import { diffIdentification } from 'specimen-identification-diff';
console.log(diffIdentification({canonical:'Exempla ficta'},{canonical:'Exempla fictaa'}));
```

学名、命名者、同定者、同定日を比較します。表記の違いは人が確認し、自動修正は行いません。

[TypeScript](index.d.ts) · [ESM](examples/basic.mjs)

## 開発

Node.jsでリポジトリのルートから実行できます。外部依存やビルドは不要です。

```sh
npm test
node examples/basic.mjs
```

[MIT](LICENSE)
