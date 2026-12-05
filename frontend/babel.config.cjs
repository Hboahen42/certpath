// Used only by Jest (babel-jest) to compile ES modules and JSX for tests; Vite does not read it.
module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
  ],
}
