import assert from 'node:assert/strict'
import test from 'node:test'

import {
  dedupeLibraryBooks,
  displayLibraryDescription,
  formatLibraryTitle,
  showLibraryCategoryBadge,
} from '../src/features/library/libraryPresentation.ts'
import type { StudentBook } from '../src/services/libraryService.ts'

function book(id: string, title: string): StudentBook {
  return {
    id,
    title,
    author: 'Cloudflare import',
    description: '',
    category: 'Imported',
    available: true,
    has_file: true,
    external_url: null,
    bookmarked: false,
    reading_status: null,
    last_page: null,
  }
}

test('formatLibraryTitle title-cases screaming ingest filenames', () => {
  assert.equal(formatLibraryTitle('CODING FOR BEGINNERS USING PYTHON'), 'Coding For Beginners Using Python')
})

test('dedupeLibraryBooks keeps the first row per normalized title', () => {
  const items = [book('a', 'Same Title'), book('b', 'same title')]
  assert.deepEqual(
    dedupeLibraryBooks(items).map((row) => row.id),
    ['a'],
  )
})

test('showLibraryCategoryBadge hides the Imported category when the author is already marked imported', () => {
  assert.equal(showLibraryCategoryBadge('Imported', 'Cloudflare import'), false)
})

test('showLibraryCategoryBadge keeps a real category next to the Imported badge', () => {
  assert.equal(showLibraryCategoryBadge('Python', 'Cloudflare import'), true)
})

test('displayLibraryDescription replaces Cloudflare ingest copy', () => {
  assert.equal(
    displayLibraryDescription('Catalog entry for Python.pdf in Cloudflare storage.'),
    'Open this PDF to read it in the app, or save your reading status.',
  )
})
