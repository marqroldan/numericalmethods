const fs = require('fs');
const path = require('path');
const { MiniHtmlWebpackPlugin } = require('mini-html-webpack-plugin');

const projectRoot = __dirname;
const htmlTemplatePath = path.join(projectRoot, 'src', 'index.html');

const escapeHtmlAttribute = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * Renders src/index.html and injects the JavaScript and stylesheet tags that
 * webpack emitted for the entry point. Keeping this local avoids shipping an
 * HTML-generation dependency with an unpatched parser in its tree.
 */
const renderHtml = ({ js = [], css = [], publicPath = '' } = {}) => {
  const template = fs.readFileSync(htmlTemplatePath, 'utf8');
  const styles = css
    .map(
      (file) =>
        `<link rel="stylesheet" href="${escapeHtmlAttribute(
          `${publicPath}${file}`,
        )}">`,
    )
    .join('\n    ');
  const scripts = js
    .map(
      (file) =>
        `<script defer src="${escapeHtmlAttribute(
          `${publicPath}${file}`,
        )}"></script>`,
    )
    .join('\n    ');

  return template
    .replace('<!-- webpack:styles -->', () => styles)
    .replace('<!-- webpack:scripts -->', () => scripts);
};

module.exports = (_, argv = {}) => {
  const isProduction = (argv.mode || 'production') === 'production';

  return {
    entry: './src/index',

    output: {
      path: path.join(projectRoot, 'dist'),
      filename: isProduction
        ? 'assets/[name].[contenthash:8].js'
        : 'assets/[name].js',
      assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
      publicPath: 'auto',
      clean: true,
    },

    resolve: {
      extensions: ['.tsx', '.ts', '.jsx', '.js'],
      alias: {
        '@Assets': path.resolve(projectRoot, 'src/assets'),
        '@Components': path.resolve(projectRoot, 'src/components'),
        '@Styles': path.resolve(projectRoot, 'src/styles'),
        '@Methods': path.resolve(projectRoot, 'src/methods'),
        '@Utils': path.resolve(projectRoot, 'src/utils'),
        '@Numerical': path.resolve(projectRoot, 'src/numerical'),
      },
    },

    module: {
      rules: [
        {
          test: /\.(ts|tsx|js|jsx)$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
          },
        },
        {
          test: /\.(sa|sc|c)ss$/i,
          use: [
            'style-loader',
            {
              loader: 'css-loader',
              options: {
                importLoaders: 1,
              },
            },
            {
              loader: 'sass-loader',
              options: {
                sassOptions: {
                  quietDeps: true,
                  // The stylesheets still use @import, which Dart Sass
                  // supports but warns about. Silence that one deprecation so
                  // build output stays readable.
                  silenceDeprecations: ['import'],
                },
              },
            },
          ],
        },
        {
          test: /\.(png|jpe?g|gif|webp|avif)$/i,
          type: 'asset',
          parser: {
            dataUrlCondition: {
              maxSize: 100 * 1024,
            },
          },
        },
        {
          test: /\.(woff2?|eot|ttf|otf)$/i,
          type: 'asset/resource',
          generator: {
            filename: 'assets/fonts/[name].[contenthash:8][ext]',
          },
        },
        {
          test: /\.svg$/i,
          type: 'asset/resource',
        },
      ],
    },

    plugins: [
      new MiniHtmlWebpackPlugin({
        filename: 'index.html',
        template: renderHtml,
      }),
    ],

    optimization: {
      splitChunks: {
        chunks: 'all',
        cacheGroups: {
          vendors: {
            test: /[\\/]node_modules[\\/]/,
            name: 'vendors',
            // Only initial dependencies belong in the eager vendor chunk;
            // lazily imported libraries such as KaTeX stay in async chunks.
            chunks: 'initial',
            priority: 10,
          },
        },
      },
    },

    performance: {
      // React plus the workbench shell is ~350 KiB raw in the initial
      // entrypoint. KaTeX and its styles are emitted as lazy async chunks, so
      // this budget covers the eager payload without including math rendering.
      maxAssetSize: 360 * 1024,
      maxEntrypointSize: 360 * 1024,
    },

    devtool: isProduction ? false : 'eval-cheap-module-source-map',

    devServer: {
      port: 3000,
      hot: true,
      open: true,
      compress: true,
      static: false,
      client: {
        overlay: {
          errors: true,
          warnings: false,
        },
      },
    },

    stats: 'minimal',
  };
};
