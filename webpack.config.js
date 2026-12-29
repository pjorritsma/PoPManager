import { readFileSync } from 'node:fs';
import path from 'node:path';
import webpack from 'webpack';

const root = import.meta.dirname;
const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

/** Puts index.html in dist, with a hash behind the files so Alt1 doesn't show an old version after a change. */
class Page {
  apply(compiler) {
    const source = path.join(root, 'src/index.html');
    compiler.hooks.compilation.tap('Page', (c) => {
      c.fileDependencies.add(source);
      c.hooks.processAssets.tap({ name: 'Page', stage: webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONS }, () => {
        c.emitAsset('index.html', new webpack.sources.RawSource(readFileSync(source, 'utf8').replaceAll('__HASH__', c.hash.slice(0, 10))));
      });
    });
  }
}

export default {
  context: path.join(root, 'src'),
  mode: 'production',
  devtool: false,
  entry: { main: './index.ts' },
  output: { path: path.join(root, 'dist'), publicPath: './', clean: true },
  // alt1 only uses these in node
  externals: { sharp: 'sharp', canvas: 'canvas', 'electron/common': 'electron' },
  resolve: { extensions: ['.ts', '.js'], extensionAlias: { '.js': ['.ts', '.js'] } },
  module: {
    rules: [
      { test: /\.ts$/, loader: 'ts-loader' },
      { test: /\.(png|css)$|appconfig\.json$/, type: 'asset/resource', generator: { filename: '[base]' } },
    ],
  },
  plugins: [new webpack.DefinePlugin({ VERSION: JSON.stringify(version) }), new Page()],
  performance: { hints: false },
};
