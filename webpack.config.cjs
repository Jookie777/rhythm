const path = require('node:path'),
  Html = require('html-webpack-plugin'),
  Copy = require('copy-webpack-plugin');
module.exports = (_, argv) => ({
  entry: './src/main.tsx',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: argv.mode === 'production' ? 'assets/app.[contenthash:10].js' : 'assets/app.js',
    clean: true,
    publicPath: '/',
  },
  resolve: { extensions: ['.tsx', '.ts', '.js'] },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        exclude: /node_modules/,
        use: {
          loader: 'ts-loader',
          options: {
            transpileOnly: true,
            compilerOptions: { noEmit: false, allowImportingTsExtensions: false },
          },
        },
      },
      {
        test: /\.css$/,
        use: [
          'style-loader',
          { loader: 'css-loader', options: { url: { filter: (url) => !url.startsWith('/art/') } } },
        ],
      },
      { test: /\.woff2?$/, type: 'asset/resource' },
    ],
  },
  plugins: [
    new Html({ template: 'index.html' }),
    new Copy({ patterns: [{ from: 'public', to: '.' }] }),
  ],
  performance: { hints: false },
  devServer: { historyApiFallback: true, client: { overlay: { errors: true, warnings: false } } },
});
