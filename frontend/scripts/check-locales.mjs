// Fails the build when a language lacks a text, a placeholder or a plural form,
// or when the code asks for a text that nobody wrote.
import { globSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { locales } from '../src/i18n/locales.ts'

const folder = new URL('../src/i18n/locales/', import.meta.url)
const source = 'uz'
const forms = /_(zero|one|two|few|many)$/
const problems = []

const flatten = (node, path = '') =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'object' ? flatten(value, `${path}${key}.`) : [[path + key, value]],
  )
const read = (code) => new Map(flatten(JSON.parse(readFileSync(new URL(`${code}.json`, folder), 'utf8'))))
const marks = (text) => [...new Set(text.match(/\{\{\w+\}\}/g))].sort().join()

const codes = locales.map(({ code }) => code)
const files = readdirSync(folder).map((name) => name.replace('.json', ''))
if (!codes.includes(source)) problems.push(`${source} is not in the list of languages`)
for (const code of codes) if (!files.includes(code)) problems.push(`${code}: no file`)
for (const file of files) if (!codes.includes(file)) problems.push(`${file}: not in the list of languages`)

const base = read(source)
const sources = fileURLToPath(new URL('../src/', import.meta.url))
for (const file of globSync('**/*.{ts,tsx}', { cwd: sources })) {
  for (const [, key] of readFileSync(sources + file, 'utf8').matchAll(/\bt\(\s*'([\w.]+)'/g)) {
    if (!base.has(key)) problems.push(`${file}: ${key} is in no language`)
  }
}

/** Texts that change with a number: at least one language has forms of them. */
const counted = new Set(
  files.flatMap((code) => [...read(code).keys()].filter((key) => forms.test(key)).map((key) => key.replace(forms, ''))),
)

for (const code of codes.filter((name) => files.includes(name))) {
  const texts = read(code)
  for (const [key, text] of base) {
    if (!texts.has(key)) problems.push(`${code}: ${key} is missing`)
    else if (marks(texts.get(key)) !== marks(text)) problems.push(`${code}: ${key} has other placeholders`)
  }
  for (const [key, text] of texts) {
    if (typeof text !== 'string' || !text.trim()) problems.push(`${code}: ${key} is empty`)
    if (!base.has(key) && !(forms.test(key) && base.has(key.replace(forms, '')))) {
      problems.push(`${code}: ${key} is unknown`)
    }
  }
  // The plain key is the "other" form. Where a number has more than two forms, all are
  // written out. Spanish and French use "many" only for millions.
  const { pluralCategories } = new Intl.PluralRules(code).resolvedOptions()
  const needed = pluralCategories.filter((form) => form !== 'other' && !(form === 'many' && 'esfr'.includes(code)))
  if (needed.length < 2) continue
  for (const key of counted) {
    for (const form of needed) if (!texts.has(`${key}_${form}`)) problems.push(`${code}: ${key} lacks the form "${form}"`)
  }
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${codes.length} languages, ${base.size} texts each: complete`)
