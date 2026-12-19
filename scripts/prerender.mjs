// Writes the readable page into dist/index.html, so all content is available
// before (and without) JavaScript and visible to search engines.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { render } = await import(pathToFileURL(resolve('.ssr/entry-server.js')).href)
const file = resolve('dist/index.html')
const template = await readFile(file, 'utf8')
if (!template.includes('<!--app-->')) throw new Error('index.html is missing the <!--app--> marker')
await writeFile(file, template.replace('<!--app-->', () => render()))
await rm(resolve('.ssr'), { recursive: true, force: true })
console.log('Pre-rendered dist/index.html')
