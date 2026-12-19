// Writes the readable page into dist/index.html, so all content is available
// before (and without) JavaScript and visible to search engines.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { render } = await import(pathToFileURL(resolve('.ssr/entry-server.js')).href)
const file = resolve('dist/index.html')
const template = await readFile(file, 'utf8')
if (!template.includes('<!--app-->')) throw new Error('index.html is missing the <!--app--> marker')
const html = template.replace('<!--app-->', () => render())
const rooted = html.match(/(?:src|srcset|href)="\/[^"]*"/i)
if (rooted) throw new Error(`${rooted[0]} would break when the site is served from a subfolder`)
await writeFile(file, html)
await rm(resolve('.ssr'), { recursive: true, force: true })
console.log('Pre-rendered dist/index.html')
